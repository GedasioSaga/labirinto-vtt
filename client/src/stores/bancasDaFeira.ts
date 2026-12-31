import { horaDaCena } from '../lib/periodo'
import { bancasArrumadasDeNovo, bancasQueFaltam, comMudancaDasBancas } from '../regras/populacao/bancasDaFeira'
import { zonasDaCampanha } from '../regras/populacao/efetivo'
import { chaoLimpoDaFesta } from '../regras/populacao/enfeites/chaoLimpo'
import { comMudancaDosEnfeites, enfeitesQueFaltam, festasArrumadasDeNovo } from '../regras/populacao/enfeites/enfeitesDaFesta'
import { comAPracaDaFesta } from '../regras/populacao/enfeites/pracaDaFesta'
import { type EnfeitesNaCena, enfeitesDaCena } from '../regras/populacao/eventosNaCena'
import type { MapData } from '../types/map'
import type { ArrumacaoGuardada } from '../types/mapa/festaNoMapa'
import { periodoDaSessao, useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { cenaAbertaDaVida, cenasDaVida, mudarNaCena } from './vidaStore'

/**
 * AS BANCAS DA FEIRA NAS CENAS (Cidade viva, parte 2, B8): confere todas as cenas carregadas com a feira da cidade e põe ou tira as bancas
 * (`regras/populacao/bancasDaFeira.ts`). Fora do Ctrl+Z do mapa, como a gente que anda: quem desfaz é o botão da feira, ou o desfazer da aba
 * População. As peças são escolhidas uma vez só, antes da mudança, porque ela roda de novo em cada mapa do Ctrl+Z. O mapa de lá que ainda tem
 * a rua guarda as bancas dele, arrumadas: por isso desfazer o "Tirar" da rua traz a feira como estava.
 *
 * A arrumação que volta com outro número de bancas se acerta na conferida seguinte: a mudança em `bancasDaFeira` já chama o vigia.
 *
 * OS ENFEITES DA FESTA (30/12/2026, `regras/populacao/enfeites/`) seguem o mesmo caminho, depois das bancas, para não caírem em cima delas. A
 * festa tem hora: por isso o vigia olha também o Período do Grupo e o da cena presa (`horaDaCena`).
 */
const novoId = (): string => crypto.randomUUID()

/** O que a festa quer nesta cena agora. */
function festaDaqui(sceneId: string, map: MapData): EnfeitesNaCena | null {
  const aventura = useAdventureStore.getState()
  return enfeitesDaCena(aventura.adventure?.populacao, sceneId, map, horaDaCena(map, periodoDaSessao(aventura)))
}

export function acertarAsBancas(): void {
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  for (const { sceneId, map } of cenasDaVida()) {
    if (map.bancasDaFeira === undefined && map.gente === undefined) continue
    const mudanca = bancasQueFaltam(map, zonas, novoId)
    if (mudanca !== null) mudarNaCena(sceneId, (m) => comMudancaDasBancas(m, mudanca, zonas))
  }
  for (const { sceneId, map } of cenasDaVida()) {
    if (map.festaNoMapa === undefined && map.gente === undefined) continue
    const querem = festaDaqui(sceneId, map)
    const mudanca = enfeitesQueFaltam(map, querem, novoId)
    if (mudanca !== null) mudarNaCena(sceneId, (m) => comMudancaDosEnfeites(m, mudanca, querem?.zona ?? null))
    else if (map.festaNoMapa?.some((f) => f.limpa === true) === true) mudarNaCena(sceneId, comAPracaDaFesta)
  }
}

/** "Arrumar de novo", na cena aberta e num passo do Ctrl+Z: a feira volta a escolher os lugares, e a festa sorteia os dela outra vez. */
export function arrumarDeNovo(evento: ArrumacaoGuardada['evento']): void {
  const [sceneId, zonas] = [cenaAbertaDaVida(), zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)]
  useMapStore.getState().arrumarOEvento((map) => (evento === 'feira' ? bancasArrumadasDeNovo(map, zonas, novoId) : festasArrumadasDeNovo(map, festaDaqui(sceneId, map), novoId)))
}

/** O mestre levou o palco ou a roda: a praça abre no lugar novo e volta no velho. */
const mudouOChaoDaFesta = (map: MapData, antes: MapData): boolean => map.props !== antes.props && map.festaNoMapa !== undefined && JSON.stringify(chaoLimpoDaFesta(map)) !== JSON.stringify(chaoLimpoDaFesta(antes))

/**
 * Liga o vigia: a população, a hora, as cenas carregadas, as zonas pintadas e as Salas mudaram. A conta espera o fim da tarefa de agora: na troca de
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
    if (agora.adventure?.populacao !== antes.adventure?.populacao || periodoDaSessao(agora) !== periodoDaSessao(antes) || agora.cache !== antes.cache || agora.activeSceneId !== antes.activeSceneId) marcar()
  })
  const soltarMapa = useMapStore.subscribe(({ map }, { map: antes }) => {
    if (map.id !== antes.id || map.gente !== antes.gente || map.moradia !== antes.moradia || map.regions !== antes.regions || map.bancasDaFeira !== antes.bancasDaFeira || map.festaNoMapa !== antes.festaNoMapa || map.periodoFixo !== antes.periodoFixo || mudouOChaoDaFesta(map, antes)) marcar()
  })
  marcar()
  return () => {
    soltarAventura()
    soltarMapa()
    if (espera !== null) clearTimeout(espera)
  }
}
