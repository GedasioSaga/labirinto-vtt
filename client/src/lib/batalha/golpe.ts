import { motivoDoOcultoParaJogador, NOME_DO_OCULTO, nomeNaBatalha, ocultoNaBatalha } from '../habilidadeOculta'
import { motivoForaDoPermitido } from './foraDaVez'
import { acaoDoConcentrar, acaoDoGolpe, gastarAcao, MOTIVO_DO_OVERLOAD_USADO, motivoDaTecnica, motivoDoAtacar, motivoDoConcentrar, usaOAtaqueExtra } from './acoes'
import { chaveDaVez, NOME_DO_GOLPE_MAX, PERFURACAO_MAX, type AlvoDoGolpe, type CombateDoPersonagem, type GolpeDaBatalha, type PedidoDeAcao, type PedidoDeAlvo, type SaidaDaReacao } from './combate'
import { idDoCartaoDoItem, vagaQueNarra } from './itemNaBatalha'
import { comAMantida } from './custoPorTurno'
import { varianteDoPedido } from './escolhaEEvolucao'
import { armaSoDeEfeito, CAMPO_DO_DANO, formulaUsaBala } from './formula'
import { balaDaArma, balaDoPedido, categoriaAtira, motivoDaArmaNaMao, tecnicaPorId, RECARGA_A_MAIS, type LeituraDoCusto } from './leituraDaFicha'
import { aoAcertarDoGolpe, juntarEfeitos } from './aoAcertarDoItem'
import { respostasDasSubidas, type GastoDoAcumulador } from './acumuladorNaBatalha'
import { atacarCorpoACorpo, golpeDoBonus } from './bonusDoGolpe'
import { etiquetasDaFicha } from './etiquetas'
import { nomesDosSelos, retratoDoDono } from './requisitos/montar'
import { motivoDoPortao, portaoDosRequisitos, spPagoPeloAliado, type ResultadoDoPortao } from './requisitos/portao'
import { blocoDoCartao, motivoDoSoLigaPor } from './requisitos/partes'
import { ataqueComOSelo, bateDasRespostas, bateDoCartao, contaQuemOViuLutar, custoDaMarca, BALAS_DO_TIRO, balasParaAResposta, custoDaPergunta, motivoDoPrecoDaResposta, extraDeTodoGolpe, cartoesLigados, golpesSaoOverload, marcaDoCartao, marcaVaiNoGolpe, perfuracaoDasRespostas, selosDasRespostas, somaNosFisicos, somaCorpoACorpo, somaDasRespostas, gastaACarga, mantidaDe, mecanicaDoCartao, motivoDaRespostaVetada, motivoDoSeloPedido, motivoDoTetoDeDano, perfuranteDaMecanica, rotulosDasRespostas, seloDaBala, seloDaMecanica, semSeloPelaResposta, somaContraOSelo, moverDoGolpe } from './mecanicasAMao'
import { ladoReto } from './area'
import { cartaoMontado, formulaDoDanoDasPecas, pecasDoCartao, reacaoDasPecas, selosDasPecas, somaInteiraNaDivisao } from './mecanica/leitura'
import { lerMarca } from './marca'
import { danoFinal, danoQueChega, perfuracaoValida } from './reacao'
import { nomeDoSeloNaBatalha, seloPedidoValido } from './selos'
import { reacaoDoTipo, type ReacaoDoTipo } from './tiposDaHabilidade'
import { curaDoDanoDosSelos, motivoDoBloqueio, travaDoToken } from './condicoes'
import { MOTIVO_DA_PERGUNTA_DA_QUEDA } from './queda'
import { comAtaqueExtra, efeitosDasFormasLigadas, formaDaFicha, formaEhOverload, motivoDaForma, motivoDaFormaTravada, motivoDaOrdemDasPartes, motivoDoCustoDaForma, motivoDosUsosDaForma, subidaDeParte, motivoDoDescontrole } from './transformacao'
import type { GastoDaVez } from './turnos'
import type { GolpeLancado, ContextoDoGolpe, TecnicaPedida, IdsDaParte } from './doGolpe/tipos'
import { tiposDoGolpe } from './doGolpe/dano'
import { motivoDosSaltos, comOsSaltos } from './doGolpe/saltos'
import { bonusDeQuemAge, contextoDosRequisitosDoGolpe, custoEmSp, combateDe, armaDoPedido, ctxDoItem, contraDoPedido, nomeDaTecnicaDoPedido, acoesDaCarta, semCustoSeDeGraca, fichaDoToken, cartoesDoDono, ligadasDoGolpe, valorNaFichaDe } from './doGolpe/contexto'
import { motivoDoDanoDasPecas, motivoDaCuraSemConta, motivoDoAlvoDasPecas, type MultiplicadoresNoGolpe, reageSemDanoNoAtacar, comODanoDasPecas, multiplicadoresNoGolpe, furtivoNoAtacar, danoDaArmadilha } from './doGolpe/pecas'
import { motivoDoAlcance, cartaoDeAjuda, foraDaAreaNoPedido, grupoDoCartao, golpeForaDasCasas } from './doGolpe/mira'
import { tecnicaPedida, motivoDoAtacarComArmaMontada, comOPagoPeloAliado, motivoDoDivide, tecnicaDaArma } from './doGolpe/tecnicaPedida'
import { comDanoPelaVida, comDanoDividido, comSomaNoDano, semDanoNosAliados, danoSoNoLado, seloDaTecnicaNoGolpe, seloDaPecaNoGolpe, seloDoDiminui, comOsSelosNovos, balaDoGolpe, comOsSelosDoItem, custosDoGolpe, ajustesDoCusto, ajustesDoHpQueCusta } from './doGolpe/partesDoLancar'
import { MOTIVO_ARMA_NAO_EQUIPADA, motivoSemMunicaoDoPedido, motivoDosAlvos, motivoDoTetoDaArma, motivoDoAlvoProibido, motivoDasRespostasDoPedido, motivoDaLimpeza, motivoDoReviver, motivoDaAreaLonge, motivoDoMetal, motivoDaCuraSemFerido, tecnicaDeAjuda } from './doGolpe/motivos'
export { motivoDoTetoDaArma, MOTIVO_ARMA_NAO_EQUIPADA, motivoDoAlvoDePe, MOTIVO_SEM_METAL, MOTIVO_SEM_FERIDO } from './doGolpe/motivos'
export { EFEITO_DA_BALA_NO_REGISTRO_MAX, ajustesDoCusto } from './doGolpe/partesDoLancar'
export { alcanceDaMira } from './doGolpe/mira'
export type { AcaoDaMira, AlcanceDaMira } from './doGolpe/mira'
export { sugestaoParaNpc, danoSugeridoDoAtaque } from './doGolpe/npc'
export { acoesDaCarta, bonusDeQuemAge, contextoDosRequisitosDoGolpe, ctxDoItem, custoEmSp } from './doGolpe/contexto'
export { tiposDaCausaDoCartao, tiposDoGolpe } from './doGolpe/dano'
export { rolarReacao, resolverAlvo, passarSemDano, golpePendente } from './doGolpe/reacao'
export { comOsTrechosPublicos, textosComOsTrechos, textoDaRolagem, textoDaReacaoComTecnica, textoDoGolpe, textosDoGolpe } from './doGolpe/textos'
export type { ContextoDoGolpe, GolpeLancado, ContextoDaMesa, SugestaoDoNpc } from './doGolpe/tipos'

/**
 * O GOLPE, F2 (seção 3.5 de docs/planos/batalha-one-piece-f2-plano.md e
 * respostas Q2, Q4, Q6 e Q8): os reducers que a store chama para agir e
 * reagir. A store aplica os ajustes pela aventura, escreve a linha e solta os
 * efeitos; aqui só a regra.
 *
 * O dano de cada alvo no pedido é a BASE (o número do campo, editável); aqui
 * entram a concentração e a Surpresa (`danoQueChega`).
 *
 * Puro: sem store, sem rede. Ids e d20 entram por parâmetro.
 */

/** F2 (fatia C): quantos ids de parte a store manda além do 2º golpe (o Atacar da Aira com a Bênção usa 1). */
export const PARTES_SEGUINTES_MAX = 2

/** F2 (fatias B e C): as partes depois do 1º golpe, na ordem (a 2ª e as seguintes). */
export function partesSeguintes(lancado: GolpeLancado): { golpe: GolpeDaBatalha; resolvidos: readonly AlvoDoGolpe[] }[] {
  const segunda = lancado.segundo === undefined ? [] : [{ golpe: lancado.segundo, resolvidos: lancado.resolvidosDoSegundo ?? [] }]
  return [...segunda, ...(lancado.seguintes ?? [])]
}

/** O nome do golpe sem arma nem técnica: o mesmo da tira do Atacar (conserto de 09/11: o registro dizia "usa Ataque"). */
export const NOME_DO_ATAQUE = 'Mão nua'

/** Kit magnético (E2): o que o portão do pedido gasta dos acumuladores (com a escolha na hora); não passa = nada. */
export function gastosDeAcumuladorDoPortao(resultado: ResultadoDoPortao): GastoDoAcumulador[] {
  return resultado.tipo === 'passa' ? resultado.gastos.flatMap((gasto) => (gasto.recurso === 'acumulador' ? [{ acumulador: gasto.acumulador, n: gasto.n }] : [])) : []
}

/**
 * REQUISITOS C (§6): o portão dos requisitos do pedido, nos caminhos da técnica, do Atacar com arma,
 * do item (o cartão do item leva os requisitos da vaga) e do ligar a forma. O Evoluir passa pelo
 * `motivoDoEvoluir`. O mesmo no `podeAgir` (o motivo) e na store (os gastos e a nota da linha).
 */
export function portaoDoPedido(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): ResultadoDoPortao {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return { tipo: 'livre' }
  const autorEhMestre = ctx.autor.tipo === 'mestre'
  const alvos = 'alvos' in pedido ? pedido.alvos.map((alvo) => alvo.tokenId) : []
  const noPortao = (requisitos: unknown, custoEmSp: number | undefined): ResultadoDoPortao => {
    if (requisitos === undefined && (!('respostas' in pedido) || pedido.respostas === undefined)) return { tipo: 'livre' }
    const retrato = contextoDosRequisitosDoGolpe(ctx, alvos, custoEmSp)
    if (retrato === null) return { tipo: 'livre' }
    const respostas = 'respostas' in pedido ? pedido.respostas : undefined
    const forcar = 'forcarRequisitos' in pedido && pedido.forcarRequisitos === true
    const testes = ctx.testesDosRequisitos
    const ajudaDe = 'ajudaDe' in pedido ? pedido.ajudaDe : undefined
    const ajuda = ajudaDe === undefined ? {} : { ajudaDe, ...(ctx.ajudaAceita === true ? { ajudaAceita: true } : {}) }
    const doMestre = ctx.mestreDeixou === true ? { mestreDeixou: true } : {}
    return portaoDosRequisitos(requisitos, 'usar', retrato, { ...(respostas === undefined ? {} : { respostas }), forcar, ...(testes === undefined ? {} : { testes }), ...ajuda, ...doMestre }, autorEhMestre)
  }
  switch (pedido.tipo) {
    case 'habilidade': {
      const tecnica = tecnicaPedida(personagem, sistema, pedido, combateDe(ctx))
      if (tecnica === null) return { tipo: 'livre' }
      return noPortao(tecnica.cartao.requisitos, custoEmSp(tecnica.custo) && tecnica.custo.tipo === 'valor' ? tecnica.custo.valor : 0)
    }
    case 'atacar': {
      const arma = armaDoPedido(ctx, pedido.armaId)
      return arma === null || arma === undefined ? { tipo: 'livre' } : noPortao(arma.requisitos, undefined)
    }
    case 'transformar': {
      const forma = formaDaFicha(personagem, sistema, pedido.cartaoId)
      const daForma: ResultadoDoPortao = forma === null ? { tipo: 'livre' } : noPortao(forma.requisitos, undefined)
      // Bug de 28/11/2026: a subida pela técnica (a Fúria do Dragão, `pela`) também passa pelo portão dela: o que falta recusa e o gasto sai na linha.
      const pela = pedido.pela === undefined ? null : tecnicaPorId(personagem, sistema, pedido.pela)
      return pela === null ? daForma : juntarOsPortoes(daForma, noPortao(pela.cartao.requisitos, 0))
    }
    case 'item': {
      const uso = ctxDoItem(ctx, pedido)
      return typeof uso === 'string' ? { tipo: 'livre' } : portaoDoPedido(uso.ctx, uso.uso.pedido)
    }
    default:
      return { tipo: 'livre' }
  }
}

/** Os dois portões de um pedido (a forma e a técnica que a liga): o primeiro que não passa manda; os dois passam = os gastos e as notas juntos. */
function juntarOsPortoes(primeiro: ResultadoDoPortao, segundo: ResultadoDoPortao): ResultadoDoPortao {
  if (primeiro.tipo === 'livre') return segundo
  if (primeiro.tipo !== 'passa' || segundo.tipo === 'livre') return primeiro
  if (segundo.tipo !== 'passa') return segundo
  const notas = [primeiro.nota, segundo.nota].filter((nota): nota is string => nota !== null)
  return { ...primeiro, gastos: [...primeiro.gastos, ...segundo.gastos], nota: notas.length === 0 ? null : notas.join(' ') }
}

/** Por que o pedido não vale, ou `null` (pode). Mesma regra no mestre e no jogador. */
export function podeAgir(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): string | null {
  const contra = contraDoPedido(ctx, pedido)
  if (contra === undefined) return 'Esse contra-ataque não existe mais'
  if (contra === null && ctx.turnos.vez !== ctx.carta.id) return 'Não é a vez desta carta'
  // L3 (FORA): a ação fora da vez com "só Atacar" ou "só a técnica X" recusa o resto (o Mover junto).
  const soIsto = contra === null ? null : motivoForaDoPermitido(contra, pedido, nomeDaTecnicaDoPedido(ctx, pedido))
  if (soIsto !== null) return soIsto
  // Conserto das fichas F1 (S4): Atordoado ou Paralisado só passa a vez (nada de agir, nem pelo contra-ataque guardado).
  const trava = travaDoToken(ctx.turnos.selos, ctx.carta.tokenId)
  if (trava !== null) return trava
  // A peça "De pé": quem caiu a 0 responde a pergunta antes de agir.
  if (ctx.carta.personagemId !== null && ctx.turnos.quedas?.[ctx.carta.personagemId]?.fase === 'pergunta') return MOTIVO_DA_PERGUNTA_DA_QUEDA
  // Fatia C7: o cartão oculto é só do mestre na batalha (o jogador nem o vê; o pedido dele é forjado).
  if (ctx.autor.tipo === 'jogador') {
    const oculto = motivoDoOcultoParaJogador(ctx.personagem, 'cartaoId' in pedido ? pedido.cartaoId : undefined)
    if (oculto !== null) return oculto
    // Transformações (M4, D7): com a forma no controle do mestre ou do robô, o dono não escolhe nada (nem o Desfazer).
    const descontrole = motivoDoDescontrole(ctx.personagem, ctx.sistema)
    if (descontrole !== null) return descontrole
  }
  // O contra-ataque é fora da vez (Q6): a ação da vez não conta.
  const acoes = contra === null ? acoesDaCarta(ctx) : null
  const combate = combateDe(ctx)
  switch (pedido.tipo) {
    case 'concentrar':
      if (ctx.carta.personagemId === null || acoes === null) return 'Só um personagem concentra na vez dele'
      return motivoDoConcentrar(combate, acoes, chaveDaVez(ctx.turnos.rodada, ctx.carta.id))
    case 'mover':
      // Rework das condições (D10): "Não pode se mover" (o Enraizado) tira o Mover do contra-ataque; o mestre ainda arrasta a ficha no mapa.
      return motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'naoMove')
    // F3 (fatia T): Ativar gasta a ação escolhida; Desfazer é ação livre (só precisa estar ligada).
    case 'transformar': {
      const { personagem, sistema } = ctx
      if (personagem === null || sistema === null) return 'Ficha sem personagem não se transforma'
      const cartao = formaDaFicha(personagem, sistema, pedido.cartaoId)
      if (cartao === null) return 'Forma não encontrada na ficha'
      if (personagem.cartoesAtivos.includes(pedido.cartaoId)) return 'A forma já está ativa'
      // REQUISITOS D (I2): "Só liga com o Grito": o Ativar da tira não liga; a técnica listada liga (`pela`, posto pela store).
      const pela = pedido.pela === undefined ? null : tecnicaPorId(personagem, sistema, pedido.pela)
      const soLiga = motivoDoSoLigaPor(blocoDoCartao(cartao), pela === null ? undefined : { id: pela.cartao.id, nome: pela.cartao.nome })
      if (soLiga !== null) return soLiga
      // F2 (fatia E, Forma Híbrida da Ryoko): as Partes ligam em ordem, uma por vez.
      const ordem = motivoDaOrdemDasPartes(personagem, sistema, cartao)
      if (ordem !== null) return ordem
      // REQUISITOS C: o "Para ligar" da forma, antes do Overload, dos usos, do custo e da ação.
      const paraLigar = motivoDoPortao(portaoDoPedido(ctx, pedido))
      if (paraLigar !== null) return paraLigar
      // Conserto das fichas F1: Overload (técnica ou forma) é UMA vez por batalha.
      // A forma montada é Overload pela peça Transformação, não pelo campo de texto (formaEhOverload cai no texto sem peça).
      if (formaEhOverload(cartao) && combate.overload) return MOTIVO_DO_OVERLOAD_USADO
      // R6: "Usos por batalha" (Ignição: 2) e a Ação "Livre" (liga sem gastar ação).
      const esgotada = motivoDosUsosDaForma(cartao, ctx.turnos.combate?.[personagem.id]?.usos)
      if (esgotada !== null) return esgotada
      // Conserto das fichas F1: forma que custa mais que o máximo (A Caçada Começa: 200 SP com máximo 120) fica bloqueada.
      const cara = motivoDoCustoDaForma(cartao, personagem, sistema)
      if (cara !== null) return cara
      // Rework das condições (D10): "Só ação simples" (o Confuso) não liga forma com a Completa nem com a Bônus.
      const soSimplesNaForma = pedido.acao === 'completa' || pedido.acao === 'bonus' ? motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'soSimples') : null
      if (soSimplesNaForma !== null) return soSimplesNaForma
      // S4: a ação é a que quem se transforma escolheu na hora; "livre" não gasta.
      return pedido.acao === 'livre' ? null : motivoDaForma({ ligada: false }, pedido.acao, acoes)
    }
    case 'destransformar': {
      const { personagem, sistema } = ctx
      if (personagem === null || sistema === null) return 'Ficha sem personagem não se transforma'
      if (!personagem.cartoesAtivos.includes(pedido.cartaoId)) return 'A forma não está ativa'
      // Transformações (M1, D12): a forma "não deixa desligar antes do fim da batalha" recusa o Desfazer (o host, o menu e o robô).
      const ligada = formaDaFicha(personagem, sistema, pedido.cartaoId)
      return ligada === null ? null : motivoDaFormaTravada(ligada, ligada.nome)
    }
    case 'atacar': {
      const arma = armaDoPedido(ctx, pedido.armaId)
      if (arma === undefined) return MOTIVO_ARMA_NAO_EQUIPADA
      // ITENS REFEITOS, E6a: a arma de pente atira só com bala no pente e fora da espera da recarga.
      // E6b: o arremesso só sai com um na mão (a pilha com algum, o boomerang de volta).
      // Antes da bala do pedido: o pente zerado perde a bala, e o pedido de antes (a mesma bala) ouviria "Bala não encontrada".
      // Etapa Armas (migração das habilidades): e os usos por combate da arma do item (o contador em `combate.usos` da arma).
      const doPente = arma === null ? null : motivoDaArmaNaMao(arma, combate.recargas[arma.id] ?? 0, combate.usos[arma.id] ?? 0)
      if (doPente !== null) return doPente
      if (pedido.balaId !== undefined && (arma === null || balaDaArma(arma, pedido.balaId) === null)) return 'Bala não encontrada na arma'
      // MUNIÇÃO (decisão do mestre de 16/11: "Bloqueia o tiro"): a bala ligada à mochila com 0 não atira, aqui e no host.
      const semMunicao = motivoSemMunicaoDoPedido(arma, pedido.balaId)
      if (semMunicao !== null) return semMunicao
      const motivo = motivoDosAlvos(ctx, pedido.alvos, 1) ?? motivoDoTetoDaArma(arma, pedido.alvos.length) ?? motivoDoAlvoProibido(ctx, pedido, false) ?? motivoDasRespostasDoPedido(ctx, null, pedido.respostas, null)
      if (motivo !== null) return motivo
      // REQUISITOS C: os requisitos da arma (cinza com motivo; o mestre força), antes dos usos, do custo e da ação.
      const daArma = arma === null ? null : motivoDoPortao(portaoDoPedido(ctx, pedido))
      if (daArma !== null) return daArma
      // Construtor C8: a arma montada (o Boomerang) segue as peças: usos da batalha, custo, ação, dano e alvos.
      // R6: depois de um Atacar na vez, o ataque adicional da forma (Ignição) cabe sem a Simples.
      const daRegra = arma !== null && cartaoMontado(arma) ? motivoDoAtacarComArmaMontada(ctx, pedido, arma, combate, acoes) : acoes === null ? null : motivoDoAtacar(acoes)
      // Fase C do alcance: por último, para a confirmação do "usar mesmo assim" só aparecer quando o resto já vale.
      // A Mão nua (o alvo colado de `ALCANCE_DESARMADO`) ainda não é conferida: a Arena e o treino atacam de longe sem a mira.
      // L8c: os saltos escolhidos só na arma montada com "quem usa escolhe" (a mesma conferência da técnica).
      return daRegra ?? motivoDosSaltos(ctx, arma !== null && cartaoMontado(arma) ? arma : null, pedido) ?? (arma === null ? null : motivoDoAlcance(ctx, arma, 'armas', pedido))
    }
    case 'habilidade': {
      const { personagem, sistema } = ctx
      if (personagem === null || sistema === null) return 'Ficha sem personagem não usa habilidade'
      // Rework das condições (D10): "Não pode usar técnica" (o Silenciado) deixa só o golpe comum e o item (o item virado técnica passa).
      const semTecnica = pedido.cartaoId.startsWith(idDoCartaoDoItem('')) ? null : motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'naoTecnica')
      if (semTecnica !== null) return semTecnica
      const lida = tecnicaPedida(personagem, sistema, pedido, combate)
      if (lida === null) return 'Técnica não encontrada na ficha'
      // REQUISITOS E: o portão uma vez só; o SP que o aliado paga sai do custo de quem pede.
      const doPortao = portaoDoPedido(ctx, pedido)
      const tecnica = semCustoSeDeGraca(comOPagoPeloAliado(lida, spPagoPeloAliado(doPortao)), contra)
      // Tipos de habilidade F4: a opção dos chips da mira tem de ser opção desta técnica.
      if (pedido.variante !== undefined && varianteDoPedido(tecnica.cartao, pedido.variante) === null) return 'Opção não encontrada na técnica'
      // F2 (fatia A): com respostas, as perguntas na hora da mecânica à mão (`mecanicasAMao.ts`) todas respondidas, e só elas.
      // Sem respostas a técnica segue como antes, até a mira de cada ficha perguntar (fatias seguintes da F2).
      // F2 (fatia C): mais as perguntas de todo golpe do dono (o Electro da Aira) e o SP que o "sim" cobra, somado ao da técnica.
      // Rework das habilidades (PLANO.md D4): pelo cartão, a técnica montada pergunta as dela (a Pergunta na hora, o "Marcar?").
      const respostas = motivoDasRespostasDoPedido(ctx, tecnica.cartao, pedido.respostas, tecnica.custo)
      if (respostas !== null) return respostas
      if (tecnica.acao === null) return 'Escolha a ação da técnica'
      // Rework das condições (D10): "Só ação simples" (o Confuso): sem a técnica de Completa nem de Bônus.
      const soSimples = tecnica.acao === 'completa' || tecnica.acao === 'bonus' ? motivoDoBloqueio(ctx.turnos.selos, ctx.carta.tokenId, 'soSimples') : null
      if (soSimples !== null) return soSimples
      if (tecnica.custo.tipo === 'pergunta') return 'Confirme o custo'
      const arma = armaDoPedido(ctx, pedido.armaId)
      if (arma === undefined) return MOTIVO_ARMA_NAO_EQUIPADA
      // F2 (revisão da fatia E, Desenhar o alvo com a Bala de Prata): a bala só na técnica cuja fórmula diz "Dano da Bala", e da arma dela.
      // Construtor C1: no cartão montado, a fórmula é a da peça (o campo Dano é só descrição).
      const formulaDoDano = formulaDoDanoDasPecas(tecnica.cartao) ?? tecnica.cartao.campos[CAMPO_DO_DANO] ?? ''
      if (pedido.balaId !== undefined && (arma === null || !formulaUsaBala(formulaDoDano) || balaDaArma(arma, pedido.balaId) === null)) return 'Bala não encontrada na arma'
      const semMunicao = motivoSemMunicaoDoPedido(arma, pedido.balaId)
      if (semMunicao !== null) return semMunicao
      // L10e (PCU): as balas a mais da resposta saem da bala do tiro, junto com a dele; sem bala, não há o que gastar.
      const balasDaResposta = custoDaPergunta(tecnica.cartao, pedido.respostas).balas
      const balaDoTiro = pedido.balaId !== undefined && arma !== null ? balaDaArma(arma, pedido.balaId) : null
      const semBalas = balasDaResposta === 0 ? null : motivoDoPrecoDaResposta({ recurso: 'balas', valor: balasDaResposta }, { sp: null, hp: null, balas: balasParaAResposta(balaDoTiro === null ? [] : [balaDoTiro]) }, 0, 0)
      if (semBalas !== null) return semBalas
      // Construtor C1 (revisão, decisão 2): a mesma conta que `lancarGolpe` faz pelas peças, com a arma, a bala e os selos de quem usa.
      const balaDaFormula = pedido.balaId !== undefined && arma !== null ? balaDaArma(arma, pedido.balaId) : null
      const semConta = motivoDoDanoDasPecas(ctx, tecnica.cartao, { personagem, sistema, arma, bala: balaDaFormula, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(tecnica.cartao, arma, balaDaFormula)), acumuladores: combate.acumuladores })
      // REQUISITOS C: o portão dos requisitos entra no meio do motivo da técnica (depois da evolução, antes da recarga).
      const motivo = motivoDaTecnica(tecnica, personagem, sistema, combate, acoes, undefined, undefined, motivoDoPortao(doPortao))
      // F2 (fatia D, Imbuir Fogo): a resposta que a forma ligada não deixa (fogo com a Ignição).
      const vetada = motivoDaRespostaVetada(tecnica.cartao, pedido.respostas, personagem.cartoesAtivos)
      // F2 (fatia C, A Luz do Sol): o teto de alvos que tomam dano ("em um inimigo"); os aliados marcados só levam o selo.
      const alvosPersonagemIds = pedido.alvos.map((alvo) => ctx.personagemDoToken(alvo.tokenId))
      // F2 (fatia E, Fúria do Dragão): sobe de Parte só com a forma dela ligada e uma Parte acima.
      const subida = subidaDeParte(personagem, sistema, tecnica.cartao.id)
      // F2 (fatia F, Florescer): só em quem tem a redoma da Orquídea.
      const selosDosAlvos = pedido.alvos.map((alvo) => (ctx.turnos.selos ?? []).filter((selo) => selo.tokenId === alvo.tokenId).map((selo) => selo.nome))
      // Kit magnético (lacuna 4): ou a etiqueta (a ficha do alvo e os itens equipados dela).
      const etiquetasDosAlvos = pedido.alvos.map((alvo) => etiquetasDaFicha(fichaDoToken(ctx, alvo.tokenId)))
      return (
        motivo ??
        vetada ??
        (subida !== null && 'motivo' in subida ? subida.motivo : null) ??
        motivoDosAlvos(ctx, pedido.alvos, 0) ??
        motivoDoAlvoProibido(ctx, pedido, cartaoDeAjuda(tecnica.cartao), mecanicaDoCartao(tecnica.cartao)?.area !== undefined) ??
        semConta ??
        motivoDaCuraSemConta(ctx, tecnica.cartao, personagem, sistema, gastaACarga(tecnica.cartao) ? combate.carga : 0) ??
        motivoDaLimpeza(ctx, tecnica.cartao, pedido.alvos) ??
        motivoDoAlvoDasPecas(ctx, tecnica.cartao, pedido.alvos) ??
        motivoDoTetoDeDano(tecnica.cartao, tecnica.cartao.nome.trim() || 'A técnica', alvosPersonagemIds, ctx.aliados ?? new Set<string>()) ??
        motivoDoDivide(tecnica.cartao, pedido.alvos.length) ??
        motivoDoSeloPedido(tecnica.cartao, selosDosAlvos, etiquetasDosAlvos) ??
        motivoDoReviver(ctx, mecanicaDoCartao(tecnica.cartao), pedido.alvos) ??
        motivoDaAreaLonge(ctx, mecanicaDoCartao(tecnica.cartao), pedido) ??
        motivoDoMetal(ctx, mecanicaDoCartao(tecnica.cartao), pedido.ponto) ??
        motivoDaCuraSemFerido(ctx, tecnica.cartao, pedido.alvos, pedido.selo !== undefined && pedido.selo !== null) ??
        motivoDosSaltos(ctx, tecnica.cartao, pedido) ??
        // Fase C do alcance: por último, como no Atacar.
        motivoDoAlcance(ctx, tecnica.cartao, grupoDoCartao(tecnica.cartao.id), pedido)
      )
    }
    // Fase 8: o item da mochila de quem age, virado técnica montada (sem custo); a regra é a da técnica, palavra por palavra.
    case 'item': {
      // ITENS REFEITOS, E6b (decisão 12): o consumível sem efeito sempre "sai": não gasta nada, o mestre narra (a store só registra).
      if (ctx.personagem !== null && vagaQueNarra(ctx.personagem.mochila, pedido.vagaId) !== null) return null
      const uso = ctxDoItem(ctx, pedido)
      return typeof uso === 'string' ? uso : podeAgir(uso.ctx, uso.uso.pedido)
    }
  }
}

/**
 * O combate depois de usar a técnica: recarga, usos, Overload. O mesmo no
 * golpe e na reação com técnica. `custo` (o pago): SP acima de 0 marca
 * `gastouSp` (sem o +10 SP no começo da próxima vez).
 */
export function depoisDaTecnica(combate: CombateDoPersonagem, tecnica: Pick<TecnicaPedida, 'cartao' | 'tempo' | 'overload'> & { custo?: LeituraDoCusto }): CombateDoPersonagem {
  const { id } = tecnica.cartao
  let novo = combate
  if (tecnica.custo !== undefined && custoEmSp(tecnica.custo) && combate.gastouSp !== true) novo = { ...novo, gastouSp: true }
  // F2 (revisão da fatia D): a técnica mantida (Giro, Campo) liga e fica sem recarga; a recarga começa quando ela para (`pararAMantida`).
  const mantida = mantidaDe(tecnica.cartao)
  if (mantida !== null) novo = comAMantida(novo, id)
  // P1: Tempo N bloqueia N vezes do dono; a recarga desce no começo da vez, então guarda N + 1. Pedido do dono (30/11/2026):
  // a mantida com "a espera começa ao usar" marca aqui também, a cada uso (e `pararAMantida` não a recomeça).
  if ((mantida === null || mantida.esperaAoUsar === true) && tecnica.tempo.tipo === 'recarga') novo = { ...novo, recargas: { ...novo.recargas, [id]: tecnica.tempo.turnos + RECARGA_A_MAIS } }
  // Frente A (25/11/2026): o item que a técnica gasta sai da mochila de verdade (`gastarConsumivelNaMesa`); os usos contam só o limite.
  if (tecnica.tempo.tipo === 'usos') novo = { ...novo, usos: { ...novo.usos, [id]: (novo.usos[id] ?? 0) + 1 } }
  if (tecnica.overload) novo = { ...novo, overload: true }
  return novo
}

// O motivo mora em `acoes.ts` (a tira Transformação também o usa); segue exportado daqui.
export { MOTIVO_DO_OVERLOAD_USADO }

/**
 * Os alvos do golpe: o dano que chega e se reagem. Sem reação (Surpresa,
 * Overload, sem dano, Buff) já saem resolvidos. Debuff reage mesmo sem dano
 * (`reacaoDoTipo`): o selo só pega se acertar. Overload: só reage quem tem
 * outra Overload de reação disponível (`reageAOverload`). Surpresa (F2,
 * revisão da fatia E): só quem tem técnica que vale contra ela (`reageASurpresa`).
 * F2b (Aparência Inofensiva): a Surpresa é por alvo (`surpresaEm`).
 */
function alvosDoGolpe(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[], carga: number, surpresaEm: (tokenId: string) => boolean, overload: boolean, reacao: ReacaoDoTipo, pecas?: MultiplicadoresNoGolpe): AlvoDoGolpe[] {
  return alvos.map((pedido): AlvoDoGolpe => {
    const surpresa = surpresaEm(pedido.tokenId)
    // Construtor C1: a técnica montada pode não multiplicar a Surpresa e soma os extras e a divisão (a ordem é a de `danoQueChega`).
    const multiplica = surpresa && pecas?.surpresa !== false
    // Laboratório L4 (SOS): os extras com "só se" conferidos NESTE alvo, e o "soma +N" na base antes de multiplicar.
    const noAlvo = pecas?.noAlvo?.(pedido.tokenId) ?? { extras: [], soma: 0 }
    const somado = (pecas?.soma ?? 0) + noAlvo.soma
    const extras = pecas === undefined ? undefined : { extras: [...pecas.extras, ...noAlvo.extras], dividirPor: pecas.dividirPor }
    const dano = pedido.dano === null ? null : danoQueChega(pedido.dano + somado, carga, multiplica, extras)
    // F2 (fatia B): Overload em alvo perto de quem rebate (Aplauso) também espera, pela pergunta a ela.
    const porPerto = overload && ctx.quemRebatePor !== undefined ? ctx.quemRebatePor(pedido.tokenId) : []
    const overloadDeixa = !overload || ctx.reageAOverload?.(pedido.tokenId) === true || porPerto.length > 0
    // F2 (revisão da fatia E): a Surpresa espera só quem tem técnica que vale contra ela (Recuperação de forças da Ryoko).
    const surpresaDeixa = !surpresa || ctx.reageASurpresa?.(pedido.tokenId) === true
    // F2 (fatia A, resposta da Saga): golpe que chega com 0 de dano é golpe sem dano, sem reação (o Debuff, "sempre", ainda reage pelo selo).
    const podeReagir = surpresaDeixa && overloadDeixa && (reacao === 'sempre' || (reacao === 'comDano' && dano !== null && dano > 0)) && ctx.semReacao?.(pedido.tokenId) !== true
    const alvo: AlvoDoGolpe = { tokenId: pedido.tokenId, personagemId: ctx.personagemDoToken(pedido.tokenId) ?? null, dano, podeReagir }
    if (podeReagir) return porPerto.length === 0 ? alvo : { ...alvo, porPerto }
    const saida: SaidaDaReacao = 'semReacao'
    return { ...alvo, saida, danoFinal: dano === null ? 0 : danoFinal(dano, saida) }
  })
}

export function lancarGolpe(ctx: ContextoDoGolpe, daMira: PedidoDeAcao, ids: IdsDaParte & { segundo?: IdsDaParte; seguintes?: readonly IdsDaParte[] }): GolpeLancado {
  const contra = contraDoPedido(ctx, daMira) ?? null
  const combate = combateDe(ctx)
  const gastoAtual = ctx.turnos.gastos[ctx.carta.id] ?? { simples: 0, movimento: 0, bonus: 0, blocos: 0 }
  const vazio: GolpeLancado = { golpe: null, resolvidos: [], gasto: null, combate: null, custo: [], contraUsado: contra, acao: null, cargaUsada: 0 }
  // F3: Ativar e Desfazer a forma não lançam golpe (a regra deles mora em `transformacao.ts`).
  if (daMira.tipo === 'mover' || daMira.tipo === 'transformar' || daMira.tipo === 'destransformar') return vazio
  // Fase 8: o item lança a técnica dele, pela ficha com o cartão do item (o gasto da pilha é da store, como a munição).
  if (daMira.tipo === 'item') {
    const uso = ctxDoItem(ctx, daMira)
    return typeof uso === 'string' ? vazio : lancarGolpe(uso.ctx, uso.uso.pedido, ids)
  }
  if (daMira.tipo === 'concentrar') {
    const acao = acaoDoConcentrar(acoesDaCarta(ctx), combate.carga)
    // Até `CARGA_MAX` (3): o Concentrar com carga 3 já sai apagado em `podeAgir`.
    const cargaNova: CombateDoPersonagem['carga'] = combate.carga === 0 ? 1 : combate.carga === 1 ? 2 : 3
    // C2: guarda a ação gasta e a linha, para o Zerar na mesma vez devolvê-la. A 3ª carga é livre (C1): nada a devolver.
    const { concentrouCom: _velha, ...semAVelha } = combate
    const concentrado: CombateDoPersonagem = { ...semAVelha, carga: cargaNova, concentrouEm: chaveDaVez(ctx.turnos.rodada, ctx.carta.id) }
    if (acao !== 'livre') concentrado.concentrouCom = { acao, linhaId: ids.linha }
    return { ...vazio, gasto: acao === 'livre' ? null : gastarAcao(gastoAtual, acao), combate: concentrado, acao }
  }
  // B34: na área confirmada fora do alcance, quem está fora dela sai do golpe inteiro (dano, condição, divisão e reação) de uma vez.
  const foraDaArea = foraDaAreaNoPedido(ctx, daMira)
  const pedido = foraDaArea.length === 0 ? daMira : { ...daMira, alvos: daMira.alvos.filter((alvo) => !foraDaArea.includes(alvo.tokenId)) }
  const { personagem, sistema } = ctx
  const arma = armaDoPedido(ctx, pedido.armaId) ?? null
  // Construtor C8: o Atacar com a arma montada (o Boomerang) vira a "técnica" do golpe: dano, selo, custo e usos pelas peças.
  const daArma = pedido.tipo === 'atacar' && arma !== null && personagem !== null && sistema !== null && cartaoMontado(arma) ? tecnicaDaArma(personagem, sistema, arma) : null
  const pedida = pedido.tipo === 'habilidade' && personagem !== null && sistema !== null ? tecnicaPedida(personagem, sistema, pedido, combate) : null
  // REQUISITOS E: o G1 aceito paga o custo de quem pede (o SP sai do aliado; nada passa para quem pede).
  const tecnica = pedida === null ? daArma : comOPagoPeloAliado(pedida, pedido.ajudaDe === undefined ? 0 : spPagoPeloAliado(portaoDoPedido(ctx, pedido)))
  const acaoBase = pedido.tipo === 'atacar' ? (daArma?.acao ?? 'simples') : tecnica?.acao
  const acao = acaoBase === undefined || acaoBase === null || acaoBase === 'passiva' ? null : acaoDoGolpe(acaoBase, combate.carga)
  // F2b (A Caçada Começa): com a forma ligada, todo golpe do dono é Overload (não dá para desviar; só outra Overload defende).
  const overload = (tecnica?.overload ?? false) || (personagem !== null && golpesSaoOverload(cartoesLigados(personagem)))
  // F2 (fatia B): a mecânica à mão da técnica (`mecanicasAMao.ts`): o perfurante, o selo, as respostas, a 2ª parte, o HP que custa.
  // Construtor C1: o cartão montado dá a linha das peças no lugar da da tabela (tudo ou nada).
  const mecanica = tecnica === null ? null : mecanicaDoCartao(tecnica.cartao)
  const montada = tecnica !== null && cartaoMontado(tecnica.cartao)
  const pecas = tecnica === null ? null : pecasDoCartao(tecnica.cartao)
  // F2 (fatia C): a dança da Aira não pede reação (a defesa é o teste); a Luz do Sol não dá dano nos aliados marcados.
  // Construtor C1: na técnica montada, quem reage sai das peças (o teste e o selo), não do Tipo escrito.
  // F2 (fatia C): o Atacar melhorado (Aira com um aliado abençoado): a soma no dano de cada alvo, o selo no acerto e os golpes a mais. O contra-ataque fica de fora.
  const cartoes = cartoesDoDono(personagem)
  // ITENS REFEITOS, E6c: o "Ao acertar" da arma equipada e da bala do tiro (mais abaixo); a bala entra também nos fatos do golpe.
  // Bug de 28/11/2026: a técnica que atira com a bala do pente ("Dano da Bala") leva o "Ao acertar" da bala (o da arma fica no Atacar).
  const balaDoTiro = arma === null ? null : pedido.tipo === 'atacar' ? balaDoPedido(arma, pedido.balaId) : pedido.balaId !== undefined ? balaDaArma(arma, pedido.balaId) : null
  // Rework das habilidades (D7): a técnica "Ligar e manter" ligada do dono (o Imbuir pergunta em todo golpe dele).
  // Kit magnético (lacuna 14): os fatos do golpe (o Atacar com a arma montada é Atacar); o Imbuir só vale no golpe do "Vale em".
  // Kit magnético (E2): os mesmos fatos (com a bala) vão no golpe, para o "só em" da subida e do gatilho no acerto.
  const fatosDoGolpe = golpeDoBonus(pedido.tipo === 'atacar' ? null : (tecnica?.cartao ?? null), arma, balaDoTiro)
  const ligadas = ligadasDoGolpe(ctx, fatosDoGolpe)
  const melhorado = pedido.tipo === 'atacar' && contra === null ? ataqueComOSelo(cartoes, ctx.turnos.selos, ctx.carta.tokenId) : null
  // Construtor C8: a arma de texto com "Nada" no Soma no ataque (só de efeito) não dá dano, venha o número que vier;
  // o alvo reage só quando o golpe leva selo (o da mira ou o do Atacar melhorado). A arma montada segue as peças.
  const soDeEfeito = pedido.tipo === 'atacar' && daArma === null && arma !== null && !cartaoMontado(arma) && armaSoDeEfeito(arma)
  const comSelo = melhorado !== null || (pedido.selo !== undefined && seloPedidoValido(pedido.selo, sistema) !== null)
  // Sem selo, 'comDano' com o dano nulo = ninguém reage (a mira diz "Sem dano: o alvo não reage").
  // Migração das habilidades (rodada 3): o ataque do item com "o alvo reage mesmo sem dano" deixa reagir ao Atacar de dano 0
  // (o Boomerang que atordoa): a esquiva evita o "Ao acertar" (`reageSemDanoNoAtacar`).
  const reageSemDano = reageSemDanoNoAtacar(pedido, daArma, arma)
  const reacaoDoTexto: ReacaoDoTipo = (soDeEfeito && comSelo) || reageSemDano ? 'sempre' : reacaoDoTipo(tecnica?.tipo ?? null)
  const reacao: ReacaoDoTipo = mecanica?.semReacao === true ? 'nunca' : pecas !== null ? reacaoDasPecas(pecas) : reacaoDoTexto
  // F2 (fatia C): o que vale em todo golpe do dono (o Electro da Aira: +20 de dano, -10 SP), pela resposta.
  // Rework das habilidades (D3 e D7): mais o elemento do Imbuir escolhido (dano, SP, desvantagem e a condição no acerto).
  const deTodoGolpe = extraDeTodoGolpe(cartoes, pedido.respostas, ligadas)
  const somaDoAtaque = melhorado === null || personagem === null || sistema === null ? 0 : Math.max(0, Math.floor(valorNaFichaDe(personagem, sistema)(melhorado.soma) ?? 0))
  const respostas = pedido.tipo === 'habilidade' ? pedido.respostas : undefined
  // F2 (fatia E, Força Aumentada do Ogro): +20 no Atacar corpo a corpo e nas técnicas corpo a corpo que não escrevem o +20.
  // Construtor C8: o Atacar com a arma montada continua Atacar (a regra da raça olha a arma, não a técnica).
  // Rework das habilidades (D3 e D4): a raça montada (pelo cartão) e o "+N nos golpes físicos": o Atacar e a técnica que bate Impacto,
  // Cortante ou Perfurante (o tipo que a resposta der vence o gravado).
  const daTecnicaNaRaca = pedido.tipo === 'atacar' ? null : (tecnica?.cartao ?? null)
  const bate = daTecnicaNaRaca === null ? null : (bateDasRespostas(daTecnicaNaRaca, respostas) ?? bateDoCartao(daTecnicaNaRaca))
  // L4 (SOS 1): a raça com "Enquanto" confere o estado de agora de quem bate.
  const donoDaRaca = personagem === null ? null : retratoDoDono(personagem, sistema, ctx.turnos.combate?.[personagem.id], nomesDosSelos(ctx.turnos.selos, ctx.carta.tokenId), ctx.turnos)
  const daRaca = pedido.tipo === 'atacar' || tecnica !== null ? somaCorpoACorpo(cartoes, daTecnicaNaRaca, atacarCorpoACorpo(arma), donoDaRaca) + somaNosFisicos(cartoes, daTecnicaNaRaca, bate, donoDaRaca) : 0
  // F2b (Imbuir Fogo do Siegfried): o +10 da resposta soma por cima da fórmula (a da arma escolhida), em cada alvo.
  const doFogo = tecnica === null ? 0 : somaDasRespostas(tecnica.cartao, respostas)
  // ITENS REFEITOS, E6c: o Dano extra que conta soma em cada alvo (o igual ao dano de cima já ficou de fora, decisão 14),
  // e as condições e o empurrão vão no golpe para a store.
  const efeitosDoItem = arma === null || soDeEfeito ? null : pedido.tipo === 'atacar' ? juntarEfeitos(arma.aoAcertar, balaDoTiro?.aoAcertar) : balaDoTiro?.aoAcertar === undefined ? null : juntarEfeitos(balaDoTiro.aoAcertar)
  const soma = somaDoAtaque + deTodoGolpe.dano + daRaca + doFogo + (efeitosDoItem?.danoExtra ?? 0)
  // Construtor C1 (decisão 2): na técnica montada, a base do jogador sai das peças, com a arma, a bala e o bônus dos selos de quem usa.
  const balaDaFormula = pedido.balaId !== undefined && arma !== null ? balaDaArma(arma, pedido.balaId) : null
  // L8 (ARM): com a armadilha na zona, o dano da técnica é dela (quem pisa toma); o golpe não o tira na hora.
  const daArmadilha = montada && mecanica?.zona?.armadilha !== undefined
  const daTela = soDeEfeito || daArmadilha
    ? pedido.alvos.map((alvo) => ({ ...alvo, dano: null }))
    : tecnica === null || !montada || personagem === null || sistema === null
      ? pedido.alvos
      : comODanoDasPecas(ctx, tecnica.cartao, { personagem, sistema, arma, bala: balaDaFormula, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(tecnica.cartao, arma, balaDaFormula), gastosDeAcumuladorDoPortao(portaoDoPedido(ctx, pedido))), acumuladores: combateDe(ctx).acumuladores }, pedido.alvos, pedido.respostas)
  // F2 (fatia D, Explosão): o dano "% da vida do alvo" sai da vida de cada alvo. L4 (FOR): e o "Vida que falta do alvo", o "SP do alvo"...
  const pelaVida = tecnica === null || personagem === null || sistema === null ? daTela : comDanoPelaVida(ctx, tecnica.cartao, { personagem, sistema, arma, acumuladores: combateDe(ctx).acumuladores }, respostas, daTela)
  // F2 (fatia F, Lua Incandescente): a base dividida entre os marcados, para baixo (71 em 3 = 23 em cada).
  // Construtor C1: na técnica montada a divisão vem depois dos multiplicadores, dentro de `danoQueChega` (`multiplicadoresNoGolpe`).
  // Migração das habilidades (M1): a montada com as somas inteiras divide aqui, como a linha à mão (e não de novo lá).
  const pedidosDoDano = mecanica?.divide === undefined || (montada && !somaInteiraNaDivisao(pecas)) ? pelaVida : comDanoDividido(pelaVida, mecanica.divide.teto)
  const somadosSemLado = mecanica?.seloSoNosAliados === true ? comSomaNoDano(semDanoNosAliados(ctx, pedidosDoDano), soma) : comSomaNoDano(pedidosDoDano, soma)
  // L4 (EMQ): o dano só no lado que a técnica montada diz (a Luz Sagrada: nos inimigos; o aliado da área só cura).
  const somados = mecanica?.danoSoEm === undefined ? somadosSemLado : danoSoNoLado(ctx, somadosSemLado, mecanica.danoSoEm)
  // F2 (fatia F, Melodia): +20 em cada alvo que o dono analisou (o selo da passiva dele na opção principal).
  const pedidos = somados.map((alvo) => {
    // P11 (migração das habilidades, R2): com os cartões do dono, a passiva montada também soma.
    const contra = alvo.dano === null ? 0 : somaContraOSelo(ctx.turnos.selos, alvo.tokenId, ctx.carta.personagemId, cartoes)
    return contra === 0 || alvo.dano === null ? alvo : { ...alvo, dano: alvo.dano + contra }
  })
  // F2 (revisão da fatia D, Campo): a técnica que dá carga por vez não gasta a guardada (nem a usa).
  const gasta = gastaACarga(tecnica?.cartao ?? null)
  const carga = gasta ? combate.carga : 0
  // F2b (Aparência Inofensiva): com o "Sim", Surpresa também em cada alvo que ainda não viu o dono lutar (o contra-ataque nunca é Surpresa).
  const viram = new Set(combate.viramLutar ?? [])
  const inofensiva = deTodoGolpe.surpresaEmQuemNaoViu !== null && contra === null
  const surpresaEm = (tokenId: string): boolean => pedido.surpresa || (inofensiva && !viram.has(tokenId))
  const surpresosPelaAparencia = inofensiva && !pedido.surpresa && pedidos.some((alvo) => !viram.has(alvo.tokenId))
  // Etapa Armas: no Atacar com a arma do item (não a montada), o golpe furtivo dela multiplica o dano em cada alvo com Surpresa.
  const multiplicadores = multiplicadoresNoGolpe(ctx, pecas, pedidos.length) ?? furtivoNoAtacar(pedido.tipo === 'atacar' && daArma === null ? arma : null, surpresaEm)
  const alvos = alvosDoGolpe(ctx, pedidos, carga, surpresaEm, overload, reacao, multiplicadores)
  const golpe: GolpeDaBatalha = {
    id: ids.golpe,
    linhaId: ids.linha,
    cartaId: ctx.carta.id,
    rodada: ctx.turnos.rodada,
    atacanteTokenId: ctx.carta.tokenId,
    atacantePersonagemId: ctx.carta.personagemId,
    autor: ctx.autor,
    // Fatia C7: a técnica oculta aparece como "???" para todos, até o mestre revelar (ou ela revelar ao usar).
    nome: (tecnica === null ? '' : nomeNaBatalha(personagem, tecnica.cartao, '')) || arma?.nome.trim() || NOME_DO_ATAQUE,
    surpresa: pedido.surpresa,
    overload,
    // F2 (fatia D, Projeção Letal): o perfurante pela resposta ("cortante ou perfurante?") vence o fixo da tabela e o da mira.
    perfurante: (tecnica === null ? null : perfuranteDaMecanica(tecnica.cartao, respostas)) ?? pedido.perfurante,
    alvos,
  }
  // Rework das condições (risco 3, E3): os tipos do dano (como bate, o que causa, o elemento do Imbuir); sem tipo = qualquer.
  // O Atacar lê a arma montada (como ela bate e o que causa); a técnica, as peças dela e a resposta da Pergunta na hora.
  // L8f (B9b (h)): o que o golpe causa sai da mecânica crua do cartão (a arma no Atacar; a técnica, ou o item virado técnica).
  const cartaoDosTipos = pedido.tipo === 'atacar' ? arma : (tecnica?.cartao ?? null)
  const tipos = tiposDoGolpe(pedido.tipo === 'atacar' ? (arma === null ? null : bateDoCartao(arma)) : bate, cartaoDosTipos, deTodoGolpe.rotulos)
  if (tipos.length > 0) golpe.tipos = tipos
  // A porcentagem só vai quando é parcial: 100 é o Perfurante de sempre (golpe sem o campo).
  // Construtor C1: na técnica montada a perfuração do texto da ficha não vale; fase 5 (B13): vale a das peças.
  // Rework das habilidades (D3): a perfuração em % da resposta da Pergunta na hora vence a das peças.
  const perfuracaoDaResposta = tecnica === null ? null : perfuracaoDasRespostas(tecnica.cartao, respostas)
  const perfuracao = montada ? (perfuracaoDaResposta ?? mecanica?.perfuracao ?? null) : perfuracaoValida(pedido.perfuracao)
  if (perfuracao !== null && perfuracao < PERFURACAO_MAX) golpe.perfuracao = perfuracao
  if (pedido.contraDe !== undefined) golpe.contraDe = pedido.contraDe
  // Fase C do alcance: confirmado e de fato fora das casas acesas, a linha do registro diz "(fora do alcance)".
  if (pedido.foraDoAlcance === true) {
    const cartaoDoAlcance = pedido.tipo === 'habilidade' ? (tecnica?.cartao ?? null) : arma
    const grupo = pedido.tipo === 'habilidade' ? grupoDoCartao(pedido.cartaoId) : 'armas'
    if (cartaoDoAlcance !== null && golpeForaDasCasas(ctx, cartaoDoAlcance, grupo, pedido) === true) golpe.foraDoAlcance = true
  }
  if (foraDaArea.length > 0) golpe.foraDaArea = foraDaArea
  // Fase ED4: a técnica do golpe, para o "+N se acertar" do acumulador (o rastro da store lê no acerto).
  if (tecnica !== null && pedido.tipo === 'habilidade') golpe.tecnicaId = tecnica.cartao.id
  // Kit magnético (E2): os fatos do golpe (corpo a corpo, etiquetas da arma e da bala), só do host: o "só em" do acumulador e do gatilho.
  // Fatia C7: o golpe fica à vista de todos; nos fatos guardados a técnica oculta vai como "???" (o id segue casando o filtro).
  const fatosGuardados = fatosDoGolpe.tecnica !== null && tecnica !== null && ocultoNaBatalha(personagem, tecnica.cartao) ? { ...fatosDoGolpe, tecnica: { ...fatosDoGolpe.tecnica, nome: NOME_DO_OCULTO } } : fatosDoGolpe
  // L4 (ACU): as respostas de quem usa às perguntas das subidas do acumulador (o rastro da store confere no acerto).
  const respostasDoAcumulador = respostasDasSubidas(pedido.respostas)
  golpe.fatos = respostasDoAcumulador === undefined ? fatosGuardados : { ...fatosGuardados, respostas: respostasDoAcumulador }
  // R1: a técnica que marca ao acertar (Desenhar o Alvo) e a arma que atira (o acerto lembra a passiva de marca).
  if (tecnica !== null && sistema !== null && lerMarca(tecnica.cartao, sistema)?.tipo === 'aoAcertar') golpe.marca = tecnica.cartao.id
  // F3 (Q6): o selo marcado na mira vai junto; pega em cada alvo que o golpe acerta (a store aplica).
  // Com a marca, o selo não vai: a mira de antes (ou de um jogador sem a versão nova) mandava o do Tipo Debuff, e o alvo ficava marcado duas vezes.
  const selo = pedido.selo === undefined || golpe.marca !== undefined ? null : seloPedidoValido(pedido.selo, sistema)
  if (selo !== null) golpe.selo = tecnica === null ? selo : seloDaTecnicaNoGolpe(selo, tecnica)
  // F2 (fatia B): o selo da tabela vence o da mira (leitura de texto); a técnica de selo só por resposta sai sem ele quando a resposta não pede.
  if (tecnica !== null && golpe.marca === undefined) {
    const daMecanica = seloDaMecanica(tecnica.cartao, respostas, personagem === null || sistema === null ? undefined : valorNaFichaDe(personagem, sistema))
    // Construtor C1: a natureza escrita na peça vence a do Tipo; sem selo na peça, o golpe sai sem selo (o da mira é leitura de texto).
    if (daMecanica !== null) golpe.selo = montada && daMecanica.natureza !== undefined ? { ...seloDaTecnicaNoGolpe(daMecanica, tecnica), natureza: daMecanica.natureza } : seloDaTecnicaNoGolpe(daMecanica, tecnica)
    else if (montada || semSeloPelaResposta(tecnica.cartao, respostas)) delete golpe.selo
    // Fase 5: na montada os selos saem das peças com a ficha de quem usa (o número por fórmula: "Força + Espírito * 0,2").
    if (pecas !== null && personagem !== null && sistema !== null) {
      const selosDaPeca = selosDasPecas(pecas, valorNaFichaDe(personagem, sistema))
      const noGolpe = selosDaPeca.noAlvo.map((selo) => seloDaPecaNoGolpe(selo, tecnica))
      const [primeiro, ...outros] = noGolpe
      if (primeiro !== undefined) golpe.selo = primeiro
      if (outros.length > 0) golpe.selosAMais = outros
      if (selosDaPeca.emQuemUsa !== null) golpe.seloEmQuemUsa = seloDaPecaNoGolpe(selosDaPeca.emQuemUsa, tecnica)
    }
  }
  // Rework das habilidades (PLANO.md E3): as peças novas da técnica montada, lidas da linha (`MecanicaAMao`): a condição de cada
  // resposta da Pergunta na hora e o tipo que ela dá ao golpe (sai o selo do tipo de antes), e o Diminui atributo.
  if (tecnica !== null && montada) {
    const dasRespostas = selosDasRespostas(tecnica.cartao, respostas)
    const doDiminui = mecanica?.diminui === undefined ? [] : [seloDoDiminui(mecanica.diminui.selo)]
    const novos = [...dasRespostas.poe, ...doDiminui].map((selo) => seloDaPecaNoGolpe(selo, tecnica))
    if (novos.length > 0 || dasRespostas.tira !== null) comOsSelosNovos(golpe, novos, dasRespostas.tira)
    // Kit magnético (E3): o Mover da técnica (o efeito, o Impacto com casas), trocado pela resposta da Pergunta que puxa ou empurra.
    const mover = moverDoGolpe(tecnica.cartao, respostas)
    // L7 (MOV): a casa escolhida e o centro do Vórtice são o centro da área do pedido (a casa ou a ficha).
    const doPedido = pedido.tipo === 'habilidade' && (mover?.ate === 'casa' || mover?.de === 'centro') ? { ...(pedido.ponto === undefined ? {} : { ponto: pedido.ponto }), ...(pedido.centroId === undefined ? {} : { centroId: pedido.centroId }) } : {}
    if (mover !== undefined) golpe.mover = { ...mover, ...doPedido }
    // Kit magnético (E4): a Zona no chão nasce quando o golpe sai (a store), no centro e na direção do pedido.
    const zona = mecanica?.zona
    if (zona !== undefined && pedido.tipo === 'habilidade') golpe.zona = { ...zona, ...(pedido.ponto === undefined ? {} : { ponto: pedido.ponto }), ...(pedido.centroId === undefined ? {} : { centroId: pedido.centroId }), ...(pedido.direcao === undefined ? {} : { direcao: zona.forma.tipo === 'linha' && zona.forma.diagonal === true ? pedido.direcao : ladoReto(pedido.direcao) }) }
    // L8 (ARM): o dano da armadilha é a base das peças com a ficha de quem pôs (sem alvo ainda: sem as somas de cada alvo).
    const armadilha = golpe.zona?.armadilha
    if (golpe.zona !== undefined && armadilha !== undefined) {
      const formula = personagem === null || sistema === null ? null : { personagem, sistema, arma, bala: balaDaFormula, bonusDaBatalha: bonusDeQuemAge(ctx, golpeDoBonus(tecnica.cartao, arma, balaDaFormula), gastosDeAcumuladorDoPortao(portaoDoPedido(ctx, pedido))), acumuladores: combateDe(ctx).acumuladores }
      golpe.zona = { ...golpe.zona, armadilha: { ...armadilha, dano: danoDaArmadilha(tecnica.cartao, formula, daMira.alvos) } }
    }
  }
  // F2 (fatia C): quem bate com a Bênção de uma Raposa recupera parte do dano (o selo de agora); a carga vai junto para a CD da disputa.
  // Fase 5: o roubo de vida da peça (`dreno`) soma na mesma conta; vale o maior, como os selos.
  const cura = Math.max(curaDoDanoDosSelos(ctx.turnos.selos, ctx.carta.tokenId), mecanica?.curaDoDano ?? 0)
  if (cura > 0) golpe.curaDoDano = cura
  // L3 (FORA): o "Age fora da vez" da técnica; a store dá a ação (e recusa a cadeia: o golpe fora da vez não gera outro).
  if (mecanica?.foraDaVez !== undefined) golpe.foraDaVez = mecanica.foraDaVez
  if (carga > 0) golpe.carga = carga
  if (melhorado !== null) {
    golpe.selo = melhorado.selo
    golpe.variante = 'com a Bênção'
  }
  // Rework das habilidades (D3, o Imbuir): a condição do elemento escolhido pega no acerto, no Atacar também (depois do selo
  // da Bênção, para não sumir debaixo dele); o cartão do Imbuir já vai no selo.
  if (deTodoGolpe.selos.length > 0) comOsSelosNovos(golpe, deTodoGolpe.selos, null)
  // F2 (revisão da fatia E): a bala vem também na técnica que diz "Dano da Bala" (Desenhar o alvo).
  // MUNIÇÃO: no Atacar com a arma que exige munição, sem bala escolhida vai a primeira que a mochila tem (o tiro do jogador).
  const bala = arma === null ? null : pedido.tipo === 'atacar' ? balaDoPedido(arma, pedido.balaId) : pedido.balaId !== undefined ? balaDaArma(arma, pedido.balaId) : null
  if (bala !== null) golpe.bala = balaDoGolpe(bala)
  // F2 (fatia E, Bala de Prata): o selo da bala ("Ferido por prata") pega em quem o tiro acerta, à parte do selo
  // da mira, do da técnica e da marca (revisão da fatia E: no Desenhar o alvo a marca não o apaga mais). 25/11: qualquer bala de prata.
  // E6c: a bala do pente é um item do Acervo, e o "Ao acertar" dele manda (o palpite pelo nome "prata" fica só para a bala de texto).
  const seloDoTiro = bala === null || bala.municao?.pente === true ? null : seloDaBala(bala)
  if (seloDoTiro !== null) golpe.seloDaBala = seloDoTiro
  const doItem = efeitosDoItem === null || arma === null ? null : aoAcertarDoGolpe(efeitosDoItem, balaDoTiro?.aoAcertar !== undefined ? balaDoTiro.nome : arma.nome)
  if (doItem !== null) golpe.aoAcertar = doItem
  // Pedido de 27/11/2026 ("os itens conseguem dar e diminuir status?"): o Muda atributo e o Diminui atributo da arma e da bala
  // viram os selos da técnica montada (no alvo acertado, em quem usa e a queda), com a fórmula na ficha de quem bate.
  if (efeitosDoItem !== null && arma !== null) {
    const fontes = [...(pedido.tipo === 'atacar' ? [arma] : []), ...(balaDoTiro === null ? [] : [balaDoTiro])]
    comOsSelosDoItem(golpe, fontes, personagem === null || sistema === null ? undefined : valorNaFichaDe(personagem, sistema))
  }
  // F2 (fatia E, vantagem de Ogro): a resposta "sim" faz os alvos reagirem com desvantagem.
  if (deTodoGolpe.desvantagemNoAlvo) golpe.reacaoComDesvantagem = true
  // F2 (fatia F, Golpe Baixo): o selo que quem usa ganha ao usar ("+8 em reação" por 2 turnos); a store o põe nele.
  if (mecanica?.seloEmQuemUsa !== undefined && golpe.seloEmQuemUsa === undefined) golpe.seloEmQuemUsa = mecanica.seloEmQuemUsa
  // Fatia C7 (revisão): o selo fica no token, à vista de todos; o que leva o nome da técnica oculta sai como "???".
  if (tecnica !== null && ocultoNaBatalha(personagem, tecnica.cartao)) {
    if (golpe.selo !== undefined) golpe.selo = { ...golpe.selo, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, golpe.selo.nome) }
    if (golpe.selosAMais !== undefined) golpe.selosAMais = golpe.selosAMais.map((selo) => ({ ...selo, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, selo.nome) }))
    if (golpe.seloEmQuemUsa !== undefined) golpe.seloEmQuemUsa = { ...golpe.seloEmQuemUsa, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, golpe.seloEmQuemUsa.nome) }
  }
  // R1: a arma que atira (o acerto lembra a passiva de marca).
  if (arma !== null && categoriaAtira(arma.categoria)) golpe.armaQueAtira = true
  // Rework das habilidades (D10, a peça Marca): a técnica montada marca pelo "quando" da peça (sempre, só no tiro, ou com o "Sim"
  // do "Marcar?"); depois dos selos, para os da técnica irem juntos (a marca de texto, a do R1, é que tira o da mira).
  const marcaDaPeca = tecnica === null || !montada ? null : marcaDoCartao(tecnica.cartao)
  if (tecnica !== null && marcaDaPeca !== null && marcaVaiNoGolpe(marcaDaPeca, respostas, golpe.armaQueAtira === true)) golpe.marca = tecnica.cartao.id
  // Tipos de habilidade F4: a opção escolhida e o uso evoluído vão para o registro ("Medicina (Cirugia)").
  if (tecnica !== null && pedido.tipo === 'habilidade') {
    const variante = pedido.variante === undefined ? null : varianteDoPedido(tecnica.cartao, pedido.variante)
    // F2 (fatia B): as respostas de opção também vão ao registro ("Grande Chifre (3 quadrados, Bateu na parede? Sim)").
    // Rework das habilidades (D4): pelo cartão, as respostas da técnica montada (a Pergunta na hora, o "Marcar?") também vão ao registro.
    const marcas = [variante?.rotulo ?? null, ...rotulosDasRespostas(tecnica.cartao, pedido.respostas)].filter((marca): marca is string => marca !== null)
    // Fatia C7: a opção escolhida também é do segredo.
    if (marcas.length > 0 && golpe.nome !== NOME_DO_OCULTO) golpe.variante = marcas.join(', ').slice(0, NOME_DO_GOLPE_MAX)
    if (tecnica.evoluida) golpe.evoluida = true
  }
  const rotulosDoDono = surpresosPelaAparencia && deTodoGolpe.surpresaEmQuemNaoViu !== null ? [...deTodoGolpe.rotulos, `Surpresa (${deTodoGolpe.surpresaEmQuemNaoViu})`] : deTodoGolpe.rotulos
  if (rotulosDoDono.length > 0) golpe.variante = [golpe.variante, ...rotulosDoDono].filter((marca): marca is string => marca !== undefined).join(', ').slice(0, NOME_DO_GOLPE_MAX)
  let combateNovo = tecnica === null ? combate : depoisDaTecnica(combate, tecnica)
  // Etapa Armas (migração das habilidades): o Atacar com a arma do item de "usos por combate" conta um uso (o contra-ataque também).
  if (pedido.tipo === 'atacar' && daArma === null && arma !== null && arma.usosPorCombate !== undefined) combateNovo = { ...combateNovo, usos: { ...combateNovo.usos, [arma.id]: (combateNovo.usos[arma.id] ?? 0) + 1 } }
  // F2b (Aparência Inofensiva, lei: "em quem nunca o viu lutar"): num golpe dele (com "Sim" ou "Não"), os alvos e todos
  // que estão na ordem agora o viram lutar; a Surpresa não vale mais neles. A carta do bando não é token: fica de fora.
  const presentes = ctx.turnos.cartas.filter((carta) => carta.bando === undefined && carta.tokenId !== ctx.carta.tokenId).map((carta) => carta.tokenId)
  const novosQueViram = contaQuemOViuLutar(cartoes) ? [...new Set([...pedido.alvos.map((alvo) => alvo.tokenId), ...presentes])].filter((tokenId) => !viram.has(tokenId)) : []
  if (novosQueViram.length > 0) combateNovo = { ...combateNovo, viramLutar: [...viram, ...novosQueViram] }
  if (gasta && combateNovo.carga !== 0) combateNovo = { ...combateNovo, carga: 0 }
  // Rework das habilidades (D10): o SP do "Sim" do "Marcar?" da técnica soma no de todo golpe (o Electro, o elemento do Imbuir).
  // L10 (PCU): e o preço das respostas da Pergunta na hora (o SP soma aqui; o HP, no custo em HP da técnica, abaixo).
  const daPergunta = pedido.tipo === 'habilidade' && tecnica !== null ? custoDaPergunta(tecnica.cartao, respostas) : { sp: 0, hp: 0, balas: 0 }
  const custoEmSp = deTodoGolpe.custoEmSp + (pedido.tipo === 'habilidade' && tecnica !== null ? custoDaMarca(tecnica.cartao, respostas) : 0) + daPergunta.sp
  // Conserto das fichas F1 (+10 SP por vez): o SP do Electro também conta como gasto.
  if (custoEmSp > 0 && combateNovo.gastouSp !== true) combateNovo = { ...combateNovo, gastouSp: true }
  // R6: o Atacar da vez marca o gasto (libera o ataque adicional da forma); o adicional não gasta a Simples e conta na rodada.
  const naVez = contra === null && pedido.tipo === 'atacar' ? acoesDaCarta(ctx) : null
  const extra = naVez !== null && usaOAtaqueExtra(naVez)
  // F2 (fatia D, Ignição): o adicional também conta nos da batalha (2 no total).
  if (extra) combateNovo = comAtaqueExtra(combateNovo, ctx.turnos.rodada, personagem === null || sistema === null ? undefined : efeitosDasFormasLigadas(personagem, sistema).adicionaisNaBatalha?.cartaoId)
  const gasto = contra !== null || acao === null || extra ? null : gastarAcao(gastoAtual, acao)
  // F2 (revisão da fatia F): todo golpe da vez marca que golpeou (a técnica livre devolve o gasto igual; a Doença das Trevas lê isto).
  const gastoDoGolpe: GastoDaVez | null = gasto === null ? null : pedido.tipo === 'atacar' ? { ...gasto, atacou: true, golpeou: true } : { ...gasto, golpeou: true }
  // L3 (FORA): a ação fora da vez "de graça" não cobra nada (o SP, o HP da técnica, o "Sim" do Marcar?).
  const custo = contra?.deGraca === true || personagem === null || sistema === null ? [] : [...custosDoGolpe(tecnica?.custo ?? null, custoEmSp).flatMap((parte) => ajustesDoCusto(personagem, sistema, parte)), ...ajustesDoHpQueCusta(personagem, sistema, mecanica, daPergunta.hp)]
  const lancado: GolpeLancado = {
    golpe,
    resolvidos: alvos.filter((alvo) => alvo.danoFinal !== undefined),
    gasto: gastoDoGolpe,
    combate: ctx.carta.personagemId === null || combateNovo === combate ? null : combateNovo,
    custo,
    contraUsado: contra,
    acao: contra !== null ? null : acao,
    cargaUsada: carga,
    ...(tecnica?.overload === true ? { gastaOOverload: true } : {}),
    ...(tecnicaDeAjuda(tecnica, pecas) ? { ajuda: true } : {}),
    // L10e (PCU): as balas da resposta saem junto com a do tiro; a ação "de graça" não cobra o preço da resposta.
    ...(bala !== null && arma !== null && bala.municao !== undefined ? { municao: { armaId: arma.id, balaId: bala.id, ...(daPergunta.balas > 0 && contra?.deGraca !== true ? { n: BALAS_DO_TIRO + daPergunta.balas } : {}) } } : {}),
  }
  // F2 (fatia C): o Atacar melhorado repete o golpe inteiro (mesmos alvos, mesmo dano e selo), cada parte com a própria reação.
  if (melhorado !== null) {
    const idsDasPartes = [ids.segundo, ...(ids.seguintes ?? [])].filter((daParte): daParte is IdsDaParte => daParte !== undefined).slice(0, melhorado.golpes - 1)
    const partes = idsDasPartes.map((daParte, indice) => {
      const alvosDaParte = alvosDoGolpe(ctx, pedidos, carga, surpresaEm, overload, reacao)
      const golpeDaParte: GolpeDaBatalha = { ...golpe, id: daParte.golpe, linhaId: daParte.linha, nome: `${golpe.nome} (${indice + 2}º golpe)`.slice(0, NOME_DO_GOLPE_MAX), alvos: alvosDaParte }
      return { golpe: golpeDaParte, resolvidos: alvosDaParte.filter((alvo) => alvo.danoFinal !== undefined) }
    })
    const [segunda, ...resto] = partes
    return segunda === undefined ? lancado : { ...lancado, segundo: segunda.golpe, resolvidosDoSegundo: segunda.resolvidos, seguintes: resto }
  }
  const parte = mecanica?.segundoGolpe
  if (parte === undefined || ids.segundo === undefined) return lancado
  // F2 (fatia B, Rapid Dash): a 2ª parte é outro golpe nos mesmos alvos, com a fração do dano base, o perfurante dela e outra reação.
  // Fase 5 (B17): na técnica montada a fração sai do dano das peças (a mira manda o do texto) e a reação é a das peças.
  const baseDaParte = montada ? pedidosDoDano : pedido.alvos
  const alvosDaParte = baseDaParte.map((alvo): PedidoDeAlvo => ({ ...alvo, dano: alvo.dano === null ? null : Math.floor(alvo.dano * parte.fracao) }))
  const reacaoDaParte = pecas !== null ? reacao : reacaoDoTipo(tecnica?.tipo ?? null)
  const { selo: _selo, marca: _marca, perfuracao: _perfuracao, bala: _bala, seloDaBala: _seloDaBala, selosAMais: _selosAMais, aoAcertar: _aoAcertar, mover: _mover, zona: _zona, ...semExtras } = golpe
  // L8 (SAL): o 2º golpe que salta vai para outros alvos, um golpe por salto, nas partes seguintes de sempre.
  if (parte.salta !== undefined) {
    const idsDosSaltos = [ids.segundo, ...(ids.seguintes ?? [])].filter((daParte): daParte is IdsDaParte => daParte !== undefined)
    return comOsSaltos(ctx, lancado, { ...semExtras, perfurante: parte.perfurante }, { fracao: parte.fracao, salta: parte.salta }, baseDaParte, idsDosSaltos, (pedidos) => alvosDoGolpe(ctx, pedidos, carga, surpresaEm, overload, reacaoDaParte), pedido.saltos)
  }
  const segundos = alvosDoGolpe(ctx, alvosDaParte, carga, surpresaEm, overload, reacaoDaParte)
  const segundo: GolpeDaBatalha = { ...semExtras, id: ids.segundo.golpe, linhaId: ids.segundo.linha, nome: `${golpe.nome} (2º golpe)`.slice(0, NOME_DO_GOLPE_MAX), perfurante: parte.perfurante, alvos: segundos }
  return { ...lancado, segundo, resolvidosDoSegundo: segundos.filter((alvo) => alvo.danoFinal !== undefined) }
}
