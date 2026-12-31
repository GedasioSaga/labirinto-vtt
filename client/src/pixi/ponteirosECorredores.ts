/**
 * OS PONTEIROS DO RELÓGIO e OS CORREDORES DA PISTA (31/12/2026): as duas peças do mapa que não andam sozinhas. O ponteiro vai até a hora da cena e
 * para; o corredor segue os nós da largada, os mesmos na tela do mestre e na página da jogadora. Só contas: quem põe a peça no lugar é o
 * `pecasQueMexem.ts`.
 */
import { corridaDoObjeto, corridaNaTela, posicaoPelosNos, SEGUNDOS_A_FRENTE } from '../regras/corrida/corrida'
import { anguloDoPonteiro, horaNaViagem, VIAGEM_DO_PONTEIRO_MS, type QualPonteiro } from '../regras/relogio'
import type { Prop } from '../types/map'
import type { CorridaNaTela } from '../types/mapa/corrida'
import { horaDaCena } from './horaDaCena'

// ---------- os ponteiros ----------

export interface HoraNoMostrador {
  readonly de: number
  readonly para: number
  readonly desde: number
}

/** A hora que o relógio desta peça marca: a que o mestre prendeu nela, ou a da cena. */
export const horaDaPeca = (prop: Pick<Prop, 'relogio'>): number => prop.relogio?.hora ?? horaDaCena()

/** Hora nova: a viagem sai de onde os ponteiros estão agora. A primeira não viaja: o relógio já nasce certo. */
export function levarAHora(antes: HoraNoMostrador | null, para: number, agora: number): HoraNoMostrador {
  if (antes === null) return { de: para, para, desde: Number.NEGATIVE_INFINITY }
  return antes.para === para ? antes : { de: horaNaViagem(antes.de, antes.para, agora - antes.desde), para, desde: agora }
}

export const aindaViaja = ({ desde }: HoraNoMostrador, agora: number): boolean => agora - desde < VIAGEM_DO_PONTEIRO_MS

/** O giro do ponteiro, em radianos, a partir de como ele foi desenhado. */
export function giroDoPonteiro({ de, para, desde }: HoraNoMostrador, ponteiro: { readonly qual: QualPonteiro; readonly repouso: number }, agora: number, parada: boolean): number {
  const hora = parada ? para : horaNaViagem(de, para, agora - desde)
  return ((anguloDoPonteiro(hora, ponteiro.qual) - ponteiro.repouso) * Math.PI) / 180
}

// ---------- os corredores ----------

/** A corrida como esta tela a conta: o trecho de agora, o que já chegou para depois, e o instante da largada no relógio dela. */
export interface CorridaNoPalco {
  readonly animais: number
  trecho: CorridaNaTela | null
  seguinte: CorridaNaTela | null
  largouEm: number
}

/** Atrasada ou adiantada mais que isto do trecho que chegou, a tela acerta o relógio dela por ele. */
const DESACERTO_MS = 2800

/** O trecho que a peça traz: na página da jogadora, o que veio pela sala; na tela do mestre, a mesma conta. */
function trechoDaPeca({ corrida, largada, corridaNaTela: naTela }: Pick<Prop, 'corrida' | 'largada' | 'corridaNaTela'>): CorridaNaTela | null {
  return naTela ?? (largada === undefined ? null : corridaNaTela(corridaDoObjeto(corrida), largada))
}

/** O trecho novo entra quando o de agora acaba: a rede adianta e atrasa um pouco, e nenhum animal pula por isso. */
export function acertarACorrida(antes: CorridaNoPalco | null, prop: Pick<Prop, 'corrida' | 'largada' | 'corridaNaTela'>, agora: number, parada: boolean): CorridaNoPalco {
  const novo = trechoDaPeca(prop)
  const animais = novo?.animais ?? corridaDoObjeto(prop.corrida).animais
  if (novo === null) return { animais, trecho: null, seguinte: null, largouEm: 0 }
  const deAgora = antes?.trecho ?? null
  if (antes === null || deAgora === null || deAgora.n !== novo.n || parada) return { animais, trecho: novo, seguinte: null, largouEm: agora - novo.andadoMs }
  const ultimo = antes.seguinte ?? deAgora
  if (ultimo.andadoMs === novo.andadoMs) return antes
  if (Math.abs(agora - antes.largouEm - novo.andadoMs) > DESACERTO_MS) return { animais, trecho: novo, seguinte: null, largouEm: agora - novo.andadoMs }
  return { ...antes, animais, trecho: deAgora, seguinte: novo }
}

const chegaram = ({ nos }: CorridaNaTela): boolean => nos.every((dele) => dele[dele.length - 1] === dele[0])

/** Alguém ainda anda? Parada, a pista não pede quadro. */
export function aindaCorre(corrida: CorridaNoPalco, agora: number): boolean {
  const { trecho, seguinte, largouEm } = corrida
  if (trecho === null) return false
  return seguinte !== null || (!chegaram(trecho) && agora - largouEm - trecho.andadoMs < SEGUNDOS_A_FRENTE * 1000)
}

/** As voltas que o animal `i` já deu; 0 = no box. */
export function voltasNaTela(corrida: CorridaNoPalco, i: number, agora: number, parada: boolean): number {
  const { seguinte, largouEm } = corrida
  if (seguinte !== null && (parada || agora - largouEm >= seguinte.andadoMs)) {
    corrida.trecho = seguinte
    corrida.seguinte = null
  }
  const { trecho } = corrida
  if (trecho === null) return 0
  return posicaoPelosNos(trecho, i, parada ? 0 : agora - largouEm - trecho.andadoMs)
}
