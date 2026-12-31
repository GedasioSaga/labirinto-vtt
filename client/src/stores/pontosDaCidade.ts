/**
 * OS PONTOS TURÍSTICOS DA CIDADE (P61): as escolhas do cartão e o gesto que os põe. Desligado, a cidade nasce como sempre. Ligado, eles entram
 * quando a última casa chega, no mesmo passo do desfazer. As escolhas são só da tela: o que fica no mapa são os lugares. O ponto em que o
 * mestre mexeu só sai com a palavra dele.
 */
import { create } from 'zustand'
import { casasEmTexto, pontosEmTexto } from '../regras/cidade/emTexto'
import { camadasPresas, oQuePrende } from '../regras/lugares/cadeado'
import { temAMaoDoMestre } from '../regras/lugares/montar'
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

/** Os pontos da cidade em que o mestre mexeu, ou que ele renomeou: trocar por outros apagaria isso. */
export const pontosComAMaoDele = (map: MapData): string[] => (map.lugares ?? []).filter((l) => l.daCidade === true && temAMaoDoMestre(map, l)).map((l) => l.id)

const NENHUM_COUBE = 'Não achei terreno livre para nenhum ponto turístico nesta cidade.'

/** Troca os pontos da cidade por outros, menos os de `ficam`. Devolve o que aconteceu, para o cartão e o aviso. */
export function porOsPontos(semente: number, { noPasso, ficam }: { readonly noPasso?: readonly MapData[]; readonly ficam?: ReadonlySet<string> } = {}): string {
  const { quantos, quais } = usePontosDaCidade.getState()
  const { map } = useMapStore.getState()
  if (camadasPresas(map).length > 0) return oQuePrende()
  const zona = cidadeDaCena(useAdventureStore.getState().adventure?.populacao, cenaAbertaDaVida(), map)?.zonas.find((z) => z.uso === 'parque')?.id
  const { map: feito, pedidos, postos, abriram, semMar } = comOsPontosNaCidade(map, { quantos, quais, semente, ...(zona === undefined ? {} : { zona }), ...(ficam === undefined ? {} : { ficam }) }, () => crypto.randomUUID())
  const semPraia = semMar ? ' A praia só entra em cidade com mar.' : ''
  if (feito === map) return `${NENHUM_COUBE}${semPraia}`
  if (!useMapStore.getState().mudarNaObra(() => feito, noPasso)) return oQuePrende()
  if (postos === 0) return `${NENHUM_COUBE}${semPraia}`
  const entraram = postos < pedidos ? `${postos === 1 ? 'Coube' : 'Couberam'} ${pontosEmTexto(postos)} dos ${pedidos} pedidos.` : `${pontosEmTexto(postos)} na cidade.`
  const casas = abriram === 0 ? '' : ` ${casasEmTexto(abriram)} ${abriram === 1 ? 'deu' : 'deram'} lugar a eles, e ${abriram === 1 ? 'volta' : 'voltam'} se você os tirar.`
  return `${entraram}${casas}${semPraia}`
}

/** A última casa chegou: com a chave ligada, os pontos entram no passo dela. */
export function pontosDaCidadeNova(passo: readonly MapData[]): void {
  const { map } = useMapStore.getState()
  const semente = map.cidade?.pronta?.semente
  if (!usePontosDaCidade.getState().ligado || semente === undefined) return
  // Os que sobraram são de outra cidade, ao lado da que nasceu: neles, a mão do mestre fica.
  useToastStore.getState().push('info', porOsPontos(semente, { noPasso: passo, ficam: new Set(pontosComAMaoDele(map)) }), undefined, { chave: 'cidade-pontos' })
}
