/** OS FUNDOS DE ÁGUA: mar, mar de tempestade, rio e fundo do mar. A cor escolhida é a da água; espuma e margem ficam. */
import {
  ALTURA, COR, LARGURA, MEIO, alfa, arvore, bola, capim, carimbar, forma, linha, mancha, manchas, mistura, moita, noTom, passarGrao, pedra, pintar, porPonto, respiro,
  rgb, fio, ruidoTorcido, sorteio, suave, brita, type Folha, type Ponto,
} from './pincel'

const { PI, sin, cos, floor, abs } = Math
const espuma = (a: number) => `rgba(228,241,246,${a})`

/** Uma crista de espuma: um arco fino que engrossa no meio. */
function crista(f: Folha, cx: number, cy: number, comp: number, alto: number, grosso: number, a: number): void {
  carimbar(f, cx, cy, comp, alto + grosso, (x) => {
    x.fillStyle = espuma(a)
    x.beginPath()
    x.moveTo(cx - comp / 2, cy)
    x.quadraticCurveTo(cx, cy - alto, cx + comp / 2, cy)
    x.quadraticCurveTo(cx, cy - alto + grosso * 2, cx - comp / 2, cy)
    x.fill()
  })
}

export async function mar(f: Folha, cor: string): Promise<void> {
  const { x } = f
  const r = sorteio(5)
  // O balanço comprido do mar aberto: ruído deitado, em três tons da mesma água.
  const balanco = ruidoTorcido(6, 4, 9, 0.7)
  const funda = rgb(noTom(cor, -0.085))
  const media = rgb(cor)
  const clara = rgb(noTom(cor, 0.12, -0.02))
  await porPonto(f, 14, (u, v, sai) => {
    const k = (balanco(u, v, 4) - 0.5) * 2.5
    const alvo = k > 0 ? clara : funda
    const t = suave(0, 1, abs(k))
    for (let i = 0; i < 3; i += 1) sai[i] = (media[i] ?? 0) + ((alvo[i] ?? 0) - (media[i] ?? 0)) * t
  })
  await respiro()
  manchas(f, 7, 16, [4, 9], 0.36, [noTom(cor, 0.15)], [0.1, 0.24])
  passarGrao(f, 'fino', 0.24)
  await respiro()
  const risco = mistura(noTom(cor, 0.34), '#ffffff', 0.18)
  for (let i = 0; i < 330; i += 1) {
    const cx = r() * LARGURA
    const cy = r() * ALTURA
    const l = 0.5 + r() * 1.5
    const alto = 0.05 + r() * 0.09
    const larg = 0.03 + r() * 0.03
    const tinta = alfa(risco, 0.14 + r() * 0.22)
    carimbar(f, cx, cy, l, 0.2, (c) => {
      c.strokeStyle = tinta
      c.lineWidth = larg
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(cx - l / 2, cy)
      c.quadraticCurveTo(cx, cy - alto, cx + l / 2, cy)
      c.stroke()
    })
  }
  await respiro()
  for (let b = 0; b < 26; b += 1) {
    const bx = r() * LARGURA
    const by = r() * ALTURA
    const n = 5 + floor(r() * 9)
    for (let i = 0; i < n; i += 1) {
      const cx = (bx + (r() - 0.5) * 3.2 + LARGURA) % LARGURA
      const cy = (by + (r() - 0.5) * 1.3 + ALTURA) % ALTURA
      crista(f, cx, cy, 0.22 + r() * 0.62, 0.13, 0.035 + r() * 0.05, 0.35 + r() * 0.45)
    }
  }
  for (let i = 0; i < 170; i += 1) {
    x.fillStyle = espuma(0.25 + r() * 0.4)
    bola(x, r() * LARGURA, r() * ALTURA, 0.02 + r() * 0.025)
    x.fill()
  }
}

export async function marDeTempestade(f: Folha, cor: string): Promise<void> {
  const { x } = f
  const r = sorteio(71)
  const ondas = ruidoTorcido(72, 4, 5, 0.35)
  const miudo = ruidoTorcido(73, 9, 20, 0.8)
  const fundo = rgb(noTom(cor, -0.11))
  const meio = rgb(cor)
  const alto = rgb(noTom(cor, 0.13, -0.04))
  // O vagalhão: faixas largas e tortas, claras de um lado da lombada e escuras do outro.
  await porPonto(f, 14, (u, v, sai) => {
    const torce = ondas(u, v, 3)
    const fase = (v * 7 + torce * 2.6 + sin(u * PI * 2) * 0.12) % 1
    const lombada = fase < 0.72 ? fase / 0.72 : 1 - (fase - 0.72) / 0.28
    const k = lombada * 0.8 + miudo(u, v, 3) * 0.34 - 0.08
    const a = k < 0.5 ? fundo : meio
    const b = k < 0.5 ? meio : alto
    const t = k < 0.5 ? suave(0, 0.5, k) : suave(0.5, 1.05, k)
    for (let i = 0; i < 3; i += 1) sai[i] = (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * t
  })
  await respiro()
  passarGrao(f, 'fino', 0.26)
  await respiro()
  // A espuma rasgada na crista de cada vagalhão, no lugar em que a conta de cima põe a lombada.
  const cristaEm = (u: number, n: number) => {
    let v = n / 7
    for (let k = 0; k < 6; k += 1) v = (n + 0.72 - ondas(u, ((v % 1) + 1) % 1, 3) * 2.6 - sin(u * PI * 2) * 0.12) / 7
    return ((v % 1) + 1) % 1
  }
  for (let n = 0; n < 7; n += 1) {
    for (let i = 0; i < 74; i += 1) {
      const u = (i + r() * 0.8) / 74
      const forca = miudo(u, n / 7, 2)
      if (forca < 0.42) continue
      const cy = cristaEm(u, n) * ALTURA
      const cx = u * LARGURA
      const peso = (forca - 0.42) * 2.4
      crista(f, cx, cy + (r() - 0.5) * 0.3, 0.5 + r() * 0.9 + peso * 0.5, 0.16, 0.05 + peso * 0.12, 0.35 + peso * 0.5)
      if (r() < 0.5 + peso) crista(f, (cx + r() * 0.5) % LARGURA, (cy + 0.25 + r() * 0.7) % ALTURA, 0.25 + r() * 0.5, 0.08, 0.03 + r() * 0.04, 0.22 + r() * 0.3)
    }
    await respiro()
  }
  // Rastros do vento: fios compridos e inclinados de espuma.
  for (let i = 0; i < 90; i += 1) {
    const cx = r() * LARGURA
    const cy = r() * ALTURA
    const l = 1.2 + r() * 3.4
    const tinta = espuma(0.08 + r() * 0.16)
    const larg = 0.03 + r() * 0.05
    carimbar(f, cx, cy, l, l * 0.4, (c) => {
      c.strokeStyle = tinta
      c.lineWidth = larg
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(cx - l / 2, cy - l * 0.12)
      c.quadraticCurveTo(cx, cy + 0.1, cx + l / 2, cy + l * 0.16)
      c.stroke()
    })
  }
  for (let i = 0; i < 420; i += 1) {
    x.fillStyle = espuma(0.2 + r() * 0.45)
    bola(x, r() * LARGURA, r() * ALTURA, 0.018 + r() * 0.03)
    x.fill()
  }
}

/* ------------------------------------------------------------ rio */

/** As duas margens do rio, que dobram e voltam ao mesmo lugar na beirada. */
const margem = (lado: -1 | 1, a: number, folga = 0): number => {
  const t = (a / LARGURA) * PI * 2
  const curva = 0.9 * sin(t) + 0.5 * sin(t * 2 + 1.3)
  const solta = lado < 0 ? 0.32 * sin(t * 5 + 0.7) + 0.2 * sin(t * 9) : 0.3 * sin(t * 4 + 2.1) + 0.22 * sin(t * 7 + 0.4)
  return MEIO + curva + solta + lado * (4.7 + folga)
}
const passosDoRio = 160
function leitoDoRio(f: Folha, folga: number): void {
  const { x } = f
  x.beginPath()
  for (let i = -1; i <= passosDoRio + 1; i += 1) x.lineTo((i / passosDoRio) * LARGURA, margem(-1, (i / passosDoRio) * LARGURA, folga))
  for (let i = passosDoRio + 1; i >= -1; i -= 1) x.lineTo((i / passosDoRio) * LARGURA, margem(1, (i / passosDoRio) * LARGURA, folga))
  x.closePath()
}

export async function rio(f: Folha, cor: string): Promise<void> {
  const { x, res } = f
  const r = sorteio(81)
  x.fillStyle = COR.grama
  x.fillRect(0, 0, LARGURA, ALTURA)
  manchas(f, 82, 60, [1.2, 4.6], 0.7, [COR.gramaLuz, COR.gramaSom], [0.3, 0.6])
  passarGrao(f, 'grosso', 0.4, 2)
  await respiro()
  const naGrama = (a: number, b: number) => b < margem(-1, a, 1) || b > margem(1, a, 1)
  capim(f, 900, 83, COR.grama, naGrama)
  await respiro()
  // A praia: terra úmida, areia e pedrinhas.
  for (const [folga, tinta] of [[0.95, '#b99a6b'], [0.8, '#d8bd8a'], [0.32, '#b8955f'], [0.12, '#8a7650']] as const) {
    leitoDoRio(f, folga)
    x.fillStyle = tinta
    x.fill()
  }
  x.save()
  leitoDoRio(f, 0.82)
  x.clip()
  brita(x, 0, 6, LARGURA, 18, 2600, 84, ['#9c8a68', '#cdb78c', '#8c8272', '#e6d3a6'], (a, b) => b < margem(-1, a, 0.15) || b > margem(1, a, 0.15))
  x.restore()
  await respiro()
  // A água: rasa e clara na beira, funda no meio, com a correnteza em fios compridos.
  leitoDoRio(f, 0)
  x.fillStyle = noTom(cor, 0.1)
  x.fill()
  x.save()
  leitoDoRio(f, 0)
  x.clip()
  for (const [folga, tinta] of [[-0.45, noTom(cor, 0.04)], [-1.1, cor], [-2.1, noTom(cor, -0.035)]] as const) {
    leitoDoRio(f, folga)
    x.fillStyle = tinta
    x.fill()
  }
  manchas(f, 85, 40, [2, 6], 0.25, [noTom(cor, 0.09), noTom(cor, -0.06)], [0.2, 0.42])
  await respiro()
  const claro = mistura(noTom(cor, 0.3), '#ffffff', 0.35)
  for (let i = 0; i < 260; i += 1) {
    const a = r() * LARGURA
    const faixa = (r() - 0.5) * 8.6
    const l = 0.8 + r() * 3.6
    const tinta = alfa(claro, 0.14 + r() * 0.3)
    const larg = 0.03 + r() * 0.05
    const pts: Ponto[] = Array.from({ length: 9 }, (_, k): Ponto => {
      const p = a - l / 2 + (l * k) / 8
      const meio = (margem(-1, p) + margem(1, p)) / 2
      return [p, meio + faixa * (0.94 + 0.05 * sin(p))]
    })
    carimbar(f, a, MEIO, l, 1, (c) => linha(c, pts, tinta, larg))
  }
  x.restore()
  await respiro()
  // Pedras no meio da correnteza, com a água abrindo em volta.
  for (let i = 0; i < 13; i += 1) {
    const a = r() * LARGURA
    const b = MEIO + (r() - 0.5) * 7.4 + 0.9 * sin((a / LARGURA) * PI * 2)
    const q = 0.22 + r() * 0.42
    carimbar(f, a, b, 2.4, 1.2, (c) => {
      for (const s of [-1, 1]) fio(c, [[a - q * 1.35, b + s * q * 0.12], [a - q * 1.05, b + s * q * 0.95], [a + q * 0.4, b + s * q * 1.35], [a + q * 2.2, b + s * q * 1.5], [a + q * 3.6, b + s * q * 1.25]], alfa('#f2fbfb', 0.5), 0.05)
      mancha(c, a + q * 0.3, b + q * 0.4, q * 1.6, q * 1.2, noTom(cor, -0.16), 0.6)
      pedra(c, res, a, b, q, '#a9a69a', 860 + i)
    })
  }
  // A espuma fina onde a água encosta na margem.
  for (const lado of [-1, 1] as const) {
    linha(x, Array.from({ length: passosDoRio + 1 }, (_, i): Ponto => [(i / passosDoRio) * LARGURA, margem(lado, (i / passosDoRio) * LARGURA, -0.06)]), alfa('#eef8f4', 0.6), 0.07, 'butt')
  }
  await respiro()
  // Nenúfares e juncos nas águas calmas.
  for (const [a, lado] of [[8.6, -1], [9.5, -1], [19.6, 1], [20.6, 1], [21.3, 1], [33.8, -1]] as const) {
    const b = margem(lado, a, -0.75 - r() * 0.7)
    const q = 0.3 + r() * 0.14
    const vira = r() * 6
    mancha(x, a + 0.08, b + 0.12, q * 1.2, q, noTom(cor, -0.18), 0.6)
    x.beginPath()
    x.moveTo(a, b)
    x.arc(a, b, q, vira, vira + PI * 1.8)
    x.closePath()
    pintar(x, res, '#6fae62', { traco: 0.035 })
    if (r() > 0.45) for (let k = 0; k < 5; k += 1) { bola(x, a + cos(k * 1.26) * 0.09, b + sin(k * 1.26) * 0.09, 0.065); x.fillStyle = k % 2 === 0 ? '#f6dbe6' : '#eeb9d0'; x.fill() }
  }
  for (const [a, lado] of [[11.5, 1], [12.4, 1], [26.7, -1], [27.5, -1], [36.6, 1], [2.2, 1]] as const) {
    const b = margem(lado, a, 0.1)
    for (let k = 0; k < 13; k += 1) {
      const p = a + (r() - 0.5) * 1.3
      const q = b + (r() - 0.5) * 0.5
      const vai = (r() - 0.35) * 0.5
      linha(x, [[p, q], [p + vai * 0.5, q - 0.35], [p + vai, q - 0.6 - r() * 0.3]], r() > 0.4 ? '#5c8f4e' : '#86b56a', 0.06)
      if (k % 4 === 0) linha(x, [[p + vai, q - 0.55], [p + vai * 1.1, q - 0.85]], '#8a5f3c', 0.11)
    }
  }
  await respiro()
  const plantas: readonly Ponto[] = [[2.6, 3.4], [8.2, 5.4], [14.8, 2.8], [22.5, 4.6], [29.4, 3], [36.4, 5.6], [5.2, 25.8], [12.7, 27.6], [17.4, 24.9], [25.2, 26.6], [31.6, 24.6], [38.2, 27.2]]
  for (const [i, [a, b]] of plantas.entries()) {
    const q = 1 + r() * 0.65
    carimbar(f, a, b, q * 1.8, q * 1.8, (c) => arvore(c, a, b, q, 870 + i))
    await respiro()
  }
  for (const [i, [a, b]] of ([[10.9, 7.2], [18.6, 6.6], [33.4, 7.4], [8.6, 22.8], [21.6, 23.4], [35.8, 22.6]] as const).entries()) carimbar(f, a, b, 1.6, 1.2, (c) => moita(c, a, b, 0.5, 890 + i))
  passarGrao(f, 'fino', 0.2)
}

/* ------------------------------------------------------------ fundo do mar */

function coral(f: Folha, cx: number, cy: number, r0: number, cor: string, semente: number): void {
  carimbar(f, cx, cy, r0 * 1.7, r0 * 1.7, (x) => {
    const r = sorteio(semente)
    mancha(x, cx + r0 * 0.25, cy + r0 * 0.35, r0 * 1.35, r0 * 1.15, '#1d3a40', 0.45, 0.5)
    const ramo = (a: number, b: number, vira: number, comp: number, larg: number, nivel: number, tinta: string, desvio: number) => {
      const p = a + cos(vira) * comp
      const q = b + sin(vira) * comp
      linha(x, [[a - desvio, b - desvio], [p - desvio, q - desvio]], tinta, larg)
      if (nivel === 0) return
      for (const s of [-1, 1]) ramo(p, q, vira + s * (0.42 + r() * 0.3), comp * 0.68, larg * 0.76, nivel - 1, tinta, desvio)
    }
    const galhos = 6 + floor(r() * 2)
    const angulos = Array.from({ length: galhos }, (_, i) => (i / galhos) * PI * 2 + r() * 0.4)
    for (const [tinta, larg, desvio] of [[mistura(cor, '#2b2338', 0.42), 0.3, 0], [cor, 0.2, 0.015], [mistura(cor, '#fff2dc', 0.42), 0.07, 0.05]] as const) {
      for (const a of angulos) ramo(cx, cy, a, r0 * 0.42, r0 * larg, 2, tinta, desvio * r0 * 2)
    }
  })
}

function alga(f: Folha, cx: number, cy: number, r0: number, cor: string, semente: number): void {
  carimbar(f, cx, cy, r0 * 1.5, r0 * 1.5, (x) => {
    const r = sorteio(semente)
    mancha(x, cx + r0 * 0.2, cy + r0 * 0.25, r0 * 1.1, r0 * 0.9, '#1d3a40', 0.4, 0.5)
    for (let i = 0; i < 11; i += 1) {
      const vira = (i / 11) * PI * 2 + r() * 0.4
      const comp = r0 * (0.7 + r() * 0.5)
      const torce = (r() - 0.5) * 0.9
      const pts: Ponto[] = Array.from({ length: 6 }, (_, k): Ponto => {
        const d = (k / 5) * comp
        const a = vira + torce * (k / 5) + 0.22 * sin(k * 1.7 + i)
        return [cx + cos(a) * d, cy + sin(a) * d]
      })
      fio(x, pts, mistura(cor, '#22303a', 0.4), r0 * 0.17)
      fio(x, pts, i % 3 === 0 ? mistura(cor, '#f4ffd8', 0.28) : cor, r0 * 0.11)
    }
  })
}

export async function fundoDoMar(f: Folha, cor: string): Promise<void> {
  const { x, res } = f
  const r = sorteio(91)
  const duna = ruidoTorcido(92, 5, 4, 0.6)
  const areia = rgb(mistura('#d9c794', cor, 0.42))
  const areiaLuz = rgb(mistura('#f3e6b8', cor, 0.28))
  const areiaSom = rgb(mistura('#a98f63', cor, 0.6))
  // A areia em lombadas finas, com a luz de um lado só.
  await porPonto(f, 20, (u, v, sai) => {
    const torce = duna(u, v, 3)
    const onda = sin((v * 34 + torce * 13) * PI * 2) * 0.5 + 0.5
    const k = (torce - 0.5) * 1.5 + (onda - 0.5) * 0.36
    const b = k > 0 ? areiaLuz : areiaSom
    const t = Math.min(1, abs(k) * 1.15)
    for (let i = 0; i < 3; i += 1) sai[i] = (areia[i] ?? 0) + ((b[i] ?? 0) - (areia[i] ?? 0)) * t
  })
  await respiro()
  passarGrao(f, 'fino', 0.3)
  manchas(f, 93, 26, [3, 8], 0.7, [noTom(cor, -0.06), noTom(cor, 0.02)], [0.2, 0.42])
  await respiro()
  for (let i = 0; i < 9; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    const n = 3 + floor(r() * 4)
    for (let k = 0; k < n; k += 1) {
      const p = a + (r() - 0.5) * 2.8
      const q = b + (r() - 0.5) * 2
      const raio = 0.35 + r() * 0.75
      carimbar(f, p, q, raio * 1.8, raio * 1.8, (c) => pedra(c, res, p, q, raio, mistura('#8d948d', cor, 0.34), 940 + i * 9 + k))
    }
    await respiro()
  }
  const corais = ['#d9776a', '#e0a05c', '#c96f9c', '#e4d6b4', '#a77bbd']
  for (let i = 0; i < 24; i += 1) {
    coral(f, r() * LARGURA, r() * ALTURA, 0.6 + r() * 0.75, mistura(corais[i % corais.length] ?? '#d9776a', cor, 0.2), 1000 + i)
    if (i % 3 === 0) await respiro()
  }
  for (let i = 0; i < 34; i += 1) {
    alga(f, r() * LARGURA, r() * ALTURA, 0.55 + r() * 0.8, mistura(i % 3 === 0 ? '#7f9a4c' : '#3f8a63', cor, 0.22), 1100 + i)
    if (i % 5 === 0) await respiro()
  }
  for (let i = 0; i < 15; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    const q = 0.24 + r() * 0.12
    const vira = r() * 2
    const estrela = i % 2 === 0
    carimbar(f, a, b, 1, 1, (c) => {
      const pts: Ponto[] = estrela
        ? Array.from({ length: 10 }, (_, k): Ponto => [a + cos(vira + (k * PI) / 5) * q * (k % 2 === 0 ? 1.25 : 0.55), b + sin(vira + (k * PI) / 5) * q * (k % 2 === 0 ? 1.25 : 0.55)])
        : Array.from({ length: 7 }, (_, k): Ponto => [a + cos(vira + (k / 6) * PI) * q, b + sin(vira + (k / 6) * PI) * q])
      forma(c, pts)
      pintar(c, res, estrela ? '#d98d5e' : '#ecdcc6', { traco: 0.04, sombra: 0.08 })
      if (!estrela) for (let k = 1; k < 6; k += 1) linha(c, [[a, b], [a + cos(vira + (k / 6) * PI) * q * 0.8, b + sin(vira + (k / 6) * PI) * q * 0.8]], 'rgba(120,86,70,0.45)', 0.025)
    })
  }
  await respiro()
  // A luz de cima: a rede clara que a superfície desenha no chão, e a cor da água por cima de tudo.
  x.fillStyle = alfa(cor, 0.24)
  x.fillRect(0, 0, LARGURA, ALTURA)
  const rede = await redeDeLuz(f, 95)
  if (rede !== null) {
    x.save()
    x.globalCompositeOperation = 'soft-light'
    x.globalAlpha = 0.85
    x.drawImage(rede.c, 0, 0, LARGURA, ALTURA)
    x.restore()
  }
  manchas(f, 96, 9, [5, 10], 0.6, ['#eafff6'], [0.06, 0.14])
  for (let i = 0; i < 46; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    x.strokeStyle = `rgba(236,252,250,${0.25 + r() * 0.35})`
    x.lineWidth = 0.025
    bola(x, a, b, 0.04 + r() * 0.08)
    x.stroke()
  }
}

/** A rede de luz: as veias claras onde dois ruídos se igualam. */
async function redeDeLuz(f: Folha, semente: number): Promise<Folha | null> {
  const c = document.createElement('canvas')
  c.width = f.c.width
  c.height = f.c.height
  const x = c.getContext('2d')
  if (x === null) return null
  x.scale(f.res, f.res)
  const folha = { c, x, res: f.res }
  const a = ruidoTorcido(semente, 9, 7, 1.1)
  const b = ruidoTorcido(semente + 1, 15, 11, 1.1)
  await porPonto(folha, 18, (u, v, sai) => {
    const um = 1 - abs(a(u, v, 2) - 0.5) * 9
    const dois = 1 - abs(b(u, v, 2) - 0.5) * 7
    const k = Math.max(0, um, dois * 0.8)
    sai[0] = 255
    sai[1] = 255
    sai[2] = 240
    sai[3] = k * k * 210
  })
  return folha
}
