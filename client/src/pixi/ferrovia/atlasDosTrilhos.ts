/**
 * AS PINTURAS DOS TRILHOS (28/12/2026): feitas por código uma vez, no traço Meio-Termo, vistas de cima e sem contorno preto. Uma folha
 * com as peças soltas (dormentes, aço, pedra, portais) e dois ladrilhos do leito (brita e laje de concreto), de 8 casas cada, que o
 * desenho cola no MUNDO: o leito não se repete ao longo da linha. A luz vem do noroeste e já está nas peças. Todos os desenhos da página
 * dividem as mesmas pinturas; sem ninguém usando, elas saem da memória.
 */
import { CanvasSource, Texture } from 'pixi.js'
import { noOcioso } from '../../lib/noOcioso'
import type { TipoDoTrilho } from '../../types/mapa/ferrovia'

const LADO = 1024
/** O ladrilho do leito, em casas: o tamanho do bloco. */
export const CASAS_DO_LADRILHO = 8
const CASA = LADO / CASAS_DO_LADRILHO

export const DORMENTES_DE_MADEIRA = 16
export const DORMENTES_DE_CONCRETO = 4
export const PEDRAS_SOLTAS = 8
export const TUFOS = 4

export interface Celula {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

const DORMENTE = { w: 320, h: 40 } as const
const doDormente = (i: number): Celula => ({ x: 8 + (i % 3) * 336, y: 8 + Math.floor(i / 3) * 48, ...DORMENTE })
/** Cor cheia: a malha lê só o meio da célula. */
const cheia = (i: number): Celula => ({ x: 20 + i * 48, y: 372, w: 8, h: 8 })

export const CELULAS = {
  madeira: (i: number): Celula => doDormente(i),
  concreto: (i: number): Celula => doDormente(DORMENTES_DE_MADEIRA + i),
  sombraDoAco: cheia(0),
  base: cheia(1),
  corpo: cheia(2),
  brilho: cheia(3),
  chapa: cheia(4),
  contratrilho: cheia(5),
  beiraDaLaje: cheia(6),
  sombraDaPonte: cheia(7),
  fundoDaPonte: cheia(8),
  tracejado: cheia(9),
  pedra: (i: number): Celula => ({ x: 8 + i * 56, y: 408, w: 48, h: 48 }),
  tufo: (i: number): Celula => ({ x: 8 + i * 104, y: 472, w: 96, h: 96 }),
  /** De uma beira à outra da viga, na altura da célula. */
  viga: { x: 440, y: 476, w: 64, h: 40 },
  sombraDaBoca: { x: 520, y: 476, w: 64, h: 80 },
  cabeceira: { x: 8, y: 584, w: 480, h: 88 },
  boca: { x: 8, y: 688, w: 480, h: 192 },
} as const

export const LADO_DA_FOLHA = LADO

type Pincel = CanvasRenderingContext2D

function sorteio(semente: number): () => number {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const escolher = <T>(lista: readonly T[], r: () => number): T => lista[Math.floor(r() * lista.length)]

/** Retângulo de beira gasta: cada lado treme um pouco, como madeira e pedra de verdade. */
function pecaGasta(g: Pincel, { x, y, w, h }: Celula, gasto: number, r: () => number): void {
  const passos = Math.max(4, Math.round(w / 18))
  g.beginPath()
  for (let i = 0; i <= passos; i += 1) g.lineTo(x + (w * i) / passos, y + r() * gasto)
  for (let i = passos; i >= 0; i -= 1) g.lineTo(x + (w * i) / passos, y + h - r() * gasto)
  g.closePath()
}

const MADEIRAS = ['#5f4a3b', '#6a5240', '#574437', '#735b45', '#665043', '#7a644e', '#5d4c42', '#6e5a4b'] as const
const CONCRETOS = ['#a39d92', '#aba598', '#9b958b', '#b0aa9e'] as const

function pintarMadeira(g: Pincel, c: Celula, i: number): void {
  const r = sorteio(9100 + i * 37)
  const dentro = { x: c.x + 3, y: c.y + 4, w: c.w - 6, h: c.h - 8 }
  g.save()
  pecaGasta(g, dentro, 2.5, r)
  g.fillStyle = MADEIRAS[i % MADEIRAS.length]
  g.fill()
  g.clip()
  // Os veios, compridos e quase retos.
  for (let k = 0; k < 9; k += 1) {
    const y = dentro.y + r() * dentro.h
    g.strokeStyle = r() < 0.55 ? 'rgba(45,32,24,.28)' : 'rgba(196,168,132,.2)'
    g.lineWidth = 0.8 + r() * 1.6
    g.beginPath()
    const x = dentro.x + r() * dentro.w * 0.6
    g.moveTo(x, y)
    g.quadraticCurveTo(x + 60, y + (r() - 0.5) * 5, x + 60 + r() * 160, y + (r() - 0.5) * 4)
    g.stroke()
  }
  // A luz do noroeste no lado de cima e a sombra no de baixo.
  g.fillStyle = 'rgba(236,211,172,.3)'
  g.fillRect(dentro.x, dentro.y, dentro.w, dentro.h * 0.22)
  g.fillStyle = 'rgba(32,22,16,.24)'
  g.fillRect(dentro.x, dentro.y + dentro.h * 0.78, dentro.w, dentro.h * 0.22)
  // As cabeças serradas, mais claras.
  for (const x of [dentro.x, dentro.x + dentro.w - 7]) {
    g.fillStyle = 'rgba(205,176,138,.24)'
    g.fillRect(x, dentro.y, 7, dentro.h)
  }
  if (i % 3 === 0) {
    g.strokeStyle = 'rgba(30,20,14,.5)'
    g.lineWidth = 2
    g.beginPath()
    const x = dentro.x + dentro.w * (0.15 + r() * 0.6)
    g.moveTo(x, dentro.y + dentro.h * 0.4)
    g.lineTo(x + 24 + r() * 50, dentro.y + dentro.h * (0.35 + r() * 0.3))
    g.stroke()
  }
  if (i % 5 === 2) {
    // Um pouco de musgo na cabeça.
    for (let k = 0; k < 14; k += 1) {
      g.fillStyle = escolher(['rgba(104,120,72,.42)', 'rgba(86,104,62,.4)'], r)
      g.beginPath()
      g.arc(dentro.x + r() * r() * 70, dentro.y + r() * dentro.h, 2 + r() * 4, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.restore()
}

function pintarConcreto(g: Pincel, c: Celula, i: number): void {
  const r = sorteio(9700 + i * 53)
  const dentro = { x: c.x + 3, y: c.y + 4, w: c.w - 6, h: c.h - 8 }
  g.save()
  pecaGasta(g, dentro, 1.2, r)
  g.fillStyle = CONCRETOS[i]
  g.fill()
  g.clip()
  for (let k = 0; k < 60; k += 1) {
    g.fillStyle = r() < 0.5 ? 'rgba(90,84,76,.22)' : 'rgba(226,220,206,.24)'
    g.fillRect(dentro.x + r() * dentro.w, dentro.y + r() * dentro.h, 1 + r() * 3, 1 + r() * 2)
  }
  g.fillStyle = 'rgba(244,238,222,.34)'
  g.fillRect(dentro.x, dentro.y, dentro.w, dentro.h * 0.2)
  g.fillStyle = 'rgba(60,54,48,.26)'
  g.fillRect(dentro.x, dentro.y + dentro.h * 0.8, dentro.w, dentro.h * 0.2)
  g.restore()
}

const BRITAS = ['#8f8a80', '#a8a296', '#bdb6a8', '#787268', '#99917f', '#b3ac9f', '#867f73'] as const

/** Uma pedrinha de lados irregulares: sombra, corpo e a face clara do noroeste. */
function pintarPedra(g: Pincel, x: number, y: number, raio: number, cor: string, r: () => number): void {
  const giro = r() * Math.PI
  const lados = 5 + Math.floor(r() * 3)
  const forma = Array.from({ length: lados }, (_, k) => {
    const a = giro + (k / lados) * Math.PI * 2
    const d = raio * (0.78 + r() * 0.34)
    return [Math.cos(a) * d, Math.sin(a) * d * 0.86] as const
  })
  const tracar = (dx: number, dy: number, k: number): void => {
    g.beginPath()
    for (const [a, b] of forma) g.lineTo(x + dx + a * k, y + dy + b * k)
    g.closePath()
  }
  tracar(raio * 0.24, raio * 0.3, 1)
  g.fillStyle = 'rgba(52,44,38,.34)'
  g.fill()
  tracar(0, 0, 1)
  g.fillStyle = cor
  g.fill()
  tracar(-raio * 0.16, -raio * 0.18, 0.56)
  g.fillStyle = 'rgba(240,234,218,.2)'
  g.fill()
}

function pintarTufo(g: Pincel, c: Celula, i: number): void {
  const r = sorteio(4400 + i * 91)
  const [cx, cy] = [c.x + c.w / 2, c.y + c.h / 2]
  for (let k = 0; k < 26; k += 1) {
    const a = r() * Math.PI * 2
    const comp = c.w * (0.18 + r() * 0.24)
    g.strokeStyle = escolher(['#6f7a45', '#828c52', '#5d6a3b', '#94975f'], r)
    g.lineWidth = 2 + r() * 2
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(cx + (r() - 0.5) * 10, cy + (r() - 0.5) * 10)
    g.quadraticCurveTo(cx + Math.cos(a) * comp * 0.5, cy + Math.sin(a) * comp * 0.5 - 4, cx + Math.cos(a) * comp, cy + Math.sin(a) * comp)
    g.stroke()
  }
}

const PEDRAS_DE_CONSTRUCAO = ['#8d867b', '#9a9287', '#7f786e', '#a69e91', '#877d70'] as const

/** Uma fiada de blocos de pedra, com a luz em cima e a junta escura. */
function pintarFiada(g: Pincel, { x, y, w, h }: Celula, blocos: number, r: () => number): void {
  let onde = x
  for (let k = 0; k < blocos; k += 1) {
    const largura = k === blocos - 1 ? x + w - onde : (w / blocos) * (0.82 + r() * 0.36)
    const bloco = { x: onde + 1.5, y: y + 1.5, w: Math.max(6, largura - 3), h: h - 3 }
    pecaGasta(g, bloco, 2.5, r)
    g.fillStyle = escolher(PEDRAS_DE_CONSTRUCAO, r)
    g.fill()
    g.fillStyle = 'rgba(238,230,212,.26)'
    g.fillRect(bloco.x + 2, bloco.y + 2, bloco.w - 4, bloco.h * 0.2)
    g.fillStyle = 'rgba(42,35,30,.22)'
    g.fillRect(bloco.x + 2, bloco.y + bloco.h * 0.8, bloco.w - 4, bloco.h * 0.16)
    onde += largura
  }
}

function pintarCabeceira(g: Pincel, c: Celula): void {
  const r = sorteio(610)
  g.fillStyle = '#5b544c'
  g.fillRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8)
  pintarFiada(g, { x: c.x + 2, y: c.y + 2, w: c.w - 4, h: c.h / 2 }, 9, r)
  pintarFiada(g, { x: c.x + 2, y: c.y + c.h / 2, w: c.w - 4, h: c.h / 2 - 2 }, 8, r)
}

/** A boca do túnel vista de cima: a fiada da testa e a terra que cobre a linha, sumindo para dentro. */
function pintarBoca(g: Pincel, c: Celula): void {
  const r = sorteio(733)
  const testa = c.h * 0.34
  const terra = g.createLinearGradient(0, c.y + testa * 0.6, 0, c.y + c.h)
  terra.addColorStop(0, 'rgba(96,86,68,1)')
  terra.addColorStop(0.45, 'rgba(104,96,74,.92)')
  terra.addColorStop(1, 'rgba(112,106,80,0)')
  g.fillStyle = terra
  g.fillRect(c.x + 6, c.y + testa * 0.6, c.w - 12, c.h - testa * 0.6)
  for (let k = 0; k < 130; k += 1) {
    const v = r() * r()
    g.fillStyle = escolher(['rgba(122,128,78,.5)', 'rgba(84,76,58,.4)', 'rgba(138,130,100,.4)'], r)
    g.globalAlpha = 1 - v * 0.8
    g.beginPath()
    g.arc(c.x + 14 + r() * (c.w - 28), c.y + testa + v * (c.h - testa - 12), 2 + r() * 6, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
  g.fillStyle = '#544d45'
  g.fillRect(c.x + 4, c.y + 3, c.w - 8, testa - 4)
  pintarFiada(g, { x: c.x + 2, y: c.y + 2, w: c.w - 4, h: testa - 2 }, 11, r)
  // A pedra do meio, maior: diz de que lado a linha entra.
  const chave = { x: c.x + c.w / 2 - 26, y: c.y, w: 52, h: testa + 6 }
  pecaGasta(g, chave, 3, r)
  g.fillStyle = '#b0a798'
  g.fill()
  g.fillStyle = 'rgba(246,238,220,.3)'
  g.fillRect(chave.x + 4, chave.y + 4, chave.w - 8, 10)
}

/** Uma pintura que pode parar no meio: cada `yield` é um lugar em que a página pode respirar (`aquecerPinturas`). */
type PinturaEmFatias = Generator<void, void>

function* pintarFolha(g: Pincel): PinturaEmFatias {
  for (let i = 0; i < DORMENTES_DE_MADEIRA; i += 1) {
    pintarMadeira(g, CELULAS.madeira(i), i)
    yield
  }
  for (let i = 0; i < DORMENTES_DE_CONCRETO; i += 1) pintarConcreto(g, CELULAS.concreto(i), i)
  yield
  const cores: readonly (readonly [Celula, string])[] = [
    [CELULAS.sombraDoAco, 'rgba(34,26,22,.36)'],
    [CELULAS.base, '#5a5452'],
    [CELULAS.corpo, '#a7a8a3'],
    [CELULAS.brilho, '#dcdcd4'],
    [CELULAS.chapa, '#6b5a4d'],
    [CELULAS.contratrilho, '#6d6865'],
    [CELULAS.beiraDaLaje, '#7d776e'],
    [CELULAS.sombraDaPonte, 'rgba(20,24,28,.3)'],
    [CELULAS.fundoDaPonte, 'rgba(30,26,24,.42)'],
    [CELULAS.tracejado, '#efe3c6'],
  ]
  for (const [{ x, y, w, h }, cor] of cores) {
    g.fillStyle = cor
    // Folga em volta: de longe a placa mistura o vizinho.
    g.fillRect(x - 12, y - 12, w + 24, h + 24)
  }
  for (let i = 0; i < PEDRAS_SOLTAS; i += 1) {
    const c = CELULAS.pedra(i)
    pintarPedra(g, c.x + c.w / 2 - 2, c.y + c.h / 2 - 2, c.w * 0.36, BRITAS[i % BRITAS.length], sorteio(300 + i * 17))
  }
  for (let i = 0; i < TUFOS; i += 1) pintarTufo(g, CELULAS.tufo(i), i)
  yield
  const { viga, sombraDaBoca } = CELULAS
  const daViga = g.createLinearGradient(0, viga.y, 0, viga.y + viga.h)
  daViga.addColorStop(0, '#9a8468')
  daViga.addColorStop(0.3, '#7a6550')
  daViga.addColorStop(1, '#4e4034')
  g.fillStyle = daViga
  g.fillRect(viga.x, viga.y, viga.w, viga.h)
  const escuro = g.createLinearGradient(0, sombraDaBoca.y, 0, sombraDaBoca.y + sombraDaBoca.h)
  escuro.addColorStop(0, 'rgba(18,14,12,0)')
  escuro.addColorStop(1, 'rgba(18,14,12,.62)')
  g.fillStyle = escuro
  g.fillRect(sombraDaBoca.x, sombraDaBoca.y, sombraDaBoca.w, sombraDaBoca.h)
  pintarCabeceira(g, CELULAS.cabeceira)
  pintarBoca(g, CELULAS.boca)
}

/** O que passa da beira do ladrilho entra do outro lado: ele emenda nele mesmo. */
function comVolta(x: number, y: number, raio: number, pintar: (x: number, y: number) => void): void {
  for (const dx of x < raio * 2 ? [0, LADO] : x > LADO - raio * 2 ? [0, -LADO] : [0]) {
    for (const dy of y < raio * 2 ? [0, LADO] : y > LADO - raio * 2 ? [0, -LADO] : [0]) pintar(x + dx, y + dy)
  }
}

const PEDRINHAS = 7000
/** Quantas de cada vez: poucos ms. */
const PEDRINHAS_POR_FATIA = 250

function* pintarBrita(g: Pincel): PinturaEmFatias {
  g.fillStyle = '#8b8478'
  g.fillRect(0, 0, LADO, LADO)
  const r = sorteio(2024)
  for (let i = 0; i < PEDRINHAS; i += 1) {
    const [x, y, raio, cor, semente] = [r() * LADO, r() * LADO, CASA * (0.036 + r() * 0.05), escolher(BRITAS, r), Math.floor(r() * 1e6)]
    comVolta(x, y, raio, (a, b) => pintarPedra(g, a, b, raio, cor, sorteio(semente)))
    if (i % PEDRINHAS_POR_FATIA === 0) yield
  }
}

function* pintarLaje(g: Pincel): PinturaEmFatias {
  g.fillStyle = '#a7a196'
  g.fillRect(0, 0, LADO, LADO)
  const r = sorteio(515)
  // Manchas largas primeiro, grão por cima.
  for (let i = 0; i < 90; i += 1) {
    const [x, y, raio] = [r() * LADO, r() * LADO, CASA * (0.3 + r() * 0.7)]
    const cor = r() < 0.5 ? '120,112,100' : '206,200,186'
    comVolta(x, y, raio, (a, b) => {
      const mancha = g.createRadialGradient(a, b, 0, a, b, raio)
      mancha.addColorStop(0, `rgba(${cor},.14)`)
      mancha.addColorStop(1, `rgba(${cor},0)`)
      g.fillStyle = mancha
      g.fillRect(a - raio, b - raio, raio * 2, raio * 2)
    })
  }
  yield
  for (let i = 0; i < 5200; i += 1) {
    g.fillStyle = r() < 0.5 ? 'rgba(92,86,78,.2)' : 'rgba(228,222,208,.22)'
    g.fillRect(r() * LADO, r() * LADO, 1 + r() * 3, 1 + r() * 3)
  }
}

export interface PinturasDosTrilhos {
  readonly pecas: Texture
  brita: () => Texture
  laje: () => Texture
}

interface Pintura {
  /** Pinta até a hora `fim` (`performance.now()`). `true` = pronta. */
  adiantar: (fim: number) => boolean
  /** A textura; se a pintura ainda está no meio, termina agora. */
  textura: () => Texture
  destruir: () => void
}

/** `null` = o navegador não deu a tela de pintar. */
function comecarPintura(pintar: (g: Pincel) => PinturaEmFatias, addressMode: 'repeat' | 'clamp-to-edge'): Pintura | null {
  const tela = document.createElement('canvas')
  tela.width = LADO
  tela.height = LADO
  const g = tela.getContext('2d')
  if (g === null) return null
  const fatias = pintar(g)
  let pronta = false
  let textura: Texture | null = null
  const adiantar = (fim: number): boolean => {
    while (!pronta) {
      pronta = fatias.next().done === true
      if (!pronta && performance.now() >= fim) return false
    }
    return true
  }
  return {
    adiantar,
    textura() {
      adiantar(Infinity)
      return (textura ??= new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear', addressMode }) }))
    },
    destruir: () => textura?.destroy(true),
  }
}

type NomeDaPintura = 'pecas' | 'brita' | 'laje'

interface PinturasAbertas {
  readonly pinturas: PinturasDosTrilhos
  pegar: (nome: NomeDaPintura) => Pintura | null
  destruir: () => void
}

function abrir(): PinturasAbertas | null {
  const pecas = comecarPintura(pintarFolha, 'clamp-to-edge')
  if (pecas === null) return null
  // Os ladrilhos só nascem quando a cena tem uma linha que os usa: a mina não tem leito.
  let brita: Pintura | null = null
  let laje: Pintura | null = null
  const pegar = (nome: NomeDaPintura): Pintura | null => {
    if (nome === 'pecas') return pecas
    return nome === 'brita' ? (brita ??= comecarPintura(pintarBrita, 'repeat')) : (laje ??= comecarPintura(pintarLaje, 'repeat'))
  }
  return {
    pinturas: {
      get pecas() {
        return pecas.textura()
      },
      brita: () => pegar('brita')?.textura() ?? Texture.WHITE,
      laje: () => pegar('laje')?.textura() ?? Texture.WHITE,
    },
    pegar,
    destruir() {
      for (const pintura of [pecas, brita, laje]) pintura?.destruir()
    },
  }
}

let abertas: PinturasAbertas | null = null
let usos = 0

function usar(): { abertas: PinturasAbertas | null; largar: () => void } {
  abertas ??= abrir()
  usos += 1
  let largou = false
  return {
    abertas,
    largar() {
      if (largou) return
      largou = true
      usos -= 1
      if (usos > 0) return
      abertas?.destruir()
      abertas = null
    },
  }
}

/** `pinturas` nulas: o navegador não deu a tela de pintar, e nada é desenhado. Quem pega chama `largar` uma vez. */
export function pegarPinturas(): { pinturas: PinturasDosTrilhos | null; largar: () => void } {
  const uso = usar()
  return { pinturas: uso.abertas?.pinturas ?? null, largar: uso.largar }
}

const FATIA_MS = 8
const FATIA_MINIMA_MS = 3
/** Uma página que não folga ainda pinta um pouco a cada tanto. */
const PRAZO_DA_FATIA_MS = 250
const LEITO_DO_TIPO: Readonly<Record<TipoDoTrilho, NomeDaPintura | null>> = { carga: 'brita', metro: 'laje', mina: null }

/**
 * Pinta o que uma linha deste tipo usa enquanto a página folga, antes de haver linha nenhuma. Se a linha nascer no meio, o que falta é
 * pintado na hora. Quem chama larga ao guardar a ferramenta, e sem linha na cena as pinturas saem da memória.
 */
export function aquecerPinturas(tipo: TipoDoTrilho): () => void {
  const { abertas: minhas, largar } = usar()
  const leito = LEITO_DO_TIPO[tipo]
  const nomes: readonly NomeDaPintura[] = leito === null ? ['pecas'] : ['pecas', leito]
  const fila = nomes.flatMap((nome) => minhas?.pegar(nome) ?? [])
  let desistir: (() => void) | null = null
  const pintar = (sobra: number): void => {
    desistir = null
    const fim = performance.now() + Math.min(FATIA_MS, Math.max(FATIA_MINIMA_MS, sobra))
    while (fila.length > 0 && fila[0].adiantar(fim)) fila.shift()
    if (fila.length > 0) desistir = noOcioso(pintar, PRAZO_DA_FATIA_MS)
  }
  if (fila.length > 0) desistir = noOcioso(pintar, PRAZO_DA_FATIA_MS)
  return () => {
    desistir?.()
    largar()
  }
}
