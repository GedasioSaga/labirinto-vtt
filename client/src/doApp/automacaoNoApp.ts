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
import { ecoDaPeca } from '../regras/ecoDoMecanismo'
import type { HostBridge, HostBridgeDeps } from '../net/ponte/tiposDaPonte'
import { mostrarEcoNoEditor } from './ecoNoApp'
import { pedidoDoSomDoAviso, type AutomacaoFeita, type RodadaDaAutomacao, type SomDoAviso } from '../net/ponte/automacaoNaPonte'
import { criarMotorDaAutomacao, ondeDoToque, type AoRodar, type DonoDoMundo, type ModoDoMapa, type OndeAcionar } from '../net/motorDaAutomacao'

export type { OndeAcionar } from '../net/motorDaAutomacao'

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

const motor = criarMotorDaAutomacao(donoDoApp)

/** O que o "Acionar agora" usa da sala aberta (a `HostBridge`): quem joga, o recado só dele, o som e a tela nova. */
export type SalaDaAutomacao = Pick<HostBridge, 'players' | 'playerNote' | 'notifyMapChanged' | 'tocarSomAoVivo' | 'soltarEco'>

/** A sala aberta de agora; `null` = sala fechada. Quem liga é `useSalaAbertaNoEditor` (`ligarSalaAAutomacao`). */
let salaAberta: () => SalaDaAutomacao | null = () => null

/** Liga o "Acionar agora" à sala aberta do App (`null` desliga: sem sala, só o mestre vê o mundo mudar). */
export function ligarSalaAAutomacao(fonte: (() => SalaDaAutomacao | null) | null): void {
  salaAberta = fonte ?? (() => null)
}

/**
 * A entrega do "Acionar agora" à sala aberta, no molde da do toque do jogador (`net/ponte/automacaoNaPonte.ts`): a tela
 * nova a todos e cada frase e cada som do Avisar às donas das fichas na sala. O "a quem tocou" vai a `quemTocou`: quem
 * pisou na placa. Foi o mestre: não tem a quem ir.
 */
const entregaNaSalaAberta = (quemTocou?: string) => (rodada: RodadaDaAutomacao): void => {
  const sala = salaAberta()
  if (sala === null) {
    // O eco se vê na tela do mestre mesmo com a sala fechada.
    if (rodada.eco !== undefined) mostrarEcoNoEditor(rodada.eco)
    return
  }
  if (rodada.eco !== undefined) sala.soltarEco(rodada.eco)
  sala.notifyMapChanged()
  const jogadores = sala.players()
  for (const aviso of rodada.avisos) {
    const para = aviso.para === 'quemTocou'
      ? (quemTocou === undefined ? [] : [quemTocou])
      : jogadores.filter((j) => j.tokenIds.some((id) => aviso.fichas.includes(id))).map((j) => j.playerId)
    if (aviso.frase !== '') for (const playerId of para) sala.playerNote(playerId, aviso.frase)
    if (aviso.som !== undefined && para.length > 0) sala.tocarSomAoVivo(pedidoDoSomDoAviso(aviso.som), { tipo: 'escolhidos', playerIds: para })
  }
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
 * A PLACA DE PRESSÃO afundou (`placaNoApp.ts`): roda a lista dela com `quemPisou` no lugar de quem tocou. `enquanto` = a ida, que o
 * `soltarPelaPlaca` desfaz quando o peso sai; senão, o mesmo toque da alavanca, com o "de novo" da lista.
 */
export function apertarPelaPlaca(onde: OndeAcionar, enquanto: boolean, quemPisou: string | undefined): AutomacaoFeita | null {
  const map = mapaDaCena(onde.sceneId)
  const frase = map === null ? undefined : ecoDaPeca(map, onde.acionavel)?.frase
  const entrega = entregaNaSalaAberta(quemPisou)
  const feita = enquanto ? motor.apertar(onde, fichasDaSalaAberta(), entrega) : motor.rodar(onde, 'jogador', fichasDaSalaAberta(), entrega)
  if (feita !== null) recadoPara(quemPisou, frase ?? '')
  return feita
}

/** O peso saiu da placa "enquanto". */
export const soltarPelaPlaca = (onde: OndeAcionar): void => motor.soltar(onde, fichasDaSalaAberta(), entregaNaSalaAberta())

/**
 * O "ACIONAR AGORA" do mestre (o botão da ficha, fatia d2, pela fachada `servicos/automacao.ts`): roda a MESMA lista
 * que o toque do jogador, com força (ignora quem aciona, só de perto, trava e emperrada). O passo de agora na cena
 * aberta é um passo do Ctrl+Z; a troca de estado, os relógios, os passos com atraso e a esteira seguem fora dele (como
 * o painel de estados). `aoRodar` ausente = a entrega à sala aberta (fatia f: o Avisar do mestre chega a quem está na
 * sala; sem sala, só o mestre vê). Devolve `null` quando não há nada a rodar.
 */
export function acionarDoMestre(onde: OndeAcionar, opcoes: { aoRodar?: AoRodar; fixas?: ReadonlySet<string> } = {}): AutomacaoFeita | null {
  return motor.rodar(onde, 'mestre', opcoes.fixas ?? fichasDaSalaAberta(), opcoes.aoRodar ?? entregaNaSalaAberta())
}

export const automacaoNoApp: Pick<HostBridgeDeps, 'previaDaAutomacao' | 'rodarAutomacao' | 'getEstadosDoMundo'> = {
  previaDaAutomacao: (toque) => motor.previa(ondeDoToque(toque)),
  rodarAutomacao: (toque, fixas, aoRodar) => motor.rodar(ondeDoToque(toque), 'jogador', fixas, aoRodar),
  getEstadosDoMundo: estadosDaAventura,
}
