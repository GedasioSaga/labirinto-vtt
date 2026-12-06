import { motivoDaTecnica, tecnicasNoMenu, type AcoesDaVez, type TecnicaNoMenu } from '../batalha/acoes'
import type { BonusDaBatalha, CombateDoPersonagem, PedidoDeAcao, PedidoDeAlvo } from '../batalha/combate'
import { danoSugeridoDoAtaque } from '../batalha/golpe'
import { cartaoDoItem, fichaComOItem, vagasDeUsarNaBatalha, type VagaComEfeito } from '../batalha/itemNaBatalha'
import { motivoSemMunicao, type ArmaDaFicha, type BalaDaArma } from '../batalha/leituraDaFicha'
import { pecasDoCartao } from '../batalha/mecanica/leitura'
import { chavesDoDono, imbuirLigado, imbuirSempreDoDono, ligadasDoDono, respostasPadrao, type ElementoAMao } from '../batalha/mecanicasAMao'
import type { RespostasDoPedido } from '../batalha/perguntaNaHora'
import type { TurnosDaCena } from '../batalha/turnos'
import { quantidadeDe } from '../items'
import { numeroDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDoCusto } from '../vidaDaFicha'

/**
 * O ROBÔ COM OS ITENS E AS ESCOLHAS DA MIRA (B5 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6, B5):
 * o que o robô lê da mochila e da mira, à parte de `robo.ts` (que só monta a ordem da vez). Cada leitura vale atrás de
 * uma opção de `opcoesDoRobo.ts`; quem chama confere a opção.
 *  - o ITEM da mochila (`consumiveis`) lido como a técnica que ele vira na conta (`cartaoDoItem`, o mesmo caminho do
 *    host em `itemNaBatalha.ts`): o robô decide com a leitura do menu e manda o pedido `item` (só a vaga e os alvos);
 *  - a melhor BALA da arma (`consumiveis`): a de mais dano entre as que a mochila tem;
 *  - o IMBUIR (`imbuir`): o elemento de mais dano que ele paga e ainda sobra SP para a técnica mais forte;
 *  - o CUSTO PERGUNTADO (`custoPerguntado`): o valor de partida da tela (a sugestão da ficha) pago como custo certo.
 * Puro: sem store, sem DOM.
 */

/** A técnica do menu como o robô a manda; `custoDaTela` = o valor de partida pago no lugar da pergunta do custo (B5). */
export type TecnicaDoRobo = TecnicaNoMenu & { readonly custoDaTela?: number }

/**
 * B5 (`custoPerguntado`): a técnica de custo perguntado com valor de partida (a sugestão que a tela já mostra) vira de
 * custo certo, com o motivo relido por esse custo (o SP curto apaga, como na tela). Sem valor de partida, fica como está:
 * a tela começaria vazia, e o robô não chuta quanto pagar.
 */
export function comOCustoDePartida(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, acoes: AcoesDaVez | null): TecnicaDoRobo {
  if (tecnica.custo.tipo !== 'pergunta' || tecnica.custo.sugestao === null) return tecnica
  const valor = tecnica.custo.sugestao
  const comValor: TecnicaDoRobo = { ...tecnica, custo: { tipo: 'valor', recurso: tecnica.custo.recurso, valor, porTurno: false }, custoDaTela: valor }
  if (tecnica.motivo !== null) return comValor
  // O motivo de antes era `null`: a técnica não é transformação (essa sempre tem motivo no menu).
  return { ...comValor, motivo: motivoDaTecnica({ ...comValor, transformacao: false }, personagem, sistema, combate, acoes) }
}

/** Um item da mochila que o robô pode usar na batalha, lido como a técnica que ele vira na conta. */
export interface ItemDoRobo {
  vaga: VagaComEfeito
  tecnica: TecnicaNoMenu
}

/**
 * B5 (`consumiveis`): os itens de usar na batalha da mochila (com efeito, que não são só de fora, e com pelo menos 1),
 * cada um lido pelo menu na ficha com o cartão do item (`fichaComOItem`): a ação, o dano e o motivo (a ação gasta) como o
 * host os lê ao resolver o pedido.
 */
export function itensDoRobo(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, acoes: AcoesDaVez | null, bonus: BonusDaBatalha): ItemDoRobo[] {
  const lista: ItemDoRobo[] = []
  for (const vaga of vagasDeUsarNaBatalha(personagem.mochila)) {
    if (quantidadeDe(vaga) < 1) continue
    const cartao = cartaoDoItem(vaga)
    const tecnica = tecnicasNoMenu(fichaComOItem(personagem, cartao), sistema, combate, acoes, null, bonus).find((lida) => lida.cartao.id === cartao.id)
    if (tecnica !== undefined) lista.push({ vaga, tecnica })
  }
  return lista
}

/** O pedido de usar o item: só a vaga e os alvos (o dano sai das peças, no host), com a 1ª resposta de cada pergunta dele. */
export function pedidoDoItem(item: ItemDoRobo, alvos: readonly PedidoDeAlvo[]): PedidoDeAcao {
  const respostas = respostasPadrao(item.tecnica.cartao)
  return { tipo: 'item', vagaId: item.vaga.id, alvos, ...(respostas === undefined ? {} : { respostas }) }
}

/** O efeito reviver nas peças do cartão (a técnica ou o item que só vale no aliado caído). */
export function temReviver(cartao: TecnicaNoMenu['cartao']): boolean {
  return (pecasDoCartao(cartao)?.efeitos ?? []).some((efeito) => efeito.tipo === 'reviver')
}

/** A bala escolhida e o dano do tiro com ela. */
export interface BalaDoRobo {
  balaId: string
  dano: number
}

/**
 * B5 (`consumiveis`): a bala da arma de mais dano entre as que a mochila tem (a sem munição contada vale sempre); só se ela
 * passa o tiro sem escolha (`semBala`, o de antes). Empate fica o de antes: não gasta bala especial por nada.
 */
export function melhorBala(personagem: Personagem, sistema: SistemaDeRpg, arma: ArmaDaFicha, semBala: number | null): BalaDoRobo | null {
  return melhorBalaPor(arma, semBala, (bala) => danoSugeridoDoAtaque(personagem, sistema, arma, bala))
}

/**
 * A mesma escolha de `melhorBala` com o dano lido por `danoCom` (`null` = a conta não lê com essa bala). B10g ("Ficou da
 * B10f" (a)): a técnica que diz "Dano da Bala" lê o dano dela com cada bala, e o Atacar, o tiro.
 */
export function melhorBalaPor(arma: ArmaDaFicha, semBala: number | null, danoCom: (bala: BalaDaArma) => number | null): BalaDoRobo | null {
  let melhor: BalaDoRobo | null = null
  for (const bala of arma.balas) {
    if (motivoSemMunicao(bala) !== null) continue
    const dano = danoCom(bala)
    if (dano === null) continue
    const piso = melhor?.dano ?? semBala ?? Number.NEGATIVE_INFINITY
    if (dano > piso) melhor = { balaId: bala.id, dano }
  }
  return melhor
}

/** O SP que a ficha tem agora (0 = o sistema não tem SP). */
function spDeAgora(personagem: Personagem, sistema: SistemaDeRpg): number {
  const recurso = recursoDoCusto(sistema, 'sp')
  return recurso === null ? 0 : numeroDaFicha(personagem.recursos, recurso.id)
}

/**
 * B5 (`imbuir`): a resposta do "Imbuir?" da técnica "Ligar e manter" ligada do dono: o elemento de mais dano (empate: o
 * primeiro) cujo SP cabe no que sobra depois de `reservaDeSp` (o custo da técnica mais forte dele). `undefined` = nenhum
 * Imbuir ligado, nenhum elemento que pague, ou o Imbuir com "Vale em" (o filtro depende do golpe; sem a resposta vale o
 * "Não", e o golpe não arrisca a recusa).
 */
export function respostaDoImbuir(personagem: Personagem, sistema: SistemaDeRpg, turnos: TurnosDaCena, reservaDeSp: number): RespostasDoPedido | undefined {
  const chaves = chavesDoDono(personagem)
  const imbuir = imbuirLigado(chaves, ligadasDoDono(turnos.selos, personagem.id, personagem.cartoesAtivos))
  const sobra = spDeAgora(personagem, sistema) - reservaDeSp
  let melhor: ElementoAMao | null = null
  for (const elemento of imbuir === null || imbuir.valeEm !== undefined ? [] : imbuir.elementos) {
    if (elemento.custoEmSp > sobra) continue
    if (melhor === null || elemento.dano > melhor.dano) melhor = elemento
  }
  const respostas: Record<string, string> = imbuir === null || melhor === null ? {} : { [imbuir.pergunta.chave]: melhor.valor }
  // Migração das habilidades (P6): o Imbuir sem ligar (a pergunta de todo golpe da peça): "Sim" quando o SP dele cabe no que sobra.
  const sempre = imbuirSempreDoDono(chaves).find((emTodo) => emTodo.custoEmSp <= sobra - (melhor?.custoEmSp ?? 0))
  if (sempre !== undefined) respostas[sempre.pergunta.chave] = sempre.valor
  return Object.keys(respostas).length === 0 ? undefined : respostas
}
