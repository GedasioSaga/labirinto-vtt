import type { TiroNaVez } from '../../lib/batalha/ponte'
import { pisoDoJogador } from '../../lib/fogFilter'
import { esbarradasNoLugar } from '../../lib/nevoa/esbarraoNaSecreta'
import { comoElaConhece, escondidoDela } from '../../lib/nevoa/escondidoDela'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { zonaAbertaA } from '../../lib/nevoa/salaSecreta'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { gastarBala, quantasBalas } from '../../lib/canhao/municaoNaMochila'
import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { carriedItemsOf } from '../../lib/items'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { bocaDoCanhao, bocaNoDesenho, canhaoDaPeca, canhaoLigado, efeitosMudados, esperaDoCanhao, FIRMEZA_DEPOIS_DO_TIRO, frenteDaPeca, marcaDoCanhao, mirar, soltarTiro, ultimaQuedaDoTiro, type RecusaDaMira } from '../../regras/canhao'
import { estaCongelada } from '../../regras/congelado'
import { origemDoTiro, paredesDoTiro, quedasNoMapa } from '../../regras/paradaDoTiro'
import { encostadaNoCanhao, FOLGA_DE_QUEM_SEGURA_CASAS, podePegar } from '../../regras/pegaDoCanhao'
import { trancadosPeloPuzzle } from '../../regras/puzzleNaTampa'
import { passengerIdsOf, vehicleCarrying } from '../../lib/vehicle'
import { acharCanhao, livreDoLado, naveDoCanhao } from '../../regras/veiculo/canhoesDeBordo'
import type { MapData, Prop, Token } from '../../types/map'
import { tiroParaJogadora, tremorParaJogadora, type AcoesDoCanhao, type DecisaoDoTiro, type TiroDoMestre } from '../canhaoNoHost'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import { ladoPedido, type CanhaoPlayerMessage, type PorqueLargou, type RecusaDoCanhao, type TremorNoFio } from '../protocoloDoCanhao'
import type { ApagavelPorChave } from '../registroDeEstado'
import { type HostMapSource, type HostScene, type HostWorld, tableSceneKey, toWorld } from './mundoDaSessao'
import type { HostSessionOptions } from './opcoesDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { AppliedItems, Outbound, PlayerStatus } from './tiposDosPedidos'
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
 * QUEM NÃO VÊ NADA do tiro não recebe nada no disparo: o tremor fica guardado (`tremores`) e sai quando o app diz que a bala
 * caiu (`quedaDoCanhao`), só a força dele. Antes, a hora da mensagem contaria quanto a bala voou.
 *
 * A RECARGA é da peça (`disparos`), e a MUNIÇÃO sai da mochila dela numa mudança só, junto do tiro que saiu. O fio leva só
 * quantas ELA tem.
 *
 * NA BATALHA, só na vez dela, e o tiro gasta a ação (`TiroNaVez`): quem sabe a regra é a store da batalha.
 *
 * OS CANHÕES DE BORDO (30/12/2026, `regras/veiculo/canhoesDeBordo.ts`): quem está a bordo pede um LADO, e o mestre dá o 1º livre. Vale estar a
 * bordo, não a distância: o casco anda e gira com ela no canhão. A nave que a tela dela não mostra responde `indisponivel`.
 *
 * ONDE A BALA PARA (28/12/2026): só em parede que está na tela de quem olha (`mapaDaBalaPara`). A bala do mestre para na que
 * pelo menos uma jogadora da cena conhece, e cada tela a vê parar pelas paredes que ELA tem (`tiroDeCanhao`).
 */
export interface SessaoDoCanhao {
  /** O tiro a cada jogadora da cena, cortado pela luz dela e com a bala parando nas paredes da tela dela. */
  tiroDeCanhao(tiro: TiroDoMestre, source: HostMapSource): HostResult
  /** A última bala do tiro caiu: quem não viu nada dele sente o chão agora (`canhao.tremor`). Só a primeira chamada conta. */
  quedaDoCanhao(tiroId: string): HostResult
  /** O mestre tira a jogadora do canhão `peca`; livre, nada acontece. */
  tirarDoCanhao(peca: string): HostResult
  /** A decisão da carta do tiro de uma jogadora: vai só a ela, com os nomes que ela viu serem pegos. */
  resultadoDoCanhao(tiroId: string, decisao: DecisaoDoTiro): HostResult
  /** `map` com as paredes que seguram a bala do mestre no andar `piso`: as que alguém nesta cena já tem na tela. Sem ninguém nela, o próprio `map`. */
  mapaDaBala(map: MapData, piso: number): MapData
}

export interface ContextoDoCanhao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona ou peça, a quem o mestre a abriu. Ausente = escondida de todos. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  /** O chão como a dona da ficha o tem na tela (`lib/nevoa/chegadaDela.ts`): a parede que ela não vê não segura a mão dela. */
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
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
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  autoriaDosItens: (playerId: string) => Pick<AppliedItems, 'autoria'>
  reply: (clientId: string, msg: HostMessage) => HostResult
}

/** A jogadora no canhão. Vive enquanto ela está encostada nele, não cai, não troca de cena e o mestre não tira. */
interface MaoNoCanhao {
  readonly peca: string
  readonly mapId: string
  /** Duas cenas podem ter o mesmo id de mapa: a cena também conta. `null` = a aberta que ainda não foi salva. */
  readonly sceneId: string | null
  readonly tokenId: string
  /** Onde a ficha e o canhão estavam na última difusão: na hora de largar, diz qual dos dois se mexeu. */
  ficha: Pick<Token, 'x' | 'y' | 'piso'>
  noChao: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'piso'>
  /** Desde quando a mira pode estar firmando, e com quanto ela começou: a página não firma mais depressa que o relógio daqui. */
  firmando: { desde: number; de: number }
  /** Antes disto a mira dela ainda está entrando. A espera do tiro é da peça (`disparos`). */
  readonly pronta: number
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
/** O tremor de quem não viu nada do tiro, à espera da queda. */
interface TremorGuardado {
  readonly playerId: string
  readonly tremor: TremorNoFio
}
/** O tiro que o mestre nunca decidiu, ou que nunca caiu, sai quando chega o 25º. */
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
  const tremores = new Map<string, readonly TremorGuardado[]>()
  /** O último tiro de cada canhão, do mestre ou de uma jogadora: largar e pegar de novo não encurta a espera. */
  const disparos = new Map<string, { readonly em: number; readonly ultimaQueda: number }>()

  /** Quando este canhão pode atirar de novo, com a recarga que a ficha dele tem agora. */
  function prontoEm(peca: Prop): number {
    const ultimo = disparos.get(peca.id)
    return ultimo === undefined || !canhaoLigado(peca) ? 0 : ultimo.em + esperaDoCanhao(canhaoDaPeca(peca), ultimo.ultimaQueda) * 1000
  }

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

  /** O mapa em que a mão dela alcança: a parede que a tela dela não mostra não fica entre ela e o canhão que ela vê. */
  const mapaDaMao = (playerId: string, map: MapData, ficha: Token): MapData => ctx.chaoDeQuemChega(playerId, map, ficha).mapa

  /** A nave deste canhão está na tela dela? */
  const naveNaTela = (playerId: string, mapId: string, nave: Token): boolean => {
    const tela = ctx.telaDoJogador.get(playerId)
    return tela?.id === mapId && tela.tokens.some((t) => t.id === nave.id)
  }
  /** O canhão está na tela dela: a peça, pelo mapa que ela tem; o de bordo, pela nave. */
  function canhaoNaTelaDela(playerId: string, map: MapData, peca: Prop): boolean {
    const nave = naveDoCanhao(map, peca.id)
    return nave === null ? ctx.objetoNaTela(playerId, map.id)(peca) : naveNaTela(playerId, map.id, nave)
  }

  /** Os nomes que a tela dela mostra agora, entre estas fichas. O vulto sem nome não conta. */
  function naTelaDela(playerId: string, mapId: string, ids: ReadonlySet<string>): Token[] {
    const tela = ctx.telaDoJogador.get(playerId)
    return tela?.id === mapId ? tela.tokens.filter((t) => ids.has(t.id) && t.name.trim() !== '') : []
  }
  function caiu(tiroId: string, playerId: string, mapId: string, pegos: readonly string[]): void {
    aDecidir.set(tiroId, { playerId, mapId, vistos: new Set(naTelaDela(playerId, mapId, new Set(pegos)).map((t) => t.id)), leuQueValeu: false })
    tirarOMaisVelho(aDecidir)
  }
  function tirarOMaisVelho(tiros: Map<string, unknown>): void {
    const [maisVelho] = tiros.keys()
    if (tiros.size > TIROS_A_DECIDIR_MAX && maisVelho !== undefined) tiros.delete(maisVelho)
  }

  /**
   * O que a página precisa para rodar a MESMA mira: o modelo e o alcance do mestre, quanto falta e a munição da ficha dela.
   * O dano nunca vai. `sabe` é o que muda sem ela atirar: com ele igual, a mensagem não se repete.
   */
  function naMao(peca: Prop, ficha: Token): { readonly msg: HostMessage; readonly sabe: string } | null {
    if (!canhaoLigado(peca)) return null
    const c = canhaoDaPeca(peca)
    const municao = c.municao === null ? undefined : { nome: c.municao, tem: quantasBalas(carriedItemsOf(ficha), c.municao) }
    const esperaS = Math.max(0, prontoEm(peca) - ctx.now()) / 1000
    return {
      msg: { type: 'canhao.naMao', peca: peca.id, modelo: c.modelo, alcance: c.max, esperaS, ...(municao === undefined ? {} : { municao }), ...efeitosMudados(c.efeitos, ['som', 'coice', 'vista']), ...(c.paraNaParede ? {} : { atravessa: true }), ...(c.altura > 0 ? { altura: c.altura } : {}) },
      sabe: JSON.stringify([c.modelo, c.max, c.recarga, municao, c.efeitos.som, c.efeitos.coice, c.efeitos.vista, c.paraNaParede, c.altura]),
    }
  }

  /** Por que ela não está mais neste canhão, ou `null` se ainda está. */
  function largouPorque(playerId: string, mao: MaoNoCanhao, world: HostWorld): PorqueLargou | null {
    const scene = ctx.statusOf(playerId) === 'playing' ? ctx.sceneFor(playerId, world) : null
    if (scene === null || scene.map.id !== mao.mapId) return 'cena'
    if (scene.sceneId !== null && mao.sceneId !== null && scene.sceneId !== mao.sceneId) return 'cena'
    const ficha = minhasFichas(playerId, scene.map).find((t) => t.id === mao.tokenId)
    if (ficha === undefined) return 'cena'
    const peca = acharCanhao(scene.map, mao.peca)
    if (peca === undefined) return 'mudou'
    const marca = marcaDoCanhao(peca, trancadosPeloPuzzle(scene.map))
    const pelaMarca = marca === 'todos' ? null : marca === 'mestre' ? 'soMestre' : 'mudou'
    const nave = naveDoCanhao(scene.map, peca.id)
    if (nave !== null) return !passengerIdsOf(scene.map, nave.id).includes(ficha.id) ? 'andou' : naveNaTela(playerId, scene.map.id, nave) ? pelaMarca : 'mudou'
    // Antes do "mudou": quem desce a escada também deixa de ver o canhão, e o que ela fez foi andar.
    if (pisoDe(ficha) !== pisoDe(peca) || !encostadaNoCanhao(peca, ficha, mapaDaMao(playerId, scene.map, ficha), FOLGA_DE_QUEM_SEGURA_CASAS)) {
      if (ficha.x !== mao.ficha.x || ficha.y !== mao.ficha.y || pisoDe(ficha) !== pisoDe(mao.ficha)) return 'andou'
      const { noChao } = mao
      const parado = (['x', 'y', 'width', 'height', 'rotation'] as const).every((k) => peca[k] === noChao[k]) && pisoDe(peca) === pisoDe(noChao)
      // Nenhum dos dois andou: a porta entre eles fechou.
      return parado ? 'mudou' : 'moveu'
    }
    return ctx.objetoNaTela(playerId, scene.map.id)(peca) ? pelaMarca : 'mudou'
  }

  /** O canhão que ela pediu: a peça pelo id ou, a bordo, o 1º livre do lado. Todos com gente, o do meio: a resposta é "outra pessoa está usando". */
  function canhaoPedido(playerId: string, pedido: string, map: MapData, comGente: (peca: string) => boolean): Prop | undefined {
    const lado = ladoPedido(pedido)
    if (lado === null) return acharCanhao(map, pedido)
    const nave = minhasFichas(playerId, map).map((t) => vehicleCarrying(map, t.id)).find((v) => v !== null)
    if (nave === null || nave === undefined) return undefined
    return livreDoLado(nave, map.grid, lado, comGente) ?? livreDoLado(nave, map.grid, lado, () => false) ?? undefined
  }

  function pegar(clientId: string, playerId: string, pedido: string, world: HostWorld): HostResult {
    const recusar = (porque: RecusaDoCanhao) => ctx.reply(clientId, { type: 'canhao.nao', peca: pedido, porque })
    const acoes = ctx.acoes()
    const scene = ctx.sceneFor(playerId, world)
    const comGente = (id: string): boolean => acoes?.mestreEstaCom(id) === true || [...maos].some(([outra, m]) => outra !== playerId && m.peca === id)
    const peca = scene === null ? undefined : canhaoPedido(playerId, pedido, scene.map, comGente)
    if (acoes === undefined || scene === null || peca === undefined || !canhaoNaTelaDela(playerId, scene.map, peca)) return recusar('indisponivel')
    const marca = marcaDoCanhao(peca, trancadosPeloPuzzle(scene.map))
    if (marca === undefined || !canhaoLigado(peca)) return recusar('indisponivel')
    if (marca === 'mestre') return recusar('soMestre')
    const nave = naveDoCanhao(scene.map, peca.id)
    const aBordo = nave === null ? [] : passengerIdsOf(scene.map, nave.id)
    const perto = minhasFichas(playerId, scene.map)
      .filter((t) => (nave !== null ? aBordo.includes(t.id) : pisoDe(t) === pisoDe(peca) && podePegar(peca, t, mapaDaMao(playerId, scene.map, t)) === null))
      .sort((a, b) => distanciaAoObjeto(peca, a) - distanciaAoObjeto(peca, b))
    const ficha = perto.find((t) => !estaCongelada(t))
    if (perto.length === 0) return recusar('longe')
    if (ficha === undefined) return recusar('congelada')
    if (marca === 'trancado') return recusar('trancado')
    if (ctx.inPausedScene(scene)) return recusar('pausa')
    if (comGente(peca.id)) return recusar('emUso')
    const dela = naMao(peca, ficha)
    if (dela === null) return recusar('indisponivel')
    const agora = ctx.now()
    maos.set(playerId, {
      peca: peca.id, mapId: scene.map.id, sceneId: scene.sceneId, tokenId: ficha.id, ficha, noChao: peca,
      firmando: { desde: agora, de: 0 }, pronta: agora + canhaoDaPeca(peca).entrada * 1000, sabe: dela.sabe,
    })
    avisar()
    return ctx.reply(clientId, dela.msg)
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
    const peca = scene === null ? undefined : acharCanhao(scene.map, mao.peca)
    const ficha = scene?.map.tokens.find((t) => t.id === mao.tokenId)
    if (scene === null || peca === undefined || ficha === undefined || !canhaoLigado(peca)) return recusar('indisponivel')
    if (ctx.inPausedScene(scene)) return recusar('pausa')
    if (estaCongelada(ficha)) return recusar('congelada')
    const podeNaVez = ctx.tiroNaVez(scene, ficha.id, false)
    if ('recusa' in podeNaVez) return recusar(podeNaVez.recusa)
    const agora = ctx.now()
    const pronto = Math.max(mao.pronta, prontoEm(peca))
    if (agora + FOLGA_DO_RELOGIO_MS < pronto) return recusar('recarga', pronto - agora)
    const { map } = scene
    const canhao = canhaoDaPeca(peca)
    const origem = bocaDoCanhao(peca)
    const mira = mirar(canhao, origem, frenteDaPeca(peca), { x: msg.x, y: msg.y }, map.grid)
    if (mira.recusa !== null) return recusar(PORQUE_DA_MIRA[mira.recusa])
    const gasta = canhao.municao === null ? undefined : gastarBala(carriedItemsOf(ficha), canhao.municao)
    if (gasta === null) return recusar('municao')
    /** O tiro de verdade: gasta a vez, conta a recarga e sai no mapa. */
    const disparar = (): Outbound[] => {
      const naVez = ctx.tiroNaVez(scene, ficha.id, true)
      if ('recusa' in naVez) return recusar(naVez.recusa).outbound
      const firme = Math.min(1, mao.firmando.de + (agora - mao.firmando.desde) / 1000 / canhao.fecha)
      // A bala dela para no que a tela dela mostra, e na parede que a névoa cobre: cair antes da hora no vazio contaria o que o mestre escondeu.
      const mapaDaBala = (m: MapData): MapData => mapaDaBalaPara(m, pisoDe(peca), [playerId])
      const solto = soltarTiro(canhao, origemDoTiro(map, peca), mira, Math.min(Math.max(msg.firmeza, 0), firme), acoes.sorte ?? Math.random, map.grid, paredesDoTiro(mapaDaBala(map), peca))
      mao.firmando = { desde: agora, de: FIRMEZA_DEPOIS_DO_TIRO }
      const tiro: TiroDoMestre = {
        id: ctx.randomId(), peca: peca.id, mapId: map.id, modelo: canhao.modelo, forma: canhao.forma, voo: solto.voo, area: canhao.area,
        tremor: canhao.tremor, inimigo: canhao.lado === 'inimigo', efeitos: canhao.efeitos, origem, boca: bocaNoDesenho(peca, tresQuartosAtivo(peca, map.vistaDosMoveis)), quedas: solto.quedas, miradas: solto.miradas, rumos: solto.rumos, atiradora: playerId,
      }
      acoes.tiroDaJogadora({
        tiro, playerId, nome: ctx.nomeDe(playerId), ultimaQueda: solto.ultimaQueda, canhao, mapaDaBala, caiu: (pegos) => caiu(tiro.id, playerId, map.id, pegos),
        ...(naVez.linha === null ? {} : { acao: { cena: tableSceneKey(scene), linha: naVez.linha } }),
        ...(gasta === undefined ? {} : { bala: { mapId: map.id, sceneId: scene.sceneId, tokenId: ficha.id, vaga: gasta.vaga } }),
      })
      const foi = ctx.reply(clientId, { type: 'canhao.foi', peca: peca.id, esperaS: solto.espera, ultimaQuedaS: solto.ultimaQueda })
      return [...foi.outbound, ...metodosDoCanhao.tiroDeCanhao(tiro, world).outbound]
    }
    if (gasta === undefined) return { outbound: disparar() }
    // Com munição, a ficha sem a bala grava primeiro: recusada pelo Lobby, a bala, a vez e a recarga ficam como estavam, e ela segue com o canhão na mão.
    return {
      outbound: [],
      applyItems: { ...ctx.backgroundSceneId(scene, world), mochilas: [{ tokenId: ficha.id, mochila: gasta.mochila }], ...ctx.autoriaDosItens(playerId) },
      depoisDeGravar: disparar,
      seNaoGravar: () => ctx.reply(clientId, { type: 'canhao.nao', peca: peca.id, porque: 'indisponivel', fichaRecusada: true }).outbound,
    }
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

  /** Depois de cada difusão: quem andou, trocou de cena ou perdeu o canhão larga sozinha; o que mudou nele chega à mira. */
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
      const map = ctx.sceneFor(playerId, world)?.map
      const peca = map === undefined ? undefined : acharCanhao(map, mao.peca)
      const ficha = map?.tokens.find((t) => t.id === mao.tokenId)
      if (ficha !== undefined) mao.ficha = ficha
      if (peca !== undefined) mao.noChao = peca
      const dela = peca === undefined || ficha === undefined ? null : naMao(peca, ficha)
      if (dela === null || clientId === undefined || dela.sabe === mao.sabe) continue
      mao.sabe = dela.sabe
      outbound.push({ clientId, msg: dela.msg })
    }
    return outbound.length === 0 ? result : { ...result, outbound: [...result.outbound, ...outbound] }
  }

  /** Os mapas da bala já feitos: a mira do mestre pergunta a cada quadro. A chave é tudo o que o grupo conhece dele. */
  const mapasDaBala = new WeakMap<MapData, Map<string, MapData>>()

  /** `map` só com as paredes do andar `piso` que alguém de `quem` tem na tela, ou que só a névoa cobre: o que cada uma sabe, somado. */
  function mapaDaBalaPara(map: MapData, piso: number, quem: readonly string[]): MapData {
    const memorias = quem.map((playerId) => ctx.existingMemory(playerId, map, piso))
    const salas = new Set(memorias.flatMap((m) => [...(m?.secretRooms ?? [])]))
    const esbarradas = new Set(memorias.flatMap((m) => [...(esbarradasNoLugar(map.walls, m?.paredesReveladas) ?? [])]))
    const portasVistas = new Set(memorias.flatMap((m) => [...(m?.doors.keys() ?? [])]))
    const reveladas = new Set([...ctx.secretReveals].flatMap(([id, a]) => (quem.some((playerId) => a.has(playerId)) ? [id] : [])))
    const fichasDela = new Set(quem.flatMap((playerId) => ctx.ownership[playerId] ?? []))
    const chave = JSON.stringify([piso, ...[salas, esbarradas, portasVistas, reveladas, fichasDela].map((ids) => [...ids].sort())])
    const doMapa = mapasDaBala.get(map) ?? new Map<string, MapData>()
    mapasDaBala.set(map, doMapa)
    const feito = doMapa.get(chave) ?? comoElaConhece(map, piso, { salasDescobertas: salas, reveladoAEla: (id) => reveladas.has(id), paredesEsbarradas: esbarradas, portasVistas, fichasDela })
    doMapa.set(chave, feito)
    return feito
  }

  const metodosDoCanhao: SessaoDoCanhao = {
    mapaDaBala(map, piso) {
      const naCena = [...new Set(ctx.byClient.values())].filter((playerId) => ctx.statusOf(playerId) === 'playing' && ctx.telaDoJogador.get(playerId)?.id === map.id)
      return naCena.length === 0 ? map : mapaDaBalaPara(map, piso, naCena)
    },

    tiroDeCanhao(tiro, source) {
      const world = toWorld(source)
      disparos.set(tiro.peca, { em: ctx.now(), ultimaQueda: ultimaQuedaDoTiro(tiro) })
      const outbound: Outbound[] = []
      const sentem: TremorGuardado[] = []
      for (const [clientId, playerId] of ctx.byClient) {
        if (ctx.statusOf(playerId) !== 'playing') continue
        const scene = ctx.sceneFor(playerId, world)
        if (scene === null || scene.map.id !== tiro.mapId) continue
        const memoria = ctx.existingMemory(playerId, scene.map)
        if (memoria === undefined) continue
        const fichas = minhasFichas(playerId, scene.map)
        const peca = acharCanhao(scene.map, tiro.peca)
        const nave = naveDoCanhao(scene.map, tiro.peca)
        const pisoDela = pisoDoJogador(scene.map, playerId, ctx.ownership)
        // A bala cai no andar do canhão. Quem está noutro andar vê o mesmo x e y do andar DELA: nada disto está à vista.
        const noAndarDela = peca === undefined || pisoDe(peca) === pisoDela
        const naLuz = (p: { x: number; y: number }) => noAndarDela && inAnyRing(memoria.vision, p) && !inAnyRing(memoria.covered, p)
        const temOCanhao =
          nave !== null
            ? naveNaTela(playerId, scene.map.id, nave)
            : peca !== undefined &&
              !escondidoDela(scene.map, pisoDela, {
                salasDescobertas: memoria.secretRooms,
                reveladoAEla: zonaAbertaA(playerId, ctx.secretReveals),
              }).objeto(peca)
        // Parar no vazio, ou seguir por uma parede que ela conhece, contaria o que outra tela mostra: as quedas dela saem das paredes dela.
        const dela = !noAndarDela || peca === undefined || !canhaoLigado(peca) ? tiro : { ...tiro, quedas: quedasNoMapa(canhaoDaPeca(peca), tiro, mapaDaBalaPara(scene.map, pisoDela, [playerId]), peca) }
        const corte = tiroParaJogadora(dela, naLuz, fichas, scene.map.grid, temOCanhao, tiro.atiradora === playerId)
        if (corte !== null) {
          outbound.push({ clientId, msg: { type: 'canhao.tiro', tiro: corte } })
          continue
        }
        const tremor = tremorParaJogadora(dela, naLuz, fichas, scene.map.grid)
        if (tremor !== null) sentem.push({ playerId, tremor })
      }
      if (sentem.length > 0) {
        tremores.set(tiro.id, sentem)
        tirarOMaisVelho(tremores)
      }
      return { outbound }
    },

    quedaDoCanhao(tiroId) {
      const sentem = tremores.get(tiroId) ?? []
      tremores.delete(tiroId)
      return {
        outbound: sentem.flatMap(({ playerId, tremor }) => {
          const clientId = ctx.statusOf(playerId) === 'playing' ? conexaoDe(playerId) : undefined
          return clientId === undefined ? [] : [{ clientId, msg: { type: 'canhao.tremor' as const, ...tremor } }]
        }),
      }
    },

    resultadoDoCanhao(tiroId, decisao) {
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

    tirarDoCanhao(peca) {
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
    tremores.clear()
    disparos.clear()
    if (maos.size === 0) return
    maos.clear()
    avisar()
  }

  return { metodosDoCanhao, handleCanhao, comOsCanhoes, maosPorJogador, esvaziarCanhoes }
}
