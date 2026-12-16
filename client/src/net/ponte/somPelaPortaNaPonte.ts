/**
 * SOM PELA PORTA (ideia 7) na ponte do mestre: depois de cada mudança no mapa (porta aberta ou fechada, ficha que
 * andou, som da sala mexido) pede à sessão a lista do que cada jogadora ouve e manda só a quem mudou
 * (`sessao/somPelaPortaNaSessao.ts`). Com alguma sala com som na cena aberta, confere também a cada segundo (quem
 * entrou agora, quem trocou de cena). Sem sala com som, nada roda: o relógio nem liga.
 */
import { useMapStore } from '../../stores/mapStore'
import { usePausaDosSonsDaMesa } from '../../stores/pausaDosSonsDaMesa'
import type { MapData } from '../../types/map'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import { mundoComSalasCaladas } from '../somPelaPortaNoHost'

/** Junta as mudanças de um arrasto num envio só. */
export const PAUSA_DO_SOM_PELA_PORTA_MS = 120
/** De quanto em quanto a ponte confere quem precisa da lista, com sala com som na cena. */
export const PASSO_DO_SOM_PELA_PORTA_MS = 1_000

export interface ContextoDoSomPelaPortaNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
}

const temSomDeSala = (map: MapData): boolean => map.regions.some((r) => r.som !== undefined)

export function criarSomPelaPortaNaPonte(ctx: ContextoDoSomPelaPortaNaPonte) {
  const { lerSessao, world, dispatch, reportError } = ctx
  let agendado: ReturnType<typeof setTimeout> | null = null
  let relogio: ReturnType<typeof setInterval> | null = null

  const enviar = () => {
    agendado = null
    const session = lerSessao()
    if (session === null) return
    // Salas pausadas para todos (a pílula "Das salas"): a sessão vê o mundo sem som de sala e manda a lista vazia.
    const result = session.somPelaPorta(usePausaDosSonsDaMesa.getState().salas ? mundoComSalasCaladas(world()) : world())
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

  useMapStore.subscribe((agora, antes) => {
    if (agora.map === antes.map) return
    // A sala que perdeu o último som ainda manda a lista vazia a quem ouvia: o envio vem antes de parar o relógio.
    if (agendado === null) agendado = setTimeout(enviar, PAUSA_DO_SOM_PELA_PORTA_MS)
    acertarRelogio(temSomDeSala(agora.map))
  })
  acertarRelogio(temSomDeSala(useMapStore.getState().map))
  usePausaDosSonsDaMesa.subscribe((agora, antes) => {
    if (agora.salas !== antes.salas && agendado === null) agendado = setTimeout(enviar, PAUSA_DO_SOM_PELA_PORTA_MS)
  })

  return {
    /** Sala fechada: nada fica agendado (a próxima sessão manda tudo de novo a quem entrar). */
    esquecerSomPelaPorta: () => {
      if (agendado !== null) clearTimeout(agendado)
      agendado = null
    },
  }
}
