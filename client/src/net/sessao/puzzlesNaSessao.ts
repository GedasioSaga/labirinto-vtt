import type { ObjetoPlayerMessage, ObjetoMotivoDaRecusa } from '../protocoloDoObjeto'
import { type HostWorld, sceneKey, type HostScene, tableSceneKey, allScenes } from './mundoDaSessao'
import { type HostResult } from './resultadoDaSessao'
import { jogoDoObjetoFechado, abrivelParaJogador, chaveDoObjeto, fechaduraDoObjeto } from '../../lib/conteudoDoObjeto'
import { keyNamed } from '../../lib/doorKey'
import { jogoDeObjetoDoMovel } from '../../minigames/registro'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import { abrirObjeto, fichaAlcancaObjeto, nomeDoJogoDoObjeto, sementeDoObjeto, type ObjetoEmJogo } from '../objetoNoHost'
import { tentarSenhaNoObjeto, textoDaTrava, trancaParaOJogador } from '../senhaDoObjetoNoHost'
import { LOCK_ANSWER_MIN_INTERVAL_MS } from './limitesDaSessao'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { congeladaPresaA, estaCongelada } from '../../lib/congelar'
import type { Token, Prop, TokenContract, MapData, Wall, DoorState } from '../../types/map'
import { type Personagem } from '../../lib/personagem'
import { TEXTO_DA_FICHA_RECUSADA, type PuzzleHostMessage, type PuzzleMotivoDaRecusa, type PuzzleFechadoMotivo, type PuzzlePlayerMessage } from '../protocoloDoPuzzle'
import { criarDespedidas } from '../despedidasDosMinijogos'
import { pinoDeMinigameDoMapa, seloDoPonto, pontoDoDesafio } from '../../lib/desafios'
import { alcancaPino } from '../../regras/alcance'
import { objetoSobOPuzzle, puzzleTranca, trancadosPeloPuzzle } from '../../regras/puzzleNaTampa'
import type { VistaDoPuzzle } from '../../puzzles/tipos'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { desafioDePuzzleDoMapa, assinaturaDoPuzzle, comMateriaisParaElas, vistaParaABoneco, progressoDoDesafio, agirNoHost, empurrarNoMapaNoHost, type AppliedPuzzle, type DesafioDePuzzle, type PuzzleAoVivo, type PuzzleAberto } from '../puzzleNoHost'
import { paredeDoSelo } from '../../lib/fechaduras/fechadura'
import type { TentativaNaFechadura } from '../../lib/fechaduras/tentativas'
import { estatuaDoSelo } from '../../puzzles/estatuas/estatuasQueAndam'
import { estatuasDoPuzzle } from '../../puzzles/estatuas/estatuas'
import { listaDeMateriais } from '../../puzzles/barco/barco'
import { olharesDoPuzzle } from '../../puzzles/olhares/olhares'
import { criarOlharesNaSessao } from './olharesNaSessao'
import { acaoDeControle } from '../../puzzles/combinacao'
import { isWorldMap } from '../../lib/caravan'
import { mapaDoPiso } from '../../lib/pisos'
import { casasDaMuralha } from '../../lib/batalha/zona'
import { semAsZonasAbertasA } from '../../lib/nevoa/salaSecreta'
import { agirNaFechadura } from '../fechaduraNoHost'
import type { DocumentoMotivoDaRecusa, DocumentoPlayerMessage, GuardadoDoDocumento } from '../protocoloDoDocumento'
import { documentosDoMapa } from '../../documentos/noMapa'
import { sumiuDoMapa, type PapeisDosDocumentos } from '../../documentos/recorte'
import { semNovo, fichaComODocumento, lerDaLista, lerNoMapa } from '../documentoNoHost'
import type { HostSession, HostSessionOptions } from '../contratoDaSessao'
import { type PlayerRecord } from './registrosDaSessao'
import type { Documento } from '../../documentos/tipos'
import { type PlayerMemory } from '../memoriaNoHost'
import { type HostMessage } from '../protocol'
import type { ComFichaRecusada } from '../protocolo/fichaRecusada'
import type { PecaDoAcervo } from '../../puzzles/tipos'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'
import { textoDaRecusaNaPassagem } from '../../regras/abreEFecha/textos'

// OBJETO, PUZZLE E DOCUMENTO NA SESSÃO: abrir o baú, a caixa e o barril; entrar,
// jogar e sair do puzzle (fechadura, estátua); ler o papel no chão e o da lista.
// Quem guarda cada puzzle aberto é `puzzleNoHost`; aqui se confere quem pede e se
// ele alcança. Saiu de hostSession.ts (Fase 3).

/** DOCUMENTOS: entre duas leituras no mapa do mesmo jogador. Cada uma refaz o recorte dele; o toque repetido nesse meio cai calado. */
const LEITURA_NO_MAPA_MIN_MS = 250

export interface ContextoDosPuzzles {
  options: HostSessionOptions
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  awayPlayers: Set<string>
  objetosEmJogo: Map<string, ObjetoEmJogo>
  puzzlesAbertos: Map<string, PuzzleAberto>
  vistasDoPuzzleEnviadas: Map<string, string>
  semFolegoNasPortas: Map<string, Map<string, number>>
  pecaDoAcervo: (itemId: string) => PecaDoAcervo | null
  /** O item como as jogadoras podem lê-lo agora (`estadoNaSessao.ts`). */
  itemParaElas: ItemParaElas
  papeisDaSessao: () => PapeisDosDocumentos
  documentoDaBiblioteca: (docId: string) => Documento | null
  ultimaLeituraEm: Map<string, number>
  pinAudiences: Map<string, Set<string>>
  secretReveals: Map<string, Set<string>>
  loansFor: (playerId: string) => Map<string, TokenContract>
  emBatalha: (scene: HostScene) => boolean
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  tokenPisoOf: (tokenId: string, map: MapData) => number
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
  objetoNaTela: (playerId: string, mapId: string) => (prop: Prop) => boolean
  doorSeenBy: (playerId: string, map: MapData, wallId: string, world: HostWorld) => { wall: Wall; door: DoorState; near: boolean; nearTokens: Token[]; key: string | null; inDoorway: boolean } | null
  fichasDoPersonagem: (playerId: string, world: HostWorld) => { token: Token; scene: HostScene }[]
  /** O recado do mestre, só para ela: quem está fora do ar lê quando voltar. `desfazer` o tira da conversa antes de sair (a ficha recusada). */
  recadoDoMestre: (playerId: string, texto: string) => { outbound: Outbound[]; desfazer: () => void }
}

export function criarPuzzlesNaSessao(ctx: ContextoDosPuzzles) {
  const { options, now, randomId, players, byClient, ownership, awayPlayers, objetosEmJogo, puzzlesAbertos, vistasDoPuzzleEnviadas, semFolegoNasPortas, pecaDoAcervo, itemParaElas, papeisDaSessao, documentoDaBiblioteca, ultimaLeituraEm, pinAudiences, secretReveals, loansFor, emBatalha, tokenRadiusIn, statusOf, tokenPisoOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply, objetoNaTela, doorSeenBy, fichasDoPersonagem, recadoDoMestre } = ctx
  /** O COFRE COM SENHA: a última tentativa de cada jogador (`LOCK_ANSWER_MIN_INTERVAL_MS`, o freio do cadeado do pino). */
  const ultimaSenhaEm = new Map<string, number>()
  /** CADA UM VÊ UMA PARTE: de quem é cada pedaço da pista. */
  const olharesNaSessao = criarOlharesNaSessao({ players, puzzlesAbertos })

  /** A vista de `playerId` no puzzle que ele tem aberto: pelo selo dele, na hora do host e, no Cada um vê uma parte, só com o pedaço dele. */
  function vistaDe(playerId: string, aberto: PuzzleAberto, desafio: DesafioDePuzzle, ficha: Token, scene: HostScene, world: HostWorld): VistaDoPuzzle {
    const olhares = olharesDoPuzzle(desafio.minigame.puzzle)
    const olhar = olhares === null ? undefined : olharesNaSessao.olharDe(playerId, aberto, olhares, scene.map)
    return vistaParaABoneco(comMateriaisParaElas(desafio, itemParaElas), ficha, personagensDoMundo(world), documentoDaBiblioteca, { selo: aberto.desafioId, agora: now(), olhar })
  }

  /**
   * BAÚ, CAIXA E BARRIL (15/11/2026): `objeto.abrir` passa pelas regras do
   * "Pegar" do item no chão (jogando, cena sem pausa, objeto no recorte DELE,
   * uma ficha dele encostada e solta) e abre o minigame do tipo só na tela
   * dele; `objeto.venceu` casa a sessão e devolve o desfecho. O conteúdo só
   * sai aqui, depois da vitória. Falhar não manda nada.
   *
   * COM SENHA (23/12/2026): o `objeto.jogo` diz só que está trancado, e o
   * `objeto.venceu` é uma tentativa que se confere aqui (`senhaDoObjetoNoHost`).
   *
   * COM PUZZLE PRESO (23/12/2026): o puzzle por resolver é a tranca do cofre e do
   * baú (`regras/puzzleNaTampa.ts`), e nenhum dos dois pedidos passa.
   */
  function handleObjeto(clientId: string, msg: ObjetoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const emJogo = objetosEmJogo.get(playerId)
    // A resposta se perdeu na queda, e a página que voltou manda a vitória de novo: o mesmo desfecho, sem abrir outra vez.
    if (msg.type === 'objeto.venceu' && emJogo?.desfecho !== undefined && emJogo.sessao === msg.sessao && emJogo.propId === msg.propId) {
      return reply(clientId, { type: 'objeto.desfecho', sessao: emJogo.sessao, propId: emJogo.propId, desfecho: emJogo.desfecho })
    }
    const recusa = (motivo: ObjetoMotivoDaRecusa, texto?: string): HostResult => reply(clientId, { type: 'objeto.recusado', propId: msg.propId, motivo, ...(texto === undefined ? {} : { texto }) })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const prop = map.props.find((p) => p.id === msg.propId)
    if (prop === undefined || puzzleTranca(prop, trancadosPeloPuzzle(map))) return recusa('indisponivel')
    const jogo = jogoDoObjetoFechado(prop)
    if (jogo === null) return recusa(abrivelParaJogador(prop) === 'aberto' ? 'aberto' : 'indisponivel')
    // O jogo do móvel tem de estar no app (`minigames/registro.ts`): sem ele, o objeto não abre.
    const jogoNaTela = jogoDeObjetoDoMovel(jogo)
    if (jogoNaTela === null) return recusa('indisponivel')
    // ABRE COM (29/12/2026): a chave tem de estar com a ficha que abre, ao tocar e de novo ao abrir. A recusa não diz o nome dela.
    const abreCom = chaveDoObjeto(prop)
    const semAChave = (ficha: Token): boolean => abreCom !== undefined && keyNamed(abreCom, [ficha]) === null
    const fechadura = fechaduraDoObjeto(prop)
    const batalha = fechadura === null ? undefined : batalhaDaCena(scene)
    const quando = { agora: now(), rodada: batalha?.rodada, batalha: batalha?.id }
    if (msg.type === 'objeto.venceu') {
      if (emJogo === undefined || emJogo.sessao !== msg.sessao || emJogo.propId !== msg.propId || emJogo.cena !== sceneKey(scene)) return { outbound: [] }
      const token = map.tokens.find((t) => t.id === emJogo.tokenId)
      // O registro da página Jogos: toda tentativa conferida, a errada e a certa.
      const registrada = (parte: Pick<TentativaNaFechadura, 'resultado' | 'texto'>): Partial<HostResult> =>
        fechadura === null ? {} : { tentativaNaFechadura: { quando: quando.agora, jogador: record.name, ficha: token?.name ?? record.name, cena: scene.name, wallId: prop.id, tipo: fechadura.tipo, dificuldade: fechadura.dificuldade, ...parte } }
      if (token !== undefined && semAChave(token)) return recusa('trancado', textoDaRecusaNaPassagem('trancado'))
      if (fechadura !== null) {
        // A tela ficou aberta e a mesa andou: a ficha que abriu tem de alcançar o objeto AGORA, e solta. Antes disso nada se confere nem se conta.
        const alcanca = token === undefined ? 'indisponivel' : fichaNoObjeto(playerId, scene, world, prop, token.id)
        if (typeof alcanca === 'string') return recusa(alcanca)
        const ultima = ultimaSenhaEm.get(playerId)
        const cedoDemais = ultima !== undefined && quando.agora - ultima < LOCK_ANSWER_MIN_INTERVAL_MS
        const resposta = tentarSenhaNoObjeto({ ...quando, prop, jogo, fechadura, senha: msg.senha, cedoDemais, nomeDoJogador: record.name })
        if (resposta.tipo === 'recusada') return recusa(resposta.motivo, resposta.texto)
        ultimaSenhaEm.set(playerId, quando.agora)
        // A sessão continua: a tela dele segue aberta para tentar de novo.
        if (resposta.tipo === 'errada') return { ...recusa('senha_errada', resposta.texto), applyPuzzle: { ...backgroundSceneId(scene, world), ...resposta.aplicado }, ...registrada(resposta.registro) }
      }
      objetosEmJogo.delete(playerId)
      if (token === undefined) return recusa('indisponivel')
      const personagem = token.characterId === null ? null : (world.rpg?.personagens.find((p) => p.id === token.characterId) ?? null)
      const { desfecho, aplicado } = abrirObjeto({
        prop,
        jogo,
        token,
        personagem,
        sistema: world.rpg?.sistema ?? null,
        nomeDoJogador: record.name,
        em: now(),
        semJumpscare: map.semJumpscare === true,
        novoId: randomId,
        documentoDaBiblioteca,
        itemParaElas,
      })
      objetosEmJogo.set(playerId, { ...emJogo, desfecho })
      return {
        outbound: [{ clientId, msg: { type: 'objeto.desfecho', sessao: emJogo.sessao, propId: prop.id, desfecho } }],
        applyObjetoAberto: { ...backgroundSceneId(scene, world), ...aplicado },
        ...registrada({ resultado: 'abriu', texto: `${aplicado.registro.titulo}.` }),
        // O objeto segue fechado, e a sessão dela volta a estar em jogo: a mesma vitória pode tentar de novo.
        seNaoGravar: () => {
          objetosEmJogo.set(playerId, emJogo)
          return recusa('indisponivel', TEXTO_DA_FICHA_RECUSADA).outbound
        },
      }
    }
    const token = fichaNoObjeto(playerId, scene, world, prop)
    if (typeof token === 'string') return recusa(token)
    if (semAChave(token)) return recusa('trancado', textoDaRecusaNaPassagem('trancado'))
    // Travado pelos erros: diz logo, em vez de deixar digitar à toa.
    const travada = fechadura === null ? null : textoDaTrava(fechadura, quando)
    if (travada !== null) return recusa('trancado', travada)
    const trancado = trancaParaOJogador(prop)
    const sessao = randomId()
    objetosEmJogo.set(playerId, { sessao, propId: prop.id, cena: sceneKey(scene), tokenId: token.id })
    return reply(clientId, { type: 'objeto.jogo', sessao, propId: prop.id, jogo: jogoNaTela, nome: nomeDoJogoDoObjeto(prop, jogo), semente: sementeDoObjeto(), dificuldade: 'normal', ...(trancado === null ? {} : { trancado }) })
  }

  /**
   * A ficha DELE que alcança o objeto agora, no mapa do mestre: o objeto no
   * recorte dele, a ficha encostada e solta. `tokenId` presente: só essa ficha
   * vale. Senão, por que não. É a `fichaNoPuzzle` do objeto.
   */
  function fichaNoObjeto(playerId: string, scene: HostScene, world: HostWorld, prop: Prop, tokenId?: string): Token | 'indisponivel' | 'longe' | 'congelado' {
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.props.some((p) => p.id === prop.id)) return 'indisponivel'
    const owned = quemPisaNoChao(map, ownership[playerId])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId) && fichaAlcancaObjeto(t, prop, map.grid, pelosObjetos))
    if (encostadas.length === 0) return 'longe'
    // A ficha que recebe é a do MAPA DO MESTRE, a primeira encostada que não está parada. `congeladaPresaA` só olha quem
    // vai presa a ela; na fechadura de senha a PRÓPRIA congelada também não mexe (sem senha, segue como sempre foi).
    const comSenha = fechaduraDoObjeto(prop) !== null
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined && !(comSenha && estaCongelada(t)))
    return token ?? 'congelado'
  }

  /** PUZZLES: as fichas de personagem da aventura; mapa solto não tem (a mochila é a do boneco). */
  const personagensDoMundo = (world: HostWorld): readonly Personagem[] => world.rpg?.personagens ?? []

  /**
   * PUZZLES: a ficha DELE que alcança o selo do puzzle agora, no mapa do mestre:
   * o selo no recorte dele (névoa, "Quem vê", segredo), a ficha dele encostada
   * (`alcancaPino`, a mesma do pino e da pesca) e solta. `tokenId` presente:
   * só essa ficha vale. Senão, por que não.
   */
  function fichaNoPuzzle(playerId: string, scene: HostScene, world: HostWorld, desafioId: string, tokenId: string | undefined): Token | PuzzleMotivoDaRecusa {
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, desafioId)
    if (pin === undefined) return 'indisponivel'
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return 'indisponivel'
    const owned = quemPisaNoChao(map, ownership[playerId])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId) && alcancaPino(t, pin, map.grid, pelosObjetos))
    if (encostadas.length === 0) return 'longe'
    // A ficha que mexe é a do MAPA DO MESTRE, a primeira encostada que não está parada.
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    return token ?? 'congelado'
  }

  /** PUZZLES: a vista para a conexão. `sempre` = manda mesmo igual à última (entrar, `velho`); senão, só a que mudou. */
  function vistaDoPuzzlePara(clientId: string, vista: VistaDoPuzzle, sempre: boolean): Outbound[] {
    const texto = JSON.stringify(vista)
    if (!sempre && vistasDoPuzzleEnviadas.get(clientId) === texto) return []
    vistasDoPuzzleEnviadas.set(clientId, texto)
    return [{ clientId, msg: { type: 'puzzle.vista', vista } }]
  }

  /** PUZZLES: o desfecho e o fechado. Quem está fora do ar não ouve, e a página que volta segue com o puzzle na tela. */
  const despedidas = criarDespedidas<PuzzleHostMessage>((playerId) => players.get(playerId)?.clientId ?? null)

  /** PUZZLES: ele sai do puzzle pelo lado do host; com a tela no ar, ela lê `puzzle.fechado`. */
  function fecharPuzzleDe(playerId: string, clientId: string | null, motivo: PuzzleFechadoMotivo): Outbound[] {
    const aberto = puzzlesAbertos.get(playerId)
    puzzlesAbertos.delete(playerId)
    if (clientId === null || aberto === undefined) return []
    vistasDoPuzzleEnviadas.delete(clientId)
    const msg: PuzzleHostMessage = { type: 'puzzle.fechado', desafioId: aberto.desafioId, motivo }
    despedidas.guardar(playerId, msg)
    return [{ clientId, msg }]
  }

  /**
   * PUZZLES: a tela de quem está dentro acompanha o mapa de agora. O mestre
   * mudou a cópia (`assinaturaDoPuzzle`) = `puzzle.fechado` com `mudou`; o
   * puzzle saiu do lugar (apagado, virou outro jogo, ele mudou de cena, perdeu
   * a ficha) = `sumiu`. Senão, a vista nova, só se mudou: o progresso de todos
   * (o colega pôs, o mestre zerou) e a mochila dele.
   */
  function syncDoPuzzle(playerId: string, clientId: string, world: HostWorld): Outbound[] {
    const aberto = puzzlesAbertos.get(playerId)
    if (aberto === undefined) return []
    const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
    if (scene === null || sceneKey(scene) !== aberto.cena) return fecharPuzzleDe(playerId, clientId, 'sumiu')
    const desafio = desafioDePuzzleDoMapa(scene.map, aberto.desafioId)
    if (desafio === null) return fecharPuzzleDe(playerId, clientId, 'sumiu')
    if (assinaturaDoPuzzle(desafio.minigame) !== aberto.assinatura) return fecharPuzzleDe(playerId, clientId, 'mudou')
    const token = scene.map.tokens.find((t) => t.id === aberto.tokenId)
    if (token === undefined || !(ownership[playerId] ?? []).includes(token.id)) return fecharPuzzleDe(playerId, clientId, 'sumiu')
    // O selo pelo qual ele entrou (na cooperação, o ponto dele) e a hora: o que está aceso nos outros pontos.
    return vistaDoPuzzlePara(clientId, vistaDe(playerId, aberto, desafio, token, scene, world), false)
  }

  /**
   * CADA UM VÊ UMA PARTE: alguém entrou, saiu ou trocou de lado, e a tela dos outros diz quem vê o quê. Só estes
   * puzzles: na cooperação a vista leva quanto falta para apagar, e mandá-la fora de hora recomeçaria a contagem.
   */
  function syncOlhares(world: HostWorld): Outbound[] {
    return [...puzzlesAbertos].flatMap(([playerId, aberto]) => {
      const clientId = players.get(playerId)?.clientId ?? null
      const scene = clientId === null ? null : sceneFor(playerId, world)
      const desafio = scene === null || sceneKey(scene) !== aberto.cena ? null : desafioDePuzzleDoMapa(scene.map, aberto.desafioId)
      return clientId === null || desafio === null || olharesDoPuzzle(desafio.minigame.puzzle) === null ? [] : syncDoPuzzle(playerId, clientId, world)
    })
  }

  /** PUZZLES: `syncDoPuzzle` de todos que estão dentro e na sala (no broadcast, depois das fichas). */
  const syncPuzzles = (world: HostWorld): Outbound[] => {
    const outbound: Outbound[] = []
    for (const playerId of [...puzzlesAbertos.keys()]) {
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId !== null) outbound.push(...syncDoPuzzle(playerId, clientId, world))
    }
    return outbound
  }

  /**
   * PUZZLES (plano dos puzzles, §2.2 a §2.4): o jogador só PEDE; o host confere
   * tudo de novo a cada mensagem contra o mapa de agora (a cópia pode ter
   * mudado com ele dentro): jogando, cena sem pausa, o selo no recorte dele, a
   * ficha dele encostada e solta, ele dentro deste puzzle, o `rev` de agora. A
   * ação em si (peça certa, encaixe ocupado, a vaga é da mochila dele) é do
   * motor, por `puzzleNoHost.agirNoHost`. A resposta certa nunca sai daqui: a
   * vista é o recorte por lista branca, e o desfecho e o castigo só saem quando
   * acontecem, só a quem cabem.
   */
  function handlePuzzle(clientId: string, msg: PuzzlePlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    // FECHADURAS: o selo `fechadura:<wallId>` é a porta trancada, não um desafio do mapa.
    const paredeDaFechadura = paredeDoSelo(msg.desafioId)
    if (paredeDaFechadura !== null) return handleFechadura(clientId, playerId, record.name, paredeDaFechadura, msg, world)
    // ESTÁTUAS NO MAPA (01/12): o selo `estatuas:<propId>` é o empurrão no mapa, não a tela de um puzzle.
    const estatuaDoPedido = estatuaDoSelo(msg.desafioId)
    if (estatuaDoPedido !== null) return handleEstatuaNoMapa(clientId, playerId, record.name, estatuaDoPedido, msg, world)
    if (msg.type === 'puzzle.sair') {
      if (puzzlesAbertos.get(playerId)?.desafioId === msg.desafioId) puzzlesAbertos.delete(playerId)
      vistasDoPuzzleEnviadas.delete(clientId)
      // No Cada um vê uma parte, quem ficou lê na hora que este pedaço está sem ninguém.
      return { outbound: syncOlhares(world) }
    }
    const recusa = (motivo: PuzzleMotivoDaRecusa): HostResult => reply(clientId, { type: 'puzzle.recusado', desafioId: msg.desafioId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const desafio = desafioDePuzzleDoMapa(scene.map, msg.desafioId)
    const personagens = personagensDoMundo(world)
    if (msg.type === 'puzzle.entrar') {
      if (desafio === null) return recusa('indisponivel')
      // Resolvido, o selo do puzzle continua em cima do cofre ou do baú: o toque nele passa a abrir o objeto.
      const porBaixo = seloDoPonto(msg.desafioId).ponto === 0 ? objetoSobOPuzzle(scene.map, desafio) : null
      if (porBaixo !== null) return handleObjeto(clientId, { type: 'objeto.abrir', propId: porBaixo.id }, world)
      // A galeria no mapa não tem tela: o selo dela (se o mestre deixou um) só ensina a empurrar.
      if (estatuasDoPuzzle(desafio.minigame.puzzle)?.noMapa !== undefined) return recusa('estatuas_no_mapa')
      // O selo pedido: o do desafio, ou (na cooperação) o de um dos outros pontos. É ele que a ficha precisa alcançar.
      const ficha = fichaNoPuzzle(playerId, scene, world, msg.desafioId, msg.tokenId)
      if (typeof ficha === 'string') return recusa(ficha)
      // O puzzle pode ser o mesmo de antes: o fim guardado não vale para a entrada nova.
      despedidas.esquecer(playerId)
      // Um puzzle por vez: entrar noutro troca. Guarda o selo: é o id que a tela dele conhece, e o ponto dele.
      const entrou: PuzzleAberto = { desafioId: msg.desafioId, cena: sceneKey(scene), tokenId: ficha.id, assinatura: assinaturaDoPuzzle(desafio.minigame) }
      puzzlesAbertos.set(playerId, entrou)
      return { outbound: [...vistaDoPuzzlePara(clientId, vistaDe(playerId, entrou, desafio, ficha, scene, world), true), ...syncOlhares(world)] }
    }
    const aberto = puzzlesAbertos.get(playerId)
    if (aberto === undefined || aberto.desafioId !== msg.desafioId || aberto.cena !== sceneKey(scene)) return recusa('indisponivel')
    if (desafio === null) return { outbound: fecharPuzzleDe(playerId, clientId, 'sumiu') }
    if (assinaturaDoPuzzle(desafio.minigame) !== aberto.assinatura) return { outbound: fecharPuzzleDe(playerId, clientId, 'mudou') }
    // A ficha ainda alcança o selo pelo qual entrou (na cooperação, o ponto dela).
    const ficha = fichaNoPuzzle(playerId, scene, world, aberto.desafioId, aberto.tokenId)
    if (typeof ficha === 'string') return recusa(ficha)
    if (msg.acao.tipo === 'trocarDeLado') {
      const olhares = olharesDoPuzzle(desafio.minigame.puzzle)
      if (olhares === null) return recusa('mudou')
      return olharesNaSessao.trocarDeLado(playerId, aberto, olhares, scene.map, msg.acao.pedaco) ? { outbound: syncOlhares(world) } : recusa('lado_ocupado')
    }
    // A tela velha: a recusa e a vista de agora, para ele tentar de novo sobre o que existe.
    // Girar, mexer o ponteiro e apertar valem sobre o progresso de agora (vários cliques seguidos não esperam a vista).
    if (msg.rev !== progressoDoDesafio(desafio).rev && !acaoDeControle(msg.acao)) {
      return { outbound: [...recusa('velho').outbound, ...vistaDoPuzzlePara(clientId, vistaDe(playerId, aberto, desafio, ficha, scene, world), true)] }
    }
    const resultado = agirNoHost({
      desafio,
      map: scene.map,
      token: ficha,
      personagens,
      sistema: world.rpg?.sistema ?? null,
      acao: msg.acao,
      nomeDoJogador: record.name,
      agora: now(),
      novoId: randomId,
      pecaDoAcervo,
      itemParaElas,
      documentoDaBiblioteca,
      ponto: seloDoPonto(aberto.desafioId).ponto,
    })
    if (!resultado.ok) return recusa(resultado.motivo)
    const outbound: Outbound[] = []
    if (resultado.castigo !== null) outbound.push({ clientId, msg: { type: 'puzzle.castigo', desafioId: msg.desafioId, ...resultado.castigo } })
    const resolvido = resultado.resolvido
    /** Os recados deste desfecho, para tirá-los da conversa se a ficha for recusada. */
    const recados: ReturnType<typeof recadoDoMestre>[] = []
    /** Quem leria este desfecho na volta de uma queda. */
    const comDespedida: string[] = []
    if (resolvido !== null) {
      const voltouPara = (dono: string) => {
        const dele = fichasDoPersonagem(dono, world)
        return resolvido.voltou.filter(({ para }) => dele.some(({ token }) => token.id === para.tokenId || (para.personagemId !== null && token.characterId === para.personagemId))).flatMap(({ itens }) => itens)
      }
      const leramNoCartao = new Set<string>()
      // Todos os que estão dentro leem o desfecho (na cooperação, em qualquer ponto, cada um pelo selo dele); o que se ganha é só de quem resolveu.
      for (const [outroId, outro] of puzzlesAbertos) {
        if (seloDoPonto(outro.desafioId).desafioId !== desafio.id || outro.cena !== aberto.cena) continue
        const premio = outroId === playerId ? resolvido.premio : { itens: [], moedas: 0, documentos: [] }
        const { por, modo, texto, abriuPorta } = resolvido
        const outroCliente = players.get(outroId)?.clientId ?? null
        const voltou = outroCliente === null ? [] : voltouPara(outroId)
        const daqui: PuzzleHostMessage = { type: 'puzzle.resolvido', desafioId: outro.desafioId, por, modo, texto, premio, abriuPorta, ...(voltou.length === 0 ? {} : { voltou }) }
        despedidas.guardar(outroId, daqui)
        comDespedida.push(outroId)
        if (outroCliente === null) continue
        outbound.push({ clientId: outroCliente, msg: daqui })
        leramNoCartao.add(outroId)
      }
      // O material também volta a quem não está nesta tela, ou nem está na sala: esses leem no recado do mestre, uma vez.
      for (const outroId of players.keys()) {
        const voltou = leramNoCartao.has(outroId) ? [] : voltouPara(outroId)
        if (voltou.length === 0) continue
        const recado = recadoDoMestre(outroId, `Do barco, voltou para a sua mochila o que não foi usado: ${listaDeMateriais(voltou)}.`)
        outbound.push(...recado.outbound)
        recados.push(recado)
      }
    }
    const seNaoGravar = () => {
      comDespedida.forEach((outroId) => despedidas.esquecer(outroId))
      recados.forEach(({ desfazer }) => desfazer())
      return recusa('ficha_recusada').outbound
    }
    return { outbound, applyPuzzle: { ...backgroundSceneId(scene, world), ...resultado.aplicado }, seNaoGravar, ...(recados.length > 0 ? { chatChanged: true as const } : {}) } // as const: o tipo do resultado só aceita `true`
  }

  /**
   * G5 das fechaduras: o id que o host dá à batalha de cada cena ao vê-la ligada. Vista desligada (o envio, que sai na
   * hora em que a cena entra ou sai da batalha, olha toda cena: `verAsBatalhasDe`), o id some, e a próxima batalha ganha
   * outro: a trava da Senha por rodadas grava o id e outra batalha não a herda. Mora na sessão: reabrir a sala no meio
   * da batalha dá outro id (a trava de antes solta).
   */
  const idsDasBatalhas = new Map<string, string>()

  /** G4/G5 das fechaduras: a rodada e o id da batalha na cena (a do One Piece ou a do Dragon Ball); `undefined` = fora de batalha. */
  function batalhaDaCena(scene: HostScene): { rodada: number; id: string } | undefined {
    const chave = tableSceneKey(scene)
    const rodada = options.ponteDaBatalha?.cena(chave)?.turnos.rodada ?? options.ponteDaBatalhaDBT?.cena(chave)?.ordem.rodada
    if (rodada === undefined) {
      idsDasBatalhas.delete(chave)
      return undefined
    }
    const id = idsDasBatalhas.get(chave) ?? randomId()
    idsDasBatalhas.set(chave, id)
    return { rodada, id }
  }

  /** G5: a batalha que acaba entre duas tentativas na porta não passa o id à próxima. */
  function verAsBatalhasDe(world: HostWorld): void {
    for (const scene of allScenes(world)) batalhaDaCena(scene)
  }

  /**
   * ESTÁTUAS NO MAPA (01/12, docs/design/puzzles/PLANO.md): a jogadora empurra
   * (ou puxa) a estátua `propId` com a ficha dela, pelo fio do puzzle. A regra e
   * a colisão são de `puzzleNoHost.empurrarNoMapaNoHost`; aqui só o que é da
   * sessão: jogando, cena sem pausa, a estátua no recorte dele, o piso da ficha,
   * as fichas e a Muralha de pé. O empurrão vai ao mapa do mestre pelo `applyPuzzle`.
   */
  function handleEstatuaNoMapa(clientId: string, playerId: string, nomeDoJogador: string, propId: string, msg: PuzzlePlayerMessage, world: HostWorld): HostResult {
    const desafioId = msg.desafioId
    const recusa = (motivo: PuzzleMotivoDaRecusa): HostResult => reply(clientId, { type: 'puzzle.recusado', desafioId, motivo })
    if (msg.type !== 'puzzle.acao' || msg.acao.tipo !== 'empurrarNoMapa') return msg.type === 'puzzle.sair' ? { outbound: [] } : recusa('indisponivel')
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene) || isWorldMap(scene.map) || awayPlayers.has(playerId)) return recusa('indisponivel')
    // A estátua que ele não está vendo não anda por ele (a recusa não conta que ela existe).
    if (!objetoNaTela(playerId, scene.map.id)({ id: propId } as Prop)) return recusa('indisponivel')
    const tokenId = msg.acao.tokenId
    if (congeladaPresaA(scene.map, [tokenId]) !== null) return recusa('congelado')
    // REVELAR PARA ELA: a zona que o mestre abriu só a ela não esconde nada na tela dela.
    const floorMap = mapaDoPiso(semAsZonasAbertasA(scene.map, playerId, secretReveals), tokenPisoOf(tokenId, scene.map))
    const muralha = emBatalha(scene) ? casasDaMuralha(options.ponteDaBatalha?.cena(tableSceneKey(scene))?.turnos.zonas) : []
    const resultado = empurrarNoMapaNoHost({
      map: scene.map,
      mapaDoPiso: floorMap,
      propId,
      acao: msg.acao,
      playerId,
      ownership,
      casasBarradas: new Set(muralha.map((casa) => `${casa.col},${casa.row}`)),
      objetoAVista: objetoNaTela(playerId, scene.map.id),
      personagens: personagensDoMundo(world),
      sistema: world.rpg?.sistema ?? null,
      nomeDoJogador,
      agora: now(),
      novoId: randomId,
      pecaDoAcervo,
      itemParaElas,
      documentoDaBiblioteca,
    })
    if (!resultado.ok) return recusa(resultado.motivo)
    const outbound: Outbound[] = []
    if (resultado.castigo !== null) outbound.push({ clientId, msg: { type: 'puzzle.castigo', desafioId, ...resultado.castigo } })
    if (resultado.resolvido !== null) {
      const { por, modo, texto, premio, abriuPorta } = resultado.resolvido
      outbound.push({ clientId, msg: { type: 'puzzle.resolvido', desafioId, por, modo, texto, premio, abriuPorta } })
    }
    return { outbound, applyPuzzle: { ...backgroundSceneId(scene, world), ...resultado.aplicado }, seNaoGravar: () => recusa('ficha_recusada').outbound }
  }

  /**
   * FECHADURAS (docs/design/fechaduras/PLANO.md): o jogador tenta abrir uma
   * porta trancada com fechadura, pelo fio do puzzle. `puzzle.entrar` = abriu o
   * minigame (recusa cedo o que já se sabe); `puzzle.acao` com a jogada = o fim
   * ou uma tentativa de senha; `puzzle.sair` não guarda nada. A porta e o
   * alcance são os do toque na porta (`doorSeenBy`); a regra é de
   * `fechaduraNoHost.agirNaFechadura`. Abrir destranca e abre a porta pelo
   * `applyPuzzle`, com o aviso ao mestre.
   */
  function handleFechadura(clientId: string, playerId: string, nomeDoJogador: string, wallId: string, msg: PuzzlePlayerMessage, world: HostWorld): HostResult {
    if (msg.type === 'puzzle.sair') return { outbound: [] }
    const desafioId = msg.desafioId
    const recusa = (motivo: PuzzleMotivoDaRecusa): HostResult => reply(clientId, { type: 'puzzle.recusado', desafioId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const seen = doorSeenBy(playerId, scene.map, wallId, world)
    if (seen === null) return recusa('indisponivel')
    const jogada = msg.type === 'puzzle.acao' ? (msg.acao.tipo === 'fechadura' ? msg.acao.jogada : undefined) : null
    if (jogada === undefined) return recusa('indisponivel')
    const fichas = seen.nearTokens.filter((t) => congeladaPresaA(scene.map, [t.id]) === null)
    const folego = semFolegoNasPortas.get(playerId)
    const batalha = batalhaDaCena(scene)
    const resposta = agirNaFechadura({
      wallId,
      door: seen.door,
      fichas,
      paradas: seen.nearTokens.length > 0 && fichas.length === 0,
      personagens: personagensDoMundo(world),
      // A ausência de sistema é caso do domínio (aventura sem sistema): aí nenhum atributo ajuda.
      atributosDoSistema: world.rpg?.sistema?.atributos ?? [],
      jogada,
      nomeDoJogador,
      agora: now(),
      rodada: batalha?.rodada,
      batalha: batalha?.id,
      semFolegoAte: folego?.get(wallId),
      sorteio: Math.random(),
    })
    if (!resposta.ok) return recusa(resposta.motivo)
    if (resposta.tipo === 'entrou') return { outbound: [] }
    const aplicar = (aplicado: Omit<AppliedPuzzle, 'sceneId'> | null): Partial<HostResult> => (aplicado === null ? {} : { applyPuzzle: { ...backgroundSceneId(scene, world), ...aplicado }, seNaoGravar: () => recusa('ficha_recusada').outbound })
    // O registro da página Jogos: toda tentativa conferida, também a que não dá aviso.
    const fechadura = seen.door.fechadura
    const registrada: Partial<HostResult> =
      fechadura === undefined
        ? {}
        : { tentativaNaFechadura: { quando: now(), jogador: nomeDoJogador, cena: scene.map.name, wallId, tipo: fechadura.tipo, dificuldade: fechadura.dificuldade, ...resposta.registro } }
    if (resposta.tipo === 'abriu') {
      const premio = { itens: [], moedas: 0, documentos: [] }
      return { outbound: [{ clientId, msg: { type: 'puzzle.resolvido', desafioId, por: resposta.por, modo: 'texto', texto: resposta.texto, premio, abriuPorta: true } }], ...aplicar(resposta.aplicado), ...registrada }
    }
    if (resposta.semFolegoAte !== undefined) semFolegoNasPortas.set(playerId, new Map(folego ?? []).set(wallId, resposta.semFolegoAte))
    return {
      outbound: [{ clientId, msg: { type: 'puzzle.castigo', desafioId, erro: { em: 'fechadura' }, castigo: { tipo: resposta.barulho ? 'barulho' : 'nada', texto: resposta.texto, pv: 0 } } }],
      ...aplicar(resposta.aplicado),
      ...registrada,
    }
  }

  /**
   * PUZZLES: quem volta (resume, F5) e estava dentro de um puzzle recebe a vista de novo, se ele ainda vale, e o cartão
   * de quem resolveu, se ele segue resolvido. Fechado sem ele ouvir (o mestre ainda não tinha notado a queda): o motivo.
   */
  function puzzleNaVolta(clientId: string, playerId: string, world: HostWorld): Outbound[] {
    vistasDoPuzzleEnviadas.delete(clientId)
    if (!puzzlesAbertos.has(playerId)) return despedidas.naVolta(playerId)
    const agora = syncDoPuzzle(playerId, clientId, world)
    const resolvido = agora.some(({ msg }) => msg.type === 'puzzle.vista' && msg.vista.resolvido)
    return resolvido ? [...agora, ...despedidas.naVolta(playerId)] : agora
  }

  /** DOCUMENTOS: os personagens das fichas que são DELE de verdade (`fichasDoPersonagem`: sem as emprestadas), na ordem da aventura. */
  function personagensDele(playerId: string, world: HostWorld): Personagem[] {
    const ids = new Set(fichasDoPersonagem(playerId, world).flatMap(({ token }) => (token.characterId === null ? [] : [token.characterId])))
    return personagensDoMundo(world).filter((personagem) => ids.has(personagem.id))
  }

  /**
   * DOCUMENTOS: a ficha DELE que alcança o papel `papelId` agora, no mapa do
   * mestre: o papel no recorte dele (névoa, piso, objeto que ele vê, "some"
   * ainda não pego), a ficha dele no mesmo piso, encostada (`alcancaPino`,
   * a régua do item no chão, pelo objeto também) e solta. `tokenId` presente:
   * só essa ficha vale. Senão, por que não.
   */
  function fichaNoPapel(playerId: string, scene: HostScene, world: HostWorld, papelId: string, tokenId: string | undefined): Token | DocumentoMotivoDaRecusa {
    const map = scene.map
    const papel = documentosDoMapa(map).find((documento) => documento.id === papelId)
    if (papel === undefined) return 'indisponivel'
    if (sumiuDoMapa(papel)) return 'pego'
    const ponto = pontoDoDesafio(papel, map.props)
    if (ponto === null) return 'indisponivel'
    const memory = memoryFor(playerId, map, world)
    // O recorte de agora, com a biblioteca: o papel que ele não recebe (longe da vista, outro piso, objeto que não chega) não se lê.
    const view = filterMapForPlayer(
      map,
      playerId,
      ownership,
      tokenRadiusIn(playerId, map),
      memory.exp,
      memory.doors,
      pinAudiences,
      undefined,
      loansFor(playerId),
      memory.seenRooms,
      secretReveals,
      memory.secretRooms,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      papeisDaSessao(),
    )
    if (!(view.map.papeisNoChao ?? []).some((noChao) => noChao.id === papel.id)) return 'indisponivel'
    const owned = quemPisaNoChao(map, ownership[playerId])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const pisoDoPapel = ponto.piso ?? 0
    const encostadas = view.map.tokens.filter(
      (t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId) && (t.piso ?? 0) === pisoDoPapel && alcancaPino(t, ponto, map.grid, pelosObjetos),
    )
    if (encostadas.length === 0) return 'longe'
    // A ficha que lê é a do MAPA DO MESTRE, a primeira encostada que não está parada.
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    return token ?? 'congelado'
  }

  /**
   * DOCUMENTOS (plano dos puzzles, §2.2 a §2.4): o jogador só PEDE; o host
   * confere tudo de novo contra o mapa e as fichas de agora. O texto sai só
   * pelo resolver (`documentoNoHost`, `documentos/resolver.ts`), montado na
   * hora com os itens da ficha de quem lê: o claro de um trecho protegido
   * nunca vai a quem não tem o item, e o documento de outra ficha nunca vai
   * a ninguém (a lista confere a ficha DELE).
   */
  function handleDocumento(clientId: string, msg: DocumentoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    if (msg.type === 'documento.lido') {
      const lidas = personagensDele(playerId, world).flatMap((personagem) => {
        const lida = semNovo(personagem, msg.docId)
        return lida === personagem ? [] : [lida]
      })
      return lidas.length === 0 ? { outbound: [] } : { outbound: [], applyDocumento: { personagens: lidas } }
    }
    if ('daLista' in msg) {
      const recusaDaLista = (motivo: DocumentoMotivoDaRecusa): HostResult => reply(clientId, { type: 'documento.recusado', motivo, docId: msg.docId })
      const ficha = fichaComODocumento(personagensDele(playerId, world), msg.docId)
      if (ficha === null) return recusaDaLista('nao_tem')
      const documento = documentoDaBiblioteca(msg.docId)
      if (documento === null) return recusaDaLista('apagado')
      return reply(clientId, { type: 'documento.conteudo', documento: lerDaLista(documento, ficha), guardado: 'antes' })
    }
    const recusa = (motivo: DocumentoMotivoDaRecusa): HostResult => reply(clientId, { type: 'documento.recusado', motivo, noMapaId: msg.noMapaId })
    const agora = now()
    const ultima = ultimaLeituraEm.get(playerId)
    if (ultima !== undefined && agora - ultima < LEITURA_NO_MAPA_MIN_MS) return { outbound: [] }
    ultimaLeituraEm.set(playerId, agora)
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const ficha = fichaNoPapel(playerId, scene, world, msg.noMapaId, msg.tokenId)
    if (typeof ficha === 'string') return recusa(ficha)
    const papel = documentosDoMapa(scene.map).find((documento) => documento.id === msg.noMapaId)
    const documento = papel === undefined ? null : documentoDaBiblioteca(papel.docId)
    if (papel === undefined || documento === null) return recusa('apagado')
    // A lista só entra numa ficha de personagem DELE (a emprestada e o NPC do mestre ficam de fora: lê, mas não guarda).
    const leitura = lerNoMapa({ papel, documento, token: ficha, personagens: personagensDele(playerId, world), temAventura: world.rpg !== undefined, nomeDoJogador: record.name, agora })
    const responder = (guardado: GuardadoDoDocumento, recusada: ComFichaRecusada = {}) => reply(clientId, { type: 'documento.conteudo', documento: leitura.noFio, guardado, noMapaId: papel.id, ...recusada }).outbound
    // A ficha recusada: ela lê o papel do mesmo jeito, mas ele não voa para a lista e continua no lugar, para tentar de novo.
    return leitura.aplicado === null ? { outbound: responder(leitura.guardado) } : { outbound: responder(leitura.guardado), applyDocumento: { ...backgroundSceneId(scene, world), ...leitura.aplicado }, seNaoGravar: () => responder('nao', { fichaRecusada: true }) }
  }

  const metodosDosPuzzles: Pick<HostSession, 'puzzlesAoVivo'> = {

    puzzlesAoVivo() {
      const porPuzzle = new Map<string, PuzzleAoVivo>()
      for (const [playerId, aberto] of puzzlesAbertos) {
        const record = players.get(playerId)
        if (record === undefined || record.clientId === null) continue
        const chave = `${aberto.cena}|${aberto.desafioId}`
        const linha = porPuzzle.get(chave) ?? { mapaId: aberto.cena, desafioId: aberto.desafioId, dentro: [] }
        const pedaco = olharesNaSessao.pedacoDe(playerId, aberto)
        linha.dentro.push({ playerId, nome: record.name, ...(pedaco === undefined ? {} : { pedaco }) })
        porPuzzle.set(chave, linha)
      }
      return [...porPuzzle.values()]
    },
  }

  return { handleObjeto, syncPuzzles, handlePuzzle, verAsBatalhasDe, puzzleNaVolta, handleDocumento, metodosDosPuzzles }
}
