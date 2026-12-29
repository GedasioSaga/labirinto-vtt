/**
 * O QUE FICOU FORA DO MAPA (E08), o lado das stores: o "Ir até" e o "Trazer" da lista do mestre
 * (`components/foraDoMapa/ListaDeFora.tsx`), na cena aberta e na que está fechada.
 *
 * O "Ir até" é vista e seleção do mestre: o mapa não muda e a rede não manda nada.
 */
import { daCamadaTravada } from '../lib/edicaoEmMassa/mudarVarios'
import { caixaDeTodas } from '../lib/foraDoMapa/caixas'
import type { ConjuntoDeFora } from '../lib/foraDoMapa/conjuntos'
import { pecasEscolhidas } from '../lib/foraDoMapa/fora'
import { doEditor, type ItemDeFora } from '../lib/foraDoMapa/semSelecao'
import { chaveDoItem } from '../lib/gruposSalvos'
import { useAdventureStore } from './adventureStore'
import { useFollowStore } from './followStore'
import { avisarDosGasesJuntos, avisarDosQueFicaramFora } from './mapa/fatiaDoForaDoMapa'
import { trazerNoMapa } from './mapa/trazerNoMapa'
import { useMapStore } from './mapStore'

/**
 * Leva a câmera do mestre até o conjunto e o deixa escolhido. Com `sceneId`, abre antes a cena dele. As mesmas regras do
 * "Ir até lá" da lista Objetos do mapa (`mapObjectNavigation.ts`): para o Seguir e vai ao piso antes de escolher.
 */
export function irAoConjunto({ itens, caixa, piso }: Pick<ConjuntoDeFora, 'itens' | 'caixa' | 'piso'>, sceneId: string | null = null): void {
  const centro = { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 }
  useFollowStore.getState().stop()
  // A cena que abre agora já traz o zoom dela: ali só o centro é pedido.
  if (sceneId !== null && !useAdventureStore.getState().goToPointNoPiso(sceneId, centro, piso)) return
  const store = useMapStore.getState()
  if (sceneId === null) store.setPisoAtivo(piso)
  if (store.activeTool !== 'select') store.setActiveTool('select')
  // Peça de camada travada: o clique do mapa também não a pegaria.
  // A poça, o gás, o papel e o selo de jogo o editor não escolhe: para eles, só a câmera vai.
  const escolhiveis = doEditor(itens)
  const presas = daCamadaTravada(store.map, escolhiveis)
  store.setSelection(escolhiveis.filter((item) => !presas.has(chaveDoItem(item))))
  if (sceneId === null) useAdventureStore.getState().goToPoint(null, centro, caixa)
}

/** Traz as peças na cena aberta (um Ctrl+Z só) e mostra onde caíram. */
export function trazerEMostrar(itens: readonly ItemDeFora[]): void {
  const { trazerParaDentro, pisoAtivo } = useMapStore.getState()
  const trazidas = pecasEscolhidas(useMapStore.getState().map, trazerParaDentro(itens))
  const [primeira] = trazidas
  if (primeira === undefined) return
  // O editor mostra um piso por vez: o da tela, se algo caiu nele.
  const piso = trazidas.some((peca) => peca.piso === pisoAtivo) ? pisoAtivo : primeira.piso
  const doPiso = trazidas.filter((peca) => peca.piso === piso)
  const caixa = caixaDeTodas(doPiso.map((peca) => peca.caixa))
  if (caixa !== null) irAoConjunto({ itens: doPiso.map((peca) => peca.item), caixa, piso })
}

/** Traz as peças numa cena que não está aberta, sem trocar de cena: um passo no Ctrl+Z dela. */
export function trazerNaCenaFechada(sceneId: string, itens: readonly ItemDeFora[]): void {
  let [travados, gasesJuntos] = [0, 0]
  useAdventureStore.getState().passoNaCenaDeFundo(sceneId, (map) => {
    const trazidos = trazerNoMapa(map, itens)
    travados = trazidos.travados
    gasesJuntos = trazidos.gasesJuntos
    return trazidos.map
  })
  avisarDosQueFicaramFora(travados)
  avisarDosGasesJuntos(gasesJuntos)
}
