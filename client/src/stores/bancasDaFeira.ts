import { bancasQueFaltam, comMudancaDasBancas } from '../regras/populacao/bancasDaFeira'
import { zonasDaCampanha } from '../regras/populacao/efetivo'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { cenasDaVida, mudarNaCena } from './vidaStore'

/**
 * AS BANCAS DA FEIRA NAS CENAS (Cidade viva, parte 2, B8): confere todas as cenas carregadas com a feira da cidade e põe ou tira as bancas
 * (`regras/populacao/bancasDaFeira.ts`). Fora do Ctrl+Z do mapa, como a gente que anda: quem desfaz é o botão da feira, ou o desfazer da aba
 * População. As peças são escolhidas uma vez só, antes da mudança, porque ela roda de novo em cada mapa do Ctrl+Z. O mapa de lá que ainda tem
 * a rua guarda as bancas dele, arrumadas: por isso desfazer o "Tirar" da rua traz a feira como estava.
 */
export function acertarAsBancas(): void {
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  for (const { sceneId, map } of cenasDaVida()) {
    if (map.bancasDaFeira === undefined && map.gente === undefined) continue
    const mudanca = bancasQueFaltam(map, zonas, () => crypto.randomUUID())
    if (mudanca !== null) mudarNaCena(sceneId, (m) => comMudancaDasBancas(m, mudanca, zonas))
  }
}

/**
 * Liga o vigia: a população, as cenas carregadas, as zonas pintadas e as Salas mudaram. A conta espera o fim da tarefa de agora: na troca de
 * cena, por um instante o id já é o da cena nova e o mapa na mesa ainda é o da velha. Devolve quem o desliga.
 */
export function vigiarAsBancas(): () => void {
  let espera: ReturnType<typeof setTimeout> | null = null
  const marcar = (): void => {
    espera ??= setTimeout(() => {
      espera = null
      acertarAsBancas()
    }, 0)
  }
  const soltarAventura = useAdventureStore.subscribe((agora, antes) => {
    if (agora.adventure?.populacao !== antes.adventure?.populacao || agora.cache !== antes.cache || agora.activeSceneId !== antes.activeSceneId) marcar()
  })
  const soltarMapa = useMapStore.subscribe(({ map }, { map: antes }) => {
    if (map.id !== antes.id || map.gente !== antes.gente || map.moradia !== antes.moradia || map.regions !== antes.regions || map.bancasDaFeira !== antes.bancasDaFeira) marcar()
  })
  marcar()
  return () => {
    soltarAventura()
    soltarMapa()
    if (espera !== null) clearTimeout(espera)
  }
}
