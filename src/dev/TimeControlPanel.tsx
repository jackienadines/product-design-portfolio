import { useEffect, useSyncExternalStore } from 'react'
import {
  FRAME_MS,
  getTimeState,
  subscribeTime,
  timeControls,
} from './timeControl'
import './timeControl.css'

const SPEEDS = [1, 0.5, 0.25, 0.1]

// Keyboard: P play/pause · . next frame · > (shift + .) ten frames
export default function TimeControlPanel() {
  const { playing, speed, framesSincePause } = useSyncExternalStore(
    subscribeTime,
    getTimeState,
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'p' || e.key === 'P') timeControls.togglePlay()
      else if (e.key === '.') timeControls.step(1)
      else if (e.key === '>') timeControls.step(10)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="time-control" role="toolbar" aria-label="Animation time control">
      <button
        onClick={timeControls.togglePlay}
        title="Play / pause (P)"
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <button onClick={() => timeControls.step(1)} title="Next frame (.)">
        +1
      </button>
      <button onClick={() => timeControls.step(10)} title="Ten frames (shift + .)">
        +10
      </button>

      <span className="time-control-divider" />

      {SPEEDS.map((s) => (
        <button
          key={s}
          className={s === speed ? 'is-active' : undefined}
          onClick={() => timeControls.setSpeed(s)}
          title={`Play at ${s}× speed`}
        >
          {s}×
        </button>
      ))}

      <span className="time-control-readout">
        {playing
          ? speed === 1
            ? 'Playing'
            : `Slow motion ${speed}×`
          : `Paused · frame ${framesSincePause} · ${Math.round(framesSincePause * FRAME_MS)} ms`}
      </span>
    </div>
  )
}
