import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './AboutVideoHud.css'

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5.2v13.6L18.5 12 7 5.2z" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6.5 5h3.8v14H6.5V5zm7.2 0h3.8v14h-3.8V5z" />
    </svg>
  )
}

function VolumeOnIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z"
        fill="currentColor"
      />
      <path
        d="M16.5 8.5C17.7 9.6 18.3 10.8 18.3 12C18.3 13.2 17.7 14.4 16.5 15.5M19 6.2C20.9 7.8 21.8 9.8 21.8 12C21.8 14.2 20.9 16.2 19 17.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function VolumeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z"
        fill="currentColor"
      />
      <path
        d="M16.5 9.5L21 14M21 9.5L16.5 14"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  )
}

function FullscreenIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CloseXIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5 5L15 15M15 5L5 15"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function AboutVideoHud({ open, onClose }) {
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const progressTrackRef = useRef(null)
  const userMutedRef = useRef(false)
  const unlockCleanupRef = useRef(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  const clearGestureUnlock = useCallback(() => {
    unlockCleanupRef.current?.()
    unlockCleanupRef.current = null
  }, [])

  const handleClose = useCallback(() => {
    clearGestureUnlock()
    if (document.fullscreenElement === containerRef.current) {
      document.exitFullscreen().catch(() => {})
    }
    const video = videoRef.current
    if (video) {
      video.pause()
      video.currentTime = 0
    }
    setIsPlaying(false)
    setCurrentTime(0)
    onClose?.()
  }, [clearGestureUnlock, onClose])

  // Start /videos/about-archive.mp4 playback whenever the HUD popup opens
  useEffect(() => {
    const video = videoRef.current
    if (!open || !video) return undefined

    let cancelled = false
    userMutedRef.current = false
    if (video.currentTime > 0.05) {
      video.currentTime = 0
    }
    video.defaultMuted = false
    video.muted = false
    video.volume = 1

    const bindGestureUnmute = () => {
      clearGestureUnlock()
      const unmuteOnGesture = () => {
        clearGestureUnlock()
        if (cancelled || userMutedRef.current) return
        const el = videoRef.current
        if (!el) return
        el.muted = false
        el.volume = 1
        setIsMuted(false)
        if (el.paused) {
          el.play().catch(() => {})
        }
      }
      window.addEventListener('pointerdown', unmuteOnGesture, { capture: true, passive: true })
      window.addEventListener('keydown', unmuteOnGesture, { capture: true, passive: true })
      window.addEventListener('touchstart', unmuteOnGesture, { capture: true, passive: true })
      unlockCleanupRef.current = () => {
        window.removeEventListener('pointerdown', unmuteOnGesture, { capture: true })
        window.removeEventListener('keydown', unmuteOnGesture, { capture: true })
        window.removeEventListener('touchstart', unmuteOnGesture, { capture: true })
      }
    }

    const startPlayback = async () => {
      try {
        await video.play()
        if (cancelled) return
        setIsMuted(video.muted)
        setIsPlaying(true)
      } catch (err) {
        if (cancelled) return
        // Ignore play/pause races (e.g., StrictMode cleanup or rapid re-open) so they never mute the video
        if (err?.name === 'AbortError') return

        // Fallback to muted playback only when browser autoplay policy blocks unmuted play on hover
        try {
          video.muted = true
          await video.play()
          if (cancelled) return
          setIsMuted(true)
          setIsPlaying(true)
          bindGestureUnmute()
        } catch {
          if (!cancelled) {
            setIsPlaying(false)
          }
        }
      }
    }

    startPlayback()

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      cancelled = true
      clearGestureUnlock()
      window.removeEventListener('keydown', handleKeyDown)
      video.pause()
    }
  }, [open, handleClose, clearGestureUnlock])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    const nextMuted = !video.muted
    userMutedRef.current = nextMuted
    clearGestureUnlock()
    video.muted = nextMuted
    if (!nextMuted) video.volume = 1
    setIsMuted(video.muted)
  }

  const handleSeek = (e) => {
    const video = videoRef.current
    const track = progressTrackRef.current
    if (!video || !track || !duration) return
    const rect = track.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    video.currentTime = ratio * duration
    setCurrentTime(video.currentTime)
  }

  const toggleFullscreen = () => {
    const container = containerRef.current
    if (!container) return
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      container.requestFullscreen?.().catch(() => {})
    }
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0

  const hudTree = (
    <div
      className={`about-hud-backdrop ${open ? 'is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Synchronize archive video transmission"
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose()
        }
      }}
    >
      <div ref={containerRef} className="about-hud-modal">
        {/* Animated Vector Lines Frame */}
        <svg
          className="hud-vector-svg"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          {/* Outer chamfered perimeter */}
          <path
            className="hud-vec-line hud-vec-outer"
            d="M28 14 H956 L986 44 V562 L958 588 H42 L14 560 V42 L28 14 Z"
            pathLength="100"
          />
          {/* Inner corner brackets */}
          <path
            className="hud-vec-line hud-vec-accent"
            d="M20 76 V34 L38 18 H94"
            pathLength="100"
          />
          <path
            className="hud-vec-line hud-vec-accent"
            d="M904 18 H954 L980 44 V92"
            pathLength="100"
          />
          <path
            className="hud-vec-line hud-vec-accent"
            d="M20 518 V558 L44 582 H96"
            pathLength="100"
          />
          <path
            className="hud-vec-line hud-vec-accent"
            d="M904 582 H956 L980 558 V514"
            pathLength="100"
          />
          {/* Side telemetry leader lines & diamond nodes */}
          <path
            className="hud-vec-line hud-vec-dim"
            d="M4 220 H14 M4 250 H14 M4 280 H14 M986 220 H996 M986 250 H996 M986 280 H996"
            pathLength="100"
          />
          <path
            className="hud-vec-line hud-vec-dim"
            d="M120 14 L138 4 H260 M740 588 L758 596 H880"
            pathLength="100"
          />
        </svg>

        {/* HUD Top Bar + X Cancel Button */}
        <header className="about-hud-header">
          <div className="about-hud-meta">
            <span className="hud-live-dot" aria-hidden="true" />
            <span className="hud-stream-badge">SCSE TRANSMISSION</span>
            <span className="hud-stream-file">FEED // ABOUTVDO.MP4</span>
          </div>

          <button
            type="button"
            className="about-hud-close"
            onClick={handleClose}
            aria-label="Cancel video player"
            title="Close (X)"
          >
            <CloseXIcon />
            <span>X</span>
          </button>
        </header>

        {/* Netflix-Style Video Player — only mount video element when opened so 6.9MB isn't fetched upfront */}
        <div className="nf-player-frame">
          {open && (
            <video
              ref={videoRef}
              className="nf-video-el"
              src="/videos/about-archive.mp4"
              playsInline
              preload="metadata"
              onClick={togglePlay}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onVolumeChange={(e) => setIsMuted(e.currentTarget.muted)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
              onEnded={handleClose}
            />
          )}

          <div className="nf-top-overlay" aria-hidden="true">
            <span className="nf-series-mark">N</span>
            <span className="nf-series-tag">SYNCHRONIZE &bull; SEASON 5</span>
          </div>

          {!isPlaying && (
            <button
              type="button"
              className="nf-center-play"
              onClick={togglePlay}
              aria-label="Play video"
            >
              <PlayIcon />
            </button>
          )}

          <div className="nf-controls-bar">
            <div
              ref={progressTrackRef}
              className="nf-progress-track"
              role="slider"
              tabIndex={0}
              aria-label="Seek video progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration || 100)}
              aria-valuenow={Math.round(currentTime)}
              onClick={handleSeek}
              onKeyDown={(e) => {
                const video = videoRef.current
                if (!video) return
                if (e.key === 'ArrowRight') {
                  video.currentTime = Math.min(duration, video.currentTime + 5)
                } else if (e.key === 'ArrowLeft') {
                  video.currentTime = Math.max(0, video.currentTime - 5)
                }
              }}
            >
              <div className="nf-progress-fill" style={{ width: `${progressPct}%` }}>
                <span className="nf-progress-thumb" />
              </div>
            </div>

            <div className="nf-controls-row">
              <div className="nf-controls-left">
                <button
                  type="button"
                  className="nf-ctrl-btn"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                >
                  {isPlaying ? <PauseIcon /> : <PlayIcon />}
                </button>

                <button
                  type="button"
                  className={`nf-ctrl-btn ${isMuted ? 'is-muted-alert' : ''}`}
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                  title={isMuted ? 'Click to unmute' : 'Mute'}
                >
                  {isMuted ? <VolumeOffIcon /> : <VolumeOnIcon />}
                </button>

                <span className="nf-time-readout">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="nf-controls-right">
                <span className="nf-title-pill">SYNCHRONIZE ARCHIVE</span>
                <button
                  type="button"
                  className="nf-ctrl-btn"
                  onClick={toggleFullscreen}
                  aria-label="Toggle fullscreen"
                >
                  <FullscreenIcon />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(hudTree, document.body) : hudTree
}
