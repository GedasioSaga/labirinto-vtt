/**
 * Os motivos de recusa do golpe (o texto que o botão apagado mostra): os alvos, a cura sem ferido, o
 * reviver, a área longe, o metal, o escudo que segurou, a limpeza, as respostas, a munição e o teto da
 * arma. Saiu de `golpe.ts` no corte da Fase 3; a fachada reexporta os públicos, então importe de lá,
 * como sempre.
 */

import { type CartaoDaFicha, type Personagem, numeroDaFicha } from '../../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../../vidaDaFicha'
import { type PedidoDeAlvo, ALVOS_MAX, DANO_MAX, type PedidoDeAcao } from '../combate'
import { selosQueALimpezaTira, debuffsDoToken } from '../debuffs'
import { type ArmaDaFicha, balaDoPedido, motivoSemMunicao, recursoDoEscudo, type LeituraDoCusto, recursoDoCusto } from '../leituraDaFicha'
import { motivoDasRespostasDasSubidas } from '../acumuladorNaBatalha'
import { POLARIZADO, ETIQUETA_DO_METAL, etiquetasDaFicha } from '../etiquetas'
import { limpezaDe, mecanicaDoCartao, type MecanicaAMao, alvoTemOPedido, type ChaveDaMecanica, motivoDasRespostasDoGolpe, custoDaPergunta, motivoDoPrecoDaResposta, extraDeTodoGolpe, custoDaMarca } from '../mecanicasAMao'
import { type Casa, pegadaDaCasa, distanciaEntreFichas } from '../area'
import type { pecasDoCartao } from '../mecanica/leitura'
import type { RespostasDoPedido } from '../perguntaNaHora'
import { motivoDoNaoAlvo, motivoDoProvocado } from '../condicoes'
import { seguraDePe } from '../turnos'
import type { ContextoDoGolpe, TecnicaPedida } from './tipos'
import { vidaDoToken, nomeDoAlvo, fichaDoToken, mestreComNpc, aliadoDeQuemAge, motivoDeForaDaAjuda, cartoesDoDono, ligadasDoGolpe } from './contexto'
import { custosDoGolpe } from './partesDoLancar'

/**
 * Rodada 3 (28/11/2026): o Atacar com a arma do item marca até o "Alvos" do ataque dela (1 = um só), a mesma
 * frase da mira. `null` = cabe (ou a arma não diz: a de texto, a Mão nua).
 */
export function motivoDoTetoDaArma(arma: Pick<ArmaDaFicha, 'nome' | 'alvos'> | null, quantos: number): string | null {
  const teto = arma?.alvos
  if (arma === null || teto === undefined || quantos <= teto) return null
  const nome = arma.nome.trim() || 'A arma'
  return teto === 1 ? `${nome} acerta um alvo só.` : `${nome} acerta no máximo ${teto} alvos.`
}

/** A arma do pedido não está entre as equipadas (foi guardada, dada ou largada). */
export const MOTIVO_ARMA_NAO_EQUIPADA = 'A arma não está equipada'

/**
 * MUNIÇÃO: "Sem Balas de prata" quando a bala do pedido está ligada à mochila
 * e acabou; "Sem munição para Garrucha" quando a arma do Acervo exige munição
 * e a mochila não tem nenhuma das que ela aceita. `null` = pode atirar.
 */
export function motivoSemMunicaoDoPedido(arma: ArmaDaFicha | null, balaId: string | undefined): string | null {
  if (arma === null) return null
  const bala = balaDoPedido(arma, balaId)
  if (bala === null) return arma.exigeMunicao === true ? `Sem munição para ${arma.nome.trim() || 'a arma'}` : null
  return motivoSemMunicao(bala)
}

export function motivoDosAlvos(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[], minimo: number): string | null {
  if (alvos.length < minimo) return 'Escolha um alvo'
  if (alvos.length > ALVOS_MAX) return `No máximo ${ALVOS_MAX} alvos`
  if (new Set(alvos.map((alvo) => alvo.tokenId)).size !== alvos.length) return 'Alvo repetido'
  for (const alvo of alvos) {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    if (personagemId === undefined || personagemId === null) return 'O alvo precisa ser ficha com personagem'
    if (alvo.dano !== null && (!Number.isInteger(alvo.dano) || alvo.dano < 0 || alvo.dano > DANO_MAX)) return 'Dano inválido'
  }
  // Conserto das fichas F1 (bug 2): sem teto de golpes esperando aqui. A store fecha o mais velho como "Não reagiu" (`GOLPES_PENDENTES_MAX`).
  return null
}

/**
 * Rework das condições (D10, "Não pode ser alvo"): o golpe de alvo escolhido (sem centro de área) não pega quem tem
 * o bloqueio (o Invisível); a área pega e a ajuda (cura, buff) pode. Quem age em si mesmo também pode. `null` = pode.
 * LC item 1: o `alvoMas` da condição ("a área também não pega", "a ajuda também não") vale aqui. A área é a da técnica
 * (`temArea`, a forma em volta de quem usa) ou a do pedido (o centro escolhido). L6 do laboratório (PRO): quem age
 * provocado ("Só mira quem pôs") só mira quem o provocou no golpe de alvo escolhido que não é de ajuda ("Provocado: só
 * mira Bastião"); a área e a ajuda seguem livres (decisão do Claude, 30/11: o Provocar prende a mira, não a cura do aliado).
 * 0.6.39 (vazamento 4): só o mestre lê o nome; a recusa que vai ao jogador diz "quem pôs" (o da ficha é o de trabalho).
 */
export function motivoDoAlvoProibido(ctx: ContextoDoGolpe, pedido: { alvos: readonly PedidoDeAlvo[]; ponto?: { col: number; row: number }; centroId?: string }, ajuda: boolean, temArea = false): string | null {
  const area = temArea || pedido.ponto !== undefined || pedido.centroId !== undefined
  const nomeDe = (personagemId: string): string | null => (ctx.autor.tipo !== 'mestre' ? null : (ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome ?? null))
  for (const alvo of pedido.alvos) {
    if (alvo.tokenId === ctx.carta.tokenId) continue
    const motivo = motivoDoNaoAlvo(ctx.turnos.selos, alvo.tokenId, { area, ajuda }) ?? (area || ajuda ? null : motivoDoProvocado(ctx.turnos.selos, ctx.carta.tokenId, ctx.personagemDoToken(alvo.tokenId) ?? null, nomeDe))
    if (motivo !== null) return motivo
  }
  return null
}

/**
 * Conserto de 09/11/2026 (achado 5): a cura lançada só em quem está de vida
 * cheia gastava o custo e o uso sem curar ninguém. Recusa antes de cobrar,
 * quando a técnica não faria mais nada: sem selo no pedido, sem dano, e sem
 * debuff para tirar (a que limpa). Ficha sem vida conhecida não entra na
 * conta: na dúvida, a técnica sai.
 *
 * Fase final (10/11/2026): a lista de alvos VAZIA também não cura ninguém e
 * cobrava igual. A mira barra antes de mandar; a página que manda assim mesmo
 * é recusada aqui. Nenhuma técnica que cura ou limpa sai sem alvo de
 * propósito: as "sem alvo" da tabela (Armadilhar, Fúria do Dragão) não limpam
 * e saem no `limpeza === null`; passiva e forma não passam por aqui.
 */
export function motivoDaCuraSemFerido(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, alvos: readonly PedidoDeAlvo[], comSelo: boolean): string | null {
  const limpeza = limpezaDe(cartao)
  const recurso = recursoDeVida(ctx.sistema)
  // Fase 5: a cura de SP e o Escudo (a Barreira) não olham a vida: vale em quem está de vida cheia.
  // Fase 7 (o Elixir): com a segunda cura (o SP), a vida cheia não basta para dizer que nada mudaria.
  if (limpeza === null || recurso === null || comSelo || limpeza.recurso !== undefined || limpeza.tambem !== undefined) return null
  // Pedido de 07/12/2026 (a condição gasta pela técnica), estreitado na auditoria: só pula a recusa o efeito que faz algo
  // além da cura. O mover faz (o puxão no alvo de vida cheia, o passo até o metal sem alvo); a zona sozinha não: a cura
  // com zona num alvo de vida cheia gastava o custo sem curar ninguém, o que o conserto de 09/11 evitava.
  if (mecanicaDoCartao(cartao)?.mover !== undefined) return null
  if (alvos.length === 0) return MOTIVO_SEM_ALVO_NA_CURA
  let comEscudoGasto: { tokenId: string; personagem: Personagem } | null = null
  for (const alvo of alvos) {
    if (alvo.dano !== null && alvo.dano > 0) return null
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    const dele = typeof personagemId === 'string' ? ctx.personagens.find((candidato) => candidato.id === personagemId) : undefined
    const vida = dele === undefined ? null : vidaDoPersonagem(dele, recurso)
    if (vida === null || vida.atual < vida.maximo) return null
    // A limpeza com debuff no alvo, como sempre (o guarda das lutas do robô fixa isto), ou o "tirar pelo nome" com o
    // que tirar NESTE alvo (também a condição que o gatilho de uma passiva pôs, mesmo que não seja negativa).
    const tiraPeloNome = typeof limpeza.tira === 'object' && selosQueALimpezaTira(ctx.turnos.selos, alvo.tokenId, limpeza.tira).length > 0
    if (limpeza.soCura !== true && (debuffsDoToken(ctx.turnos.selos, alvo.tokenId).length > 0 || tiraPeloNome)) return null
    if (comEscudoGasto === null && dele !== undefined && escudoGasto(ctx, dele)) comEscudoGasto = { tokenId: alvo.tokenId, personagem: dele }
  }
  return comEscudoGasto === null ? MOTIVO_SEM_FERIDO : motivoDoEscudoQueSegurou(ctx, cartao, comEscudoGasto)
}

/** Fase 6 (H14): a recusa do reviver em quem está de pé; a mira diz a mesma frase. */
export function motivoDoAlvoDePe(nome: string): string {
  return `${nome} está de pé: reviver só vale em quem caiu (0 de vida)`
}

/**
 * Fase 6 (H14, decisão C18): o reviver só vale em quem está com 0 de vida
 * (lido da ficha agora, como a ordem dos turnos lê o caído). Sem alvo, ou um
 * alvo de pé: recusa antes de cobrar. Ficha sem vida conhecida também recusa:
 * não há o que reviver.
 */
export function motivoDoReviver(ctx: ContextoDoGolpe, linha: MecanicaAMao | null, alvos: readonly PedidoDeAlvo[]): string | null {
  if (linha?.reviver === undefined) return null
  if (alvos.length === 0) return 'Escolha quem caiu para reviver'
  // Quem está de pé com 0 de vida pela peça "De pé" (ou ainda na pergunta) não caiu: não há o que reviver.
  const dePe = alvos.find((alvo) => (vidaDoToken(ctx, alvo.tokenId)?.atual ?? 1) > 0 || seguraDePe(ctx.turnos.quedas, ctx.personagemDoToken(alvo.tokenId) ?? null))
  return dePe === undefined ? null : motivoDoAlvoDePe(nomeDoAlvo(ctx, dePe.tokenId))
}

/**
 * Fase 6: o centro da área longe é obrigatório (a granada pede a casa; "em volta de um alvo", a
 * ficha, que tem de estar no mapa). Sem mapa (`pegadaDoToken` ausente, a mesa do Testar) só o
 * centro é pedido. A distância e quem está na explosão são do `motivoDoAlcance`.
 */
export function motivoDaAreaLonge(ctx: ContextoDoGolpe, linha: MecanicaAMao | null, pedido: Extract<PedidoDeAcao, { tipo: 'habilidade' }>): string | null {
  const centro = linha?.area?.centro
  if (centro === 'ponto' && pedido.ponto === undefined) return 'Escolha a casa do centro da área'
  if (centro === 'alvo' && pedido.centroId === undefined) return 'Escolha a ficha do centro da área'
  if (centro !== 'alvo' || pedido.centroId === undefined || ctx.pegadaDoToken === undefined) return null
  return ctx.pegadaDoToken(pedido.centroId) === null ? 'A ficha do centro da área não está no mapa' : null
}

/** L7f (MOV): a recusa do "há metal ali?" (`motivoDoMetal`). */
export const MOTIVO_SEM_METAL = 'Não há metal ali: escolha uma casa com uma ficha Polarizada ou Metálica, ou um objeto Metálico (nela ou colada nela)'

/**
 * L7f (MOV, o "há metal ali?" do Passo de Tração): a casa escolhida tem, nela ou colada nela, uma ficha da luta (fora quem
 * usa) com o selo Polarizado ou a etiqueta Metálico (a ficha e os itens equipados, `alvoTemOPedido`). Recusa antes de cobrar.
 * Sem mapa (sem `pegadaDoToken`) ou sem a casa (o `motivoDaAreaLonge` pede) não confere: o mestre move.
 * L7h (fila nº 14e (a)): ou uma casa de objeto Metálico do mapa (`casasDeMetal`), nela ou colada nela.
 */
export function motivoDoMetal(ctx: ContextoDoGolpe, linha: MecanicaAMao | null, ponto: Casa | undefined): string | null {
  const pegadaDe = ctx.pegadaDoToken
  if (linha?.mover?.metal !== true || ponto === undefined || pegadaDe === undefined) return null
  const casa = pegadaDaCasa(ponto)
  if ((ctx.casasDeMetal?.() ?? []).some((objeto) => distanciaEntreFichas(casa, pegadaDaCasa(objeto)) <= 1)) return null
  const metal = { nome: POLARIZADO, etiqueta: ETIQUETA_DO_METAL }
  const temMetal = ctx.turnos.cartas.some((carta) => {
    if (carta.bando !== undefined || carta.tokenId === ctx.carta.tokenId) return false
    const ficha = pegadaDe(carta.tokenId)
    if (ficha === null || distanciaEntreFichas(casa, ficha) > 1) return false
    const selos = (ctx.turnos.selos ?? []).filter((selo) => selo.tokenId === carta.tokenId).map((selo) => selo.nome)
    return alvoTemOPedido(metal, selos, etiquetasDaFicha(fichaDoToken(ctx, carta.tokenId)))
  })
  return temMetal ? null : MOTIVO_SEM_METAL
}

/** A recusa da cura sem ninguém para curar; a mira diz a mesma frase antes de mandar. */
export const MOTIVO_SEM_FERIDO = 'Ninguém marcado está ferido'

/** A recusa da cura pedida sem alvo nenhum: a frase manda escolher (a mira diz a dela antes de mandar). */
const MOTIVO_SEM_ALVO_NA_CURA = 'Escolha quem vai receber'

/** U2: o Escudo do personagem está abaixo do cheio desta batalha (`ctx.escudoCheio`): ele apanhou e a vida ficou inteira. */
function escudoGasto(ctx: ContextoDoGolpe, personagem: Personagem): boolean {
  const escudo = ctx.sistema === null ? null : recursoDoEscudo(ctx.sistema)
  if (escudo === null || ctx.escudoCheio === undefined) return false
  return numeroDaFicha(personagem.recursos, escudo.id) < ctx.escudoCheio(personagem.id)
}

/**
 * U2 (decisão 2 do plano de 10/11: a cura segue só na vida, a frase diz o
 * porquê): a recusa da cura em quem levou o golpe no Escudo. O mestre lê o
 * nome do alvo; o jogador lê sem nome, como em `motivoDeForaDaAjuda`.
 */
function motivoDoEscudoQueSegurou(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, alvo: { tokenId: string; personagem: Personagem }): string {
  const nome = cartao.nome.trim() || 'A técnica'
  const fim = `o Escudo segurou o golpe. ${nome} cura só a vida.`
  if (ctx.autor.tipo !== 'mestre') return `${MOTIVO_SEM_FERIDO}: ${fim}`
  const doAlvo = ctx.turnos.cartas.find((carta) => carta.tokenId === alvo.tokenId)?.nome?.trim() || alvo.personagem.nome.trim() || 'O alvo'
  return `${doAlvo} não está ferido: ${fim}`
}

/**
 * Construtor C5 (revisão): a técnica é de ajuda? Na montada, pelas peças ("em
 * si" ou "nos aliados", como `reacaoDasPecas`); na de texto (ou montada torta),
 * pelo Tipo Buff, como `reacaoDoTipo`. O Atacar nunca é.
 */
export function tecnicaDeAjuda(tecnica: TecnicaPedida | null, pecas: ReturnType<typeof pecasDoCartao>): boolean {
  if (tecnica === null) return false
  if (pecas !== null) return pecas.alvo.quem === 'si' || pecas.alvo.quem === 'aliados'
  return tecnica.tipo === 'buff'
}

/**
 * F2 (fatia D, Revigorar: "nele ou num aliado"): a técnica que limpa só vale
 * em quem usa ou nos aliados dele na luta (`aliadoDeQuemAge`, U3). Ficha
 * sem personagem ou do outro lado recusa com o motivo.
 */
export function motivoDaLimpeza(ctx: ContextoDoGolpe, cartao: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>, alvos: readonly PedidoDeAlvo[]): string | null {
  const limpeza = limpezaDe(cartao)
  // L4 (EMQ): a montada que cura ou tira condições também no inimigo pega o lado de cada efeito (a store filtra alvo a alvo).
  if (limpeza === null || limpeza.ladoDaCura !== undefined || limpeza.ladoDoTira !== undefined) return null
  const deQuemUsa = ctx.carta.personagemId
  // Conserto de 09/11: o mestre com o NPC cura quem ele mirar (`mestreComNpc`).
  const juiz = mestreComNpc(ctx)
  const vale = (id: string | null | undefined): boolean => typeof id === 'string' && (juiz || id === deQuemUsa || aliadoDeQuemAge(ctx, id))
  const fora = alvos.find((alvo) => !vale(ctx.personagemDoToken(alvo.tokenId)))
  return fora === undefined ? null : motivoDeForaDaAjuda(ctx, cartao.nome.trim() || 'A técnica', fora.tokenId)
}

/**
 * F2 (fatia C): por que as respostas do golpe não valem (as da técnica e as
 * de todo golpe do dono), ou o SP que o extra cobra não cabe; `null` = valem.
 * Sem respostas, nada a conferir (a técnica segue como antes). O SP do extra
 * é conferido SOMADO ao custo da técnica (`custoDaTecnica`; `null` = Atacar),
 * como a cobrança junta os dois (`custosDoGolpe`): Electro (10) na Luz do Sol
 * (25) com 30 de SP recusa, em vez de passar e cobrar só os 30.
 */
export function motivoDasRespostasDoPedido(ctx: ContextoDoGolpe, cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined, custoDaTecnica: LeituraDoCusto | null): string | null {
  if (respostas === undefined) return null
  const cartoes = cartoesDoDono(ctx.personagem)
  // Rework das habilidades (D7): o "Imbuir?" da técnica ligada do dono também é conferido (e o SP do elemento entra na conta).
  const ligadas = ligadasDoGolpe(ctx)
  // L4 (ACU): as respostas às perguntas das subidas do acumulador ("acu.") são da ficha, não da técnica.
  const motivo = motivoDasRespostasDoGolpe(cartao, cartoes, respostas, ligadas) ?? motivoDasRespostasDasSubidas(ctx.personagem, respostas)
  if (motivo !== null || ctx.personagem === null || ctx.sistema === null) return motivo
  // L10 (PCU): o HP da resposta da Pergunta, somado ao da técnica, não pode derrubar quem usa (a mira a apaga).
  const daPergunta = custoDaPergunta(cartao, respostas)
  if (daPergunta.hp > 0) {
    const vida = recursoDeVida(ctx.sistema)
    const hpDaTecnica = (cartao === null ? null : mecanicaDoCartao(cartao))?.custoEmHp ?? 0
    const naoPaga = vida === null ? null : motivoDoPrecoDaResposta({ recurso: 'hp', valor: daPergunta.hp }, { sp: null, hp: numeroDaFicha(ctx.personagem.recursos, vida.id) }, 0, hpDaTecnica)
    if (naoPaga !== null) return naoPaga
  }
  // D10: o SP do "Sim" do "Marcar?" soma no do extra. L10 (PCU): e o das respostas da Pergunta.
  const custoEmSp = extraDeTodoGolpe(cartoes, respostas, ligadas).custoEmSp + custoDaMarca(cartao, respostas) + daPergunta.sp
  const sp = custoEmSp > 0 ? recursoDoCusto(ctx.sistema, 'sp') : null
  if (sp === null) return null
  const custa = custosDoGolpe(custoDaTecnica, custoEmSp).reduce((soma, parte) => (parte.tipo === 'valor' && parte.recurso === 'sp' ? soma + parte.valor : soma), 0)
  const tem = numeroDaFicha(ctx.personagem.recursos, sp.id)
  return tem < custa ? `SP insuficiente: custa ${custa}, você tem ${tem}` : null
}
