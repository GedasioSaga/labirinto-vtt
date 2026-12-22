/**
 * GRAMA COM FOLHAS ESTAMPADAS (22/12/2026): o gramado liso de jardim e de clareira, com folhas impressas no chão, sem
 * contorno, só um tom acima ou abaixo do verde. Como lê a 35% de zoom: um verde quase liso com sombras de folha em grupos.
 *
 * O ladrilho tem folha por toda parte; quem junta as folhas em manchas é a vida do chão (`ralo`), pelo lugar no mapa: a
 * clareira desenhada no ladrilho voltava a cada 8 casas. Na clareira a folha fica mais fraca, mas fica: a 12% ela sumia, e
 * uma pincelada de três casas que caísse ali era um verde liso, sem folha nenhuma. A estrela tem as pontas largas, soldadas
 * no meio, e um cabinho: de pontas finas ela lia como folha de outra planta.
 */
import { empacotar, fbm, hash, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { espalhar } from '../espalhar'
import { canteiro, CASAS, ESTAMPADA, formaDoCampo, pintarEstampa, TEXEL, type Canteiro, type CorDoChao, type Lamina } from './_gramasECapins'

/** Uma folha de uma planta de tamanho 1, a partir do meio dela. */
type Folha = Pick<Lamina, 'x' | 'y' | 'rumo' | 'comprimento' | 'meiaLargura' | 'curva'>
type Planta = (sorte: (q: number) => number) => readonly Folha[]

/** Uma camada de estampa, da de baixo para a de cima. */
interface Camada {
  readonly cores: readonly Rgb[]
  readonly forca: number
  /** Distância mínima entre duas plantas da camada, em frações do tamanho médio delas. */
  readonly aperto: number
  readonly tamanho: readonly [number, number]
  readonly plantas: readonly Planta[]
}

interface Gramado {
  readonly semente: number
  readonly fundo: Rgb
  readonly claro: Rgb
  readonly camadas: readonly Camada[]
}

const VOLTA = Math.PI * 2

/** A folha de plátano: cinco ou seis pontas largas e desiguais, soldadas no meio, e o cabinho. */
const platano: Planta = (sorte) => {
  const pontas = 5 + Math.floor(sorte(1) * 1.6)
  const passo = VOLTA / (pontas + 0.4)
  const folhas = Array.from({ length: pontas }, (_, k): Folha => {
    const meio = Math.abs(k - (pontas - 1) / 2) / pontas
    const comprimento = 0.54 * (1 - 0.85 * meio) * (0.86 + 0.2 * sorte(10 + k))
    return { x: 0, y: 0, rumo: (k - (pontas - 1) / 2) * passo + (sorte(20 + k) - 0.5) * 0.2, comprimento, meiaLargura: comprimento * 0.3, curva: (sorte(30 + k) - 0.5) * 0.3 }
  })
  return [...folhas, { x: 0.02, y: 0, rumo: Math.PI + (sorte(2) - 0.5) * 0.5, comprimento: 0.44, meiaLargura: 0.017, curva: (sorte(3) - 0.5) * 0.7 }]
}

/** O raminho de samambaia: uma haste curva com folhinhas aos pares, separadas, que encurtam até a ponta. */
const samambaia: Planta = (sorte) => {
  const curva = (sorte(1) - 0.5) * 0.6
  const pares = 10
  const folhas: Folha[] = [{ x: -0.55, y: 0, rumo: 0, comprimento: 1.1, meiaLargura: 0.016, curva }]
  for (let k = 0; k < pares; k += 1) {
    const t = 0.16 + (k / pares) * 0.82
    const rumoDaHaste = Math.atan(2 * curva * t)
    const comprimento = 0.26 * Math.sin(Math.PI * (0.3 + 0.66 * t)) + 0.03
    for (const lado of [-1, 1]) {
      folhas.push({ x: -0.55 + 1.1 * t, y: 1.1 * curva * t * t, rumo: rumoDaHaste + lado * (1.2 - 0.45 * t), comprimento, meiaLargura: comprimento * 0.13, curva: -lado * 0.25 })
    }
  }
  return folhas
}

/** O leque: três ou quatro folhas compridas de um pé só, que caem para os lados. Com cinco, lia como folha de outra planta. */
const leque: Planta = (sorte) => {
  const n = 3 + Math.floor(sorte(1) * 2)
  return Array.from({ length: n }, (_, k): Folha => {
    const fora = k / (n - 1) - 0.5
    return { x: -0.42, y: fora * 0.05, rumo: fora * 1.05 + (sorte(20 + k) - 0.5) * 0.3, comprimento: 0.66 + 0.38 * sorte(10 + k), meiaLargura: 0.072 + 0.02 * sorte(30 + k), curva: fora * 0.85 + (sorte(40 + k) - 0.5) * 0.4 }
  })
}

/** As miúdas do mosaico: o trevo, a folha só e o raminho de cinco folhinhas. */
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

const DE_CHAO: readonly Planta[] = [platano, samambaia, leque]
const MIUDAS: readonly Planta[] = [trevo, folhinha, raminho]

function estampar(g: Gramado): readonly Lamina[] {
  let planta = 0
  return g.camadas.flatMap((camada, i) => {
    const s = g.semente + i * 17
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

const MACIO = TEXEL * 2.2

function folhagem(g: Gramado): CorDoChao {
  let pronto: Canteiro | null = null
  return (u, v) => {
    pronto ??= canteiro(estampar(g), 64, { macio: MACIO, sombraX: 0, sombraY: 0 })
    const mancha = passoSuave(-0.35, 0.35, fbm(u, v, 12, 3, g.semente + 91))
    for (let q = 0; q < 3; q += 1) ESTAMPADA[q] = g.fundo[q] + (g.claro[q] - g.fundo[q]) * mancha
    pintarEstampa(pronto, MACIO, (u - Math.floor(u)) * CASAS, (v - Math.floor(v)) * CASAS)
    const grao = 1 + (valor(u * 512, v * 512, 512, g.semente + 5) - 0.5) * 0.014
    return empacotar([ESTAMPADA[0] * grao, ESTAMPADA[1] * grao, ESTAMPADA[2] * grao])
  }
}

/** As três camadas de folha grande: uma escura larga, uma clara e uma escura miúda por cima. */
function deChao(funda: string, clara: string, deCima: string): readonly Camada[] {
  return [
    { cores: [rgb(funda)], forca: 0.8, aperto: 0.95, tamanho: [0.75, 1.2], plantas: DE_CHAO },
    { cores: [rgb(clara)], forca: 0.65, aperto: 1.1, tamanho: [0.5, 0.95], plantas: DE_CHAO },
    { cores: [rgb(deCima)], forca: 0.75, aperto: 1.35, tamanho: [0.4, 0.8], plantas: DE_CHAO },
  ]
}

const CLARA: Gramado = { semente: 8811, fundo: rgb('#84c274'), claro: rgb('#8ac879'), camadas: deChao('#79b56b', '#9ad487', '#71ae65') }
const DE_MATA: Gramado = { semente: 9011, fundo: rgb('#578c53'), claro: rgb('#5d9358'), camadas: deChao('#4d804c', '#6ba164', '#467847') }
const DE_NOITE: Gramado = { semente: 9111, fundo: rgb('#31656a'), claro: rgb('#356b6e'), camadas: deChao('#2a5961', '#437d7a', '#26525b') }
const MIUDA: Gramado = {
  semente: 9211,
  fundo: rgb('#76b469'),
  claro: rgb('#7ab86c'),
  camadas: [
    { cores: ['#6fad62', '#7ab96c', '#82c073'].map(rgb), forca: 0.9, aperto: 0.6, tamanho: [0.42, 0.62], plantas: MIUDAS },
    { cores: ['#74b266', '#80be70', '#8ac87a', '#93ce82'].map(rgb), forca: 0.85, aperto: 0.68, tamanho: [0.36, 0.56], plantas: MIUDAS },
  ],
}

const CARTAO = { grupo: 'grama-com-folhagem', nome: 'Grama e folhas' }
/** Quanto da folha sobra na clareira. */
const FOLHA_NA_CLAREIRA = 0.45

export const textura = formaDoCampo(CARTAO, 'grama-com-folhagem', 'Clara', folhagem(CLARA), { tom: [9, 1, -12], luz: 0.012, moita: [-9, -8, -3], broto: [6, 5, 1], meio: rgb('#87c577'), ralo: FOLHA_NA_CLAREIRA })
export const mata = formaDoCampo(CARTAO, 'grama-com-folhagem-mata', 'Na mata', folhagem(DE_MATA), { tom: [7, 1, -6], luz: 0.014, moita: [-8, -8, -2], broto: [6, 5, 1], meio: rgb('#5a9056'), ralo: FOLHA_NA_CLAREIRA })
export const miuda = formaDoCampo(CARTAO, 'grama-com-folhagem-miuda', 'Miúda', folhagem(MIUDA), { tom: [9, 1, -11], luz: 0.012, moita: [-10, -9, -3], broto: [6, 5, 1], meio: rgb('#80bf70'), ralo: 0.55 })
export const noite = formaDoCampo(CARTAO, 'grama-com-folhagem-noite', 'À noite', folhagem(DE_NOITE), { tom: [2, 5, -4], luz: 0.014, moita: [-5, -9, -6], broto: [4, 7, 5], meio: rgb('#33686c'), ralo: FOLHA_NA_CLAREIRA })
