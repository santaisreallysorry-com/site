import {
  Arm,
  At,
  BERRY,
  Bauble,
  CREAM,
  Elf,
  GOLD,
  GREEN,
  HOLLY,
  Hat,
  Head,
  INK,
  Leg,
  Mug,
  NOSE,
  Note,
  PINE,
  Part,
  Present,
  RED,
  RED_DEEP,
  ROSY,
  SHADE,
  Spark,
  TAPE,
  TINSEL,
  Zed,
  motion,
} from './parts'

function Sleeper() {
  const look = BERRY
  return (
    <>
      <At x={23} y={31} turn={90}>
        <Leg look={look} />
      </At>
      <At x={23} y={36} turn={90}>
        <Leg look={look} />
      </At>
      <g className="elf-pulse" style={motion([38, 40], { sx: '1.02', sy: '1.07', t: '1.6s' })}>
        <path d="M20 39.5q-3-14 8-15l20-1q8.5 1 8.5 16z" fill={look.tunic} />
        <Present x={30} y={22.5} w={17} h={17} />
        <path d="M53 29q-6-8-14-2" stroke={look.sleeve} strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="38.5" cy="27.5" r="2.9" fill={look.skin} />
      </g>
      <At x={65} y={27} turn={80}>
        <g className="elf-swing" style={motion([0, 0], { from: '0deg', to: '-5deg', t: '1.6s' })}>
          <Head look={look} eyes="closed" mouth="o" ear="left" mouthClass="elf-snore-mouth" />
        </g>
      </At>
      <Zed x={70} y={6} order={1} />
      <Zed x={70} y={6} order={2} />
      <Zed x={70} y={6} order={3} />
    </>
  )
}

export function NogArt() {
  const look = HOLLY
  return (
    <>
      <Part w={54} h={64}>
        <At x={24} y={62.5}>
          <g className="elf-sway">
            <Elf
              look={look}
              headClass="elf-nod"
              hatClass="elf-hat-slip"
              hatStyle={motion([0, -8])}
              back={
                <Arm
                  look={look}
                  className="elf-limp"
                  style={motion([-7, -23.5])}
                  d="M-7-23.5q-6 4-6.5 11"
                  hand={[-13.5, -11.5]}
                />
              }
              front={
                <Arm
                  look={look}
                  className="elf-slosh"
                  style={motion([8, -23.5])}
                  d="M8-23.5q5 6 8.5 5"
                  hand={[17, -17.5]}
                >
                  <At x={15.5} y={-27.5}>
                    <Mug />
                  </At>
                  <circle className="elf-drop" cx="20" cy="-34" r="1.5" fill={CREAM} />
                </Arm>
              }
            />
          </g>
        </At>
      </Part>
      <Part w={76} h={34}>
        <At x={1} y={0.4} scale={0.8}>
          <Sleeper />
        </At>
      </Part>
    </>
  )
}

export function DangleArt() {
  const look = TINSEL
  return (
    <>
      <Part w={44} h={76} className="elf-part-top">
        <g className="elf-rock" style={motion([22, -8], { a: '12deg', t: '2.6s' })}>
          <path d="M22-8v14" stroke={NOSE} strokeWidth="1.8" />
          <At x={22} y={5} turn={180}>
            <Elf
              look={look}
              eyes="wide"
              mouth="smile"
              hat="straight"
              hatClass="elf-rock"
              hatStyle={motion([0, -10], { a: '9deg', t: '1.3s' })}
              back={
                <g className="elf-rock" style={motion([0, -23.5], { a: '13deg', t: '2.6s', d: '-0.7s' })}>
                  <Arm look={look} d="M-7.5-23.5Q-14.5-28-16.5-41" hand={[-16.7, -42.5]} />
                  <Arm look={look} d="M7.5-23.5Q14.5-28 16.5-41" hand={[16.7, -42.5]} />
                </g>
              }
            />
          </At>
          <path d="M22 7q-5.5-3.5-6 0 .5 3.5 6 0zM22 7q5.5-3.5 6 0-.5 3.5-6 0z" fill={NOSE} />
        </g>
      </Part>
      <Part w={56} h={22}>
        <g className="elf-rock" style={motion([13, 22], { a: '4deg', t: '1.3s' })}>
          <path d="M9 20.5h16M9 9.5h15" stroke="#cf7c3f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M19 9.5v11" stroke="#cf7c3f" strokeWidth="1.8" />
          <rect x="5" y="6" width="4.6" height="16" rx="1.6" fill="#f3b06c" />
        </g>
        <path d="M40 21q-6 1.5-10-.5" stroke={NOSE} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <g className="elf-rock" style={motion([46, 15], { a: '10deg', t: '1.3s' })}>
          <circle cx="46" cy="15" r="6.8" fill={NOSE} />
          <circle cx="46" cy="15" r="4.6" fill={RED} />
          <circle cx="46" cy="15" r="2" fill={CREAM} />
        </g>
      </Part>
    </>
  )
}

export function WrapArt() {
  const wrapper = BERRY
  const parcel = HOLLY
  return (
    <>
      <Part w={54} h={64}>
        <At x={22} y={62.5}>
          <g className="elf-rock" style={motion([0, 0], { a: '3deg', t: '0.9s' })}>
            <Elf
              look={wrapper}
              eyes="happy"
              mouth="grin"
              headClass="elf-rock"
              headStyle={motion([0, 11], { a: '6deg', t: '0.9s', d: '-0.3s' })}
              back={
                <>
                  <g transform="rotate(-24 -12 -20)">
                    <rect x="-16" y="-37" width="7" height="33" rx="3.5" fill={CREAM} />
                    <path d="M-16-30h7M-16-22h7M-16-14h7" stroke={RED} strokeWidth="2.4" />
                    <ellipse cx="-12.5" cy="-37" rx="3.5" ry="1.3" fill={ROSY} />
                  </g>
                  <Arm look={wrapper} d="M-7-23.5q-7 2-6 8" hand={[-12.5, -15]} />
                </>
              }
              front={
                <Arm
                  look={wrapper}
                  className="elf-swing"
                  style={motion([8, -23.5], { from: '-16deg', to: '12deg', t: '0.45s' })}
                  d="M8-23.5q9 1 13 8"
                  hand={[21, -15]}
                >
                  <rect x="19" y="-14" width="9" height="3.4" rx=".8" fill={TAPE} transform="rotate(28 21 -13)" />
                </Arm>
              }
            />
          </g>
        </At>
      </Part>
      <Part w={76} h={34}>
        <At x={0} y={0.4} scale={0.8}>
          <g className="elf-rock" style={motion([20, 31], { a: '9deg', t: '0.35s' })}>
            <At x={21} y={30} turn={90}>
              <Leg look={parcel} />
            </At>
          </g>
          <g className="elf-rock" style={motion([20, 36], { a: '9deg', t: '0.35s', d: '-0.2s' })}>
            <At x={21} y={36} turn={90}>
              <Leg look={parcel} />
            </At>
          </g>
          <rect x="13" y="21.5" width="45" height="19" rx="8.5" fill={CREAM} />
          <path d="M23 21.5v19M31 21.5v19M47 21.5v19" stroke={ROSY} strokeWidth="3.4" />
          <path d="M39 21.5v19" stroke={PINE} strokeWidth="4" />
          <path d="M39 21.5q-7.5-8-10-2.5 1.5 4.5 10 2.5zM39 21.5q7.5-8 10-2.5-1.5 4.5-10 2.5z" fill={PINE} />
          <path d="M17 33l-6 5.5 4 2.5 5-3z" fill={GOLD} />
          <At x={67} y={28} turn={80}>
            <g className="elf-rock" style={motion([0, 0], { a: '7deg', t: '0.5s' })}>
              <Head look={parcel} eyes="wide" mouth="wobble" ear="left" />
            </g>
          </At>
        </At>
      </Part>
    </>
  )
}

export function SledArt() {
  const look = HOLLY
  return (
    <Part w={72} h={38} className="elf-part-run">
      <g className="elf-blink" style={motion(null, { t: '0.3s' })}>
        <path d="M0 15h9M3 23h10M-2 31h9" stroke={CREAM} strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
      </g>
      <g className="elf-rock" style={motion([36, 38], { a: '3deg', t: '0.32s' })}>
        <At x={24} y={18} turn={112}>
          <Leg look={look} />
        </At>
        <At x={24} y={21} turn={84}>
          <Leg look={look} />
        </At>
        <path d="M20 25q-2-11 8-12.5l14-.5q8 1 8 13z" fill={look.tunic} />
        <Present x={18} y={24} w={38} h={14} box={RED} ribbon={CREAM} bow={false} />
        <Arm
          look={look}
          className="elf-rock"
          style={motion([40, 15], { a: '14deg', t: '0.4s' })}
          d="M40 15q-3-8-10-9"
          hand={[29, 5.5]}
        />
        <At x={55} y={19}>
          <g transform="scale(-1 1)">
            <Head
              look={look}
              eyes="happy"
              mouth="grin"
              hatTurn={38}
              hatClass="elf-rock"
              hatStyle={motion([0, -8], { a: '8deg', t: '0.22s' })}
            />
          </g>
        </At>
      </g>
    </Part>
  )
}

export function JuggleArt() {
  const look = TINSEL
  return (
    <>
      <Part w={44} h={76}>
        <At x={20} y={74.5}>
          <Elf
            look={look}
            eyes="wide"
            mouth="o"
            headClass="elf-rock"
            headStyle={motion([0, 11], { a: '6deg', t: '0.6s' })}
            front={
              <>
                <Arm
                  look={look}
                  className="elf-rock"
                  style={motion([-7, -23.5], { a: '7deg', t: '0.3s' })}
                  d="M-7-23.5q-8 1-8.5-6"
                  hand={[-15.5, -30]}
                />
                <Arm
                  look={look}
                  className="elf-rock"
                  style={motion([7, -23.5], { a: '7deg', t: '0.3s', d: '-0.3s' })}
                  d="M7-23.5q8 1 8.5-6"
                  hand={[15.5, -30]}
                />
                <g className="elf-toss-x">
                  <g className="elf-toss-y">
                    <Bauble x={0} y={-35} color={RED} r={4.4} />
                  </g>
                </g>
                <g className="elf-toss-x" style={motion(null, { d: '-0.4s', rest: '15px' })}>
                  <g className="elf-toss-y" style={motion(null, { d: '-0.4s' })}>
                    <Bauble x={0} y={-35} color={GREEN} r={4.4} />
                  </g>
                </g>
                <g className="elf-fumble">
                  <Bauble x={0} y={-35} color={NOSE} r={4.4} />
                </g>
              </>
            }
          />
        </At>
      </Part>
      <Part w={56} h={20}>
        <g className="elf-rock" style={motion([9, 20], { a: '16deg', t: '0.8s' })}>
          <Bauble x={9} y={15.4} color={GOLD} r={4.6} />
        </g>
        <path d="M19 20a5.5 5.5 0 0 1 11 0z" fill={RED} />
        <path d="M32 20l1-6.5 3 4 2.5-5.5 2.5 5 2-3.5 1.5 6.5z" fill={RED} />
        <path d="M27 11.5l2 2.5M47 13l2.5 1M17 12l-2 1.5M38 8l.5 2.5" stroke={CREAM} strokeWidth="1.3" strokeLinecap="round" />
        <g className="elf-rock" style={motion([51, 20], { a: '20deg', t: '0.6s', d: '-0.3s' })}>
          <Bauble x={51} y={15.4} color={GREEN} r={4.6} />
        </g>
      </Part>
    </>
  )
}

function ChoirMug({ x, color, order }: { x: number; color: string; order: number }) {
  const delay = `${-0.19 * order}s`
  return (
    <>
      <g className="elf-bob" style={motion(null, { y: '-3px', t: '0.28s', d: delay })}>
        <At x={x} y={20}>
          <Mug color={color} froth={false} />
          <circle cx="3.2" cy="2.4" r=".9" fill={INK} />
          <circle cx="6.8" cy="2.4" r=".9" fill={INK} />
          <ellipse cx="5" cy="9" rx="1.7" ry="1.9" fill={INK} />
        </At>
      </g>
      <g className="elf-rise" style={motion([x + 5, 14], { x: '4px', y: '-9px', s: '1.2', t: '1.7s', d: `${-0.57 * order}s` })}>
        <Note x={x + 5} y={15} />
      </g>
    </>
  )
}

export function ConductArt() {
  const look = BERRY
  return (
    <>
      <Part w={54} h={64}>
        <At x={28} y={62.5}>
          <g className="elf-bob" style={motion(null, { y: '-1.5px', t: '0.56s' })}>
            <Elf
              look={look}
              eyes="closed"
              mouth="smile"
              headClass="elf-rock"
              headStyle={motion([0, 11], { a: '8deg', t: '1.12s' })}
              back={
                <Arm
                  look={look}
                  className="elf-swing"
                  style={motion([-7, -23.5], { from: '-26deg', to: '6deg', rest: '-12deg', t: '0.56s' })}
                  d="M-7-23.5q-7-2-10-11"
                  hand={[-17, -35]}
                >
                  <path d="M-17-33v-17q0-4.5 4-4.5t4 4.5v2" stroke={CREAM} strokeWidth="3" strokeLinecap="round" fill="none" />
                  <path
                    d="M-17-33v-17q0-4.5 4-4.5t4 4.5v2"
                    stroke={RED}
                    strokeWidth="3"
                    strokeDasharray="2.6 3.4"
                    fill="none"
                  />
                </Arm>
              }
              front={
                <Arm
                  look={look}
                  className="elf-rock"
                  style={motion([8, -23.5], { a: '9deg', t: '0.56s', d: '-0.2s' })}
                  d="M8-23.5q7 1 11 6"
                  hand={[19.5, -17]}
                />
              }
            />
          </g>
        </At>
      </Part>
      <Part w={70} h={32}>
        <ChoirMug x={5} color={RED} order={0} />
        <ChoirMug x={27} color={GREEN} order={1} />
        <ChoirMug x={49} color={GOLD} order={2} />
      </Part>
    </>
  )
}

export function BoxNapArt() {
  const seeker = HOLLY
  const napper = BERRY
  return (
    <>
      <Part w={54} h={64}>
        <At x={22} y={62.5}>
          <g className="elf-rock" style={motion([0, 0], { a: '4deg', t: '1.7s' })}>
            <Elf
              look={seeker}
              eyes="wide"
              mouth="wobble"
              headClass="elf-rock"
              headStyle={motion([0, 11], { a: '13deg', t: '1.7s', d: '-0.4s' })}
              back={<Arm look={seeker} d="M-7-23.5q-8 3-3 9" hand={[-9.5, -14.5]} />}
              front={<Arm look={seeker} d="M8-23.5q10-3 4-17" hand={[11.5, -41.5]} />}
            />
          </g>
        </At>
      </Part>
      <Part w={76} h={34}>
        <g className="elf-rock" style={motion([53, 16], { a: '10deg', t: '0.9s' })}>
          <At x={53} y={17} turn={180}>
            <Leg look={napper} />
          </At>
        </g>
        <g className="elf-bob" style={motion(null, { y: '-2px', t: '1.6s' })}>
          <At x={33} y={32} turn={-14}>
            <Hat look={napper} shape="straight" />
          </At>
        </g>
        <path d="M16 12L5 7.5l1.5 4.5 9.5 3zM60 12l11-4.5-1.5 4.5-9.5 3z" fill="#e0a800" />
        <rect x="16" y="12" width="44" height="22" rx="1.5" fill={GOLD} />
        <path d="M16 12h44v3h-44z" fill={SHADE} opacity=".35" />
        <path d="M38 12v22" stroke={PINE} strokeWidth="4" />
        <path d="M16 23h44" stroke={PINE} strokeWidth="3" />
        <Zed x={61} y={4} order={1} />
        <Zed x={61} y={4} order={2} />
        <Zed x={61} y={4} order={3} />
      </Part>
    </>
  )
}

function Clinker({ flip, lift }: { flip?: boolean; lift: string }) {
  const look = flip ? TINSEL : HOLLY
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <g className="elf-lunge">
        <Elf
          look={look}
          eyes={flip ? 'happy' : 'droopy'}
          mouth={flip ? 'smile' : 'grin'}
          headClass="elf-rock"
          headStyle={motion([0, 11], { a: '5deg', t: '1.2s' })}
          hatClass="elf-hat-slip"
          hatStyle={motion([0, -8])}
          back={
            <Arm
              look={look}
              className="elf-rock"
              style={motion([-7, -23.5], { a: '12deg', t: '1.2s' })}
              d="M-7-23.5q-6 4-6.5 11"
              hand={[-13.5, -11.5]}
            />
          }
          front={
            <Arm
              look={look}
              className="elf-toast"
              style={motion([8, -23.5], { lift })}
              d="M8-23.5q8-1 12-9"
              hand={[20.5, -32.5]}
            >
              <At x={15.5} y={-44.5}>
                <Mug color={flip ? PINE : RED} />
              </At>
              <circle className="elf-splash" cx="22" cy="-50" r="1.5" fill={CREAM} />
              <circle className="elf-splash" cx="17" cy="-51" r="1.2" fill={CREAM} />
            </Arm>
          }
        />
      </g>
    </g>
  )
}

export function ClinkArt() {
  return (
    <Part w={112} h={64} className="elf-part-mid">
      <At x={21} y={62.5}>
        <Clinker lift="-34deg" />
      </At>
      <At x={91} y={62.5}>
        <Clinker flip lift="30deg" />
      </At>
    </Part>
  )
}

export function StackArt() {
  const look = BERRY
  return (
    <Part w={50} h={64} className="elf-part-run elf-part-creep">
      <At x={15} y={62.5}>
        <Elf
          look={look}
          eyes="wide"
          mouth="wobble"
          headTurn={-9}
          headClass="elf-rock"
          headStyle={motion([0, 11], { a: '4deg', t: '0.6s' })}
          legs={
            <>
              <g className="elf-bob" style={motion(null, { y: '-2.5px', t: '0.3s' })}>
                <At x={-4.5} y={-12.5}>
                  <Leg look={look} flip />
                </At>
              </g>
              <g className="elf-bob" style={motion(null, { y: '-2.5px', t: '0.3s', d: '-0.3s' })}>
                <At x={4.5} y={-12.5}>
                  <Leg look={look} flip />
                </At>
              </g>
            </>
          }
          front={
            <>
              <g className="elf-rock" style={motion([18, -17], { a: '3deg', t: '0.7s' })}>
                <Present x={8} y={-31} w={20} h={14} box={RED_DEEP} ribbon={CREAM} bow={false} />
                <g className="elf-rock" style={motion([18, -31], { a: '5deg', t: '0.7s', d: '-0.2s' })}>
                  <Present x={10} y={-42} w={16} h={11} bow={false} />
                  <g className="elf-rock" style={motion([18, -42], { a: '7deg', t: '0.7s', d: '-0.4s' })}>
                    <Present x={12.5} y={-51} w={11} h={9} box={GREEN} ribbon={CREAM} bow={false} />
                    <g className="elf-rock" style={motion([18, -51], { a: '9deg', t: '0.7s', d: '-0.6s' })}>
                      <Present x={14.5} y={-58} w={7} h={7} box={CREAM} ribbon={RED} />
                    </g>
                  </g>
                </g>
              </g>
              <Arm look={look} d="M6-22q6 5 12 5.5" hand={[18.5, -16.5]} />
            </>
          }
        />
      </At>
    </Part>
  )
}

export function TadaArt() {
  const look = TINSEL
  return (
    <>
      <Part w={54} h={64}>
        <At x={22} y={62.5}>
          <g className="elf-hop" style={motion(null, { y: '-3px', t: '1.5s' })}>
            <Elf
              look={look}
              eyes="happy"
              mouth="grin"
              headClass="elf-rock"
              headStyle={motion([0, 11], { a: '5deg', t: '0.75s' })}
              back={
                <Arm
                  look={look}
                  className="elf-rock"
                  style={motion([-7, -23.5], { a: '8deg', t: '0.75s' })}
                  d="M-7-23.5q-7-3-9-12"
                  hand={[-16, -36]}
                />
              }
              front={
                <Arm
                  look={look}
                  className="elf-rock"
                  style={motion([8, -23.5], { a: '6deg', t: '0.75s', d: '-0.3s' })}
                  d="M8-23.5q8 0 13 5"
                  hand={[21.5, -18]}
                />
              }
            />
          </g>
        </At>
      </Part>
      <Part w={72} h={34}>
        <g className="elf-pulse" style={motion([36, 34], { sx: '1.03', sy: '0.95', t: '1.5s' })}>
          <path d="M11 33.5q-7-8 1-15 2-9 13-7.5 9-6 18-.5 12-1 14 8.5 7 8-1 14.5z" fill={CREAM} />
          <path d="M12 18.5q8 2 9 9.5l-10 5.5q-6-7 1-15zM43 10.5q8 1 9 8l-10 3z" fill={ROSY} />
          <path d="M28 21q9-3 14 4l-2 8.5h-13z" fill={GREEN} />
          <g fill={TAPE} opacity=".9">
            <rect x="15" y="14" width="13" height="3.6" rx=".8" transform="rotate(-28 21 16)" />
            <rect x="30" y="14" width="14" height="3.6" rx=".8" transform="rotate(14 37 16)" />
            <rect x="44" y="22" width="13" height="3.6" rx=".8" transform="rotate(62 50 24)" />
            <rect x="18" y="26" width="14" height="3.6" rx=".8" transform="rotate(8 25 28)" />
            <rect x="36" y="27" width="12" height="3.6" rx=".8" transform="rotate(-34 42 29)" />
          </g>
          <g transform="rotate(24 31 10)">
            <path d="M31 11q-7-6.5-9-1.5 1.5 4 9 1.5zM31 11q6-7.5 9-3-1 4.5-9 3z" fill={RED} />
            <circle cx="31" cy="10.8" r="2" fill={RED_DEEP} />
          </g>
          <g className="elf-rock" style={motion([56, 19], { a: '16deg', t: '0.5s' })}>
            <path d="M55 20l9-7 1 8.5z" fill={CREAM} />
          </g>
          <path d="M10 22l-5 5" stroke={INK} strokeWidth=".8" />
          <rect x="1" y="26" width="6.5" height="4.6" rx="1" fill={GOLD} transform="rotate(-20 4 28)" />
        </g>
        <g className="elf-blink" style={motion(null, { t: '0.7s' })}>
          <Spark x={6} y={9} r={3.4} />
          <Spark x={66} y={8} r={2.6} color={CREAM} />
        </g>
        <g className="elf-blink" style={motion(null, { t: '0.7s', d: '-0.7s' })}>
          <Spark x={58} y={3.5} r={3} />
          <Spark x={16} y={5} r={2.2} color={CREAM} />
        </g>
      </Part>
    </>
  )
}

export function TapeArt() {
  const look = HOLLY
  return (
    <>
      <Part w={54} h={64}>
        <At x={22} y={62.5}>
          <path d="M-14-.9H60" stroke={TAPE} strokeWidth="1.8" opacity=".9" />
          <g className="elf-tug-body">
            <Elf
              look={look}
              eyes="wide"
              mouth="wobble"
              headClass="elf-rock"
              headStyle={motion([0, 11], { a: '6deg', t: '0.45s' })}
              legs={
                <>
                  <At x={-4.5} y={-12.5}>
                    <Leg look={look} />
                  </At>
                  <rect className="elf-tug-tape" x="2.5" y="-7" width="7" height="7" fill={TAPE} opacity=".9" />
                  <g className="elf-tug-leg">
                    <At x={4.5} y={-12.5}>
                      <Leg look={look} flip />
                    </At>
                  </g>
                </>
              }
              back={
                <Arm
                  look={look}
                  className="elf-rock"
                  style={motion([-7, -23.5], { a: '22deg', t: '0.3s' })}
                  d="M-7-23.5q-8-2-10-9"
                  hand={[-17, -33]}
                />
              }
              front={
                <>
                  <Arm
                    look={look}
                    className="elf-rock"
                    style={motion([8, -23.5], { a: '22deg', t: '0.3s', d: '-0.15s' })}
                    d="M8-23.5q8-2 10-9"
                    hand={[18, -33]}
                  />
                  <g className="elf-rock" style={motion([-6, -52], { a: '18deg', t: '0.4s' })}>
                    <rect x="-15" y="-54" width="10" height="3.4" rx=".8" fill={TAPE} opacity=".9" />
                  </g>
                </>
              }
            />
          </g>
        </At>
      </Part>
      <Part w={62} h={24}>
        <path d="M33 11.5q-7 4-10 11.6H-170" stroke={TAPE} strokeWidth="1.8" fill="none" opacity=".9" />
        <path d="M29 24q-1-10 7-13.5h13q10 1 12 13.5z" fill={RED} />
        <path d="M29 24q0-3 1-5h30q1 2 1 5z" fill={RED_DEEP} />
        <circle cx="46" cy="12.5" r="7" fill={TAPE} />
        <circle cx="46" cy="12.5" r="3.4" fill={CREAM} />
        <circle cx="46" cy="12.5" r="1.4" fill={RED_DEEP} />
        <path d="M31 12.5l3-3.5 1.5 4z" fill={INK} />
      </Part>
    </>
  )
}
