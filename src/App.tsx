import { useStore } from './state/store'
import ShiftScreen from './ui/ShiftScreen'
import Summary from './ui/Summary'
import Title from './ui/Title'
import TreeScreen from './ui/TreeScreen'
import WinScreen from './ui/WinScreen'

export default function App() {
  const screen = useStore((s) => s.screen)
  if (screen === 'shift') return <ShiftScreen />
  if (screen === 'summary') return <Summary />
  if (screen === 'tree') return <TreeScreen />
  if (screen === 'win') return <WinScreen />
  return <Title />
}
