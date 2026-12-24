export interface Sfx {
  unlock(): void
  setMuted(muted: boolean): void
  isMuted(): boolean
  click(): void
  miss(): void
  wrap(progress: number): void
  stage(stage: number): void
  crit(): void
  pop(size: number): void
  energy(): void
  cane(): void
  exhausted(): void
  buy(): void
  win(): void
}

export const sfx: Sfx = {
  unlock() {},
  setMuted() {},
  isMuted: () => false,
  click() {},
  miss() {},
  wrap() {},
  stage() {},
  crit() {},
  pop() {},
  energy() {},
  cane() {},
  exhausted() {},
  buy() {},
  win() {},
}
