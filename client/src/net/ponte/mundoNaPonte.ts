/**
 * O MAPA DO MUNDO na ponte do mestre: a folha de quem joga numa cena de mundo, cortada fora da página (o trabalhador da conta) e
 * mandada só quando muda. O relógio só existe com alguma cena de mundo na aventura.
 */
import { erguer } from '../../mundo/erguidos'
import { operarioDaConta } from '../../mundo/operarios'
import { comecoDoGrupo } from '../../regras/mundo/conhecido'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { pedidoDaFolha } from '../../stores/mundo/pedidoDaFolha'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { MundoDaCena, PontoDoMundo } from '../../types/mapa/mundo'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import type { AndouNoFio, MundoHostMessage } from '../protocoloDoMundo'

export const PASSO_DO_MUNDO_MS = 250
const ASSUNTO = 'Mapa do mundo para os jogadores', ESPERA_DEPOIS_DA_FALHA_MS = 5_000

export interface ContextoDoMundoNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
}
/** Quem corta e quem acha o começo do grupo: no programa, o trabalhador; no teste, a conta direta. */
export interface CorteDoMundo { folha: (m: MundoDaCena) => Promise<string>; comeco: (m: MundoDaCena) => Promise<PontoDoMundo | null> }
const NO_TRABALHADOR: CorteDoMundo = {
  folha: (m) => operarioDaConta().pedir('folha', pedidoDaFolha(m)),
  comeco: async (m) => { const l = comecoDoGrupo(await erguer(m)); return l ? { x: l.x, y: l.y } : null },
}

function algumaCenaDeMundo(): boolean {
  if (useMapStore.getState().map.mundo !== undefined) return true
  const { cache, activeSceneId } = useAdventureStore.getState()
  return Object.entries(cache).some(([id, vaga]) => id !== activeSceneId && vaga.status === 'ok' && vaga.map.mundo !== undefined)
}
/** O passo que está na tela do mestre, só se é deste mundo e é a última coisa que aconteceu nele. */
function passoDeAgora(m: MundoDaCena): AndouNoFio | undefined {
  const { passeio } = useTelaDoMundo.getState(), ultimo = m.conhecido?.at(-1)
  if (!passeio || ultimo?.tipo !== 'andou' || ultimo.pts !== passeio.pts) return undefined
  return { pts: ultimo.pts, modo: passeio.modo, dura: passeio.dura, raio: ultimo.raio }
}

export function criarMundoNaPonte({ lerSessao, world, dispatch, reportError }: ContextoDoMundoNaPonte, corte: CorteDoMundo = NO_TRABALHADOR): { esquecerMundo: () => void; passoDoMundo: () => Promise<void> } {
  interface Mandado { lugar: string; folha: string; grupo: PontoDoMundo | null; andou: readonly number[] | undefined }
  const mandados = new Map<string, Mandado>(), prontas = new WeakMap<MundoDaCena, { folha: string; grupo: PontoDoMundo | null }>()
  let relogio: ReturnType<typeof setInterval> | null = null, indo = false, tentarDepoisDe = 0

  const cortar = async (m: MundoDaCena): Promise<{ folha: string; grupo: PontoDoMundo | null }> => {
    const pronta = prontas.get(m)
    if (pronta) return pronta
    const nova = { folha: await corte.folha(m), grupo: m.grupo ? { x: m.grupo.x, y: m.grupo.y } : await corte.comeco(m) }
    prontas.set(m, nova)
    return nova
  }
  const passoDoMundo = async (): Promise<void> => {
    const sessao = lerSessao()
    if (sessao === null || indo || Date.now() < tentarDepoisDe) return
    indo = true
    try {
      const vendo = sessao.quemVeOMundo(world())
      for (const clientId of mandados.keys()) if (!vendo.some((v) => v.clientId === clientId)) mandados.delete(clientId)
      for (const { clientId, mundo } of vendo) {
        const { folha, grupo } = await cortar(mundo)
        // O corte leva tempo: só vai a quem ainda está nesta cena, com este mundo.
        const agora = lerSessao() === sessao ? sessao.quemVeOMundo(world()).find((v) => v.clientId === clientId) : undefined
        if (agora?.mundo !== mundo) continue
        const antes = mandados.get(clientId), andou = passoDeAgora(mundo), novoPasso = andou !== undefined && antes?.andou !== andou.pts
        if (antes && antes.lugar === agora.lugar && antes.folha === folha && antes.grupo?.x === grupo?.x && antes.grupo?.y === grupo?.y && !novoPasso) continue
        const msg: MundoHostMessage = { type: 'mundo.folha', lugar: agora.lugar, folha, grupo, ...(novoPasso && { andou }) }
        mandados.set(clientId, { lugar: agora.lugar, folha, grupo, andou: andou?.pts ?? antes?.andou })
        await dispatch({ outbound: [{ clientId, msg }] })
      }
      tentarDepoisDe = 0
    } catch (e) {
      if (tentarDepoisDe === 0) reportError(ASSUNTO, e)
      tentarDepoisDe = Date.now() + ESPERA_DEPOIS_DA_FALHA_MS
    }
    indo = false
  }
  const acertarRelogio = (): void => {
    const precisa = algumaCenaDeMundo()
    if (precisa && relogio === null) relogio = setInterval(() => void passoDoMundo(), PASSO_DO_MUNDO_MS)
    if (!precisa && relogio !== null) { clearInterval(relogio); relogio = null }
  }
  useMapStore.subscribe((agora, antes) => { if ((agora.map.mundo === undefined) !== (antes.map.mundo === undefined)) acertarRelogio() })
  useAdventureStore.subscribe((agora, antes) => { if (agora.cache !== antes.cache || agora.activeSceneId !== antes.activeSceneId) acertarRelogio() })
  acertarRelogio()
  return { esquecerMundo: () => mandados.clear(), passoDoMundo }
}
