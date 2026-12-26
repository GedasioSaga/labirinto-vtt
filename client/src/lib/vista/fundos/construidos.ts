/** OS FUNDOS CONSTRUÍDOS: cidade, trilhos, túnel, túnel congelado e a ponte sobre o abismo. */
import {
  ALTURA, COR, LARGURA, MEIO, alfa, arvore, bola, brita, caixa, capim, carimbar, fiadas, forma, lampiao, linha, mancha, manchas, mistura, moita, noTom, passarGrao, pedra, pintar,
  poligono, porPonto, respiro, rgb, fio, ruidoTorcido, sorteio, suave, tabuas, tela, telhado, tons, torta, trilho, type Folha, type LuzDoFundo, type Ponto,
} from './pincel'

const { PI, sin, cos, floor, abs, max, min } = Math
const VOLTA = PI * 2
const LUZ_QUENTE = '#ffc46e'
const vaiEVolta = (fn: (a: number) => number, passos = 128): Ponto[] => Array.from({ length: passos + 3 }, (_, i): Ponto => [((i - 1) / passos) * LARGURA, fn(((i - 1) / passos) * LARGURA)])

/* ------------------------------------------------------------ cidade */

/** Calçamento miúdo de pedra num retângulo, com a fresta escura por baixo. */
function calcada(f: Folha, a: number, b: number, w: number, h: number, cor: string, semente: number, emPe = false): void {
  const { x } = f
  const r = sorteio(semente)
  const claro = mistura(cor, '#fff4da', 0.3)
  const escuro = mistura(cor, '#4b4038', 0.28)
  x.fillStyle = mistura(cor, '#4b4038', 0.42)
  x.fillRect(a, b, w, h)
  const lado = 0.4
  const [longo, curto] = emPe ? [h, w] : [w, h]
  const linhas = Math.round(curto / lado)
  const passo = curto / linhas
  const pedras = Math.round(longo / 0.625)
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < pedras; i += 1) {
      const k = r()
      const p = ((i + (j % 2) * 0.5) * longo) / pedras
      const w0 = longo / pedras - 0.045
      x.fillStyle = k > 0.5 ? mistura(cor, claro, (k - 0.5) * 1.7) : mistura(cor, escuro, (0.5 - k) * 1.6)
      x.beginPath()
      // A meia pedra do fim da fiada torta fica para fora do retângulo: volta para o começo.
      for (const volta of p + w0 > longo ? [0, -longo] : [0]) {
        if (emPe) x.roundRect(a + j * passo + 0.022, b + p + volta, passo - 0.045, w0, 0.09)
        else x.roundRect(a + p + volta, b + j * passo + 0.022, w0, passo - 0.045, 0.09)
      }
      x.fill()
    }
  }
}

function meioFio(x: Folha['x'], y: number, de: number, ate: number): void {
  x.fillStyle = tons(COR.pedra).traco
  x.fillRect(de, y - 0.11, ate - de, 0.24)
  x.fillStyle = COR.pedra
  x.fillRect(de, y - 0.09, ate - de, 0.17)
  x.fillStyle = alfa('#fff8e6', 0.5)
  x.fillRect(de, y - 0.09, ate - de, 0.04)
}

export async function cidade(f: Folha, cor: string, luzes: LuzDoFundo[]): Promise<void> {
  const { x, res } = f
  const r = sorteio(201)
  const RUA = '#a79d8c'
  // O chão dos quarteirões, em laje clara, e as ruas de pedra.
  x.fillStyle = COR.pracaSom
  x.fillRect(0, 0, LARGURA, ALTURA)
  for (let q = 0; q < 6; q += 1) {
    fiadas(x, q * 5, 10, 0.5, [0.6, 1.15], COR.praca, 202 + q, 0.7)
    await respiro()
  }
  calcada(f, 0, MEIO - 1.8, LARGURA, 3.6, RUA, 211)
  await respiro()
  calcada(f, 0, 0, LARGURA, 1.2, RUA, 212)
  calcada(f, 0, ALTURA - 1.2, LARGURA, 1.2, RUA, 212)
  const travessas = [10.6, 29.4]
  for (const c of travessas) calcada(f, c - 1.3, 0, 2.6, ALTURA, RUA, 213 + floor(c), true)
  await respiro()
  for (const y of [1.2, MEIO - 1.8, MEIO + 1.8, ALTURA - 1.2]) {
    let de = 0
    for (const c of travessas) { meioFio(x, y, de, c - 1.3); de = c + 1.3 }
    meioFio(x, y, de, LARGURA)
  }
  for (const c of travessas) for (const s of [-1, 1]) for (const [b, h] of [[1.2, MEIO - 3], [MEIO + 1.8, MEIO - 3]] as const) {
    x.fillStyle = tons(COR.pedra).traco
    x.fillRect(c + s * 1.3 - 0.12, b, 0.24, h)
    x.fillStyle = COR.pedra
    x.fillRect(c + s * 1.3 - 0.09, b, 0.17, h)
  }
  manchas(f, 215, 30, [1.4, 4], 0.7, ['#f4ead2', '#94866f'], [0.1, 0.26])
  await respiro()
  // Os quintais no meio de cada quarteirão: grama, varal, caixote e árvore.
  const blocos: readonly (readonly [number, number])[] = [[-9.3, 9.3], [11.9, 28.1]]
  for (const [b, h] of [[5.7, 3.1], [21.2, 3.1]] as const) {
    for (const [de, ate] of blocos) {
      carimbar(f, (de + ate) / 2, b + h / 2, (ate - de) / 2, h / 2, (c) => {
        caixa(c, de + 1, b, ate - de - 2, h, 0.4)
        c.fillStyle = COR.gramaSom
        c.fill()
        c.strokeStyle = alfa(tons(COR.gramaSom).traco, 0.6)
        c.lineWidth = 0.06
        c.stroke()
      })
    }
  }
  // Quatro fileiras de casas: duas por quarteirão, de costas uma para a outra. A cor dada é a do telhado.
  const variados = [cor, mistura(cor, COR.telhaMadeira, 0.5), noTom(cor, 0.06, -0.04, 8), mistura(cor, COR.telhaAzulClara, 0.62), noTom(cor, -0.07, 0, -6), mistura(cor, COR.telhaVerde, 0.55)]
  const fileira = async (y: number, h: number, semente: number, deBaixo: boolean) => {
    const s = sorteio(semente)
    for (const [de, ate] of blocos) {
      const larguras: number[] = []
      let soma = 0
      const cabe = ate - de - 0.9
      while (soma < cabe) {
        const w = 3.2 + s() * 2.4
        larguras.push(w)
        soma += w + 0.35
      }
      const k = cabe / soma
      let a = de + 0.6
      for (const [i, w0] of larguras.entries()) {
        const w = w0 * k
        const alto = h - s() * 0.9
        const b = deBaixo ? y : y + (h - alto)
        const tinta = variados[floor(s() * variados.length)] ?? cor
        const inicio = a
        carimbar(f, a + w / 2, b + alto / 2, w / 2 + 0.8, alto / 2 + 0.8, (c) => telhado(c, res, inicio, b, w, alto, tinta, semente + i * 7 + floor(de)))
        const porta = ((a + w * (0.3 + s() * 0.4)) % LARGURA + LARGURA) % LARGURA
        luzes.push({ x: porta, y: deBaixo ? y - 0.25 : y + h + 0.25, r: 1.15, cor: LUZ_QUENTE, forca: 0.8 })
        a += w + 0.35 * k
        await respiro()
      }
    }
  }
  await fileira(1.7, 4.1, 300, true)
  await fileira(8.6, 4.1, 330, false)
  await fileira(MEIO + 2.3, 4.1, 360, true)
  await fileira(24, 4.1, 390, false)
  // A praça de um quarteirão: a fonte redonda no quintal grande, com bancos.
  const pes: readonly (readonly [number, number, number])[] = [[2.2, 7.3, 0.95], [6.6, 7.1, 0.8], [35.6, 7.3, 1], [14.6, 7.2, 0.9], [18.4, 7.4, 0.75], [26, 7.2, 0.95], [3.4, 22.8, 0.85], [37, 22.8, 1], [15, 22.7, 0.95], [25.8, 22.7, 0.85]]
  for (const [i, [a, b, q]] of pes.entries()) carimbar(f, a, b, q * 1.8, q * 1.8, (c) => arvore(c, a, b, q, 420 + i))
  await respiro()
  for (const [a, b] of [[21.8, 7.2], [20, 22.7]] as const) {
    bola(x, a, b, 1.05)
    pintar(x, res, COR.pedra, { traco: 0.07, sombra: 0.2 })
    for (let k = 0; k < 14; k += 1) linha(x, [[a + cos((k / 14) * VOLTA) * 0.8, b + sin((k / 14) * VOLTA) * 0.8], [a + cos((k / 14) * VOLTA) * 1.02, b + sin((k / 14) * VOLTA) * 1.02]], alfa(tons(COR.pedra).traco, 0.55), 0.035)
    bola(x, a, b, 0.78)
    x.fillStyle = '#5f9db4'
    x.fill()
    mancha(x, a - 0.2, b - 0.22, 0.5, 0.4, '#d8f0f4', 0.6)
    x.strokeStyle = 'rgba(232,248,250,0.6)'
    x.lineWidth = 0.04
    for (const q of [0.55, 0.38]) { bola(x, a, b, q); x.stroke() }
    bola(x, a, b, 0.2)
    pintar(x, res, COR.pedra, { traco: 0.05, sombra: 0.1 })
  }
  // A feira na rua: barracas listradas, carroça, barris e caixotes.
  for (const [a, b, tinta] of [[4.2, MEIO - 1.35, COR.vinho], [16.4, MEIO + 0.25, COR.telhaAzul], [24, MEIO - 1.35, COR.ocre], [34.8, MEIO + 0.25, COR.vinho]] as const) {
    caixa(x, a - 1.05, b, 2.1, 1.1, 0.1)
    pintar(x, res, tinta, { traco: 0.06, sombra: 0.2 })
    x.fillStyle = alfa(COR.reboco, 0.88)
    for (let i = 0; i < 4; i += 1) x.fillRect(a - 0.92 + i * 0.52, b + 0.04, 0.26, 1.02)
    x.fillStyle = 'rgba(40,26,30,0.18)'
    x.fillRect(a - 1.02, b + 0.62, 2.04, 0.45)
    for (const [p, q] of [[1.45, 0.3], [1.5, 0.82]] as const) { bola(x, a + p, b + q, 0.24); pintar(x, res, COR.madeira, { traco: 0.05, sombra: 0.1 }); bola(x, a + p, b + q, 0.15); x.fillStyle = [COR.ocre, '#7fa862', '#b85f52'][floor(r() * 3)] ?? COR.ocre; x.fill() }
  }
  for (const [a, b] of [[8.2, MEIO - 1.5], [13.2, MEIO + 1.5], [20.6, MEIO - 1.5], [27, MEIO + 1.5], [32.2, MEIO - 1.5], [38.8, MEIO + 1.5]] as const) {
    lampiao(x, res, a, b)
    luzes.push({ x: a, y: b, r: 2.9, cor: LUZ_QUENTE })
  }
  passarGrao(f, 'grosso', 0.26, 2)
  passarGrao(f, 'fino', 0.2)
}

/* ------------------------------------------------------------ trilhos */

export async function trilhos(f: Folha, cor: string, luzes: LuzDoFundo[]): Promise<void> {
  const { x, res } = f
  const r = sorteio(501)
  // Terra batida e cascalho do pátio, com capim seco nas bordas.
  x.fillStyle = cor
  x.fillRect(0, 0, LARGURA, ALTURA)
  manchas(f, 502, 60, [1.4, 5], 0.6, [noTom(cor, 0.08), noTom(cor, -0.07), mistura(cor, '#7f9a5c', 0.55)], [0.25, 0.55])
  passarGrao(f, 'grosso', 0.45, 2)
  await respiro()
  brita(x, 0, 0, LARGURA, ALTURA, 5200, 503, [noTom(cor, -0.12), noTom(cor, 0.1), '#8f8a80', '#bdb6a8'])
  await respiro()
  capim(f, 1100, 504, mistura(cor, '#86a35e', 0.6), (a, b) => sin(a * 0.9) + sin(b * 1.3 + a * 0.3) > 0.35, false)
  await respiro()
  // Três linhas: a do veículo no meio, uma dupla em cima e uma velha, com mato, embaixo.
  trilho(x, MEIO, 511)
  await respiro()
  trilho(x, 4.6, 513)
  await respiro()
  trilho(x, 9.1, 515)
  await respiro()
  trilho(x, 23.6, 517, mistura('#a39b8c', cor, 0.5))
  capim(f, 1500, 518, '#7f9a5c', (a, b) => abs(b - 23.6) < 1.9 && sin(a * 0.8 + 1) > -0.2)
  await respiro()
  // A troca que liga as duas linhas de cima.
  const troca = (a: number) => 4.6 + 4.5 * suave(20, 29, a)
  for (const s of [-1.05, 1.05]) {
    const pts: Ponto[] = Array.from({ length: 33 }, (_, i): Ponto => [20 + (i / 32) * 9, troca(20 + (i / 32) * 9) + s])
    linha(x, pts, 'rgba(40,32,30,0.35)', 0.28, 'butt')
    linha(x, pts, '#5b5552', 0.19, 'butt')
    linha(x, pts.map(([a, b]): Ponto => [a, b - 0.03]), '#cfd0c9', 0.08, 'butt')
  }
  bola(x, 19.4, 7, 0.24)
  pintar(x, res, COR.ferro, { traco: 0.05, sombra: 0.12 })
  linha(x, [[19.4, 7], [19.9, 6.55]], '#b4483f', 0.12)
  // A travessia de tábua, por onde a estrada de terra cruza as linhas.
  const cruza = 33.6
  linha(x, Array.from({ length: 65 }, (_, i): Ponto => [cruza + 0.16 * sin((i / 64) * VOLTA * 3), -0.5 + (i / 64) * (ALTURA + 1)]), alfa(COR.terraSom, 0.55), 2.5, 'butt')
  for (const d of [-0.62, 0.62]) linha(x, [[cruza + d, -0.5], [cruza + d, ALTURA + 0.5]], alfa('#a8754a', 0.4), 0.26, 'butt')
  for (const [i, b] of [4.6, 9.1, MEIO, 23.6].entries()) {
    tabuas(x, cruza - 1.35, b - 1.85, 2.7, 3.7, COR.madeira, 0.31, 520 + i)
    for (const s of [-1.05, 1.05]) { x.fillStyle = '#4e4744'; x.fillRect(cruza - 1.35, b + s - 0.13, 2.7, 0.26); x.fillStyle = '#cfd0c9'; x.fillRect(cruza - 1.35, b + s - 0.07, 2.7, 0.08) }
  }
  await respiro()
  // Dormentes empilhados, barris, trilho de reserva e a guarita.
  for (const [a, b] of [[5.4, 19.2], [6.9, 19.4]] as const) {
    x.fillStyle = 'rgba(34,24,30,0.3)'
    x.fillRect(a - 0.55, b - 0.95, 1.45, 2.3)
    for (let k = 0; k < 5; k += 1) { const t = mistura(COR.lenha, COR.carvalho, r()); x.fillStyle = t; x.fillRect(a - 0.65 + k * 0.27, b - 1.1, 0.24, 2.2); x.fillStyle = alfa(tons(t).luz, 0.5); x.fillRect(a - 0.65 + k * 0.27, b - 1.1, 0.07, 2.2) }
  }
  for (const d of [0, 0.3, 0.6]) { linha(x, [[10.4, 19.4 + d], [16.6, 19.3 + d]], 'rgba(34,24,30,0.3)', 0.24, 'butt'); linha(x, [[10.4, 19.32 + d], [16.6, 19.22 + d]], '#6a6562', 0.17, 'butt'); linha(x, [[10.4, 19.29 + d], [16.6, 19.19 + d]], '#bfc0ba', 0.06, 'butt') }
  for (const [a, b, t] of [[19.2, 19, '#8a5a44'], [19.8, 19.3, COR.madeira], [19.3, 19.7, '#58707a']] as const) { bola(x, a, b, 0.3); pintar(x, res, t, { traco: 0.05, sombra: 0.14 }); bola(x, a, b, 0.2); x.strokeStyle = alfa(tons(t).traco, 0.5); x.lineWidth = 0.035; x.stroke() }
  telhado(x, res, 24.4, 18.4, 3.6, 2.6, COR.telhaMadeira, 531)
  luzes.push({ x: 26.2, y: 21.2, r: 1.6, cor: LUZ_QUENTE })
  // Sinais e postes com os fios.
  for (const b of [12.2, 27.6]) for (const d of [-0.3, 0, 0.3]) linha(x, [[0, b + d], [LARGURA, b + d]], 'rgba(52,44,42,0.42)', 0.03, 'butt')
  for (const b of [12.2, 27.6]) for (let a = 4; a < LARGURA; a += 8) {
    x.fillStyle = 'rgba(30,30,34,0.26)'
    poligono(x, [[a - 0.07, b], [a + 0.55, b + 1.1], [a + 0.72, b + 1.02], [a + 0.1, b - 0.06]])
    x.fill()
    x.fillStyle = tons(COR.nogueira).traco
    x.fillRect(a - 0.09, b - 0.52, 0.18, 1.04)
    x.fillStyle = COR.nogueira
    x.fillRect(a - 0.06, b - 0.49, 0.12, 0.98)
    bola(x, a, b, 0.15)
    pintar(x, res, COR.madeira, { traco: 0.04 })
  }
  for (const [a, b, t] of [[17.6, 12.3, '#c9553f'], [30.6, 17.6, '#5fa066']] as const) {
    lampiao(x, res, a, b)
    bola(x, a, b, 0.13)
    x.fillStyle = t
    x.fill()
    luzes.push({ x: a, y: b, r: 1.7, cor: t === '#c9553f' ? '#ff7a5c' : '#8af0a0' })
  }
  for (const [i, [a, b]] of ([[2.2, 20.6], [12.8, 26.6], [22, 26.4], [37.6, 20], [38.4, 28.4], [9, 0.9], [27.4, 1.2]] as const).entries()) carimbar(f, a, b, 1.5, 1.2, (c) => moita(c, a, b, 0.46, 540 + i, '#7f9358', '#9fb06d'))
  passarGrao(f, 'fino', 0.22)
}

/* ------------------------------------------------------------ os dois túneis */

/** Meia largura do vão do túnel: a parede fica logo depois. */
const VAO = 5.2
const PAREDE = 1.5

/** A rocha maciça em volta do túnel: facetas de pedra com veios. */
async function rochaMacica(f: Folha, cor: string, semente: number, facetas: number): Promise<void> {
  const { x } = f
  const nx = ruidoTorcido(semente, 7, 5, 0.8)
  const escuro = rgb(noTom(cor, -0.24, -0.02))
  const meio = rgb(noTom(cor, -0.15, -0.02))
  await porPonto(f, 12, (u, v, sai) => {
    const a = nx(u, v, 5)
    const b = nx((u + 0.008) % 1, (v + 0.011) % 1, 5)
    const k = suave(0.25, 0.75, a) * 0.6 + (a - b) * 7
    for (let i = 0; i < 3; i += 1) sai[i] = (escuro[i] ?? 0) + ((meio[i] ?? 0) - (escuro[i] ?? 0)) * k
  })
  await respiro()
  const r = sorteio(semente + 1)
  for (let i = 0; i < facetas; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    const q = 0.5 + r() * 1.3
    const n = 5 + floor(r() * 3)
    const vira = r() * VOLTA
    const pts = Array.from({ length: n }, (_, k): Ponto => { const g = vira + (k / n) * VOLTA; const d = q * (0.7 + r() * 0.5); return [a + cos(g) * d, b + sin(g) * d * 0.78] })
    const claro = r() > 0.5
    carimbar(f, a, b, q * 1.3, q * 1.3, (c) => {
      poligono(c, pts)
      c.fillStyle = alfa(claro ? noTom(cor, -0.08) : noTom(cor, -0.27), 0.34)
      c.fill()
      const [p, s, t] = pts
      if (p !== undefined && s !== undefined && t !== undefined) linha(c, [p, s, t], alfa(noTom(cor, 0.02), 0.28), 0.05)
    })
    if (i % 24 === 0) await respiro()
  }
  x.globalAlpha = 1
}

function chaoDoTunel(f: Folha, cor: string, semente: number, leito: string, frio = false): void {
  const { x } = f
  x.fillStyle = noTom(cor, -0.13)
  x.fillRect(0, MEIO - VAO, LARGURA, VAO * 2)
  brita(x, 0, MEIO - VAO, LARGURA, VAO * 2, 1900, semente, [noTom(cor, -0.2), noTom(cor, -0.06), noTom(cor, -0.12), noTom(cor, 0)])
  for (const s of [-1, 1]) {
    // A passagem de serviço de cada lado, em laje.
    const y = s < 0 ? MEIO - VAO : MEIO + VAO - 1.5
    x.fillStyle = noTom(cor, -0.22)
    x.fillRect(0, y - 0.06, LARGURA, 1.62)
    fiadas(x, y, 2, 0.75, [0.95, 1.5], noTom(cor, -0.02), semente + 3 + s, 0.7)
  }
  trilho(x, MEIO, semente + 7, leito, true, frio ? ['#8794a8', '#a4b2c4', '#c3d0de', '#6f7d92'] : undefined)
}

function paredes(f: Folha, cor: string, semente: number): void {
  const { x } = f
  for (const s of [-1, 1]) {
    const y = s < 0 ? MEIO - VAO - PAREDE : MEIO + VAO
    x.fillStyle = noTom(cor, -0.3)
    x.fillRect(0, y - 0.08, LARGURA, PAREDE + 0.16)
    fiadas(x, y, 3, PAREDE / 3, [0.7, 1.3], noTom(cor, 0.05), semente + s, 1.1)
    // A sombra que a parede joga no chão (em cima) e o fio de luz na quina.
    if (s < 0) for (let k = 0; k < 6; k += 1) { x.fillStyle = 'rgba(24,18,28,0.09)'; x.fillRect(0, MEIO - VAO, LARGURA, 0.2 + k * 0.18) }
    x.fillStyle = alfa('#fff4da', 0.28)
    x.fillRect(0, s < 0 ? MEIO - VAO - 0.07 : MEIO + VAO, LARGURA, 0.07)
  }
}

/** Os lampiões dos dois lados, de 8 em 8 casas, e o claro deles por cima do escuro. */
function acenderOTunel(f: Folha, escuro: string, claro: string, bico: string): void {
  const { x, res } = f
  x.fillStyle = escuro
  x.fillRect(0, 0, LARGURA, ALTURA)
  x.save()
  x.globalCompositeOperation = 'lighter'
  for (let a = 4; a < LARGURA; a += 8) for (const s of [-1, 1]) {
    mancha(x, a, MEIO + s * (VAO - 0.35), 4.3, 3.1, claro, 0.42, 0.28)
    mancha(x, a, MEIO + s * (VAO - 0.1), 1.6, 1.2, claro, 0.4, 0.3)
  }
  x.restore()
  for (let a = 4; a < LARGURA; a += 8) for (const s of [-1, 1]) {
    const b = MEIO + s * (VAO - 0.12)
    caixa(x, a - 0.3, b - 0.13 + s * 0.12, 0.6, 0.26, 0.06)
    pintar(x, res, COR.ferro, { traco: 0.05 })
    bola(x, a, b - s * 0.1, 0.23)
    pintar(x, res, COR.latao, { traco: 0.05 })
    bola(x, a, b - s * 0.1, 0.15)
    x.fillStyle = bico
    x.fill()
  }
}

function canos(x: Folha['x'], cor: string): void {
  for (const s of [-1, 1]) {
    const y = MEIO + s * (VAO - 0.24)
    linha(x, [[0, y + 0.06], [LARGURA, y + 0.06]], 'rgba(24,18,28,0.4)', 0.16, 'butt')
    linha(x, [[0, y], [LARGURA, y]], tons(cor).som, 0.13, 'butt')
    linha(x, [[0, y - 0.03], [LARGURA, y - 0.03]], tons(cor).luz, 0.045, 'butt')
    for (let a = 1; a < LARGURA; a += 2) { x.fillStyle = tons(cor).traco; x.fillRect(a, y - 0.12, 0.13, 0.27) }
  }
}

export async function tunel(f: Folha, cor: string): Promise<void> {
  await rochaMacica(f, cor, 601, 210)
  passarGrao(f, 'grosso', 0.4, 2)
  await respiro()
  chaoDoTunel(f, cor, 611, mistura('#7d766d', cor, 0.3))
  await respiro()
  paredes(f, cor, 621)
  canos(f.x, '#7a756e')
  await respiro()
  const r = sorteio(631)
  for (let i = 0; i < 26; i += 1) {
    const a = r() * LARGURA
    const s = r() > 0.5 ? 1 : -1
    const b = MEIO + s * (3.4 + r() * 1.1)
    const q = 0.1 + r() * 0.16
    carimbar(f, a, b, 0.5, 0.5, (c) => pedra(c, f.res, a, b, q, noTom(cor, -0.02), 640 + i))
  }
  // Poças rasas entre a linha e a passagem.
  for (const [a, s, w] of [[9.4, 1, 1.1], [22.6, -1, 1.4], [35, 1, 0.9]] as const) {
    f.x.beginPath()
    f.x.ellipse(a, MEIO + s * 2.95, w, 0.34, 0, 0, VOLTA)
    f.x.fillStyle = '#39505a'
    f.x.fill()
    mancha(f.x, a - w * 0.3, MEIO + s * 2.95 - 0.08, w * 0.5, 0.14, '#b9d4d8', 0.5)
  }
  await respiro()
  acenderOTunel(f, 'rgba(18,17,28,0.52)', '#c98a4a', '#ffe9b0')
  passarGrao(f, 'fino', 0.26)
}

/** Um cristal de gelo que sai da parede: uma lasca em facetas, clara do lado da luz. */
function cristal(x: Folha['x'], a: number, b: number, comp: number, larg: number, vira: number, cor: string): void {
  const p = (d: number, l: number): Ponto => [a + cos(vira) * d - sin(vira) * l, b + sin(vira) * d + cos(vira) * l]
  poligono(x, [p(0.12, -larg * 0.9), p(comp + 0.1, 0.12), p(0.12, larg * 1.2)])
  x.fillStyle = 'rgba(22,36,62,0.28)'
  x.fill()
  const quina = [p(0, -larg), p(comp * 0.62, -larg * 0.72), p(comp, 0), p(comp * 0.6, larg * 0.75), p(0, larg)]
  poligono(x, quina)
  x.fillStyle = noTom(cor, 0.02)
  x.fill()
  poligono(x, [p(0, -larg), p(comp * 0.62, -larg * 0.72), p(comp, 0), p(0, -larg * 0.08)])
  x.fillStyle = mistura(noTom(cor, 0.14), '#ffffff', 0.35)
  x.fill()
  poligono(x, [p(0, larg * 0.35), p(comp, 0), p(comp * 0.6, larg * 0.75), p(0, larg)])
  x.fillStyle = noTom(cor, -0.14, 0.04)
  x.fill()
  poligono(x, quina)
  x.strokeStyle = alfa(noTom(cor, -0.28, 0.06), 0.75)
  x.lineWidth = 0.04
  x.lineJoin = 'round'
  x.stroke()
  linha(x, [p(0.05, -larg * 0.5), p(comp * 0.6, -larg * 0.4)], 'rgba(255,255,255,0.85)', 0.045)
}

export async function tunelCongelado(f: Folha, cor: string): Promise<void> {
  const { x } = f
  const pedraFria = mistura('#8d97a8', cor, 0.3)
  await rochaMacica(f, mistura(pedraFria, noTom(cor, -0.12), 0.45), 701, 170)
  await respiro()
  const r = sorteio(702)
  // Veios de gelo na rocha: largos, tortos, com o miolo claro.
  for (let i = 0; i < 15; i += 1) {
    let a = r() * LARGURA
    let b = (MEIO + VAO + PAREDE + 0.8 + r() * (ALTURA - 2 * (VAO + PAREDE) - 1.6)) % ALTURA
    let vira = (r() - 0.5) * 1.4
    const pts: Ponto[] = [[a, b]]
    for (let k = 0; k < 7; k += 1) { vira += (r() - 0.5) * 0.9; a += cos(vira) * 0.9; b += sin(vira) * 0.55; pts.push([a, b]) }
    const larg = 0.18 + r() * 0.34
    carimbar(f, a, b, 8, 5, (c) => {
      // Afina para a ponta: o começo grosso, o resto cada vez mais fino, e um galho que se abre.
      for (const [ate, k] of [[8, 0.3], [6, 0.6], [4, 1]] as const) fio(c, pts.slice(0, ate), alfa(noTom(cor, -0.14, 0.05), 0.55), larg * k)
      for (const [ate, k] of [[8, 0.14], [5, 0.34], [3, 0.5]] as const) fio(c, pts.slice(0, ate), alfa(mistura(cor, '#ffffff', 0.35), 0.7), larg * k)
      const [, , p, q] = pts
      if (p !== undefined && q !== undefined) for (const s of [-1, 1]) fio(c, [p, [p[0] + (q[0] - p[0]) * 0.7, p[1] + s * 0.5], [p[0] + (q[0] - p[0]) * 1.6, p[1] + s * (0.8 + larg)]], alfa(mistura(cor, '#ffffff', 0.2), 0.5), larg * 0.22)
    })
  }
  passarGrao(f, 'grosso', 0.32, 2)
  await respiro()
  chaoDoTunel(f, pedraFria, 711, '#a3b1c4', true)
  await respiro()
  // Neve soprada no chão e entre os dormentes, e placas de gelo lisas.
  for (let i = 0; i < 46; i += 1) {
    const a = r() * LARGURA
    const s = r() > 0.5 ? 1 : -1
    const b = MEIO + s * (0.3 + r() * 3.2)
    const w = 0.7 + r() * 1.9
    const forca = 0.4 + r() * 0.4
    carimbar(f, a, b, w, 0.7, (c) => mancha(c, a, b, w, 0.16 + (w / 2.6) * 0.42, '#f1f8fd', forca, 0.55))
  }
  for (const [a, s, w] of [[7, 1, 2.1], [15.8, -1, 1.7], [24.6, 1, 2.4], [35, -1, 2]] as const) {
    const b = MEIO + s * 2.75
    forma(x, torta(a, b, w, 0.5, r, 0.42, 13))
    x.fillStyle = alfa(noTom(cor, -0.04), 0.94)
    x.fill()
    x.strokeStyle = 'rgba(248,253,255,0.85)'
    x.lineWidth = 0.06
    x.stroke()
    mancha(x, a - w * 0.25, b - 0.12, w * 0.5, 0.17, '#ffffff', 0.7)
    for (let k = 0; k < 3; k += 1) {
      const p = a + (r() - 0.5) * w
      const q = b + (r() - 0.5) * 0.35
      linha(x, [[p, q], [p + 0.2 + r() * 0.4, q + (r() - 0.5) * 0.4], [p + 0.6 + r() * 0.5, q + (r() - 0.5) * 0.4]], 'rgba(255,255,255,0.7)', 0.035)
    }
  }
  await respiro()
  paredes(f, pedraFria, 721)
  // O gelo que cobre a parede: uma capa ondulada que escorre para dentro do túnel, com a crista clara.
  for (const s of [-1, 1]) {
    const raiz = MEIO + s * (VAO + 0.75)
    const borda = (a: number) => MEIO + s * (VAO - 0.24 - 0.36 * abs(sin((a / LARGURA) * PI * 13 + s)) - 0.24 * abs(sin((a / LARGURA) * PI * 31 + 2 * s)))
    const topo = (a: number) => raiz + s * 0.36 * sin((a / LARGURA) * VOLTA * 6 + s)
    const capa = [...vaiEVolta(borda, 320), ...vaiEVolta(topo, 96).reverse()]
    for (const [puxa, tinta] of [[0.14, 'rgba(24,38,64,0.3)'], [0, alfa(noTom(cor, -0.02), 0.94)]] as const) {
      poligono(x, capa.map(([a, b]): Ponto => [a + puxa * 0.5, b + (s < 0 ? puxa : -puxa * 0.2)]))
      x.fillStyle = tinta
      x.fill()
    }
    x.save()
    poligono(x, capa)
    x.clip()
    manchas(f, 730 + s, 90, [0.4, 1.5], 0.5, ['#ffffff', noTom(cor, -0.14, 0.05), mistura(cor, '#ffffff', 0.55)], [0.25, 0.6])
    for (let i = 0; i < 110; i += 1) {
      const a = r() * LARGURA
      const de = topo(a)
      const ate = borda(a)
      linha(x, [[a, de], [a + (r() - 0.5) * 0.2, de + (ate - de) * (0.45 + r() * 0.55)]], r() > 0.45 ? 'rgba(255,255,255,0.5)' : alfa(noTom(cor, -0.22, 0.05), 0.35), 0.035 + r() * 0.05)
    }
    x.restore()
    linha(x, vaiEVolta(borda, 320), alfa(noTom(cor, -0.24, 0.06), 0.6), 0.06, 'butt')
    linha(x, vaiEVolta((a) => borda(a) + s * 0.07, 320), 'rgba(255,255,255,0.85)', 0.06, 'butt')
  }
  await respiro()
  // Lascas de cristal em cachos, que brotam das paredes.
  for (let i = 0; i < 17; i += 1) {
    const a = (i / 17) * LARGURA + (r() - 0.5) * 1.4
    const s = i % 2 === 0 ? 1 : -1
    const b = MEIO + s * (VAO + 0.35)
    const n = 3 + floor(r() * 3)
    const lascas = Array.from({ length: n }, (_, k) => ({ d: (k - (n - 1) / 2) * 0.42, comp: 0.8 + r() * 1.25 - abs(k - (n - 1) / 2) * 0.22, larg: 0.16 + r() * 0.13, gira: (k - (n - 1) / 2) * 0.32 + (r() - 0.5) * 0.24 }))
    if (abs(((a % 8) + 8) % 8 - 4) < 1.7) continue
    carimbar(f, a, b, 2.4, 2.4, (c) => {
      for (const l of [...lascas].sort((p, q) => q.comp - p.comp)) cristal(c, a + l.d, b, max(0.6, l.comp), l.larg, (s < 0 ? PI / 2 : -PI / 2) + l.gira * (s < 0 ? -1 : 1), cor)
    })
  }
  await respiro()
  acenderOTunel(f, 'rgba(18,24,50,0.34)', '#4f8fb8', '#f0fcff')
  for (let i = 0; i < 260; i += 1) {
    x.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`
    bola(x, r() * LARGURA, MEIO + (r() - 0.5) * 2 * VAO, 0.015 + r() * 0.028)
    x.fill()
  }
  passarGrao(f, 'fino', 0.16)
}

/* ------------------------------------------------------------ ponte sobre o abismo */

export async function ponte(f: Folha, cor: string, luzes: LuzDoFundo[]): Promise<void> {
  const { x, res } = f
  const nevoa = ruidoTorcido(801, 4, 3, 0.8)
  const abaixo = ruidoTorcido(802, 6, 5, 0.8)
  const fundo = rgb(noTom(cor, -0.25))
  const pe = rgb(noTom(cor, -0.13))
  // O fundo do abismo: quase escuro, com o relevo mal se vendo.
  await porPonto(f, 10, (u, v, sai) => {
    const k = suave(0.3, 0.75, abaixo(u, v, 5))
    for (let i = 0; i < 3; i += 1) sai[i] = (fundo[i] ?? 0) + ((pe[i] ?? 0) - (fundo[i] ?? 0)) * k
  })
  await respiro()
  // As agulhas de pedra que sobem do fundo, em relevo: quanto mais alto, mais claro e nítido; o pé some no escuro.
  const r0 = sorteio(803)
  const agulhas: { a: number; b: number; q: number; topo: number }[] = []
  for (let i = 0; i < 160 && agulhas.length < 24; i += 1) {
    const q = 2 + r0() * 2.6
    const a = r0() * LARGURA
    const b = r0() * ALTURA
    const topo = 0.4 + r0() * 0.6
    if (abs(b - MEIO) < 3 + q * 0.5) continue
    const perto = agulhas.some((o) => Math.hypot(min(abs(o.a - a), LARGURA - abs(o.a - a)), min(abs(o.b - b), ALTURA - abs(o.b - b))) < (o.q + q) * 0.6)
    if (!perto) agulhas.push({ a, b, q, topo })
  }
  const GRADE = 14
  const gw = LARGURA * GRADE
  const gh = ALTURA * GRADE
  const relevo = new Float32Array(gw * gh)
  const rasga = ruidoTorcido(804, 16, 12, 1)
  const fenda = ruidoTorcido(805, 34, 26, 1)
  for (let y = 0; y < gh; y += 1) {
    for (let p = 0; p < gw; p += 1) {
      const a = p / GRADE
      const b = y / GRADE
      const torto = 0.62 + 0.76 * rasga(p / gw, y / gh, 3)
      let h = 0
      for (const o of agulhas) {
        const dx = abs(o.a - a)
        const dy = abs(o.b - b)
        const longe = Math.hypot(min(dx, LARGURA - dx), min(dy, ALTURA - dy)) / o.q
        if (longe > 1.7) continue
        h = max(h, o.topo * (1 - suave(0.2, 1, longe * torto)))
      }
      relevo[y * gw + p] = h * (0.86 + 0.28 * fenda(p / gw, y / gh, 3))
    }
    if (y % 6 === 0) await respiro()
  }
  const em = (p: number, y: number) => relevo[(((y % gh) + gh) % gh) * gw + (((p % gw) + gw) % gw)] ?? 0
  const tom = [noTom(cor, -0.2), noTom(cor, -0.07, -0.08), mistura(noTom(cor, 0.06, -0.2), '#a3978a', 0.55), mistura(noTom(cor, 0.16, -0.24), '#c2b49f', 0.65)].map(rgb)
  const nesga = tela(gw, gh)
  if (nesga !== null) {
    nesga.x.scale(GRADE, GRADE)
    await porPonto({ ...nesga, res: GRADE }, GRADE, (u, v, sai) => {
      const p = floor(u * gw + 0.5)
      const y = floor(v * gh + 0.5)
      const h = em(p, y)
      // A luz vem de cima e da esquerda; a sombra de uma agulha cai na vizinha mais baixa.
      const face = (em(p + 2, y + 2) - em(p - 2, y - 2)) * 3.4
      let sombra = 0
      for (let s = 3; s <= 27; s += 4) sombra = max(sombra, em(p - s, y - s) - h - s * 0.012)
      const nivel = max(0, min(2.999, h * 3.1))
      const n = floor(nivel)
      const de = tom[n] ?? tom[0]
      const ate = tom[n + 1] ?? de
      const claro = 1 + max(-0.62, min(0.55, face)) * (0.35 + h * 0.65) - min(0.5, sombra * 2.2)
      for (let i = 0; i < 3; i += 1) sai[i] = min(255, ((de?.[i] ?? 0) + ((ate?.[i] ?? 0) - (de?.[i] ?? 0)) * (nivel - n)) * claro)
      sai[3] = 255 * suave(0.02, 0.2, h)
    })
    x.drawImage(nesga.c, 0, 0, LARGURA, ALTURA)
  }
  await respiro()
  for (const [i, { a, b, q, topo }] of agulhas.entries()) {
    if (topo < 0.72) continue
    const s = sorteio(8300 + i)
    for (let j = 0; j < 5; j += 1) {
      const p = a + (s() - 0.5) * q * 0.5
      const y = b + (s() - 0.5) * q * 0.42
      const raio = 0.16 + s() * 0.14
      carimbar(f, p, y, 1, 1, (c) => arvore(c, p, y, raio, 8400 + i * 7 + j, { cor: '#567a5a', claro: '#7c9c70' }))
    }
  }
  const bruma = mistura(noTom(cor, 0.2, -0.1), '#dfe6f2', 0.45)
  const [br, bg, bb] = rgb(bruma)
  const veu = tela(f.c.width, f.c.height)
  if (veu !== null) {
    veu.x.scale(res, res)
    await porPonto({ ...veu, res }, 9, (u, v, sai) => {
      sai[0] = br
      sai[1] = bg
      sai[2] = bb
      sai[3] = 190 * suave(0.5, 0.86, nevoa(u, v, 5))
    })
    x.drawImage(veu.c, 0, 0, LARGURA, ALTURA)
  }
  await respiro()
  passarGrao(f, 'fino', 0.24)
  // A sombra da ponte, solta lá embaixo.
  for (let k = 0; k < 7; k += 1) { x.fillStyle = 'rgba(8,10,22,0.07)'; x.fillRect(0, MEIO + 1 + k * 0.22, LARGURA, 5.4 - k * 0.44) }
  // Os pilares de pedra que seguram a ponte, um pouco mais largos do que ela.
  for (const a of [10, 30]) {
    caixa(x, a - 1.7, MEIO - 3.7, 3.4, 7.4, 0.3)
    pintar(x, res, '#8f8a80', { traco: 0.09, sombra: 0.5 })
    x.save()
    caixa(x, a - 1.7, MEIO - 3.7, 3.4, 7.4, 0.3)
    x.clip()
    const r = sorteio(810 + a)
    for (let j = 0; j < 12; j += 1) for (let i = 0; i < 5; i += 1) { const k = r(); x.fillStyle = mistura('#a7a296', k > 0.5 ? '#c4bfb0' : '#7d786e', abs(k - 0.5) * 1.5); x.beginPath(); x.roundRect(a - 1.95 + i * 0.8 + (j % 2) * 0.4, MEIO - 3.66 + j * 0.62, 0.74, 0.56, 0.08); x.fill() }
    x.restore()
  }
  await respiro()
  // O tabuleiro: viga, tábuas atravessadas, guarda-corpo dos dois lados e as cordas.
  const meia = 2.7
  x.save()
  x.shadowColor = 'rgba(8,8,18,0.6)'
  x.shadowBlur = 0.9 * res
  x.shadowOffsetY = 0.5 * res
  x.fillStyle = tons(COR.madeiraEscura).som
  x.fillRect(-2, MEIO - meia - 0.14, LARGURA + 4, meia * 2 + 0.28)
  x.restore()
  const rt = sorteio(821)
  const passo = 0.4
  for (let i = 0; i < LARGURA / passo; i += 1) {
    const k = rt()
    const t = mistura(COR.madeira, k > 0.5 ? COR.madeiraClara : COR.madeiraEscura, abs(k - 0.5) * 1.1)
    const a = i * passo
    const sobra = (rt() - 0.5) * 0.12
    x.fillStyle = t
    x.fillRect(a + 0.02, MEIO - meia + sobra, passo - 0.045, meia * 2 - 0.05)
    x.fillStyle = alfa(tons(t).luz, 0.45)
    x.fillRect(a + 0.02, MEIO - meia + sobra, 0.06, meia * 2 - 0.05)
    x.fillStyle = alfa(tons(t).traco, 0.4)
    for (let q = 0; q < 2; q += 1) x.fillRect(a + 0.1 + rt() * 0.18, MEIO - meia + rt() * 4, 0.022, 0.5 + rt() * 0.9)
    for (const b of [-meia + 0.32, meia - 0.36]) x.fillRect(a + passo / 2 - 0.03, MEIO + b, 0.05, 0.05)
  }
  await respiro()
  for (const s of [-1, 1]) {
    const y = MEIO + s * (meia - 0.02)
    linha(x, [[-1, y + 0.09], [LARGURA + 1, y + 0.09]], 'rgba(30,20,24,0.4)', 0.3, 'butt')
    linha(x, [[-1, y], [LARGURA + 1, y]], tons(COR.madeiraEscura).traco, 0.3, 'butt')
    linha(x, [[-1, y - 0.02], [LARGURA + 1, y - 0.02]], COR.madeiraEscura, 0.22, 'butt')
    linha(x, [[-1, y - 0.07], [LARGURA + 1, y - 0.07]], alfa(tons(COR.madeira).luz, 0.7), 0.06, 'butt')
    for (let a = 1; a < LARGURA; a += 2) {
      caixa(x, a - 0.19, y - 0.19, 0.38, 0.38, 0.06)
      pintar(x, res, COR.madeira, { traco: 0.05, sombra: 0.12 })
      caixa(x, a - 0.1, y - 0.12, 0.17, 0.17, 0.03)
      x.fillStyle = alfa(tons(COR.madeira).luz, 0.8)
      x.fill()
    }
  }
  for (const [a, s] of [[5, -1], [15, 1], [25, -1], [35, 1]] as const) {
    lampiao(x, res, a, MEIO + s * (meia - 0.02))
    luzes.push({ x: a, y: MEIO + s * (meia - 0.3), r: 3, cor: LUZ_QUENTE })
  }
}
