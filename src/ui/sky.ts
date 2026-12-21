// The start screen is drawn once at pixel-art resolution. A fixed seed keeps
// the same terrain when the picker is reopened, including after a resize.
export function paintSky(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  // Match the picker breakpoint, including the 18px parallax margin on each side.
  const portrait = canvas.clientWidth <= 700 + 36
  const scale = Math.min(canvas.clientWidth / (portrait ? 296 : 520), canvas.clientHeight / 252)
  if (!scale) return
  const w = Math.round(canvas.clientWidth / scale)
  const h = Math.round(canvas.clientHeight / scale)
  if (canvas.width === w && canvas.height === h) return
  canvas.width = w
  canvas.height = h
  let seed = 41
  function random(n: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor((seed / 2147483647) * n)
  }
  const rect = (color: string, x: number, y: number, width = 1, height = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.floor(x), Math.floor(y), width, height)
  }
  const star = (x: number, y: number, r: number, color: string) => {
    rect(color, x - r, y, 2 * r + 1)
    rect(color, x, y - r, 1, 2 * r + 1)
    if (r) rect('#fffbe5', x, y)
  }

  // Flat bands of twilight, broken up by stepped cloud banks.
  const horizon = [
    '#0c0d2b',
    '#111439',
    '#151946',
    '#191e55',
    '#212366',
    '#2d2876',
    '#3c3087',
    '#53399b',
    '#7547ac',
    '#9851b1',
    '#c760ac',
    '#ed7e9c',
    '#ffa189',
    '#ffd492',
  ]
  const bands = [0, 0.14, 0.27, 0.39, 0.5, 0.56, 0.61, 0.66, 0.7, 0.735, 0.765, 0.79, 0.81, 0.825]
  bands.forEach((y, i) => rect(horizon[i], 0, h * y, w, h))
  for (let i = 0; i < (w * h) / 450; i++) {
    const x = random(w)
    const y = random(h * 0.74)
    const large = random(13) === 0 && (y < h * 0.22 || Math.abs(x - w / 2) > w * 0.23)
    const radius = large ? 1 + random(2) : 0
    const color = ['#52518e', '#6664b2', '#847dcc', '#e2c6fc'][random(4)]
    // Leave room for both lines of copy as the pointer moves the sky.
    if (y > h * (portrait ? 0.1 : 0.22) && y < h * 0.62 && Math.abs(x - w / 2) < w * (portrait ? 0.43 : 0.22))
      continue
    star(x, y, radius, color)
  }
  const meteors = portrait
    ? [
        [0.12, 0.1],
        [0.28, 0.074],
      ]
    : [
        [0.23, 0.16],
        [0.27, 0.1],
        [0.79, 0.245],
      ]
  for (const [x, y] of meteors) {
    for (let i = 0; i < 14; i++)
      rect(['#c0dafa', '#7774df', '#474791', '#29295d'][Math.floor(i / 4)], w * x + i * 2, h * y - i, 2)
    star(w * x, h * y, 1, '#bdf6ff')
  }
  // Each ridge has a lit upper edge, a body and occasional outlying wisps.
  function bank(base: number, depth: number, body: string, light: string) {
    let drift = 0
    for (let x = 0; x < w;) {
      const length = 3 + random(9)
      drift = Math.max(-depth, Math.min(depth, drift + random(7) - 3))
      const y = h * base + drift - Math.abs(x / w - 0.5) ** 2 * depth * 6
      rect(light, x, y - 2, length, h)
      rect(body, x, y, length, h)
      if (!random(3)) rect(light, x - 3, y - 5 - random(5), random(8) + 2)
      x += length
    }
  }
  for (let i = 0; i < w / 9; i++) {
    const x = random(w)
    const y = h * (0.68 + random(14) * 0.01)
    const color = y > h * 0.76 ? '#ffad99' : '#b672c9'
    const width = 6 + random(25)
    rect(color, x, y, width)
    rect(color, x + width / 3, y - 1, Math.floor(width / 3))
  }
  bank(0.844, 7, '#ad559d', '#ef84a7')
  bank(0.876, 9, '#69429b', '#c268b2')

  // Tiny silhouettes give a sense of scale beyond the two foreground islands.
  function distant(x: number, y: number, r: number, color: string) {
    for (let i = -r; i < r; i += 2)
      rect(color, x + i, y, 2, Math.floor((r - Math.abs(i)) * 0.7) + 2 + random(4))
    rect(color, x - r / 2, y - r * 0.56, 3, Math.floor(r * 0.6) + 1)
    rect(color, x - r * 0.7, y - r * 0.71, Math.floor(r * 0.7), Math.ceil(r * 0.4))
    rect(color, x + r * 0.23, y - r * 0.23, Math.floor(r * 0.4), Math.ceil(r * 0.3))
    rect(color, x + r * 0.8, y + r * 0.48, 2, 2)
  }
  if (!portrait) {
    distant(0.235 * w, 0.43 * h, 10, '#34347c')
    distant(0.79 * w, 0.47 * h, 8, '#393881')
  }
  distant(0.28 * w, 0.8 * h, 14, '#613c8e')
  distant(0.67 * w, 0.79 * h, 11, '#673e90')
  distant(0.58 * w, 0.815 * h, 5, '#aa569a')
  bank(0.91, 9, '#393072', '#814daf')
  bank(0.945, 8, '#24204e', '#503588')
  bank(0.97, 7, '#121332', '#2b245e')

  // Isometric blocks. Drawing one column at a time gives clean 2:1 stairs
  // on the top face, with different lighting on the two vertical faces.
  function block(x: number, y: number, r: number, height: number, colors: string[], grass = false) {
    for (let i = -r; i < r; i++) {
      const edge = Math.floor((i < 0 ? -1 - i : i) / 2)
      const top = y + edge
      const bottom = y + r - 1 - edge
      rect(colors[0], x + i, top, 1, bottom - top + 1)
      const side = i < 0 ? 1 : 2
      rect(colors[side], x + i, bottom, 1, height)
      if (!random(2)) rect('#13102d44', x + i, bottom + random(height - 1), 1, 2)
      if (!random(3)) rect('#ffe39840', x + i, top + random(bottom - top))
      if (grass) {
        rect(side === 1 ? '#287562' : '#85af41', x + i, bottom, 1, 2 + random(3))
        if (!random(4)) rect('#cbef5e', x + i, bottom - 1)
      }
    }
  }
  function torch(x: number, y: number) {
    rect('#603434', x - 1, y - 8, 3, 9)
    rect('#ffb242', x, y - 8, 1, 6)
    rect('#ff8c39', x - 2, y - 13, 5, 6)
    rect('#ffc443', x - 1, y - 15, 3, 7)
    rect('#fff7ab', x - 1, y - 12, 3, 4)
    rect('#ffd860', x + 2, y - 17)
    rect('#fe8545', x - 2, y - 19)
  }
  const island = (x: number, y: number, gate: boolean) => {
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    const rock = [
      ['#74658c', '#32264d', '#534274'],
      ['#988299', '#42305a', '#695080'],
      ['#514979', '#241e44', '#3c3563'],
    ]
    const dirt = ['#90cc4a', '#643947', '#aa6146']
    // Back to front, with an irregular stone core under the grass.
    for (let row = -5; row <= 5; row++) {
      for (let col = -6; col <= 6; col++) {
        if ((row + col) % 2) continue
        const d = Math.hypot(row, col)
        if (d > 5.1 + random(2)) continue
        const top = row * 4
        const left = col * 8
        const layers = Math.floor(6 - d * 0.83 + random(2))
        for (let l = layers; l >= 1; l--) block(left, top + l * 9, 8, 9, rock[random(3)])
        block(left, top, 8, 9, dirt, true)
        if (col > 3 || col < -3) {
          for (let j = 0; j < 4; j++) rect('#c6ee6d', left + random(8) - 4, top - 1, 1, random(5) + 1)
        }
      }
    }
    for (const col of [-4, -2, 1, 3]) {
      const start = 25 - Math.abs(col) * 2
      const length = 15 + random(7)
      for (let i = 0; i < length; i += 2) {
        rect('#235357', col * 8, start + i, 1, 3)
        rect(i % 4 ? '#2d8967' : '#4aa751', col * 8 + random(3) - 2, start + i, 3, 2)
      }
    }
    if (!gate) {
      // Brook and waterfall on the sunlit face.
      for (let y = -3; y <= 14; y++) rect('#47dcff', y + 1, y, 13)
      const drop = portrait ? 60 : Math.round(h * 0.36)
      for (let i = 0; i < 13; i++) {
        const y = 13 - Math.floor(i / 2)
        const length = drop + random(12)
        const water = ['#3473e5', '#37bdfa', '#267feb', '#43d2ff'][random(4)]
        rect(water, 17 + i, y, 1, length)
        rect('#91f6ff', 17 + i, y, 1, random(6) + 1)
        for (let j = 0; j < 5; j++) rect('#a6fcff92', 17 + i, y + random(length), 1, random(6) + 1)
        // Break the stream into spray above the cloud bank.
        rect(water, 17 + i, y + length + 2, 1, random(4) + 1)
        rect('#9cdcff', 15 + random(16), y + length + 5 + random(7), 1, 1 + random(2))
      }
      star(16, drop + 18, 1, '#a4e7ff')
      star(29, drop + 14, 1, '#a4e7ff')
      const wood = ['#c99154', '#5e333d', '#995039']
      block(-10, -39, 7, 40, wood)
      const leaves = [
        ['#a1ce44', '#1b6951', '#3d9d4b'],
        ['#65b03f', '#154151', '#247953'],
        ['#c2e74c', '#287f51', '#61b941'],
      ]
      for (const [x, y, r, p] of [
        [-13, -58, 22, 1],
        [-29, -49, 14, 0],
        [6, -46, 16, 0],
        [-13, -42, 14, 1],
        [-8, -63, 16, 2],
      ]) {
        block(x, y, r, 15, leaves[p])
        for (let j = 0; j < r * 3; j++) rect('#16293650', x + random(2 * r) - r, y + r / 2 + random(13), 2, 2)
      }
      torch(33, -1)
    } else {
      // Obsidian arch and inset portal.
      const stone = ['#8374ab', '#2e234f', '#51407a']
      for (let i = -16; i < 16; i++) {
        const top = -36 + Math.floor(i / 2)
        rect('#aa47fb', i, top, 1, 38)
        rect('#6828cd', i, top + random(5), 1, 29 + random(4))
        for (let j = 0; j < 4; j++) rect('#ee90ff80', i, top + random(35), 1, random(3) + 1)
      }
      for (const i of [-20, 20]) {
        for (let j = 0; j < 4; j++) block(i, i / 2 - 9 * j - 13, 6, 9, stone)
        block(i, i / 2 - 5, 8, 6, stone)
      }
      for (let i = -20; i <= 20; i += 10) block(i, i / 2 - 46, 6, 9, stone)
      block(0, -50, 7, 8, ['#baa8fc', '#8742c9', '#ad69ee'])
      star(-7, -22, 2, '#fabcff')
      star(5, -9, 1, '#ffa6f5')
      for (let i = 0; i < 18; i++) rect('#efaaff', random(46) - 24, -random(56), 1 + random(2))
      torch(-34, 3)
    }
    for (const i of [-32, -22, -9, 5, 36]) {
      const y = 15 - Math.abs(i) * 0.27
      rect('#29654a', i, y - 3, 1, 5)
      rect(i % 3 ? '#fff5b0' : '#ff829e', i - 1, y - 5, 3, 3)
      rect('#ffa335', i, y - 4)
    }
    ctx.restore()
  }
  island(w * 0.084, h * (portrait ? 0.78 : 0.39), false)
  island(w * 0.916, h * (portrait ? 0.78 : 0.36), true)
}
