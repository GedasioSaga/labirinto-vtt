/**
 * GRAMA COM FOLHAS (22/12/2026): o gramado de jardim e o chão da mata, com plantinha de folha larga no meio do capim. Como
 * lê a 64 px por casa: capim baixo e calmo, de onde saem raminhos, samambaias e trevos, todos menores que um barril.
 *
 * São duas mãos. A Miúda, que é a primeira do cartão, é um mosaico de folhinhas estampadas que enche o chão. Nas outras
 * três a folha nasce ENTRE as lâminas: o capim é o da grama de lâminas, mais curto e com metade do contraste, e parte dele
 * passa por cima da planta. Antes elas eram silhuetas chapadas de até 1,2 casa num verde liso, e liam como camuflagem. O
 * que tirou a mancha: planta de 0,3 a 0,5 casa, a cor da folha a um degrau da do capim (para cima ou para baixo) e a forma
 * feita por nervura, dobra e sombra curta, não por um tom chapado.
 *
 * O que não serviu: a lâmina do tamanho da grama de lâminas (a mecha fica maior que a planta e a esconde), a folha de sol
 * amarelada (lia como flor e, a 32 px por casa, como confete) e a tanchagem clara (também flor).
 */
import { empacotar, fbm, hash, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { espalhar } from '../espalhar'
import {
  canteiro, CASAS, chaoDeCapim, ESTAMPADA, formaDoCampo, pintarEstampa, PLANTIO_COMUM, TEXEL, tons, vaoLiso,
  type Canteiro, type CorDoChao, type Lamina, type PlantaNoCapim, type Plantio, type TonsDaLamina,
} from './_gramasECapins'

/** Uma folha de uma planta de tamanho 1, a partir do meio dela. */
interface Folha extends Pick<Lamina, 'x' | 'y' | 'rumo' | 'comprimento' | 'meiaLargura' | 'curva'> {
  /** A folha nova: um degrau de tom mais clara que o resto da planta. */
  readonly nova?: boolean
}
type Planta = (sorte: (q: number) => number) => readonly Folha[]

const VOLTA = Math.PI * 2
/** A borda macia da lâmina e da estampa, em casas. */
const MACIO = TEXEL * 2.2

// ---- as plantas do meio do capim: da folha de cima para a de baixo, e nenhuma passa de 1 de ponta a ponta

/** A tanchagem: quatro ou cinco folhas largas e desiguais em volta do pé, e duas novas por cima. */
const tanchagem: Planta = (sorte) => {
  const n = 4 + Math.floor(sorte(1) * 2)
  const roda = Array.from({ length: n }, (_, k): Folha => {
    const rumo = ((k + (sorte(10 + k) - 0.5) * 0.55) / n) * VOLTA
    const comprimento = 0.35 + 0.11 * sorte(20 + k)
    return { x: Math.cos(rumo) * 0.035, y: Math.sin(rumo) * 0.035, rumo, comprimento, meiaLargura: comprimento * (0.34 + 0.05 * sorte(30 + k)), curva: (sorte(40 + k) - 0.5) * 0.3 }
  })
  const novas = [0, 1].map((k): Folha => ({ x: 0, y: 0, rumo: ((k + 0.4 * sorte(50 + k)) / 2 + sorte(3)) * VOLTA, comprimento: 0.24, meiaLargura: 0.085, curva: 0, nova: true }))
  return [...novas, ...roda.sort((a, b) => a.comprimento - b.comprimento)]
}

/** O ramo: a haste torta com três pares de folhas e uma na ponta. */
const ramo: Planta = (sorte) => {
  const curva = (sorte(1) - 0.5) * 0.6
  const naHaste = (t: number): Pick<Folha, 'x' | 'y'> => ({ x: -0.48 + 0.72 * t, y: 0.72 * curva * t * t })
  const pares = [0.8, 0.54, 0.28].flatMap((t, k) =>
    [1, -1].map((lado): Folha => ({
      ...naHaste(t + lado * 0.03),
      rumo: Math.atan(2 * curva * t) + lado * (1.02 - 0.3 * t),
      comprimento: (0.29 - 0.07 * Math.abs(t - 0.5)) * (0.9 + 0.2 * sorte(4 + k * 2 + (lado + 1) / 2)),
      meiaLargura: 0.078,
      curva: -lado * 0.2,
    })),
  )
  return [{ ...naHaste(0.97), rumo: Math.atan(2 * curva), comprimento: 0.27, meiaLargura: 0.08, curva: 0, nova: true }, ...pares, { ...naHaste(0), rumo: 0, comprimento: 0.74, meiaLargura: 0.017, curva }]
}

/** Três folhas largas de um pé só, caídas para o mesmo lado; a do meio é a nova. */
const tresFolhas: Planta = (sorte) =>
  [0, 1, -1].map((k): Folha => ({
    x: -0.43,
    y: k * 0.03,
    rumo: k * (0.58 + 0.18 * sorte(5 + k)) + (sorte(1) - 0.5) * 0.2,
    comprimento: (k === 0 ? 0.9 : 0.62) * (0.86 + 0.14 * sorte(8 + k)),
    meiaLargura: k === 0 ? 0.14 : 0.12,
    curva: k * 0.14 + (sorte(12 + k) - 0.5) * 0.16,
    nova: k === 0,
  }))

/** A samambaia: a haste com folhinhas aos pares, que encurtam até a ponta. */
const samambaia: Planta = (sorte) => {
  const curva = (sorte(1) - 0.5) * 0.6
  const pares = 6
  const folhinhas = Array.from({ length: pares }, (_, k) => 0.12 + (k / pares) * 0.8).flatMap((t) =>
    [-1, 1].map((lado): Folha => ({
      x: -0.48 + 0.94 * t,
      y: 0.94 * curva * t * t,
      rumo: Math.atan(2 * curva * t) + lado * (1.15 - 0.4 * t),
      comprimento: 0.25 * Math.sin(Math.PI * (0.32 + 0.6 * t)) + 0.03,
      meiaLargura: 0.052 - 0.016 * t,
      curva: -lado * 0.25,
    })),
  )
  return [...folhinhas, { x: -0.48, y: 0, rumo: 0, comprimento: 0.94, meiaLargura: 0.02, curva, nova: true }]
}

/** O trevo redondo: três folhinhas de um pé só. */
const trevoRedondo: Planta = (sorte) =>
  [0, 1, 2].map((k): Folha => ({ x: 0, y: 0, rumo: ((k + (sorte(k + 1) - 0.5) * 0.25) / 3) * VOLTA, comprimento: 0.47, meiaLargura: 0.195, curva: 0, nova: k === 2 }))

/** O que muda de uma versão para a outra: as cores e as plantas do lugar. */
interface Mato {
  readonly semente: number
  /** O capim: a cor do vão, a da sombra e os tons das mechas (o primeiro é o de quase todas). */
  readonly fundo: Rgb
  readonly sombra: Rgb
  readonly capins: readonly TonsDaLamina[]
  /** A escada das folhas: um degrau abaixo do capim, no tom dele e um acima. */
  readonly folhas: readonly [TonsDaLamina, TonsDaLamina, TonsDaLamina]
  readonly plantas: readonly Planta[]
}

/** As plantas nascem em ninhos, uma grande no meio e as outras em volta. Tudo em casas, de ponta a ponta. */
const NINHO = { espaco: 0.78, grande: [0.44, 0.48], pequena: [0.36, 0.44], longe: [0.32, 0.52] } as const
/** Quantas plantas tem um ninho: a menor quantidade, e quantas a mais no sorteio. */
const PLANTAS_DO_NINHO = [3, 3] as const
/** Quanto do capim em volta passa por cima da planta grande e das pequenas. */
const FUNDA = { grande: 0.05, pequena: [0.1, 0.26] } as const
/** Quanto a folha cobre o que está embaixo: um nada do capim ainda aparece nela. */
const COBRE = 0.95
/** De cada vinte plantas, oito ficam no degrau de baixo, sete no tom do capim e cinco no de cima. */
const DEGRAUS = [0.4, 0.75] as const

const entre = ([de, ate]: readonly [number, number], t: number): number => de + (ate - de) * t

function plantasDoMato(m: Mato): readonly PlantaNoCapim[] {
  const espaco = NINHO.espaco / CASAS
  const { pontos } = espalhar({ semente: m.semente, dardos: 4000, grade: 16, raio: () => espaco / 2, fica: () => true, distanciaMinima: () => espaco })
  return pontos.flatMap((ninho, i) => {
    const quantas = PLANTAS_DO_NINHO[0] + Math.floor(ninho.a * PLANTAS_DO_NINHO[1])
    return Array.from({ length: quantas }, (_, k): PlantaNoCapim => {
      const sorte = (q: number): number => hash(i * 8 + k, q, m.semente + 3)
      const grande = k === 0
      const lado = (ninho.c + (k + 0.6 * sorte(1)) / (quantas - 1)) * VOLTA
      const longe = grande ? 0.08 * sorte(2) : entre(NINHO.longe, sorte(2))
      const u = ninho.x + (Math.cos(lado) * longe) / CASAS
      const v = ninho.y + (Math.sin(lado) * longe) / CASAS
      const tamanho = entre(grande ? NINHO.grande : NINHO.pequena, sorte(3))
      const giro = sorte(4) * VOLTA
      const co = Math.cos(giro)
      const si = Math.sin(giro)
      const forma = m.plantas[Math.floor(sorte(6) * m.plantas.length)]
      const degrau = forma === tanchagem || sorte(5) < DEGRAUS[0] ? 0 : sorte(5) < DEGRAUS[1] ? 1 : 2
      const folhas = forma((q) => sorte(q + 20)).map((f, j): Lamina => ({
        x: u * CASAS + (f.x * co - f.y * si) * tamanho,
        y: v * CASAS + (f.x * si + f.y * co) * tamanho,
        rumo: f.rumo + giro,
        comprimento: f.comprimento * tamanho,
        meiaLargura: f.meiaLargura * tamanho,
        curva: f.curva,
        luz: (sorte(80 + j) - 0.5) * 0.07,
        tons: m.folhas[Math.min(2, degrau + (f.nova === true ? 1 : 0))],
        folha: COBRE,
      }))
      return { u, v, funda: grande ? FUNDA.grande : entre(FUNDA.pequena, sorte(7)), folhas }
    })
  })
}

/** O capim da grama de lâminas, mais curto: a planta tem de ser maior que a mecha em volta dela. */
function capimComFolhas(m: Mato): CorDoChao {
  const plantio: Plantio = {
    ...PLANTIO_COMUM, semente: m.semente + 60, espaco: 0.15, laminas: [5, 3], comprimento: [0.3, 0.46], largura: 0.074, vaoDasRaizes: 0.031, abertura: 0.9, curva: 0.7, curvaDeFora: 0.35,
    acompanha: 0.7, desalinho: 0.4, redemoinhos: 5, giro: 0.95, escama: 16,
    tons: (t) => m.capins[t.sorte(1) < 0.6 ? 0 : 1 + Math.floor(t.sorte(2) * (m.capins.length - 1))],
  }
  return chaoDeCapim(plantio, { raiz: 0.2, macio: MACIO, sombraX: 0.022, sombraY: 0.017, forca: 0.42, sombra: m.sombra }, vaoLiso(m.fundo, m.sombra), undefined, () => plantasDoMato(m))
}

const CLARA: Mato = {
  semente: 8811,
  fundo: rgb('#70b35f'),
  sombra: rgb('#6bae5b'),
  capins: [tons('#77b962', '#7fc067', '#89c770'), tons('#74b663', '#7cbd69', '#86c472')],
  folhas: [tons('#5fa758', '#6eb364', '#7fc073'), tons('#6fb362', '#80c26f', '#8fcd7c'), tons('#7fc36d', '#8fce7c', '#9dd78a')],
  plantas: [ramo, tresFolhas, tanchagem, samambaia, trevoRedondo, trevoRedondo],
}
const DE_MATA: Mato = {
  semente: 9011,
  fundo: rgb('#4a7b4e'),
  sombra: rgb('#47784c'),
  capins: [tons('#508550', '#568b52', '#61965a'), tons('#4d8351', '#548a54', '#5f945c'), tons('#548650', '#5b8d51', '#689a59')],
  folhas: [tons('#3f724b', '#4a7d52', '#588b5c'), tons('#4d814f', '#5b8f57', '#6b9d65'), tons('#5f9456', '#70a362', '#80b070')],
  plantas: [samambaia, tresFolhas, samambaia, ramo, tanchagem],
}
const DE_NOITE: Mato = {
  semente: 9111,
  fundo: rgb('#2e6065'),
  sombra: rgb('#2c5d63'),
  capins: [tons('#326768', '#36706f', '#427d78'), tons('#336671', '#386d73', '#437a7e'), tons('#336a69', '#38746d', '#458177')],
  folhas: [tons('#275460', '#2f616a', '#3b7276'), tons('#33696d', '#3f7a78', '#4e8b84'), tons('#427b78', '#518b85', '#619b92')],
  plantas: [samambaia, tresFolhas, samambaia, ramo, tanchagem],
}

// ---- a Miúda: o mosaico de folhinhas estampadas

/** Uma camada de estampa, da de baixo para a de cima. */
interface Camada {
  readonly cores: readonly Rgb[]
  readonly forca: number
  /** Distância mínima entre duas plantas da camada, em frações do tamanho médio delas. */
  readonly aperto: number
  readonly tamanho: readonly [number, number]
  readonly plantas: readonly Planta[]
}

interface Mosaico {
  readonly semente: number
  readonly fundo: Rgb
  readonly claro: Rgb
  readonly camadas: readonly Camada[]
}

/** As plantinhas do mosaico: o trevo, a folha só e o raminho de cinco folhinhas. */
const trevo: Planta = (sorte) =>
  [0, 1, 2].map((k): Folha => ({ x: 0, y: 0, rumo: (k / 3) * VOLTA + (sorte(k) - 0.5) * 0.4, comprimento: 0.5, meiaLargura: 0.18, curva: 0 }))
const folhinha: Planta = (sorte) => [{ x: -0.45, y: 0, rumo: 0, comprimento: 0.9, meiaLargura: 0.21 + 0.05 * sorte(1), curva: (sorte(2) - 0.5) * 0.4 }]
const raminho: Planta = (sorte) => {
  const curva = (sorte(1) - 0.5) * 0.5
  const naHaste = [0.2, 0.42, 0.62, 0.8].map((t, k): Folha => {
    const lado = k % 2 === 0 ? 1 : -1
    return { x: -0.55 + 1.1 * t, y: 1.1 * curva * t * t, rumo: Math.atan(2 * curva * t) + lado * 0.95, comprimento: 0.44 - 0.12 * t, meiaLargura: 0.105, curva: -lado * 0.25 }
  })
  return [{ x: -0.55, y: 0, rumo: 0, comprimento: 1.1, meiaLargura: 0.018, curva }, ...naHaste, { x: 0.28, y: 1.1 * curva * 0.6, rumo: Math.atan(1.6 * curva), comprimento: 0.36, meiaLargura: 0.1, curva: 0 }]
}
const MIUDAS: readonly Planta[] = [trevo, folhinha, raminho]

function estampar(m: Mosaico): readonly Lamina[] {
  let planta = 0
  return m.camadas.flatMap((camada, i) => {
    const s = m.semente + i * 17
    const espaco = (((camada.tamanho[0] + camada.tamanho[1]) / 2) * camada.aperto) / CASAS
    const { pontos } = espalhar({ semente: s, dardos: 6000, grade: 32, raio: () => espaco / 2, fica: () => true, distanciaMinima: () => espaco })
    return pontos.flatMap((p, k) => {
      planta += 1
      const tamanho = camada.tamanho[0] + (camada.tamanho[1] - camada.tamanho[0]) * p.b
      const giro = p.c * VOLTA
      const co = Math.cos(giro)
      const si = Math.sin(giro)
      const cor = camada.cores[Math.floor(hash(k, 1, s + 3) * camada.cores.length)]
      const forma = camada.plantas[Math.floor(p.a * camada.plantas.length)]
      return forma((q) => hash(k, q + 2, s + 3)).map((f): Lamina => ({
        x: p.x * CASAS + (f.x * co - f.y * si) * tamanho,
        y: p.y * CASAS + (f.x * si + f.y * co) * tamanho,
        rumo: f.rumo + giro,
        comprimento: f.comprimento * tamanho,
        meiaLargura: f.meiaLargura * tamanho,
        curva: f.curva,
        luz: camada.forca,
        tons: { pe: cor, meio: cor, ponta: cor },
        planta,
      }))
    })
  })
}

function mosaico(m: Mosaico): CorDoChao {
  let pronto: Canteiro | null = null
  return (u, v) => {
    pronto ??= canteiro(estampar(m), 64, { macio: MACIO, sombraX: 0, sombraY: 0 })
    const mancha = passoSuave(-0.35, 0.35, fbm(u, v, 12, 3, m.semente + 91))
    for (let q = 0; q < 3; q += 1) ESTAMPADA[q] = m.fundo[q] + (m.claro[q] - m.fundo[q]) * mancha
    pintarEstampa(pronto, MACIO, (u - Math.floor(u)) * CASAS, (v - Math.floor(v)) * CASAS)
    const grao = 1 + (valor(u * 512, v * 512, 512, m.semente + 5) - 0.5) * 0.014
    return empacotar([ESTAMPADA[0] * grao, ESTAMPADA[1] * grao, ESTAMPADA[2] * grao])
  }
}

const MIUDA: Mosaico = {
  semente: 9211,
  fundo: rgb('#76b469'),
  claro: rgb('#7ab86c'),
  camadas: [
    { cores: ['#6fad62', '#7ab96c', '#82c073'].map(rgb), forca: 0.9, aperto: 0.6, tamanho: [0.42, 0.62], plantas: MIUDAS },
    { cores: ['#74b266', '#80be70', '#8ac87a', '#93ce82'].map(rgb), forca: 0.85, aperto: 0.68, tamanho: [0.36, 0.56], plantas: MIUDAS },
  ],
}

const CARTAO = { grupo: 'grama-com-folhagem', nome: 'Grama e folhas' }
/** Quanto das folhas sobra na clareira. */
const FOLHA_NA_CLAREIRA = 0.65

// O tom, a moita e o broto das três com capim são os da grama de lâminas do mesmo lugar: as duas casam lado a lado no mapa.
export const miuda = formaDoCampo(CARTAO, 'grama-com-folhagem-miuda', 'Miúda', mosaico(MIUDA), { tom: [9, 1, -11], luz: 0.012, moita: [-10, -9, -3], broto: [6, 5, 1], meio: rgb('#80bf70'), ralo: 0.55 })
export const textura = formaDoCampo(CARTAO, 'grama-com-folhagem', 'Clara', capimComFolhas(CLARA), { tom: [9, 0, -13], luz: 0.012, moita: [-12, -10, -2], broto: [7, 6, 1], meio: rgb('#7bbc67'), ralo: FOLHA_NA_CLAREIRA })
export const mata = formaDoCampo(CARTAO, 'grama-com-folhagem-mata', 'Na mata', capimComFolhas(DE_MATA), { tom: [7, 1, -6], luz: 0.014, moita: [-9, -9, -2], broto: [8, 7, 1], meio: rgb('#558953'), ralo: FOLHA_NA_CLAREIRA })
export const noite = formaDoCampo(CARTAO, 'grama-com-folhagem-noite', 'À noite', capimComFolhas(DE_NOITE), { tom: [2, 5, -4], luz: 0.014, moita: [-5, -9, -6], broto: [4, 8, 6], meio: rgb('#376e6e'), ralo: FOLHA_NA_CLAREIRA })
