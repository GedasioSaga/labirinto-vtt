/** Os pedidos dos minigames (dança, fogo, bolha, alavanca, pesca, tiro), do jogo de mesa, do objeto, do puzzle e do documento. Saiu do objeto que `createPlayerConnection` devolve. */
import type { PlayerMessage, SomFalhouMessage, CutsceneCarregandoMessage, CutsceneProntaMessage, CutsceneVideoDoJogador } from '../../net/protocol'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { DancaPlayerMessage } from '../../net/protocoloDaDanca'
import { dancaAceitaDesistir, dancaAceitaPronto, dancaEsperaPremio, dancaNaPista } from '../estadoDaDanca'
import type { FogoPlayerMessage } from '../../net/protocoloDoFogo'
import { fogoAceitaDesistir, fogoAceitaPronto, fogoEmJogo, type FogoParaOJogo } from '../estadoDoFogo'
import type { BolhaPlayerMessage } from '../../net/protocoloDaBolha'
import type { AlavancaPlayerMessage, AlavancaVivoMessage } from '../../net/protocoloDaAlavanca'
import { alavancaAceitaDesistir, alavancaAceitaPronto, alavancaEmRodada } from '../estadoDaAlavanca'
import { bolhaAceitaDesistir, bolhaAceitaPronto, bolhaEmJogo } from '../estadoDaBolha'
import type { ObjetoPlayerMessage } from '../../net/protocoloDoObjeto'
import { SENHA_NAO_CHEGOU, TIQUES_ATE_O_MOTOR_SOSSEGAR } from './prazos'
import type { PuzzlePlayerMessage } from '../../net/protocoloDoPuzzle'
import type { DocumentoPlayerMessage } from '../../net/protocoloDoDocumento'
import type { AlquimiaPlayerMessage } from '../../net/protocoloDaAlquimia'
import type { CassinoGestoMessage, CassinoPlayerMessage } from '../../net/protocoloDoCassino'
import { PESCA_VIVO_INTERVALO_MS, type PescaPlayerMessage } from '../../net/protocoloDaPesca'
import { ehMesaDeJogo } from '../../lib/mesasDeJogo'
import type { JogoDeMesaPlayerMessage } from '../../net/protocoloDoJogoDeMesa'
import { esquecerDeixadas, fecharPartidaDeMesa, voltarAPropriaPartida } from '../estadoDoJogoDeMesa'
import { pescaAceitaPronto, pescaNaAgua, registrarLance } from '../estadoDaPesca'
import { TIRO_VIVO_INTERVALO_MS, type TiroPlayerMessage } from '../../net/protocoloDoTiro'
import { tiroAceitaPronto, tiroAtirando } from '../estadoDoTiro'
import type { BingoPlayerMessage } from '../../net/protocoloDoBingo'
import type { KenoPlayerMessage } from '../../net/protocoloDoKeno'
import type { PedidoDoKeno } from '../estadoDoKeno'
import { CASSINO_BATALHA_AVISO_MS, CASSINO_DESISTE_MS, CASSINO_REPETE_MS, desistirDaCartela, estouNaPeca, pararDeEsperar, type CassinoDoJogador } from '../estadoDoCassino'
import { avisarNoMapaDoCassino } from './avisoDoCassino'
import type { PlayerState } from './estado'
import type { PlayerConnection } from './contrato'
import { chaveDaChamada, type ChamadaNaTela, type ProntosDados } from './conviteNaTela'
import type { NomeDoJogoDeConvite } from '../../regras/convite/vidaDoConvite'
import { objetoMudaOMundo } from '../../regras/mundoQueMuda'

/** O que criarPedidosDosMinigames usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosMinigames {
  readonly state: PlayerState
  motorLigando: boolean
  tiquesAteSossegar: number
  nextNoticeId: number
  puzzleQueSaiu: string | null
  readonly telasQueFechou: Map<string, string>
  readonly prontosDados: ProntosDados
  ultimoVivoDaPesca: number
  ultimoVivoDoTiro: number
  readonly ouvintesDoFogo: Set<(msg: FogoParaOJogo) => void>
  readonly ouvintesDaAlavanca: Set<(msg: AlavancaVivoMessage) => void>
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly enviarDanca: (message: DancaPlayerMessage) => boolean
  readonly enviarObjeto: (message: ObjetoPlayerMessage) => boolean
  readonly enviarDocumento: (message: DocumentoPlayerMessage) => boolean
  readonly enviarPuzzle: (message: PuzzlePlayerMessage) => boolean
  readonly enviarJogoDeMesa: (message: JogoDeMesaPlayerMessage) => boolean
  readonly enviarAlquimia: (message: AlquimiaPlayerMessage) => boolean
  readonly enviarCassino: (message: CassinoPlayerMessage) => boolean
  readonly enviarPesca: (message: PescaPlayerMessage) => boolean
  readonly enviarFogo: (message: FogoPlayerMessage) => boolean
  readonly enviarBolha: (message: BolhaPlayerMessage) => boolean
  readonly enviarAlavanca: (message: AlavancaPlayerMessage) => boolean
  readonly enviarTiro: (message: TiroPlayerMessage) => boolean
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
  readonly sendPing: () => void
}

/** Os métodos de `PlayerConnection` que criarPedidosDosMinigames monta. */
export type PedidosDosMinigames = Pick<
  PlayerConnection,
  | 'dancaPronto'
  | 'dancaToques'
  | 'dancaFim'
  | 'fecharDanca'
  | 'prontoFogo'
  | 'pedirFogo'
  | 'entradasFogo'
  | 'hashFogo'
  | 'fimFogo'
  | 'fecharFogo'
  | 'falhouFogo'
  | 'ouvirFogo'
  | 'prontoBolha'
  | 'pedirBolha'
  | 'fimBolha'
  | 'fecharBolha'
  | 'prontoAlavanca'
  | 'pedirAlavanca'
  | 'giroAlavanca'
  | 'pausarAlavanca'
  | 'continuarAlavanca'
  | 'fecharAlavanca'
  | 'ouvirAlavanca'
  | 'motorCarregando'
  | 'falhouBolha'
  | 'pedirAlquimia'
  | 'prepararAlquimia'
  | 'fimAlquimia'
  | 'fecharAlquimia'
  | 'pedirCassino'
  | 'entrarNoCassino'
  | 'girarNoCassino'
  | 'trocarNoCassino'
  | 'pilhaDoCassino'
  | 'apostarNoKeno'
  | 'tirarDoKeno'
  | 'viOKeno'
  | 'cartelasDoBingo'
  | 'gritarNoBingo'
  | 'andarNoPachinko'
  | 'verOPachinko'
  | 'fecharCassino'
  | 'pedirPesca'
  | 'prontoPesca'
  | 'vivoPesca'
  | 'lancePesca'
  | 'fimPesca'
  | 'abrirMesaDeJogo'
  | 'assistirMesaDeJogo'
  | 'desafiarNaMesa'
  | 'cancelarConviteDeMesa'
  | 'responderConviteDeMesa'
  | 'chamarParaConviteDeMesa'
  | 'jogarNaMesa'
  | 'desistirNaMesa'
  | 'fecharPartidaDeMesa'
  | 'fecharEscolhaDeMesa'
  | 'abrirObjeto'
  | 'acionarObjeto'
  | 'venceuObjeto'
  | 'fecharObjeto'
  | 'entrarNoPuzzle'
  | 'acaoNoPuzzle'
  | 'sairDoPuzzle'
  | 'lerDocumentoNoMapa'
  | 'lerDocumentoDaLista'
  | 'documentoLido'
  | 'fecharDocumento'
  | 'fecharPesca'
  | 'pedirTiro'
  | 'prontoTiro'
  | 'vivoTiro'
  | 'fimTiro'
  | 'fecharTiro'
>

export function criarPedidosDosMinigames(ctx: ContextoDosMinigames): PedidosDosMinigames {
  /** O pedido que o mestre pode ouvir duas vezes sem mal sai de novo até a resposta; depois de `CASSINO_DESISTE_MS` a espera acaba, com rede ou sem ela. */
  function repetirAteAResposta(enviar: () => void, noAr: () => CassinoDoJogador | null, desistir: (agora: CassinoDoJogador) => CassinoDoJogador): void {
    const repetir = setInterval(() => (noAr() === null ? clearInterval(repetir) : enviar()), CASSINO_REPETE_MS)
    setTimeout(() => {
      clearInterval(repetir)
      const agora = noAr()
      if (agora !== null) ctx.setState({ cassino: desistir(agora) })
    }, CASSINO_DESISTE_MS)
  }

  /**
   * O gesto sai com o próximo número, e um por vez: enquanto o mestre não responde ao de antes, o segundo clique não sai. Sem
   * resposta, repete; e depois de `CASSINO_DESISTE_MS` a espera acaba, com rede ou sem ela.
   */
  function gestoNoCassino(montar: (comum: Pick<CassinoGestoMessage, 'sessao' | 'vez' | 'pinId' | 'tokenId'>) => CassinoGestoMessage): boolean {
    const cassino = ctx.state.cassino
    if (cassino === undefined || cassino.esperando) return false
    const { sessao, convite: { pinId, tokenId } } = cassino
    const vez = cassino.vez + 1
    const gesto = montar({ sessao, vez, pinId, tokenId })
    if (!ctx.enviarCassino(gesto)) return false
    ctx.setState({ cassino: { ...cassino, vez, esperando: true, pedido: gesto.type === 'cassino.girar' ? 'giro' : 'fichas' } })
    const noAr = (): CassinoDoJogador | null => {
      const agora = ctx.state.cassino
      return agora?.sessao === sessao && agora.vez === vez && agora.esperando ? agora : null
    }
    repetirAteAResposta(() => ctx.enviarCassino(gesto), noAr, pararDeEsperar)
    return true
  }

  /** A cartela sai para a rodada que está na tela, um pedido por vez. Repetir é seguro: a mesma cartela só troca a de antes. */
  function pedirNoKeno(pedido: PedidoDoKeno): boolean {
    const cassino = ctx.state.cassino
    const mesa = cassino?.keno?.mesa
    if (cassino?.keno === undefined || mesa === undefined || cassino.keno.pedido !== undefined) return false
    const { sessao, convite: { pinId, tokenId }, recusa: _recusa, ...resto } = cassino
    const { rodada } = mesa
    const msg: KenoPlayerMessage = pedido.tipo === 'tirar' ? { type: 'keno.tirar', sessao, rodada } : { type: 'keno.apostar', sessao, rodada, pinId, tokenId, numeros: [...pedido.numeros], valor: pedido.valor }
    if (!ctx.send(msg)) return false
    const saiu = { ...pedido, rodada }
    const { tarde: _tarde, ...keno } = cassino.keno
    ctx.setState({ cassino: { ...resto, sessao, convite: cassino.convite, keno: { ...keno, pedido: saiu } } })
    const noAr = (): CassinoDoJogador | null => {
      const agora = ctx.state.cassino
      return agora?.keno?.pedido === saiu ? agora : null
    }
    repetirAteAResposta(() => ctx.send(msg), noAr, desistirDaCartela)
    return true
  }

  /** As cartelas saem para a venda que está na tela, um pedido por vez. O mesmo número de compra não troca as que ela já tem. */
  function pedirCartelas(quantas: number, trocar: boolean): boolean {
    const cassino = ctx.state.cassino
    const mesa = cassino?.bingo?.mesa
    if (cassino?.bingo === undefined || mesa?.fase !== 'aberta' || cassino.bingo.pedido !== undefined) return false
    const { sessao, convite: { pinId, tokenId }, recusa: _recusa, ...resto } = cassino
    const sorte = mesa.sorte === undefined || trocar ? (mesa.sorte ?? 0) + 1 : mesa.sorte
    const msg: BingoPlayerMessage = { type: 'bingo.cartelas', sessao, rodada: mesa.rodada, pinId, tokenId, quantas, sorte, preco: mesa.preco }
    if (!ctx.send(msg)) return false
    const saiu = { rodada: mesa.rodada, quantas, sorte }
    ctx.setState({ cassino: { ...resto, sessao, convite: cassino.convite, bingo: { ...cassino.bingo, pedido: saiu } } })
    const noAr = (): CassinoDoJogador | null => {
      const agora = ctx.state.cassino
      return agora?.bingo?.pedido === saiu ? agora : null
    }
    repetirAteAResposta(() => ctx.send(msg), noAr, desistirDaCartela)
    return true
  }

  /** O convite que o mestre repete na volta de uma queda não reabre esta tela (`despachoDosMinigames.ts`). */
  function lembrarQueFechou(tela: ChamadaNaTela): void {
    ctx.telasQueFechou.set(tela.convite.pinId, chaveDaChamada(tela))
  }

  /** Diz ao mestre que ela está pronta (ou que o jogo não abriu) e guarda como dizer de novo: se a queda o comer, vai outra vez na volta (`conviteNaTela.ts`). */
  function dizerSePronta(jogo: NomeDoJogoDeConvite, tela: ChamadaNaTela, pronto: boolean, mandar: () => boolean): boolean {
    if (!mandar()) return false
    ctx.prontosDados.set(jogo, { chamada: chaveDaChamada(tela), pronto, repetir: mandar })
    return true
  }

  return {
    dancaPronto(dificuldade) {
      const danca = ctx.state.danca
      if (!dancaAceitaPronto(danca)) return false
      // "Só Expert" do mestre: o host recusaria calado, e a tela ficaria esperando um Pronto que não valeu.
      const permitida = danca.convite.permitida
      if (permitida !== 'escolha' && permitida !== dificuldade) return false
      if (!dizerSePronta('danca', danca, true, () => ctx.enviarDanca({ type: 'danca.pronto', sessao: danca.sessao, dificuldade }))) return false
      ctx.setState({ danca: { ...danca, pronto: dificuldade } })
      return true
    },

    dancaToques(lote) {
      const danca = ctx.state.danca
      if (!dancaNaPista(danca)) return false
      return ctx.enviarDanca({ type: 'danca.toques', sessao: danca.sessao, eventos: lote.eventos, placar: lote.placar })
    },

    dancaFim(placar) {
      const danca = ctx.state.danca
      if (danca === undefined || !(dancaEsperaPremio(danca) || dancaNaPista(danca))) return false
      if (!ctx.enviarDanca({ type: 'danca.fim', sessao: danca.sessao, placar })) return false
      ctx.setState({ danca: { ...danca, fimEnviado: true, pedindoPremio: danca.desfecho !== undefined } })
      return true
    },

    fecharDanca() {
      const danca = ctx.state.danca
      if (danca === undefined) return
      if (dancaAceitaDesistir(danca)) ctx.enviarDanca({ type: 'danca.desistir', sessao: danca.sessao })
      lembrarQueFechou(danca)
      ctx.setState({ danca: undefined })
    },

    prontoFogo(ferramenta, dificuldade) {
      const fogo = ctx.state.fogo
      if (!fogoAceitaPronto(fogo)) return false
      const sozinho = fogo.convite.sozinho
      if (sozinho === undefined) {
        if (!dizerSePronta('fogo', fogo, true, () => ctx.enviarFogo({ type: 'fogo.pronto', sessao: fogo.sessao, ferramenta }))) return false
      } else {
        // Sozinho no pino: a dificuldade que o mestre deixou (o host recusaria calado a outra).
        const escolhida = sozinho.permitida === 'escolha' ? dificuldade : sozinho.permitida
        if (escolhida === undefined || (dificuldade !== undefined && dificuldade !== escolhida)) return false
        if (!dizerSePronta('fogo', fogo, true, () => ctx.enviarFogo({ type: 'fogo.pronto', sessao: fogo.sessao, ferramenta, dificuldade: escolhida }))) return false
      }
      ctx.setState({ fogo: { ...fogo, pronto: ferramenta } })
      return true
    },

    pedirFogo(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Um fogo por vez na tela: o aberto fecha antes de pedir outro.
      const aberto = ctx.state.fogo
      if (aberto !== undefined && aberto.encerrada === undefined && aberto.desfecho === undefined) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'fogo' || pin.minigameVisivel.entrada !== 'pino') return false
      return ctx.enviarFogo({ type: 'fogo.pedir', pinId })
    },

    entradasFogo(de, lista) {
      const fogo = ctx.state.fogo
      return fogoEmJogo(fogo) && ctx.enviarFogo({ type: 'fogo.entradas', sessao: fogo.sessao, de, lista })
    },

    hashFogo(tique, hash) {
      const fogo = ctx.state.fogo
      return fogoEmJogo(fogo) && ctx.enviarFogo({ type: 'fogo.hash', sessao: fogo.sessao, tique, hash })
    },

    fimFogo(tique, hash, placar) {
      const fogo = ctx.state.fogo
      if (!fogoEmJogo(fogo) || !ctx.enviarFogo({ type: 'fogo.fim', sessao: fogo.sessao, tique, hash, placar })) return false
      ctx.setState({ fogo: { ...fogo, fimEnviado: true } })
      return true
    },

    fecharFogo() {
      const fogo = ctx.state.fogo
      if (fogo === undefined) return
      if (fogoAceitaDesistir(fogo)) ctx.enviarFogo({ type: 'fogo.desistir', sessao: fogo.sessao, motivo: 'recusou' })
      lembrarQueFechou(fogo)
      ctx.setState({ fogo: undefined })
    },

    falhouFogo() {
      const fogo = ctx.state.fogo
      if (!fogoAceitaDesistir(fogo) || !dizerSePronta('fogo', fogo, false, () => ctx.enviarFogo({ type: 'fogo.desistir', sessao: fogo.sessao, motivo: 'erro' }))) return false
      // O mestre voltou este jogador a Convidado: se o jogo carregar depois, o Pronto é pedido de novo.
      if (fogo.pronto !== undefined) ctx.setState({ fogo: { ...fogo, pronto: undefined } })
      return true
    },

    ouvirFogo(ouvinte) {
      ctx.ouvintesDoFogo.add(ouvinte)
      return () => {
        ctx.ouvintesDoFogo.delete(ouvinte)
      }
    },

    prontoBolha(dificuldade) {
      const bolha = ctx.state.bolha
      if (!bolhaAceitaPronto(bolha)) return false
      const sozinho = bolha.convite.sozinho
      if (sozinho === undefined) {
        if (!dizerSePronta('bolha', bolha, true, () => ctx.enviarBolha({ type: 'bolha.pronto', sessao: bolha.sessao }))) return false
      } else {
        // Sozinho no pino: a dificuldade que o mestre deixou (o host recusaria calado a outra).
        const escolhida = sozinho.permitida === 'escolha' ? dificuldade : sozinho.permitida
        if (escolhida === undefined || (dificuldade !== undefined && dificuldade !== escolhida)) return false
        if (!dizerSePronta('bolha', bolha, true, () => ctx.enviarBolha({ type: 'bolha.pronto', sessao: bolha.sessao, dificuldade: escolhida }))) return false
      }
      ctx.setState({ bolha: { ...bolha, pronto: true } })
      return true
    },

    pedirBolha(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Uma bolha por vez na tela: a aberta fecha antes de pedir outra.
      const aberta = ctx.state.bolha
      if (aberta !== undefined && aberta.encerrada === undefined && aberta.desfecho === undefined) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'bolha' || pin.minigameVisivel.entrada !== 'pino') return false
      return ctx.enviarBolha({ type: 'bolha.pedir', pinId })
    },

    fimBolha(placar) {
      const bolha = ctx.state.bolha
      if (!bolhaEmJogo(bolha) || !ctx.enviarBolha({ type: 'bolha.fim', sessao: bolha.sessao, placar })) return false
      ctx.setState({ bolha: { ...bolha, fimEnviado: true } })
      return true
    },

    fecharBolha() {
      const bolha = ctx.state.bolha
      if (bolha === undefined) return
      if (bolhaAceitaDesistir(bolha)) ctx.enviarBolha({ type: 'bolha.desistir', sessao: bolha.sessao, motivo: 'recusou' })
      lembrarQueFechou(bolha)
      ctx.setState({ bolha: undefined })
    },

    prontoAlavanca() {
      const alavanca = ctx.state.alavanca
      if (!alavancaAceitaPronto(alavanca) || !dizerSePronta('alavanca', alavanca, true, () => ctx.enviarAlavanca({ type: 'alavanca.pronto', sessao: alavanca.sessao }))) return false
      ctx.setState({ alavanca: { ...alavanca, pronto: true } })
      return true
    },

    pedirAlavanca(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Uma alavanca por vez na tela: a de antes só sai se já acabou (o "Tentar de novo" pede sobre o resultado).
      const aberta = ctx.state.alavanca
      if (aberta !== undefined && aberta.encerrada === undefined && aberta.fim === undefined) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'alavanca' || pin.minigameVisivel.entrada !== 'pino') return false
      return ctx.enviarAlavanca({ type: 'alavanca.pedir', pinId })
    },

    giroAlavanca() {
      const alavanca = ctx.state.alavanca
      return alavancaEmRodada(alavanca) && ctx.enviarAlavanca({ type: 'alavanca.giro', sessao: alavanca.sessao })
    },

    pausarAlavanca() {
      const alavanca = ctx.state.alavanca
      return alavancaEmRodada(alavanca) && ctx.enviarAlavanca({ type: 'alavanca.pausa', sessao: alavanca.sessao })
    },

    continuarAlavanca() {
      const alavanca = ctx.state.alavanca
      return alavancaEmRodada(alavanca) && ctx.enviarAlavanca({ type: 'alavanca.continuar', sessao: alavanca.sessao })
    },

    fecharAlavanca() {
      const alavanca = ctx.state.alavanca
      if (alavanca === undefined) return
      if (alavancaAceitaDesistir(alavanca)) ctx.enviarAlavanca({ type: 'alavanca.desistir', sessao: alavanca.sessao })
      lembrarQueFechou(alavanca)
      ctx.setState({ alavanca: undefined })
    },

    ouvirAlavanca(ouvinte) {
      ctx.ouvintesDaAlavanca.add(ouvinte)
      return () => {
        ctx.ouvintesDaAlavanca.delete(ouvinte)
      }
    },

    motorCarregando(sim) {
      if (ctx.motorLigando === sim) return
      ctx.motorLigando = sim
      // O último a dizer que a página está livre é o relógio do ping: o jogo aberto ainda trava nos primeiros quadros.
      ctx.tiquesAteSossegar = TIQUES_ATE_O_MOTOR_SOSSEGAR
      // Já: o motor trava a thread logo depois, e o host precisa da marca antes do silêncio.
      if (sim && ctx.state.status === 'playing') ctx.sendPing()
    },

    falhouBolha() {
      const bolha = ctx.state.bolha
      if (!bolhaAceitaDesistir(bolha) || !dizerSePronta('bolha', bolha, false, () => ctx.enviarBolha({ type: 'bolha.desistir', sessao: bolha.sessao, motivo: 'erro' }))) return false
      // O mestre voltou este jogador a Convidado: se o jogo carregar depois, o Pronto é pedido de novo.
      if (bolha.pronto) ctx.setState({ bolha: { ...bolha, pronto: false } })
      return true
    },

    pedirAlquimia(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Uma bancada por vez na tela; com o frasco já entregue, pedir de novo abre outra.
      const aberta = ctx.state.alquimia
      if (aberta !== undefined && (aberta.preparo !== undefined || aberta.frasco === undefined)) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'alquimia') return false
      ctx.telasQueFechou.delete(pinId)
      return ctx.enviarAlquimia({ type: 'alquimia.pedir', pinId })
    },

    prepararAlquimia(oQue) {
      const alquimia = ctx.state.alquimia
      if (alquimia === undefined || alquimia.fimEnviado) return false
      // O preparo que ela largou sai daqui: o mestre dá outro número.
      const { preparo: _largado, ...resto } = alquimia
      const vez = alquimia.vez + 1
      if (!dizerSePronta('alquimia', alquimia, true, () => ctx.enviarAlquimia({ type: 'alquimia.preparar', sessao: alquimia.sessao, ...oQue, vez }))) return false
      ctx.setState({ alquimia: { ...resto, vez } })
      return true
    },

    fimAlquimia(notas) {
      const alquimia = ctx.state.alquimia
      if (alquimia?.preparo === undefined || alquimia.fimEnviado) return false
      if (!ctx.enviarAlquimia({ type: 'alquimia.fim', sessao: alquimia.sessao, preparo: alquimia.preparo.id, notas: [...notas] })) return false
      ctx.setState({ alquimia: { ...alquimia, fimEnviado: true } })
      return true
    },

    fecharAlquimia() {
      const alquimia = ctx.state.alquimia
      if (alquimia === undefined) return
      ctx.enviarAlquimia({ type: 'alquimia.sair', sessao: alquimia.sessao })
      ctx.prontosDados.delete('alquimia')
      lembrarQueFechou(alquimia)
      ctx.setState({ alquimia: undefined })
    },

    pedirCassino(pinId) {
      // Uma peça por vez na tela.
      if (ctx.state.status !== 'playing' || ctx.state.cassino !== undefined) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'cassino') return false
      ctx.telasQueFechou.delete(pinId)
      return ctx.enviarCassino({ type: 'cassino.pedir', pinId })
    },

    entrarNoCassino() {
      const cassino = ctx.state.cassino
      if (cassino?.perguntando !== true) return
      ctx.setState({ cassino: { ...cassino, perguntando: false } })
      // O mestre precisa saber já, e não na primeira aposta: a rodada do keno espera por quem está na mesa.
      ctx.enviarCassino(estouNaPeca(cassino))
    },

    girarNoCassino({ valor, linhas }) {
      return gestoNoCassino((comum) => ({ type: 'cassino.girar', ...comum, valor, linhas }))
    },

    trocarNoCassino(oQue, moedas) {
      return gestoNoCassino((comum) => ({ type: oQue === 'comprar' ? 'cassino.comprar' : 'cassino.vender', ...comum, moedas }))
    },

    pilhaDoCassino() {
      return gestoNoCassino((comum) => ({ type: 'cassino.pilha', ...comum }))
    },

    apostarNoKeno({ numeros, valor }) {
      return pedirNoKeno({ tipo: 'apostar', numeros, valor })
    },

    tirarDoKeno() {
      return pedirNoKeno({ tipo: 'tirar' })
    },

    viOKeno(rodada) {
      const cassino = ctx.state.cassino
      if (cassino !== undefined) ctx.send({ type: 'keno.vi', sessao: cassino.sessao, rodada })
    },

    cartelasDoBingo: (quantas, trocar = false) => pedirCartelas(quantas, trocar),

    // O grito nunca se repete sozinho: atrasado, ele valeria por outra bola.
    gritarNoBingo(premio) {
      const cassino = ctx.state.cassino
      const mesa = cassino?.bingo?.mesa
      return cassino !== undefined && mesa !== undefined && ctx.send({ type: 'bingo.gritar', sessao: cassino.sessao, rodada: mesa.rodada, premio })
    },

    // Quem espera a resposta e pede de novo é a cena (`minigames/cassino/pachinko/cena.ts`): a bola não pode parar cinco segundos.
    andarNoPachinko(trecho) {
      const cassino = ctx.state.cassino
      if (cassino === undefined) return false
      const { sessao, convite: { pinId, tokenId } } = cassino
      return ctx.send({ type: 'pachinko.andar', sessao, pinId, tokenId, ...trecho })
    },

    verOPachinko() {
      const cassino = ctx.state.cassino
      if (cassino === undefined) return false
      const { sessao, convite: { pinId, tokenId } } = cassino
      return ctx.send({ type: 'pachinko.ver', sessao, pinId, tokenId })
    },

    fecharCassino(porque) {
      const cassino = ctx.state.cassino
      if (cassino === undefined) return
      if (porque !== undefined) avisarNoMapaDoCassino(ctx, porque, CASSINO_BATALHA_AVISO_MS)
      ctx.enviarCassino({ type: 'cassino.sair', sessao: cassino.sessao })
      ctx.prontosDados.delete('cassino')
      lembrarQueFechou(cassino)
      ctx.setState({ cassino: undefined })
    },

    pedirPesca(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Uma pesca por vez na tela: a aberta fecha antes de pedir outra.
      if (ctx.state.pesca !== undefined && ctx.state.pesca.encerrada === undefined && !ctx.state.pesca.fimEnviado) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'pesca' || pin.minigameVisivel.entrada !== 'pino') return false
      ctx.telasQueFechou.delete(pinId)
      return ctx.enviarPesca({ type: 'pesca.pedir', pinId })
    },

    prontoPesca(dificuldade) {
      const pesca = ctx.state.pesca
      if (!pescaAceitaPronto(pesca)) return false
      // "Só Extremo" do mestre: o host recusaria calado, e a tela ficaria pescando sem placar.
      const permitida = pesca.convite.permitida
      if (permitida !== 'escolha' && permitida !== dificuldade) return false
      if (!dizerSePronta('pesca', pesca, true, () => ctx.enviarPesca({ type: 'pesca.pronto', sessao: pesca.sessao, dificuldade }))) return false
      ctx.setState({ pesca: { ...pesca, pronto: dificuldade } })
      return true
    },

    vivoPesca(vivo) {
      const pesca = ctx.state.pesca
      if (!pescaNaAgua(pesca)) return false
      const agora = performance.now()
      if (agora - ctx.ultimoVivoDaPesca < PESCA_VIVO_INTERVALO_MS) return false
      if (!ctx.enviarPesca({ type: 'pesca.vivo', sessao: pesca.sessao, ...vivo, de: pesca.convite.lances })) return false
      ctx.ultimoVivoDaPesca = agora
      return true
    },

    lancePesca(lance) {
      const pesca = ctx.state.pesca
      if (!pescaNaAgua(pesca)) return false
      const registrada = registrarLance(pesca, lance)
      if (registrada === null || !ctx.enviarPesca({ type: 'pesca.lance', sessao: pesca.sessao, ...lance })) return false
      ctx.setState({ pesca: registrada })
      return true
    },

    fimPesca() {
      const pesca = ctx.state.pesca
      if (!pescaNaAgua(pesca) || !ctx.enviarPesca({ type: 'pesca.fim', sessao: pesca.sessao, cesto: pesca.cesto })) return false
      // Acabou: um convite depois disso é para pescar de novo, com outro Pronto.
      ctx.prontosDados.delete('pesca')
      ctx.setState({ pesca: { ...pesca, fimEnviado: true } })
      return true
    },

    abrirMesaDeJogo(propId) {
      if (ctx.state.status !== 'playing') return false
      const prop = ctx.state.map?.props.find((p) => p.id === propId)
      if (prop === undefined || !ehMesaDeJogo(prop)) return false
      const minha = voltarAPropriaPartida(ctx.state.jogoDeMesa)
      if (minha !== null) {
        ctx.setState({ jogoDeMesa: minha })
        return true
      }
      return ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.abrir', propId })
    },

    assistirMesaDeJogo(propId) {
      if (ctx.state.status !== 'playing') return false
      ctx.setState({ jogoDeMesa: esquecerDeixadas(ctx.state.jogoDeMesa) })
      return ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.assistir', propId })
    },

    desafiarNaMesa(propId, jogo, convidados, opcoes, robos) {
      if (ctx.state.status !== 'playing') return false
      return ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.desafiar', propId, jogo, convidados, ...(opcoes === undefined ? {} : { opcoes }), ...(robos === undefined ? {} : { robos }), reqId: `r${ctx.nextNoticeId++}` })
    },

    cancelarConviteDeMesa(convite) {
      return ctx.state.status === 'playing' && ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.cancelar', convite })
    },

    responderConviteDeMesa(convite, aceito, com) {
      return ctx.state.status === 'playing' && ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.responder', convite, aceito, ...(com === undefined ? {} : { com }) })
    },

    chamarParaConviteDeMesa(convite, ref) {
      return ctx.state.status === 'playing' && ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.chamar', convite, ...(ref === undefined ? {} : { ref }) })
    },

    jogarNaMesa({ partida, versao, indice }) {
      return ctx.state.status === 'playing' && ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.lance', partida, versao, indice })
    },

    desistirNaMesa(partida) {
      return ctx.state.status === 'playing' && ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.desistir', partida })
    },

    fecharPartidaDeMesa() {
      const j = ctx.state.jogoDeMesa
      if (j?.partida === undefined) return
      // Quem assiste sai da lista do host; quem jogou e a partida acabou, só fecha a tela.
      if (j.partida.lugar === null) ctx.enviarJogoDeMesa({ type: 'jogoDeMesa.sair', partida: j.partida.partida })
      ctx.setState({ jogoDeMesa: fecharPartidaDeMesa(j) })
    },

    fecharEscolhaDeMesa() {
      const j = ctx.state.jogoDeMesa
      if (j?.mesa !== undefined) ctx.setState({ jogoDeMesa: { ...j, mesa: undefined } })
    },

    abrirObjeto(propId) {
      if (ctx.state.status !== 'playing') return false
      // Um objeto por vez: o que está aberto na tela fecha antes (ou termina).
      if (ctx.state.objeto !== undefined) return false
      const prop = ctx.state.map?.props.find((p) => p.id === propId)
      if (prop?.abrivel !== 'fechado') return false
      return ctx.enviarObjeto({ type: 'objeto.abrir', propId })
    },

    acionarObjeto(propId) {
      if (ctx.state.status !== 'playing') return false
      const prop = ctx.state.map?.props.find((p) => p.id === propId)
      if (prop === undefined || !objetoMudaOMundo(prop.mobilia)) return false
      return ctx.enviarObjeto({ type: 'objeto.acionar', propId })
    },

    venceuObjeto(senha) {
      const objeto = ctx.state.objeto
      if (objeto === undefined || objeto.venceuEnviado) return false
      if (objeto.trancado !== undefined) {
        // A tentativa que não saiu não fica guardada: a tela diz, e ela digita de novo.
        const saiu = senha !== undefined && ctx.enviarObjeto({ type: 'objeto.venceu', sessao: objeto.sessao, propId: objeto.propId, senha })
        ctx.setState({ objeto: saiu ? { ...objeto, venceuEnviado: true } : { ...objeto, senhaRecusada: { id: ctx.nextNoticeId++, texto: SENHA_NAO_CHEGOU } } })
        return saiu
      }
      const enviado = ctx.enviarObjeto({ type: 'objeto.venceu', sessao: objeto.sessao, propId: objeto.propId })
      // Sem rede a vitória fica guardada: a tela chama isto uma vez só, e o `welcome` da volta a manda de novo.
      ctx.setState({ objeto: { ...objeto, venceuEnviado: true } })
      return enviado
    },

    fecharObjeto() {
      if (ctx.state.objeto !== undefined) ctx.setState({ objeto: undefined })
    },

    entrarNoPuzzle(desafioId, tokenId) {
      // Um puzzle por vez: o aberto sai antes (`sairDoPuzzle`).
      if (ctx.state.status !== 'playing' || ctx.state.puzzle !== undefined) return false
      if (ctx.puzzleQueSaiu === desafioId) ctx.puzzleQueSaiu = null
      return ctx.enviarPuzzle(tokenId === undefined ? { type: 'puzzle.entrar', desafioId } : { type: 'puzzle.entrar', desafioId, tokenId })
    },

    acaoNoPuzzle(acao) {
      const aberto = ctx.state.puzzle
      if (ctx.state.status !== 'playing' || aberto === undefined || aberto.fechado !== null) return false
      return ctx.enviarPuzzle({ type: 'puzzle.acao', desafioId: aberto.desafioId, rev: aberto.vista.rev, acao })
    },

    sairDoPuzzle() {
      const aberto = ctx.state.puzzle
      if (aberto === undefined) return
      // Uma vista que já estava a caminho não reabre a tela que ele fechou.
      ctx.puzzleQueSaiu = aberto.desafioId
      // Fechado pelo mestre: o host já o tirou de dentro.
      if (aberto.fechado === null) ctx.enviarPuzzle({ type: 'puzzle.sair', desafioId: aberto.desafioId })
      ctx.setState({ puzzle: undefined })
    },

    lerDocumentoNoMapa(noMapaId, tokenId) {
      if (ctx.state.status !== 'playing') return false
      return ctx.enviarDocumento(tokenId === undefined ? { type: 'documento.ler', noMapaId } : { type: 'documento.ler', noMapaId, tokenId })
    },

    lerDocumentoDaLista(docId) {
      if (ctx.state.status !== 'playing') return false
      return ctx.enviarDocumento({ type: 'documento.ler', docId, daLista: true })
    },

    documentoLido(docId) {
      if (ctx.state.status !== 'playing') return false
      return ctx.enviarDocumento({ type: 'documento.lido', docId })
    },

    fecharDocumento() {
      if (ctx.state.documento !== undefined) ctx.setState({ documento: undefined })
    },

    fecharPesca() {
      const pesca = ctx.state.pesca
      if (pesca === undefined) return
      // Desistiu no meio: o mestre fica sabendo do cesto que ele tem, em vez de vê-lo pescando para sempre.
      // Ainda no convite ("Agora não"), com o cesto vazio: solta a vaga, e o pino aceita outro pedido dele.
      if (pescaNaAgua(pesca) || pescaAceitaPronto(pesca)) ctx.enviarPesca({ type: 'pesca.fim', sessao: pesca.sessao, cesto: pesca.cesto })
      lembrarQueFechou(pesca)
      ctx.setState({ pesca: undefined })
    },

    pedirTiro(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Uma rodada por vez na tela: no meio dela não se pede outra barraca.
      if (tiroAtirando(ctx.state.tiro)) return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin?.kind !== 'minigame' || pin.minigameVisivel?.jogo !== 'tiro' || pin.minigameVisivel.entrada !== 'pino') return false
      ctx.telasQueFechou.delete(pinId)
      return ctx.enviarTiro({ type: 'tiro.pedir', pinId })
    },

    prontoTiro(dificuldade) {
      const tiro = ctx.state.tiro
      if (!tiroAceitaPronto(tiro)) return false
      // "Só Extremo" do mestre: o host recusaria calado, e a tela ficaria esperando o início.
      const permitida = tiro.convite.permitida
      if (permitida !== 'escolha' && permitida !== dificuldade) return false
      if (!ctx.enviarTiro({ type: 'tiro.pronto', sessao: tiro.sessao, dificuldade })) return false
      ctx.setState({ tiro: { ...tiro, pedindo: dificuldade } })
      return true
    },

    vivoTiro(vivo) {
      const tiro = ctx.state.tiro
      if (!tiroAtirando(tiro)) return false
      const agora = performance.now()
      if (agora - ctx.ultimoVivoDoTiro < TIRO_VIVO_INTERVALO_MS) return false
      if (!ctx.enviarTiro({ type: 'tiro.vivo', sessao: tiro.sessao, rodada: tiro.rodada.n, ...vivo })) return false
      ctx.ultimoVivoDoTiro = agora
      return true
    },

    fimTiro(fim) {
      const tiro = ctx.state.tiro
      if (!tiroAtirando(tiro)) return false
      const enviado = ctx.enviarTiro({ type: 'tiro.fim', sessao: tiro.sessao, rodada: tiro.rodada.n, ...fim })
      // Com ou sem rede, a rodada acabou nesta tela: o host conta a tentativa de qualquer jeito.
      ctx.setState({ tiro: { ...tiro, rodada: undefined } })
      return enviado
    },

    fecharTiro() {
      const tiro = ctx.state.tiro
      if (tiro === undefined) return
      if (tiro.encerrada === undefined) ctx.enviarTiro({ type: 'tiro.desistir', sessao: tiro.sessao })
      lembrarQueFechou(tiro)
      ctx.setState({ tiro: undefined })
    }
  }
}
