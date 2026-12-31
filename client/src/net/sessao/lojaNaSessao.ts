import { carriedItemsOf } from '../../lib/items'
import { LOJA_ESTOQUE_MAX, LOJA_ITENS_MAX } from '../../lib/loja'
import type { AcervoDaMochila } from '../../lib/mochila/armaNaMochila'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { pinMasterLabel } from '../../lib/pins'
import { moedasDe } from '../../lib/troca'
import { PRIMEIRO_DIA } from '../../regras/colheita/registro'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import { acertar, agir, agirDoMestre, type AcontecimentoDaLoja, type GestoDoMestre, type NegocioFechado, type Passo } from '../../regras/loja/agir'
import { pessoaAoVivo, type LojaAoVivo } from '../../regras/loja/aoVivo'
import { compararCom } from '../../regras/loja/comparar'
import { diarioDe, LINHAS_DO_DIARIO, relatoDe, type LinhaDoDiario } from '../../regras/loja/diario'
import { maosVazias, memoriaDe, memoriaNova, mundoDoPino, vagaNaLoja, type MemoriaDaLoja } from '../../regras/loja/doPino'
import { mapaComMexida } from '../../regras/loja/mexida'
import { naBandeja, type MundoDaLoja, type PessoaNaLoja } from '../../regras/loja/mundo'
import { desfazerNaFicha, negocioNaFicha, textoDaVenda, type ComoGravar, type VendaFeita } from '../../regras/loja/naFicha'
import { temVitrine } from '../../regras/loja/naTela'
import { regrasDaLoja } from '../../regras/loja/regrasDoPino'
import { mexidaDaRenovacao } from '../../regras/loja/renovar'
import { misturar } from '../../regras/loja/sorteio'
import { mesaDe, vitrineDe, type ComoElaLe, type LidaPorEla, type MesaDela, type VitrineParaEla } from '../../regras/loja/vista'
import { comQuemOuviu } from '../../regras/populacao/loja/boato'
import { lojaDoPino } from '../../regras/populacao/loja/balcao'
import { alcancaOBalcao } from '../../regras/populacao/loja/encostar'
import { pinoComoElaLe, type LeitorDoPreludio } from '../../regras/reveladoNoPino'
import { vagaComoElaLe } from '../../regras/vagaComoElaLe'
import type { MapData, Pin, Token } from '../../types/map'
import type { HostMapSource, HostScene, HostWorld } from './mundoDaSessao'
import { toWorld } from './mundoDaSessao'
import type { HostMessage } from '../protocol'
import type { AcaoDaLoja, LojaPlayerMessage, MotivoDeSair } from '../protocoloDaLoja'
import type { PinoAoAlcance } from './balcaoNaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound } from './tiposDosPedidos'

/**
 * A LOJA NA SESSÃO (30/12/2026): o mestre conta, ela pede. As mercadorias, o estoque, a mochila e a bolsa são lidos do mapa a CADA gesto; aqui
 * só mora o que não vai para o arquivo: a bandeja, a conversa, o combinado, o humor de hoje, a fila e as últimas vendas. A venda é uma
 * gravação só (`applyItems`), e a memória só anda depois de ela valer: recusada, tudo está como estava.
 *
 * Caiu a conexão: a bandeja a espera por `ESPERA_QUEM_CAIU_MS`, e o relógio é da ponte (`vencimentoDasLojas`). Voltou antes disso, a página nova
 * recebe a loja como estava (`entrou`). O que sai para ela é só `regras/loja/vista.ts`.
 */

/** Quanto a bandeja de quem caiu fica reservada. */
export const ESPERA_QUEM_CAIU_MS = 120_000
/** O teto do robô, não o do dedo: gestos por janela. */
const GESTOS_MAX = 12
const GESTOS_JANELA_MS = 3_000
/** Entre uma sineta e outra. */
const SINETA_MS = 8_000
const PEDIDOS_LEMBRADOS = 12
const VENDAS_LEMBRADAS = 12
const TETOS = { estoque: LOJA_ESTOQUE_MAX, itens: LOJA_ITENS_MAX }

export interface ContextoDaLoja {
  now: () => number
  randomId: () => string
  byClient: ReadonlyMap<string, string>
  players: ReadonlyMap<string, { name: string; clientId: string | null }>
  ownership: Record<string, string[]>
  jogando: (playerId: string) => boolean
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
  pinoAoAlcance: (playerId: string, map: MapData, pinId: string, world: HostWorld) => PinoAoAlcance | null
  /** Não é hora, não há quem atenda ou a cidade mandou fechar. */
  fechada: (scene: HostScene, pinId: string) => boolean
  acervo: () => Pick<AcervoDaMochila, 'paraDar'>
  itemParaElas: ItemParaElas
  leitorPara: (playerId: string) => LeitorDoPreludio | undefined
  /** O último recorte que saiu para cada jogadora. */
  telaDoJogador: ReadonlyMap<string, MapData>
  diaDoMapa: () => number | undefined
}

export interface SessaoDaLoja {
  /** As lojas com alguém dentro, como o mestre as acompanha. */
  lojasAoVivo(source: HostMapSource): LojaAoVivo[]
  /** Cresce quando algo muda numa loja: a ponte só refaz a lista quando muda. */
  versaoDasLojas(): number
  mestreNaLoja(playerId: string, gesto: GestoDoMestre, source: HostMapSource): HostResult & { erro?: string }
  bilheteNaLoja(pinId: string, texto: string, source: HostMapSource): HostResult
  desfazerNaLoja(vendaId: string, source: HostMapSource): HostResult & { erro?: string }
  /** Quando a próxima bandeja de quem caiu volta à vitrine; `null` = ninguém caiu. */
  vencimentoDasLojas(): number | null
  /** Solta as bandejas que já esperaram demais, e conta a quem ficou. */
  soltarQuemCaiu(source: HostMapSource): HostResult
}

/** Onde ela está, e o que a tela dela já recebeu. */
interface NaLoja {
  chave: string
  mapId: string
  pinId: string
  tokenId: string
  /** O nome da ficha, para o diário dizer quem saiu mesmo depois de a ficha sumir. */
  nome: string
  caiuEm: number | null
  enviada: { vitrine: string; mesa: string }
  tela: { vitrine: VitrineParaEla; mesa: MesaDela } | null
}
interface LojaAberta {
  mapId: string
  pinId: string
  memoria: MemoriaDaLoja
  vendas: VendaFeita[]
  /** O que cada uma fez, do mais antigo ao mais novo. */
  gestos: LinhaDoDiario[]
}
interface Montada {
  scene: HostScene
  pin: Pin
  loja: LojaAberta
  mundo: MundoDaLoja
}

const vazia = (): NaLoja['enviada'] => ({ vitrine: '', mesa: '' })

export function criarLojaNaSessao(ctx: ContextoDaLoja) {
  const naLoja = new Map<string, NaLoja>()
  const lojas = new Map<string, LojaAberta>()
  const atendidos = new Map<string, { pedido: string; nao: string | null }[]>()
  const gestos = new Map<string, number[]>()
  const sinetas = new Map<string, number>()
  let versao = 0
  let linhas = 0

  const chaveDe = (mapId: string, pinId: string): string => `${mapId}|${pinId}`
  const dia = (): number => ctx.diaDoMapa() ?? PRIMEIRO_DIA
  const cenaDoMapa = (mapId: string, world: HostWorld): HostScene | null => [world.open, ...world.background].find((s) => s.map.id === mapId) ?? null
  const clienteDe = (playerId: string): string | null => ctx.players.get(playerId)?.clientId ?? null
  const como = (): ComoGravar => ({ paraElas: ctx.itemParaElas, acervo: ctx.acervo(), novoId: ctx.randomId })

  function lojaDe(mapId: string, pinId: string): LojaAberta {
    const chave = chaveDe(mapId, pinId)
    const aberta = lojas.get(chave) ?? { mapId, pinId, vendas: [], gestos: [], memoria: memoriaNova(misturar(ctx.randomId(), chave)) }
    lojas.set(chave, aberta)
    return aberta
  }

  /** A loja de agora: o mapa, as fichas e a memória juntos, já sem o que o mestre tirou debaixo delas. */
  function montar(loja: LojaAberta, scene: HostScene): Montada | null {
    const { map } = scene
    const pin = map.pins.find((p) => p.id === loja.pinId)
    if (pin === undefined) return null
    const fichas: Record<string, Pick<PessoaNaLoja, 'nome' | 'bolsa' | 'mochila'>> = {}
    for (const [playerId, la] of naLoja) {
      if (la.chave !== chaveDe(loja.mapId, loja.pinId)) continue
      const token = map.tokens.find((t) => t.id === la.tokenId)
      if (token !== undefined) fichas[playerId] = { nome: token.name, bolsa: moedasDe(token), mochila: carriedItemsOf(token).map(vagaNaLoja) }
    }
    return { scene, pin, loja, mundo: acertar(mundoDoPino(map, pin, dia(), loja.memoria, fichas)) }
  }

  const lembrar = ({ loja }: Pick<Montada, 'loja'>, mundo: MundoDaLoja): void => {
    loja.memoria = memoriaDe(mundo, loja.memoria)
    versao++
  }

  /** Uma linha no diário do mestre, na vez de agora. */
  function anotar(loja: LojaAberta, quem: string, texto: string, venda?: string): void {
    loja.gestos = [...loja.gestos, { id: `gesto-${(linhas += 1)}`, quem, texto, vez: loja.memoria.vez, ...(venda === undefined ? {} : { venda }) }].slice(-LINHAS_DO_DIARIO)
    versao++
  }

  /** O que ESTA jogadora pode ler da loja. O nome dela sai do recorte (é o do ponto, e só vai com o texto dele). */
  function comoElaLe(playerId: string, { pin, scene }: Pick<Montada, 'pin' | 'scene'>): ComoElaLe {
    const leitor = ctx.leitorPara(playerId)
    const tela = ctx.telaDoJogador.get(playerId)
    const dela = tela?.id === scene.map.id ? tela : undefined
    const la = naLoja.get(playerId)
    const token = scene.map.tokens.find((t) => t.id === la?.tokenId)
    const mercadorias = new Map((pinoComoElaLe(pin, leitor).loja ?? []).map((item) => [item.id, { nome: item.nome, ...item.acervo }]))
    const vagas = new Map((token === undefined ? [] : carriedItemsOf(token)).map((vaga) => [vaga.id, vagaComoElaLe(vaga, leitor)]))
    const lida = ({ nome, imagem, descricao, efeitoResumo, categoria }: LidaPorEla): LidaPorEla => ({ nome, ...(imagem === undefined ? {} : { imagem }), ...(descricao === undefined ? {} : { descricao }), ...(efeitoResumo === undefined ? {} : { efeitoResumo }), ...(categoria === undefined ? {} : { categoria }) })
    const emUso = [...vagas.values()].filter((vaga) => vaga.equipado === true).map(({ nome, regra }) => ({ nome, ...(regra === undefined ? {} : { regra }) }))
    return {
      nomeDaLoja: dela?.pins.find((p) => p.id === pin.id)?.nome ?? '',
      mercadorias: new Map([...mercadorias].map(([id, item]) => [id, lida(item)])),
      vagas: new Map([...vagas].map(([id, item]) => [id, lida(item)])),
      nomeDe: (outra) => dela?.tokens.find((t) => t.id === naLoja.get(outra)?.tokenId)?.name.trim() || null,
      compara: (id, daMochila) => compararCom((daMochila ? vagas.get(id) : mercadorias.get(id))?.regra, daMochila ? emUso.filter(({ nome }) => nome !== vagas.get(id)?.nome) : emUso),
    }
  }

  /** O que mudou em cada tela desde a última vez. `pedido`: a mesa que responde a um gesto vai mesmo igual à de antes. */
  function mudancas(world: HostWorld, resposta?: { playerId: string; pedido: string }): Outbound[] {
    const montadas = new Map<string, Montada | null>()
    return [...naLoja].flatMap(([playerId, la]): Outbound[] => {
      const clientId = clienteDe(playerId)
      const scene = cenaDoMapa(la.mapId, world)
      const loja = lojas.get(la.chave)
      if (clientId === null || la.caiuEm !== null || scene === null || loja === undefined) return []
      const montada = montadas.get(la.chave) ?? montar(loja, scene)
      montadas.set(la.chave, montada)
      if (montada === null || montada.mundo.pessoas[playerId] === undefined) return []
      const le = comoElaLe(playerId, montada)
      const vitrine = vitrineDe(montada.mundo, playerId, le)
      const mesa = mesaDe(montada.mundo, playerId, le)
      const agora = { vitrine: JSON.stringify(vitrine), mesa: JSON.stringify(mesa) }
      const pedido = resposta?.playerId === playerId ? resposta.pedido : undefined
      const saida: Outbound[] = []
      if (agora.vitrine !== la.enviada.vitrine) saida.push({ clientId, msg: { type: 'loja.vitrine', pinId: la.pinId, vitrine } })
      if (agora.mesa !== la.enviada.mesa || pedido !== undefined) saida.push({ clientId, msg: { type: 'loja.mesa', pinId: la.pinId, mesa, ...(pedido === undefined ? {} : { pedido }) } })
      if (saida.length > 0) versao++
      la.enviada = agora
      la.tela = { vitrine, mesa }
      return saida
    })
  }

  /** Sai da loja sem cobrar nada: a bandeja volta à vitrine. */
  function tirar(playerId: string, motivo: MotivoDeSair): Outbound[] {
    const la = naLoja.get(playerId)
    if (la === undefined) return []
    naLoja.delete(playerId)
    const loja = lojas.get(la.chave)
    if (loja !== undefined) {
      const { viu, sabeSenha, barrado, conversado } = loja.memoria.maos[playerId] ?? maosVazias()
      loja.memoria = { ...loja.memoria, vez: loja.memoria.vez + 1, fila: loja.memoria.fila.filter((k) => k !== playerId), maos: { ...loja.memoria.maos, [playerId]: { ...maosVazias(), viu, sabeSenha, barrado, conversado } } }
      anotar(loja, playerId, `${la.nome} saiu da loja.`)
    }
    versao++
    const clientId = clienteDe(playerId)
    return clientId === null ? [] : [{ clientId, msg: { type: 'loja.fechou', pinId: la.pinId, motivo } }]
  }

  /** Por que ela já não pode estar ali; `null` = pode. Pela última tela dela: refazer o recorte a cada difusão pesaria. */
  function porQueSair(playerId: string, la: NaLoja, world: HostWorld): Exclude<MotivoDeSair, 'saiu'> | null {
    const scene = cenaDoMapa(la.mapId, world)
    const pin = scene?.map.pins.find((p) => p.id === la.pinId)
    if (scene === null || pin === undefined || !temVitrine(pin)) return 'indisponivel'
    if (la.caiuEm !== null) return ctx.now() - la.caiuEm >= ESPERA_QUEM_CAIU_MS || ctx.fechada(scene, la.pinId) ? 'fechada' : null
    if (!ctx.jogando(playerId)) return 'indisponivel'
    if (ctx.sceneFor(playerId, world)?.map.id !== la.mapId || ctx.ownership[playerId]?.includes(la.tokenId) !== true) return 'longe'
    if (ctx.inPausedScene(scene)) return 'pausa'
    const tela = ctx.telaDoJogador.get(playerId)
    if (tela?.id !== la.mapId) return null
    const pinDela = tela.pins.find((p) => p.id === la.pinId)
    if (pinDela === undefined) return 'indisponivel'
    if (ctx.fechada(scene, la.pinId)) return 'fechada'
    return encosta(playerId, la.tokenId, pinDela, tela, scene.map) ? null : 'longe'
  }

  function encosta(playerId: string, tokenId: string, pinDela: Pin, tela: MapData, map: MapData): boolean {
    const token = tela.tokens.find((t) => t.id === tokenId)
    return token !== undefined && quemPisaNoChao(map, ctx.ownership[playerId]).has(tokenId) && alcancaOBalcao(token, pinDela, tela, alcancePeloObjeto(tela))
  }

  const conferir = (world: HostWorld): Outbound[] =>
    [...naLoja].flatMap(([playerId, la]) => {
      // Voltou (ou a página recarregou): segue de onde estava, e a tela nova recebe tudo.
      if (la.caiuEm !== null && clienteDe(playerId) !== null) la.caiuEm = null
      const motivo = porQueSair(playerId, la, world)
      return motivo === null ? [] : tirar(playerId, motivo)
    })

  /** Quem caiu e já esperou demais larga a bandeja. Antes de cada gesto, e não só na difusão: a mesa parada também tem de ver a coisa de volta. */
  function soltarVencidas(world: HostWorld): void {
    for (const [playerId, la] of [...naLoja]) if (la.caiuEm !== null && porQueSair(playerId, la, world) !== null) tirar(playerId, 'saiu')
  }

  /** A conexão nova de quem estava na loja (a página recarregou, trocou de aba): a tela dela recebe tudo de novo. */
  function entrou(playerId: string, world: HostWorld): Outbound[] {
    const la = naLoja.get(playerId)
    if (la === undefined) return []
    if (la.caiuEm !== null && ctx.now() - la.caiuEm >= ESPERA_QUEM_CAIU_MS) {
      // Voltou tarde: a página nova nem abriu a loja, então não há o que fechar nela.
      tirar(playerId, 'saiu')
      return mudancas(world)
    }
    la.caiuEm = null
    la.enviada = vazia()
    versao++
    const motivo = porQueSair(playerId, la, world)
    return motivo === null ? mudancas(world) : [...tirar(playerId, motivo), ...mudancas(world)]
  }

  /** A cada difusão: quem já não pode estar ali sai, e cada tela que mudou recebe só o que mudou. */
  function syncLojas(world: HostWorld): Outbound[] {
    return naLoja.size === 0 ? [] : [...conferir(world), ...mudancas(world)]
  }

  function entrar(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const nao = (motivo: MotivoDeSair): HostResult => ctx.reply(clientId, { type: 'loja.fechou', pinId, motivo })
    const scene = ctx.sceneFor(playerId, world)
    if (scene === null) return nao('indisponivel')
    if (ctx.inPausedScene(scene)) return nao('pausa')
    const achado = ctx.pinoAoAlcance(playerId, scene.map, pinId, world)
    if (achado === null || !temVitrine(achado.pin)) return nao('indisponivel')
    if (achado.token === null) return nao('longe')
    if (ctx.fechada(scene, pinId)) return nao('fechada')
    const chave = chaveDe(scene.map.id, pinId)
    const antes = naLoja.get(playerId)
    if (antes !== undefined && antes.chave !== chave) tirar(playerId, 'saiu')
    naLoja.set(playerId, { chave, mapId: scene.map.id, pinId, tokenId: achado.token.id, nome: achado.token.name, caiuEm: null, enviada: vazia(), tela: null })
    const loja = lojaDe(scene.map.id, pinId)
    const mexida = mexidaDaRenovacao(achado.pin, regrasDaLoja(scene.map, achado.pin), dia())
    const comEstoque = mexida === null ? world : comOMapa(world, scene, mapaComMexida(scene.map, mexida, TETOS))
    const montada = montar(loja, cenaDoMapa(scene.map.id, comEstoque) ?? scene)
    if (montada === null) return nao('indisponivel')
    const relato = relatoDe(montada.mundo, playerId, { t: 'entrar' })
    lembrar(montada, agir(montada.mundo, playerId, { t: 'entrar' }).mundo)
    if (relato !== null) anotar(loja, playerId, `${achado.token.name} ${relato}.`)
    if (mexida === null) return { outbound: mudancas(world) }
    // O estoque renovado vale para todos: grava, e a tela dela já sai com ele. Recusada a gravação, ela entra com o de antes.
    return {
      outbound: mudancas(comEstoque),
      applyItems: { ...ctx.backgroundSceneId(scene, world), mochilas: [], loja: mexida },
      seNaoGravar: () => {
        const la = naLoja.get(playerId)
        if (la !== undefined) la.enviada = vazia()
        return mudancas(world)
      },
    }
  }

  const comOMapa = (world: HostWorld, scene: HostScene, map: MapData): HostWorld => {
    const troca = (s: HostScene): HostScene => (s === scene || s.map.id === scene.map.id ? { ...s, map } : s)
    return { ...world, open: troca(world.open), background: world.background.map(troca) }
  }

  /** A conta fechou: a mudança que grava tudo junto. A memória só anda depois de valer. */
  function gravar(montada: Montada, passo: Passo, negocio: NegocioFechado, world: HostWorld, pedido?: string): HostResult & { erro?: string } {
    const { quem } = negocio
    const la = naLoja.get(quem)
    const clientId = clienteDe(quem)
    const token = montada.scene.map.tokens.find((t) => t.id === la?.tokenId)
    const eco = pedido === undefined ? {} : { pedido }
    const { pinId } = montada.loja
    const recusar = (texto: string, fichaRecusada?: true): Outbound[] => {
      if (pedido !== undefined) guardarPedido(quem, pedido, texto)
      return clientId === null ? [] : [{ clientId, msg: { type: 'loja.nao', pinId, texto, ...eco, ...(fichaRecusada === undefined ? {} : { fichaRecusada }) } }, ...mudancas(world)]
    }
    const feita = token === undefined ? 'A ficha já não está nesta cena.' : negocioNaFicha(token, montada.pin, negocio, ctx.randomId(), como())
    if (typeof feita === 'string') return { outbound: recusar(feita), erro: feita }
    return {
      outbound: [],
      applyItems: { ...ctx.backgroundSceneId(montada.scene, world), ...feita.change },
      depoisDeGravar: () => {
        lembrar(montada, passo.mundo)
        montada.loja.vendas = [...montada.loja.vendas, feita.venda].slice(-VENDAS_LEMBRADAS)
        anotar(montada.loja, quem, textoDaVenda(feita.venda), feita.venda.id)
        if (pedido !== undefined) guardarPedido(quem, pedido, null)
        const quantas = (lista: readonly { n: number }[]): number => lista.reduce((s, x) => s + x.n, 0)
        return clientId === null ? [] : [{ clientId, msg: { type: 'loja.selo', pinId, saldo: negocio.saldo, poupou: negocio.poupou, levou: quantas(negocio.levou), vendeu: quantas(negocio.vendeu), ...eco } }]
      },
      seNaoGravar: () => recusar('Não deu para gravar. Nada mudou.', true),
      avisoDaLoja: `${textoDaVenda(feita.venda)}. Loja: ${pinMasterLabel(montada.pin)}`,
    }
  }

  const guardarPedido = (playerId: string, pedido: string, nao: string | null): void => void atendidos.set(playerId, [...(atendidos.get(playerId) ?? []), { pedido, nao }].slice(-PEDIDOS_LEMBRADOS))

  function demais(playerId: string): boolean {
    const agora = ctx.now()
    const recentes = (gestos.get(playerId) ?? []).filter((t) => agora - t < GESTOS_JANELA_MS)
    if (recentes.length >= GESTOS_MAX) return true
    gestos.set(playerId, [...recentes, agora])
    return false
  }

  const fechouEm = (eventos: readonly AcontecimentoDaLoja[]): NegocioFechado | undefined => eventos.find((e): e is NegocioFechado => e.t === 'fechou')

  function fazer(clientId: string, playerId: string, msg: Extract<LojaPlayerMessage, { type: 'loja.fazer' }>, world: HostWorld): HostResult {
    const { pinId, pedido, acao } = msg
    const nao = (texto: string): Outbound => ({ clientId, msg: { type: 'loja.nao', pinId, texto, pedido } })
    const la = naLoja.get(playerId)
    if (la === undefined || la.pinId !== pinId) return ctx.reply(clientId, { type: 'loja.fechou', pinId, motivo: 'indisponivel' })
    const repetido = atendidos.get(playerId)?.find((a) => a.pedido === pedido)
    if (repetido !== undefined) return { outbound: [...(repetido.nao === null ? [] : [nao(repetido.nao)]), ...mudancas(world, { playerId, pedido })] }
    if (demais(playerId)) return { outbound: [nao('Devagar. Um gesto de cada vez.')] }
    const motivo = porQueSair(playerId, la, world)
    if (motivo !== null) return { outbound: [...tirar(playerId, motivo), ...mudancas(world)] }
    const scene = cenaDoMapa(la.mapId, world)
    const loja = lojas.get(la.chave)
    const montada = scene === null || loja === undefined ? null : montar(loja, scene)
    if (montada === null || montada.mundo.pessoas[playerId] === undefined) return { outbound: tirar(playerId, 'indisponivel') }
    if (acao.t === 'sineta') return tocar(playerId, montada, pedido, world)
    // Antes de mexer em dinheiro, o alcance se confere no mapa de agora, e não na última tela.
    if (mexeEmDinheiro(acao) && !aoAlcance(playerId, montada.scene.map, pinId, world)) return { outbound: [...tirar(playerId, 'longe'), ...mudancas(world)] }
    const passo = agir(montada.mundo, playerId, acao)
    const negocio = fechouEm(passo.eventos)
    if (negocio !== undefined) return gravar(montada, passo, negocio, world, pedido)
    guardarPedido(playerId, pedido, passo.erro)
    lembrar(montada, passo.mundo)
    const relato = passo.erro === null ? relatoDe(montada.mundo, playerId, acao) : null
    if (relato !== null) anotar(montada.loja, playerId, `${montada.mundo.pessoas[playerId].nome} ${relato}.`)
    return { outbound: [...(passo.erro === null ? [] : [nao(passo.erro)]), ...mudancas(world, { playerId, pedido })] }
  }

  const aoAlcance = (playerId: string, map: MapData, pinId: string, world: HostWorld): boolean => (ctx.pinoAoAlcance(playerId, map, pinId, world)?.token ?? null) !== null

  const mexeEmDinheiro = ({ t }: AcaoDaLoja): boolean => t === 'pagar' || t === 'pegarDeVolta'

  /** A sineta chama o mestre; na loja com lojista, é o falar com ele, e o boato chega como bilhete. */
  function tocar(playerId: string, montada: Montada, pedido: string, world: HostWorld): HostResult {
    const { scene, pin, mundo } = montada
    guardarPedido(playerId, pedido, null)
    const { nome } = mundo.pessoas[playerId]
    const daCidade = lojaDoPino(scene.map, pin.id)
    const boato = daCidade?.loja.boato?.texto.trim() ?? ''
    const vez = mundo.vez + 1
    const agora = ctx.now()
    const chamou = agora - (sinetas.get(playerId) ?? Number.NEGATIVE_INFINITY) >= SINETA_MS
    lembrar(montada, boato === '' ? { ...mundo, vez } : { ...mundo, vez, bilhetes: [...mundo.bilhetes, { texto: boato, para: playerId, vez }] })
    if (chamou) anotar(montada.loja, playerId, `${nome} tocou a sineta.`)
    const outbound = mudancas(world, { playerId, pedido })
    if (daCidade !== null && boato !== '' && comQuemOuviu(daCidade.loja, nome) !== daCidade.loja) {
      return { outbound, applyItems: { ...ctx.backgroundSceneId(scene, world), mochilas: [], boatoOuvido: { lojaId: daCidade.loja.id, quem: nome } }, seNaoGravar: () => outbound, avisoDaLoja: `${nome} ouviu o boato em ${pinMasterLabel(pin)}` }
    }
    if (!chamou) return { outbound }
    sinetas.set(playerId, agora)
    return { outbound, avisoDaLoja: `${nome} tocou a sineta em ${pinMasterLabel(pin)}` }
  }

  function handleLoja(clientId: string, msg: LojaPlayerMessage, world: HostWorld): HostResult {
    const playerId = ctx.byClient.get(clientId)
    if (playerId === undefined) return ctx.reply(clientId, { type: 'error', reason: 'not_joined' })
    soltarVencidas(world)
    if (msg.type === 'loja.sair') return naLoja.get(playerId)?.pinId === msg.pinId ? { outbound: [...tirar(playerId, 'saiu'), ...mudancas(world)] } : { outbound: [] }
    if (!ctx.jogando(playerId)) return ctx.reply(clientId, { type: 'loja.fechou', pinId: msg.pinId, motivo: 'indisponivel' })
    if (msg.type === 'loja.fazer') return fazer(clientId, playerId, msg, world)
    return demais(playerId) ? { outbound: [] } : entrar(clientId, playerId, msg.pinId, world)
  }

  /** O cartão antigo não leva o que já está na bandeja de alguém. `quem` = a própria: a bandeja dela não a impede. */
  function sobraNaVitrine(map: MapData, pin: Pin, itemId: string): boolean {
    const item = pin.loja?.find((i) => i.id === itemId)
    const loja = lojas.get(chaveDe(map.id, pin.id))
    if (item?.estoque === undefined || loja === undefined) return true
    const emBandejas = [...naLoja].reduce((soma, [playerId, la]) => {
      const maos = la.chave === chaveDe(map.id, pin.id) ? loja.memoria.maos[playerId] : undefined
      return soma + (maos === undefined ? 0 : naBandeja(maos, itemId))
    }, 0)
    return item.estoque - emBandejas >= 1
  }

  const metodosDaLoja: SessaoDaLoja = {
    versaoDasLojas: () => versao,
    lojasAoVivo(source) {
      const world = toWorld(source)
      return [...lojas.values()].flatMap((loja): LojaAoVivo[] => {
        const scene = cenaDoMapa(loja.mapId, world)
        const montada = scene === null ? null : montar(loja, scene)
        const quem = montada === null ? [] : Object.keys(montada.mundo.pessoas)
        if (montada === null || (quem.length === 0 && loja.gestos.length === 0)) return []
        const { mundo, pin } = montada
        return [{
          mapId: loja.mapId, pinId: loja.pinId, nome: pinMasterLabel(pin), jeito: mundo.loja.jeito, humor: mundo.loja.humor,
          fila: mundo.regras.fila.liga ? mundo.fila : null,
          pessoas: quem.map((k) => pessoaAoVivo(mundo, k, { caiu: naLoja.get(k)?.caiuEm !== null, tela: naLoja.get(k)?.tela ?? null })),
          diario: diarioDe(mundo, loja.gestos),
        }]
      })
    },
    mestreNaLoja(playerId, gesto, source) {
      const world = toWorld(source)
      const la = naLoja.get(playerId)
      const loja = la === undefined ? undefined : lojas.get(la.chave)
      const scene = la === undefined ? null : cenaDoMapa(la.mapId, world)
      const montada = loja === undefined || scene === null ? null : montar(loja, scene)
      if (montada === null || montada.mundo.pessoas[playerId] === undefined) return { outbound: [], erro: 'Ela já saiu da loja.' }
      const passo = agirDoMestre(montada.mundo, playerId, gesto)
      const negocio = fechouEm(passo.eventos)
      if (negocio !== undefined) return gravar(montada, passo, negocio, world)
      lembrar(montada, passo.mundo)
      return { outbound: mudancas(world), ...(passo.erro === null ? {} : { erro: passo.erro }) }
    },
    bilheteNaLoja(pinId, texto, source) {
      const loja = [...lojas.values()].find((l) => l.pinId === pinId)
      const limpo = texto.trim().slice(0, 90)
      if (loja === undefined || limpo === '') return { outbound: [] }
      const vez = loja.memoria.vez + 1
      loja.memoria = { ...loja.memoria, vez, bilhetes: [...loja.memoria.bilhetes, { texto: limpo, vez }] }
      versao++
      return { outbound: mudancas(toWorld(source)) }
    },
    desfazerNaLoja(vendaId, source) {
      const world = toWorld(source)
      const loja = [...lojas.values()].find((l) => l.vendas.some((v) => v.id === vendaId))
      const venda = loja?.vendas.find((v) => v.id === vendaId)
      const scene = loja === undefined ? null : cenaDoMapa(loja.mapId, world)
      if (loja === undefined || venda === undefined || scene === null) return { outbound: [], erro: 'Essa venda já não dá para desfazer.' }
      const token: Token | undefined = scene.map.tokens.find((t) => t.id === venda.tokenId)
      const change = desfazerNaFicha(token, scene.map.pins.find((p) => p.id === loja.pinId), venda, como())
      if (typeof change === 'string') return { outbound: [], erro: change }
      return {
        outbound: [],
        applyItems: { ...ctx.backgroundSceneId(scene, world), ...change },
        depoisDeGravar: () => {
          loja.vendas = loja.vendas.filter((v) => v !== venda)
          loja.gestos = loja.gestos.map(({ venda: qual, ...linha }) => (qual === venda.id ? { ...linha, texto: `${linha.texto} (desfeita)` } : { ...linha, ...(qual === undefined ? {} : { venda: qual }) }))
          // O que ela vendeu voltou para ela: pegar de volta outra vez duplicaria.
          loja.memoria = { ...loja.memoria, recompra: loja.memoria.recompra.filter((r) => r.quem !== venda.quem || !venda.vendeu.some((x) => x.m === r.m)) }
          versao++
          return []
        },
        seNaoGravar: () => [],
      }
    },
    vencimentoDasLojas() {
      const quedas = [...naLoja.values()].flatMap(({ caiuEm }) => (caiuEm === null ? [] : [caiuEm]))
      return quedas.length === 0 ? null : Math.min(...quedas) + ESPERA_QUEM_CAIU_MS
    },
    soltarQuemCaiu(source) {
      const world = toWorld(source)
      soltarVencidas(world)
      return { outbound: mudancas(world) }
    },
  }

  return {
    handleLoja, syncLojas, entrou, sobraNaVitrine, metodosDaLoja,
    /** Caiu: a bandeja a espera, e a tela que voltar recebe tudo de novo. */
    lojaPorConexao: {
      delete(playerId: string): boolean {
        const la = naLoja.get(playerId)
        if (la === undefined) return false
        la.caiuEm = ctx.now()
        la.enviada = vazia()
        const loja = lojas.get(la.chave)
        if (loja !== undefined) anotar(loja, playerId, `${la.nome} caiu da mesa.`)
        versao++
        return true
      },
    },
    lojaPorJogador: {
      delete(playerId: string): boolean {
        for (const mapa of [atendidos, gestos, sinetas]) mapa.delete(playerId)
        const estava = naLoja.has(playerId)
        tirar(playerId, 'saiu')
        for (const loja of lojas.values()) {
          const { [playerId]: _dela, ...maos } = loja.memoria.maos
          loja.memoria = { ...loja.memoria, maos }
        }
        return estava
      },
    },
    esvaziarLojas(): void {
      for (const mapa of [naLoja, lojas, atendidos, gestos, sinetas]) mapa.clear()
      versao++
    },
  }
}
