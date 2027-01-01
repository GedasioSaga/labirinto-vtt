/**
 * A PLANTA OU PEDRA ESCOLHIDA no relevo e na caverna (01/01/2027). A que nasceu da conta mora aqui enquanto o mestre não mexe nela; mexeu, ela vira um
 * carimbo do mapa e a escolha passa a ser a de sempre (`mapStore.selection`). O mapa, a barrinha e o teclado falam com ela por estas funções.
 */
import { create } from 'zustand'
import { comCarimbos, carimboPorId, novoIdDeCarimbo } from '../lib/carimbos'
import { EMPTY_SELECTION, selectionOfItem } from '../lib/selectionModel'
import { aOutra, comoCarimbo, copiarSolta, mexerNaNatural, mexerNoCarimbo, nomeDaPlanta, semANatural, type MudaNaSolta, type SoltaMexida, type SoltaNatural } from '../regras/soltas/noMapa'
import type { Carimbo } from '../types/map'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

export interface SoltaEscolhida {
  /** A que ainda é da conta. */
  readonly natural: SoltaNatural | null
  /** Quanto ela já andou na mão, em px do mapa. `null` = parada. */
  readonly andou: { readonly x: number; readonly y: number } | null
}

export const useSoltaEscolhida = create<SoltaEscolhida>(() => ({ natural: null, andou: null }))

type DoMapa = Pick<ReturnType<typeof useMapStore.getState>, 'map' | 'selection' | 'activeTool'>

/** Com estas ferramentas na mão, a planta escolhida responde. */
export const FERRAMENTAS_DA_SOLTA: ReadonlySet<string> = new Set(['select', 'relevo', 'caverna'])

/** A que já é do mestre, escolhida sozinha. */
export function carimboEscolhido({ map, selection, activeTool }: DoMapa): Carimbo | null {
  if (!FERRAMENTAS_DA_SOLTA.has(activeTool) || selection.length !== 1 || selection[0].kind !== 'carimbo') return null
  const c = carimboPorId(map.carimbos, selection[0].id)
  return c === undefined || c.locked === true || nomeDaPlanta(c.tipo) === null ? null : c
}

export function soltaNaMao(): SoltaNatural | Carimbo | null {
  return useSoltaEscolhida.getState().natural ?? carimboEscolhido(useMapStore.getState())
}

export function largarSolta(): void {
  const { natural, andou } = useSoltaEscolhida.getState()
  if (natural !== null || andou !== null) useSoltaEscolhida.setState({ natural: null, andou: null })
}

/** Escolher a planta solta o que mais estava escolhido. */
export function escolherNatural(natural: SoltaNatural): void {
  const mapa = useMapStore.getState()
  if (mapa.selection.length > 0) mapa.setSelection(EMPTY_SELECTION)
  if (mapa.selectedPinId !== null) mapa.setSelectedPin(null)
  if (mapa.selectedConcealZoneId !== null) mapa.setSelectedConcealZone(null)
  useSoltaEscolhida.setState({ natural, andou: null })
}

export const escolherCarimbo = (id: string): void => {
  largarSolta()
  useMapStore.getState().setSelection(selectionOfItem({ kind: 'carimbo', id }))
}

/** O que ficou escolhido depois da conta, e o aviso dela. */
function concluir(feito: SoltaMexida | null): boolean {
  useSoltaEscolhida.setState({ andou: null })
  if (feito === null) return false
  if (feito.aviso !== null) useToastStore.getState().push('info', feito.aviso)
  if (feito.id !== null) escolherCarimbo(feito.id)
  return feito.aviso === null
}

export function mudarSolta(muda: MudaNaSolta, juntar?: string): boolean {
  const qual = soltaNaMao()
  if (qual === null) return false
  const { naSolta } = useMapStore.getState()
  if ('marca' in qual) return concluir(naSolta((map, piso) => mexerNaNatural(map, piso, qual, muda, novoIdDeCarimbo())))
  return concluir(naSolta((map) => mexerNoCarimbo(map, qual.id, muda), juntar === undefined ? undefined : `solta-${qual.id}-${juntar}`))
}

/** O meio dela agora, em px do mapa. */
export function meioDaSolta(qual: SoltaNatural | Carimbo): { readonly x: number; readonly y: number } {
  return 'marca' in qual ? { x: qual.x * qual.grade, y: qual.y * qual.grade } : { x: qual.x, y: qual.y }
}

export function andarComASolta(x: number, y: number): boolean {
  const qual = soltaNaMao()
  if (qual === null) return false
  const meio = meioDaSolta(qual)
  return mudarSolta({ para: { x: meio.x + x, y: meio.y + y } })
}

export function trocarSolta(): boolean {
  const qual = soltaNaMao()
  return qual !== null && mudarSolta({ tipo: aOutra(qual.tipo) })
}

export function copiarASolta(): boolean {
  const qual = soltaNaMao()
  return qual !== null && concluir(useMapStore.getState().naSolta((map, piso) => copiarSolta(map, piso, qual, novoIdDeCarimbo())))
}

export function apagarSolta(): boolean {
  const qual = soltaNaMao()
  if (qual === null) return false
  const saiu = useMapStore.getState().naSolta((map, piso) => ({
    map: 'marca' in qual ? semANatural(map, piso, qual) : comCarimbos(map, (map.carimbos ?? []).filter((c) => c.id !== qual.id)), id: null, aviso: null,
  }))
  if (saiu === null) return true
  largarSolta()
  useMapStore.getState().setSelection(EMPTY_SELECTION)
  useToastStore.getState().push('info', `${nomeDaPlanta(qual.tipo) ?? 'Planta'} fora do mapa. Ctrl+Z traz de volta.`)
  return true
}

/** O fantasma dela na mão, para o mapa mostrar. */
export function fantasmaDaSolta(): Carimbo | null {
  const { andou } = useSoltaEscolhida.getState()
  const qual = soltaNaMao()
  if (andou === null || qual === null) return null
  const c = 'marca' in qual ? comoCarimbo(qual, useMapStore.getState().pisoAtivo, 'solta-na-mao') : { ...qual, id: 'solta-na-mao' }
  return { ...c, x: c.x + andou.x, y: c.y + andou.y }
}
