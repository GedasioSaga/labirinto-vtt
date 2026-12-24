/**
 * SOM PELA PORTA (ideia 7) na ponte do mestre: depois de cada mudança no mapa (porta aberta ou fechada, ficha que
 * andou, som da sala mexido) pede à sessão a lista do que cada jogadora ouve e manda só a quem mudou
 * (`sessao/somPelaPortaNaSessao.ts`). Vale para a cena aberta no editor e para as de fundo: com o grupo dividido, a
 * jogadora pode estar numa cena que o mestre não olha. Com alguma sala com som em qualquer delas, confere também a
 * cada segundo (quem entrou agora, quem trocou de cena). Sem sala com som, nada roda: o relógio nem liga.
 *
 * SOM DO YOUTUBE: leva à sessão o vídeo que não tocou na tela de um jogador (`falhasDoYoutube.ts`) e conta ao painel do
 * mestre qual sala a sessão escolheu para cada ficha (`stores/videoDaVezStore.ts`).
 */
import { videoFalhouNaTela } from '../../lib/sons/youtube/falhasDoYoutube'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { usePausaDosSonsDaMesa } from '../../stores/pausaDosSonsDaMesa'
import { contarVideosDaVez } from '../../stores/videoDaVezStore'
import type { MapData } from '../../types/map'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import { mundoComSalasCaladas } from '../somPelaPortaNoHost'

/** Junta as mudanças de um arrasto num envio só. */
export const PAUSA_DO_SOM_PELA_PORTA_MS = 120
/** De quanto em quanto a ponte confere quem precisa da lista, com sala com som em alguma cena. */
export const PASSO_DO_SOM_PELA_PORTA_MS = 1_000

export interface ContextoDoSomPelaPortaNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
}

const temSomDeSala = (map: MapData): boolean => map.regions.some((r) => r.som !== undefined)

/** A cena aberta ou qualquer uma de fundo. Lê as stores, e não o `world()`: roda a cada mudança de um arrasto. */
function algumaCenaComSom(): boolean {
  if (temSomDeSala(useMapStore.getState().map)) return true
  const { cache, activeSceneId } = useAdventureStore.getState()
  return Object.entries(cache).some(([sceneId, slot]) => sceneId !== activeSceneId && slot.status === 'ok' && temSomDeSala(slot.map))
}

export function criarSomPelaPortaNaPonte(ctx: ContextoDoSomPelaPortaNaPonte) {
  const { lerSessao, world, dispatch, reportError } = ctx
  let agendado: ReturnType<typeof setTimeout> | null = null
  let relogio: ReturnType<typeof setInterval> | null = null

  const enviar = () => {
    agendado = null
    const session = lerSessao()
    if (session === null) return
    // Salas pausadas para todos (a pílula "Das salas"): a sessão vê o mundo sem som de sala e manda a lista vazia.
    const result = session.somPelaPorta(usePausaDosSonsDaMesa.getState().salas ? mundoComSalasCaladas(world()) : world(), (playerId, video) => videoFalhouNaTela(video, playerId))
    contarVideosDaVez(ctx, result.videoPorFicha)
    if (result.outbound.length === 0) return
    dispatch(result).catch((error: unknown) => reportError('somPelaPorta', error))
  }

  const acertarRelogio = (algum: boolean) => {
    if (algum && relogio === null) relogio = setInterval(enviar, PASSO_DO_SOM_PELA_PORTA_MS)
    if (!algum && relogio !== null) {
      clearInterval(relogio)
      relogio = null
    }
  }

  const aoMudarCena = () => {
    const algum = algumaCenaComSom()
    // Relógio ligado sem som em cena nenhuma: a sala acabou de perder o último, e quem ouvia ainda recebe a lista vazia.
    if (agendado === null && (algum || relogio !== null)) agendado = setTimeout(enviar, PAUSA_DO_SOM_PELA_PORTA_MS)
    acertarRelogio(algum)
  }
  useMapStore.subscribe((agora, antes) => {
    if (agora.map !== antes.map) aoMudarCena()
  })
  useAdventureStore.subscribe((agora, antes) => {
    if (agora.cache !== antes.cache || agora.activeSceneId !== antes.activeSceneId) aoMudarCena()
  })
  acertarRelogio(algumaCenaComSom())
  usePausaDosSonsDaMesa.subscribe((agora, antes) => {
    if (agora.salas !== antes.salas && agendado === null) agendado = setTimeout(enviar, PAUSA_DO_SOM_PELA_PORTA_MS)
  })

  return {
    /** Sala fechada: nada fica agendado (a próxima sessão manda tudo de novo a quem entrar). */
    esquecerSomPelaPorta: () => {
      if (agendado !== null) clearTimeout(agendado)
      agendado = null
      contarVideosDaVez(ctx, {})
    },
  }
}
