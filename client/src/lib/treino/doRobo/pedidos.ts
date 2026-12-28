/** O pedido que o robô manda à batalha: a técnica com o selo da mira, as respostas que cabem no recurso, a fórmula que dá mais e a bala, tirado de robo.ts na Fase 3 da arrumação. */
import { type TecnicaNoMenu } from '../../batalha/acoes'
import { type PedidoDeAcao, type PedidoDeAlvo, type SeloPedido } from '../../batalha/combate'
import { CAMPO_DO_DANO, formulaUsaBala } from '../../batalha/formula'
import { balaDaArma, balaDoPedido, motivoSemMunicao, type ArmaDaFicha, type BalaDaArma } from '../../batalha/leituraDaFicha'
import { danoDaTecnica } from '../../batalha/leituraDaTecnica'
import { lerMarca } from '../../batalha/marca'
import { cartaoMontado, formulaDoDanoDasPecas } from '../../batalha/mecanica/leitura'
import { balasParaAResposta, mecanicaDoCartao, perguntasComAsFormas, perguntasComOPreco, perguntasDoCartao, respostasDeMaisDano, respostasPadrao, type QueQuemUsaTem } from '../../batalha/mecanicasAMao'
import { seloPedidoValido } from '../../batalha/selos'
import { seloSugeridoDaTecnica } from '../../batalha/tiposDaHabilidade'
import { numeroDaFicha, type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { recursoDeVida, recursoDoCusto } from '../../vidaDaFicha'
import type { RespostasDoPedido } from '../../batalha/perguntaNaHora'
import { melhorBalaPor, type TecnicaDoRobo } from '../roboDosItens'
import { type OndeDaArea } from '../movimentoDoRobo'
import { type VezDoRobo } from './tipos'

/** B5: as respostas do golpe com a do "Imbuir?" (`VezDoRobo.imbuir`), quando há; sem ela, as de antes. */
export function comImbuir(respostas: RespostasDoPedido | undefined, imbuir: RespostasDoPedido | undefined): RespostasDoPedido | undefined {
  return imbuir === undefined ? respostas : { ...respostas, ...imbuir }
}

/** B7: a técnica (ou o item) com o centro e a direção da área; o Atacar e os outros pedidos não têm onde. */
export function comOnde(pedido: PedidoDeAcao, onde: OndeDaArea): PedidoDeAcao {
  return pedido.tipo === 'habilidade' || pedido.tipo === 'item' ? { ...pedido, ...onde } : pedido
}

/** B7: os tokens que o golpe marca (o Atacar, a técnica e o item). */
export function tokensDoPedido(pedido: PedidoDeAcao): string[] {
  return pedido.tipo === 'atacar' || pedido.tipo === 'habilidade' || pedido.tipo === 'item' ? pedido.alvos.map((alvo) => alvo.tokenId) : []
}

/**
 * O selo que a mira manda por padrão com a técnica: o sugerido, no formato
 * do fio (nome, turnos e mods; a natureza e o cartaoId o host tira da
 * técnica). A que marca ao acertar não leva, como no menu (`dadosDoMenu`):
 * a marca já é o efeito dela. O duelo (`duelo.ts`) recalcula com o mesmo.
 */
export function seloDaMira(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): SeloPedido | null {
  if (lerMarca(cartao, sistema)?.tipo === 'aoAcertar') return null
  const sugerido = seloSugeridoDaTecnica(cartao, sistema)
  return sugerido === null ? null : seloPedidoValido(sugerido, sistema)
}

/**
 * O pedido da técnica como a mira manda: o custo e a ação da ficha (`null`) e o selo que ela sugere. B10g ("Ficou da B10f"
 * (a)): `balaId` = a bala com que a técnica de "Dano da Bala" atira (`balaDaTecnica`); ausente = sem bala, como antes.
 */
export function pedidoDaTecnica(tecnica: TecnicaDoRobo, sistema: SistemaDeRpg, armaId: string | null, alvos: readonly PedidoDeAlvo[], perfurante: boolean, imbuir?: RespostasDoPedido, daVez?: RespostasDoPedido, balaId?: string): PedidoDeAcao {
  const selo = seloDaMira(tecnica.cartao, sistema)
  // Rework das habilidades (PLANO.md E3): a técnica montada com perguntas vai com a 1ª opção de cada uma (a Pergunta na hora, o
  // "Marcar?"); o "Imbuir?" é do dono e, sem resposta, vale o "Não" (B5: com a opção `imbuir`, o golpe leva o elemento,
  // `imbuir`). L10 (PCU): `daVez` = as respostas que o golpe escolheu (`respostasDoGolpe`; B10f: também a da tabela à mão).
  // Fora do golpe, a da tabela e a de texto seguem sem respostas.
  const respostas = comImbuir(daVez ?? (cartaoMontado(tecnica.cartao) ? respostasPadrao(tecnica.cartao) : undefined), imbuir)
  return {
    tipo: 'habilidade',
    cartaoId: tecnica.cartao.id,
    armaId,
    alvos,
    surpresa: false,
    perfurante,
    // A porcentagem que a habilidade diz (como a mira: o interruptor Perfurante começa no da ficha).
    ...(perfurante && tecnica.perfuracao !== undefined ? { perfuracao: tecnica.perfuracao } : {}),
    // B5 (`custoPerguntado`): o valor de partida que a tela mostraria, confirmado; sem pergunta, o da ficha.
    custo: tecnica.custoDaTela ?? null,
    acao: null,
    ...(selo === null ? {} : { selo }),
    ...(respostas === undefined ? {} : { respostas }),
    ...(balaId === undefined ? {} : { balaId }),
  }
}

/**
 * B10h ("Ficou da B10f" (g)): o pedido da técnica fora do golpe (cura, apoio, Debuff, dissipar, comando, terreno, salto,
 * preparo): sem arma e sem perfurar, com as respostas padrão (a 1ª de cada pergunta, também na tabela à mão, como a Bênção
 * da Aira, "Quantos turnos?") menos a que a forma ligada veta (`semARespostaVetada`), como o golpe faz. Antes, só a montada
 * levava as padrão, e a da tabela à mão ia sem respostas.
 */
export function pedidoForaDoGolpe(vez: Pick<VezDoRobo, 'sistema' | 'personagem'>, tecnica: TecnicaDoRobo, alvos: readonly PedidoDeAlvo[]): PedidoDeAcao {
  const padrao = respostasPadrao(tecnica.cartao)
  const respostas = padrao === undefined ? undefined : semARespostaVetada(tecnica.cartao, padrao, vez.personagem.cartoesAtivos)
  return pedidoDaTecnica(tecnica, vez.sistema, null, alvos, false, undefined, respostas)
}

/** L10 (PCU): o SP e o HP de agora de quem o robô joga (sem o recurso no sistema: `null`, nada a conferir). */
function recursosDoRobo(personagem: Personagem, sistema: SistemaDeRpg): { sp: number | null; hp: number | null } {
  const sp = recursoDoCusto(sistema, 'sp')
  const hp = recursoDeVida(sistema)
  return { sp: sp === null ? null : numeroDaFicha(personagem.recursos, sp.id), hp: hp === null ? null : numeroDaFicha(personagem.recursos, hp.id) }
}

/**
 * B10b ("Ficou da L10" (e)), a Simples: as respostas padrão (`respostasPadrao`, a 1ª de cada pergunta), menos na pergunta de
 * preço cuja 1ª resposta quem usa não paga agora: ali vai a 1ª que paga (`perguntasComOPreco`, a conta da mira). Nenhuma
 * paga: fica a 1ª (o host recusa e o robô passa ao próximo golpe, como antes). Sem perguntas: `undefined`.
 */
function respostasQueCabem(cartao: TecnicaNoMenu['cartao'], tem: QueQuemUsaTem, spDaTecnica: number): RespostasDoPedido | undefined {
  const padrao = respostasPadrao(cartao)
  if (padrao === undefined) return undefined
  const respostas: Record<string, string | number> = { ...padrao }
  for (const pergunta of perguntasComOPreco(perguntasDoCartao(cartao), tem, spDaTecnica, mecanicaDoCartao(cartao)?.custoEmHp ?? 0)) {
    if (pergunta.tipo !== 'opcoes' || pergunta.opcoes[0]?.motivo === undefined) continue
    const cabe = pergunta.opcoes.find((opcao) => opcao.motivo === undefined)
    if (cabe !== undefined) respostas[pergunta.chave] = cabe.valor
  }
  return respostas
}

/** L10 (PCU): o SP que a técnica já custa (a resposta soma por cima). */
export function spDaTecnicaDoRobo(tecnica: TecnicaDoRobo): number {
  return tecnica.custo !== undefined && tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
}

/**
 * As respostas da Pergunta na hora que o robô manda no golpe. L10 (PCU): a Esperta, a paga de mais dano (a que não paga
 * fica de fora); B10b ("Ficou da L10" (e)): a Simples, a 1ª que cabe. B10f ("Ficou da B10e" (b)): também na técnica da
 * tabela à mão (o fogo do Siegfried, +10), que antes ia sem respostas, e o host não refaz a padrão (`somaDasRespostas`
 * devolve 0 sem elas). A Esperta escolhe pela `soma` da resposta; a que troca a fórmula (o "vital", os quadrados empurrados)
 * fica na padrão: a tabela não separa a escolha do fato, e escolher "acertou o ponto vital" seria o robô mentir o dado.
 * Sem perguntas: `undefined`. B10g ("Ficou da B10f" (a)): a resposta de preço em balas paga com as da bala do pedido (`bala`,
 * a mesma conta do host); sem bala, 0 (o host recusa "custa 3, você tem 0"), e a resposta de balas fica de fora.
 */
export function respostasDoGolpe(vez: VezDoRobo, tecnica: TecnicaDoRobo, arma: ArmaDaFicha | null, bala: BalaDaArma | null): RespostasDoPedido | undefined {
  const tem: QueQuemUsaTem = { ...recursosDoRobo(vez.personagem, vez.sistema), balas: balasParaAResposta(bala === null ? [] : [bala]) }
  const spDaTecnica = spDaTecnicaDoRobo(tecnica)
  const esperta = vez.opcoes.estrategia === 'esperta'
  const escolhidas = esperta ? respostasDeMaisDano(tecnica.cartao, tem, spDaTecnica) : respostasQueCabem(tecnica.cartao, tem, spDaTecnica)
  if (escolhidas === undefined) return undefined
  const pelaFormula = esperta ? comAFormulaQueDaMais(vez, tecnica, arma, bala, escolhidas) : escolhidas
  return semARespostaVetada(tecnica.cartao, pelaFormula, vez.personagem.cartoesAtivos)
}

/**
 * B10h ("Ficou da B10f" (f)), a Esperta: na pergunta que é ESCOLHA de quem usa (`escolha`, o "Imbuir fogo?"), a resposta que
 * troca a fórmula do dano (`dano` em `respostasMudam`, o fogo do Vagn: "Espírito + 20 + 10") vale pelo dano lido com ela;
 * empate, a de antes. A pergunta de fato ("acertou o ponto vital?") fica como veio: o robô não mente o dado.
 */
function comAFormulaQueDaMais(vez: VezDoRobo, tecnica: TecnicaDoRobo, arma: ArmaDaFicha | null, bala: BalaDaArma | null, respostas: RespostasDoPedido): RespostasDoPedido {
  const regras = mecanicaDoCartao(tecnica.cartao)?.respostasMudam ?? []
  const formula = { personagem: vez.personagem, sistema: vez.sistema, arma, bonusDaBatalha: vez.bonus, ...(bala === null ? {} : { bala }) }
  const certas: Record<string, string | number> = { ...respostas }
  for (const pergunta of perguntasDoCartao(tecnica.cartao)) {
    if (pergunta.tipo !== 'opcoes' || pergunta.escolha !== true || !regras.some((regra) => regra.chave === pergunta.chave && regra.dano !== undefined)) continue
    const lidoCom = (valor: string | number | undefined): number => {
      const lido = danoDaTecnica(tecnica.cartao, formula, valor === undefined ? certas : { ...certas, [pergunta.chave]: valor })
      return lido.tipo === 'valor' ? lido.valor : Number.NEGATIVE_INFINITY
    }
    let melhor = { valor: certas[pergunta.chave], dano: lidoCom(certas[pergunta.chave]) }
    for (const opcao of pergunta.opcoes) {
      const dano = opcao.motivo === undefined ? lidoCom(opcao.valor) : Number.NEGATIVE_INFINITY
      if (dano > melhor.dano) melhor = { valor: opcao.valor, dano }
    }
    if (melhor.valor !== undefined) certas[pergunta.chave] = melhor.valor
  }
  return certas
}

/**
 * B10f ("Ficou da B10e" (b)): a resposta que a forma ligada veta (o fogo com a Ignição, `perguntasComAsFormas`, a mesma
 * conta da mira) troca pela 1ª opção que fica; o host recusaria o golpe inteiro (`motivoDaRespostaVetada`).
 */
function semARespostaVetada(cartao: TecnicaNoMenu['cartao'], respostas: RespostasDoPedido, ativos: readonly string[]): RespostasDoPedido {
  const certas: Record<string, string | number> = { ...respostas }
  for (const pergunta of perguntasComAsFormas(perguntasDoCartao(cartao), cartao, ativos)) {
    if (pergunta.tipo !== 'opcoes' || pergunta.opcoes.some((opcao) => opcao.valor === certas[pergunta.chave])) continue
    const primeira = pergunta.opcoes[0]
    if (primeira !== undefined) certas[pergunta.chave] = primeira.valor
  }
  return certas
}

/**
 * B10g ("Ficou da B10f" (a)): a bala com que a técnica atira, quando a fórmula dela diz "Dano da Bala" (a mesma leitura do
 * host: a peça, senão o campo Dano) e a arma tem bala. Com a opção `consumiveis`, a de mais dano lido na técnica, como o
 * Atacar (`melhorBala`); nenhuma passa o sem bala (a munição do pente lê 0 no "Dano da Bala"): só a resposta de preço em
 * balas pede uma, e vai a que mais tem (`balaQueMaisTem`). Decisão do Claude (04/12): sem resposta de balas, o empate fica
 * sem bala (não gasta munição por nada). `null` = sem bala, como antes.
 */
export function balaDaTecnica(vez: VezDoRobo, tecnica: TecnicaDoRobo, arma: ArmaDaFicha | null): BalaDaArma | null {
  if (arma === null || !formulaUsaBala(formulaDoDanoDasPecas(tecnica.cartao) ?? tecnica.cartao.campos[CAMPO_DO_DANO] ?? '')) return null
  // B38: sem a opção, a do pente, que a mira também marca (como o Atacar, B07): sem ela, o robô batia menos que a mesa.
  if (!vez.opcoes.consumiveis) return balaDoPedido(arma, undefined)
  const formula = { personagem: vez.personagem, sistema: vez.sistema, arma, bonusDaBatalha: vez.bonus }
  const lidoCom = (bala: BalaDaArma | null): number | null => {
    const lido = danoDaTecnica(tecnica.cartao, { ...formula, bala })
    return lido.tipo === 'valor' ? lido.valor : null
  }
  const maisDano = melhorBalaPor(arma, lidoCom(null), lidoCom)
  if (maisDano !== null) return balaDaArma(arma, maisDano.balaId)
  const pedeBalas = perguntasDoCartao(tecnica.cartao).some((pergunta) => pergunta.tipo === 'opcoes' && pergunta.opcoes.some((opcao) => opcao.custo?.recurso === 'balas'))
  return pedeBalas ? balaQueMaisTem(arma) : null
}

/** B10g: a bala da arma com mais munição (a só de texto, sem contagem, vale mais: não acaba); `null` = nenhuma tem. */
function balaQueMaisTem(arma: ArmaDaFicha): BalaDaArma | null {
  let melhor: BalaDaArma | null = null
  const quantas = (bala: BalaDaArma): number => bala.municao?.quantos ?? Number.POSITIVE_INFINITY
  for (const bala of arma.balas) {
    if (motivoSemMunicao(bala) !== null) continue
    if (melhor === null || quantas(bala) > quantas(melhor)) melhor = bala
  }
  return melhor
}
