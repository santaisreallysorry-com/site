import type { PresentDef, PresentKind } from '../types'

export const PRESENTS: Record<PresentKind, PresentDef> = {
  small: { kind: 'small', name: 'Small Box', wrapNeeded: 3, cheer: 1, energy: 0, size: 46, color: '#d64541' },
  medium: { kind: 'medium', name: 'Medium Box', wrapNeeded: 30, cheer: 10, energy: 0, size: 60, color: '#2ecc71' },
  large: { kind: 'large', name: 'Large Box', wrapNeeded: 160, cheer: 60, energy: 0, size: 78, color: '#3fa7d6' },
  golden: { kind: 'golden', name: 'Golden Present', wrapNeeded: 300, cheer: 150, energy: 0, size: 56, color: '#f1c40f' },
  cocoa: { kind: 'cocoa', name: 'Cocoa Present', wrapNeeded: 20, cheer: 0, energy: 15, size: 50, color: '#a9714b' },
  awkward: { kind: 'awkward', name: 'Awkward Gift', wrapNeeded: 900, cheer: 250, energy: 0, size: 100, color: '#a56cc1' },
}
