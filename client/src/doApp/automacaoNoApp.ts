/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e), no app do mestre: a lista do acionável roda sobre o mundo de agora e cada
 * parte do `MundoDaAutomacao` vai ao seu dono (plano `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §3):
 * - o `mapa` à cena do acionável (a aberta ou a de fundo), com as marcas da regra (`puxada`, `antes`, `usado`) junto;
 * - o evento `estado` à aventura (`trocarEstadoDoMundo`: as outras cenas carregadas e a rotina do NPC). O mapa do
 *   acionável já chega com o estado aplicado NA ORDEM da lista e é gravado DEPOIS da troca, por cima: o estado nunca
 *   desfaz um efeito de porta que veio depois dele;
 * - os `cronometros` à mesa (`useCronometroStore`, que regrava a mesa);
 * - a `esteira` anda pelo relógio daqui (a primeira volta na hora, depois uma a cada `cadaS`), e o `avisar` vai a quem
 *   roda a sala (`aoRodar`: a ponte manda a frase a quem tocou ou às donas das fichas na sala). O som do aviso é achado
 *   aqui, na biblioteca de sons do mestre (`somDoAviso`): só a fonte e o volume seguem; o som que saiu dela não toca.
 * Os passos com atraso rodam depois, um por um, sobre o mundo DAQUELA hora; o Desfazer cancela os que ainda não rodaram
 * e roda a volta de tudo o que a ida fez.
 *
 * O toque do jogador (a sessão já conferiu quem aciona, o alcance, a trava e a emperrada) entra fora do Ctrl+Z do mestre
 * (`applyPlayerChange`), como o mundo que muda. O "Acionar agora" do mestre (`acionarDoMestre`, fatia d2) é um passo do
 * Ctrl+Z na cena aberta; a troca de estado segue fora dele, como no painel de estados.
 *
 * São os retornos `previaDaAutomacao`, `rodarAutomacao` e `getEstadosDoMundo` da ponte (`net/ponte/tiposDaPonte.ts`).
 */
import type { MapData } from '../types/map'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useCronometroStore } from '../stores/cronometroStore'
import { useBibliotecaDeSonsStore } from '../stores/bibliotecaDeSonsStore'
import { pushPast } from '../stores/mapa/historico'
import { ROTULO_MOBILIA } from '../lib/doMobilia/catalogo'
import type { BibliotecaDeSons } from '../lib/sons/biblioteca'
import { fonteDeSomNaRede } from '../net/ponteDosSons'
import { advanceRoomConveyor } from '../lib/conveyors'
import { mapaDoPiso } from '../lib/pisos'
import { roomsAt } from '../lib/roomNesting'
import type { Cronometro } from '../regras/cronometro'
import {
  automacaoNoMapa,
  novoMundo,
  planoDoDesfazer,
  planoDoToque,
  rodarPassoAtrasado,
  rodarToque,
  type AcionavelNoMapa,
  type MundoDaAutomacao,
  type PassoDoPlano,
  type PlanoDoToque,
} from '../regras/automacao'
import type { HostBridge, HostBridgeDeps } from '../net/ponte/tiposDaPonte'
import { pedidoDoSomDoAviso, type AutomacaoFeita, type AvisoDaAutomacao, type PreviaDaAutomacao, type RodadaDaAutomacao, type SomDoAviso } from '../net/ponte/automacaoNaPonte'
import type { ToqueDaAutomacao } from '../net/hostSession'

/** Onde o acionável está: a cena aberta (`sceneId` ausente) ou uma de fundo já carregada. */
export interface OndeAcionar {
  acionavel: AcionavelNoMapa
  sceneId?: string
}

/** Quem roda: o jogador (fora do Ctrl+Z) ou o mestre (o passo de agora é um passo do Ctrl+Z). */
type Modo = 'jogador' | 'mestre'

/** Cada rodada (a de agora, um passo com atraso, uma volta da esteira) chama isto depois de gravar. */
type AoRodar = (rodada: RodadaDaAutomacao) => void

const MS_POR_S = 1000

/** O mapa da cena: a aberta, ou a de fundo já carregada. */
function mapaDaCena(sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return useMapStore.getState().map
  const slot = useAdventureStore.getState().cache[sceneId]
  return slot?.status === 'ok' ? slot.map : null
}

/** O mundo de agora, na cena do acionável. */
function mundoDeAgora(map: MapData): MundoDaAutomacao {
  const estados = useAdventureStore.getState().adventure?.estados ?? []
  return novoMundo(map, Date.now(), { estados, cronometros: useCronometroStore.getState().lista })
}

/** Como o mestre chama o acionável no aviso. */
function nomeDoAcionavel(map: MapData, acionavel: AcionavelNoMapa): string {
  if (acionavel.tipo === 'pino') {
    const nome = map.pins.find((p) => p.id === acionavel.id)?.description.trim() ?? ''
    return nome === '' ? 'a alavanca' : nome
  }
  const mobilia = map.props.find((p) => p.id === acionavel.id)?.mobilia
  return mobilia === undefined ? 'o objeto' : ROTULO_MOBILIA[mobilia].toLowerCase()
}

/**
 * Grava o mapa da cena. `transform` recebe o mapa da store: no gesto de agora é o mesmo mapa da conta e devolve o
 * resultado já feito; na repetição do registro do jogador (o desfazer do mestre por baixo) refaz a conta sobre o mapa
 * que vier.
 */
function gravarMapa(sceneId: string | undefined, transform: (map: MapData) => MapData, modo: Modo): void {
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

/** O som do aviso pelo id da biblioteca; `undefined` = sem som, ou o som saiu da biblioteca (ou não vai pela rede). */
function somDoAviso(biblioteca: BibliotecaDeSons, id: string | undefined): SomDoAviso | undefined {
  const efeito = id === undefined ? undefined : biblioteca.efeitos.find((e) => e.id === id)
  const fonte = efeito === undefined ? null : fonteDeSomNaRede(efeito.fonte)
  return efeito === undefined || fonte === null ? undefined : { fonte, volume: efeito.volume }
}

/** As fichas cujo centro está na sala (no piso de cada uma). */
function fichasNaSala(map: MapData, salaId: string): string[] {
  return map.tokens.filter((t) => roomsAt(mapaDoPiso(map, t.piso ?? 0).regions, { x: t.x, y: t.y }).some((r) => r.id === salaId)).map((t) => t.id)
}

/** Os relógios desta lista no ar (os passos com atraso e as voltas da esteira): o Desfazer os cancela. */
class RelogiosDaLista {
  private readonly ids = new Set<ReturnType<typeof setTimeout>>()

  depois(ms: number, rodar: () => void): void {
    const id = setTimeout(() => {
      this.ids.delete(id)
      rodar()
    }, ms)
    this.ids.add(id)
  }

  cancelar(): void {
    for (const id of this.ids) clearTimeout(id)
    this.ids.clear()
  }
}

interface Entrega {
  onde: OndeAcionar
  modo: Modo
  fixas: ReadonlySet<string>
  aoRodar: AoRodar
  relogios: RelogiosDaLista
}

/** Uma volta da esteira: só a da sala, fora do Ctrl+Z (é o relógio que anda, não o mestre). */
function andarAEsteira(entrega: Entrega, salaId: string): void {
  const map = mapaDaCena(entrega.onde.sceneId)
  if (map === null) return
  gravarMapa(entrega.onde.sceneId, (m) => advanceRoomConveyor(m, salaId), 'jogador')
  entrega.aoRodar({ avisos: [] })
}

/**
 * Leva cada parte do mundo depois da rodada ao seu dono. `refazer` é a mesma conta sobre outro mapa (a repetição do
 * registro do jogador).
 */
function entregarRodada(entrega: Entrega, antes: MundoDaAutomacao, depois: MundoDaAutomacao, refazer: (map: MapData) => MapData, modoDoMapa: Modo): void {
  const { onde, fixas, relogios } = entrega
  // 1. O estado nas outras cenas e na rotina do NPC (a troca da aventura também o põe na cena do acionável)...
  const aventura = useAdventureStore.getState()
  for (const evento of depois.eventos) if (evento.tipo === 'estado') aventura.trocarEstadoDoMundo(evento.estadoId, evento.valor, fixas)
  // 2. ...e o mapa do acionável por cima, com a lista na ordem e as marcas.
  if (depois.mapa !== antes.mapa) {
    const base = mapaDaCena(onde.sceneId)
    gravarMapa(onde.sceneId, (m) => (m === base ? depois.mapa : refazer(m)), modoDoMapa)
  }
  // 3. Os relógios da mesa.
  gravarCronometros(antes.cronometros, depois.cronometros)
  // 4. A esteira: a primeira volta agora, as outras pelo relógio daqui.
  for (const evento of depois.eventos) {
    if (evento.tipo !== 'esteira') continue
    andarAEsteira(entrega, evento.salaId)
    for (let volta = 1; volta < evento.rodadas; volta += 1) relogios.depois(volta * evento.cadaS * MS_POR_S, () => andarAEsteira(entrega, evento.salaId))
  }
  // 5. Os avisos a quem roda a sala (a ponte difunde a tela nova e manda as frases e os sons).
  const biblioteca = useBibliotecaDeSonsStore.getState().biblioteca
  const avisos: AvisoDaAutomacao[] = depois.eventos.flatMap((evento): AvisoDaAutomacao[] => {
    if (evento.tipo !== 'avisar') return []
    const som = somDoAviso(biblioteca, evento.som)
    if (evento.frase === '' && som === undefined) return []
    const comSom = som === undefined ? {} : { som }
    if (evento.para === 'quemTocou') return [{ para: 'quemTocou', frase: evento.frase, ...comSom }]
    return evento.salaId === undefined ? [] : [{ para: 'fichas', fichas: fichasNaSala(depois.mapa, evento.salaId), frase: evento.frase, ...comSom }]
  })
  entrega.aoRodar({ avisos })
}

/** Um passo com atraso, sobre o mundo da hora em que roda. */
function rodarDepois(entrega: Entrega, passo: PassoDoPlano): void {
  const map = mapaDaCena(entrega.onde.sceneId)
  if (map === null) return
  const antes = mundoDeAgora(map)
  const depois = rodarPassoAtrasado(entrega.onde.acionavel, passo, antes)
  const refazer = (m: MapData) => rodarPassoAtrasado(entrega.onde.acionavel, passo, { ...antes, mapa: m }).mapa
  entregarRodada(entrega, antes, depois, refazer, 'jogador')
}

/** Roda um plano: os passos de agora já, os com atraso pelo relógio. */
function rodarPlano(entrega: Entrega, plano: PlanoDoToque, modoDoMapa: Modo): boolean {
  const map = mapaDaCena(entrega.onde.sceneId)
  if (map === null) return false
  const automacao = automacaoNoMapa(map, entrega.onde.acionavel)
  if (automacao === undefined) return false
  const antes = mundoDeAgora(map)
  const feito = rodarToque(entrega.onde.acionavel, automacao, plano, antes)
  const refazer = (m: MapData) => {
    const lista = automacaoNoMapa(m, entrega.onde.acionavel)
    return lista === undefined ? m : rodarToque(entrega.onde.acionavel, lista, plano, { ...antes, mapa: m }).mundo.mapa
  }
  entregarRodada(entrega, antes, feito.mundo, refazer, modoDoMapa)
  for (const passo of feito.depois) entrega.relogios.depois(passo.atrasoS * MS_POR_S, () => rodarDepois(entrega, passo))
  return true
}

/**
 * O plano de quem já passou pelas conferências: o mestre força (quem aciona, perto, trava e emperrada não contam). O
 * toque do jogador chega aqui DEPOIS da sessão conferir tudo isso; o "eu aprovo" recalcula com o mundo da hora do Deixar.
 */
function planoDeAgora(onde: OndeAcionar): { plano: PlanoDoToque; nome: string } | null {
  const map = mapaDaCena(onde.sceneId)
  if (map === null) return null
  const automacao = automacaoNoMapa(map, onde.acionavel)
  if (automacao === undefined) return null
  const estados = useAdventureStore.getState().adventure?.estados ?? []
  const plano = planoDoToque(automacao, { origem: 'mestre', estados, mochila: [], perto: true, agoraMs: Date.now() })
  return 'recusa' in plano ? null : { plano, nome: nomeDoAcionavel(map, onde.acionavel) }
}

/** Roda a lista do acionável e devolve o que o aviso mostra, com o Desfazer. `null` = nada a rodar. */
function rodarAutomacaoEm(onde: OndeAcionar, modo: Modo, fixas: ReadonlySet<string>, aoRodar: AoRodar): AutomacaoFeita | null {
  const agora = planoDeAgora(onde)
  if (agora === null) return null
  const entrega: Entrega = { onde, modo, fixas, aoRodar, relogios: new RelogiosDaLista() }
  if (!rodarPlano(entrega, agora.plano, modo)) return null
  const desfazer = () => {
    entrega.relogios.cancelar()
    const map = mapaDaCena(onde.sceneId)
    const automacao = map === null ? undefined : automacaoNoMapa(map, onde.acionavel)
    const volta = automacao === undefined ? null : planoDoDesfazer(automacao)
    // O Desfazer do aviso é do jogador (fora do Ctrl+Z); o do mestre é o próprio Ctrl+Z.
    if (volta !== null) rodarPlano({ ...entrega, relogios: new RelogiosDaLista() }, volta, 'jogador')
  }
  return { nome: agora.nome, quantas: agora.plano.passos.length, desfazer }
}

const ondeDoToque = (toque: ToqueDaAutomacao): OndeAcionar => ({ acionavel: toque.origem, ...(toque.sceneId === undefined ? {} : { sceneId: toque.sceneId }) })

/** O que o "Acionar agora" usa da sala aberta (a `HostBridge`): quem joga, o recado só dele, o som e a tela nova. */
export type SalaDaAutomacao = Pick<HostBridge, 'players' | 'playerNote' | 'notifyMapChanged' | 'tocarSomAoVivo'>

/** A sala aberta de agora; `null` = sala fechada. Quem liga é `useSalaAbertaNoEditor` (`ligarSalaAAutomacao`). */
let salaAberta: () => SalaDaAutomacao | null = () => null

/** Liga o "Acionar agora" à sala aberta do App (`null` desliga: sem sala, só o mestre vê o mundo mudar). */
export function ligarSalaAAutomacao(fonte: (() => SalaDaAutomacao | null) | null): void {
  salaAberta = fonte ?? (() => null)
}

/**
 * A entrega do "Acionar agora" à sala aberta, no molde da do toque do jogador (`net/ponte/automacaoNaPonte.ts`): a tela
 * nova a todos e cada frase e cada som do Avisar às donas das fichas na sala. O "a quem tocou" não tem a quem ir: foi
 * o mestre.
 */
function entregaNaSalaAberta(rodada: RodadaDaAutomacao): void {
  const sala = salaAberta()
  if (sala === null) return
  sala.notifyMapChanged()
  const jogadores = sala.players()
  for (const aviso of rodada.avisos) {
    if (aviso.para !== 'fichas') continue
    const para = jogadores.filter((j) => j.tokenIds.some((id) => aviso.fichas.includes(id))).map((j) => j.playerId)
    if (aviso.frase !== '') for (const playerId of para) sala.playerNote(playerId, aviso.frase)
    if (aviso.som !== undefined && para.length > 0) sala.tocarSomAoVivo(pedidoDoSomDoAviso(aviso.som), { tipo: 'escolhidos', playerIds: para })
  }
}

/** As fichas dos jogadores da sala aberta: a rotina de um estado trocado não as leva ao posto (como no toque). */
function fichasDaSalaAberta(): ReadonlySet<string> {
  return new Set((salaAberta()?.players() ?? []).flatMap((jogador) => jogador.tokenIds))
}

/**
 * O "ACIONAR AGORA" do mestre (o botão da ficha, fatia d2, pela fachada `servicos/automacao.ts`): roda a MESMA lista
 * que o toque do jogador, com força (ignora quem aciona, só de perto, trava e emperrada). O passo de agora na cena
 * aberta é um passo do Ctrl+Z; a troca de estado, os relógios, os passos com atraso e a esteira seguem fora dele (como
 * o painel de estados). `aoRodar` ausente = a entrega à sala aberta (fatia f: o Avisar do mestre chega a quem está na
 * sala; sem sala, só o mestre vê). Devolve `null` quando não há nada a rodar.
 */
export function acionarDoMestre(onde: OndeAcionar, opcoes: { aoRodar?: AoRodar; fixas?: ReadonlySet<string> } = {}): AutomacaoFeita | null {
  return rodarAutomacaoEm(onde, 'mestre', opcoes.fixas ?? fichasDaSalaAberta(), opcoes.aoRodar ?? entregaNaSalaAberta)
}

export const automacaoNoApp: Pick<HostBridgeDeps, 'previaDaAutomacao' | 'rodarAutomacao' | 'getEstadosDoMundo'> = {
  previaDaAutomacao: (toque): PreviaDaAutomacao | null => {
    const agora = planoDeAgora(ondeDoToque(toque))
    return agora === null ? null : { nome: agora.nome, quantas: agora.plano.passos.length }
  },

  rodarAutomacao: (toque, fixas, aoRodar) => rodarAutomacaoEm(ondeDoToque(toque), 'jogador', fixas, aoRodar),

  getEstadosDoMundo: () => useAdventureStore.getState().adventure?.estados ?? [],
}
