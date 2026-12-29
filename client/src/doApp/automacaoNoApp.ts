/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e), no app do mestre: o ADAPTADOR das stores do editor para o motor
 * (`net/motorDaAutomacao.ts`, o mesmo da Visão de jogador, que grava só na camada de teste). Cada parte do
 * `MundoDaAutomacao` vai ao seu dono (plano `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §3):
 * - o `mapa` à cena do acionável (a aberta ou a de fundo), com as marcas da regra (`puxada`, `antes`, `usado`) junto;
 * - o evento `estado` à aventura (`trocarEstadoDoMundo`: as outras cenas carregadas e a rotina do NPC). O mapa do
 *   acionável já chega com o estado aplicado NA ORDEM da lista e é gravado DEPOIS da troca, por cima: o estado nunca
 *   desfaz um efeito de porta que veio depois dele;
 * - os `cronometros` à mesa (`useCronometroStore`, que regrava a mesa);
 * - a `esteira` anda pelo relógio daqui (`setTimeout`), e o `avisar` vai a quem roda a sala (`aoRodar`). O som do aviso
 *   é achado aqui, na biblioteca de sons do mestre (`somDoAvisoNaBiblioteca`): só a fonte e o volume seguem; o som que
 *   saiu dela não toca.
 *
 * O toque do jogador (a sessão já conferiu quem aciona, o alcance, a trava e a emperrada) entra fora do Ctrl+Z do mestre
 * (`applyPlayerChange`), como o mundo que muda. O "Acionar agora" do mestre (`acionarDoMestre`, fatia d2) é um passo do
 * Ctrl+Z na cena aberta; a troca de estado segue fora dele, como no painel de estados.
 *
 * São os retornos `previaDaAutomacao`, `rodarAutomacao` e `getEstadosDoMundo` da ponte (`net/ponte/tiposDaPonte.ts`).
 */
import type { MapData } from '../types/map'
import { parteDe } from '../lib/sons/biblioteca'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useCronometroStore } from '../stores/cronometroStore'
import { useBibliotecaDeSonsStore } from '../stores/bibliotecaDeSonsStore'
import { pushPast } from '../stores/mapa/historico'
import { fonteDeSomNaRede } from '../net/ponteDosSons'
import type { Cronometro } from '../regras/cronometro'
import type { HostBridgeDeps } from '../net/ponte/tiposDaPonte'
import { mostrarEcoNoEditor } from './ecoNoApp'
import type { AutomacaoFeita, SomDoAviso } from '../net/ponte/automacaoNaPonte'
import { entregarNaSala, type SalaDaAutomacao } from '../net/ponte/entregaDaRodada'
import { criarMotorDaAutomacao, ondeDoToque, type AoRodar, type DonoDoMundo, type ModoDoMapa, type OndeAcionar } from '../net/motorDaAutomacao'

export type { OndeAcionar } from '../net/motorDaAutomacao'
export type { SalaDaAutomacao } from '../net/ponte/entregaDaRodada'

/** O mapa da cena: a aberta, ou a de fundo já carregada. */
export function mapaDaCena(sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return useMapStore.getState().map
  const slot = useAdventureStore.getState().cache[sceneId]
  return slot?.status === 'ok' ? slot.map : null
}

/**
 * Grava o mapa da cena. `transform` recebe o mapa da store: no gesto de agora é o mesmo mapa da conta e devolve o
 * resultado já feito; na repetição do registro do jogador (o desfazer do mestre por baixo) refaz a conta sobre o mapa
 * que vier.
 */
function gravarMapa(sceneId: string | undefined, transform: (map: MapData) => MapData, modo: ModoDoMapa): void {
  if (sceneId !== undefined) {
    useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, transform)
    return
  }
  if (modo === 'jogador') {
    useMapStore.getState().applyPlayerChange(transform)
    return
  }
  // O mestre: um passo do Ctrl+Z (o mesmo empilhar do `withHistory`, sem tocar nas fatias da store).
  useMapStore.setState((state) => {
    const novo = transform(state.map)
    return novo === state.map ? {} : { map: novo, past: pushPast(state.past, state.map), future: [] }
  })
}

/** Os cronômetros que a lista mexeu voltam à mesa (a store regrava a mesa). */
function gravarCronometros(antes: readonly Cronometro[], depois: readonly Cronometro[]): void {
  const mudados = depois.filter((c, i) => c !== antes[i])
  if (mudados.length === 0) return
  const store = useCronometroStore.getState()
  const porId = new Map(mudados.map((c) => [c.id, c]))
  useCronometroStore.setState({ lista: store.lista.map((c) => porId.get(c.id) ?? c) })
  store.guardarNaMesa(Date.now())
}

/**
 * O som do aviso pelo id da biblioteca de sons do mestre; `undefined` = o som saiu da biblioteca (ou não vai pela rede).
 * A Visão de jogador lê o mesmo (`useVisaoDeTesteNoEditor`).
 */
export function somDoAvisoNaBiblioteca(id: string): SomDoAviso | undefined {
  const efeito = useBibliotecaDeSonsStore.getState().biblioteca.efeitos.find((e) => e.id === id)
  const fonte = efeito === undefined ? null : fonteDeSomNaRede(efeito.fonte)
  return efeito === undefined || fonte === null ? undefined : { fonte, volume: efeito.volume, parte: parteDe(efeito) }
}

/** Os estados da aventura aberta; vazio sem aventura (mapa solto). */
export const estadosDaAventura = () => useAdventureStore.getState().adventure?.estados ?? []

const donoDoApp: DonoDoMundo = {
  mapaDaCena,
  gravarMapa,
  estados: estadosDaAventura,
  trocarEstado: (estadoId, valor, fixas) => useAdventureStore.getState().trocarEstadoDoMundo(estadoId, valor, fixas),
  cronometros: () => useCronometroStore.getState().lista,
  gravarCronometros,
  somDoAviso: somDoAvisoNaBiblioteca,
  agora: () => Date.now(),
  esperar: (ms, rodar) => {
    const id = setTimeout(rodar, ms)
    return () => clearTimeout(id)
  },
}

/** O motor das stores do editor: o do toque, o do "Acionar agora" e o da placa de pressão (`placaNoApp.ts`). */
export const motorDoApp = criarMotorDaAutomacao(donoDoApp)

/** A sala aberta de agora; `null` = sala fechada. Quem liga é `useSalaAbertaNoEditor` (`ligarSalaAAutomacao`). */
let salaAberta: () => SalaDaAutomacao | null = () => null

/** Liga o "Acionar agora" à sala aberta do App (`null` desliga: sem sala, só o mestre vê o mundo mudar). */
export function ligarSalaAAutomacao(fonte: (() => SalaDaAutomacao | null) | null): void {
  salaAberta = fonte ?? (() => null)
}

/** A entrega de uma rodada à sala aberta. `quemTocou`: quem pisou na placa; foi o mestre: ninguém. */
export const entregaNaSalaAberta = (quemTocou?: string): AoRodar => (rodada) => {
  const sala = salaAberta()
  if (sala !== null) entregarNaSala(sala, rodada, quemTocou)
  // O eco se vê na tela do mestre mesmo com a sala fechada.
  else if (rodada.eco !== undefined) mostrarEcoNoEditor(rodada.eco)
}

/** As fichas dos jogadores da sala aberta: a rotina de um estado trocado não as leva ao posto (como no toque). */
export function fichasDaSalaAberta(): ReadonlySet<string> {
  return new Set((salaAberta()?.players() ?? []).flatMap((jogador) => jogador.tokenIds))
}

/** Quem joga com esta ficha na sala aberta. */
export const donoDaFicha = (tokenId: string): string | undefined => salaAberta()?.players().find(({ tokenIds }) => tokenIds.includes(tokenId))?.playerId

/** O recado só dela. Sem sala aberta ou sem dono, ninguém lê. */
export function recadoPara(playerId: string | undefined, texto: string): void {
  if (playerId !== undefined && texto !== '') salaAberta()?.playerNote(playerId, texto)
}

/**
 * O "ACIONAR AGORA" do mestre (o botão da ficha, fatia d2, pela fachada `servicos/automacao.ts`): roda a MESMA lista
 * que o toque do jogador, com força (ignora quem aciona, só de perto, trava e emperrada). O passo de agora na cena
 * aberta é um passo do Ctrl+Z; a troca de estado, os relógios, os passos com atraso e a esteira seguem fora dele (como
 * o painel de estados). `aoRodar` ausente = a entrega à sala aberta (fatia f: o Avisar do mestre chega a quem está na
 * sala; sem sala, só o mestre vê). Devolve `null` quando não há nada a rodar.
 */
export function acionarDoMestre(onde: OndeAcionar, opcoes: { aoRodar?: AoRodar; fixas?: ReadonlySet<string> } = {}): AutomacaoFeita | null {
  return motorDoApp.rodar(onde, 'mestre', opcoes.fixas ?? fichasDaSalaAberta(), opcoes.aoRodar ?? entregaNaSalaAberta())
}

export const automacaoNoApp: Pick<HostBridgeDeps, 'previaDaAutomacao' | 'rodarAutomacao' | 'getEstadosDoMundo'> = {
  previaDaAutomacao: (toque) => motorDoApp.previa(ondeDoToque(toque)),
  rodarAutomacao: (toque, fixas, aoRodar) => motorDoApp.rodar(ondeDoToque(toque), 'jogador', fixas, aoRodar),
  getEstadosDoMundo: estadosDaAventura,
}
