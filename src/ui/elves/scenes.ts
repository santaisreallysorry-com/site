import type { ComponentType } from 'react'
import type { SceneLayout } from './cast'
import {
  BoxNapArt,
  ClinkArt,
  ConductArt,
  DangleArt,
  JuggleArt,
  NogArt,
  SledArt,
  StackArt,
  TadaArt,
  TapeArt,
  WrapArt,
} from './sceneArt'

export interface ElfScene {
  id: string
  quips: string[]
  layout: SceneLayout
  Art: ComponentType
}

export const SCENES: ElfScene[] = [
  {
    id: 'nog',
    quips: [
      'hic!',
      'one more nog...',
      "floor's wobbly",
      "I'm fine. FINE.",
      "nog o'clock!",
      'hic... pardon',
      'shh... napping',
    ],
    layout: { tall: 64, width: 130, bubbleX: 40, bubbleY: 35, minScale: 0.55 },
    Art: NogArt,
  },
  {
    id: 'dangle',
    quips: ['which way up?', 'bit of help?', 'hello, ceiling', 'I meant to', 'all going well'],
    layout: { tall: 76, width: 100, bubbleX: 50, bubbleY: 23, minScale: 0.5 },
    Art: DangleArt,
  },
  {
    id: 'wrap',
    quips: ['hold still!', 'he said wrap it', 'more tape!', 'one more bow', 'mmf! mmf!'],
    layout: { tall: 64, width: 130, bubbleX: 40, bubbleY: 35, minScale: 0.55 },
    Art: WrapArt,
  },
  {
    id: 'sled',
    quips: ['wheee!', 'no brakes!', 'faster, box!', 'mind the tree!', 'best sleigh yet'],
    layout: { tall: 40, width: 72, bubbleX: 30, bubbleY: 33, minScale: 0.55 },
    Art: SledArt,
  },
  {
    id: 'juggle',
    quips: ['one of three!', "don't look", 'oops', 'nobody saw that', 'juggling-ish'],
    layout: { tall: 76, width: 102, bubbleX: 40, bubbleY: 35, minScale: 0.5 },
    Art: JuggleArt,
  },
  {
    id: 'conduct',
    quips: ['louder, mugs!', 'from the top!', 'tenors, please', 'flat. all flat.', 'bravo, me'],
    layout: { tall: 64, width: 126, bubbleX: 44, bubbleY: 35, minScale: 0.55 },
    Art: ConductArt,
  },
  {
    id: 'boxnap',
    quips: ['seen Nutmeg?', 'he was just here', "who's snoring?", 'not the box, no', "break's over!"],
    layout: { tall: 64, width: 130, bubbleX: 40, bubbleY: 36, minScale: 0.55 },
    Art: BoxNapArt,
  },
  {
    id: 'clink',
    quips: ['cheers!', 'missed again', 'hold still, you', 'to wrapping!', 'second try...'],
    layout: { tall: 64, width: 112, bubbleX: 18, bubbleY: 65, minScale: 0.62 },
    Art: ClinkArt,
  },
  {
    id: 'stack',
    quips: ['shh... shh...', 'easy does it', 'nobody wobble', 'is it clear?', 'left? my left?'],
    layout: { tall: 64, width: 50, bubbleX: 14, bubbleY: 65, minScale: 0.62 },
    Art: StackArt,
  },
  {
    id: 'tada',
    quips: ['ta-da!', 'nailed it', "it's a... gift", 'guess what!', 'tape fixes all', 'all my own work'],
    layout: { tall: 64, width: 126, bubbleX: 40, bubbleY: 35, minScale: 0.55 },
    Art: TadaArt,
  },
  {
    id: 'tape',
    quips: ['who taped me?', 'I live here now', 'send scissors', 'sticky business', "shoe's staying"],
    layout: { tall: 64, width: 116, bubbleX: 40, bubbleY: 35, minScale: 0.55 },
    Art: TapeArt,
  },
]
