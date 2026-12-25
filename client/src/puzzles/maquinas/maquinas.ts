/**
 * OS VISUAIS DE MÁQUINA (24/12/2026): os modelos cujo quadro é uma imagem feita no estúdio (`~/jogos/puzzles`, Blender),
 * e não um desenho em SVG. Cada um é uma máquina, uma porta ou uma mesa que se reconhece sem ler o título; os encaixes
 * usam o bocal da própria máquina (o eixo, o cano, o contato, a tranca) e seguem a posição que o mestre escolher.
 *
 * Aqui fica o que o programa sabe de cada um: quais partes se mexem ao resolver, para onde vão, as luzes que acendem e
 * onde a inscrição é gravada. O lugar de cada parte no quadro (`medidas.json`) sai do estúdio junto com as imagens.
 *
 * Puro: sem React, sem disco.
 */
import type { ModeloDeMaquina } from '../tipos'
import medidas from './medidas.json'
import { SEGUNDO_LOTE } from './segundoLote'

/** O quadro das medidas: 1600 x 1000 px. */
export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000

/** As curvas simuladas no Godot (`curvas.css`): o movimento de cada tipo de peça. */
export type CurvaDaMaquina = 'trem' | 'agulha' | 'ferrolho' | 'chave' | 'cremalheira' | 'balanco' | 'pedra' | 'leme' | 'prumo' | 'cabina' | 'fole' | 'facho' | 'sino' | 'roda'

/** Um vão do quadro: x, y, largura e altura em px. */
export type VaoDaMaquina = readonly [x: number, y: number, largura: number, altura: number]

export interface ParteDaMaquina {
  /** O nome da imagem na pasta do modelo. */
  id: string
  /** Onde ela espera, em CSS. Ausente = no lugar em que foi pintada; o fole, por exemplo, foi pintado cheio e espera murcho. */
  de?: string
  /** Para onde a parte vai ao resolver, em CSS (`rotate(...)`, `translate(...)`). Ausente = parada, por cima das outras. */
  vai?: string
  /** Onde ela fica depois. Ausente = no fim do caminho; o balanço volta para o meio. */
  para?: string
  curva?: CurvaDaMaquina
  duraMs?: number
  atrasoMs?: number
  /** Só se vê dentro deste vão (x, y, largura, altura em px do quadro): a folha da comporta some atrás da verga. */
  vao?: VaoDaMaquina
  /** Aparece aos poucos em vez de se mover (a luz nos sulcos). */
  acende?: true
  /** É luz: soma-se ao que está atrás em vez de cobrir (o facho, o raio de sol), e só existe depois de resolver. */
  soma?: true
}

/** O que cai sem parar depois de resolver, atrás do vão: a água da comporta, a farinha do moinho. */
export interface QuedaDaMaquina {
  /** Um fio solto no ar: as beiras e o pé se desfazem, em vez de acabar num corte reto. */
  desfaz?: true
  /** O nome da imagem na pasta do modelo: riscos que emendam em cima e embaixo. */
  id: string
  vao: VaoDaMaquina
  /** Por cima das partes, e não atrás delas. */
  naFrente?: true
  /** Quando começa e o tempo de uma altura do vão. Ausentes = os da comporta. */
  atrasoMs?: number
  passoMs?: number
  voltas?: number
}

/**
 * A LUZ DO FIM: a diferença entre o quadro apagado e o aceso, os dois feitos no estúdio, somada por cima de tudo. É ela
 * que faz o fim ser visto de longe. `faixas` acende por pedaços na horizontal: até que x cada um vai e quando acende.
 */
export interface LuzDoFim {
  atrasoMs: number
  duraMs: number
  faixas?: readonly { ate: number; atrasoMs: number }[]
}

/** As peças que os jogadores puseram andam em volta de um centro, uma por encaixe (os planetas da mesa). */
export interface VoltaDasPecas {
  cx: number
  cy: number
  graus: readonly number[]
  curva: CurvaDaMaquina
  duraMs: number
}

/** Um clarão que acende ao resolver: o centro e o raio em px do quadro. */
export interface LuzDaMaquina {
  x: number
  y: number
  raio: number
  cor: string
  atrasoMs: number
}

export interface VisualDaMaquina {
  partes: readonly ParteDaMaquina[]
  luzes: readonly LuzDaMaquina[]
  quedas?: readonly QuedaDaMaquina[]
  fim?: LuzDoFim
  /** O centro da placa em que o texto do mestre é gravado, a largura útil e a letra maior que cabe nela. */
  inscricao: { x: number; y: number; largura: number; letra: number; cor: string; brilho: string }
  /** Do último encaixe até o cartão do desfecho. */
  esperaMs: number
  /** As peças postas giram junto (as rodas do trem), em graus, uma por encaixe e alternando o sentido. */
  giraAsPecas?: { graus: number; curva: CurvaDaMaquina; duraMs: number }
  voltaDasPecas?: VoltaDasPecas
}

export const NO_LATAO = { cor: '#fff1c9', brilho: 'rgba(24, 14, 2, 0.9)' }

export const VISUAL_DA_MAQUINA: Readonly<Record<ModeloDeMaquina, VisualDaMaquina>> = {
  // A volta de cada roda sai do número de dentes: 24, 20, 14 e 12 casando com as peças postas.
  engrenagens: {
    partes: [
      { id: 'fundo', vai: 'rotate(276deg)', curva: 'trem', duraMs: 2300 },
      { id: 'grande', vai: 'rotate(-150deg)', curva: 'trem', duraMs: 2300 },
      { id: 'baixa', vai: 'rotate(300deg)', curva: 'trem', duraMs: 2300 },
      { id: 'media', vai: 'rotate(-180deg)', curva: 'trem', duraMs: 2300 },
      { id: 'alta', vai: 'rotate(257deg)', curva: 'trem', duraMs: 2300 },
    ],
    luzes: [],
    inscricao: { x: 820, y: 748, largura: 370, letra: 34, ...NO_LATAO },
    esperaMs: 2450,
    giraAsPecas: { graus: 420, curva: 'trem', duraMs: 2300 },
  },
  oficina: {
    partes: [
      { id: 'volante', vai: 'rotate(360deg)', curva: 'trem', duraMs: 2100, atrasoMs: 120 },
      { id: 'mordente', vai: 'translate(17%, 0)', curva: 'cremalheira', duraMs: 1500 },
    ],
    luzes: [{ x: 835, y: 96, raio: 250, cor: 'rgba(255, 224, 160, 0.6)', atrasoMs: 60 }],
    // A luminária acende sobre a bancada: a parede das ferramentas, a frente da máquina e o tampo.
    fim: { atrasoMs: 60, duraMs: 420 },
    inscricao: { x: 835, y: 428, largura: 310, letra: 31, ...NO_LATAO },
    esperaMs: 2300,
  },
  caldeiras: {
    partes: [
      { id: 'agulha1', vai: 'rotate(172deg)', curva: 'agulha', duraMs: 1500, atrasoMs: 250 },
      { id: 'agulha2', vai: 'rotate(150deg)', curva: 'agulha', duraMs: 1600, atrasoMs: 420 },
      { id: 'agulha3', vai: 'rotate(186deg)', curva: 'agulha', duraMs: 1500, atrasoMs: 600 },
      { id: 'registro', vai: 'rotate(-240deg)', curva: 'trem', duraMs: 1500 },
    ],
    luzes: [{ x: 1270, y: 610, raio: 90, cor: 'rgba(120, 255, 150, 0.95)', atrasoMs: 1500 }],
    inscricao: { x: 800, y: 782, largura: 380, letra: 33, ...NO_LATAO },
    esperaMs: 2400,
  },
  disjuntores: {
    partes: [0, 1, 2, 3, 4, 5].map((i): ParteDaMaquina => ({ id: `chave${i + 1}`, vai: 'translate(0, -150%)', curva: 'chave', duraMs: 240, atrasoMs: 150 + i * 190 })),
    luzes: [0, 1, 2, 3].map((i): LuzDaMaquina => ({ x: 658 + i * 180, y: 735, raio: 85, cor: 'rgba(255, 196, 92, 0.95)', atrasoMs: 1280 + i * 90 })),
    inscricao: { x: 850, y: 98, largura: 300, letra: 27, ...NO_LATAO },
    esperaMs: 2100,
  },
  portaDeAco: {
    partes: [
      { id: 'ferrolho1', vai: 'translate(-16%, 0)', curva: 'ferrolho', duraMs: 620, atrasoMs: 900 },
      { id: 'ferrolho2', vai: 'translate(-16%, 0)', curva: 'ferrolho', duraMs: 620, atrasoMs: 1090 },
      { id: 'ferrolho3', vai: 'translate(-16%, 0)', curva: 'ferrolho', duraMs: 620, atrasoMs: 1280 },
      { id: 'guias' },
      { id: 'roda', vai: 'rotate(216deg)', curva: 'trem', duraMs: 1500 },
    ],
    luzes: [{ x: 1408, y: 520, raio: 430, cor: 'rgba(255, 214, 150, 0.34)', atrasoMs: 1750 }],
    inscricao: { x: 795, y: 226, largura: 250, letra: 31, ...NO_LATAO },
    esperaMs: 2350,
  },
  comporta: {
    partes: [
      { id: 'folha', vai: 'translate(0, -58%)', curva: 'cremalheira', duraMs: 2200, vao: [230, 196, 562, 760] },
      // A cremalheira passa na frente da verga e sobe o mesmo tanto da folha; o pinhão anda o que ela anda.
      { id: 'cremalheira', vai: 'translate(0, -42.5%)', curva: 'cremalheira', duraMs: 2200 },
      { id: 'pinhao', vai: 'rotate(270deg)', curva: 'cremalheira', duraMs: 2200 },
      { id: 'roda', vai: 'rotate(270deg)', curva: 'cremalheira', duraMs: 2200 },
    ],
    luzes: [],
    quedas: [{ id: 'agua', vao: [230, 196, 562, 760] }],
    inscricao: { x: 1205, y: 755, largura: 270, letra: 31, ...NO_LATAO },
    esperaMs: 2450,
  },
  relojoeiro: {
    partes: [
      { id: 'barrilete', vai: 'rotate(60deg)', curva: 'trem', duraMs: 2300 },
      { id: 'centro', vai: 'rotate(-120deg)', curva: 'trem', duraMs: 2300 },
      { id: 'segundos', vai: 'rotate(240deg)', curva: 'trem', duraMs: 2300 },
      { id: 'balanco', vai: 'rotate(150deg)', para: 'none', curva: 'balanco', duraMs: 2400 },
    ],
    luzes: [],
    inscricao: { x: 748, y: 775, largura: 190, letra: 28, ...NO_LATAO },
    esperaMs: 2450,
    giraAsPecas: { graus: 180, curva: 'trem', duraMs: 2300 },
  },
  portaDePedra: {
    partes: [
      { id: 'sulcos', acende: true, duraMs: 900 },
      { id: 'disco', vai: 'rotate(135deg)', curva: 'pedra', duraMs: 1900, atrasoMs: 500 },
    ],
    luzes: [{ x: 800, y: 535, raio: 520, cor: 'rgba(240, 186, 96, 0.3)', atrasoMs: 500 }],
    inscricao: { x: 800, y: 40, largura: 560, letra: 38, cor: '#f6ecd2', brilho: 'rgba(20, 16, 8, 0.85)' },
    esperaMs: 2450,
  },
  ...SEGUNDO_LOTE,
}

/** O lugar de cada imagem no quadro: x, y, largura e altura do recorte e o centro de giro, em px. */
export type MedidaDaParte = readonly [x: number, y: number, largura: number, altura: number, cx: number, cy: number]

const MEDIDAS: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>> = medidas

export function medidaDaParte(modelo: ModeloDeMaquina, id: string): MedidaDaParte | null {
  const m = MEDIDAS[modelo]?.[id]
  return m === undefined || m.length < 6 ? null : [m[0], m[1], m[2], m[3], m[4], m[5]]
}

/** O último instante em que algo ainda se mexe: a espera do cartão cobre todos. */
export function fimDoMovimentoMs(modelo: ModeloDeMaquina): number {
  const { partes, luzes, giraAsPecas, voltaDasPecas, fim } = VISUAL_DA_MAQUINA[modelo]
  const luzDoFim = fim === undefined ? 0 : Math.max(fim.atrasoMs, ...(fim.faixas ?? []).map((f) => f.atrasoMs)) + fim.duraMs
  return Math.max(...partes.map((p) => (p.atrasoMs ?? 0) + (p.duraMs ?? 0)), ...luzes.map((l) => l.atrasoMs + 300), giraAsPecas?.duraMs ?? 0, voltaDasPecas?.duraMs ?? 0, luzDoFim)
}
