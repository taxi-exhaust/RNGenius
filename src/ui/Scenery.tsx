import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useUI } from './context'
import { art } from './paths'
import { paintSky } from './sky'

const bossLocations = ['crypts', 'burrow', 'cave', 'end', 'oubliette', 'tomb']

const mouse = matchMedia('(hover: hover) and (pointer: fine)')

// Move only the overscanned background. Keep the viewport still during XP drags.
function useParallax(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node || !enabled) return
    let frame = 0
    let x = 0
    let y = 0
    const move = (e: PointerEvent) => {
      if (!mouse.matches || e.pointerType !== 'mouse' || e.buttons) return
      x = 14 * (1 - (2 * e.clientX) / innerWidth)
      y = 10 * (1 - (2 * e.clientY) / innerHeight)
      if (!frame) {
        frame = requestAnimationFrame(() => {
          node.style.translate = `${Math.round(x)}px ${Math.round(y)}px`
          frame = 0
        })
      }
    }
    const reset = () => {
      cancelAnimationFrame(frame)
      frame = 0
      node.style.removeProperty('translate')
    }
    window.addEventListener('pointermove', move)
    document.addEventListener('pointerleave', reset)
    window.addEventListener('blur', reset)
    mouse.addEventListener('change', reset)
    return () => {
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', reset)
      window.removeEventListener('blur', reset)
      mouse.removeEventListener('change', reset)
      reset()
    }
  }, [enabled])
  return ref
}

function Sky() {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    const observer = new ResizeObserver(() => paintSky(canvas))
    observer.observe(canvas)
    paintSky(canvas)
    return () => observer.disconnect()
  }, [])
  return <canvas ref={ref} />
}

export function Scenery({ brightness, parallax }: { brightness: number; parallax: boolean }) {
  const panorama = useParallax(parallax)
  const { page, boss, home } = useUI()
  const scene = {
    'frozen-corpses': 'mine',
    'crystal-nucleus': 'nucleus',
    catacombs: 'dungeon',
    slayer: bossLocations[boss],
    experimentation: 'library',
  }[page]
  // Keep the last scenery visible until the sweep finishes.
  const [previous, setPrevious] = useState<string>()
  return (
    <div className="scenery" aria-hidden="true" style={{ filter: `brightness(${brightness}%)` }}>
      <div ref={panorama} className="panorama" data-parallax={parallax}>
        {home ? (
          <Sky />
        ) : (
          <>
            {previous && previous !== scene && <img data-scene={previous} src={art(previous)} alt="" />}
            <img
              className="landscape"
              key={scene}
              data-scene={scene}
              src={art(scene)}
              alt=""
              fetchPriority="high"
              onLoad={(e) => {
                e.currentTarget.classList.add('visible')
                if (!e.currentTarget.getAnimations().length) setPrevious(scene)
              }}
              onAnimationEnd={() => setPrevious(scene)}
            />
          </>
        )}
      </div>
    </div>
  )
}
