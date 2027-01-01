/**
 * O MAPA DO MUNDO na ponte do mestre: a folha de quem joga numa cena de mundo, cortada fora da página (o trabalhador da conta) e
 * mandada só quando muda. A mesma folha vai a quem consulta o mapa de outra cena, com a chave do mestre ligada. O relógio só existe com
 * alguma cena de mundo na aventura.
 */
import { erguer } from '../../mundo/erguidos'
import { operarioDaConta } from '../../mundo/operarios'
import { grupoParaEla } from '../../regras/mundo/conhecido'
import { ligasDe } from '../../regras/mundo/escolhas'
import type { Mundo } from '../../regras/mundo/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { marcarVisitado } from '../../stores/mundo/marcarVisitado'
import { partesDaFolha, pedidoDaFolha } from '../../stores/mundo/pedidoDaFolha'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { MundoDaCena, PontoDoMundo, VeiculoNaTela } from '../../types/mapa/mundo'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import type { AndouNoFio } from '../protocoloDoMundo'

export const PASSO_DO_MUNDO_MS = 250
/** Quem consulta de outra cena recebe no máximo uma folha a cada tanto: pintar "Revelar" mandaria centenas de KB por traço. O passo da viagem e o fim não esperam. */
export const ESPERA_DE_QUEM_CONSULTA_MS = 2_000
/** Os companheiros entram e saem da vista dela a cada passo no convés: só por isso a folha não vai de novo tão cedo. */
const ESPERA_DE_QUEM_VIAJA_MS = 10_000
const ASSUNTO = 'Mapa do mundo para os jogadores', ESPERA_DEPOIS_DA_FALHA_MS = 5_000

export interface ContextoDoMundoNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
  /** A ponte da Visão de jogador: nada do que ela mostra conta como o grupo ter estado no mapa. */
  deTeste?: boolean
}
/** Quem corta a folha e quem ergue o mundo: no programa, o trabalhador; no teste, a conta direta. */
export interface CorteDoMundo { folha: (m: MundoDaCena) => Promise<string>; erguer: (m: MundoDaCena) => Promise<Mundo> }
const NO_TRABALHADOR: CorteDoMundo = {
  folha: (m) => operarioDaConta().pedir('folha', pedidoDaFolha(m)),
  erguer,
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

/** `nome`: o título, só se ele está escrito na folha. */
interface Cortada { partes: readonly unknown[]; folha: string; grupo: PontoDoMundo | null; nome: string }
interface Mandado { lugar: string; folha: string; grupo: PontoDoMundo | null; andou: readonly number[] | undefined; veiculo: string; desenho: string; quando: number }
interface Consultado { lugar: string; mandado: Mandado | null }

function semGente(veiculo: VeiculoNaTela | undefined): string { if (!veiculo) return 'null'; const { aBordo: _gente, ...desenho } = veiculo; return JSON.stringify(desenho) }
/** O que esta tela ainda não tem; `null` = nada mudou para ela. `soGente`: só mudou quem está a bordo. */
function novidade(antes: Mandado | null | undefined, lugar: string, { folha, grupo }: Cortada, { mundo, veiculo }: { mundo: MundoDaCena; veiculo?: VeiculoNaTela }): { soGente: boolean; vai: { lugar: string; folha: string; grupo: PontoDoMundo | null; veiculo?: VeiculoNaTela; andou?: AndouNoFio }; fica: Mandado } | null {
  const andou = passoDeAgora(mundo), leva = JSON.stringify(veiculo ?? null), desenho = semGente(veiculo), novoPasso = andou !== undefined && antes?.andou !== andou.pts
  const mesmaFolha = !!antes && antes.lugar === lugar && antes.folha === folha && antes.grupo?.x === grupo?.x && antes.grupo?.y === grupo?.y && !novoPasso
  if (mesmaFolha && antes.veiculo === leva) return null
  return { soGente: mesmaFolha && antes.desenho === desenho, vai: { lugar, folha, grupo, ...(veiculo && { veiculo }), ...(novoPasso && { andou }) }, fica: { lugar, folha, grupo, andou: andou?.pts ?? antes?.andou, veiculo: leva, desenho, quando: Date.now() } }
}

export function criarMundoNaPonte({ lerSessao, world, dispatch, reportError, deTeste = false }: ContextoDoMundoNaPonte, corte: CorteDoMundo = NO_TRABALHADOR): { esquecerMundo: () => void; passoDoMundo: () => Promise<void> } {
  const mandados = new Map<string, Mandado>(), consultas = new Map<string, Map<string, Consultado>>(), prontas = new Map<string, Cortada>()
  let relogio: ReturnType<typeof setInterval> | null = null, indo = false, tentarDepoisDe = 0

  const cortar = async (mapId: string, m: MundoDaCena): Promise<Cortada> => {
    const pronta = prontas.get(mapId), partes = partesDaFolha(m)
    if (pronta && partes.every((v, i) => v === pronta.partes[i])) return pronta
    const folha = await corte.folha(m), mundo = await corte.erguer(m)
    const nova = { partes, folha, grupo: m.grupo ? { x: m.grupo.x, y: m.grupo.y } : grupoParaEla(mundo, m), nome: ligasDe(m.ligas).titulo ? mundo.titulo : '' }
    prontas.set(mapId, nova)
    return nova
  }
  async function aQuemEstaNele(sessao: HostSession): Promise<void> {
    const vendo = sessao.quemVeOMundo(world())
    for (const clientId of mandados.keys()) if (!vendo.some((v) => v.clientId === clientId)) mandados.delete(clientId)
    for (const { clientId, mapId, mundo } of vendo) {
      const cortada = await cortar(mapId, mundo)
      // O corte leva tempo: só vai a quem ainda está nesta cena, com este mundo.
      const agora = lerSessao() === sessao ? sessao.quemVeOMundo(world()).find((v) => v.clientId === clientId) : undefined
      if (agora?.mapId !== mapId || !partesDaFolha(agora.mundo).every((v, i) => v === cortada.partes[i])) continue
      const nova = novidade(mandados.get(clientId), agora.lugar, cortada, agora)
      if (!nova) continue
      mandados.set(clientId, nova.fica)
      await dispatch({ outbound: [{ clientId, msg: { type: 'mundo.folha', ...nova.vai } }] })
      if (!deTeste && !agora.naMesa && !agora.mundo.visitado) marcarVisitado(mapId, agora.mundo.semente)
    }
  }
  async function aQuemConsulta(sessao: HostSession): Promise<void> {
    const consultam = sessao.quemConsultaOMundo(world())
    for (const clientId of consultas.keys()) if (!consultam.some((c) => c.clientId === clientId)) consultas.delete(clientId)
    for (const { clientId, mundos } of consultam) {
      const dela = consultas.get(clientId) ?? new Map<string, Consultado>()
      consultas.set(clientId, dela)
      for (const [mapId, c] of dela) if (c.mandado && !mundos.some((m) => m.mapId === mapId)) {
        c.mandado = null
        await dispatch({ outbound: [{ clientId, msg: { type: 'mundo.consulta', lugar: c.lugar, nome: '', folha: null, grupo: null } }] })
      }
      for (const { mapId, mundo } of mundos) {
        const c = dela.get(mapId) ?? { lugar: `m${dela.size + 1}`, mandado: null }, andou = passoDeAgora(mundo)
        dela.set(mapId, c)
        if (c.mandado && Date.now() - c.mandado.quando < ESPERA_DE_QUEM_CONSULTA_MS && (andou === undefined || andou.pts === c.mandado.andou)) continue
        const cortada = await cortar(mapId, mundo)
        const agora = lerSessao() === sessao ? sessao.quemConsultaOMundo(world()).find((q) => q.clientId === clientId)?.mundos.find((m) => m.mapId === mapId) : undefined
        if (!agora || !partesDaFolha(agora.mundo).every((v, i) => v === cortada.partes[i])) continue
        const nova = novidade(c.mandado, c.lugar, cortada, agora)
        if (!nova || (nova.soGente && c.mandado && Date.now() - c.mandado.quando < ESPERA_DE_QUEM_VIAJA_MS)) continue
        c.mandado = nova.fica
        await dispatch({ outbound: [{ clientId, msg: { type: 'mundo.consulta', nome: cortada.nome, ...nova.vai } }] })
      }
    }
  }
  const passoDoMundo = async (): Promise<void> => {
    const sessao = lerSessao()
    if (sessao === null || indo || Date.now() < tentarDepoisDe) return
    indo = true
    try {
      await aQuemEstaNele(sessao)
      await aQuemConsulta(sessao)
      tentarDepoisDe = 0
    } catch (e) {
      if (tentarDepoisDe === 0) reportError(ASSUNTO, e)
      tentarDepoisDe = Date.now() + ESPERA_DEPOIS_DA_FALHA_MS
    }
    indo = false
    acertarRelogio()
  }
  /** O mapa aberto na tela dela fecha mesmo quando a última cena de mundo sai da aventura: o relógio só para depois do aviso. */
  const faltaAvisar = (): boolean => [...consultas.values()].some((dela) => [...dela.values()].some((c) => c.mandado !== null))
  const acertarRelogio = (): void => {
    const precisa = algumaCenaDeMundo() || faltaAvisar()
    if (precisa && relogio === null) relogio = setInterval(() => void passoDoMundo(), PASSO_DO_MUNDO_MS)
    if (!precisa && relogio !== null) { clearInterval(relogio); relogio = null; prontas.clear() }
  }
  useMapStore.subscribe((agora, antes) => { if ((agora.map.mundo === undefined) !== (antes.map.mundo === undefined)) acertarRelogio() })
  useAdventureStore.subscribe((agora, antes) => { if (agora.cache !== antes.cache || agora.activeSceneId !== antes.activeSceneId) acertarRelogio() })
  acertarRelogio()
  return { esquecerMundo: () => { mandados.clear(); consultas.clear() }, passoDoMundo }
}
