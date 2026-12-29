/**
 * A FICHA GRANDE QUE NÃO COUBE INTEIRA (29/12/2026): a casa dela é procurada no que a tela da dona mostra, então uma parede que ela não
 * vê não a desvia (o desvio contaria que há algo ali), e num lugar apertado não há onde o corpo caiba. Nos dois casos ela senta assim
 * mesmo, e quem fica sabendo é o mestre, por este aviso: só ele, nunca a jogadora.
 */
import { pisoDe } from '../lib/pisos'
import { corpoNaParede } from '../regras/assentoDoCorpo'
import { useAdventureStore } from './adventureStore'
import { mapOfScene } from './aventura/seletores'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/** `tokenIds` acabaram de sentar em `sceneId` (`null` = o mapa solto): avisa das que ficaram por cima de uma parede. Quem não está lá não conta. */
export function avisarCorpoNaParede(sceneId: string | null, tokenIds: readonly string[]): void {
  const aberto = useMapStore.getState().map
  const mapa = sceneId === null ? aberto : mapOfScene(useAdventureStore.getState(), aberto, sceneId)
  if (mapa === null) return
  const ids = new Set(tokenIds)
  const naParede = mapa.tokens.filter((token) => ids.has(token.id) && corpoNaParede(mapa, token))
  const [primeira] = naParede
  if (primeira === undefined) return
  const texto =
    naParede.length === 1
      ? `${primeira.name.trim() || 'A ficha'} não cabe inteiro ali e ficou por cima de uma parede.`
      : `${naParede.length} fichas não cabem inteiras ali e ficaram por cima de uma parede.`
  // No mapa solto não há cena para onde ir: o mestre já está nele.
  const irLa = sceneId === null ? null : () => void useAdventureStore.getState().goToPointNoPiso(sceneId, { x: primeira.x, y: primeira.y }, pisoDe(primeira))
  useToastStore.getState().push('info', texto, undefined, irLa === null ? {} : { actions: [{ label: 'Ir lá', run: irLa }] })
}
