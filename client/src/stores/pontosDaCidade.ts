/**
 * OS PONTOS TURÍSTICOS DA CIDADE (P61): as escolhas do cartão e o gesto que os põe. Desligado, a cidade nasce como sempre. Ligado, eles entram
 * quando a última casa chega, no mesmo passo do desfazer. As escolhas são só da tela: o que fica no mapa são os lugares.
 */
import { create } from 'zustand'
import { comOsPontosNaCidade } from '../regras/lugares/naCidade'
import { cidadeDaCena } from '../regras/populacao/quemE'
import type { MapData } from '../types/map'
import { TIPOS_DE_LUGAR, type TipoDeLugar } from '../types/mapa/lugares'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'
import { cenaAbertaDaVida } from './vidaStore'

interface PontosDaCidade {
  readonly ligado: boolean
  /** `null` = o tamanho da cidade decide. */
  readonly quantos: number | null
  readonly quais: readonly TipoDeLugar[]
  readonly mudar: (muda: Partial<Pick<PontosDaCidade, 'ligado' | 'quantos' | 'quais'>>) => void
}

export const usePontosDaCidade = create<PontosDaCidade>()((set) => ({
  ligado: false,
  quantos: null,
  quais: TIPOS_DE_LUGAR,
  mudar: (muda) => set(muda),
}))

/** O que aconteceu, para o cartão e o aviso. */
export function porOsPontos(semente: number, noPasso?: readonly MapData[]): string {
  const { quantos, quais } = usePontosDaCidade.getState()
  const { map } = useMapStore.getState()
  const zona = cidadeDaCena(useAdventureStore.getState().adventure?.populacao, cenaAbertaDaVida(), map)?.zonas.find((z) => z.uso === 'parque')?.id
  const { map: feito, pedidos, postos } = comOsPontosNaCidade(map, { quantos, quais, semente, ...(zona === undefined ? {} : { zona }) }, () => crypto.randomUUID())
  if (feito === map) return 'Não achei terreno livre para nenhum ponto turístico nesta cidade.'
  if (!useMapStore.getState().mudarNaObra(() => feito, noPasso)) return 'O terreno está preso pelo cadeado.'
  if (postos === 0) return 'Não achei terreno livre para nenhum ponto turístico nesta cidade.'
  const quantosEntraram = postos === 1 ? '1 ponto turístico' : `${postos} pontos turísticos`
  return postos < pedidos ? `Couberam ${quantosEntraram} dos ${pedidos} pedidos.` : `${quantosEntraram} na cidade.`
}

/** A última casa chegou: com a chave ligada, os pontos entram no passo dela. */
export function pontosDaCidadeNova(passo: readonly MapData[]): void {
  const semente = useMapStore.getState().map.cidade?.pronta?.semente
  if (!usePontosDaCidade.getState().ligado || semente === undefined) return
  useToastStore.getState().push('info', porOsPontos(semente, passo), undefined, { chave: 'cidade-pontos' })
}
