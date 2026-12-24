import type { PresentDef, PresentKind } from '../types'

export const PRESENTS: Record<PresentKind, PresentDef> = {
  small: { kind: 'small', name: 'Small Box', wrapNeeded: 3, cheer: 1, energy: 0, size: 34, color: '#d64541' },
  medium: { kind: 'medium', name: 'Medium Box', wrapNeeded: 36, cheer: 13, energy: 0, size: 44, color: '#2ecc71' },
  large: { kind: 'large', name: 'Large Box', wrapNeeded: 240, cheer: 100, energy: 0, size: 58, color: '#3fa7d6' },
  golden: { kind: 'golden', name: 'Golden Present', wrapNeeded: 500, cheer: 500, energy: 0, size: 40, color: '#f1c40f' },
  cocoa: { kind: 'cocoa', name: 'Cocoa Present', wrapNeeded: 20, cheer: 0, energy: 15, size: 36, color: '#a9714b' },
  awkward: { kind: 'awkward', name: 'Awkward Gift', wrapNeeded: 1500, cheer: 680, energy: 0, size: 70, color: '#a56cc1' },
}
