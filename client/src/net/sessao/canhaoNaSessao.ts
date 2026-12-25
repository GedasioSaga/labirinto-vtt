import type { TiroNaVez } from '../../lib/batalha/ponte'
import { pisoDoJogador } from '../../lib/fogFilter'
import { escondidoDela } from '../../lib/nevoa/escondidoDela'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { bocaDoCanhao, bocaNoDesenho, canhaoLigado, FIRMEZA_DEPOIS_DO_TIRO, frenteDaPeca, lugarNoCanhao, marcaDoCanhao, mirar, podePegar, resolverCanhao, saiuDoCanhao, soltarTiro, type Ponto, type RecusaDaMira } from '../../regras/canhao'
import { estaCongelada } from '../../regras/congelado'
import { trancadosPeloPuzzle } from '../../regras/puzzleNaTampa'
import type { MapData, Prop, Token } from '../../types/map'
import { tiroParaJogadora, type AcoesDoCanhao, type DecisaoDoTiro, type TiroDoMestre } from '../canhaoNoHost'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import type { CanhaoPlayerMessage, PorqueLargou, RecusaDoCanhao } from '../protocoloDoCanhao'
import type { ApagavelPorChave } from '../registroDeEstado'
import { type HostMapSource, type HostScene, type HostWorld, tableSceneKey, toWorld } from './mundoDaSessao'
import type { HostSessionOptions } from './opcoesDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'
import { inAnyRing } from './utilidadesDaSessao'

/**
 * CANHÃO QUE ATIRA (ideia 18): o tiro do mestre a cada jogadora em jogo na cena do tiro, cortado pela luz que o recorte
 * DELA levou da última vez (`PlayerMemory.vision` menos os tetos) e por a peça estar ou não no mapa dela
 * (`escondidoDela`). O corte é puro (`net/canhaoNoHost.ts`); aqui só se escolhe quem recebe. Não muda o mapa nem a
 * memória: o tiro é um instante.
 *
 * A JOGADORA USA (25/12/2026): pegar, atirar e largar, conferidos aqui com a mesma regra da mira do mestre
 * (`regras/canhao.ts`). Um canhão, uma pessoa. A página só pede: o alcance, a abertura, a espera e onde a bala cai são
 * daqui.
 *
 * SEGREDO: a resposta nunca depende do que há no alvo. Quem foi atingido é conta do app do mestre, e o resultado só vai a
 * ela depois da decisão dele, com os nomes que a tela dela mostrava na queda e ainda mostra; nenhum = nenhuma mensagem.
 * A peça que não está na tela dela responde `indisponivel`, como uma que não existe.
 *
 * NA BATALHA, só na vez dela, e o tiro gasta a ação (`TiroNaVez`): quem sabe a regra é a store da batalha.
 */
export interface ContextoDoCanhao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona ou peça, a quem o mestre a abriu. Ausente = escondida de todos. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  /** Quem age no app do mestre. Ausente = a jogadora não pega canhão. */
  acoes: () => AcoesDoCanhao | undefined
  nomeDe: (playerId: string) => string
  /** O último recorte que saiu para cada jogadora: o que ela está vendo. */
  telaDoJogador: ReadonlyMap<string, MapData>
  now: () => number
  randomId: () => string
  inPausedScene: (scene: HostScene) => boolean
  objetoNaTela: (playerId: string, mapId: string) => (prop: Prop) => boolean
  /** A batalha da cena deixa esta ficha atirar agora? `gastar` = o tiro saiu. */
  tiroNaVez: (scene: HostScene, tokenId: string, gastar: boolean) => TiroNaVez
  reply: (clientId: string, msg: HostMessage) => HostResult
}

/** A jogadora no canhão. Vive enquanto ela não anda, não cai, não troca de cena e o mestre não tira. */
interface MaoNoCanhao {
  readonly peca: string
  readonly mapId: string
  readonly tokenId: string
  /** Onde a ficha estava, vista do canhão, em casas. */
  readonly lugar: Ponto
  /** Desde quando a mira pode estar firmando, e com quanto ela começou: a página não firma mais depressa que o relógio daqui. */
  firmando: { desde: number; de: number }
  /** Antes disto não atira (a entrada da mira, o fôlego do tiro anterior). */
  proximo: number
  /** O que a tela dela já sabe do canhão, para só mandar de novo quando o mestre muda. */
  sabe: string
}

/** O tiro de uma jogadora à espera da decisão do mestre: quem ela VIU ser pego, e se ela já leu que valeu. */
interface TiroADecidir {
  readonly playerId: string
  readonly mapId: string
  readonly vistos: ReadonlySet<string>
  leuQueValeu: boolean
}
/** O tiro que o mestre nunca decidiu sai quando chega o 25º. */
const TIROS_A_DECIDIR_MAX = 24

/** O `proximo` da página nasce depois do daqui; a folga é para o relógio que arredonda. */
const FOLGA_DO_RELOGIO_MS = 30

const PORQUE_DA_MIRA: Readonly<Record<RecusaDaMira, RecusaDoCanhao>> = {
  'Longe demais': 'longeDemais',
  'Perto demais': 'pertoDemais',
  'Não vira tanto': 'naoVira',
}

/** A batalha ligada na cena, a do One Piece ou a do Dragon Ball. Sem batalha, ninguém espera a vez. */
export function vezNoCanhao(pontes: Pick<HostSessionOptions, 'ponteDaBatalha' | 'ponteDaBatalhaDBT'>): ContextoDoCanhao['tiroNaVez'] {
  return (scene, tokenId, gastar) => {
    const chave = tableSceneKey(scene)
    const ponte = [pontes.ponteDaBatalha, pontes.ponteDaBatalhaDBT].find((p) => (p?.cena(chave) ?? null) !== null)
    return ponte?.tiroDeCanhao?.(chave, tokenId, gastar) ?? { linha: null }
  }
}

export function criarCanhaoNaSessao(ctx: ContextoDoCanhao) {
  const maos = new Map<string, MaoNoCanhao>()
  const aDecidir = new Map<string, TiroADecidir>()

  const avisar = () => ctx.acoes()?.mudouQuemUsa([...maos].map(([playerId, m]) => ({ peca: m.peca, playerId, nome: ctx.nomeDe(playerId) })))
  function soltar(playerId: string): boolean {
    const tinha = maos.delete(playerId)
    if (tinha) avisar()
    return tinha
  }
  const conexaoDe = (playerId: string): string | undefined => [...ctx.byClient].find(([, id]) => id === playerId)?.[0]
  const minhasFichas = (playerId: string, map: MapData): Token[] => {
    const minhas = new Set(ctx.ownership[playerId] ?? [])
    return map.tokens.filter((t) => minhas.has(t.id))
  }

  /** Os nomes que a tela dela mostra agora, entre estas fichas. O vulto sem nome não conta. */
  function naTelaDela(playerId: string, mapId: string, ids: ReadonlySet<string>): Token[] {
    const tela = ctx.telaDoJogador.get(playerId)
    return tela?.id === mapId ? tela.tokens.filter((t) => ids.has(t.id) && t.name.trim() !== '') : []
  }
  function caiu(tiroId: string, playerId: string, mapId: string, pegos: readonly string[]): void {
    aDecidir.set(tiroId, { playerId, mapId, vistos: new Set(naTelaDela(playerId, mapId, new Set(pegos)).map((t) => t.id)), leuQueValeu: false })
    const [maisVelho] = aDecidir.keys()
    if (aDecidir.size > TIROS_A_DECIDIR_MAX && maisVelho !== undefined) aDecidir.delete(maisVelho)
  }

  /** O que a página precisa para rodar a MESMA mira: o modelo e o alcance do mestre. O dano nunca vai. */
  function naMao(peca: Prop): HostMessage | null {
    if (!canhaoLigado(peca)) return null
    const c = resolverCanhao(peca.canhao)
    return { type: 'canhao.naMao', peca: peca.id, modelo: c.modelo, alcance: c.max }
  }

  /** Por que ela não está mais neste canhão, ou `null` se ainda está. */
  function largouPorque(playerId: string, mao: MaoNoCanhao, world: HostWorld): PorqueLargou | null {
    const scene = ctx.statusOf(playerId) === 'playing' ? ctx.sceneFor(playerId, world) : null
    if (scene === null || scene.map.id !== mao.mapId) return 'cena'
    const ficha = minhasFichas(playerId, scene.map).find((t) => t.id === mao.tokenId)
    if (ficha === undefined) return 'cena'
    const peca = scene.map.props.find((p) => p.id === mao.peca)
    if (peca === undefined) return 'mudou'
    // Antes do "mudou": quem desce a escada também deixa de ver o canhão, e o que ela fez foi andar.
    if (pisoDe(ficha) !== pisoDe(peca) || saiuDoCanhao(mao.lugar, lugarNoCanhao(ficha, peca, scene.map.grid))) return 'andou'
    return marcaDoCanhao(peca, trancadosPeloPuzzle(scene.map)) === 'todos' && ctx.objetoNaTela(playerId, scene.map.id)(peca) ? null : 'mudou'
  }

  function pegar(clientId: string, playerId: string, propId: string, world: HostWorld): HostResult {
    const recusar = (porque: RecusaDoCanhao) => ctx.reply(clientId, { type: 'canhao.nao', peca: propId, porque })
    const acoes = ctx.acoes()
    const scene = ctx.sceneFor(playerId, world)
    const peca = scene?.map.props.find((p) => p.id === propId)
    if (acoes === undefined || scene === null || peca === undefined || !ctx.objetoNaTela(playerId, scene.map.id)(peca)) return recusar('indisponivel')
    const marca = marcaDoCanhao(peca, trancadosPeloPuzzle(scene.map))
    if (marca === undefined || !canhaoLigado(peca)) return recusar('indisponivel')
    if (marca === 'mestre') return recusar('soMestre')
    const grid = scene.map.grid
    const perto = minhasFichas(playerId, scene.map)
      .filter((t) => pisoDe(t) === pisoDe(peca) && podePegar(peca, t, grid) === null)
      .sort((a, b) => Math.hypot(a.x - peca.x, a.y - peca.y) - Math.hypot(b.x - peca.x, b.y - peca.y))
    const ficha = perto.find((t) => !estaCongelada(t))
    if (perto.length === 0) return recusar('longe')
    if (ficha === undefined) return recusar('congelada')
    if (marca === 'trancado') return recusar('trancado')
    if (ctx.inPausedScene(scene)) return recusar('pausa')
    if (acoes.mestreEstaCom(propId) || [...maos].some(([outra, m]) => outra !== playerId && m.peca === propId)) return recusar('emUso')
    const msg = naMao(peca)
    if (msg === null) return recusar('indisponivel')
    const agora = ctx.now()
    maos.set(playerId, {
      peca: propId, mapId: scene.map.id, tokenId: ficha.id, lugar: lugarNoCanhao(ficha, peca, grid),
      firmando: { desde: agora, de: 0 }, proximo: agora + resolverCanhao(peca.canhao).entrada * 1000, sabe: JSON.stringify(msg),
    })
    avisar()
    return ctx.reply(clientId, msg)
  }

  function atirar(clientId: string, playerId: string, msg: Extract<CanhaoPlayerMessage, { type: 'canhao.atirar' }>, world: HostWorld): HostResult {
    const recusar = (porque: RecusaDoCanhao, faltaMs = 0) =>
      ctx.reply(clientId, { type: 'canhao.nao', peca: msg.propId, porque, ...(faltaMs > 0 ? { faltaS: Math.ceil(faltaMs / 100) / 10 } : {}) })
    const mao = maos.get(playerId)
    const acoes = ctx.acoes()
    // O tiro que cruzou no fio com o "largou" (ou de uma página que não pegou nada): a tela dela solta a mira.
    if (mao === undefined || mao.peca !== msg.propId || acoes === undefined) return ctx.reply(clientId, { type: 'canhao.largou', peca: msg.propId, porque: 'mudou' })
    const porque = largouPorque(playerId, mao, world)
    if (porque !== null) {
      soltar(playerId)
      return ctx.reply(clientId, { type: 'canhao.largou', peca: msg.propId, porque })
    }
    const scene = ctx.sceneFor(playerId, world)
    const peca = scene?.map.props.find((p) => p.id === mao.peca)
    const ficha = scene?.map.tokens.find((t) => t.id === mao.tokenId)
    if (scene === null || peca === undefined || ficha === undefined || !canhaoLigado(peca)) return recusar('indisponivel')
    if (ctx.inPausedScene(scene)) return recusar('pausa')
    if (estaCongelada(ficha)) return recusar('congelada')
    const podeNaVez = ctx.tiroNaVez(scene, ficha.id, false)
    if ('recusa' in podeNaVez) return recusar(podeNaVez.recusa)
    const agora = ctx.now()
    if (agora + FOLGA_DO_RELOGIO_MS < mao.proximo) return recusar('recarga', mao.proximo - agora)
    const { map } = scene
    const canhao = resolverCanhao(peca.canhao)
    const origem = bocaDoCanhao(peca)
    const mira = mirar(canhao, origem, frenteDaPeca(peca), { x: msg.x, y: msg.y }, map.grid)
    if (mira.recusa !== null) return recusar(PORQUE_DA_MIRA[mira.recusa])
    const naVez = ctx.tiroNaVez(scene, ficha.id, true)
    if ('recusa' in naVez) return recusar(naVez.recusa)
    const firme = Math.min(1, mao.firmando.de + (agora - mao.firmando.desde) / 1000 / canhao.fecha)
    const solto = soltarTiro(canhao, origem, mira, Math.min(Math.max(msg.firmeza, 0), firme), acoes.sorte ?? Math.random, map.grid)
    mao.firmando = { desde: agora, de: FIRMEZA_DEPOIS_DO_TIRO }
    mao.proximo = agora + solto.espera * 1000
    const tiro: TiroDoMestre = {
      id: ctx.randomId(), peca: peca.id, mapId: map.id, modelo: canhao.modelo, forma: canhao.forma, voo: solto.voo, area: canhao.area,
      tremor: canhao.tremor, inimigo: canhao.lado === 'inimigo', origem, boca: bocaNoDesenho(peca, tresQuartosAtivo(peca, map.vistaDosMoveis)), quedas: solto.quedas,
    }
    acoes.tiroDaJogadora({
      tiro, playerId, nome: ctx.nomeDe(playerId), ultimaQueda: solto.ultimaQueda, canhao, caiu: (pegos) => caiu(tiro.id, playerId, map.id, pegos),
      ...(naVez.linha === null ? {} : { acao: { cena: tableSceneKey(scene), linha: naVez.linha } }),
    })
    const foi = ctx.reply(clientId, { type: 'canhao.foi', peca: peca.id, esperaS: solto.espera, ultimaQuedaS: solto.ultimaQueda })
    return { outbound: [...foi.outbound, ...metodosDoCanhao.tiroDeCanhao(tiro, world).outbound] }
  }

  function handleCanhao(clientId: string, msg: CanhaoPlayerMessage, world: HostWorld): HostResult {
    const playerId = ctx.byClient.get(clientId)
    if (playerId === undefined) return ctx.reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.type === 'canhao.largar') {
      soltar(playerId)
      return { outbound: [] }
    }
    if (ctx.statusOf(playerId) !== 'playing') return { outbound: [] }
    return msg.type === 'canhao.pegar' ? pegar(clientId, playerId, msg.propId, world) : atirar(clientId, playerId, msg, world)
  }

  /** Depois de cada difusão: quem andou, trocou de cena ou perdeu o canhão larga sozinha; o alcance mudado chega à mira. */
  function comOsCanhoes<R extends HostResult>(result: R, source: HostMapSource): R {
    if (maos.size === 0) return result
    const world = toWorld(source)
    const outbound: Outbound[] = []
    for (const [playerId, mao] of [...maos]) {
      const clientId = conexaoDe(playerId)
      const porque = largouPorque(playerId, mao, world)
      if (porque !== null) {
        soltar(playerId)
        if (clientId !== undefined) outbound.push({ clientId, msg: { type: 'canhao.largou', peca: mao.peca, porque } })
        continue
      }
      const peca = ctx.sceneFor(playerId, world)?.map.props.find((p) => p.id === mao.peca)
      const msg = peca === undefined ? null : naMao(peca)
      const sabe = JSON.stringify(msg)
      if (msg === null || clientId === undefined || sabe === mao.sabe) continue
      mao.sabe = sabe
      outbound.push({ clientId, msg })
    }
    return outbound.length === 0 ? result : { ...result, outbound: [...result.outbound, ...outbound] }
  }

  const metodosDoCanhao = {
    tiroDeCanhao(tiro: TiroDoMestre, source: HostMapSource): HostResult {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of ctx.byClient) {
        if (ctx.statusOf(playerId) !== 'playing') continue
        const scene = ctx.sceneFor(playerId, world)
        if (scene === null || scene.map.id !== tiro.mapId) continue
        const memoria = ctx.existingMemory(playerId, scene.map)
        if (memoria === undefined) continue
        const naLuz = (p: { x: number; y: number }) => inAnyRing(memoria.vision, p) && !inAnyRing(memoria.covered, p)
        const fichas = minhasFichas(playerId, scene.map)
        const peca = scene.map.props.find((p) => p.id === tiro.peca)
        const temOCanhao =
          peca !== undefined &&
          !escondidoDela(scene.map, pisoDoJogador(scene.map, playerId, ctx.ownership), {
            salasDescobertas: memoria.secretRooms,
            reveladoAEla: (id) => ctx.secretReveals.get(id)?.has(playerId) === true,
          }).objeto(peca)
        const corte = tiroParaJogadora(tiro, naLuz, fichas, scene.map.grid, temOCanhao)
        if (corte === null) continue
        const msg: HostMessage = { type: 'canhao.tiro', tiro: corte }
        outbound.push({ clientId, msg })
      }
      return { outbound }
    },

    resultadoDoCanhao(tiroId: string, decisao: DecisaoDoTiro): HostResult {
      const tiro = aDecidir.get(tiroId)
      const clientId = tiro === undefined ? undefined : conexaoDe(tiro.playerId)
      if (tiro === undefined || clientId === undefined) return { outbound: [] }
      if (decisao === 'desfeito') {
        if (!tiro.leuQueValeu) return { outbound: [] }
        tiro.leuQueValeu = false
        return ctx.reply(clientId, { type: 'canhao.resultado', decisao, pegos: [] })
      }
      const pegos = naTelaDela(tiro.playerId, tiro.mapId, tiro.vistos).map((t) => t.name)
      if (pegos.length === 0) return { outbound: [] }
      tiro.leuQueValeu = decisao === 'valeu'
      return ctx.reply(clientId, { type: 'canhao.resultado', decisao, pegos })
    },

    tirarDoCanhao(peca: string): HostResult {
      const dela = [...maos].find(([, m]) => m.peca === peca)
      if (dela === undefined) return { outbound: [] }
      const clientId = conexaoDe(dela[0])
      soltar(dela[0])
      return clientId === undefined ? { outbound: [] } : ctx.reply(clientId, { type: 'canhao.largou', peca, porque: 'mestre' })
    },
  }

  /** A queda, o kick e o "esquecer" largam o canhão (`registroDeEstado.ts`, vida `conexao`). */
  const maosPorJogador: ApagavelPorChave = { delete: soltar }
  function esvaziarCanhoes(): void {
    aDecidir.clear()
    if (maos.size === 0) return
    maos.clear()
    avisar()
  }

  return { metodosDoCanhao, handleCanhao, comOsCanhoes, maosPorJogador, esvaziarCanhoes }
}
