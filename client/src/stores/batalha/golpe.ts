/**
 * A fatia do GOLPE da store da batalha One Piece: agir com a carta da vez, a reação do alvo (com técnica,
 * esquiva, passar), o dano no alvo com a marca e as reduções, os golpes sem resposta que fecham na virada
 * e os ajustes do mestre no golpe (dano à mão, ações extras, armas, carga, perfurante).
 * Fase 3: aqui ficam a ligação das partes, o `agir` e as ações da store; as partes moram em `doGolpe/` (o acerto no alvo,
 * a leitura da carta, o golpe lançado, a reação com técnica e os golpes sem resposta).
 */
import {
  ARMAS_NA_BATALHA_MAX,
  chaveDaVez,
  combateVazio,
  CONTRAS_MAX,
  DANO_MAX,
  MODIFICADOR_DA_REACAO_MAX,
  PERFURACAO_MAX,
  type CombateDoPersonagem,
  type ContraAtaque,
  type GolpeDaBatalha,
  type PedidoDeAcao,
  type SaidaDaReacao,
} from '../../lib/batalha/combate'
import { efeitosDoLote } from '../../lib/batalha/efeitoDoTeste'
import { comBandosEmDia } from '../../lib/batalha/invocacao'
import { golpeComOAlvo } from '../../lib/batalha/marca'
import { selosDoToken } from '../../lib/batalha/selos'
import { esquivaComDesvantagem, naoReageDoToken, saidasComOsSelos, motivosDaReacao, vantagemDaReacao, criticoDaReacao } from '../../lib/batalha/condicoes'
import { danoComAsReducoes, reducoesDoDanoNaCena } from '../../lib/batalha/reducaoDoDano'
import {
  podeAgir,
  portaoDoPedido,
  resolverAlvo,
  rolarReacao,
  textoDaRolagem,
  textosDoGolpe,
  alcanceDaMira,
} from '../../lib/batalha/golpe'
import { chavesDoDono, saidasTiradasDoDono, saidasTiradasPeloAtacante } from '../../lib/batalha/mecanicasAMao'
import { reagirComTecnica } from '../../lib/batalha/reacaoComTecnica'
import { armasDe, limiteDeArmas } from '../../lib/batalha/leituraDaFicha'
import { ajustesDoDano, perfuracaoValida, rolarComVantagem, rolarODadoDaEsquiva, saidaDoPassar, saidasDaRolagem } from '../../lib/batalha/reacao'
import { comAsNotas, comNoFim, nomeDoAutor, type Reversao } from '../../lib/batalha/registro'
import { cartaDaVez, contraGanhoAgora, type AcoesExtras, type AutorDaAcao, type CartaDaOrdem, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { TelaDoPedido, VezEsperada } from '../../lib/batalha/ponte'
import type { BatalhaDaCena, BatalhaState } from './tipos'
import {
  MESTRE,
  GASTO_ZERO,
  nomeDaCarta,
  comMudanca,
  type EfeitoNovo,
  comEfeitos,
  quemNaFicha,
  personagemDoTokenNa,
  nomeDoTokenNa,
  nomeDoBandoNa,
  linhaAtualizada,
  partesDosLembretes,
} from './cena'
import { mexerNaFicha, quemSaiuSemAsBatidas, semOsCaidos, textoDosQueSairam, reversaoDaFicha } from './naMesa'
import type { AceitesDoPedido } from '../../lib/batalha/requisitos/ajuda'
import { nomesDosSelos, retratoDoDono } from '../../lib/batalha/requisitos/montar'
import type { Personagem } from '../../lib/personagem'
import type { NucleoDaBatalha, TecnicaForaDaVezNoNucleo } from './nucleo'
import type { FormasDaBatalha } from './formas'
import { comOSelado, type SelosDaBatalha } from './selos'
import { acertoComMarca, danoNoAlvo, saidasDoDano, type ContextoDaAnulacao } from './doGolpe/acertoNoAlvo'
import { comGolpe, comOsSaltosParados } from './doGolpe/listaDeGolpes'
import type { BaseDoGolpe } from './doGolpe/base'
import { invocadoNaVez } from './doGolpe/cartaDoInvocado'
import { comATelaDaHora, motivoDaCasaDela, soFaltaResposta } from './doGolpe/casaNaTelaDela'
import { criarContextoDaCarta } from './doGolpe/contextoDaCarta'
import { criarGolpesSemResposta } from './doGolpe/golpesSemResposta'
import { criarAgirComACarta } from './doGolpe/agirComACarta'
import { criarReacaoComTecnica } from './doGolpe/reacaoComTecnica'

/** O motivo da cena sem batalha, no `motivoDoAgir` e no `motivoDoReagir`. */
const MOTIVO_SEM_BATALHA_NA_CENA = 'A batalha não está ligada nesta cena'
const MOTIVO_DE_OUTRA_VEZ = 'Não é a vez desta ficha'
/** W1c (d): o golpe que já fechou, ou o alvo que não espera mais (a mesma frase do duelo do site). */
const MOTIVO_DO_GOLPE_RESOLVIDO = 'Esse golpe já foi resolvido'
/** W1c (d): o d20 da reação com o modificador fora do teto do fio. */
const MOTIVO_DO_MODIFICADOR = `Modificador de -${MODIFICADOR_DA_REACAO_MAX} a ${MODIFICADOR_DA_REACAO_MAX}`
/** W1c (d): a reação livre (sem golpe) de uma ficha que não está na ordem. */
const MOTIVO_FORA_DA_ORDEM = 'Esta ficha não está na ordem da batalha'
/** W1c (d): a técnica que não mexe no alvo (`reagirComTecnica` devolve `null`). */
const MOTIVO_DA_TECNICA_SEM_EFEITO = 'Esta técnica não resolve este golpe agora'

// Fase 3: o que mudou para `doGolpe/` segue exportado daqui, para quem importa de `stores/batalha/golpe` não mudar.
export { novoIdDaMarca } from './doGolpe/acertoNoAlvo'
export { TEXTO_DA_VOLTA_COM_REACAO } from './doGolpe/reacaoComTecnica'

/**
 * Conserto das fichas F1 (bug 2): os golpes lançados na vez que está
 * acabando, o contra-ataque fora da vez incluído: a linha deles veio depois
 * da linha "vez" de pé mais nova. O alvo deles ainda não teve tempo de
 * responder, então esperam a virada seguinte. Sem linha "vez" (a primeira vez
 * da batalha): todos são da vez de agora.
 */
export function golpesDaVezQueAcaba(cena: BatalhaDaCena): ReadonlySet<string> {
  let comeco = Number.NEGATIVE_INFINITY
  for (let i = cena.registro.length - 1; i >= 0; i -= 1) {
    const linha = cena.registro[i]
    if (linha !== undefined && linha.tipo === 'vez' && linha.desfeita === undefined) {
      comeco = linha.seq
      break
    }
  }
  const depois = new Set(cena.registro.filter((linha) => linha.seq > comeco).map((linha) => linha.id))
  return new Set((cena.turnos.golpes ?? []).filter((golpe) => depois.has(golpe.linhaId)).map((golpe) => golpe.id))
}

/** "+1 Simples, +1 Bônus". */
function textoDasExtras(extras: AcoesExtras): string {
  const partes = [extras.simples > 0 ? `+${extras.simples} Simples` : null, extras.bonus > 0 ? `+${extras.bonus} Bônus` : null, extras.mov > 0 ? `+${extras.mov} Movimento` : null]
  return partes.filter((parte): parte is string => parte !== null).join(', ')
}

const EXTRAS_MAX = 20

function contadorDeExtra(valor: number): number {
  return Number.isFinite(valor) ? Math.min(EXTRAS_MAX, Math.max(0, Math.trunc(valor))) : 0
}

/** O golpe preso ao núcleo da store, às formas e aos selos. */
export function criarGolpe(nucleo: NucleoDaBatalha, fatiaDasFormas: FormasDaBatalha, fatiaDosSelos: SelosDaBatalha) {
  // L3 (GUA) e L5 (GAT): a distância entre duas fichas da cena mora no núcleo (`casasNaCena`), um lugar só.
  const { mesa, deps, mesaDoRpg, cenaDe, gravarCena, avisarQuemCaiu, lembrarDepoisDoDano, rastrear, casasNaCena } = nucleo
  const { subidaDoPedido, mudarForma } = fatiaDasFormas
  const { seloNoAcerto } = fatiaDosSelos
  /** Pedido de 27/11/2026: o que o "toma 0" do acerto precisa (quem cobra o SP, o d20 do host, o nome do alvo). */
  const paraAnular = (autor: AutorDaAcao, turnos: TurnosDaCena, sceneKey: string): ContextoDaAnulacao => ({ quem: quemNaFicha(autor), rolarD20: deps.rolarD20, nomeDoToken: nomeDoTokenNa(turnos, mesa.personagens()), casasEntre: casasNaCena(sceneKey) })

  // Fase 3: as partes do golpe moram em `doGolpe/`, cada uma com o seu `criarX` sobre a mesma base (núcleo, formas, selos, "toma 0").
  const base: BaseDoGolpe = { nucleo, fatiaDasFormas, fatiaDosSelos, paraAnular }
  const { contextoDaCarta } = criarContextoDaCarta(base)
  const { fecharGolpesSemResposta } = criarGolpesSemResposta(base)
  const { agirComACarta } = criarAgirComACarta({ ...base, contextoDaCarta, fecharGolpesSemResposta })
  // L5f (DEV (a)): a reação que devolve "com a reação de quem atacou" lança o golpe da volta pelo `agirNaCena` (logo abaixo).
  const { portaDaReacaoComTecnica, motivoDaSaidaTiradaNaReacao, reagirComTecnicaNaCena, passarSemDanoNaCena } = criarReacaoComTecnica({
    ...base,
    agirNaCena: (sceneKey, autor, vez, pedido) => agirNaCena(sceneKey, autor, vez, pedido),
  })

  /** A tela de quem fez cada pedido: o que espera a ajuda é o mesmo objeto, e quando ela chega ele mede com a mesma tela. */
  const telaDeQuemPediu = new WeakMap<PedidoDeAcao, TelaDoPedido>()

  /** O `agir` da store; `aceite` (REQUISITOS E e J2) = o pedido congelado de um pedido de ajuda aceito ou aprovado pelo mestre. */
  const agirNaCena = (sceneKey: string, autor: AutorDaAcao, vez: VezEsperada | null, pedido: PedidoDeAcao, tela?: TelaDoPedido, aceite?: AceitesDoPedido): boolean => {
    // F3 (fatia T): Ativar e Desfazer a forma têm caminho próprio (não lançam golpe).
    if (pedido.tipo === 'transformar' || pedido.tipo === 'destransformar') return mudarForma(sceneKey, autor, vez, pedido)
    // F2 (fatia E, Fúria do Dragão): a técnica que sobe de Parte é o Ativar da Parte seguinte, com a ação da técnica.
    const subida = subidaDoPedido(sceneKey, pedido)
    if (subida !== null) return mudarForma(sceneKey, autor, vez, subida)
    const cena = cenaDe(sceneKey)
    if (cena === undefined) return false
    const { turnos } = cena
    const contraDe = pedido.tipo === 'concentrar' ? undefined : pedido.contraDe
    // O contra-ataque (Q6) age fora da vez, pela carta da ficha que o ganhou; o resto, só a carta da vez nesta rodada.
    const contra = contraDe === undefined ? null : ((turnos.contras ?? []).find((candidato) => candidato.golpeId === contraDe) ?? null)
    if (contraDe !== undefined && contra === null) return false
    if (contra === null && (vez === null || turnos.vez !== vez.cartaId || turnos.rodada !== vez.rodada)) return false
    const carta = contra === null ? cartaDaVez(turnos) : (turnos.cartas.find((candidata) => candidata.tokenId === contra.tokenId) ?? null)
    // Invocação: na carta do bando, o mestre age pelo invocado (`agirComInvocado`), nunca pela carta.
    if (carta === null || carta.bando !== undefined) return false
    if (tela !== undefined && aceite === undefined) telaDeQuemPediu.set(pedido, comATelaDaHora(tela, carta.tokenId))
    return agirComACarta(sceneKey, cena, autor, carta, turnos, carta.id, pedido, tela, aceite)
  }

  /**
   * L5e (L5a (b)): a técnica sem alvo do "Age fora da vez" do gatilho sai na hora, em quem a ganhou, pela ação guardada (a
   * carta dele, o custo dela ou de graça), pelo mestre: o host age pela regra. O núcleo a chama (`ligarATecnicaForaDaVez`).
   */
  const tecnicaForaDaVez: TecnicaForaDaVezNoNucleo = (sceneKey, { contraDe, cartaoId, tokenId }) =>
    agirNaCena(sceneKey, MESTRE, null, { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, contraDe })

  /** REQUISITOS E e J2: o aliado aceitou (ou o mestre aprovou); o pedido congelado roda o portão inteiro de novo, com o autor de quem pediu. */
  const agirComAjudaAceita = (sceneKey: string, autor: AutorDaAcao, vez: VezEsperada | null, pedido: PedidoDeAcao, aceites: AceitesDoPedido): boolean => agirNaCena(sceneKey, autor, vez, pedido, telaDeQuemPediu.get(pedido), aceites)

  /** Por que a regra recusa o pedido desta carta agora, com os turnos e a tela que ela lê; `null` = sai. */
  const motivoDaCarta = (sceneKey: string, cena: BatalhaDaCena, autor: AutorDaAcao, carta: CartaDaOrdem, turnos: TurnosDaCena, pedido: PedidoDeAcao, tela: TelaDoPedido | undefined): string | null => {
    const daCarta = contextoDaCarta(sceneKey, cena, autor, carta, turnos, tela)
    const daCasa = motivoDaCasaDela(mesa, sceneKey, daCarta, pedido, tela)
    // A casa vem antes do dado e do sim que faltam: o pedido que não a tira do lugar não chega a pedi-los.
    return daCasa !== null && soFaltaResposta(portaoDoPedido(daCarta, pedido)) ? daCasa : (podeAgir(daCarta, pedido) ?? daCasa)
  }

  const acoes: Pick<BatalhaState, 'motivoDoAgir' | 'motivoDoReagir' | 'alcanceDaMira' | 'agir' | 'reagir' | 'darDano' | 'darAcoesExtras' | 'escolherArmas' | 'zerarCarga' | 'trocarPerfurante'> = {
    motivoDoAgir: (sceneKey, autor, vez, pedido, tela, invocado) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return MOTIVO_SEM_BATALHA_NA_CENA
      const { turnos } = cena
      if (invocado !== undefined) {
        const daVez = vez === null ? null : invocadoNaVez(turnos, autor, vez, invocado, tela)
        return daVez === null ? MOTIVO_DE_OUTRA_VEZ : motivoDaCarta(sceneKey, cena, autor, daVez.carta, daVez.turnos, pedido, daVez.tela)
      }
      const contraDe = pedido.tipo === 'concentrar' ? undefined : pedido.contraDe
      const contra = contraDe === undefined ? null : ((turnos.contras ?? []).find((candidato) => candidato.golpeId === contraDe) ?? null)
      if (contraDe !== undefined && contra === null) return 'Esse contra-ataque não existe mais'
      if (contra === null && (vez === null || turnos.vez !== vez.cartaId || turnos.rodada !== vez.rodada)) return 'A vez já passou'
      const carta = contra === null ? cartaDaVez(turnos) : (turnos.cartas.find((candidata) => candidata.tokenId === contra.tokenId) ?? null)
      if (carta === null || carta.bando !== undefined) return MOTIVO_DE_OUTRA_VEZ
      return motivoDaCarta(sceneKey, cena, autor, carta, turnos, pedido, tela)
    },

    motivoDoReagir: (sceneKey, autor, pedido) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return MOTIVO_SEM_BATALHA_NA_CENA
      const { turnos } = cena
      // O começo do `reagir`, na mesma ordem.
      if ((pedido.tipo === 'rolar' || pedido.tipo === 'rerolar') && (!Number.isInteger(pedido.modificador) || Math.abs(pedido.modificador) > MODIFICADOR_DA_REACAO_MAX)) return MOTIVO_DO_MODIFICADOR
      if (pedido.tipo === 'rolar' && pedido.golpeId === null) return turnos.cartas.some((carta) => carta.tokenId === pedido.tokenId) ? null : MOTIVO_FORA_DA_ORDEM
      const golpe = (turnos.golpes ?? []).find((candidato) => candidato.id === pedido.golpeId)
      const alvo = golpe?.alvos.find((candidato) => candidato.tokenId === pedido.tokenId)
      if (golpe === undefined || alvo === undefined || alvo.danoFinal !== undefined) return MOTIVO_DO_GOLPE_RESOLVIDO
      // O d20, o Passar e o "sem dano" ficam com a frase de quem chama (o duelo do site faz o mesmo).
      if (pedido.tipo !== 'tecnica') return null
      // `reagirComTecnicaNaCena`, só a parte que se sabe lendo: a porta, e depois a saída tirada (só fora do 'rolar', que espera o d20).
      const porta = portaDaReacaoComTecnica(sceneKey, turnos, golpe, alvo, autor, pedido)
      if (porta.tipo === 'recusa') return porta.motivo
      if (pedido.saida === 'rolar') return null
      // Sem o d20, a técnica resolve como no host (o dado da esquiva e o crítico só existem no 'rolar').
      const lida = reagirComTecnica(golpe, alvo.tokenId, pedido, porta.personagem, porta.sistema, porta.combateAntes ?? combateVazio(), null)
      if (lida === null) return MOTIVO_DA_TECNICA_SEM_EFEITO
      return motivoDaSaidaTiradaNaReacao(turnos, golpe, porta.reageTokenId, lida.alvo.saida)
    },

    alcanceDaMira: (sceneKey, autor, tokenId, acao) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return null
      const { turnos } = cena
      // A carta da vez dessa ficha, ou a do contra-ataque que ela guardou (a mira do contra abre fora da vez).
      const daVez = cartaDaVez(turnos)
      const contra = (turnos.contras ?? []).find((candidato) => candidato.tokenId === tokenId)
      const carta = daVez !== null && daVez.tokenId === tokenId ? daVez : contra === undefined ? null : (turnos.cartas.find((candidata) => candidata.tokenId === tokenId) ?? null)
      if (carta === null || carta.bando !== undefined) return null
      return alcanceDaMira(contextoDaCarta(sceneKey, cena, autor, carta, turnos), acao)
    },

    agir: (sceneKey, autor, vez, pedido, tela) => agirNaCena(sceneKey, autor, vez, pedido, tela),

    reagir:(sceneKey, autor, pedido) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return false
      const { turnos } = cena
      const { personagens } = mesaDoRpg()
      const nomeDoToken = nomeDoTokenNa(turnos, personagens)
      if ((pedido.tipo === 'rolar' || pedido.tipo === 'rerolar') && (!Number.isInteger(pedido.modificador) || Math.abs(pedido.modificador) > MODIFICADOR_DA_REACAO_MAX)) return false
      // Reação livre (o botão Reação sem golpe esperando): o d20 para todos e uma linha.
      if (pedido.tipo === 'rolar' && pedido.golpeId === null) {
        if (!turnos.cartas.some((carta) => carta.tokenId === pedido.tokenId)) return false
        // S4: com vantagem ou desvantagem, 2 d20 (fica o maior ou o menor). F2 (revisão da fatia D): preso no Campo, desvantagem.
        const { d20, vantagem } = rolarComVantagem(deps.rolarD20, vantagemDaReacao(pedido.vantagem, selosDoToken(turnos.selos, pedido.tokenId)))
        const total = d20 + pedido.modificador
        const texto = `${nomeDoToken(pedido.tokenId)} reagiu: ${textoDaRolagem(d20, pedido.modificador, total, vantagem)}`
        gravarCena(sceneKey, {
          ...comMudanca(cena, turnos, { tipo: 'reacao', texto, autor, tokenIds: [pedido.tokenId], reversao: { tipo: 'composta', partes: [] } }),
          efeitos: comEfeitos(cena.efeitos, [{ tipo: 'reacao', golpeId: null, tokenId: pedido.tokenId, d20, modificador: pedido.modificador, total }]),
        })
        return true
      }
      const golpe = (turnos.golpes ?? []).find((candidato) => candidato.id === pedido.golpeId)
      const alvo = golpe?.alvos.find((candidato) => candidato.tokenId === pedido.tokenId)
      if (golpe === undefined || alvo === undefined || alvo.danoFinal !== undefined) return false
      // Tipos de habilidade F1: a técnica de reação no lugar do d20 tem linha própria.
      if (pedido.tipo === 'tecnica') return reagirComTecnicaNaCena(sceneKey, cena, golpe, alvo, autor, pedido)
      if (pedido.tipo === 'semDano') return passarSemDanoNaCena(sceneKey, cena, golpe, alvo, autor)
      let novo: GolpeDaBatalha
      const efeitos: EfeitoNovo[] = []
      const partes: Reversao[] = []
      let contras = turnos.contras
      let selos = turnos.selos
      // R1: os turnos depois da marca (os lembretes da marca moram neles); os selos seguem em `selos`.
      let marcados: TurnosDaCena = turnos
      switch (pedido.tipo) {
        case 'rolar':
        case 'rerolar': {
          // Rolar só sem rolagem; Rerolar só com (Ponto Saga é manual, sem limite: decisão 10).
          // Conserto das fichas F1: Overload não erra; o d20 não defende dele (só outra Overload, pela técnica).
          // F2 (revisão da fatia E): Surpresa também não rola (quem espera nela só reage com a técnica que vale contra ela).
          if (!alvo.podeReagir || golpe.overload || golpe.surpresa || (pedido.tipo === 'rolar') !== (alvo.rolagem === undefined)) return false
          // S4: Atordoado ou Paralisado não reage (o golpe que já esperava também não). D3: o bloqueio "Não pode reagir".
          if (naoReageDoToken(turnos.selos, alvo.tokenId) !== null) return false
          // F2 (revisão da fatia D): quem está preso no Campo de Contenção rola com desvantagem, sem marcar.
          const selosDoAlvo = selosDoToken(turnos.selos, alvo.tokenId)
          const { d20, vantagem } = rolarComVantagem(deps.rolarD20, vantagemDaReacao(pedido.vantagem, selosDoAlvo, golpe, selosDoToken(turnos.selos, golpe.atacanteTokenId), personagemDoTokenNa(turnos)(alvo.tokenId) ?? null))
          // F2 (revisão da fatia E): o Marcado esquiva e contra-ataca com desvantagem (mais um d20, fica o menor); Defender usa o d20.
          const esquiva = esquivaComDesvantagem(selosDoAlvo, vantagem?.modo) ? rolarODadoDaEsquiva(deps.rolarD20, d20) : undefined
          // Kit magnético (registro): o porquê da vantagem ou desvantagem na linha ("Puxado: reage com desvantagem (marca)").
          // L10 (CRI): o crítico da Marca de quem reage e do Ataca com de quem bate fica na rolagem.
          const critico = criticoDaReacao(selosDoAlvo, golpe, selosDoToken(turnos.selos, golpe.atacanteTokenId), personagemDoTokenNa(turnos)(alvo.tokenId) ?? null)
          novo = comMotivosDaReacao(rolarReacao(golpe, alvo.tokenId, pedido.modificador, d20, vantagem, esquiva, critico), alvo.tokenId, motivosDaReacao(selosDoAlvo, golpe, selosDoToken(turnos.selos, golpe.atacanteTokenId), personagemDoTokenNa(turnos)(alvo.tokenId) ?? null))
          efeitos.push({ tipo: 'reacao', golpeId: golpe.id, tokenId: alvo.tokenId, d20, modificador: pedido.modificador, total: d20 + pedido.modificador })
          break
        }
        case 'escolher':
        case 'naoReagir':
        case 'passar': {
          let saida: SaidaDaReacao = 'naoReagiu'
          // Depois de rolar, o jogador escolhe entre o que o dado deu: "Não reagir" no 1 natural fugiria do crítico. O mestre pode tudo.
          if (pedido.tipo === 'naoReagir' && alvo.rolagem !== undefined && autor.tipo === 'jogador') return false
          if (pedido.tipo === 'escolher') {
            // F2 (fatia A): Aéreo tira a Esquiva e o Contra-ataque de quem reage.
            // F2 (fatia E, Orgulho dos Ogros): o ogro (menos a Ryoko) só Defende ou Recebe.
            const doAlvo = personagens.find((candidato) => candidato.id === alvo.personagemId)
            // Rework das habilidades (D3, a Passiva de raça): e a raça de quem atacou que não deixa desviar ("quem ele acerta não esquiva").
            const doAtacante = personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
            // L4 (SOS 1): a raça com "Enquanto" confere o estado de agora de cada um.
            const retrato = (ficha: Personagem, tokenId: string) => retratoDoDono(ficha, mesa.sistema(), turnos.combate?.[ficha.id], nomesDosSelos(turnos.selos, tokenId), turnos)
            const daRaca = [...(doAlvo === undefined ? [] : saidasTiradasDoDono(chavesDoDono(doAlvo), retrato(doAlvo, alvo.tokenId))), ...(doAtacante === undefined ? [] : saidasTiradasPeloAtacante(chavesDoDono(doAtacante), retrato(doAtacante, golpe.atacanteTokenId)))]
            if (alvo.rolagem === undefined || daRaca.includes(pedido.saida) || !saidasComOsSelos(saidasDaRolagem(alvo.rolagem), selosDoToken(turnos.selos, alvo.tokenId)).includes(pedido.saida)) return false
            saida = pedido.saida
          }
          // Passar só depois do dado: o golpe inteiro, sem usar a reação; o 1 natural continua crítico.
          if (pedido.tipo === 'passar') {
            if (alvo.rolagem === undefined) return false
            saida = saidaDoPassar(alvo.rolagem.d20, alvo.rolagem.critaAte)
          }
          novo = resolverAlvo(golpe, alvo.tokenId, saida)
          const semMarca = novo.alvos.find((candidato) => candidato.tokenId === alvo.tokenId)
          if (semMarca === undefined) return false
          // R1: a marca antes do dano (o dobro, a marca da técnica, o lembrete da passiva).
          const acerto = acertoComMarca(mesa, turnos, novo, semMarca, paraAnular(autor, turnos, sceneKey))
          marcados = acerto.turnos
          selos = marcados.selos
          novo = golpeComOAlvo(novo, acerto.alvo)
          const resolvido = acerto.alvo
          const feito = danoNoAlvo(mesa, resolvido, golpe, autor, marcados.selos)
          // Bug 11: dano recusado = o alvo segue esperando (sem linha nova nem animação).
          if (feito === 'recusada') return false
          partes.push(...feito.partes, ...acerto.partes)
          efeitos.push(...acerto.efeitos)
          if (feito.efeito !== null) efeitos.push(feito.efeito)
          // Rework das condições (E3): o que sai com o dano, antes do selo novo do golpe.
          const saiuComODano = saidasDoDano(marcados, golpe, resolvido, nomeDoTokenNa(marcados, personagens))
          marcados = saiuComODano.turnos
          selos = marcados.selos
          partes.push(...saiuComODano.partes)
          // F3 (Q6): o selo do golpe só pega se o golpe acertou este alvo.
          const noAcerto = seloNoAcerto(sceneKey, marcados, golpe, saiuComODano.alvo)
          efeitos.push(...efeitosDoLote(noAcerto.testes))
          novo = golpeComOAlvo(novo, noAcerto.alvo)
          const selado = noAcerto.selado
          if (selado !== null) {
            partes.push(selado.parte)
            marcados = comOSelado(marcados, selado)
            selos = marcados.selos
          }
          // Q6: 20 e Contra-atacar = sem dano e uma ação a mais na hora, fora da vez (Atacar, Habilidade ou Mover).
          if (saida === 'contra' && (contras?.length ?? 0) < CONTRAS_MAX) {
            const ganho: ContraAtaque = contraGanhoAgora(turnos, { golpeId: golpe.id, tokenId: alvo.tokenId, personagemId: alvo.personagemId, atacanteTokenId: golpe.atacanteTokenId })
            contras = [...(contras ?? []), ganho]
          }
          break
        }
      }
      let novos: TurnosDaCena = { ...marcados, golpes: comGolpe(turnos.golpes, novo) }
      if (contras !== undefined) novos.contras = contras
      if (selos !== undefined) novos.selos = selos
      const mexeuNaFicha = partes.length > 0
      // REQUISITOS B3: o alvo resolvido (o que esquivou também: o erro não tem dano) e o dano, no rastro (as partes vão na linha do golpe).
      const rastreado = rastrear(sceneKey, novos, efeitos, partes, [{ antes: golpe, depois: novo }])
      partes.push(...rastreado.partes)
      novos = rastreado.turnos
      // L2 (laboratório §3.2): o invocado agora pode reagir, então o dano depois da reação também tira do mapa quem caiu
      // (e o bando com "some quando o dono cai", se o dono caiu), como no golpe sem reação.
      const caidos = mexeuNaFicha ? semOsCaidos(mesa, sceneKey, novos) : null
      if (caidos !== null && caidos.partes.length > 0) {
        partes.push(...caidos.partes)
        novos = comBandosEmDia(caidos.turnos, nomeDoBandoNa(caidos.turnos, mesa.personagens()))
      }
      // Tipos de habilidade F3: o alvo resolvido tomou o dano: o gatilho de vida lê a ficha de agora (a reversão vai na linha do golpe).
      if (mexeuNaFicha) {
        const lembrados = lembrarDepoisDoDano(novos)
        partes.push(...partesDosLembretes(lembrados))
        novos = lembrados.turnos
      }
      const atual = cenaDe(sceneKey) ?? cena
      // Kit magnético (E2): o que os acumuladores com "só em" ou teto fizeram neste alvo vai no fim da linha do golpe.
      const textos = comNoFim(comAsNotas(textosDoGolpe(novo, nomeDoToken), rastreado.notas), textoDosQueSairam(caidos?.nomes ?? []), quemSaiuSemAsBatidas(caidos?.partes ?? [], novo))
      const registro = comOsSaltosParados(linhaAtualizada(atual.registro, golpe.linhaId, textos, partes), turnos.golpes, novo, nomeDoToken)
      gravarCena(sceneKey, { ...atual, turnos: novos, registro, efeitos: comEfeitos(atual.efeitos, efeitos), turnosRev: atual.turnosRev + 1 })
      avisarQuemCaiu(sceneKey, autor)
      return true
    },

    darDano: (sceneKey, autor, tokenId, valor) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined || !Number.isInteger(valor) || valor < 1 || valor > DANO_MAX) return false
      // A ficha da ordem, ou o invocado em campo (que não tem carta própria: está no bando).
      const personagemId = personagemDoTokenNa(cena.turnos)(tokenId)
      if (personagemId === undefined || personagemId === null) return false
      // R6: a forma ligada do alvo que reduz o dano recebido (Resiliente: -20%) vale também no dano livre do mestre.
      // S4 (P5): no "Me dar dano" o jogador digita o dano CHEIO; o app desconta a forma e a Determinação (a tela avisa antes).
      let dado = valor
      let reducao = ''
      const partes = mexerNaFicha(
        mesa,
        personagemId,
        (atual, sistema) => {
          const reducoes = reducoesDoDanoNaCena(atual, sistema, cena.turnos, tokenId)
          dado = danoComAsReducoes(valor, reducoes)
          reducao = reducoes.length === 0 ? '' : ` (${reducoes.map((parte) => `${parte.nome} -${parte.porcento}%`).join(', ')}: de ${valor})`
          return ajustesDoDano(atual, sistema, dado, false)
        },
        quemNaFicha(autor),
      )
      if (partes === null || partes === 'recusada') return false
      const alvo = nomeDoTokenNa(cena.turnos, mesaDoRpg().personagens)(tokenId)
      const atual = cenaDe(sceneKey) ?? cena
      const daFicha = reversaoDaFicha(personagemId, partes)
      // REQUISITOS B3: o dano livre também entra no rastro (o apanhou, a queda).
      const rastreado = rastrear(sceneKey, atual.turnos, [{ tipo: 'dano', tokenId, valor: dado, saida: 'direto' }], daFicha)
      // Invocação (decisão 9): o invocado que o dano levou a 0 sai do mapa e do bando.
      const caidos = semOsCaidos(mesa, sceneKey, rastreado.turnos)
      const semCaidos = caidos.partes.length === 0 ? caidos.turnos : comBandosEmDia(caidos.turnos, nomeDoBandoNa(caidos.turnos, mesa.personagens()))
      const texto = `${nomeDoAutor(autor)} deu ${dado} de dano em ${alvo}${reducao}${textoDosQueSairam(caidos.nomes)}`
      // Tipos de habilidade F3: o gatilho de vida depois do dano livre (o mesmo ponto do golpe).
      const lembrados = lembrarDepoisDoDano(semCaidos)
      gravarCena(sceneKey, {
        ...comMudanca(atual, lembrados.turnos, { tipo: 'dano', texto, autor, tokenIds: [tokenId], reversao: { tipo: 'composta', partes: [...daFicha, ...rastreado.partes, ...caidos.partes, ...partesDosLembretes(lembrados)] } }),
        efeitos: comEfeitos(atual.efeitos, [{ tipo: 'dano', tokenId, valor: dado, saida: 'direto' }]),
      })
      // F2 (fatia B): o dano livre também pode levar a ficha a 0 (Recuperação Espantosa avisa o mestre).
      avisarQuemCaiu(sceneKey, autor)
      return true
    },

    darAcoesExtras: (sceneKey, cartaId, extras) => {
      const cena = cenaDe(sceneKey)
      const carta = cena?.turnos.cartas.find((candidata) => candidata.id === cartaId)
      if (cena === undefined || carta === undefined) return false
      const antes = cena.turnos.extras[cartaId] ?? null
      const limpas: AcoesExtras | null =
        extras === null ? null : { simples: contadorDeExtra(extras.simples), bonus: contadorDeExtra(extras.bonus), mov: contadorDeExtra(extras.mov), duracao: extras.duracao, rodada: cena.turnos.rodada }
      const valem = limpas !== null && limpas.simples + limpas.bonus + limpas.mov > 0 ? limpas : null
      if (antes === null && valem === null) return false
      const extrasNovas: Record<string, AcoesExtras> = { ...cena.turnos.extras }
      if (valem === null) delete extrasNovas[cartaId]
      else extrasNovas[cartaId] = valem
      const nome = nomeDaCarta(carta, mesaDoRpg().personagens)
      const quanto = valem?.duracao === 'sempre' ? 'em todas as vezes' : 'só nesta vez'
      const texto = valem === null ? `Mestre tirou as ações extras de ${nome}` : `Mestre: ${textoDasExtras(valem)} para ${nome} (${quanto})`
      gravarCena(sceneKey, comMudanca(cena, { ...cena.turnos, extras: extrasNovas }, { tipo: 'acoesExtras', texto, tokenIds: [carta.tokenId], reversao: { tipo: 'acoesExtras', cartaId, antes } }))
      return true
    },

    escolherArmas: (sceneKey, autor, personagemId, armas) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return false
      const tokenIds = [...new Set(cena.turnos.cartas.filter((carta) => carta.personagemId === personagemId).map((carta) => carta.tokenId))]
      const personagem = mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
      if (tokenIds.length === 0 || personagem === undefined) return false
      // Q8: troca quando quiser, sempre dentro do limite da ficha; só armas da aba Armas, sem repetir.
      const daFicha = armasDe(personagem)
      const limite = limiteDeArmas(personagem) ?? ARMAS_NA_BATALHA_MAX
      if (new Set(armas).size !== armas.length || armas.length > limite || !armas.every((id) => daFicha.some((arma) => arma.id === id))) return false
      const antes: CombateDoPersonagem | null = cena.turnos.combate?.[personagemId] ?? null
      const base = antes ?? combateVazio()
      if (base.armas !== null && base.armas.length === armas.length && base.armas.every((id, i) => armas[i] === id)) return true
      const nomes = armas.map((id) => daFicha.find((arma) => arma.id === id)?.nome ?? 'arma')
      const lista = nomes.length === 0 ? 'nenhuma arma' : nomes.length === 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1] ?? ''}`
      const depois: CombateDoPersonagem = { ...base, armas: [...armas] }
      const turnos: TurnosDaCena = { ...cena.turnos, combate: { ...(cena.turnos.combate ?? {}), [personagemId]: depois } }
      // `personagemIds` = o dono das armas: a linha das armas de NPC não sai ao jogador (as armas dele são segredo).
      gravarCena(sceneKey, comMudanca(cena, turnos, { tipo: 'acao', texto: `${personagem.nome} levou ${lista}`, autor, tokenIds, personagemIds: [personagemId], reversao: { tipo: 'combate', personagemId, antes, depois } }))
      return true
    },

    zerarCarga: (sceneKey, autor, personagemId) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return false
      const cartas = cena.turnos.cartas.filter((carta) => carta.personagemId === personagemId)
      const combate = cena.turnos.combate?.[personagemId]
      if (cartas.length === 0 || combate === undefined || combate.carga === 0) return false
      const antes = combate.carga
      const tokenIds = [...new Set(cartas.map((carta) => carta.tokenId))]
      const nome = nomeDaCarta(cartas[0], mesaDoRpg().personagens)
      const { turnos: turnosAntes } = cena
      // C2: concentrou NESTA vez e zerou = não fez nada: a ação do Concentrar volta e ele pode concentrar de novo.
      const daVez = cartaDaVez(turnosAntes)
      const mesmaVez = daVez !== null && daVez.personagemId === personagemId && combate.concentrouEm === chaveDaVez(turnosAntes.rodada, daVez.id)
      const { concentrouEm: _em, concentrouCom: _com, ...semAVez } = combate
      const depois: CombateDoPersonagem = mesmaVez ? { ...semAVez, carga: 0 } : { ...combate, carga: 0 }
      let turnos: TurnosDaCena = { ...turnosAntes, combate: { ...(turnosAntes.combate ?? {}), [personagemId]: depois } }
      // A reversão "combate" volta só o que mudou (a carga, a vez do Concentrar), por campo: nada que outra linha mexeu depois.
      const partes: Reversao[] = [{ tipo: 'combate', personagemId, antes: combate, depois }]
      const devolvida = mesmaVez ? combate.concentrouCom : undefined
      if (daVez !== null && devolvida !== undefined) {
        const gasto = turnosAntes.gastos[daVez.id] ?? GASTO_ZERO
        turnos = { ...turnos, gastos: { ...turnos.gastos, [daVez.id]: { ...gasto, [devolvida.acao]: Math.max(0, gasto[devolvida.acao] - 1) } } }
        partes.push({ tipo: 'acaoDevolvida', cartaId: daVez.id, rodada: turnosAntes.rodada, acao: devolvida.acao, linhaDoConcentrar: devolvida.linhaId })
      }
      const texto = `${nome} zerou a concentração (carga ${antes} → 0)${devolvida === undefined ? '' : ' · a ação do Concentrar voltou'}`
      // `personagemIds` = o dono: a carga de NPC não sai ao jogador (só o mestre e o dono a veem, `dadosDaFaixa`).
      gravarCena(sceneKey, comMudanca(cena, turnos, { tipo: 'acao', texto, autor, tokenIds, personagemIds: [personagemId], reversao: { tipo: 'composta', partes } }))
      return true
    },

    trocarPerfurante: (sceneKey, golpeId, perfurante, perfuracao) => {
      const cena = cenaDe(sceneKey)
      const golpe = cena?.turnos.golpes?.find((candidato) => candidato.id === golpeId)
      const lida = perfuracao === undefined ? undefined : perfuracaoValida(perfuracao)
      if (cena === undefined || golpe === undefined || lida === null) return false
      // 100 = o Perfurante inteiro, que é o golpe sem o campo (a mesma forma de `lancarGolpe`).
      const porcentagem = lida === undefined ? golpe.perfuracao : lida < PERFURACAO_MAX ? lida : undefined
      if (golpe.perfurante === perfurante && golpe.perfuracao === porcentagem) return false
      const { perfuracao: _antiga, ...semPorcentagem } = golpe
      const novo: GolpeDaBatalha = porcentagem === undefined ? { ...semPorcentagem, perfurante } : { ...semPorcentagem, perfurante, perfuracao: porcentagem }
      const registro = linhaAtualizada(cena.registro, golpe.linhaId, textosDoGolpe(novo, nomeDoTokenNa(cena.turnos, mesaDoRpg().personagens)), [])
      gravarCena(sceneKey, { ...cena, turnos: { ...cena.turnos, golpes: comGolpe(cena.turnos.golpes, novo) }, registro, turnosRev: cena.turnosRev + 1 })
      return true
    },
  }
  return { agirComACarta, agirComAjudaAceita, fecharGolpesSemResposta, tecnicaForaDaVez, acoes }
}

/** O que `criarGolpe` devolve. */
export type GolpeNaStore = ReturnType<typeof criarGolpe>

/** Kit magnético (registro): os motivos da reação com vantagem ou desvantagem no texto do alvo, a linha do golpe (sem repetir na 2ª rolagem). */
function comMotivosDaReacao(golpe: GolpeDaBatalha, tokenId: string, motivos: readonly string[]): GolpeDaBatalha {
  if (motivos.length === 0) return golpe
  return {
    ...golpe,
    alvos: golpe.alvos.map((alvo) => {
      if (alvo.tokenId !== tokenId) return alvo
      const novos = motivos.filter((motivo) => alvo.disputa?.includes(motivo) !== true)
      return novos.length === 0 ? alvo : { ...alvo, disputa: [alvo.disputa ?? '', ...novos].filter((texto) => texto !== '').join('; ') }
    }),
  }
}
