import { memo, useEffect, useState, useRef, useCallback } from 'react'
import './LoadingScreen.css'

const FUR_COUNT = 31
const LAMP_COUNT = 28

const furIndices = Array.from({ length: FUR_COUNT }, (_, i) => FUR_COUNT - i)
const lampIndices = Array.from({ length: LAMP_COUNT }, (_, i) => i + 1)

const EffectBrush = memo(function EffectBrush() {
  return (
    <div className="effect-brush">
      {furIndices.map((n) => (
        <span key={n} className={`fur-${n}`} />
      ))}
    </div>
  )
})

const EffectLumieres = memo(function EffectLumieres() {
  return (
    <div className="effect-lumieres">
      {lampIndices.map((n) => (
        <span key={n} className={`lamp-${n}`} />
      ))}
    </div>
  )
})

const LetterIntro = memo(function LetterIntro({ letter }) {
  return (
    <netflixintro letter={letter}>
      <div className="helper-1">
        <EffectBrush />
        <EffectLumieres />
      </div>
      <div className="helper-2">
        <EffectBrush />
      </div>
      <div className="helper-3">
        <EffectBrush />
      </div>
      <div className="helper-4">
        <EffectBrush />
      </div>
    </netflixintro>
  )
})

export default function LoadingScreen({
  text = 'XIM',
  letter,
  duration = 4200,
  onFadeStart,
  onComplete,
}) {
  const [started, setStarted] = useState(false)
  const [needsClick, setNeedsClick] = useState(false)
  const [fading, setFading] = useState(false)

  const audioRef = useRef(null)
  const startedRef = useRef(false)

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio('/intro.mp3')
      audio.preload = 'auto'
      audio.volume = 1.0
      audioRef.current = audio
    }
    return audioRef.current
  }, [])

  const startIntro = useCallback(() => {
    if (startedRef.current) return
    startedRef.current = true
    setNeedsClick(false)
    setStarted(true)

    const audio = getAudio()
    audio.currentTime = 0
    audio.play().catch((err) => {
      console.warn('Audio play error:', err)
    })
  }, [getAudio])

  useEffect(() => {
    const audio = getAudio()

    // Attempt autoplay immediately
    audio
      .play()
      .then(() => {
        // Autoplay succeeded without user gesture
        startedRef.current = true
        setStarted(true)
      })
      .catch(() => {
        // Autoplay blocked by browser policy; wait for user click/tap
        setNeedsClick(true)
      })

    const handleWindowGesture = () => {
      startIntro()
    }

    window.addEventListener('pointerdown', handleWindowGesture)
    window.addEventListener('keydown', handleWindowGesture)

    return () => {
      window.removeEventListener('pointerdown', handleWindowGesture)
      window.removeEventListener('keydown', handleWindowGesture)
      audio.pause()
    }
  }, [getAudio, startIntro])

  const onFadeStartRef = useRef(onFadeStart)

  useEffect(() => {
    onFadeStartRef.current = onFadeStart
  }, [onFadeStart])

  // Countdown duration starts only once audio & animation actually start
  useEffect(() => {
    if (!started) return

    const timer = setTimeout(() => {
      onFadeStartRef.current?.()
      setFading(true)
    }, duration)

    return () => clearTimeout(timer)
  }, [started, duration])

  useEffect(() => {
    if (!fading) return

    const fadeTimer = setTimeout(() => {
      if (onComplete) {
        onComplete()
      }
    }, 600)

    return () => clearTimeout(fadeTimer)
  }, [fading, onComplete])

  const characters = (text || letter || 'XIM').split('')

  return (
    <div
      id="container"
      className={fading ? 'fade-out' : ''}
      onClick={!started ? startIntro : undefined}
      style={{ cursor: needsClick && !started ? 'pointer' : 'default' }}
    >
      {needsClick && !started && (
        <button
          type="button"
          className="intro-play-btn"
          onClick={startIntro}
          aria-label="Play"
        >
          <svg viewBox="0 0 24 24" width="46" height="46" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      )}

      {started && (
        characters.length > 1 ? (
          <div className="intro-word">
            {characters.map((char, idx) => (
              <LetterIntro key={`${char}-${idx}`} letter={char} />
            ))}
          </div>
        ) : (
          <LetterIntro letter={characters[0] || 'X'} />
        )
      )}
    </div>
  )
}
