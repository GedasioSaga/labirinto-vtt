/**
 * ONDE A IMAGEM TEM DE MOSTRAR PAREDE NO LUGAR DO QUE ELA DESENHA (23/12/2026, item 27): a porta secreta que o mapa pronto
 * traz pintada, e a parede que atravessa uma zona oculta. Aqui se acha a faixa a tapar, dos dois lados da parede, e o trecho
 * liso da MESMA parede de onde copiar (`remendoDaParede.ts` escolhe o melhor). Só a planta decide, sem olhar a imagem: a ficha
 * da porta (`portaNaImagem.ts`) promete ao mestre com a mesma conta que tapa. Pura; mede em casas.
 *
 * Onde não há parede lisa ao lado (a porta na quina, no fim do corredor, entre duas portas, o vão largo), a faixa daquele lado
 * fica de fora: inventar uma parede chamaria mais atenção.
 */
import type { ConcealZone, MapData, Wall } from '../../types/map'
import { pointInRing } from '../floorContour'
import { soNaImagem } from '../importarMapa/paredesDaImagem'
import { type GradeDeQuartos, gradeDeQuartos, QUARTOS_POR_CASA } from './quartosDeCasa'

/** Até onde a faixa vai para cada lado da parede: pega a porta grossa, a soleira e a sombra pintadas. */
export const FUNDO = 0.5
/** Além de cada ponta: o batente. É também a distância que o trecho copiado guarda de porta, janela e quina. */
const BATENTE = 0.25
/** Duas paredes na mesma reta. */
const NA_RETA = 0.05
/** O mapa pronto aceita a porta até isto fora da linha da parede (`linhasDoUvtt.ts`). */
const PORTA_FORA_DA_RETA = 0.26
/** A parede que encosta pelo outro lado não atravessa a faixa deste. */
const ENCOSTADA = 0.1
/** Até onde se procura parede para copiar, a partir da faixa. */
const ALCANCE = 12
/** O trecho liso cobre a faixa em até três cópias, e nenhuma menor que isto: em mais, a repetição apareceria. */
const COPIAS = 3
const COPIA_MINIMA = 0.5
const PASSO_NA_ZONA = 0.05
/** Encostar na beira não é tocar. */
export const FOLGA = 0.005

type Intervalo = readonly [de: number, ate: number]
type Lado = 1 | -1

interface Reta {
  readonly x: number
  readonly y: number
  readonly ux: number
  readonly uy: number
}

/** Uma parede na medida da reta: `s` ao longo dela, `n` para o lado. */
interface NaReta {
  readonly parede: Wall
  readonly s1: number
  readonly n1: number
  readonly s2: number
  readonly n2: number
}

/** Um lado da faixa, com o trecho da mesma parede de onde ele pode ser copiado. */
export interface LadoDaFaixa {
  /** Para que lado da reta: 1 ou -1. */
  readonly para: Lado
  /** Os quartos por tapar, com o pedaço da reta que cada um ocupa e a distância até ela. */
  readonly quartos: readonly QuartoNaFaixa[]
  /** Os quartos do trecho liso, deste lado e no mesmo cômodo: dizem como é a parede. */
  readonly lisos: readonly QuartoNaFaixa[]
  readonly livres: readonly Intervalo[]
  /** Até onde vai o cômodo: depois da parede que atravessa, o piso já pode ser outro. */
  readonly comodo: Intervalo
}

/** Um pedaço de parede por tapar, com os lados que têm de onde copiar. */
export interface FaixaDaParede {
  readonly rumo: { readonly ux: number; readonly uy: number }
  readonly lados: readonly LadoDaFaixa[]
}

export interface QuartoNaFaixa {
  readonly quarto: number
  readonly de: number
  readonly ate: number
  readonly longe: number
}

/** Uma porta secreta tapada, com os lados que têm parede para pôr por cima dela. */
export interface PortaTapada {
  readonly reta: Reta
  readonly vao: Intervalo
  readonly lados: readonly LadoDaFaixa[]
}

export interface ParedesTapadas {
  readonly faixas: readonly FaixaDaParede[]
  /** 1 = quarto com porta secreta desenhada, e com parede para copiar por cima. */
  readonly daPorta: Uint8Array
  /** 1 = quarto de parede lisa, dos que servem para copiar. */
  readonly lisos: Uint8Array
  /** De cada porta secreta: em quantos lados a imagem continua a mostrá-la. */
  readonly aMostra: ReadonlyMap<string, 0 | 1 | 2>
  readonly portas: ReadonlyMap<string, PortaTapada>
}

const emOrdem = (a: number, b: number): Intervalo => (a <= b ? [a, b] : [b, a])
const cruzam = ([a, b]: Intervalo, [c, d]: Intervalo): boolean => a < d - FOLGA && c < b - FOLGA
const alargado = ([de, ate]: Intervalo, folga: number): Intervalo => [de - folga, ate + folga]

function juntos(intervalos: readonly Intervalo[]): Intervalo[] {
  const saida: [number, number][] = []
  for (const [de, ate] of [...intervalos].sort((a, b) => a[0] - b[0])) {
    const ultimo = saida[saida.length - 1]
    if (ultimo !== undefined && de <= ultimo[1] + NA_RETA) ultimo[1] = Math.max(ultimo[1], ate)
    else saida.push([de, ate])
  }
  return saida
}

/** O que sobra dos intervalos sem os ocupados. */
function semOcupados(intervalos: readonly Intervalo[], ocupados: readonly Intervalo[]): Intervalo[] {
  let sobra = [...intervalos]
  for (const [de, ate] of ocupados) {
    sobra = sobra.flatMap(([a, b]): Intervalo[] => (ate <= a || de >= b ? [[a, b]] : [...(de > a ? [[a, de] as const] : []), ...(ate < b ? [[ate, b] as const] : [])])) // as const: pares de dois números
  }
  return sobra
}

/** A parede invisível do mestre não está na imagem; a do mapa pronto nasce invisível porque a imagem já a pinta. */
const estaNaImagem = (parede: Wall): boolean => parede.hidden !== true || soNaImagem(parede)
const ehPassagem = (parede: Wall): boolean => parede.door !== null || parede.janela === true

function retaDe({ x1, y1, x2, y2 }: Wall, grid: number): Reta | null {
  const comprimento = Math.hypot(x2 - x1, y2 - y1)
  return comprimento === 0 ? null : { x: x1 / grid, y: y1 / grid, ux: (x2 - x1) / comprimento, uy: (y2 - y1) / comprimento }
}

const aoLongo = ({ x, y, ux, uy }: Reta, px: number, py: number): number => (px - x) * ux + (py - y) * uy
const paraOLado = ({ x, y, ux, uy }: Reta, px: number, py: number): number => (py - y) * ux - (px - x) * uy

function naReta(reta: Reta, parede: Wall, grid: number): NaReta {
  const [x1, y1, x2, y2] = [parede.x1, parede.y1, parede.x2, parede.y2].map((v) => v / grid)
  return { parede, s1: aoLongo(reta, x1, y1), n1: paraOLado(reta, x1, y1), s2: aoLongo(reta, x2, y2), n2: paraOLado(reta, x2, y2) }
}

const pertoDaReta = ({ n1, n2 }: NaReta, folga: number): boolean => Math.abs(n1) <= folga && Math.abs(n2) <= folga

/** O pedaço da reta que esta parede ocupa dentro da faixa deste lado; `null` = passa por fora. */
function trechoNaFaixa({ s1, n1, s2, n2 }: NaReta, lado: Lado): Intervalo | null {
  const [a, b] = [n1 * lado, n2 * lado]
  if (Math.max(a, b) < ENCOSTADA || Math.min(a, b) > FUNDO) return null
  const emQue = (n: number): number => (a === b ? 0 : Math.min(1, Math.max(0, (n - a) / (b - a))))
  const [t1, t2] = a === b ? [0, 1] : [emQue(Math.min(Math.max(a, ENCOSTADA), FUNDO)), emQue(Math.min(Math.max(b, ENCOSTADA), FUNDO))]
  return emOrdem(s1 + (s2 - s1) * t1, s1 + (s2 - s1) * t2)
}

interface LeituraDaReta {
  readonly reta: Reta
  readonly solidas: readonly Intervalo[]
  readonly passagens: readonly { readonly id: string; readonly trecho: Intervalo }[]
  readonly outras: readonly NaReta[]
}

/** O que há na reta e em volta dela. */
function lerReta(reta: Reta, paredes: readonly Wall[], grid: number): LeituraDaReta {
  const solidas: Intervalo[] = []
  const passagens: { id: string; trecho: Intervalo }[] = []
  const outras: NaReta[] = []
  for (const parede of paredes) {
    const lida = naReta(reta, parede, grid)
    if (ehPassagem(parede) && pertoDaReta(lida, PORTA_FORA_DA_RETA)) passagens.push({ id: parede.id, trecho: emOrdem(lida.s1, lida.s2) })
    else if (!ehPassagem(parede) && pertoDaReta(lida, NA_RETA)) solidas.push(emOrdem(lida.s1, lida.s2))
    // O batente que liga a parede à porta posta fora da linha dela não é uma quina.
    else if (!(pertoDaReta(lida, PORTA_FORA_DA_RETA) && Math.abs(lida.s1 - lida.s2) <= NA_RETA)) outras.push(lida)
  }
  return { reta, solidas: juntos(solidas), passagens, outras }
}

/** Os trechos da reta que correm dentro da zona, na faixa deste lado. */
function trechosNaZona(reta: Reta, [de, ate]: Intervalo, lados: readonly number[], zona: ConcealZone, grid: number): Intervalo[] {
  const { x, y, ux, uy } = reta
  const dentro: Intervalo[] = []
  // Só o pedaço da reta que passa pela zona: a parede comprida cruza o mapa todo.
  const naZona = zona.points.map((ponto) => aoLongo(reta, ponto.x / grid, ponto.y / grid))
  const fim = Math.min(ate, Math.max(...naZona))
  for (let s = Math.max(de, Math.min(...naZona)); s <= fim; s += PASSO_NA_ZONA) {
    const toca = lados.some((n) => pointInRing({ x: (x + ux * s - uy * n) * grid, y: (y + uy * s + ux * n) * grid }, zona.points))
    if (toca) dentro.push([s - PASSO_NA_ZONA / 2, s + PASSO_NA_ZONA / 2])
  }
  return juntos(dentro)
}

/** Os quartos que uma faixa toca, dos dois lados da reta. */
function quartosNaFaixa(reta: Reta, [de, ate]: Intervalo, { colunas, linhas }: GradeDeQuartos): QuartoNaFaixa[] {
  const { x, y, ux, uy } = reta
  const pontas = [de, ate].flatMap((s) => [-FUNDO, FUNDO].map((n) => ({ x: (x + ux * s - uy * n) * QUARTOS_POR_CASA, y: (y + uy * s + ux * n) * QUARTOS_POR_CASA })))
  const [xs, ys] = [pontas.map((p) => p.x), pontas.map((p) => p.y)]
  /** Metade do que o quarto ocupa, tanto ao longo da reta quanto para o lado dela. */
  const meio = (Math.abs(ux) + Math.abs(uy)) / (2 * QUARTOS_POR_CASA)
  const saida: QuartoNaFaixa[] = []
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l < Math.min(linhas, Math.ceil(Math.max(...ys))); l += 1) {
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c < Math.min(colunas, Math.ceil(Math.max(...xs))); c += 1) {
      const [cx, cy] = [(c + 0.5) / QUARTOS_POR_CASA, (l + 0.5) / QUARTOS_POR_CASA]
      const [s, longe] = [aoLongo(reta, cx, cy), paraOLado(reta, cx, cy)]
      if (cruzam([s - meio, s + meio], [de, ate]) && cruzam([longe - meio, longe + meio], [-FUNDO, FUNDO])) saida.push({ quarto: l * colunas + c, de: s - meio, ate: s + meio, longe })
    }
  }
  return saida
}

const LADOS = [1, -1] as const // as const: os dois lados são literais
const ladoDo = ({ longe }: QuartoNaFaixa): Lado => (longe >= 0 ? 1 : -1)
const daReta = ({ longe }: QuartoNaFaixa, { ux, uy }: Reta): boolean => Math.abs(longe) < (Math.abs(ux) + Math.abs(uy)) / (2 * QUARTOS_POR_CASA) - FOLGA
const cabeEm = (intervalos: readonly Intervalo[], comprimento: number): boolean =>
  Math.max(0, ...intervalos.map(([de, ate]) => ate - de)) + FOLGA >= Math.max(COPIA_MINIMA, comprimento / COPIAS)

/** De onde copiar a faixa deste lado; `null` = não há parede lisa que baste. */
function livresDoLado(leitura: LeituraDaReta, faixa: Intervalo, lado: Lado, zonas: readonly ConcealZone[], grid: number): Pick<LadoDaFaixa, 'livres' | 'comodo'> | null {
  const { reta, solidas, passagens, outras } = leitura
  const corrida = juntos([...solidas, ...passagens.map(({ trecho }) => trecho)]).find(([de, ate]) => de <= faixa[0] + NA_RETA && ate >= faixa[1] - NA_RETA)
  if (corrida === undefined) return null
  const atravessam = outras.map((outra) => trechoNaFaixa(outra, lado)).filter((trecho) => trecho !== null)
  if (atravessam.some((trecho) => cruzam(alargado(trecho, ENCOSTADA), faixa))) return null
  const perto: Intervalo = [Math.max(corrida[0] + BATENTE, faixa[0] - ALCANCE), Math.min(corrida[1] - BATENTE, faixa[1] + ALCANCE)]
  const nasZonas = zonas.flatMap((zona) => trechosNaZona(reta, perto, [0, (FUNDO / 2) * lado, (FUNDO - FOLGA) * lado], zona, grid))
  const ocupados = [faixa, ...[...passagens.map(({ trecho }) => trecho), ...nasZonas, ...atravessam].map((trecho) => alargado(trecho, BATENTE))]
  const livres = semOcupados(solidas.flatMap(([de, ate]): Intervalo[] => (Math.max(de, perto[0]) < Math.min(ate, perto[1]) ? [[Math.max(de, perto[0]), Math.min(ate, perto[1])]] : [])), ocupados)
  const antes = Math.max(-Infinity, ...atravessam.filter(([, ate]) => ate <= faixa[0]).map(([, ate]) => ate))
  const depois = Math.min(Infinity, ...atravessam.filter(([de]) => de >= faixa[1]).map(([de]) => de))
  return cabeEm(livres, faixa[1] - faixa[0]) ? { livres, comodo: [antes, depois] } : null
}

/** A reta da parede em que a porta está: a do pedaço liso mais perto dela, que ela pode estar um pouco fora da linha. */
function retaDaPorta(porta: Wall, paredes: readonly Wall[], grid: number): Reta | null {
  const daPorta = retaDe(porta, grid)
  if (daPorta === null) return null
  const largura = Math.hypot(porta.x2 - porta.x1, porta.y2 - porta.y1) / grid
  let melhor: { vao: number; comprimento: number; parede: Wall } | null = null
  for (const parede of paredes) {
    if (ehPassagem(parede)) continue
    const lida = naReta(daPorta, parede, grid)
    const comprimento = Math.abs(lida.s2 - lida.s1)
    // Só a que corre junto: o batente, atravessado, também está perto.
    if (!pertoDaReta(lida, PORTA_FORA_DA_RETA) || comprimento <= NA_RETA || Math.abs(lida.n1 - lida.n2) > comprimento * NA_RETA) continue
    const [de, ate] = emOrdem(lida.s1, lida.s2)
    const vao = Math.max(0, de - largura, -ate)
    if (melhor === null || vao < melhor.vao - NA_RETA || (vao < melhor.vao + NA_RETA && comprimento > melhor.comprimento)) melhor = { vao, comprimento, parede }
  }
  return melhor === null ? null : retaDe(melhor.parede, grid)
}

function montar(map: MapaDasParedes): ParedesTapadas {
  const { grid } = map
  const grade = gradeDeQuartos(map)
  const paredes = map.walls.filter(estaNaImagem)
  const zonas = (map.concealZones ?? []).filter((zona) => !zona.revealed && zona.points.length >= 3)
  const faixas: FaixaDaParede[] = []
  const [daPorta, lisos] = [new Uint8Array(grade.colunas * grade.linhas), new Uint8Array(grade.colunas * grade.linhas)]
  const aMostra = new Map<string, 0 | 1 | 2>()
  const portas = new Map<string, PortaTapada>()

  /** Guarda os lados da faixa que têm de onde copiar, e os devolve. */
  const tapar = (leitura: LeituraDaReta, faixa: Intervalo): readonly LadoDaFaixa[] => {
    const { reta } = leitura
    const todos = quartosNaFaixa(reta, faixa, grade)
    const achados = LADOS.map((lado) => ({ lado, achado: livresDoLado(leitura, faixa, lado, zonas, grid) }))
    const lados = achados.flatMap(({ lado, achado }, i): LadoDaFaixa[] => {
      if (achado === null) return []
      // Sem parede para o outro lado, o quarto que a reta corta ao meio vem com este: metade dele se vê daqui.
      const outroFalta = achados[1 - i].achado === null
      const quartos = todos.filter((q) => ladoDo(q) === lado || (outroFalta && daReta(q, reta)))
      const lisosDoLado = achado.livres.flatMap((livre) => quartosNaFaixa(reta, livre, grade).filter((q) => ladoDo(q) === lado && q.de >= livre[0] - FOLGA && q.ate <= livre[1] + FOLGA))
      for (const { quarto } of lisosDoLado) lisos[quarto] = 1
      const [antes, depois] = achado.comodo
      const doComodo = lisosDoLado.filter(({ de, ate }) => de >= antes && ate <= depois)
      return [{ ...achado, para: lado, quartos, lisos: doComodo.length > 0 ? doComodo : lisosDoLado }]
    })
    if (lados.length > 0) faixas.push({ rumo: reta, lados })
    return lados
  }

  for (const porta of map.walls) {
    if (porta.door?.secret !== true) continue
    const reta = retaDaPorta(porta, paredes, grid)
    const leitura = reta === null ? null : lerReta(reta, paredes, grid)
    const vao = leitura?.passagens.find(({ id }) => id === porta.id)?.trecho
    if (leitura === null || vao === undefined) {
      aMostra.set(porta.id, 2)
      continue
    }
    const faixa = alargado(vao, BATENTE)
    const entrePassagens = leitura.passagens.some(({ id, trecho }) => id !== porta.id && cruzam(trecho, faixa))
    const tapados = entrePassagens ? [] : tapar(leitura, faixa)
    for (const { quartos } of tapados) for (const { quarto } of quartos) daPorta[quarto] = 1
    portas.set(porta.id, { reta: leitura.reta, vao, lados: tapados })
    aMostra.set(porta.id, tapados.length === 2 ? 0 : tapados.length === 1 ? 1 : 2)
  }

  for (const zona of zonas) {
    const vistas = new Set<Wall>()
    const [xs, ys] = [zona.points.map((p) => p.x), zona.points.map((p) => p.y)]
    const [oeste, leste, norte, sul] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const encosta = ({ x1, y1, x2, y2 }: Wall): boolean => Math.max(x1, x2) >= oeste && Math.min(x1, x2) <= leste && Math.max(y1, y2) >= norte && Math.min(y1, y2) <= sul
    for (const parede of paredes.filter(encosta)) {
      const reta = ehPassagem(parede) || vistas.has(parede) ? null : retaDe(parede, grid)
      if (reta === null) continue
      const leitura = lerReta(reta, paredes, grid)
      for (const outra of paredes) if (pertoDaReta(naReta(reta, outra, grid), NA_RETA)) vistas.add(outra)
      for (const corrida of juntos([...leitura.solidas, ...leitura.passagens.map(({ trecho }) => trecho)])) {
        // A que termina na zona o recorte também corta ali: no lugar dela vai o chão.
        for (const trecho of trechosNaZona(reta, corrida, [0], zona, grid)) if (trecho[0] > corrida[0] + BATENTE && trecho[1] < corrida[1] - BATENTE) tapar(leitura, alargado(trecho, BATENTE))
      }
    }
  }
  return { faixas, daPorta, lisos, aMostra, portas }
}

type MapaDasParedes = Pick<MapData, 'walls' | 'concealZones' | 'width' | 'height' | 'grid'>

const guardadas = new WeakMap<readonly Wall[], { readonly de: MapaDasParedes; readonly tapadas: ParedesTapadas }>()
const mesmoTamanho = (a: MapaDasParedes, b: MapaDasParedes): boolean => a.grid === b.grid && a.width === b.width && a.height === b.height

/** As faixas de um mapa (já o do piso). A mesma lista de paredes com as mesmas zonas não se mede de novo. */
export function paredesTapadas(map: MapaDasParedes): ParedesTapadas {
  const guardada = guardadas.get(map.walls)
  if (guardada !== undefined && guardada.de.concealZones === map.concealZones && mesmoTamanho(guardada.de, map)) return guardada.tapadas
  const tapadas = montar(map)
  const { walls, concealZones, width, height, grid } = map
  guardadas.set(walls, { de: { walls, concealZones, width, height, grid }, tapadas })
  return tapadas
}
