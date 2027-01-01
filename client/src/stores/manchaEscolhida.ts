/**
 * A MANCHA PINTADA ESCOLHIDA (01/01/2027): a textura, a neblina, o clima ou o gás que o mestre pegou, uma de cada vez. O mapa, a barrinha e o teclado
 * falam com ela por estas funções. Não entra no arquivo nem no que a jogadora recebe.
 */
import { create } from 'zustand'
import { EMPTY_SELECTION } from '../lib/selectionModel'
import { COR_PADRAO_DO_GAS } from '../regras/gas'
import { DE_CIMA_PARA_BAIXO, manchasEm, mesmaMancha, type Mancha, type ManchaPintada, type OndeHaMancha } from '../regras/manchas/achar'
import { apagarMancha, copiarMancha, efeitoDaMancha, levarMancha, mudarMancha, type EfeitoDaMancha, type ManchaMexida, type MudaNaMancha } from '../regras/manchas/mexer'
import type { MapData, RegionPoint } from '../types/map'
import { useFerramentaDoAbismo } from './ferramentaDoAbismo'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

export interface ManchaEscolhida {
  readonly mancha: Mancha | null
  /** Quanto ela já andou na mão, em px do mapa. `null` = parada. */
  readonly andou: { readonly x: number; readonly y: number } | null
  /** Com a ferramenta na mão, o clique escolhe em vez de pintar: o "Escolher" do painel. */
  readonly escolhendo: boolean
  /** As escolhas do Trocar estão abertas embaixo da barrinha. */
  readonly trocando: boolean
}

export const useManchaEscolhida = create<ManchaEscolhida>(() => ({ mancha: null, andou: null, escolhendo: false, trocando: false }))

const DA_FERRAMENTA: Readonly<Record<string, readonly OndeHaMancha[]>> = {
  select: DE_CIMA_PARA_BAIXO,
  texturas: ['texturas'],
  neblina: ['ambientePintado', 'neblinaPintada'],
  gas: ['gas'],
  penhasco: ['penhascos'],
  abismo: ['abismoPintado'],
  barranco: ['areaAlta'],
}
/** As manchas que a ferramenta na mão pega; `undefined` = nenhuma. */
export const manchasDaFerramenta = (ferramenta: string): readonly OndeHaMancha[] | undefined => DA_FERRAMENTA[ferramenta]
/** Com uma delas na mão, o clique pinta; o painel das que não têm outro jeito de escolher ganha o "Escolher". */
export const pintaMancha = (ferramenta: string): boolean => ferramenta !== 'select' && ferramenta in DA_FERRAMENTA
/** No Contornar do Abismo e no Risco do Barranco, o clique já escolhe: a mancha escolhida vai com a mão ali também. */
export function escolheNoClique(ferramenta: string): boolean {
  return (ferramenta === 'abismo' && useFerramentaDoAbismo.getState().modo !== 'pincel') || (ferramenta === 'barranco' && useMapStore.getState().barrancoModo === 'risco')
}

export const NOME_DO_EFEITO: Readonly<Record<EfeitoDaMancha, string>> = { neblina: 'Neblina', chuva: 'Chuva', brasas: 'Brasas', neve: 'Neve', folhas: 'Folhas e cinzas', fumaca: 'Fumaça' }

const NOME_DO_TERRENO: Readonly<Record<Exclude<Mancha, ManchaPintada>['onde'], string>> = { gas: 'Gás', penhascos: 'Penhasco', abismoPintado: 'Abismo', areaAlta: 'Parte alta' }

export function nomeDaMancha(map: MapData, m: Mancha): string {
  if (!('ids' in m)) return NOME_DO_TERRENO[m.onde]
  const efeito = efeitoDaMancha(map, m)
  return efeito === null ? 'Textura' : NOME_DO_EFEITO[efeito]
}

export function largarMancha(): void {
  const { mancha, andou, trocando } = useManchaEscolhida.getState()
  if (mancha !== null || andou !== null || trocando) useManchaEscolhida.setState({ mancha: null, andou: null, trocando: false })
}

/** O Esc com as escolhas do Trocar abertas: fecha só elas. `false` = não havia o que fechar. */
export function fecharAsEscolhas(): boolean {
  if (!useManchaEscolhida.getState().trocando) return false
  useManchaEscolhida.setState({ trocando: false })
  return true
}

/** Escolher a mancha solta o que mais estava escolhido. */
export function escolherMancha(mancha: Mancha): void {
  const mapa = useMapStore.getState()
  if (mapa.selection.length > 0) mapa.setSelection(EMPTY_SELECTION)
  if (mapa.selectedPinId !== null) mapa.setSelectedPin(null)
  if (mapa.selectedConcealZoneId !== null) mapa.setSelectedConcealZone(null)
  useManchaEscolhida.setState({ mancha, andou: null, trocando: false })
}

/** As manchas deste ponto que a ferramenta na mão pega, a de cima primeiro. */
export function manchasNoDedo(p: RegionPoint): readonly Mancha[] {
  const { map, pisoAtivo, activeTool } = useMapStore.getState()
  const quais = manchasDaFerramenta(activeTool)
  return quais === undefined ? [] : manchasEm(map, pisoAtivo, p, quais)
}

/** A escolhida está debaixo do dedo? */
export function dedoNaEscolhida(p: RegionPoint): boolean {
  const { mancha } = useManchaEscolhida.getState()
  const { map, pisoAtivo } = useMapStore.getState()
  return mancha !== null && manchasNoDedo(p).some((m) => mesmaMancha(mancha, m, map, pisoAtivo))
}

/** O clique num ponto: a de cima; de novo no mesmo lugar, a de baixo, e depois da última a de cima outra vez. `false` = ali não há mancha. */
export function clicarNaMancha(p: RegionPoint): boolean {
  const { map, pisoAtivo } = useMapStore.getState()
  const aqui = manchasNoDedo(p)
  if (aqui.length === 0) {
    largarMancha()
    return false
  }
  const { mancha } = useManchaEscolhida.getState()
  const qual = mancha === null ? -1 : aqui.findIndex((m) => mesmaMancha(mancha, m, map, pisoAtivo))
  escolherMancha(aqui[(qual + 1) % aqui.length])
  return true
}

/** O que ficou escolhido depois da conta, e o aviso dela. `true` = fez. */
function concluir(feito: ManchaMexida | null): boolean {
  useManchaEscolhida.setState({ andou: null })
  if (feito === null) return false
  if (feito.aviso !== null) useToastStore.getState().push('info', feito.aviso)
  if (feito.mancha !== useManchaEscolhida.getState().mancha) useManchaEscolhida.setState({ mancha: feito.mancha })
  return feito.aviso === null
}

const novoId = (): string => crypto.randomUUID()

function naEscolhida(conta: (map: MapData, piso: number, mancha: Mancha) => ManchaMexida, juntar?: string): boolean {
  const { mancha } = useManchaEscolhida.getState()
  if (mancha === null) return false
  const quem = mancha.onde === 'gas' ? mancha.gas : mancha.onde === 'penhascos' ? mancha.id : 'ids' in mancha ? mancha.ids[0] : `${mancha.onde}-${mancha.semente.join()}`
  return concluir(useMapStore.getState().naMancha(mancha.onde, (map, piso) => conta(map, piso, mancha), juntar === undefined ? undefined : `mancha-${quem}-${juntar}`))
}

export const mudarAMancha = (muda: MudaNaMancha, juntar?: string): boolean => naEscolhida((map, piso, m) => mudarMancha(map, piso, m, muda, COR_PADRAO_DO_GAS, novoId), juntar)
export const andarComAMancha = (dx: number, dy: number): boolean => naEscolhida((map, piso, m) => levarMancha(map, piso, m, dx, dy))
export const copiarAMancha = (): boolean => naEscolhida((map, piso, m) => copiarMancha(map, piso, m, novoId))

/** `true` = havia mancha escolhida. */
export function apagarAMancha(): boolean {
  const { mancha } = useManchaEscolhida.getState()
  if (mancha === null) return false
  const nome = nomeDaMancha(useMapStore.getState().map, mancha)
  if (naEscolhida(apagarMancha)) {
    largarMancha()
    useToastStore.getState().push('info', `${nome} fora do mapa. Ctrl+Z traz de volta.`)
  }
  return true
}
