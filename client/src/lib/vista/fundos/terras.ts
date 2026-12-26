/** OS FUNDOS DE TERRA: campo, mata, deserto e neve. A cor escolhida é a do chão (na mata, a das copas). */
import {
  ALTURA, COR, LARGURA, MEIO, alfa, arvore, bola, brita, caixa, capim, carimbar, forma, linha, mancha, manchas, mistura, moita, noTom, passarGrao, pedra, pinheiro, pintar,
  porPonto, respiro, rgb, ruidoTorcido, sorteio, suave, tabuas, telhado, tons, torta, type Folha, type LuzDoFundo, type Ponto,
} from './pincel'

const { PI, sin, cos, floor, abs, sqrt } = Math
const VOLTA = PI * 2
/** Uma curva que sai e volta ao mesmo lugar na beirada da folha: `a` em casas, `vezes` inteiras. */
const onda = (a: number, comprimento: number, vezes: number, fase: number) => sin((a / comprimento) * VOLTA * vezes + fase)
const passos = 128
const porToda = (fn: (a: number) => number): Ponto[] => Array.from({ length: passos + 3 }, (_, i): Ponto => [((i - 1) / passos) * LARGURA, fn(((i - 1) / passos) * LARGURA)])
const deCima = (fn: (b: number) => number): Ponto[] => Array.from({ length: passos + 3 }, (_, i): Ponto => [fn(((i - 1) / passos) * ALTURA), ((i - 1) / passos) * ALTURA])

function chaoDeGrama(f: Folha, cor: string, semente: number): void {
  f.x.fillStyle = cor
  f.x.fillRect(0, 0, LARGURA, ALTURA)
  manchas(f, semente, 66, [1.3, 4.8], 0.7, [mistura(noTom(cor, 0.07), '#fff2b8', 0.1), noTom(cor, -0.06)], [0.3, 0.62])
}

/* ------------------------------------------------------------ campo */

/** Um talhão de lavoura: chão da cor, sulcos inclinados e a beira macia. */
function lavoura(f: Folha, a: number, b: number, w: number, h: number, cor: string, semente: number, verde: boolean): void {
  const t = tons(cor)
  carimbar(f, a + w / 2, b + h / 2, w / 2 + 0.3, h / 2 + 0.3, (x) => {
    const r = sorteio(semente)
    x.save()
    caixa(x, a, b, w, h, 0.4)
    x.fillStyle = cor
    x.fill()
    x.strokeStyle = alfa(t.traco, 0.5)
    x.lineWidth = 0.08
    x.stroke()
    x.clip()
    for (let i = 0; i * 0.46 < w + h; i += 1) {
      const q = a - h * 0.25 + i * 0.46
      linha(x, [[q, b], [q + h * 0.25, b + h]], alfa(t.som, 0.6), 0.15, 'butt')
      linha(x, [[q + 0.15, b], [q + 0.15 + h * 0.25, b + h]], alfa(t.luz, 0.55), 0.08, 'butt')
    }
    x.restore()
    if (!verde) return
    for (let i = 0; i < w * h * 1.7; i += 1) {
      const px = a + 0.2 + r() * (w - 0.4)
      const py = b + 0.2 + r() * (h - 0.4)
      x.fillStyle = alfa(r() > 0.5 ? '#6faa5e' : '#94c67f', 0.9)
      bola(x, px, py, 0.09 + r() * 0.08)
      x.fill()
    }
  })
}

const estradaDeCima = (a: number) => MEIO - 1.25 + 0.2 * onda(a, LARGURA, 3, 0) + 0.1 * onda(a, LARGURA, 7, 1)
const estradaDeBaixo = (a: number) => MEIO + 1.25 + 0.18 * onda(a, LARGURA, 2, 1) + 0.1 * onda(a, LARGURA, 5, 2)
const riachoEm = (b: number) => 30.8 + 0.7 * onda(b, ALTURA, 1, 0.4) + 0.3 * onda(b, ALTURA, 3, 1)

export async function campo(f: Folha, cor: string, luzes: LuzDoFundo[]): Promise<void> {
  const { x, res } = f
  chaoDeGrama(f, cor, 31)
  passarGrao(f, 'grosso', 0.42, 2)
  await respiro()
  const talhoes: readonly (readonly [number, number, number, number, string, boolean])[] = [
    [1.2, 1.6, 12.4, 5.2, '#c99a68', false], [15, 0.8, 11.6, 6.6, COR.palha, false], [34.4, 2.4, 5.8, 5.6, '#83b06d', true],
    [3.2, 21.6, 11, 5.2, '#83b06d', true], [16.4, 22.6, 10.4, 4.6, '#c99a68', false], [34.2, 21.2, 7.2, 5.4, COR.palha, false],
  ]
  for (const [i, [a, b, w, h, tinta, verde]] of talhoes.entries()) {
    lavoura(f, a, b, w, h, tinta, 41 + i, verde)
    await respiro()
  }
  const naLavoura = (a: number, b: number) => talhoes.some(([p, q, w, h]) => b > q - 0.1 && b < q + h + 0.2 && ((a > p - 0.1 && a < p + w + 0.1) || a + LARGURA < p + w + 0.1))
  capim(f, 1700, 51, cor, (a, b) => (b < estradaDeCima(a) - 0.1 || b > estradaDeBaixo(a) + 0.1) && !naLavoura(a, b))
  await respiro()
  // O riacho que atravessa a folha de cima a baixo.
  for (const [tinta, larg] of [['#8a7a5c', 2.4], ['#4f8fa8', 2.1], ['#5b9db5', 1.3]] as const) linha(x, deCima(riachoEm), tinta, larg, 'butt')
  const rr = sorteio(61)
  for (let i = 0; i < 110; i += 1) {
    const b = rr() * ALTURA
    const a = riachoEm(b) + (rr() - 0.5) * 1.7
    linha(x, [[a, b], [a + 0.05, b + 0.4 + rr() * 0.5]], 'rgba(214,236,240,0.4)', 0.045)
  }
  for (let i = 0; i < 16; i += 1) {
    const b = rr() * ALTURA
    const s = rr() > 0.5 ? 1 : -1
    carimbar(f, riachoEm(b) + s * 1.15, b, 0.6, 0.6, (c) => pedra(c, res, riachoEm(b) + s * 1.15, b, 0.16 + (i % 3) * 0.06, COR.pedra, 600 + i))
  }
  await respiro()
  // A estrada de terra que atravessa o campo, com as duas marcas de roda, e a ponte sobre o riacho.
  const beira = [...porToda(estradaDeCima), ...porToda(estradaDeBaixo).reverse()]
  x.beginPath()
  beira.forEach(([a, b], i) => (i === 0 ? x.moveTo(a, b) : x.lineTo(a, b)))
  x.closePath()
  x.fillStyle = COR.terra
  x.fill()
  x.strokeStyle = alfa(COR.terraSom, 0.9)
  x.lineWidth = 0.1
  x.stroke()
  for (const d of [-0.62, 0.62]) linha(x, porToda((a) => MEIO + d + 0.16 * onda(a, LARGURA, 3, 0)), alfa(COR.terraSom, 0.55), 0.3, 'butt')
  linha(x, porToda((a) => MEIO + 0.16 * onda(a, LARGURA, 3, 0)), alfa(mistura(cor, COR.terra, 0.45), 0.55), 0.24, 'butt')
  brita(x, 0, MEIO - 1.2, LARGURA, 2.4, 300, 52)
  const ponte = riachoEm(MEIO)
  x.fillStyle = 'rgba(34,24,30,0.3)'
  x.fillRect(ponte - 1.5, MEIO + 1.6, 3.2, 0.35)
  tabuas(x, ponte - 1.65, MEIO - 1.6, 3.3, 3.2, COR.madeira, 0.33, 61, true)
  for (const s of [-1, 1]) linha(x, [[ponte - 1.75, MEIO + s * 1.62], [ponte + 1.75, MEIO + s * 1.62]], tons(COR.madeira).traco, 0.2)
  for (const s of [-1, 1]) linha(x, [[ponte - 1.72, MEIO + s * 1.64], [ponte + 1.72, MEIO + s * 1.64]], COR.madeiraClara, 0.1)
  await respiro()
  // A cerca de madeira que acompanha a estrada, aberta na ponte.
  for (const b of [MEIO - 2.35, MEIO + 2.4]) {
    for (const [de, ate] of [[-1, ponte - 2.1], [ponte + 2.1, LARGURA + 1]] as const) {
      linha(x, [[de, b + 0.05], [ate, b + 0.05]], 'rgba(34,24,30,0.22)', 0.16, 'butt')
      linha(x, [[de, b], [ate, b]], tons(COR.madeira).traco, 0.14, 'butt')
      linha(x, [[de, b - 0.02], [ate, b - 0.02]], COR.madeiraClara, 0.07, 'butt')
    }
    for (let a = 0.8; a < LARGURA; a += 1.6) {
      if (abs(a - ponte) < 2.2) continue
      bola(x, a, b, 0.13)
      pintar(x, res, COR.madeira, { traco: 0.04, sombra: 0.08 })
    }
  }
  await respiro()
  // A casa do sítio e o paiol, na beira da estrada.
  telhado(x, res, 21.6, 9.3, 4.4, 2.8, COR.telhaTerracota, 81)
  telhado(x, res, 27, 9.6, 2, 2.3, COR.telhaMadeira, 82, false)
  luzes.push({ x: 23.8, y: 12.4, r: 1.7, cor: '#ffc46e' }, { x: 21.4, y: 10.7, r: 1.2, cor: '#ffc46e', forca: 0.7 })
  for (const [a, b] of [[9.6, 18.6], [10.5, 18.9], [10, 19.5]] as const) {
    x.beginPath()
    x.ellipse(a, b, 0.42, 0.36, 0.3, 0, VOLTA)
    pintar(x, res, COR.palha, { traco: 0.05, sombra: 0.14 })
    x.strokeStyle = alfa(tons(COR.palha).traco, 0.4)
    x.lineWidth = 0.03
    for (const k of [0.28, 0.18, 0.08]) { bola(x, a, b, k); x.stroke() }
  }
  const pes: readonly (readonly [number, number, number])[] = [
    [2, 9.7, 1.2], [6.6, 11.3, 0.9], [14.2, 9.4, 1.35], [18.6, 11, 1.05], [33, 10.6, 1.25], [37.8, 11, 1], [1.4, 19.6, 1.1], [15.2, 20.2, 1.3], [20.4, 19.8, 0.95], [28.2, 20.6, 1.3], [33.4, 18.8, 0.9], [38.6, 19.6, 1.15], [28.4, 1.4, 1.2], [13.9, 28.8, 1.1], [33.2, 28.9, 1.25],
  ]
  for (const [i, [a, b, q]] of pes.entries()) {
    carimbar(f, a, b, q * 1.8, q * 1.8, (c) => arvore(c, a, b, q, 90 + i))
    if (i % 2 === 0) await respiro()
  }
  for (const [i, [a, b]] of ([[4.6, 9.2], [16.8, 8.7], [31.2, 18], [24.6, 18.6], [12.4, 19.4], [36, 9.4]] as const).entries()) carimbar(f, a, b, 1.6, 1.2, (c) => moita(c, a, b, 0.48, 120 + i))
  passarGrao(f, 'fino', 0.2)
}

/* ------------------------------------------------------------ mata */

export async function mata(f: Folha, cor: string): Promise<void> {
  const { x, res } = f
  const r = sorteio(131)
  const chao = mistura(noTom(cor, -0.17), '#3a3327', 0.35)
  x.fillStyle = chao
  x.fillRect(0, 0, LARGURA, ALTURA)
  manchas(f, 132, 50, [1.2, 4], 0.75, [noTom(chao, 0.05), noTom(chao, -0.05), mistura(chao, '#8d7048', 0.35)], [0.3, 0.6])
  await respiro()
  capim(f, 900, 133, noTom(cor, -0.08))
  await respiro()
  // A trilha de terra que serpenteia entre as copas: o único chão que aparece.
  const trilha = (a: number) => MEIO + 1.3 * onda(a, LARGURA, 1, 0.3) + 0.6 * onda(a, LARGURA, 3, 1.2)
  linha(x, porToda(trilha), alfa(COR.terraSom, 0.5), 2.7, 'butt')
  linha(x, porToda(trilha), mistura(COR.terra, chao, 0.18), 2.2, 'butt')
  linha(x, porToda((a) => trilha(a) - 0.3), alfa('#f0c894', 0.35), 0.7, 'butt')
  brita(x, 0, MEIO - 2.6, LARGURA, 5.2, 260, 134, ['#b98a5a', '#e2b98a', '#97714a'], (a, b) => abs(b - trilha(a)) < 1)
  passarGrao(f, 'grosso', 0.4, 2)
  await respiro()
  // Uma clareira com pedras e um tronco caído.
  const clareira: Ponto = [30.6, 6.2]
  forma(x, torta(clareira[0], clareira[1], 3.3, 2.5, sorteio(135), 0.24, 11))
  x.fillStyle = mistura(noTom(cor, -0.02, -0.12), '#8d9a5c', 0.3)
  x.fill()
  x.save()
  x.clip()
  manchas(f, 138, 160, [0.3, 1], 0.7, [mistura(noTom(cor, 0.1, -0.1), '#c9cf8a', 0.4), noTom(cor, -0.08, -0.1)], [0.25, 0.5])
  x.restore()
  await respiro()
  for (let i = 0; i < 70; i += 1) {
    const v = r() * VOLTA
    const d = sqrt(r()) * 0.86
    const a = clareira[0] + cos(v) * d * 3
    const b = clareira[1] + sin(v) * d * 2.2
    for (const s of [-1, 0, 1]) linha(x, [[a + s * 0.05, b], [a + s * 0.11, b - 0.2]], alfa(i % 2 === 0 ? noTom(cor, 0.16) : noTom(cor, -0.14), 0.8), 0.035)
  }
  for (const [i, [a, b, q]] of ([[29.2, 5.4, 0.5], [30.1, 5, 0.32], [32.2, 7.2, 0.4]] as const).entries()) pedra(x, res, a, b, q, '#a7a497', 136 + i)
  linha(x, [[29.6, 7.5], [31.6, 6.4]], tons(COR.lenha).traco, 0.5)
  linha(x, [[29.6, 7.47], [31.6, 6.37]], COR.lenha, 0.4)
  linha(x, [[29.65, 7.38], [31.55, 6.32]], alfa(tons(COR.lenha).luz, 0.6), 0.1)
  // As copas, das de baixo (escuras e juntas) às de cima (claras e grandes).
  const longe = (a: number, b: number) => {
    let d = b - trilha(a)
    d = abs(d)
    const cx = abs(a - clareira[0])
    const cy = abs(b - clareira[1])
    return d > 2.1 && sqrt((cx / 3.5) ** 2 + (cy / 2.8) ** 2) > 1
  }
  const andares: readonly { quantas: number; raio: readonly [number, number]; tinta: number; folga: number }[] = [
    { quantas: 210, raio: [0.9, 1.3], tinta: -0.09, folga: 0 },
    { quantas: 150, raio: [1.1, 1.7], tinta: -0.03, folga: 0.3 },
    { quantas: 78, raio: [1.5, 2.2], tinta: 0.03, folga: 0.9 },
  ]
  for (const [k, andar] of andares.entries()) {
    for (let i = 0; i < andar.quantas; i += 1) {
      const a = r() * LARGURA
      const b = r() * ALTURA
      const q = andar.raio[0] + r() * (andar.raio[1] - andar.raio[0])
      const gira = (r() - 0.5) * 26
      const claro = (r() - 0.5) * 0.06
      if (!longe(a, b + andar.folga * 0.5) || !longe(a, b - andar.folga * 0.5)) continue
      const copa = noTom(cor, andar.tinta + claro, 0, gira)
      carimbar(f, a, b, q * 1.9, q * 1.9, (c) => arvore(c, a, b, q, 1400 + k * 300 + i, { cor: copa, claro: noTom(copa, 0.09, 0.02, 6) }))
      if (i % 2 === 0) await respiro()
    }
  }
  // Manchas de sol, largas e macias, por cima das copas.
  manchas(f, 137, 12, [3, 7], 0.7, ['#fff3b0'], [0.05, 0.12])
  passarGrao(f, 'fino', 0.18)
}

/* ------------------------------------------------------------ deserto */

function cacto(f: Folha, cx: number, cy: number, q: number, semente: number): void {
  carimbar(f, cx, cy, q * 2.4, q * 2.4, (x) => {
    const r = sorteio(semente)
    mancha(x, cx + q * 0.5, cy + q * 0.55, q * 1.7, q * 1.2, '#7a4f33', 0.42, 0.45)
    const verde = r() > 0.5 ? '#6f9a5c' : '#5f8f6a'
    const t = tons(verde)
    const gomos = 5 + floor(r() * 3)
    for (let i = 0; i < gomos; i += 1) {
      const a = (i / gomos) * VOLTA + r() * 0.3
      x.beginPath()
      x.ellipse(cx + cos(a) * q * 0.62, cy + sin(a) * q * 0.62, q * 0.52, q * 0.34, a, 0, VOLTA)
      x.fillStyle = cos(a) + sin(a) < 0 ? mistura(verde, t.luz, 0.4) : mistura(verde, t.som, 0.3)
      x.fill()
      x.strokeStyle = alfa(t.traco, 0.7)
      x.lineWidth = q * 0.07
      x.stroke()
      linha(x, [[cx + cos(a) * q * 0.3, cy + sin(a) * q * 0.3], [cx + cos(a) * q * 1.02, cy + sin(a) * q * 1.02]], alfa(t.traco, 0.35), q * 0.05)
    }
    bola(x, cx - q * 0.04, cy - q * 0.04, q * 0.36)
    x.fillStyle = mistura(verde, t.luz, 0.3)
    x.fill()
    if (r() > 0.4) for (let i = 0; i < 5; i += 1) { bola(x, cx + cos(i * 1.26) * q * 0.15, cy + sin(i * 1.26) * q * 0.15, q * 0.12); x.fillStyle = i % 2 === 0 ? '#e88aa0' : '#f3b0bd'; x.fill() }
  })
}

export async function deserto(f: Folha, cor: string): Promise<void> {
  const { x, res } = f
  const r = sorteio(141)
  const torce = ruidoTorcido(142, 4, 3, 0.35)
  const media = rgb(cor)
  const luz = rgb(mistura(noTom(cor, 0.12), '#fff0cc', 0.3))
  const som = rgb(mistura(noTom(cor, -0.13), '#8f4f3c', 0.22))
  // As dunas: cada uma sobe macia do lado do vento e cai de uma vez do outro, na crista torta.
  const alturaEm = (u: number, v: number) => (v * 4 + torce(u, v, 3) * 1.9 + 0.28 * sin(u * VOLTA)) % 1
  await porPonto(f, 18, (u, v, sai) => {
    const k = alturaEm(u, v)
    const subida = suave(0, 0.8, k)
    const caida = suave(0.8, 0.83, k)
    const rasto = 1 - suave(0.83, 1, k)
    const claro = subida * 0.95 * (1 - caida)
    const escuro = caida * (0.35 + rasto * 0.6)
    const marola = sin((v * 118 + torce(u, v, 3) * 46 + u * 9) * VOLTA) * 0.055 * (1 - caida)
    for (let i = 0; i < 3; i += 1) {
      const m = media[i] ?? 0
      sai[i] = m + ((luz[i] ?? 0) - m) * Math.max(0, claro + marola) + ((som[i] ?? 0) - m) * Math.max(0, escuro - marola)
    }
  })
  await respiro()
  passarGrao(f, 'fino', 0.34)
  passarGrao(f, 'grosso', 0.22, 2)
  await respiro()
  for (let i = 0; i < 900; i += 1) {
    x.fillStyle = alfa(r() > 0.5 ? noTom(cor, -0.14) : noTom(cor, 0.16), 0.35)
    bola(x, r() * LARGURA, r() * ALTURA, 0.018 + r() * 0.022)
    x.fill()
  }
  const rocha = mistura('#b07a58', cor, 0.25)
  for (let i = 0; i < 8; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    for (let k = 0; k < 2 + floor(r() * 3); k += 1) {
      const p = a + (r() - 0.5) * 2.2
      const q = b + (r() - 0.5) * 1.4
      const raio = 0.28 + r() * 0.6
      carimbar(f, p, q, raio * 1.8, raio * 1.8, (c) => pedra(c, res, p, q, raio, rocha, 1430 + i * 5 + k))
    }
  }
  await respiro()
  for (let i = 0; i < 10; i += 1) cacto(f, r() * LARGURA, r() * ALTURA, 0.42 + r() * 0.3, 1480 + i)
  await respiro()
  // Capim seco em tufos abertos.
  for (let i = 0; i < 26; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    const giro = r() * 3
    carimbar(f, a, b, 0.8, 0.8, (c) => {
      mancha(c, a + 0.12, b + 0.12, 0.42, 0.3, '#7a4f33', 0.35)
      for (let k = 0; k < 9; k += 1) {
        const v = giro + (k / 9) * VOLTA
        linha(c, [[a, b], [a + cos(v) * 0.2, b + sin(v) * 0.2], [a + cos(v + 0.3) * 0.42, b + sin(v + 0.3) * 0.36]], k % 2 === 0 ? '#a5844e' : '#c9a96a', 0.045)
      }
    })
  }
  // Uma ossada na areia.
  const ossada: Ponto = [27.4, 21.8]
  mancha(x, ossada[0] + 0.2, ossada[1] + 0.2, 1.4, 0.8, '#7a4f33', 0.3)
  linha(x, [[ossada[0] - 1, ossada[1] + 0.1], [ossada[0] + 0.9, ossada[1] - 0.05]], '#efe5cc', 0.13)
  for (let k = 0; k < 6; k += 1) for (const s of [-1, 1]) {
    const a = ossada[0] - 0.75 + k * 0.27
    linha(x, [[a, ossada[1]], [a + 0.1, ossada[1] + s * 0.28], [a - 0.02, ossada[1] + s * 0.52]], '#e6dabd', 0.075)
  }
  bola(x, ossada[0] + 1.12, ossada[1] - 0.08, 0.24)
  pintar(x, res, '#efe5cc', { traco: 0.04, sombra: 0.1 })
  for (const s of [-1, 1]) { bola(x, ossada[0] + 1.2, ossada[1] - 0.08 + s * 0.09, 0.05); x.fillStyle = '#8a6a4e'; x.fill() }
}

/* ------------------------------------------------------------ neve */

export async function neve(f: Folha, cor: string): Promise<void> {
  const { x, res } = f
  const r = sorteio(151)
  const torce = ruidoTorcido(152, 5, 4, 0.7)
  const media = rgb(cor)
  const luz = rgb(mistura(noTom(cor, 0.1), '#ffffff', 0.7))
  const som = rgb(mistura(noTom(cor, -0.1), '#8fb0d0', 0.45))
  // Neve acumulada pelo vento: lombadas largas e macias, a sombra é azulada.
  await porPonto(f, 14, (u, v, sai) => {
    const a = torce(u, v, 4)
    const b = torce((u + 0.012) % 1, (v + 0.02) % 1, 4)
    const k = (a - b) * 11 + (a - 0.5) * 0.7
    const alvo = k > 0 ? luz : som
    const t = Math.min(1, abs(k))
    for (let i = 0; i < 3; i += 1) sai[i] = (media[i] ?? 0) + ((alvo[i] ?? 0) - (media[i] ?? 0)) * t
  })
  await respiro()
  passarGrao(f, 'fino', 0.2)
  await respiro()
  // O lago congelado, com as rachaduras claras.
  const lago: Ponto = [9.4, 22.4]
  const beira = Array.from({ length: 40 }, (_, i): Ponto => {
    const v = (i / 40) * VOLTA
    const k = 1 + 0.17 * sin(v * 2 + 1) + 0.12 * sin(v * 3 + 0.4) + 0.05 * sin(v * 5 + 2)
    return [lago[0] + cos(v) * 4.1 * k, lago[1] + sin(v) * 2.6 * k]
  })
  forma(x, beira)
  x.fillStyle = mistura('#9cc2d6', cor, 0.15)
  x.fill()
  x.save()
  forma(x, beira)
  x.clip()
  mancha(x, lago[0] + 0.8, lago[1] + 0.7, 4, 2.4, '#6f9fbd', 0.55, 0.5)
  for (let i = 0; i < 13; i += 1) {
    let a = lago[0] + (r() - 0.5) * 7
    let b = lago[1] + (r() - 0.5) * 4.4
    let vira = r() * VOLTA
    const pts: Ponto[] = [[a, b]]
    for (let k = 0; k < 5; k += 1) { vira += (r() - 0.5) * 1.1; a += cos(vira) * 0.6; b += sin(vira) * 0.6; pts.push([a, b]) }
    linha(x, pts, 'rgba(242,250,253,0.75)', 0.035 + r() * 0.03)
  }
  for (let i = 0; i < 9; i += 1) mancha(x, lago[0] + (r() - 0.5) * 7.5, lago[1] + (r() - 0.5) * 5, 0.8 + r(), 0.35 + r() * 0.3, '#ffffff', 0.5)
  x.restore()
  forma(x, beira)
  x.strokeStyle = 'rgba(255,255,255,0.9)'
  x.lineWidth = 0.26
  x.stroke()
  x.strokeStyle = alfa('#7fa3bf', 0.5)
  x.lineWidth = 0.05
  x.stroke()
  await respiro()
  // A trilha de pegadas que atravessa a neve.
  const trilha = (a: number) => MEIO + 0.9 * onda(a, LARGURA, 1, 0.6) + 0.4 * onda(a, LARGURA, 2, 2)
  for (const larg of [1.7, 1.3, 0.9, 0.6]) linha(x, porToda(trilha), alfa('#9db8d2', 0.1), larg, 'butt')
  for (let i = 0; i < 80; i += 1) {
    const a = (i / 80) * LARGURA
    const s = i % 2 === 0 ? 1 : -1
    const b = trilha(a) + s * 0.19
    x.beginPath()
    x.ellipse(a, b, 0.17, 0.09, 0.1, 0, VOLTA)
    x.fillStyle = alfa('#7f9dba', 0.75)
    x.fill()
    x.beginPath()
    x.ellipse(a - 0.03, b + 0.06, 0.15, 0.04, 0.1, 0, VOLTA)
    x.fillStyle = 'rgba(255,255,255,0.8)'
    x.fill()
  }
  const livre = (a: number, b: number) => abs(b - trilha(a)) > 1.9 && sqrt(((a - lago[0]) / 5) ** 2 + ((b - lago[1]) / 3.6) ** 2) > 1
  for (let i = 0; i < 17; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    if (!livre(a, b)) continue
    const q = 0.25 + r() * 0.5
    carimbar(f, a, b, q * 1.8, q * 1.8, (c) => {
      pedra(c, res, a, b, q, '#93a0ad', 1530 + i)
      forma(c, torta(a - q * 0.16, b - q * 0.2, q * 0.72, q * 0.5, sorteio(1560 + i), 0.3, 8))
      c.fillStyle = '#fbfdff'
      c.fill()
    })
  }
  await respiro()
  const bosques: readonly Ponto[] = [[4, 5], [20.4, 6.6], [34.4, 4.4], [24.6, 24.2], [36.8, 24.6]]
  let n = 0
  for (const [bx, by] of bosques) {
    for (let k = 0; k < 9; k += 1) {
      const a = bx + (r() - 0.5) * 7.4
      const b = by + (r() - 0.5) * 5.6
      const q = 0.75 + r() * 0.75
      n += 1
      if (!livre(((a % LARGURA) + LARGURA) % LARGURA, ((b % ALTURA) + ALTURA) % ALTURA)) continue
      const verde = mistura('#3f7068', '#5b8a72', r())
      carimbar(f, a, b, q * 1.9, q * 1.9, (c) => pinheiro(c, a, b, q, 1600 + n, verde, '#fbfdff'))
    }
    await respiro()
  }
  for (let i = 0; i < 420; i += 1) {
    x.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.5})`
    bola(x, r() * LARGURA, r() * ALTURA, 0.015 + r() * 0.022)
    x.fill()
  }
}
