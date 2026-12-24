import type { PresentDef, PresentKind } from '../types'

export const PRESENTS: Record<PresentKind, PresentDef> = {
  small: { kind: 'small', name: 'Small Box', wrapNeeded: 3, cheer: 1, energy: 0, size: 34, color: '#d64541' },
  medium: { kind: 'medium', name: 'Medium Box', wrapNeeded: 12, cheer: 5, energy: 0, size: 44, color: '#2ecc71' },
  large: { kind: 'large', name: 'Large Box', wrapNeeded: 40, cheer: 20, energy: 0, size: 58, color: '#3fa7d6' },
  golden: { kind: 'golden', name: 'Golden Present', wrapNeeded: 30, cheer: 60, energy: 0, size: 40, color: '#f1c40f' },
  cocoa: { kind: 'cocoa', name: 'Cocoa Present', wrapNeeded: 10, cheer: 0, energy: 15, size: 36, color: '#a9714b' },
  awkward: { kind: 'awkward', name: 'Awkward Gift', wrapNeeded: 150, cheer: 120, energy: 0, size: 70, color: '#a56cc1' },
}
