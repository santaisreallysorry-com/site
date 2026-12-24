export interface MidiNote {
  tick: number
  duration: number
  pitch: number
  velocity: number
  channel: number
}

export interface MidiProgram {
  tick: number
  channel: number
  program: number
}

export interface MidiTrack {
  index: number
  name: string | null
  notes: MidiNote[]
  programs: MidiProgram[]
}

export interface MidiTempo {
  tick: number
  microsPerBeat: number
}

export interface MidiTimeSignature {
  tick: number
  numerator: number
  denominator: number
}

export interface MidiFile {
  format: 0 | 1
  division: number
  tracks: MidiTrack[]
  tempos: MidiTempo[]
  timeSignatures: MidiTimeSignature[]
}

const META = 0xff
const META_TRACK_NAME = 0x03
const META_END_OF_TRACK = 0x2f
const META_TEMPO = 0x51
const META_TIME_SIGNATURE = 0x58
const TRUNCATED = 'MIDI file ends unexpectedly'

function decodeText(bytes: Uint8Array): string | null {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    text = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  }
  const clean = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()
  return clean.length > 0 ? clean : null
}

export function parseMidi(input: ArrayBuffer | Uint8Array): MidiFile {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input)
  let pos = 0

  const need = (count: number) => {
    if (pos + count > data.length) throw new Error(TRUNCATED)
  }
  const u8 = () => {
    need(1)
    return data[pos++]
  }
  const u16 = () => {
    need(2)
    pos += 2
    return (data[pos - 2] << 8) | data[pos - 1]
  }
  const u32 = () => {
    need(4)
    pos += 4
    return data[pos - 4] * 0x1000000 + ((data[pos - 3] << 16) | (data[pos - 2] << 8) | data[pos - 1])
  }
  const tag = () => {
    need(4)
    pos += 4
    return String.fromCharCode(data[pos - 4], data[pos - 3], data[pos - 2], data[pos - 1])
  }
  const varint = () => {
    let value = 0
    for (let i = 0; i < 4; i++) {
      const byte = u8()
      value = value * 128 + (byte & 0x7f)
      if (byte < 0x80) return value
    }
    throw new Error('MIDI file has a bad variable-length number')
  }
  const dataByte = () => {
    const byte = u8()
    if (byte > 0x7f) throw new Error('MIDI file has a bad data byte')
    return byte
  }

  if (data.length < 14 || tag() !== 'MThd') throw new Error('Not a MIDI file')
  const headerLength = u32()
  if (headerLength < 6) throw new Error('MIDI header is too short')
  const format = u16()
  pos += 2
  const division = u16()
  if (format !== 0 && format !== 1) throw new Error(`MIDI format ${format} is not supported`)
  if (division & 0x8000) throw new Error('SMPTE time division is not supported')
  if (division === 0) throw new Error('MIDI file has no time division')
  pos = 8 + headerLength
  need(0)

  const tempos: MidiTempo[] = []
  const timeSignatures: MidiTimeSignature[] = []
  const tracks: MidiTrack[] = []

  const readTrack = (end: number, index: number): MidiTrack => {
    const notes: MidiNote[] = []
    const programs: MidiProgram[] = []
    const open = new Map<number, { tick: number; velocity: number }[]>()
    let name: string | null = null
    let tick = 0
    let running = 0

    const close = (key: number, at: number) => {
      const started = open.get(key)?.shift()
      if (!started) return
      notes.push({
        tick: started.tick,
        duration: Math.max(0, at - started.tick),
        pitch: key & 0x7f,
        velocity: started.velocity,
        channel: key >> 7,
      })
    }

    while (pos < end) {
      tick += varint()
      let status = u8()
      if (status < 0x80) {
        if (running === 0) throw new Error('MIDI event has no status byte')
        status = running
        pos -= 1
      } else if (status < 0xf0) {
        running = status
      }

      if (status === META) {
        const type = u8()
        const length = varint()
        const start = pos
        if (start + length > end) throw new Error(TRUNCATED)
        pos = start + length
        running = 0
        if (type === META_END_OF_TRACK) break
        if (type === META_TEMPO && length >= 3) {
          const microsPerBeat = (data[start] << 16) | (data[start + 1] << 8) | data[start + 2]
          if (microsPerBeat > 0) tempos.push({ tick, microsPerBeat })
        } else if (type === META_TIME_SIGNATURE && length >= 2) {
          if (data[start] > 0 && data[start + 1] <= 7) {
            timeSignatures.push({ tick, numerator: data[start], denominator: 2 ** data[start + 1] })
          }
        } else if (type === META_TRACK_NAME && name === null) {
          name = decodeText(data.subarray(start, start + length))
        }
      } else if (status === 0xf0 || status === 0xf7) {
        const length = varint()
        pos += length
        running = 0
      } else if (status >= 0xf0) {
        pos += status === 0xf2 ? 2 : status === 0xf1 || status === 0xf3 ? 1 : 0
      } else {
        const kind = status & 0xf0
        const channel = status & 0x0f
        const first = dataByte()
        const second = kind === 0xc0 || kind === 0xd0 ? 0 : dataByte()
        const key = (channel << 7) | first
        if (kind === 0x90 && second > 0) {
          const started = open.get(key)
          if (started) started.push({ tick, velocity: second })
          else open.set(key, [{ tick, velocity: second }])
        } else if (kind === 0x80 || kind === 0x90) {
          close(key, tick)
        } else if (kind === 0xc0) {
          programs.push({ tick, channel, program: first })
        }
      }
      if (pos > end) throw new Error(TRUNCATED)
    }

    for (const [key, started] of open) while (started.length > 0) close(key, tick)
    notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch)
    return { index, name, notes, programs }
  }

  while (data.length - pos >= 8) {
    const id = tag()
    const length = u32()
    const end = pos + length
    if (end > data.length) throw new Error(TRUNCATED)
    if (id === 'MTrk') tracks.push(readTrack(end, tracks.length))
    pos = end
  }
  if (tracks.length === 0) throw new Error('MIDI file has no tracks')

  tempos.sort((a, b) => a.tick - b.tick)
  timeSignatures.sort((a, b) => a.tick - b.tick)
  return { format, division, tracks, tempos, timeSignatures }
}
