import { useStore } from './state/store'
import Intro from './ui/Intro'
import NowPlaying from './ui/NowPlaying'
import RotateHint from './ui/RotateHint'
import ShiftScreen from './ui/ShiftScreen'
import Summary from './ui/Summary'
import Title from './ui/Title'
import TreeScreen from './ui/TreeScreen'
import WinScreen from './ui/WinScreen'

function CurrentScreen() {
  const screen = useStore((s) => s.screen)
  if (screen === 'intro') return <Intro />
  if (screen === 'shift') return <ShiftScreen />
  if (screen === 'summary') return <Summary />
  if (screen === 'tree') return <TreeScreen />
  if (screen === 'win') return <WinScreen />
  return <Title />
}

export default function App() {
  return (
    <>
      <CurrentScreen />
      <NowPlaying />
      <RotateHint />
    </>
  )
}
