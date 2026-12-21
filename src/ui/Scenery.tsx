import { useState } from 'react'
import { useUI } from './context'
import { art } from './paths'

const bossLocations = ['crypts', 'burrow', 'cave', 'end', 'oubliette', 'tomb']

export function Scenery({ brightness }: { brightness: number }) {
  const { page, boss } = useUI()
  const scene = {
    'frozen-corpses': 'mine',
    'crystal-nucleus': 'nucleus',
    catacombs: 'dungeon',
    slayer: bossLocations[boss],
    experimentation: 'library',
  }[page]
  // Keep the last scene underneath until its replacement has finished fading in.
  const [previous, setPrevious] = useState(scene)
  return (
    <div className="scenery" aria-hidden="true">
      <div className="panorama" style={{ filter: 'brightness(' + brightness + '%)' }}>
        {previous !== scene && <img data-scene={previous} src={art(previous)} alt="" />}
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
          onTransitionEnd={() => setPrevious(scene)}
        />
      </div>
      <div className="atmosphere" />
    </div>
  )
}

// An isometric plinth for the original transparent in-game renders. All the
// faces pick up the current activity colour, including the floating fragments.
function Cube({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 40})`}>
      <path d="M0 10 20 0 40 10 40 32 20 42 0 32Z" fill="var(--hue)" />
      <path d="M0 10 20 0 40 10 20 20Z" fill="currentColor" />
      <path d="M0 10 20 20V42L0 32Z" fill="currentColor" opacity=".46" />
      <path d="M20 20 40 10V32L20 42Z" fill="#060d21" opacity=".38" />
      <path d="M0 10 20 20 40 10M20 20V42" stroke="#fff" opacity=".52" fill="none" />
    </g>
  )
}

export function Showcase({ model }: { model: string }) {
  return (
    <span className="showcase" aria-hidden="true">
      <svg viewBox="0 0 400 240" fill="none">
        <g className="shards">
          <g opacity=".65">
            <Cube x={284} y={65} size={46} />
            <Cube x={55} y={126} size={27} />
            <Cube x={105} y={46} size={10} />
            <Cube x={352} y={119} size={14} />
          </g>
          <Cube x={80} y={90} size={18} />
          <Cube x={313} y={141} size={23} />
          <Cube x={273} y={32} size={12} />
        </g>
        <g stroke="currentColor" strokeLinejoin="round">
          <path d="M60 167 200 105 340 167 200 229Z" strokeDasharray="4 5" opacity=".69" />
          <path d="M87 169 200 121 313 169 313 181 200 230 87 181Z" fill="var(--night)" />
          <path d="M87 181V169L200 218V230Z" fill="var(--hue)" stroke="none" opacity=".7" />
          <path d="M87 169 200 121 313 169 200 218Z" fill="var(--selected)" />
          <path d="M88 173 200 222 312 173M200 218V230" />
          <path d="M101 169 200 127 299 169 200 212Z" opacity=".72" />
          <path d="M125 153 237 202M163 137 275 186M275 153 163 202M237 137 125 186" opacity=".32" />
        </g>
        <g className="glints" fill="currentColor">
          <path d="M49 66h4v7h7v4h-7v7h-4v-7h-7v-4h7zM345 43h3v5h5v3h-5v5h-3v-5h-5v-3h5z" />
          <path d="M19 141h4v4h-4zM141 28h5v5h-5zM300 190h6v6h-6zM383 88h4v4h-4zM63 187h5v5h-5zM96 62h4v4h-4zM261 64h3v3h-3z" />
          <path fill="white" d="M118 103h4v5h5v4h-5v5h-4v-5h-5v-4h5zM278 117h4v6h6v4h-6v6h-4v-6h-6v-4h6z" />
        </g>
      </svg>
      <img src={art(model)} key={model} alt="" draggable="false" className={'feature ' + model} />
    </span>
  )
}
