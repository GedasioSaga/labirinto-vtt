/**
 * O BLOCO DE TRILHOS (28/12/2026): o desenho de 8 x 8 casas em bytes, a forma em que os trilhos vão para a jogadora e chegam ao
 * desenho. Não diz de que linha é cada pedaço: a ordem é a da posição, e o sentido de cada tira é o da posição também. Pura.
 */
import type { BlocoDeTrilhos, JeitoDoTrecho, TipoDoTrilho } from '../../types/mapa/ferrovia'
import { CASAS_DO_BLOCO } from '../bordas/bloco'
import { gravarBits } from '../gas'
import { BITOLA, TIPOS_DE_TRILHO } from './tabelas'

/** Um pedaço da linha, sem dizer qual. */
export interface TiraDeTrilho {
  tipo: TipoDoTrilho
  bitola: number
  jeito: JeitoDoTrecho | null
  /** x, y, x, y... em px do mundo. */
  xy: number[]
  /** O ângulo nas duas pontas: o pedaço do bloco vizinho começa com o mesmo, e a emenda não aparece. */
  angDe: number
  angAte: number
}

export interface DormenteDoTrilho {
  x: number
  y: number
  /** Atravessado no trilho, de 0 a meia volta: o dormente não tem frente. É o ângulo da LINHA ali. */
  ang: number
  /** Em casas. */
  comp: number
  tipo: TipoDoTrilho
  ponte: boolean
}

/** A boca do túnel ou a cabeceira da ponte. `ang` aponta para dentro do túnel ou da ponte. */
export interface PortalDoTrilho {
  oQue: 'boca' | 'cabeceira'
  x: number
  y: number
  ang: number
  bitola: number
  tipo: TipoDoTrilho
}

export interface PecasDoBloco {
  tiras: TiraDeTrilho[]
  dormentes: DormenteDoTrilho[]
  portais: PortalDoTrilho[]
}

const FRACAO_DA_CASA = 256
/** O bloco guarda 4 casas de folga antes dele: o dormente do desvio, mais comprido, tem o meio fora. */
const FOLGA_DO_BLOCO = 4
const POSICAO_MAXIMA = 4095
const BYTES_DO_COMECO = 5
const BYTES_DA_TIRA = 7
const BYTES_DO_DORMENTE = 6
const BYTES_DO_PORTAL = 7
export const PONTOS_POR_TIRA = 200
const TETO_DE_TIRAS = 255
const TETO_DE_DORMENTES = 4000
const TETO_DE_PORTAIS = 255
const FRACAO_DO_COMPRIMENTO = 24
const FRACAO_DA_BITOLA = 100
const VOLTA = Math.PI * 2
const ID_DO_BLOCO = /^(-?\d{1,5}),(-?\d{1,5})$/
const JEITOS: readonly (JeitoDoTrecho | null)[] = [null, 'ponte', 'tunel']

export const VAZIO: PecasDoBloco = { tiras: [], dormentes: [], portais: [] }

export function lugarDoBloco(id: string): readonly [number, number] | null {
  const lugar = ID_DO_BLOCO.exec(id)
  return lugar === null ? null : [Number(lugar[1]), Number(lugar[2])]
}

const limitar = (v: number, ate: number): number => Math.min(ate, Math.max(0, Math.round(v)))
const origem = (indice: number, grid: number): number => (indice * CASAS_DO_BLOCO - FOLGA_DO_BLOCO) * grid

/** Compara byte a byte: a ordem do bloco sai do que ele tem, e nunca da ordem das linhas do mestre. */
function porConteudo(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) if (a[i] !== b[i]) return a[i] - b[i]
  return a.length - b.length
}

export function gravarBlocoDeTrilhos(coluna: number, linha: number, { tiras, dormentes, portais }: PecasDoBloco, grid: number): BlocoDeTrilhos {
  const [x0, y0] = [origem(coluna, grid), origem(linha, grid)]
  const lugar = (x: number, y: number): number[] => {
    const a = limitar(((x - x0) / grid) * FRACAO_DA_CASA, POSICAO_MAXIMA)
    const b = limitar(((y - y0) / grid) * FRACAO_DA_CASA, POSICAO_MAXIMA)
    return [a >> 4, ((a & 15) << 4) | (b >> 8), b & 255]
  }
  const angulo = (ang: number): number[] => {
    const v = Math.round((((ang % VOLTA) + VOLTA) / VOLTA) * 65536) & 65535
    return [v >> 8, v & 255]
  }
  const bitolaEmBytes = (bitola: number): number => limitar(bitola * FRACAO_DA_BITOLA, 255)
  const daTira = (t: TiraDeTrilho): number[] => {
    const ida: number[][] = []
    for (let i = 0; i + 1 < t.xy.length; i += 2) ida.push(lugar(t.xy[i], t.xy[i + 1]))
    // O sentido da tira é o da posição: o da linha contaria para onde o trem anda.
    const vira = porConteudo(ida[0] ?? [], ida[ida.length - 1] ?? []) > 0
    const pontos = vira ? ida.reverse() : ida
    const [de, ate] = vira ? [t.angAte + Math.PI, t.angDe + Math.PI] : [t.angDe, t.angAte]
    return [(TIPOS_DE_TRILHO.indexOf(t.tipo) << 2) | JEITOS.indexOf(t.jeito), bitolaEmBytes(t.bitola), pontos.length, ...angulo(de), ...angulo(ate), ...pontos.flat()]
  }
  const doDormente = (d: DormenteDoTrilho): number[] => [
    ...lugar(d.x, d.y),
    Math.round((((d.ang % Math.PI) + Math.PI) / Math.PI) * 256) & 255,
    limitar(d.comp * FRACAO_DO_COMPRIMENTO, 255),
    (TIPOS_DE_TRILHO.indexOf(d.tipo) << 1) | (d.ponte ? 1 : 0),
  ]
  const doPortal = (p: PortalDoTrilho): number[] => [
    ...lugar(p.x, p.y),
    ...angulo(p.ang),
    bitolaEmBytes(p.bitola),
    (TIPOS_DE_TRILHO.indexOf(p.tipo) << 1) | (p.oQue === 'boca' ? 1 : 0),
  ]
  const [as, ds, ps] = [
    tiras.slice(0, TETO_DE_TIRAS).map(daTira).sort(porConteudo),
    dormentes.slice(0, TETO_DE_DORMENTES).map(doDormente).sort(porConteudo),
    portais.slice(0, TETO_DE_PORTAIS).map(doPortal).sort(porConteudo),
  ]
  return { id: `${coluna},${linha}`, p: gravarBits(Uint8Array.from([as.length, ds.length >> 8, ds.length & 255, ps.length, 0, ...as.flat(), ...ds.flat(), ...ps.flat()])) }
}

function ler(bloco: BlocoDeTrilhos, grid: number): PecasDoBloco {
  const lugar = lugarDoBloco(bloco.id)
  if (lugar === null) return VAZIO
  let cru: string
  try {
    cru = atob(bloco.p)
  } catch {
    return VAZIO
  }
  if (cru.length < BYTES_DO_COMECO) return VAZIO
  const byte = (i: number): number => cru.charCodeAt(i)
  const [x0, y0] = [origem(lugar[0], grid), origem(lugar[1], grid)]
  const passo = grid / FRACAO_DA_CASA
  const xEm = (i: number): number => x0 + ((byte(i) << 4) | (byte(i + 1) >> 4)) * passo
  const yEm = (i: number): number => y0 + (((byte(i + 1) & 15) << 8) | byte(i + 2)) * passo
  const angEm = (i: number): number => (((byte(i) << 8) | byte(i + 1)) / 65536) * VOLTA
  const quantosDormentes = (byte(1) << 8) | byte(2)
  const pecas: PecasDoBloco = { tiras: [], dormentes: [], portais: [] }
  let i = BYTES_DO_COMECO
  for (let k = 0; k < byte(0); k += 1) {
    if (i + BYTES_DA_TIRA > cru.length || i + BYTES_DA_TIRA + byte(i + 2) * 3 > cru.length) return VAZIO
    const tipo = TIPOS_DE_TRILHO.at(byte(i) >> 2)
    const xy: number[] = []
    for (let j = 0; j < byte(i + 2); j += 1) xy.push(xEm(i + BYTES_DA_TIRA + j * 3), yEm(i + BYTES_DA_TIRA + j * 3))
    // Tipo de um app mais novo, ou bitola sem sentido: a tira fica de fora, e o resto do bloco vale.
    if (tipo !== undefined && xy.length >= 4 && byte(i + 1) >= BITOLA.minima * FRACAO_DA_BITOLA)
      pecas.tiras.push({ tipo, bitola: byte(i + 1) / FRACAO_DA_BITOLA, jeito: JEITOS.at(byte(i) & 3) ?? null, xy, angDe: angEm(i + 3), angAte: angEm(i + 5) })
    i += BYTES_DA_TIRA + byte(i + 2) * 3
  }
  if (i + quantosDormentes * BYTES_DO_DORMENTE + byte(3) * BYTES_DO_PORTAL !== cru.length) return VAZIO
  for (let k = 0; k < quantosDormentes; k += 1, i += BYTES_DO_DORMENTE) {
    const tipo = TIPOS_DE_TRILHO.at(byte(i + 5) >> 1)
    if (tipo !== undefined) pecas.dormentes.push({ x: xEm(i), y: yEm(i), ang: (byte(i + 3) / 256) * Math.PI, comp: byte(i + 4) / FRACAO_DO_COMPRIMENTO, tipo, ponte: (byte(i + 5) & 1) === 1 })
  }
  for (let k = 0; k < byte(3); k += 1, i += BYTES_DO_PORTAL) {
    const tipo = TIPOS_DE_TRILHO.at(byte(i + 6) >> 1)
    if (tipo !== undefined) pecas.portais.push({ oQue: (byte(i + 6) & 1) === 1 ? 'boca' : 'cabeceira', x: xEm(i), y: yEm(i), ang: angEm(i + 3), bitola: byte(i + 5) / FRACAO_DA_BITOLA, tipo })
  }
  return pecas
}

const abertos = new WeakMap<BlocoDeTrilhos, { grid: number; pecas: PecasDoBloco }>()

/** O bloco aberto, uma vez por bloco: o recorte lê os mesmos a cada passo de cada jogadora. Torto = vazio. */
export function lerBlocoDeTrilhos(bloco: BlocoDeTrilhos, grid: number): PecasDoBloco {
  const antes = abertos.get(bloco)
  if (antes !== undefined && antes.grid === grid) return antes.pecas
  const pecas = ler(bloco, grid)
  abertos.set(bloco, { grid, pecas })
  return pecas
}
