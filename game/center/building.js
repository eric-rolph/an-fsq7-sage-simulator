// A sectional drawing in four 1000 × 160 bays. Scenery is painted once,
// with the staff, glass, tape reels and lamps drawn over it during play.
const black = '#06101a',
  deep = '#101f2b',
  slate = '#304857'
const steel = '#63808b',
  pale = '#b5c7bc',
  paper = '#f7dfb2'
const amber = '#ffac4c',
  gold = '#ffdf90',
  mint = '#7de6c6',
  red = '#ff6544'
const turn = Math.PI * 2

function brushes(c) {
  function rect(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function dot(color, x, y, r, ry = r) {
    c.beginPath()
    c.ellipse(x, y, r, ry, 0, 0, turn)
    c.fillStyle = color
    c.fill()
  }
  function shape(color, d, width = 0) {
    const path = new Path2D(d)
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke(path)
    } else {
      c.fillStyle = color
      c.fill(path)
    }
  }
  function shade(y, h, top, bottom) {
    const g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, top)
    g.addColorStop(1, bottom)
    return g
  }
  function glow(color, x, y, rx, ry, opacity) {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    c.globalAlpha *= opacity
    c.globalCompositeOperation = 'lighter'
    rect(g, -1, -1, 2, 2)
    c.restore()
  }
  function at(x, y, draw, sx = 1, sy = 1) {
    c.save()
    c.translate(x, y)
    c.scale(sx, sy)
    draw()
    c.restore()
  }
  return { c, rect, dot, shape, glow, at, shade }
}

function room(b, floor) {
  const { rect, shape, dot, glow, shade, at } = b
  const wall = ['#215179', '#395359', '#244556', '#514239'][floor]
  const lamp = [mint, paper, '#a5e8fd', gold][floor]
  rect(black, 0, 0, 1000, 160)
  rect(shade(14, 100, wall, deep), 0, 12, 1000, 100)
  for (let x = 0; x < 1000; x += 40) {
    rect('#07131c90', x, 18, 1, 90)
    rect('#c0faff18', x + 1, 18, 1, 90)
    rect('#00000021', x, 22, 40, 16)
  }
  rect(deep, 0, 100, 1000, 12)
  rect('#81a3a2', 0, 110, 1000, 1)
  rect(shade(111, 40, '#385566', '#172635'), 0, 111, 1000, 40)
  for (const y of [113, 119, 127, 137, 149]) rect('#09111e80', 0, y, 1000, 1)
  for (let x = -30; x < 1100; x += 56) {
    shape('#09111e80', 'M' + x + ' 111l' + (x - 500) * 0.14 + ' 40', 1)
  }
  // Suspended service pipes, ducting and pools of fluorescent light.
  for (const y of [5, 10, 15]) {
    rect(slate, 4, y, 992, 3)
    rect(steel, 4, y, 992, 1)
  }
  for (let x = 40; x < 1000; x += 76) {
    rect(black, x, 3, 6, 16)
    rect(slate, x + 1, 4, 3, 14)
  }
  for (const x of [135, 372, 628, 865])
    at(x, 19, () => {
      shape(shade(0, 100, lamp + '29', lamp + '00'), 'M-58 0H58L130 100H-130Z')
      glow(lamp, 0, 4, 138, 74, 0.21)
      rect(black, -62, -8, 124, 10)
      rect(steel, -60, -7, 120, 2)
      rect(lamp, -56, -3, 112, 4)
      rect('#f9fff6', -53, -2, 106, 2)
      glow(lamp, 0, 1, 85, 10, 0.4)
      glow(lamp, 0, 109, 95, 18, 0.12)
    })
  for (const x of [0, 976])
    at(x, 0, () => {
      rect(black, 0, 3, 24, 150)
      rect(slate, 2, 4, 17, 144)
      rect(steel, 4, 6, 2, 140)
      rect(deep, 9, 5, 6, 141)
      for (const y of [7, 119, 140]) {
        rect(deep, 0, y, 24, 9)
        rect(steel, 0, y, 24, 1)
        for (const xx of [4, 18]) dot(slate, xx, y + 4, 1.5)
      }
    })
  rect('#091422', 0, 150, 1000, 9)
  rect(steel, 0, 150, 1000, 1)
  for (let x = 15; x < 1000; x += 50) {
    rect('#1b3040', x, 153, 44, 4)
    rect(black, x + 3, 154, 38, 2)
  }
}

function clock({ c, dot, shape }, hour) {
  dot(black, 0, 1, 16)
  dot('#93acb5', 0, 0, 14.5)
  dot('#f9e4b2', 0, 0, 12.5)
  for (let i = 0; i < 12; i++) dot(deep, 10 * Math.cos((i * turn) / 12), 10 * Math.sin((i * turn) / 12), 0.9)
  shape(deep, 'M0 0L7 -5', 1.7)
  c.rotate((hour * turn) / 12)
  shape(black, 'M0 2V-7', 2.4)
}

const seats = [
  [96, 1],
  [335, 1],
  [665, -1],
  [904, -1],
]

function consoleCabinet({ rect, dot, shape, glow, shade }) {
  dot('#02070c9c', 36, 131, 100, 9)
  rect(black, 38, 104, 70, 28)
  rect(slate, 46, 107, 57, 18)
  rect(steel, 48, 109, 54, 2)
  rect(black, 101, 31, 13, 101)
  shape('#102534', 'M7 33L13 25H106L111 33V101H7Z')
  rect('#86aab0', 12, 26, 92, 3)
  rect(shade(29, 72, steel, slate), 10, 29, 96, 73)
  rect(deep, 12, 31, 92, 68)
  rect('#111a22', 17, 33, 70, 64)
  for (const y of [35, 55, 75]) {
    rect('#485e64', 89, y, 12, 18)
    dot(black, 95, y + 7, 4.7)
    dot(pale, 94, y + 6, 3)
    rect(amber, 92, y + 14, 6, 2)
  }
  dot(black, 51, 65, 35)
  dot('#708a89', 51, 65, 33)
  dot('#1e2f36', 51, 65, 31)
  dot('#291816', 51, 65, 28)
  shape('#879da1', 'M10 95H107L115 107H-1Z')
  shape('#1c303d', 'M17 97H101L106 105H10Z')
  for (let i = 0; i < 12; i++) {
    rect(i % 4 ? '#dad1ad' : '#e5934b', 17 + i * 7, 98, 5, 2)
    rect(i % 3 ? '#8fb0b2' : amber, 16 + i * 7, 102, 5, 2)
  }
  rect(deep, -1, 107, 116, 5)
  rect('#617983', 0, 107, 115, 1)
  glow('#fc8832', 52, 64, 79, 60, 0.1)
}

function displayRoom(b) {
  const { rect, dot, at } = b
  for (const x of [35, 235, 475, 711, 915]) {
    rect(black, x, 31, 53, 66)
    rect('#31516b', x + 2, 33, 49, 62)
    for (let i = 0; i < 9; i++) {
      rect(deep, x + 4, 36 + i * 6, 45, 5)
      for (let j = 0; j < 5; j++) rect((j * 7 + i) % 6 ? '#366370' : mint, x + 7 + j * 8, 38 + i * 6, 5, 1.8)
    }
  }
  for (const [x, dir] of seats) at(x, 0, () => consoleCabinet(b), dir)
  at(501, 48, () => clock(b, 11))
  // Cabling and the two dark operator entryways behind the chairs.
  for (const x of [283, 670]) {
    rect(black, x, 30, 48, 82)
    rect('#2b4555', x + 3, 33, 41, 74)
    rect(deep, x + 8, 38, 31, 36)
    rect('#325975', x + 9, 39, 29, 32)
    dot(amber, x + 37, 83, 2.5)
  }
}

// At cutaway scale each three-row stencil occupies just a few pixels.
const clusters = [
  [-12, -12],
  [2, -17],
  [12, -5],
  [-20, 2],
  [-3, 1],
  [-10, 15],
  [7, 12],
]

function screen({ c, dot, rect, shape }, time, loaded, station) {
  dot('#b47b47', 0, 0, 28)
  dot('#191511', 0, 0, 26.6)
  shape('#67706a', 'M-22 -12Q-17 -22 -7 -24', 1.2)
  shape(
    '#814729',
    'M-20 14L-15 10L-13 6L-7 5L-9 0L-6 -5L1 -7L3 -10L8 -9L14 -15L17 -14L14 -9L9 -6L8 -4L12 -4L19 -10L21 -10',
    1,
  )
  for (let i = 0; i < clusters.length; i++) {
    const [x, y] = clusters[i]
    const key = i + station * 3
    if (key % 5 === 0) continue
    const age = (time + station * 0.5 + i * 0.09) % 2.6
    const light = loaded && age < 0.25 ? '#e9d9e2' : '#ffb464'
    c.globalAlpha = (loaded ? 1 : 0.66) * (1 - age * 0.075)
    rect(light, x - 1.8, y - 0.6, 3.6, 1.2)
    rect(light, x - 0.6, y - 1.8, 1.2, 3.6)
    rect(light, x + 3.5, y - 3, 4 + (key % 2), 1.4)
    rect(light, x + 3.5, y - 0.5, 1.4, 1)
    rect(light, x + 6.5, y - 0.5, 2.6, 1)
    rect(light, x + 3.5, y + 1.8, 5.5, 1.2)
  }
}

function workstation(b, test) {
  const { rect, dot, shape, glow, shade } = b
  dot('#02070c9c', 50, 134, 104, 8)
  rect(black, 0, 103, 124, 5)
  rect(black, 8, 107, 7, 27)
  rect(black, 87, 109, 34, 26)
  rect(shade(107, 24, slate, deep), 86, 107, 34, 23)
  for (const y of [110, 118]) {
    rect(black, 88, y + 5, 30, 2)
    rect(pale, 99, y, 9, 2)
  }
  rect('#a46037', -2, 99, 129, 6)
  rect('#e9ab6e', -2, 99, 129, 2)
  shape(paper, 'M9 98L20 94H50L56 99Z')
  // Black anglepoise lamp with an enamel shade.
  shape(black, 'M101 98H119M110 98L115 70L88 54L79 60', 4)
  shape(steel, 'M109 96L113 70L88 56', 1)
  shape('#102536', 'M64 55L79 51L86 57L83 71Z')
  shape(gold, 'M64 55L83 71', 3)
  shape(shade(57, 43, '#ffc14d74', '#ffc14d13'), 'M65 56L82 70L81 99H14Z')
  glow('#ffb851', 57, 84, 51, 36, 0.26)
  if (test) {
    rect(black, 40, 69, 54, 29)
    rect('#718f8a', 39, 68, 52, 29)
    rect(deep, 41, 70, 48, 25)
    rect('#153a3b', 43, 72, 30, 21)
    for (let i = 0; i < 4; i++) dot(i ? paper : amber, 78 + (i % 2) * 7, 77 + Math.floor(i / 2) * 10, 2.5)
    shape(mint, 'M44 83L47 83L50 75L55 90L60 75L64 89L67 82L72 82', 1.7)
    glow('#40ffde', 56, 82, 24, 16, 0.27)
  } else {
    rect(black, 65, 86, 30, 12)
    shape(black, 'M61 88Q66 75 95 82L98 89H91L87 86H71L68 90Z')
    dot(steel, 80, 90, 6, 5)
    dot(black, 80, 90, 3)
  }
}

function commandRoom(b) {
  const { rect, dot, shape, glow, at, shade } = b
  for (const x of [38, 200, 724, 886]) {
    rect(black, x, 31, 77, 65)
    rect('#375462', x + 2, 33, 73, 60)
    for (let i = 0; i < 6; i++) {
      rect('#162c37', x + 6, 36 + 9 * i, 65, 7)
      rect('#789493', x + 9, 38 + 9 * i, 14 + i * 6, 2)
      rect(i % 2 ? amber : mint, x + 63, 38 + 9 * i, 5, 3)
    }
  }
  // Backlit chart with a hand-drawn continental silhouette.
  at(325, 24, () => {
    rect(black, -5, 0, 360, 82)
    rect(steel, -2, 1, 354, 77)
    rect('#183d49', 0, 3, 350, 73)
    for (let x = 15; x < 350; x += 20) rect('#68878677', x, 3, 1, 73)
    for (let y = 8; y < 76; y += 13) rect('#68878677', 0, y, 350, 1)
    const land =
      'M16 18L47 10L74 15L84 9L105 16L116 11L141 18L148 27L133 28L126 37L121 32L114 41L109 58L99 48L78 50L71 59L80 65L65 63L52 50L42 35L36 22L26 26Z M145 10L171 7L178 11L164 23L151 26Z M200 24L214 12L246 14L258 9L319 16L327 22L310 25L302 35L297 32L289 41L286 49L276 39L265 50L257 40L239 37L229 43L220 60L208 67L202 52L190 49L194 38L211 37L217 30L201 34Z'
    shape('#4f837e', land)
    shape('#b2d4ba', land, 1.3)
    shape('#ffe6a7', 'M62 40Q135 -5 209 31M108 36Q145 15 251 35M76 40L105 30L142 41L224 21', 1)
    for (const [x, y] of [
      [62, 40],
      [108, 36],
      [142, 41],
      [209, 31],
      [251, 35],
      [224, 21],
    ]) {
      dot(gold, x, y, 2.4)
      glow(amber, x, y, 10, 10, 0.34)
    }
  })
  for (let i = 0; i < 2; i++) at(301 + 398 * i, 48, () => clock(b, i ? 4 : 11))
  at(83, 0, () => workstation(b, false))
  at(917, 0, () => workstation(b, false), -1)
  dot('#08111b99', 500, 137, 166, 8)
  rect(black, 386, 107, 228, 28)
  rect(shade(106, 26, slate, deep), 395, 106, 210, 26)
  for (let i = 0; i < 15; i++) rect('#101c26', 411 + i * 12, 116, 6, 11)
  shape('#533727', 'M351 108H649V115H351Z')
  shape('#c98b58', 'M351 108L382 83H618L649 108Z')
  shape('#bff2ce', 'M364 105L390 86H610L636 105Z')
  shape('#43847b', 'M376 103L393 88H607L624 103Z')
  shape('#92d5b6', 'M392 97H606M442 89L420 103M551 88L569 103M500 88V103M421 90L462 101L501 91L580 97', 1.5)
  for (const x of [435, 513, 590]) {
    dot(black, x, 99, 5, 2)
    rect('#e57739', x - 2, 91, 4, 8)
    dot(gold, x, 90, 3)
  }
  glow('#80ffc6', 500, 96, 191, 42, 0.17)
}

const racks = [
  [46, 1],
  [954, -1],
]
function machineRoom(b) {
  const { rect, dot, shape, shade, at } = b
  for (const [x, d] of racks)
    at(
      x,
      0,
      () => {
        rect(black, -8, 26, 353, 110)
        rect('#90a6a3', -7, 23, 350, 4)
        for (let i = 0; i < 5; i++)
          at(i * 69, 0, () => {
            rect(shade(27, 100, '#759191', '#455f68'), -4, 27, 66, 102)
            rect('#9ab2aa', -4, 27, 2, 102)
            rect(deep, 0, 31, 58, 66)
            rect(black, 2, 33, 54, 62)
            for (let j = 0; j < 4; j++) {
              const y = 36 + j * 15
              rect('#493e32', 3, y + 10, 52, 3)
              rect(steel, 3, y + 11, 52, 1)
              for (let n = 0; n < 6; n++) {
                rect('#4f4c43', 6 + n * 8, y, 5, 9)
                rect('#99856b', 7 + n * 8, y, 3, 1)
              }
            }
            rect(black, 0, 101, 58, 8)
            for (let j = 0; j < 8; j++) rect(j % 2 ? steel : '#7c5936', 4 + j * 7, 103, 3, 3)
            for (let j = 0; j < 4; j++) rect(deep, 4, 113 + 3 * j, 44, 1.5)
            rect(pale, 52, 113, 3, 9)
          })
      },
      d,
    )
  for (let i = 0; i < 2; i++)
    at(404 + i * 99, 0, () => {
      rect(black, -4, 28, 100, 108)
      rect(shade(27, 102, '#dccca6', '#87948f'), -2, 26, 97, 103)
      rect('#ffdfac', 0, 26, 95, 3)
      rect(black, 3, 34, 88, 69)
      rect(slate, 5, 36, 84, 65)
      shape(black, 'M7 52L12 91H82L87 52', 2.5)
      for (const x of [13, 31, 63, 81]) {
        dot(black, x, 89, 6)
        dot(pale, x, 89, 3.5)
      }
      rect(deep, 40, 76, 14, 20)
      rect(steel, 42, 79, 10, 8)
      rect(black, 4, 108, 86, 15)
      for (let j = 0; j < 9; j++) rect(j === 1 ? red : j === 4 ? mint : paper, 8 + 9 * j, 112, 6, 6)
    })
}

function exchange(b) {
  const { rect, dot, shape, at, glow } = b
  for (const x of [46, 885]) {
    rect(black, x, 32, 73, 64)
    for (let j = 0; j < 4; j++) {
      rect(slate, x + 3, 36 + 14 * j, 67, 12)
      rect(steel, x + 3, 36 + 14 * j, 67, 2)
      for (let k = 0; k < 8; k++) dot(k === j ? amber : deep, x + 9 + k * 8, 43 + 14 * j, 2)
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = 171 + 66 * i
    const cable = ['#ee8143', '#e5c276', '#5ca4a5', '#9f4437']
    at(x, 0, () => {
      rect(black, 0, 26, 66, 104)
      rect('#887761', 0, 26, 3, 99)
      rect('#9d8266', 3, 26, 63, 3)
      for (let j = 0; j < 8; j++) {
        rect('#3c4041', 6, 33 + j * 10, 56, 8)
        rect('#6a6355', 6, 33 + j * 10, 56, 1)
        for (let k = 0; k < 8; k++) dot(black, 10 + k * 7, 37 + j * 10, 2.2)
      }
      for (let j = 0; j < 5; j++) {
        const x1 = 10 + 7 * j,
          x2 = 59 - 7 * ((i + j) % 4)
        const y1 = 37 + 10 * ((i * 3 + j) % 6),
          y2 = 37 + 10 * ((i + j * 3) % 7)
        const d =
          'M' +
          x1 +
          ' ' +
          y1 +
          'C' +
          x1 +
          ' ' +
          (137 - j * 8) +
          ' ' +
          x2 +
          ' ' +
          (110 - j * 5) +
          ' ' +
          x2 +
          ' ' +
          y2
        shape(black, d, 4)
        shape(cable[(i + j) % 4], d, 2.5)
        dot(paper, x1, y1, 2.4)
        dot(amber, x2, y2, 2.4)
      }
      rect('#1e2a30', 6, 116, 56, 8)
      for (let j = 0; j < 8; j++) rect(j % 3 === 0 ? amber : steel, 9 + j * 7, 118, 4, 3)
    })
  }
  for (let i = 0; i < 3; i++) {
    const x = 286 + i * 198
    shape(black, 'M' + x + ' 14v24H' + (x + 10), 6)
    rect('#ba7f49', x - 15, 24, 30, 5)
    rect(gold, x - 13, 29, 26, 2)
    glow(amber, x, 34, 54, 50, 0.28)
  }
  at(83, 0, () => workstation(b, true))
  at(917, 0, () => workstation(b, true), -1)
}

function seat({ rect, shape, dot }, front) {
  if (front) {
    shape(black, 'M-27 84L-20 83L-15 119H-22Z')
    shape('#37525e', 'M-29 81Q-16 75 -9 81L-8 103L-25 106Z')
    shape('#1f3745', 'M-29 82H-15L-13 102L-26 104Z')
    rect(steel, -27, 80, 15, 2)
  } else {
    rect(black, -9, 116, 6, 21)
    shape(black, 'M-25 140L-8 134L12 139M-8 134L-5 141', 3)
    for (const x of [-25, -5, 12]) dot(black, x, 140, 3)
    rect(black, -23, 114, 37, 7)
    rect('#2c485a', -23, 110, 37, 5)
    rect(steel, -22, 110, 35, 1)
  }
}

function operator(b, index, floor, time, busy) {
  const { c, rect, dot, shape, at, glow } = b
  const seated = floor === 0 || (floor !== 2 && index > 1)
  const headphones = floor === 0 || floor === 3
  const n = (index + floor) % 4
  const skin = ['#d19668', '#975840', '#e3ac7c', '#cb8658'][n]
  const lit = ['#ffca88', '#d89162', '#ffdb99', '#ffc486'][n]
  const shirt = ['#7d9eac', '#b5bba6', '#62879d', '#c6b997'][n]
  const seam = ['#49677c', '#6a7c7d', '#3c596e', '#8f8271'][n]
  const suit = floor === 1 && !index
  const hair = n === 2 ? '#573524' : '#131b22'
  const bob = Math.sin(time * 2.1 + index * 3 + floor) * 1.5
  const reach = Math.sin(time * (busy ? 5 : 2) + n) * 2
  dot('#040b12a6', 3, 142, 35, 4)
  if (seated) {
    seat(b, false)
    shape(black, 'M-15 106L28 106L36 122L41 135L49 138L50 141H35L20 118L-10 116Z')
    shape('#243848', 'M-14 103L26 109L23 134L34 139H14L13 120L-14 118Z')
    shape('#405263', 'M-12 105L23 109L20 128L18 113L-15 110Z')
    shape(black, 'M14 133L23 134L34 138L35 141H14Z')
  } else {
    shape(black, 'M-12 79L11 79L22 136L31 140V143H11L1 100L-12 138L-2 141V144H-24Z')
    shape('#354758', 'M-12 84L3 89L-13 135L-22 135Z')
    shape('#253444', 'M-2 84H11L20 135H13L4 101Z')
    shape('#526072', 'M8 91L12 111L15 121L11 101Z')
  }
  at(0, seated ? 0 : -21, () => {
    if (seated) {
      shape(seam, 'M8 71L19 92L31 90L33 96L14 98L5 81Z')
      shape(skin, 'M30 90L44 94L49 98L31 96Z')
    } else {
      // A dark folder carried under one arm.
      shape('#372a29', 'M7 89L22 86L27 111L9 116Z')
      shape('#a86d42', 'M9 87L21 85L26 108L10 113Z')
      shape('#e4cb97', 'M11 86L20 85L24 103L12 106Z')
      dot(skin, 19, 103, 5, 4)
    }
    const cloth = suit ? '#2d4855' : shirt
    shape(black, 'M-18 106L-18 79Q-15 64 -5 64L9 64L15 75L13 87L16 107Z')
    shape(cloth, 'M-16 105L-16 78Q-13 65 -4 65H8L14 75L12 86L15 104L3 106Z')
    shape(suit ? '#192c3c' : seam, 'M-16 81L1 77L-5 97L8 103L-16 105Z')
    shape('#e3e0bc', 'M-8 65L-1 61L10 65L14 74L5 68L2 72Z')
    shape(deep, 'M9 69L12 69L16 94L13 95Z')
    rect(black, -16, 104, 31, 4)
    rect('#ae8858', 10, 104, 4, 3)
    at(5 + bob, 53 + bob * 0.4, () => {
      c.rotate(0.075 + bob * 0.025)
      rect(skin, -6, 3, 11, 9)
      shape(skin, 'M-10 -5L-6 -12H7L11 -8V-2L14 2L11 3L10 9L6 11L-4 8L-9 2Z')
      shape(lit, 'M7 -10L11 -8V-2L14 2L11 3L10 9L5 10L9 7L8 -5Z')
      shape(hair, 'M-11 -3Q-14 -14 -4 -14L5 -15Q12 -15 12 -10L10 -7L4 -8L0 -4L-3 3L-7 7L-11 4Z')
      if (n === 2 || n === 1) {
        dot(hair, -9, -6, 8)
        dot(hair, -9, 0, 7)
      }
      dot(skin, -3, 0, 2.8, 3.7)
      rect(black, 7, -3, 3, 1.5)
      if (n === 0) {
        rect(black, -1, -4, 13, 1.6)
        rect('#ffe7b0', 6, -2, 5, 2)
      }
      if (headphones) {
        shape(black, 'M-4 0L-5 -12L0 -16L8 -15', 4)
        shape(steel, 'M-6 -5L-6 -13L0 -17H8', 1.5)
        dot(black, -4, 0, 6, 7)
        dot(slate, -5, 0, 4, 5)
        shape(black, 'M-5 4Q0 14 15 7', 1.7)
        dot(black, 15, 7, 2)
      }
    })
    const pointing = floor === 1 && index === 1
    const y = (seated ? 98 : suit ? 97 : pointing ? 65 : 76 + index * 4) + reach
    const x = (seated ? 39 : suit ? 23 : 33) + bob * 1.8
    if (suit) {
      shape('#725236', 'M17 89L23 110L39 76L33 69Z')
      shape(paper, 'M19 88L23 103L37 76L33 71Z')
    }
    shape(skin, 'M5 93L' + x + ' ' + y, 7)
    shape(lit, 'M8 91L' + x + ' ' + (y - 2), 1.7)
    dot(skin, x, y, 5, 3)
    shape(lit, 'M' + x + ' ' + (y - 2) + 'l9 1', 2)
    shape(suit ? '#44606a' : shirt, 'M-11 81Q-13 69 -5 69L0 71L10 93L1 99L-7 90Z')
    shape(suit ? '#72858a' : '#d7d7ba', 'M-10 73L-4 68L1 71L7 85L0 89L4 84L-3 72Z')
    shape(suit ? '#b2c0af' : seam, 'M-5 89L7 84L11 92L0 98Z')
  })
  if (seated) {
    seat(b, true)
    glow('#ffa43f', 24, 69, 36, 45, 0.17)
  }
}

function machinery(b, active, heat, time) {
  const { c, rect, dot, glow, at } = b
  for (const [index, [x, d]] of racks.entries())
    at(
      x,
      0,
      () => {
        const running = index === Number(active === 'B')
        const hot = heat[index] > 75
        const color = hot ? red : amber
        rect(running ? mint : steel, -7, 23, 350, 4)
        if (running) glow(mint, 166, 25, 207, 9, 0.25)
        for (let i = 0; i < 5; i++) {
          const ox = i * 69
          const power = (running ? 0.52 : 0.06) + heat[index] * 0.004
          c.globalAlpha = power
          glow(color, ox + 28, 63, 48, 54, 0.33)
          for (let j = 0; j < 24; j++) {
            const light = Math.sin(j * 11 + i + time * 2.2)
            c.globalAlpha = power * (0.76 + 0.23 * light)
            const x = ox + 7 + (j % 6) * 8,
              y = 38 + Math.floor(j / 6) * 15
            rect(color, x - 1, y, 5, 7)
            rect(gold, x, y + 3, 2, 4)
          }
          c.globalAlpha = 1
          for (let j = 0; j < 8; j++) {
            if (running && Math.sin(j * 25 + time * (i + 5) + i) > 0)
              rect(j % 3 ? mint : amber, ox + 4 + j * 7, 103, 4, 3)
          }
          if (hot) glow(red, ox + 28, 62, 57, 72, 0.18 + 0.08 * Math.sin(time * 4))
        }
      },
      d,
    )
  for (const side of [0, 1])
    for (const reel of [0, 1])
      at(430 + side * 99 + 42 * reel, 56, () => {
        dot(black, 0, 0, 21)
        dot('#bec5ae', 0, 0, 19)
        dot('#83989b', 0, 0, 16)
        c.rotate(time * (side === Number(active === 'B') ? 2.1 : 0.2))
        for (let j = 0; j < 3; j++) {
          c.rotate(turn / 3)
          dot(deep, 0, 11, 6, 4.5)
        }
        dot(black, 0, 0, 5)
        dot(pale, 0, 0, 3)
      })
}

const people = [
  seats,
  [
    [325, 1],
    [675, -1],
    [83, 1],
    [917, -1],
  ],
  [
    [198, 1],
    [802, -1],
    [362, -1],
    [638, 1],
  ],
  [
    [340, 1],
    [660, -1],
    [83, 1],
    [917, -1],
  ],
]
// On a phone the center of each floor remains in view. Occupy those desks first.
const centerFirst = [
  [2, 0, 1, 3],
  [0, 1, 2, 3],
  [2, 3, 0, 1],
  [0, 1, 2, 3],
]
const backgrounds = [displayRoom, commandRoom, machineRoom, exchange]
let scenery
function backdrop() {
  const canvas = document.createElement('canvas')
  canvas.width = 2000
  canvas.height = 1280
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const b = brushes(c)
  backgrounds.forEach((draw, i) =>
    b.at(0, 160 * i, () => {
      room(b, i)
      draw(b)
    }),
  )
  return canvas
}

export function drawBuilding(ctx, state, time, reduced) {
  const t = reduced ? 0 : time
  const b = brushes(ctx)
  const { rect, dot, glow, at } = b
  ctx.save()
  ctx.drawImage((scenery ??= backdrop()), 0, 0, 1000, 640)
  for (let i = 0; i < 4; i++)
    at(0, i * 160, () => {
      const queue = state.queues[i]
      const occupied = (j) => (state.compact ? centerFirst[i][j] : j) < state.crew[i]
      if (i === 0) {
        seats.forEach(([x, d], j) => at(x + 51 * d, 65, () => screen(b, t, occupied(j), j)))
      }
      if (i === 2) machinery(b, state.active, state.heat, t)
      if (i === 3) {
        for (let j = 0; j < 10; j++) {
          const x = 171 + j * 66
          const k = Math.floor(t * 3 + j * 1.61) % 8
          rect(mint, x + 9 + k * 7, 118, 5, 3)
        }
      }
      for (let j = 0; j < 4; j++) {
        const [x, d] = people[i][j]
        const seated = i === 0 || (i !== 2 && j > 1)
        if (occupied(j)) {
          at(x, seated ? 0 : 14, () => operator(b, j, i, t, queue > 0), d, seated ? 1 : 0.9)
        } else if (seated) {
          at(
            x - d * 12,
            0,
            () => {
              seat(b, false)
              seat(b, true)
            },
            d,
          )
        }
      }
      for (const x of [12, 988]) {
        const color = queue > 4 ? red : queue ? amber : mint
        const lit = !queue || Math.sin(t * 3 + i) > -0.2
        rect(black, x - 6, 64, 12, 28)
        for (let j = 0; j < 3; j++) dot(j <= queue && lit ? color : slate, x, 70 + 8 * j, 3)
        if (lit) glow(color, x, 77, 16, 24, 0.24)
      }
      if (i === state.selected) {
        rect(gold, 1, 3, 3, 147)
        rect(gold, 996, 3, 3, 147)
        glow(amber, 0, 75, 76, 132, 0.17)
        glow(amber, 1000, 75, 76, 132, 0.17)
      }
    })
  ctx.restore()
}
