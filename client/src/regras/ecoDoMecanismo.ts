/**
 * O ECO DO MECANISMO (27/12/2026, `types/mapa/eco.ts`): o que conta como pesado, onde se mexeu e os limites do que o mestre
 * escolhe. Pura: a sessão, o editor, a ficha e a leitura do disco perguntam aqui. Quem vê e quem ouve é
 * `net/sessao/ecoNaSessao.ts`.
 */
import { comportaFechada, ehComporta } from '../lib/agua/comporta'
import type { EfeitoDaAutomacao, MapData, Pin, Prop, RegionPoint, Wall } from '../types/map'
import type { EcoDoMecanismo } from '../types/mapa/eco'
import { noMundoDaPeca, passagemFechada } from './abreEFecha/estado'
import { pecaQueAbre, type RetanguloDaPlanta } from './abreEFecha/tabela'
import { cortarFrase } from './automacao/limites'
import type { PecaDoMapa } from './avisoDeUso'
import { limitarNaFaixa, type Faixa } from './faixa'
import { objetoMudaOMundo } from './mundoQueMuda'

/** Até onde se ouve, em casas: porta fechada custa 4 e parede 8, como no Ruído. PALPITE: 14. */
export const ALCANCE_DO_ECO: Faixa = { minimo: 4, maximo: 30, padrao: 14 }
export const O_QUE_PADRAO = 'Algo pesado se moveu'
export const O_QUE_MAX = 60
/** Quantas coisas um eco mostra, as mais perto primeiro. */
export const COISAS_NO_ECO = 4
/** O que lê quem puxou, sem frase do mestre. */
export const FRASE_DE_SEMPRE = 'Você puxou a alavanca'

/** O segmento que se abre ou se fecha, em px de mundo. */
export type VaoDoEco = readonly [x1: number, y1: number, x2: number, y2: number]

/** Uma coisa pesada que se moveu. O `id` só o mestre lê. */
export interface CoisaPesada {
  tipo: 'porta' | 'objeto'
  id: string
  piso: number
  ponto: RegionPoint
  vao: VaoDoEco
  abriu: boolean
}

type ComEco = Pick<Prop | Pin, 'eco'>

/** O eco que vale nesta peça; `null` = desligado. */
export function ecoLigado({ eco }: ComEco): EcoDoMecanismo | null {
  return eco === undefined || eco.desligado === true ? null : eco
}

/** O eco que vale na peça acionada; `null` = desligado, ou a peça saiu do mapa. */
export function ecoDaPeca(map: Pick<MapData, 'props' | 'pins'>, origem: PecaDoMapa): EcoDoMecanismo | null {
  const lista: readonly (Prop | Pin)[] = origem.tipo === 'objeto' ? map.props : map.pins
  const peca = lista.find(({ id }) => id === origem.id)
  return peca === undefined ? null : ecoLigado(peca)
}

function moveCoisaPesada(efeito: EfeitoDaAutomacao): boolean {
  if (!efeito.ligado) return false
  if (efeito.tipo === 'porta') return efeito.valor === 'abrir' || efeito.valor === 'fechar'
  return efeito.tipo === 'comporta' || efeito.tipo === 'passagem' || efeito.tipo === 'estado'
}

/** A peça mexe em algo que faz eco? O estado conta: uma porta pode obedecer a ele. */
export function temAlvoPesado(peca: Pick<Prop, 'automacao' | 'mudaOMundo'> & Pick<Pin, 'portaLigada'>): boolean {
  return peca.portaLigada !== undefined || peca.mudaOMundo !== undefined || (peca.automacao?.efeitos ?? []).some(moveCoisaPesada)
}

/* ---- o que se moveu ---- */

const meioDoVao = ([x1, y1, x2, y2]: VaoDoEco): RegionPoint => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 })

const dePontos = (a: RegionPoint, b: RegionPoint): VaoDoEco => [a.x, a.y, b.x, b.y]

/** O meio da folha, de lado a lado do caminho por onde se passa. */
function vaoDaFolha({ x0, y0, x1, y1 }: RetanguloDaPlanta, eixo: 'x' | 'y', noMundo: (x: number, y: number) => RegionPoint): VaoDoEco {
  const [meioX, meioY] = [(x0 + x1) / 2, (y0 + y1) / 2]
  return eixo === 'y' ? dePontos(noMundo(x0, meioY), noMundo(x1, meioY)) : dePontos(noMundo(meioX, y0), noMundo(meioX, y1))
}

function portaQueMoveu(era: Wall, agora: Wall): CoisaPesada | null {
  if (era.door === null || agora.door === null || era.door.open === agora.door.open) return null
  const vao: VaoDoEco = [agora.x1, agora.y1, agora.x2, agora.y2]
  return { tipo: 'porta', id: agora.id, piso: agora.piso ?? 0, ponto: meioDoVao(vao), vao, abriu: agora.door.open }
}

function objetoQueMoveu(era: Prop, agora: Prop): CoisaPesada | null {
  if (era.mobilia !== agora.mobilia || era.mobiliaVersao === agora.mobiliaVersao) return null
  const achou = (vao: VaoDoEco, abriu: boolean): CoisaPesada => ({ tipo: 'objeto', id: agora.id, piso: agora.piso ?? 0, ponto: meioDoVao(vao), vao, abriu })
  if (ehComporta(agora)) {
    if (comportaFechada(era) === comportaFechada(agora)) return null
    const noMundo = noMundoDaPeca(agora, 1, 1)
    return achou(dePontos(noMundo(-0.5, 0), noMundo(0.5, 0)), !comportaFechada(agora))
  }
  const peca = pecaQueAbre(agora.mobilia)
  if (peca === undefined || passagemFechada(era) === passagemFechada(agora)) return null
  return achou(vaoDaFolha(peca.folha, peca.eixo, noMundoDaPeca(agora, peca.largura, peca.altura)), !passagemFechada(agora))
}

function moveram<T extends { id: string }>(antes: readonly T[], depois: readonly T[], conta: (era: T, agora: T) => CoisaPesada | null): CoisaPesada[] {
  if (antes === depois) return []
  const deAntes = new Map(antes.map((peca) => [peca.id, peca]))
  return depois.flatMap((agora) => {
    const era = deAntes.get(agora.id)
    const coisa = era === undefined || era === agora ? null : conta(era, agora)
    return coisa === null ? [] : [coisa]
  })
}

/** As portas, comportas, grades, jaulas e portões que abriram ou fecharam entre os dois mapas. Tranca, luz, água e gás não pesam. */
export function oQuePesaMudou(antes: Pick<MapData, 'walls' | 'props'>, depois: Pick<MapData, 'walls' | 'props'>): CoisaPesada[] {
  return [...moveram(antes.walls, depois.walls, portaQueMoveu), ...moveram(antes.props, depois.props, objetoQueMoveu)]
}

/* ---- o que o mestre escolhe e a leitura do disco ---- */

function forcaDoArquivo(valor: unknown): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  const forca = Math.min(1, Math.max(0, valor))
  return forca === 1 ? undefined : forca
}

function textoDoArquivo(valor: unknown, teto?: number): string | undefined {
  return typeof valor === 'string' && valor.trim() !== '' ? cortarFrase(valor, teto) : undefined
}

/**
 * O eco em ordem, do disco ou da ficha: número na faixa, texto no teto, torto fora, e o que é de fábrica fica ausente. O que não é um
 * eco, e o desligado sem nada escrito, é o mapa de antes: `undefined`.
 */
export function lerEco(bruto: unknown): EcoDoMecanismo | undefined {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return undefined
  const cru: { readonly [K in keyof EcoDoMecanismo]?: unknown } = bruto
  const frase = textoDoArquivo(cru.frase)
  const oQue = textoDoArquivo(cru.oQue, O_QUE_MAX)
  const alcance = typeof cru.alcance === 'number' && Number.isFinite(cru.alcance) ? limitarNaFaixa(cru.alcance, ALCANCE_DO_ECO) : ALCANCE_DO_ECO.padrao
  const [poeira, tremor, som] = [forcaDoArquivo(cru.poeira), forcaDoArquivo(cru.tremor), forcaDoArquivo(cru.som)]
  const escolhas: EcoDoMecanismo = {
    ...(cru.semLugar === true ? { semLugar: true as const } : {}),
    ...(cru.semPerto === true ? { semPerto: true as const } : {}),
    ...(frase === undefined ? {} : { frase }),
    ...(alcance === ALCANCE_DO_ECO.padrao ? {} : { alcance }),
    ...(oQue === undefined ? {} : { oQue }),
    ...(poeira === undefined ? {} : { poeira }),
    ...(tremor === undefined ? {} : { tremor }),
    ...(som === undefined ? {} : { som }),
    ...(cru.npcs === true ? { npcs: true as const } : {}),
  }
  if (cru.desligado !== true) return escolhas
  return Object.keys(escolhas).length === 0 ? undefined : { desligado: true, ...escolhas }
}

/** A peça lida do disco; sem o campo, a MESMA referência. */
function pecaComEcoDoArquivo<T extends ComEco>(peca: T, leva: boolean): T {
  if (!('eco' in peca)) return peca
  const { eco: bruto, ...resto } = peca
  const eco = leva ? lerEco(bruto) : undefined
  return { ...resto, ...(eco === undefined ? {} : { eco }) } as T
}

export const objetoComEcoDoArquivo = (prop: Prop): Prop => pecaComEcoDoArquivo(prop, objetoMudaOMundo(prop.mobilia))
export const pinoComEcoDoArquivo = (pin: Pin): Pin => pecaComEcoDoArquivo(pin, pin.kind === 'alavanca')

/** Alguma peça com o campo? O desligado com frase escrita também sobe o formato: o app de antes apagaria a frase. */
export function usaEco({ props, pins }: Pick<MapData, 'props' | 'pins'>): boolean {
  return props.some(({ eco }) => eco !== undefined) || pins.some(({ eco }) => eco !== undefined)
}
