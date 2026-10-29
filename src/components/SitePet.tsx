import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

type Point = { x: number; y: number }

type SitePetProps = {
  onAsk: () => void
}

const PET_WIDTH = 76
const PET_HEIGHT = 96
const EDGE_GAP = 20
const DRAG_THRESHOLD = 8
const STEP_MS = 900
const BUBBLE_HOLD_MS = 10000
const BUBBLE_POP_MS = 420


function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function navClearance() {
  const nav = document.querySelector<HTMLElement>('.top-nav')
  return (nav?.getBoundingClientRect().height ?? 64) + EDGE_GAP
}

function restPoint(): Point {
  return {
    x: window.innerWidth - PET_WIDTH - EDGE_GAP,
    y: navClearance(),
  }
}

function tourPoints(): Point[] {
  const rest = restPoint()
  return [
    { x: window.innerWidth + 12, y: rest.y + 36 },
    { x: window.innerWidth * 0.55, y: rest.y + 18 },
    { x: window.innerWidth * 0.78, y: rest.y + 6 },
    rest,
  ]
}

function SitePet({ onAsk }: SitePetProps) {
  const [dismissed, setDismissed] = useState(false)
  const [point, setPoint] = useState<Point>({ x: -PET_WIDTH, y: 0 })
  const [gliding, setGliding] = useState(false)
  const [walking, setWalking] = useState(false)
  const [settled, setSettled] = useState(false)
  const [bubbleVisible, setBubbleVisible] = useState(false)
  const [bubblePopping, setBubblePopping] = useState(false)
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  })
  const pointRef = useRef(point)
  const tourTimers = useRef<number[]>([])

  pointRef.current = point

  useEffect(() => {
    const timers: number[] = []
    const points = prefersReducedMotion() ? [restPoint()] : tourPoints()
    setPoint(points[0])
    setWalking(points.length > 1)

    const begin = window.setTimeout(() => {
      if (points.length === 1) {
        setWalking(false)
        setSettled(true)
        return
      }
      setGliding(true)
      points.slice(1).forEach((next, index) => {
        const timerId = window.setTimeout(() => {
          setPoint(next)
          if (index === points.length - 2) {
            const done = window.setTimeout(() => {
              setGliding(false)
              setWalking(false)
              setSettled(true)
            }, STEP_MS)
            timers.push(done)
            tourTimers.current.push(done)
          }
        }, STEP_MS * index)
        timers.push(timerId)
        tourTimers.current.push(timerId)
      })
    }, 40)
    timers.push(begin)
    tourTimers.current.push(begin)

    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId))
    }
  }, [])

  useEffect(() => {
    if (!settled) {
      return
    }
    const timers: number[] = []
    const later = (delay: number, action: () => void) => {
      timers.push(window.setTimeout(action, delay))
    }
    later(350, () => {
      setBubblePopping(false)
      setBubbleVisible(true)
    })
    later(350 + BUBBLE_HOLD_MS, () => setBubblePopping(true))
    later(350 + BUBBLE_HOLD_MS + BUBBLE_POP_MS, () => {
      setBubbleVisible(false)
      setBubblePopping(false)
    })
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId))
    }
  }, [settled])

  function stopTour() {
    tourTimers.current.forEach((timerId) => window.clearTimeout(timerId))
    tourTimers.current = []
    setGliding(false)
    setWalking(false)
    setSettled(true)
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) {
      return
    }
    stopTour()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      originX: pointRef.current.x,
      originY: pointRef.current.y,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag.active) {
      return
    }
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      drag.moved = true
    }
    if (!drag.moved) {
      return
    }
    setPoint({
      x: clamp(drag.originX + dx, EDGE_GAP, window.innerWidth - PET_WIDTH - EDGE_GAP),
      y: clamp(drag.originY + dy, navClearance(), window.innerHeight - PET_HEIGHT - EDGE_GAP),
    })
  }

  function onPointerUp() {
    dragRef.current.active = false
  }

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    if (dragRef.current.moved) {
      event.preventDefault()
      dragRef.current.moved = false
      return
    }
    onAsk()
  }

  function dismiss(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    setDismissed(true)
  }

  if (dismissed) {
    return null
  }

  const className = [
    'site-pet',
    gliding ? 'site-pet--glide' : '',
    walking ? 'site-pet--walk' : 'site-pet--idle',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={className} style={{ left: point.x, top: point.y }}>
      {bubbleVisible ? (
        <p className={`site-pet-bubble${bubblePopping ? ' site-pet-bubble--pop' : ''}`} role="status">
          Hey, I'm Ardit's assistant,
          <br />
          ask me something
        </p>
      ) : null}
      <button className="site-pet-close" type="button" aria-label="Hide companion" onClick={dismiss}>
        ×
      </button>
      <button
        className="site-pet-figure"
        type="button"
        aria-label="Ask about Ardit"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
      >
        <span className="site-pet-sprite" aria-hidden="true">
          <PetSprite />
        </span>
        <span className="site-pet-label">Ask</span>
      </button>
    </div>
  )
}

function PetSprite() {
  return (
    <svg viewBox="0 0 64 72" width="64" height="72">
      <rect x="18" y="8" width="28" height="24" rx="6" fill="var(--surface-raised)" stroke="var(--line-strong)" />
      <rect x="22" y="12" width="20" height="14" rx="3" fill="var(--accent)" />
      <rect x="26" y="16" width="3" height="4" fill="var(--accent-contrast)" />
      <rect x="35" y="16" width="3" height="4" fill="var(--accent-contrast)" />
      <rect x="28" y="22" width="8" height="2" rx="1" fill="var(--accent-contrast)" />
      <rect x="16" y="34" width="32" height="22" rx="8" fill="var(--surface)" stroke="var(--line-strong)" />
      <rect x="28" y="42" width="8" height="6" rx="2" fill="var(--accent)" />
      <rect x="10" y="38" width="8" height="6" rx="2" fill="var(--surface-raised)" stroke="var(--line-strong)" />
      <rect x="46" y="38" width="8" height="6" rx="2" fill="var(--surface-raised)" stroke="var(--line-strong)" />
      <rect className="site-pet-foot site-pet-foot--left" x="22" y="56" width="8" height="8" rx="2" fill="var(--text-soft)" />
      <rect className="site-pet-foot site-pet-foot--right" x="34" y="56" width="8" height="8" rx="2" fill="var(--text-soft)" />
    </svg>
  )
}

export default SitePet
