import { useState, type FormEvent } from 'react'
import { formatNumber } from '../game/format'
import { checkClaim, encodeWinCode, formatScore, type ClaimResult } from '../game/winCode'
import { addToHistory, loadHistory, saveHistory, type CheckedEntry } from './history'

const HEADLINES: Record<ClaimResult['status'], string> = {
  legit: 'Legit',
  mismatch: 'Score does not match the code',
  invalid: 'Not a real code',
}

interface Outcome {
  result: ClaimResult
  seenBefore: CheckedEntry | null
}

function when(at: number): string {
  return new Date(at).toLocaleString()
}

export default function CheckPage() {
  const [score, setScore] = useState('')
  const [code, setCode] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [history, setHistory] = useState<CheckedEntry[]>(loadHistory)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const result = checkClaim(score, code)
    let seenBefore: CheckedEntry | null = null
    if (result.status === 'legit' && result.record) {
      const canonical = encodeWinCode(result.record)
      seenBefore = history.find((entry) => entry.code === canonical) ?? null
      if (!seenBefore) {
        const next = addToHistory(history, { code: canonical, record: result.record, at: Date.now() })
        setHistory(next)
        saveHistory(next)
      }
    }
    setOutcome({ result, seenBefore })
  }

  const clearHistory = () => {
    setHistory([])
    saveHistory([])
  }

  const record = outcome?.result.record ?? null

  return (
    <main className="check">
      <h1>Wrapping Rush score check</h1>
      <form className="check-form" onSubmit={onSubmit}>
        <label htmlFor="check-score">Score</label>
        <input
          id="check-score"
          value={score}
          onChange={(e) => setScore(e.target.value)}
          placeholder="52:10"
          inputMode="text"
          autoComplete="off"
        />
        <label htmlFor="check-code">Code</label>
        <input
          id="check-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="XXXXX-XXXXX-XXXXX"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="submit">Check</button>
      </form>

      {outcome && (
        <section className="check-result" data-testid="check-result" data-status={outcome.result.status}>
          <h2>{HEADLINES[outcome.result.status]}</h2>
          {outcome.result.status === 'invalid' && (
            <p>This code was not made by the game, or it was mistyped.</p>
          )}
          {outcome.result.status === 'mismatch' && record && (
            <p>
              The code is real, but it is for a score of <strong>{formatScore(record)}</strong>.
            </p>
          )}
          {record && (
            <dl>
              <dt>Wrapping time</dt>
              <dd>{formatScore(record)}</dd>
              <dt>Shifts</dt>
              <dd>{formatNumber(record.shifts)}</dd>
              <dt>Presents wrapped</dt>
              <dd>{record.wrapped.toLocaleString()}</dd>
            </dl>
          )}
          {outcome.result.warnings.map((warning) => (
            <p key={warning} className="check-warning">
              {warning}
            </p>
          ))}
          {outcome.seenBefore && (
            <p className="check-warning">
              You already checked this exact code on this device on {when(outcome.seenBefore.at)}.
            </p>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className="check-history">
          <h2>Checked on this device</h2>
          <ol>
            {history.map((entry) => (
              <li key={entry.code}>
                <strong>{formatScore(entry.record)}</strong>
                <span>{formatNumber(entry.record.shifts)} shifts</span>
                <code>{entry.code}</code>
                <span>{when(entry.at)}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="check-clear" onClick={clearHistory}>
            Clear list
          </button>
        </section>
      )}
    </main>
  )
}
