import type { CamadaId, MapData, Token } from '../types/map'
import { pisoDe } from '../lib/pisos'
import { contextoDoJogador } from '../lib/camadas/doJogador'
import { ehCamadaPadrao } from '../lib/camadas/padrao'
import { VULTO_NAME, ehVulto } from '../lib/nomeDoVulto'
import { pontoNoCorpo, temCorpo } from '../regras/veiculo/corpo'

/**
 * ONDE VI O COLEGA PELA ÚLTIMA VEZ. A ficha alheia que sai do pacote do
 * jogador (andou para fora da visão, entrou atrás de uma porta, foi para outra
 * cena) deixa um contorno apagado no último ponto em que ele a RECEBEU, com
 * "há N s", até ela voltar, a cena mudar ou passarem 2 minutos.
 *
 * A memória é só do cliente: nada novo sai do host, e o que fica guardado é o
 * que o recorte (`lib/fogFilter.ts`) já entregou — posição, tamanho e o nome
 * público que chegaram. Por isso o contorno nunca conta onde a ficha está
 * AGORA, nem o que a névoa, a zona oculta ou o mestre esconderam.
 *
 * CAMADA ESCONDIDA APAGA O AVISTAMENTO (decisão do usuário, fatias 3b/4b): a
 * ficha que some porque o mestre escondeu a camada dela dos jogadores não vira
 * contorno, e o contorno que já existia some. A camada sumiu quando sai da
 * lista do pacote (`camadasDoJogador`; ausente = só as padrão, menos as de
 * `hiddenLayers` no mapa de antes). Livre que esvazia também sai da lista: a
 * ficha que era a única dela e saiu da visão perde o contorno (nada vaza).
 */

/**
 * O VULTO NÃO APAGA O CONTORNO. Apagar "Barão · há 12 s" no instante em que um vulto aparece longe diria quem ele é. Fora da batalha o
 * vulto que aparece vem com id próprio (`net/apelidosDoVulto.ts`), que vale só até ele sair da tela: daí o contorno dele, e o de quem ele
 * mostrou ser, saem pelo nome (`contornosQueAcabam`).
 */
const viuQuemEra = (visto: Pick<SeenToken, 'name'>): boolean => visto.name !== '' && visto.name !== VULTO_NAME

/** Quanto tempo o contorno fica na tela depois que a ficha sai da visão. */
export const LAST_SEEN_TTL_MS = 120_000

/** Rótulo da camada no `world` da PlayerView: é por ele que o teste a acha. */
export const LAST_SEEN_LAYER_LABEL = 'ultimo-avistamento'

const MS_PER_SECOND = 1000
const SECONDS_PER_MINUTE = 60

/** Como a ficha estava no último pacote em que chegou. */
export interface SeenToken {
  /** O nome como chegou (o público; `''` = sem rótulo). */
  readonly name: string
  readonly x: number
  readonly y: number
  readonly size: number
  /** Direção do último passo visto, em radianos (`atan2`, y para baixo); `null` = nunca a viu andar. */
  readonly heading: number | null
  /** VEÍCULO COM CORPO: a ficha era um objeto do mapa, e pode voltar a ser. */
  readonly corpo?: true
  /** Em cima de que veículo com corpo ela estava, por id. Ausente = a pé. */
  readonly noVeiculo?: string
  /** Chegou sem rosto: o id dela acaba quando ela sai da tela, e a volta vem com outro. */
  readonly foiVulto?: true
}

export interface LastSeenGhost extends SeenToken {
  readonly tokenId: string
  /** `Date.now()` do pacote em que a ficha deixou de chegar. */
  readonly lostAt: number
}

export interface LastSeenMemory {
  /** Cena dos pacotes lembrados; `null` = nenhum ainda. */
  readonly mapId: string | null
  /**
   * PISOS: o piso dos pacotes lembrados (o das fichas dele). O contorno é de um
   * ponto DESTE piso: quem sobe a escada não leva o do térreo para cima.
   * Ausente = térreo.
   */
  readonly piso?: number
  /** Fichas alheias do último pacote, por id. */
  readonly seen: ReadonlyMap<string, SeenToken>
  /** Fichas que saíram do pacote nesta cena, por id. */
  readonly ghosts: ReadonlyMap<string, LastSeenGhost>
  /**
   * A camada de cada ficha lembrada (vista ou contorno), por id: a do pacote
   * em que chegou por último. Fora do contorno de propósito: ele é só a forma.
   */
  readonly camadas: ReadonlyMap<string, CamadaId>
}

export const EMPTY_LAST_SEEN: LastSeenMemory = { mapId: null, seen: new Map(), ghosts: new Map(), camadas: new Map() }

/** A camada da ficha sem camada escolhida. */
const CAMADA_DAS_FICHAS: CamadaId = 'tokens'

function headingOf(before: SeenToken | undefined, x: number, y: number): number | null {
  if (before === undefined) return null
  const dx = x - before.x
  const dy = y - before.y
  // Parada entre dois pacotes: vale o passo de antes.
  if (dx === 0 && dy === 0) return before.heading
  return Math.atan2(dy, dx)
}

function isLive(ghost: LastSeenGhost, now: number): boolean {
  return now - ghost.lostAt < LAST_SEEN_TTL_MS
}

/** Os campos do pacote que dizem que camadas o jogador vê. */
type CamposDoPacote = Pick<MapData, 'camadasDoJogador'> & Partial<Pick<MapData, 'hiddenLayers'>>

/** A camada ainda está no pacote: na lista dele, ou (lista ausente) é padrão e não está oculta no sentido antigo. */
function camadaNoPacote(camada: CamadaId, pacote: CamposDoPacote): boolean {
  const lista = pacote.camadasDoJogador
  if (lista !== undefined) return lista.some((c) => c.id === camada)
  // `hiddenLayers` ausente (pacote sem o campo) = nada oculto no sentido antigo.
  return ehCamadaPadrao(camada) && !(pacote.hiddenLayers ?? []).includes(camada)
}

/**
 * Os contornos que este pacote acaba e o id não diz, porque o do vulto muda a cada passagem:
 * - o vulto ganhou rosto na frente dela: some o contorno daquele nome;
 * - quem foi vulto volta de rosto: some o contorno que ele deixou com esse nome;
 * - um vulto aparece: some o do último vulto que saiu. Sem isto, quem entra e sai do escuro deixaria um contorno a cada volta.
 * O contorno de um xará que nunca foi vulto fica.
 */
function contornosQueAcabam(ghosts: LastSeenMemory['ghosts'], before: LastSeenMemory['seen'], seen: LastSeenMemory['seen']): ReadonlySet<string> {
  const revelados = new Set<string>()
  const voltaramDeRosto = new Set<string>()
  let vultosNovos = 0
  for (const [id, agora] of seen) {
    const antes = before.get(id)
    if (antes === undefined && viuQuemEra(agora)) voltaramDeRosto.add(agora.name)
    else if (antes === undefined && agora.foiVulto === true && !ghosts.has(id)) vultosNovos += 1
    else if (antes !== undefined && agora.foiVulto === true && !viuQuemEra(antes) && viuQuemEra(agora)) revelados.add(agora.name)
  }
  const deVulto = [...ghosts.values()].filter((ghost) => ghost.foiVulto === true)
  const semRosto = deVulto.filter((ghost) => !viuQuemEra(ghost))
  return new Set([
    ...[...ghosts.values()].filter((ghost) => revelados.has(ghost.name)).map((ghost) => ghost.tokenId),
    ...deVulto.filter((ghost) => voltaramDeRosto.has(ghost.name)).map((ghost) => ghost.tokenId),
    ...semRosto.slice(Math.max(0, semRosto.length - vultosNovos)).map((ghost) => ghost.tokenId),
  ])
}

/**
 * Lembra o pacote que acabou de chegar. Ficha alheia que estava no pacote
 * anterior e não está neste vira contorno; a que voltou apaga o dela; a do
 * próprio jogador nunca entra. Cena nova começa do zero: o contorno é de um
 * ponto DESTA cena. A ficha (ou o contorno) cuja camada saiu do pacote não
 * fica como contorno: camada escondida apaga o avistamento. A que está em
 * `semMarca` (o mestre a esconde: `net/protocoloDoAvistamento.ts`) some sem
 * contorno: parado na beira, ele diria por onde ela entrou.
 */
export function rememberSnapshot(
  memory: LastSeenMemory,
  snapshot: Pick<MapData, 'id' | 'tokens'> & Partial<Pick<MapData, 'props' | 'grid'>> & CamposDoPacote,
  ownTokenIds: readonly string[],
  now: number,
  semMarca: readonly string[] = [],
): LastSeenMemory {
  const own = new Set(ownTokenIds)
  // O pacote só traz o piso do grupo (`lib/fogFilter.ts`): a ficha dele diz qual.
  // Piso novo é cena nova: o contorno do térreo não é desenhado no 1º piso.
  // Pacote sem ficha nenhuma não diz o piso: vale o de antes.
  const piso = pisoDoPacote(snapshot.tokens, own) ?? memory.piso ?? 0
  const sameScene = memory.mapId === snapshot.id && (memory.piso ?? 0) === piso
  const before = sameScene ? memory.seen : new Map<string, SeenToken>()
  const camadasAntes = sameScene ? memory.camadas : new Map<string, CamadaId>()
  // Toda ficha lembrada tem camada; uma que não tenha (não deveria acontecer) vale a padrão das fichas.
  const camadaAntes = (id: string): CamadaId => camadasAntes.get(id) ?? CAMADA_DAS_FICHAS
  const seen = new Map<string, SeenToken>()
  const camadas = new Map<string, CamadaId>()
  const contexto = contextoDoJogador(snapshot)
  const { grid } = snapshot
  const veiculos = grid === undefined ? [] : snapshot.tokens.filter(temCorpo).map((v) => ({ id: v.id, leva: (t: Token) => pontoNoCorpo(v, grid, t) }))
  for (const token of snapshot.tokens) {
    if (own.has(token.id)) continue
    const noVeiculo = token.corpo === undefined ? veiculos.find((v) => v.leva(token))?.id : undefined
    const antes = before.get(token.id)
    const foiVulto = antes === undefined ? ehVulto(token) : antes.foiVulto === true
    seen.set(token.id, { name: token.name, x: token.x, y: token.y, size: token.size, heading: headingOf(antes, token.x, token.y), ...(token.corpo === undefined ? {} : { corpo: true }), ...(noVeiculo === undefined ? {} : { noVeiculo }), ...(foiVulto ? { foiVulto: true } : {}) })
    camadas.set(token.id, contexto.camadaDe('ficha', token))
  }
  const ghosts = new Map<string, LastSeenGhost>()
  const guardar = (ghost: LastSeenGhost): void => {
    ghosts.set(ghost.tokenId, ghost)
    if (!seen.has(ghost.tokenId)) camadas.set(ghost.tokenId, camadaAntes(ghost.tokenId))
  }
  if (sameScene) {
    const acabam = contornosQueAcabam(memory.ghosts, before, seen)
    for (const [id, ghost] of memory.ghosts) {
      const agora = seen.get(id)
      const segue = !acabam.has(id) && (agora === undefined || (viuQuemEra(ghost) && !viuQuemEra(agora)))
      if (segue && !own.has(id) && isLive(ghost, now) && camadaNoPacote(camadaAntes(id), snapshot)) guardar(ghost)
    }
  }
  for (const [id, last] of before) {
    if (seen.has(id) || own.has(id) || semMarca.includes(id) || !camadaNoPacote(camadaAntes(id), snapshot)) continue
    // "Virar objeto de novo": ele não sumiu, está ali parado como objeto.
    if (last.corpo === true && (snapshot.props ?? []).some((p) => p.x === last.x && p.y === last.y)) continue
    // Quem estava no carro segue nele: com o carro ainda à vista, o contorno seria um disco vazio em cima do carro.
    if (last.noVeiculo !== undefined && seen.has(last.noVeiculo)) continue
    // O vulto que some não toma o lugar do contorno com nome.
    if (!viuQuemEra(last) && ghosts.has(id)) continue
    guardar({ tokenId: id, ...last, lostAt: now })
  }
  return { mapId: snapshot.id, ...(piso === 0 ? {} : { piso }), seen, ghosts, camadas }
}

/** O piso do pacote: o da ficha dele (todas as fichas do pacote são do piso do grupo); sem ficha dele, o de qualquer uma. */
function pisoDoPacote(tokens: readonly Token[], own: ReadonlySet<string>): number | undefined {
  const referencia = tokens.find((t) => own.has(t.id)) ?? tokens[0]
  return referencia === undefined ? undefined : pisoDe(referencia)
}

/** Tira da memória os contornos vencidos; nada vencido = a mesma memória (o chamador compara por referência). */
export function forgetExpired(memory: LastSeenMemory, now: number): LastSeenMemory {
  const live = liveGhosts(memory, now)
  if (live.length === memory.ghosts.size) return memory
  return { ...memory, ghosts: new Map(live.map((ghost) => [ghost.tokenId, ghost])) }
}

/** Contornos ainda na tela neste instante. */
export function liveGhosts(memory: LastSeenMemory, now: number): LastSeenGhost[] {
  return [...memory.ghosts.values()].filter((ghost) => isLive(ghost, now))
}

/** "Ana · há 12 s", "há 1 min": o nome só quando existe e os nomes estão ligados. */
export function lastSeenLabel(ghost: Pick<LastSeenGhost, 'name' | 'lostAt'>, now: number, showName: boolean): string {
  const seconds = Math.max(0, Math.floor((now - ghost.lostAt) / MS_PER_SECOND))
  const age = seconds < SECONDS_PER_MINUTE ? `há ${seconds} s` : `há ${Math.floor(seconds / SECONDS_PER_MINUTE)} min`
  return showName && ghost.name !== '' ? `${ghost.name} · ${age}` : age
}
