import { carriedItemsOf, cleanItemName, mochilaComItemDoAcervo, type ItemChange } from '../../lib/items'
import { cenarioParaJogador } from '../../lib/cenarioDoPino'
import { pecaDoPino, type PecaDeColecao } from '../../lib/colecao'
import { falasParaJogador } from '../../lib/falasDoPino'
import { pointInRing } from '../../lib/floorContour'
import { pinClueForPlayer, pinForPlayer } from '../../lib/nevoa/pinosParaJogador'
import type { AcervoDaMochila } from '../../lib/mochila/armaNaMochila'
import { isLockClosed } from '../../lib/pinLock'
import { roomsAt } from '../../lib/roomNesting'
import { mapaDoPiso } from '../../lib/pisos'
import type { EfeitoDoPino } from '../../regras/automacao/doPino'
import { temVitrine } from '../../regras/loja/naTela'
import { fraseGasta, oQueFalta, soUmaVez } from '../../regras/pinos/frases'
import { INTENCOES } from '../../regras/pinos/intencoes'
import { comAbriram, comAcharam, comDestrancado, comNota, comResolvido, comUsado } from '../../regras/pinos/mesa'
import { chegaAsFichas, estaTrancado, foraDaMesa, jaAbriu, mesmaCoisa } from '../../regras/pinos/quemVe'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import type { EfeitoDaAutomacao, MapData, Pin, Token } from '../../types/map'
import type { LeiturasDoJogador } from '../../types/cenarioEFalas'
import type { FraseDoPino, QuandoDoPino } from '../../types/mapa/pinosDeIntencao'
import type { ClueEntry, HostMessage } from '../protocol'
import type { AcontecimentoDoPino, CartaoSemPino, JeitoDeMostrar, PinosPlayerMessage } from '../protocoloDosPinos'
import type { PlayerClueContent } from '../../lib/fogFilter'
import { toWorld, type HostMapSource, type HostScene, type HostWorld } from './mundoDaSessao'
import type { PinosQueElaTem } from './registrosDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { AppliedItems, Outbound } from './tiposDosPedidos'

/**
 * OS PINOS NOVOS NA SESSÃO (31/12/2026): o toque dela, chegar perto, entrar na área, ver, achar e o tempo. Aqui se DECIDE quais frases valem e
 * o que fica escrito no pino; quem roda a lista é o motor da automação, pela ponte (`net/ponte/pinosNaPonte.ts`), e o que a lista pede ao pino
 * (mostrar, som, item, diário) volta para cá em `pinoFez`.
 *
 * O SEGREDO: só conta pino que está no recorte dela agora, ou o escondido que só falta ela achar (`PinosQueElaTem.porAchar`). Pedido sobre
 * qualquer outro morre calado. Nada disto entra no Ctrl+Z do mestre.
 */

/** Uma frase que vale agora. */
export interface FraseQueRoda {
  pinId: string
  frase: string
  /** Depois dela o pino conta como usado. */
  gasta: boolean
  paraTodos: boolean
  /** O mestre mandou agora: é o único jeito de o pino "Só eu" falar com elas. */
  aMao?: true
}
export interface PassoDosPinos {
  sceneId?: string
  /** Quem fez acontecer; `null` = o mestre ou o relógio. */
  quem: string | null
  mudar?: (map: MapData) => MapData
  frases: FraseQueRoda[]
  /** Sai depois da tela nova: o texto do cartão já está no pino dela. */
  depois: Outbound[]
}
/** O que o mestre lê: o aviso só dele, ou a batalha que espera a mão dele. */
export interface RecadoDoPino {
  tipo: 'aviso' | 'batalha'
  pinId: string
  nome: string
}
export interface PinoFez {
  /** Como o mestre o chama. */
  nome: string
  mudar: (map: MapData) => MapData
  itens: AppliedItems[]
  /** Quem recebe a cena: também é a quem vai o som da biblioteca. */
  para: string[]
  recados: RecadoDoPino[]
  /** Depois da tela nova. `gravou`: os itens entraram na mochila. */
  depois: (gravou: boolean) => Outbound[]
}

/** `ninguem`: ela só fala com jogadoras, e não há nenhuma que possa ouvir. `ja-rodou`: era "só uma vez". `falta`: há algo a escolher, ou não há frase. */
export type PorqueNaoRodou = 'ninguem' | 'ja-rodou' | 'falta'

export interface ContextoDosPinos {
  now: () => number
  randomId: () => string
  byClient: ReadonlyMap<string, string>
  players: ReadonlyMap<string, { playerId: string; name: string; clientId: string | null }>
  ownership: Record<string, string[]>
  jogando: (playerId: string) => boolean
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  seenPins: ReadonlyMap<string, PinosQueElaTem>
  rememberClue: (playerId: string, source: string, content: PlayerClueContent, from?: string, peca?: PecaDeColecao | null) => ClueEntry
  rememberPiece: (playerId: string, peca: PecaDeColecao | null, clueId: string) => HostMessage | null
  /** PRELÚDIO: o pino como a jogadora o lê, e se o texto dele está oculto a ela (`preludioNaSessao.ts`). */
  pinoPara: (playerId: string, pin: Pin) => Pin
  preludioEscondeDe: (playerId: string, pin: Pin) => boolean
  /** O que o mestre já leu e disse a ela: o "!" em "Quando eu mandar" só tem texto depois disso. */
  leiturasDe: (playerId: string) => LeiturasDoJogador
  acervo: () => Pick<AcervoDaMochila, 'paraDar'>
  itemParaElas: ItemParaElas
  /** A TV: quem a mostra, e o mapa e o piso que ela está mostrando. */
  tableClients: ReadonlySet<string>
  lerVistaDaMesa: () => { mapId: string; piso: number } | null
}

export interface SessaoDosPinos {
  /** O que o passo, a vista e o relógio fizeram acontecer desde a última conferida. */
  conferirPinos(source: HostMapSource): PassoDosPinos[]
  /** O pino foi usado: grava, e chama as frases que esperavam por ele. */
  pinosGastos(pinIds: readonly string[], sceneId: string | undefined, quem: string | null, source: HostMapSource): PassoDosPinos[]
  /** O que a frase pediu ao pino. */
  pinoFez(frase: FraseQueRoda, quem: string | null, sceneId: string | undefined, efeitos: readonly EfeitoDoPino[], source: HostMapSource): PinoFez | null
  /** "Eu mando": as frases do mestre, ou `soEsta`. Sem passo, `porque` diz o que faltou. */
  mandarNoPino(pinId: string, source: HostMapSource, soEsta?: string): { passos: PassoDosPinos[]; porque: PorqueNaoRodou }
  /** Quando a próxima frase de tempo vence; `null` = nenhuma espera. */
  proximaHoraDosPinos(source: HostMapSource): number | null
}

const MINUTO_MS = 60_000
/** O teto do robô, não o do dedo. */
const TOQUE_MIN_MS = 180
/** "Pisar nele": a meia casa e um pouco, do centro da ficha ao pino. */
const PISAR = 0.6
/** Colado no escuro ainda conta como perto. */
const COLADO = 1
const NADA: HostResult = { outbound: [] }

interface Lugar {
  x: number
  y: number
}
interface OndeEstava {
  mapId: string
  fichas: ReadonlyMap<string, Lugar>
}

/** A menor distância do trecho andado ao pino, no lado que o mapa usa. */
function distanciaDoTrecho(de: Lugar, ate: Lugar, p: Lugar): number {
  const [dx, dy] = [ate.x - de.x, ate.y - de.y]
  const tamanho = dx * dx + dy * dy
  const t = tamanho === 0 ? 1 : Math.min(1, Math.max(0, ((p.x - de.x) * dx + (p.y - de.y) * dy) / tamanho))
  return Math.hypot(de.x + dx * t - p.x, de.y + dy * t - p.y)
}

const comPino = (id: string, mudar: (pin: Pin) => Pin) => (map: MapData): MapData => {
  const pin = map.pins.find((p) => p.id === id)
  const novo = pin === undefined ? undefined : mudar(pin)
  return novo === undefined || novo === pin ? map : { ...map, pins: map.pins.map((p) => (p.id === id ? novo : p)) }
}
const emSeguida = (...contas: ((map: MapData) => MapData)[]) => (map: MapData): MapData => contas.reduce((m, conta) => conta(m), map)

const REPARAM: ReadonlySet<QuandoDoPino['tipo']> = new Set<QuandoDoPino['tipo']>(['perto', 'entrar', 'ver'])
/** Os pinos que olham o passo dela, uma vez por mapa: numa cena de 300 pinos quase nenhum olha. */
const reparam = new WeakMap<readonly Pin[], readonly Pin[]>()
function pinosQueReparam({ pins }: MapData): readonly Pin[] {
  const feitos = reparam.get(pins) ?? pins.filter(({ estilo, regra }) => estilo !== undefined && (regra?.escondido !== undefined || regra?.frases?.some(({ ligada, quando }) => ligada && REPARAM.has(quando.tipo)) === true))
  reparam.set(pins, feitos)
  return feitos
}

const roda = (pin: Pin, frase: FraseDoPino): FraseQueRoda => ({ pinId: pin.id, frase: frase.id, gasta: fraseGasta(frase), paraTodos: frase.paraTodos === true })
/** As frases deste pino que valem agora. A "só uma vez" que já rodou e a que ainda falta escolher algo não valem. */
function frasesQueValem(pin: Pin, map: MapData, vale: (quando: QuandoDoPino, frase: FraseDoPino) => boolean): FraseQueRoda[] {
  return (pin.regra?.frases ?? []).flatMap((frase) =>
    frase.ligada && vale(frase.quando, frase) && !(soUmaVez(frase) && frase.lista.puxada === true) && frase.lista.efeitos.some(({ ligado }) => ligado) && oQueFalta(frase, pin, map) === null ? [roda(pin, frase)] : [])
}

/** Há o que ler ou fazer no cartão; só o nome não abre nada por cima do que a frase fez. */
const temMiolo = (pin: Pin): boolean => pin.description.trim() !== '' || pin.image !== null || pin.kind !== 'exclamacao' || pin.item !== undefined || pin.falas !== undefined || temVitrine(pin)
const temCartao = (pin: Pin): boolean => temMiolo(pin) || (pin.nome ?? '').trim() !== ''
const ABREM: ReadonlySet<EfeitoDaAutomacao['tipo']> = new Set<EfeitoDaAutomacao['tipo']>(['mostrar', 'levar'])
const FALAM_COM_ELAS: ReadonlySet<EfeitoDaAutomacao['tipo']> = new Set<EfeitoDaAutomacao['tipo']>(['mostrar', 'levar', 'som', 'darItem', 'guardar', 'aparecer'])
/** Os efeitos ligados das frases que vão rodar. */
const efeitosDas = (pin: Pin, frases: readonly FraseQueRoda[]): EfeitoDaAutomacao[] =>
  (pin.regra?.frases ?? []).filter(({ id }) => frases.some(({ frase }) => frase === id)).flatMap(({ lista }) => lista.efeitos.filter(({ ligado }) => ligado))
/** Rodou e some: o cartão vai inteiro, porque o pino dela não fica para segurar o texto. */
const someDepois = (pin: Pin, frases: readonly FraseQueRoda[]): boolean => pin.regra?.depois === 'some' && frases.some(({ gasta }) => gasta)
const nomeDoPino = (pin: Pin): string => pin.nome?.trim() || pin.regra?.lembrete?.trim() || 'um pino sem nome'

/** `limpo` já é o pino como ELA o lê. */
function cartaoSemPino(limpo: Pin): CartaoSemPino | null {
  if (limpo.estilo === undefined) return null
  const { forma, material, icone } = limpo.estilo
  return { description: limpo.description, image: limpo.image, estilo: { forma, material, icone }, ...(limpo.nome === undefined ? {} : { nome: limpo.nome }), ...(limpo.cor === undefined ? {} : { cor: limpo.cor }), ...(limpo.cenario?.lugar === undefined ? {} : { cenario: limpo.cenario }) }
}

/** A TV não desenha o papel do pino: a cara vai sempre a mesma, só para a mensagem estar inteira. */
const CARA_NA_TV: CartaoSemPino['estilo'] = { forma: INTENCOES.algo.forma, material: INTENCOES.algo.material, icone: INTENCOES.algo.icone }

export function criarPinosNaSessao(ctx: ContextoDosPinos) {
  const { now, byClient, players, ownership, jogando, sceneFor, inPausedScene, backgroundSceneId, seenPins } = ctx
  const ondeEstavam = new Map<string, OndeEstava>()
  const ultimoToque = new Map<string, number>()
  /** As frases de tempo contam do momento em que a sessão viu o pino pela primeira vez, e rodam uma vez por sala aberta. */
  const desde = new Map<string, number>()
  const venceram = new Set<string>()

  const clienteDe = (playerId: string): string | null => players.get(playerId)?.clientId ?? null
  const aEla = (playerId: string, msg: HostMessage): Outbound[] => {
    const clientId = clienteDe(playerId)
    return clientId === null ? [] : [{ clientId, msg }]
  }
  const acontece = (playerId: string, oque: AcontecimentoDoPino): Outbound[] => aEla(playerId, { type: 'pino.acontece', ...oque })
  const fichasDe = (playerId: string, map: MapData): Token[] => {
    const dela = new Set(ownership[playerId] ?? [])
    return map.tokens.filter(({ id }) => dela.has(id))
  }
  const ids = (fichas: readonly Token[]): string[] => fichas.map(({ id }) => id)
  const cenas = (world: HostWorld): HostScene[] => [world.open, ...world.background]
  const cenaDe = (sceneId: string | undefined, world: HostWorld): HostScene | undefined => (sceneId === undefined || sceneId === world.open.sceneId ? world.open : world.background.find((s) => s.sceneId === sceneId))
  /** Quem joga, conectado e nesta cena. */
  const naCena = (scene: HostScene, world: HostWorld): string[] =>
    [...players.values()].filter(({ playerId, clientId }) => clientId !== null && jogando(playerId) && sceneFor(playerId, world)?.map.id === scene.map.id).map(({ playerId }) => playerId)

  /** "Para todos" não passa por cima de "quem vê": o pino de alguns, ou de quem tem a perícia, conta só a eles. */
  function chegariaA(pin: Pin, fichas: readonly string[]): boolean {
    const { escondido: _escondido, depois: _depois, ...regra } = pin.regra ?? {}
    return chegaAsFichas({ ...pin, secret: false, regra }, fichas, undefined)
  }
  const alcanca = (pin: Pin, playerId: string, map: MapData): boolean => chegariaA(pin, ids(fichasDe(playerId, map)))
  /** Quem não tem ficha nenhuma, como a TV: só o pino que não é de alguns nem pede perícia. */
  const paraQualquerUm = (pin: Pin): boolean => chegariaA(pin, [])

  /** O pino que ela tem na tela, com o do mestre ao lado; `null` = para ela não existe. */
  function pinoDela(clientId: string, pinId: string, world: HostWorld) {
    const playerId = byClient.get(clientId)
    if (playerId === undefined || !jogando(playerId)) return null
    const scene = sceneFor(playerId, world)
    const tela = seenPins.get(playerId)
    if (scene === null || tela === undefined || tela.mapId !== scene.map.id) return null
    const naTela = tela.pins.find(({ id }) => id === pinId)
    const pin = scene.map.pins.find(({ id }) => id === pinId)
    const fichas = fichasDe(playerId, scene.map)
    if (naTela === undefined || pin?.estilo === undefined || pin.hidden === true || !chegaAsFichas(pin, ids(fichas), scene.map.pinosDoMapa)) return null
    return { playerId, scene, naTela, pin, fichas }
  }

  /** O "!" em "Quando eu mandar" que o mestre ainda não leu para ela: nem o texto nem o nome dele saem. */
  const esperaOMestre = (playerId: string, pin: Pin): boolean => pin.kind === 'exclamacao' && pin.quando === 'mandar' && !ctx.leiturasDe(playerId).cenarios.has(pin.id)

  /**
   * O pino do mestre como ELA o lê, pelas portas de todo cartão que sai do recorte: o Prelúdio, o "!" que espera o mestre e as falas ditas a ela.
   * `null` = o texto dele ainda é segredo para ela, e nada sai.
   */
  function comoElaLe(playerId: string, pin: Pin): Pin | null {
    if (esperaOMestre(playerId, pin) || ctx.preludioEscondeDe(playerId, pin)) return null
    const [lido, leituras] = [ctx.pinoPara(playerId, pin), ctx.leiturasDe(playerId)]
    const longe = seenPins.get(playerId)?.pins.find(({ id }) => id === pin.id)?.longe === true
    const limpo = falasParaJogador(cenarioParaJogador(pinForPlayer(lido, [], 0, !longe, true), lido, leituras), lido, leituras)
    return { ...limpo, estilo: pin.estilo }
  }

  /** O pino como está na tela dela agora; `undefined` = não está. */
  const naTelaDela = (playerId: string, pinId: string): Pin | undefined => seenPins.get(playerId)?.pins.find(({ id }) => id === pinId)

  /**
   * A ANIMAÇÃO DO LUGAR NA TV. Quem estiver na sala a vê, então ela só toca o que TODAS as desta cena receberam agora, com a mesma imagem e o
   * mesmo nome: `recebeu` devolve o pino que abriu na tela de cada uma, e a que ficou sem a animação cala a TV. O texto nunca vai.
   */
  function naTv(pin: Pin, scene: HostScene, world: HostWorld, recebeu: (playerId: string) => Pin | null | undefined): Outbound[] {
    const vista = ctx.lerVistaDaMesa()
    if (pin.cenario?.lugar === undefined || vista?.mapId !== scene.map.id || vista.piso !== (pin.piso ?? 0) || !paraQualquerUm(pin)) return []
    const delas = naCena(scene, world).map((playerId) => {
      const dela = recebeu(playerId)
      return dela?.cenario?.lugar === undefined ? null : { ...(dela.nome === undefined ? {} : { nome: dela.nome }), image: dela.image, cenario: dela.cenario }
    })
    const cena = delas[0] ?? null
    if (cena === null || delas.some((outra) => JSON.stringify(outra) !== JSON.stringify(cena))) return []
    const cartao: CartaoSemPino = { description: '', estilo: CARA_NA_TV, ...cena }
    return [...ctx.tableClients].map((clientId) => ({ clientId, msg: { type: 'pino.acontece', pinId: pin.id, cartao } }))
  }

  /** A pista no diário dela, com o nome do pino por título, e a peça de coleção que ele traz. Pino sem texto nem foto não é pista. */
  function noDiario(playerId: string, map: MapData, pin: Pin): Outbound[] {
    const lido = comoElaLe(playerId, pin)
    if (lido === null) return []
    const falas = (lido.falasVisiveis ?? []).map(({ etiqueta, quem, texto }) => `${quem === undefined ? etiqueta : `${etiqueta}, ${quem}`}: ${texto}`)
    const pista = pinClueForPlayer(falas.length === 0 ? lido : { ...lido, description: falas.join('\n\n') })
    if (pista === null) return []
    const peca = pecaDoPino(pin)
    const clue = ctx.rememberClue(playerId, `pino|${map.id}|${pin.id}`, lido.nome === undefined ? pista : { ...pista, title: lido.nome }, undefined, peca)
    const colecoes = ctx.rememberPiece(playerId, peca, clue.id)
    return [...aEla(playerId, { type: 'clue.added', clue }), ...(colecoes === null ? [] : aEla(playerId, colecoes))]
  }
  /** Abrir a peça de uma coleção já a junta, como no pino de antes. */
  const aPeca = (playerId: string, map: MapData, pin: Pin): Outbound[] => (pecaDoPino(pin) === null ? [] : noDiario(playerId, map, pin))

  function tocar(clientId: string, pinId: string, world: HostWorld): HostResult {
    const achado = pinoDela(clientId, pinId, world)
    if (achado === null) return NADA
    const { playerId, scene, naTela, pin, fichas } = achado
    const agora = now()
    if (agora - (ultimoToque.get(playerId) ?? -TOQUE_MIN_MS) < TOQUE_MIN_MS) return NADA
    ultimoToque.set(playerId, agora)
    const so = (oque: Omit<AcontecimentoDoPino, 'pinId'>): HostResult => ({ outbound: acontece(playerId, { pinId, ...oque }) })
    // Cena pausada: o que ela já leu continua à mão; nada novo acontece.
    if (inPausedScene(scene)) return jaAbriu(pin, ids(fichas)) && !estaTrancado(pin) ? so({ mostrar: 'cartao' }) : NADA
    // "Só de perto" e ela está longe: o cartão de hoje já diz para chegar perto.
    if (naTela.longe === true) return so({ mostrar: 'cartao' })
    if (isLockClosed(pin)) return so({ trancado: 'palavra' })
    const pede = pin.mesa?.destrancado === true ? undefined : pin.regra?.pedeItem
    if (pede !== undefined && !fichas.some((ficha) => carriedItemsOf(ficha).some(({ nome }) => mesmaCoisa(nome, pede)))) return so({ trancado: 'item' })
    if (esperaOMestre(playerId, pin)) return so({ nada: true })
    const frases = frasesQueValem(pin, scene.map, ({ tipo }) => tipo === 'clicar')
    // A frase que não abre nada não esconde o que o pino tem: o cartão abre junto, e o ponto de novo se apaga.
    const abre = !efeitosDas(pin, frases).some(({ tipo }) => ABREM.has(tipo))
    const mostrar = abre && (frases.length === 0 ? temCartao(pin) : temMiolo(pin))
    const lido = mostrar && someDepois(pin, frases) ? comoElaLe(playerId, pin) : null
    const cartao = lido === null ? null : cartaoSemPino(lido)
    const mudar = comPino(pinId, (p) => {
      const destrancado = pede === undefined ? p : comDestrancado(p)
      return abre ? comAbriram(destrancado, ids(fichas)) : destrancado
    })
    const depois = pede === undefined && frases.length > 0 && !mostrar ? [] : acontece(playerId, { pinId, ...(pede === undefined ? {} : { destrancou: true }), ...(mostrar ? { mostrar: 'cartao', ...(cartao === null ? {} : { cartao }) } : frases.length === 0 ? { nada: true } : {}) })
    if (abre) depois.push(...aPeca(playerId, scene.map, pin))
    return { outbound: [], pinos: [{ ...backgroundSceneId(scene, world), quem: playerId, mudar, frases, depois }] }
  }

  function escrever(clientId: string, pinId: string, world: HostWorld, conta: (pin: Pin, fichas: string[]) => Pin): HostResult {
    const achado = pinoDela(clientId, pinId, world)
    // Só escreve no que ela já leu: anotar num pino fechado contaria que ele guarda algo.
    if (achado === null || !jaAbriu(achado.pin, ids(achado.fichas))) return NADA
    const { playerId, scene, fichas } = achado
    return { outbound: [], pinos: [{ ...backgroundSceneId(scene, world), quem: playerId, mudar: comPino(pinId, (p) => conta(p, ids(fichas))), frases: [], depois: [] }] }
  }

  function guardar(clientId: string, pinId: string, world: HostWorld): HostResult {
    const achado = pinoDela(clientId, pinId, world)
    if (achado === null || estaTrancado(achado.pin) || !jaAbriu(achado.pin, ids(achado.fichas))) return NADA
    return { outbound: noDiario(achado.playerId, achado.scene.map, achado.pin) }
  }

  /** A página antiga não conhece `pino.tocar`: o "li a pista" dela, num pino novo, é o toque. `null` = o pino é de antes. */
  function pistaComoToque(clientId: string, pinId: string, world: HostWorld): HostResult | null {
    const playerId = byClient.get(clientId)
    const pin = playerId === undefined ? undefined : seenPins.get(playerId)?.pins.find(({ id }) => id === pinId)
    return pin?.estilo === undefined ? null : tocar(clientId, pinId, world)
  }

  function handlePinos(clientId: string, msg: PinosPlayerMessage, world: HostWorld): HostResult {
    switch (msg.type) {
      case 'pino.tocar':
        return tocar(clientId, msg.pinId, world)
      case 'pino.notar':
        return escrever(clientId, msg.pinId, world, (pin, fichas) => comNota(pin, fichas, msg.nota.trim()))
      case 'pino.resolver':
        return escrever(clientId, msg.pinId, world, (pin) => comResolvido(pin, msg.resolvido))
      case 'pino.guardar':
        return guardar(clientId, msg.pinId, world)
    }
  }

  /** O passo de UMA jogadora: o que ela achou, de que chegou perto, onde entrou e o que passou a ver. */
  function passoDela(playerId: string, scene: HostScene, world: HostWorld): PassoDosPinos[] {
    const { map } = scene
    const fichas = fichasDe(playerId, map)
    const antes = ondeEstavam.get(playerId)
    ondeEstavam.set(playerId, { mapId: map.id, fichas: new Map(fichas.map(({ id, x, y }) => [id, { x, y }])) })
    const tela = seenPins.get(playerId)
    const olham = pinosQueReparam(map)
    if (olham.length === 0 || tela === undefined || tela.mapId !== map.id) return []
    // A primeira conferida da sala só anota onde cada uma está: reabrir a mesa não dispara armadilha.
    const chegouAgora = antes !== undefined && antes.mapId !== map.id
    const trechos = fichas.flatMap((ficha) => {
      const de = chegouAgora ? null : antes?.fichas.get(ficha.id)
      return de === undefined ? [] : [{ ficha, de }]
    })
    const naTela = new Set(tela.pins.map(({ id }) => id))
    const emCasas = (d: number): number => d / map.grid
    return olham.flatMap((pin): PassoDosPinos[] => {
      const porAchar = naTela.has(pin.id) ? undefined : tela.porAchar.get(pin.id)
      if (!naTela.has(pin.id) && porAchar === undefined) return []
      const aVista = porAchar ?? tela.aVista.has(pin.id)
      const mesmoPiso = (ficha: Token): boolean => (ficha.piso ?? 0) === (pin.piso ?? 0)
      const daqui = fichas.filter(mesmoPiso)
      const quem = ids(fichas)
      const mudancas: ((map: MapData) => MapData)[] = []
      const depois: Outbound[] = []
      const casas = pin.regra?.escondido?.casas ?? 0
      if (porAchar === true && casas > 0 && daqui.some((ficha) => emCasas(Math.hypot(ficha.x - pin.x, ficha.y - pin.y)) <= casas)) {
        mudancas.push(comPino(pin.id, (p) => comAcharam(p, quem)))
        depois.push(...acontece(playerId, { pinId: pin.id, achou: true }))
      }
      const andou = trechos.filter(({ ficha }) => mesmoPiso(ficha))
      const chegou = (raio: number): boolean => andou.some(({ ficha, de }) => {
        const [d0, d1] = [de === null ? Infinity : emCasas(Math.hypot(de.x - pin.x, de.y - pin.y)), emCasas(distanciaDoTrecho(de ?? ficha, ficha, pin))]
        return d0 > raio && d1 <= raio && (aVista || d1 <= COLADO)
      })
      /** Dentro da sala ou da zona oculta `area`, no piso da ficha. */
      const estaEm = (area: string, ficha: Token, ponto: Lugar): boolean => {
        const { regions, concealZones = [] } = mapaDoPiso(map, ficha.piso ?? 0)
        return roomsAt(regions, ponto).some(({ id }) => id === area) || concealZones.some(({ id, points }) => id === area && pointInRing(ponto, points))
      }
      const entrou = (area: string): boolean => trechos.some(({ ficha, de }) => estaEm(area, ficha, ficha) && (de === null || !estaEm(area, ficha, de)))
      // "Ver" é uma vez por pessoa: voltar ao mesmo corredor não conta a mesma coisa de novo.
      const primeiraVista = naTela.has(pin.id) && aVista && !quem.some((id) => pin.mesa?.acharam?.includes(id) === true || pin.mesa?.abriram?.includes(id) === true)
      const frases = estaTrancado(pin) ? [] : frasesQueValem(pin, map, (quando) => {
        if (quando.tipo === 'perto') return chegou(Math.max(PISAR, quando.casas))
        if (quando.tipo === 'entrar') return entrou(quando.area)
        return quando.tipo === 'ver' && (primeiraVista || mudancas.length > 0)
      })
      if (frases.length > 0 && naTela.has(pin.id) && aVista) mudancas.push(comPino(pin.id, (p) => comAcharam(p, quem)))
      if (mudancas.length === 0 && frases.length === 0) return []
      return [{ ...backgroundSceneId(scene, world), quem: playerId, ...(mudancas.length === 0 ? {} : { mudar: emSeguida(...mudancas) }), frases, depois }]
    })
  }

  /** As frases de tempo desta mesa, com a hora em que vencem. */
  function deTempo(world: HostWorld): { scene: HostScene; pin: Pin; frase: FraseDoPino; chave: string; vence: number }[] {
    return cenas(world).flatMap((scene) => scene.map.pins.flatMap((pin) => (pin.regra?.frases ?? []).flatMap((frase) => {
      if (!frase.ligada || frase.quando.tipo !== 'minutos') return []
      const chave = `${scene.map.id}|${pin.id}|${frase.id}`
      const inicio = desde.get(chave) ?? now()
      desde.set(chave, inicio)
      return venceram.has(chave) ? [] : [{ scene, pin, frase, chave, vence: inicio + frase.quando.minutos * MINUTO_MS }]
    })))
  }

  const pinosPorJogador = {
    delete: (playerId: string): boolean => {
      ultimoToque.delete(playerId)
      return ondeEstavam.delete(playerId)
    },
  }

  const metodosDosPinos: SessaoDosPinos = {
    conferirPinos(source) {
      const world = toWorld(source)
      const passos = [...players.values()].flatMap(({ playerId, clientId }) => {
        const scene = clientId === null || !jogando(playerId) ? null : sceneFor(playerId, world)
        return scene === null || inPausedScene(scene) ? [] : passoDela(playerId, scene, world)
      })
      const doRelogio = deTempo(world).flatMap(({ scene, pin, frase, chave, vence }): PassoDosPinos[] => {
        if (vence > now() || inPausedScene(scene)) return []
        venceram.add(chave)
        const frases = frasesQueValem(pin, scene.map, (_quando, dela) => dela.id === frase.id)
        return frases.length === 0 ? [] : [{ ...backgroundSceneId(scene, world), quem: null, frases, depois: [] }]
      })
      return [...passos, ...doRelogio]
    },

    pinosGastos(pinIds, sceneId, quem, source) {
      const world = toWorld(source)
      const scene = cenaDe(sceneId, world)
      const novos = (scene?.map.pins ?? []).filter(({ id, mesa }) => pinIds.includes(id) && mesa?.usado !== true).map(({ id }) => id)
      if (scene === undefined || novos.length === 0) return []
      const mudar = emSeguida(...novos.map((id) => comPino(id, comUsado)))
      const esperavam = scene.map.pins.flatMap((pin) => (pin.estilo === undefined ? [] : frasesQueValem(pin, scene.map, (quando) => quando.tipo === 'depois' && novos.includes(quando.pino))))
      return [{ ...(sceneId === undefined ? {} : { sceneId }), quem, mudar, frases: esperavam, depois: [] }]
    },

    pinoFez(frase, quem, sceneId, efeitos, source) {
      const world = toWorld(source)
      const scene = cenaDe(sceneId, world)
      const pin = scene?.map.pins.find(({ id }) => id === frase.pinId)
      if (scene === undefined || pin?.estilo === undefined) return null
      const { map } = scene
      const pode = (playerId: string): boolean => alcanca(pin, playerId, map)
      // "Só eu" e a camada fechada só falam com elas quando o mestre manda à mão: nem o relógio nem outro pino passam por cima.
      const calado = frase.aMao !== true && foraDaMesa(pin, map.pinosDoMapa)
      const deTodos = quem === null || frase.paraTodos
      const para = calado ? [] : deTodos ? naCena(scene, world).filter((playerId) => playerId === quem || pode(playerId)) : [quem]
      const fichasDeTodas = para.flatMap((playerId) => ids(fichasDe(playerId, map)))
      let mostrar: JeitoDeMostrar | undefined
      let [abre, aparece, leva, guarda] = [false, false, false, false]
      const [sons, ganhou, recados]: [string[], string[], RecadoDoPino[]] = [[], [], []]
      const dona = quem ?? para[0]
      const ficha = dona === undefined ? undefined : fichasDe(dona, map).sort((a, b) => Math.hypot(a.x - pin.x, a.y - pin.y) - Math.hypot(b.x - pin.x, b.y - pin.y))[0]
      let mochila = ficha === undefined ? null : carriedItemsOf(ficha)
      for (const efeito of efeitos) {
        switch (efeito.tipo) {
          case 'mostrar':
            // A foto na tela toda vem por cima do cartão; o texto por partes já é o cartão.
            mostrar = mostrar === undefined || efeito.valor === 'foto' ? efeito.valor : mostrar
            abre = true
            break
          case 'som':
            if (efeito.daBiblioteca !== true) sons.push(efeito.valor)
            break
          case 'darItem': {
            const doAcervo = efeito.itemId === undefined ? undefined : ctx.acervo().paraDar(efeito.itemId)
            // O nome que elas podem ler: o da coisa de um verbete oculto não é o do Acervo.
            const dela = doAcervo === undefined ? undefined : ctx.itemParaElas(doAcervo)
            // O que já saiu do Acervo só tem o nome escrito na frase, e ele passa pela mesma porta.
            const nome = cleanItemName(dela?.nome ?? ctx.itemParaElas({ nome: efeito.valor, itemId: efeito.itemId }).nome)
            if (mochila === null || nome === '') break
            const id = ctx.randomId()
            const recebeu = dela === undefined ? { mochila: [...mochila, { id, nome }], entraram: 1 } : mochilaComItemDoAcervo(mochila, dela, 1, id)
            if (recebeu === null || recebeu.entraram === 0) break
            mochila = recebeu.mochila
            ganhou.push(nome)
            break
          }
          case 'guardar':
            guarda = true
            abre = true
            break
          case 'aparecer':
            aparece = true
            break
          case 'levar':
            leva = true
            abre = true
            break
          case 'batalha':
          case 'avisarMestre':
            recados.push({ tipo: efeito.tipo === 'batalha' ? 'batalha' : 'aviso', pinId: pin.id, nome: nomeDoPino(pin) })
        }
      }
      const change: ItemChange | null = ficha === undefined || mochila === null || ganhou.length === 0 ? null : { mochilas: [{ tokenId: ficha.id, mochila }] }
      /** Quem não tem o pino na tela, ou o perde agora, lê pelo cartão que vai junto; as outras, pelo pino delas. */
      const vaiNoCartao = (playerId: string): boolean => mostrar !== undefined && (naTelaDela(playerId, pin.id) === undefined || someDepois(pin, [frase]))
      /** O que abriu na tela dela. "Levar" só abre na de quem tem o pino: a que ouviu o som da porta não recebeu nada para ver. */
      const abriu = (playerId: string): Pin | null | undefined => (!para.includes(playerId) ? undefined : vaiNoCartao(playerId) ? comoElaLe(playerId, pin) : naTelaDela(playerId, pin.id))
      return {
        nome: nomeDoPino(pin),
        mudar: comPino(pin.id, (p) => {
          const achado = aparece ? comAcharam(p, fichasDeTodas) : p
          return abre ? comAbriram(achado, fichasDeTodas) : achado
        }),
        itens: change === null ? [] : [{ ...change, ...(sceneId === undefined ? {} : { sceneId }) }],
        para,
        recados,
        depois: (gravou) => [...(deTodos && (mostrar !== undefined || leva) ? naTv(pin, scene, world, abriu) : []), ...para.flatMap((playerId): Outbound[] => {
          const temNaTela = naTelaDela(playerId, pin.id) !== undefined
          const lido = vaiNoCartao(playerId) ? comoElaLe(playerId, pin) : null
          const cartao = lido === null ? null : cartaoSemPino(lido)
          // Com o texto ainda oculto a ela, não há o que abrir.
          const abreNela = mostrar !== undefined && ((temNaTela && !esperaOMestre(playerId, pin)) || cartao !== null)
          const clue = guarda ? noDiario(playerId, map, pin) : abre ? aPeca(playerId, map, pin) : []
          const guardou = guarda && clue.length > 0
          const entrou = gravou && playerId === dona ? ganhou : []
          const oque: AcontecimentoDoPino = {
            pinId: pin.id,
            ...(abreNela ? { mostrar } : {}), ...(cartao === null ? {} : { cartao }), ...(sons.length === 0 ? {} : { sons }),
            ...(aparece && temNaTela ? { achou: true } : {}), ...(entrou.length === 0 ? {} : { ganhou: entrou }), ...(leva && temNaTela ? { leva: true } : {}), ...(guardou ? { guardou: true } : {}),
          }
          return Object.keys(oque).length === 1 ? clue : [...clue, ...acontece(playerId, oque)]
        })],
      }
    },

    mandarNoPino(pinId, source, soEsta) {
      const world = toWorld(source)
      const scene = cenas(world).find(({ map }) => map.pins.some(({ id }) => id === pinId))
      const pin = scene?.map.pins.find(({ id }) => id === pinId)
      if (scene === undefined || pin === undefined) return { passos: [], porque: 'falta' }
      const esta = (quando: QuandoDoPino, { id }: FraseDoPino): boolean => (soEsta === undefined ? quando.tipo === 'mestre' : id === soEsta)
      const frases = frasesQueValem(pin, scene.map, esta).map((umaFrase): FraseQueRoda => ({ ...umaFrase, aMao: true }))
      if (frases.length === 0) {
        const gasta = (pin.regra?.frases ?? []).some((umaFrase) => esta(umaFrase.quando, umaFrase) && soUmaVez(umaFrase) && umaFrase.lista.puxada === true)
        return { passos: [], porque: gasta ? 'ja-rodou' : 'falta' }
      }
      const { map } = scene
      const ninguem = !naCena(scene, world).some((playerId) => alcanca(pin, playerId, map))
      if (ninguem && efeitosDas(pin, frases).every(({ tipo }) => FALAM_COM_ELAS.has(tipo))) return { passos: [], porque: 'ninguem' }
      return { passos: [{ ...backgroundSceneId(scene, world), quem: null, frases, depois: [] }], porque: 'falta' }
    },

    proximaHoraDosPinos: (source) => deTempo(toWorld(source)).reduce<number | null>((menor, { vence }) => (menor === null || vence < menor ? vence : menor), null),
  }

  /** "Ler agora" para todos: a TV toca a animação do "!" que `para` acabou de ouvir. O pino novo abre pelo que ela já tem dele na tela. */
  function lidoNaTv(pinId: string, para: readonly string[], world: HostWorld): Outbound[] {
    const scene = cenas(world).find(({ map }) => map.pins.some(({ id }) => id === pinId))
    const pin = scene?.map.pins.find(({ id }) => id === pinId)
    if (scene === undefined || pin === undefined) return []
    return naTv(pin, scene, world, (playerId) => (!para.includes(playerId) ? undefined : pin.estilo === undefined ? comoElaLe(playerId, pin) : naTelaDela(playerId, pinId)))
  }

  return { handlePinos, pistaComoToque, metodosDosPinos, pinosPorJogador, lidoNaTv }
}
