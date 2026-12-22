/**
 * A COPA DE ENCANTO (não é carimbo): a árvore de flor vista do alto, em cachos soltos nas pontas de galhos finos, com um
 * vão de uma a duas casas no meio. O encanto vem de uma coisa só: a camada de baixo de cada cacho tem a cor OPOSTA à de
 * cima (vinho sob o rosa, roxo sob o ciano) e aparece do lado da sombra. Sem brilho nem luz própria.
 *
 * De baixo para cima: a sombra macia do vão, as pétalas no chão, os cachos de baixo, a galhada, os cachos do meio e os
 * de cima. Os galhos são os da copa aberta (`_copasAbertasGalhos.ts`); os gomos da bola, os da redonda.
 */
import type { Rgb } from '../../texturas/ruido'
import { elipse, elipseGirada, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { galhada, ramo, texturaDaCasca, trechosDoRamo, type CoresDaCasca, type Ramo } from './_copasAbertasGalhos'
import { gomosDaCopa } from './_copasRedondas'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- a flor e a folha recortada: um raio para cada rumo ----------

/** Um contorno em volta do centro, para raio 1. `corte` corrige a distância onde a beira é íngreme: sem ele a ponta engordava. */
interface Contorno {
  readonly raios: Float64Array
  readonly corte: Float64Array
  /** De 0 (entre duas pontas) a 1 (no eixo de uma). */
  readonly eixo: Float64Array
}

const PASSOS = 120

function contorno(raio: (rumo: number) => number, eixo: (rumo: number) => number): Contorno {
  const raios = Float64Array.from({ length: PASSOS + 1 }, (_, i) => raio((i / PASSOS) * VOLTA))
  const passo = VOLTA / PASSOS
  return {
    raios,
    corte: Float64Array.from({ length: PASSOS + 1 }, (_, i) => {
      const sobe = (raios[(i + 1) % PASSOS] - raios[(i + PASSOS - 1) % PASSOS]) / (2 * passo) / raios[i]
      return 1 / Math.sqrt(1 + sobe * sobe)
    }),
    eixo: Float64Array.from({ length: PASSOS + 1 }, (_, i) => eixo((i / PASSOS) * VOLTA)),
  }
}

/** Quanto falta (radianos) até o meio da ponta mais perto, com `n` pontas em volta. */
const ateAPonta = (rumo: number, n: number): number => Math.abs(((((rumo * n) / VOLTA + 0.5) % 1) + 1) % 1 - 0.5) * (VOLTA / n)

const PETALAS = 5
/** A flor de cerejeira: cinco pétalas redondas, cada uma com um dente na ponta. */
export const FLOR = contorno(
  (rumo) => {
    const a = ateAPonta(rumo, PETALAS)
    const s = 0.56 * Math.sin(a)
    return 0.56 * Math.cos(a) + Math.sqrt(Math.max(0, 0.2 - s * s)) - 0.13 * Math.exp(-((a / 0.13) ** 2))
  },
  (rumo) => 1 - ateAPonta(rumo, PETALAS) / (Math.PI / PETALAS),
)

/**
 * A folha recortada, como a do bordo: sete pontas em bico, a da frente comprida e as de trás quase nada. Com as pontas
 * iguais ela lia como estrela-do-mar.
 */
function folhaDePontas(pontas: number, fundo: number, frente: number): Contorno {
  return contorno(
    (rumo) => {
      const k = ateAPonta(rumo, pontas) / (Math.PI / pontas)
      return (1 - frente + frente * Math.cos(rumo)) * (fundo + (1 - fundo) * Math.pow(1 - k, 1.15))
    },
    (rumo) => 1 - ateAPonta(rumo, pontas) / (Math.PI / pontas),
  )
}
/** A larga, do ciano e do dourado, e a de pontas finas, da copa congelada. */
export const FOLHA_DE_BORDO = folhaDePontas(7, 0.55, 0.3)
export const FOLHA_DE_GELO = folhaDePontas(7, 0.42, 0.26)

/** Uma flor, uma folha ou uma pétala no lugar dela. */
interface Posta {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly rumo: number
}

function lerContorno(tabela: Float64Array, volta: number): number {
  const j = volta * PASSOS
  const i = Math.floor(j)
  return tabela[i] + (tabela[i + 1] - tabela[i]) * (j - i)
}

function voltaDe(p: Posta, dx: number, dy: number): number {
  const a = (Math.atan2(dy, dx) - p.rumo) / VOLTA
  return a - Math.floor(a)
}

function formaDe(p: Posta, c: Contorno): Forma {
  const longe = p.raio * 1.04
  return {
    b: [p.x - longe, p.y - longe, p.x + longe, p.y + longe],
    d(x, y) {
      const dx = x - p.x
      const dy = y - p.y
      const r = Math.sqrt(dx * dx + dy * dy)
      if (r > longe + 3) return r - longe
      const volta = voltaDe(p, dx, dy)
      return (r - p.raio * lerContorno(c.raios, volta)) * lerContorno(c.corte, volta)
    },
  }
}

/** A flor: funda no miolo, com um risco entre as pétalas e, na que olha para cima, um ponto no centro. */
function texturaDaFlor(p: Posta, centro?: Rgb): Textura {
  return (_u, _v, x, y, _p, s) => {
    const dx = x - p.x
    const dy = y - p.y
    const r = Math.sqrt(dx * dx + dy * dy) / p.raio
    s[3] += ((dx * LUZ_X + dy * LUZ_Y) / p.raio) * 0.1 - 0.26 * Math.max(0, 1 - r / 0.62)
    if (r > 0.3) s[3] -= 0.2 * Math.max(0, 1 - lerContorno(FLOR.eixo, voltaDe(p, dx, dy)) / 0.3)
    if (centro !== undefined && r < 0.2) for (let c = 0; c < 3; c += 1) s[c] = centro[c]
  }
}

/** A folha recortada: um veio claro em cada ponta e a metade que olha para a luz mais clara. */
function texturaDaFolha(p: Posta, c: Contorno): Textura {
  return (_u, _v, x, y, peca, s) => {
    const dx = x - p.x
    const dy = y - p.y
    const r = Math.sqrt(dx * dx + dy * dy) / p.raio
    s[3] += ((dx * LUZ_X + dy * LUZ_Y) / p.raio) * 0.14 + 0.12 * passoDoVeio(lerContorno(c.eixo, voltaDe(p, dx, dy))) * Math.min(1, r * 2) + ruido(x * 0.3 + peca.su, y * 0.3) * 0.05
  }
}

/** Do vale entre duas pontas (escuro) ao eixo de uma (claro). */
const passoDoVeio = (k: number): number => (k < 0.72 ? -0.35 * (1 - k / 0.72) : (k - 0.72) / 0.28)

// ---------- as árvores ----------

/** 0 = embaixo dos galhos, 1 = por cima deles, 2 = o mais alto. */
type Andar = 0 | 1 | 2
/** Um cacho: o centro e o raio (frações do raio da copa) e o andar. */
type CachoDoPlano = readonly [x: number, y: number, raio: number, andar: Andar]

interface Arvore {
  readonly tronco: Ponto
  /** Cada galho mestre termina no primeiro cacho dele; os outros saem de uma forquilha. */
  readonly galhos: readonly (readonly CachoDoPlano[])[]
}

/**
 * Oito árvores escritas à mão. Com cachos do mesmo tamanho em volta de um vão no meio, a copa lia como guirlanda: aqui um
 * lado é cheio, o outro é magro, e o vão fica fora do centro.
 */
const ARVORES: readonly Arvore[] = [
  // O vão à direita do meio, com um cacho grande encostado no tronco.
  {
    tronco: [0.16, 0.1],
    galhos: [
      [[-0.64, -0.2, 0.26, 1], [-0.28, -0.42, 0.34, 2]],
      [[0.12, -0.74, 0.19, 1]],
      [[0.5, -0.56, 0.25, 2]],
      [[0.72, 0.08, 0.23, 1], [0.74, -0.2, 0.17, 0]],
      [[0.42, 0.62, 0.26, 2], [0.12, 0.7, 0.18, 0]],
      [[-0.3, 0.56, 0.33, 2], [-0.7, 0.26, 0.2, 1]],
    ],
  },
  // Ferradura, com duas pontas soltas em galho comprido.
  {
    tronco: [0.1, 0.04],
    galhos: [
      [[-0.78, -0.04, 0.18, 1], [-0.46, 0.18, 0.34, 2]],
      [[-0.52, -0.46, 0.26, 1]],
      [[0, -0.54, 0.35, 2], [0.36, -0.7, 0.17, 0]],
      [[0.54, -0.54, 0.21, 1]],
      [[-0.16, 0.66, 0.28, 1]],
      [[0.32, 0.72, 0.17, 1]],
      [[0.78, 0.06, 0.18, 1]],
    ],
  },
  // Trevo: três massas e um cacho avulso.
  {
    tronco: [0, 0.02],
    galhos: [
      [[-0.54, -0.34, 0.33, 2], [-0.2, -0.68, 0.23, 1], [-0.78, 0.02, 0.16, 0]],
      [[0.6, -0.34, 0.3, 2], [0.34, -0.64, 0.19, 0], [0.78, 0.06, 0.17, 1]],
      [[0.14, 0.56, 0.35, 2], [-0.26, 0.72, 0.19, 1], [0.54, 0.5, 0.22, 1]],
      [[-0.6, 0.42, 0.2, 1]],
    ],
  },
  // Comprida.
  {
    tronco: [-0.06, 0.02],
    galhos: [
      [[-0.78, 0.06, 0.18, 1], [-0.48, -0.18, 0.32, 2]],
      [[-0.02, -0.44, 0.25, 1]],
      [[0.4, -0.34, 0.31, 2]],
      [[0.8, 0, 0.16, 1], [0.6, 0.24, 0.24, 1]],
      [[0.14, 0.4, 0.3, 2]],
      [[-0.4, 0.38, 0.24, 1], [-0.64, 0.32, 0.15, 0]],
    ],
  },
  // Dois vãos, com o cacho grande no meio.
  {
    tronco: [-0.22, 0.14],
    galhos: [
      [[0.06, -0.16, 0.32, 2]],
      [[-0.68, -0.34, 0.23, 1], [-0.32, -0.64, 0.26, 2]],
      [[0.2, -0.74, 0.19, 1], [0.58, -0.44, 0.28, 2]],
      [[0.77, 0.02, 0.19, 1], [0.56, 0.42, 0.27, 1]],
      [[0.14, 0.7, 0.26, 2]],
      [[-0.34, 0.66, 0.23, 1], [-0.7, 0.16, 0.25, 2]],
    ],
  },
  // Meia-lua: cheia de um lado, dois cachos magros do outro.
  {
    tronco: [0.24, -0.04],
    galhos: [
      [[-0.4, -0.5, 0.34, 2], [0, -0.74, 0.2, 1]],
      [[-0.76, -0.08, 0.2, 1], [-0.34, 0, 0.28, 1]],
      [[-0.46, 0.46, 0.33, 2], [-0.1, 0.42, 0.18, 0]],
      [[0.08, 0.7, 0.25, 1]],
      [[0.54, 0.54, 0.19, 1]],
      [[0.52, -0.6, 0.18, 1], [0.79, -0.16, 0.16, 1]],
    ],
  },
  // O vão fora do centro.
  {
    tronco: [-0.26, 0.02],
    galhos: [
      [[-0.77, -0.12, 0.19, 2]],
      [[-0.46, -0.58, 0.24, 1]],
      [[0.1, -0.58, 0.35, 2], [0.48, -0.62, 0.18, 0]],
      [[0.72, -0.2, 0.23, 1], [0.4, -0.12, 0.28, 2]],
      [[0.6, 0.34, 0.29, 2], [0.26, 0.64, 0.27, 1]],
      [[-0.22, 0.74, 0.18, 1], [-0.62, 0.44, 0.21, 1]],
    ],
  },
  // Rala: galhos compridos e um lado quase vazio.
  {
    tronco: [0.04, 0],
    galhos: [
      [[-0.77, -0.22, 0.18, 1], [-0.42, -0.34, 0.28, 2]],
      [[-0.04, -0.72, 0.23, 1]],
      [[0.5, -0.44, 0.32, 2]],
      [[0.8, 0.12, 0.15, 1]],
      [[0.2, 0.62, 0.32, 2], [0.5, 0.42, 0.19, 0]],
      [[-0.46, 0.54, 0.27, 1], [-0.77, 0.24, 0.14, 1]],
    ],
  },
]

// ---------- o que muda de uma cor para outra ----------

export interface CoresDeEncanto {
  /** Do fundo entre as flores à flor que pega sol. */
  readonly cima: readonly Rgb[]
  /** A cor oposta, na mesma ordem. */
  readonly baixo: readonly Rgb[]
  /** O ponto no meio da flor. */
  readonly centro: Rgb
  readonly casca: CoresDaCasca
  readonly vao: Rgb
  readonly piso: Rgb
}

export interface CopaDeEncanto {
  /** O raio da copa, em px do motor. */
  readonly raio: number
  readonly cores: CoresDeEncanto
  /** O recorte de cima e o tamanho dele (px): a flor ou a folha de pontas. */
  readonly recorte: Contorno
  readonly tamanho: number
  /** Quantas peças de cima por quadrado do tamanho delas: a folha recortada tapa menos que a flor e precisa de mais. */
  readonly aperto: number
  /** Quantas árvores pular na lista: duas irmãs de cor postas no mesmo giro não saem gêmeas. */
  readonly salto: number
  /** Quantas pétalas no chão. */
  readonly petalas: number
  /** A meia peça, em px do motor: daí para fora nada entra. */
  readonly meia: number
}

interface Cacho {
  readonly numero: number
  readonly x: number
  readonly y: number
  readonly raio: number
  /** O rumo em que ele é mais comprido, e quanto (1 = redondo). */
  readonly eixo: number
  readonly comprido: number
  readonly andar: Andar
  /** Quantos degraus de luz o lugar e o andar dele somam. */
  readonly luz: number
}

// ---------- o cacho ----------

const ANGULO_DE_OURO = 2.39996
/** Os três tons do cacho na escada, e onde a luz passa de um para o outro: em degradê ele virava uma bola. */
const TONS = [1, 2.4, 3.8] as const
const DO_ESCURO = -0.12
const DO_CLARO = 0.4
/** Quanto a camada de baixo escorrega para a sombra e quanto ela passa da beira de cima (frações do raio do cacho). */
const ESCORREGA = 0.13
const SOBRA = 0.92
/** Onde fica a roda de dentro da camada de baixo (fração do raio do cacho). Sem ela o vão entre duas flores mostrava a massa lisa. */
const MIOLO_DE_BAIXO = 0.56
/** Que parte do cacho de baixo dos galhos é da cor oposta, e que parte das flores mostra o ponto do centro (com ele em todas, o cacho virava poá). */
const DA_OPOSTA = 0.7
const COM_CENTRO = 0.6
/** A peça bem dentro de um cacho mais alto não entra. */
const ESCONDIDA = 0.72

/** A beira do cacho não é um círculo: três ondas a entortam. */
function beiraTorta(sorte: (i: number, k: number) => number): (rumo: number) => number {
  const fases = [sorte(1, 1) * VOLTA, sorte(2, 1) * VOLTA, sorte(3, 1) * VOLTA]
  return (rumo) => 1 + 0.1 * Math.sin(2 * rumo + fases[0]) + 0.08 * Math.sin(3 * rumo + fases[1]) + 0.05 * Math.sin(5 * rumo + fases[2])
}

/** O lugar de um ponto dentro do cacho, em raios dele: abaixo de 1, está dentro. */
function dentroDoCacho(k: Cacho, x: number, y: number): number {
  const co = Math.cos(k.eixo)
  const si = Math.sin(k.eixo)
  const dx = x - k.x
  const dy = y - k.y
  return Math.hypot((dx * co + dy * si) / k.comprido, (dy * co - dx * si) * k.comprido) / k.raio
}

/** O ponto a `longe` px do meio, no rumo `a`, num cacho comprido no eixo dele. */
function noCacho(k: Cacho, a: number, longe: number): Ponto {
  const u = Math.cos(a - k.eixo) * longe * k.comprido
  const v = (Math.sin(a - k.eixo) * longe) / k.comprido
  return [k.x + u * Math.cos(k.eixo) - v * Math.sin(k.eixo), k.y + u * Math.sin(k.eixo) + v * Math.cos(k.eixo)]
}

function porCacho(c: ContextoDoCarimbo, cena: Cena, copa: CopaDeEncanto, k: Cacho, porCima: readonly Cacho[]): void {
  const { cores, recorte, tamanho } = copa
  const sorte = sorteioDaPeca(c.semente, 15300 + k.numero * 41)
  const torta = beiraTorta(sorte)
  const cabe = copa.meia - tamanho * 1.2
  const aparece = (x: number, y: number): boolean => Math.abs(x) < cabe && Math.abs(y) < cabe && porCima.every((o) => dentroDoCacho(o, x, y) >= ESCONDIDA)
  // Cada cacho puxa um pouco para o claro ou para o escuro: iguais, eles saíam da mesma lata de tinta.
  const doCacho = k.luz + (sorte(4, 1) - 0.5) * 0.5
  const semente = 40 + k.numero * 120

  // A massa escura fecha os vãos e faz a sombra larga do cacho no que está embaixo.
  cena.partes.push(
    c.peca(elipseGirada(k.x, k.y, k.raio * 0.66 * k.comprido, (k.raio * 0.66) / k.comprido, k.eixo), { classe: 'folha', rgb: cores.baixo[0] }, { bisel: 0, contorno: 0, semente, projeta: k.andar === 0 ? undefined : { dist: 9, forca: 0.36, suave: 6 } }),
  )

  // A camada de baixo, na cor oposta, escorregada para a sombra: uma roda no miolo, que aparece entre as flores, e a da beira.
  const daBeira = Math.round((k.raio / tamanho) * 3)
  const doMiolo = Math.round(daBeira * 0.5)
  for (let i = 0; i < doMiolo + daBeira; i += 1) {
    const noMiolo = i < doMiolo
    const a = ((i + sorte(i, 20) * 0.7) / (noMiolo ? doMiolo : daBeira)) * VOLTA
    const [dx, dy] = noCacho(k, a, k.raio * torta(a) * ((noMiolo ? MIOLO_DE_BAIXO : SOBRA) - 0.22 * sorte(i, 21)))
    const x = dx - LUZ_X * k.raio * ESCORREGA
    const y = dy - LUZ_Y * k.raio * ESCORREGA
    if (!aparece(x, y)) continue
    const folha: Posta = { x, y, raio: Math.max(7.4, tamanho) * (1 + 0.24 * sorte(i, 22)), rumo: a + (sorte(i, 23) - 0.5) * 1.2 }
    const tom = 1.4 + doCacho * 0.6 + 1.1 * (Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y) + (sorte(i, 24) - 0.5) * 0.7
    cena.partes.push(c.peca(formaDe(folha, FOLHA_DE_BORDO), { classe: 'liso', rgb: tomDaEscada(cores.baixo, tom) }, { bisel: 0, contorno: 0.14, semente: semente + i, textura: texturaDaFolha(folha, FOLHA_DE_BORDO) }))
  }

  // A camada de cima, da mais baixa para a mais alta.
  const n = Math.round((copa.aperto * k.raio * k.raio) / (tamanho * tamanho))
  const postas = Array.from({ length: n }, (_, i) => {
    const q = Math.sqrt((i + 0.5) / n)
    const a = i * ANGULO_DE_OURO + sorte(0, 2) * VOLTA + (sorte(i, 3) - 0.5) * 0.6
    const [dx, dy] = noCacho(k, a, k.raio * torta(a) * q * 0.9)
    const paraALuz = (Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y) * q
    const luz = paraALuz + 0.3 * (1 - q) + (sorte(i, 6) - 0.5) * 0.4
    return {
      i,
      a,
      x: dx + LUZ_X * k.raio * 0.05,
      y: dy + LUZ_Y * k.raio * 0.05,
      tom: doCacho + TONS[luz > DO_CLARO ? 2 : luz > DO_ESCURO ? 1 : 0] + (sorte(i, 9) - 0.5) * 0.4,
      alto: 0.5 * (1 - q * q) + 0.45 * paraALuz + 0.5 * sorte(i, 5),
    }
  })
    .filter((f) => aparece(f.x, f.y))
    .sort((p, q) => p.alto - q.alto)
  postas.forEach((f, ordem) => {
    // O cacho de baixo dos galhos é quase todo da cor oposta: só umas poucas peças claras.
    const oposta = k.andar === 0 && sorte(f.i, 10) < DA_OPOSTA
    const doRecorte = oposta ? FOLHA_DE_BORDO : recorte
    const p: Posta = {
      x: f.x,
      y: f.y,
      raio: tamanho * (0.86 + 0.28 * sorte(f.i, 7)) * (oposta && recorte === FLOR ? 1.25 : 1),
      rumo: doRecorte === FLOR ? sorte(f.i, 8) * VOLTA : f.a + (sorte(f.i, 8) - 0.5) * 2.2,
    }
    cena.partes.push(
      c.peca(formaDe(p, doRecorte), { classe: 'liso', rgb: oposta ? tomDaEscada(cores.baixo, f.tom * 0.8 + 0.4) : tomDaEscada(cores.cima, f.tom) }, {
        bisel: 0,
        contorno: 0.13,
        semente: semente + 40 + f.i,
        textura: doRecorte === FLOR ? texturaDaFlor(p, sorte(f.i, 11) < COM_CENTRO ? cores.centro : undefined) : texturaDaFolha(p, doRecorte),
        projeta: ordem % 2 === 0 ? { dist: 2.2, forca: 0.26, suave: 1.6 } : undefined,
      }),
    )
  })
}

// ---------- as pétalas no chão ----------

/** A pétala solta: uma gota de 3 a 4 px. */
function porPetalas(c: ContextoDoCarimbo, cena: Cena, copa: CopaDeEncanto, cachos: readonly Cacho[]): void {
  const sorte = sorteioDaPeca(c.semente, 16100)
  let postas = 0
  for (let i = 0; i < copa.petalas * 5 && postas < copa.petalas; i += 1) {
    const a = sorte(i, 1) * VOLTA
    // O vento leva para o lado da sombra: ali elas passam da copa.
    const vento = 0.5 + 0.5 * (-Math.cos(a) * LUZ_X - Math.sin(a) * LUZ_Y)
    const longe = copa.raio * Math.sqrt(sorte(i, 2)) * (0.98 + 0.08 * vento)
    const x = Math.cos(a) * longe
    const y = Math.sin(a) * longe
    if (Math.max(Math.abs(x), Math.abs(y)) > copa.meia - 4 || cachos.some((k) => dentroDoCacho(k, x, y) < 0.96)) continue
    postas += 1
    const p: Posta = { x, y, raio: 2.5 + 0.9 * sorte(i, 3), rumo: sorte(i, 4) * VOLTA }
    cena.partes.push(c.peca(formaDaPetala(p), { classe: 'liso', rgb: tomDaEscada(copa.cores.cima, 2.6 + 2 * sorte(i, 5)) }, { bisel: 1, contorno: 0.1, semente: 5000 + i }))
  }
}

/** Uma gota: redonda atrás e fina na frente. */
function formaDaPetala(p: Posta): Forma {
  const co = Math.cos(p.rumo)
  const si = Math.sin(p.rumo)
  return {
    b: [p.x - p.raio, p.y - p.raio, p.x + p.raio, p.y + p.raio],
    d(x, y) {
      const u = ((x - p.x) * co + (y - p.y) * si) / p.raio
      const v = ((y - p.y) * co - (x - p.x) * si) / (p.raio * (0.68 - 0.22 * u))
      return (Math.sqrt(u * u + v * v) - 1) * p.raio * 0.7
    },
  }
}

// ---------- a árvore ----------

/** Quanto o andar e o lugar na copa valem em degraus da escada de cores. */
const LUZ_DO_ANDAR = [-0.5, 0, 0.5] as const
const DEGRAUS_DO_LUGAR = 0.8
/** O tronco e os galhos, em px na copa de 4,5 casas: finos, porque a copa de flor é leve. */
const RAIO_DO_TRONCO = 7.6
const PE_DO_GALHO = 3.9
const PE_POR_CACHO = 0.8
const PONTA_DO_GALHO = 1.3
const ONDE_BIFURCA = [0, 0.46, 0.3] as const

/** A copa em cachos, com o vão e os galhos à mostra. */
export function porCopaDeEncanto(c: ContextoDoCarimbo, cena: Cena, copa: CopaDeEncanto): void {
  const { cores, raio } = copa
  cena.corDoPiso = cores.piso
  const plano = ARVORES[(c.semente + copa.salto) % ARVORES.length]
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const noMapa = (x: number, y: number): Ponto => [(x * co - y * si) * raio, (x * si + y * co) * raio]
  const tronco = noMapa(...plano.tronco)
  const ramos: Ramo[] = [ramo([tronco[0] - 3, tronco[1] - 2], [tronco[0] + 3, tronco[1] + 2], { raioNoPe: RAIO_DO_TRONCO, raioNaPonta: RAIO_DO_TRONCO * 0.8, arco: 0, volteio: 0 })]
  const soltos: Omit<Cacho, 'numero'>[] = []
  const pontas: Posta[] = []

  plano.galhos.forEach((doGalho, g) => {
    const sorte = sorteioDaPeca(c.semente, 15100 + g * 13)
    let mestre: Ramo | undefined
    doGalho.forEach(([px, py, r, andar], k) => {
      const [x, y] = noMapa(px, py)
      const onde = mestre === undefined ? 0 : Math.round((mestre.pontos.length - 1) * ONDE_BIFURCA[Math.min(k, ONDE_BIFURCA.length - 1)])
      const de = mestre === undefined ? tronco : mestre.pontos[onde]
      const m = { raioNaPonta: PONTA_DO_GALHO, volteio: (sorte(k, 2) - 0.5) * 0.16 }
      const novo =
        mestre === undefined
          ? ramo(de, [x, y], { ...m, raioNoPe: PE_DO_GALHO + PE_POR_CACHO * doGalho.length, arco: (sorte(k, 1) - 0.5) * 0.36 })
          : ramo(de, [x, y], { ...m, raioNoPe: mestre.raios[onde] * 0.74, arco: (sorte(k, 1) - 0.5) * 0.3 })
      ramos.push(novo)
      mestre ??= novo
      const eixo = Math.atan2(y - de[1], x - de[0]) + (sorte(k, 9) - 0.5) * 1.4
      soltos.push({ x, y, raio: r * raio, eixo, comprido: 1.04 + 0.12 * sorte(k, 10), andar, luz: LUZ_DO_ANDAR[andar] + ((x * LUZ_X + y * LUZ_Y) / raio) * DEGRAUS_DO_LUGAR })
      // Um graveto no vão, com uma flor na ponta: é ele que diz que o galho é fino.
      const em = Math.round((novo.pontos.length - 1) * (0.35 + 0.2 * sorte(k, 5)))
      const [ax, ay] = novo.pontos[em]
      const [bx, by] = novo.pontos[em + 1]
      const rumo = Math.atan2(by - ay, bx - ax) + (sorte(k, 6) < 0.5 ? 1 : -1) * (0.7 + 0.4 * sorte(k, 7))
      const longe = raio * (0.1 + 0.08 * sorte(k, 8))
      const ponta: Ponto = [ax + Math.cos(rumo) * longe, ay + Math.sin(rumo) * longe]
      ramos.push(ramo([ax, ay], ponta, { raioNoPe: 1.5, raioNaPonta: 0.7, arco: 0.1, volteio: 0 }))
      pontas.push({ x: ponta[0], y: ponta[1], raio: copa.tamanho * 0.86, rumo })
    })
  })
  const cachos = soltos.sort((a, b) => a.andar - b.andar || a.luz - b.luz).map((k, numero): Cacho => ({ ...k, numero }))

  cena.partes.push(c.peca(elipse(tronco[0] * 0.6, tronco[1] * 0.6, raio * 0.5, raio * 0.5), { classe: 'liso', rgb: cores.vao }, { bisel: 0, contorno: 0, alfa: 0.34, suave: raio * 0.4, semente: 2 }))
  porPetalas(c, cena, copa, cachos)
  const por = (k: Cacho): void => porCacho(c, cena, copa, k, cachos.slice(k.numero + 1))
  cachos.filter((k) => k.andar === 0).forEach(por)
  const { forma, perto } = galhada(ramos.flatMap(trechosDoRamo))
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cores.casca.meio }, { bisel: 0, contorno: 0.16, semente: 9, textura: texturaDaCasca(perto, cores.casca, tronco), projeta: { dist: 5, forca: 0.3, suave: 3 } }))
  pontas.forEach((p, i) => {
    if (cachos.some((k) => k.andar > 0 && dentroDoCacho(k, p.x, p.y) < 0.9)) return
    cena.partes.push(c.peca(formaDe(p, copa.recorte), { classe: 'liso', rgb: tomDaEscada(cores.cima, 2 + (i % 3)) }, { bisel: 0, contorno: 0.13, semente: 4000 + i, textura: copa.recorte === FLOR ? texturaDaFlor(p, cores.centro) : texturaDaFolha(p, copa.recorte), projeta: { dist: 3, forca: 0.26, suave: 2 } }))
  })
  cachos.filter((k) => k.andar > 0).forEach(por)
}

/** A mesma flor na copa fechada: os gomos da copa redonda, sem vão nem galho. */
export function porBolaDeEncanto(c: ContextoDoCarimbo, cena: Cena, copa: CopaDeEncanto): void {
  cena.corDoPiso = copa.cores.piso
  const gomos = gomosDaCopa(c.giro, c.semente + copa.salto, copa.raio)
  const cachos = gomos.map((g, numero): Cacho => ({ numero, x: g.x, y: g.y, raio: g.raio * 0.96, eixo: 0, comprido: 1, andar: numero === gomos.length - 1 ? 2 : 1, luz: g.luz * 0.7 }))
  porPetalas(c, cena, copa, cachos)
  cena.partes.push(c.peca(elipse(0, 0, copa.raio * 0.5, copa.raio * 0.5), { classe: 'folha', rgb: copa.cores.baixo[0] }, { bisel: 0, contorno: 0, semente: 1 }))
  cachos.forEach((k) => porCacho(c, cena, copa, k, cachos.slice(k.numero + 1)))
}
