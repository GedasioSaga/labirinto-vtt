import { tecnicasNoMenu } from '../batalha/acoes'
import type { PedidoDeAcao, PedidoDeInvocacao } from '../batalha/combate'
import { acoesDaCarta } from '../batalha/golpe'
import { chaveDoGastoDoInvocado, lerInvocacao, membrosDoBando, motivoDaInvocacao } from '../batalha/invocacao'
import { bonusDaBatalha } from '../batalha/selos'
import type { CartaDaOrdem, TurnosDaCena } from '../batalha/turnos'
import type { GradeDaArena } from '../arena/grade'
import type { CasaDoTreino, TokenDaVaga } from './mesaEmMemoria'
import type { OpcoesDoRobo } from './opcoesDoRobo'
import { GOLPES_POR_VEZ_MAX, golpesDoRobo, type VistaDoRobo } from './robo'

/**
 * O ROBÔ DOS INVOCADOS (laboratório de mecânicas §3.2 e §3.3, L2 parte 2): o que o robô do treino faz com a peça
 * Invocação quando a opção `invocacao` está ligada (`opcoesDoRobo.ts`). Quem executa (`lutaAutomatica.ts`) tenta na
 * ordem e a batalha recusa o que não vale, como nos golpes.
 *
 * - NA VEZ DO DONO (`invocacoesDoRobo`): invoca quando o máximo não está cheio e ele paga, antes do golpe. O Ultra vem
 *   primeiro: com a carga cheia ele vale; sem ela, a regra (`motivoDaInvocacao`) o tira da lista e fica o comum.
 * - NA CARTA DO BANDO (`golpesDoBando`): cada membro, na ordem do bando, golpeia o alvo que o app sugere para ele (o
 *   mesmo `golpesDoRobo` das fichas, com o gasto DELE, como o `agirComInvocado` da store lê). Andar fica para a B7.
 * - O "Colocar" (`casaParaOInvocado`): a casa livre mais perto do dono, na grade da luta (a luta de teste não tem
 *   mapa: a casa só aparece na tela).
 *
 * Puro: sem store, sem DOM. Nada aqui olha id aleatório para decidir: a ordem das técnicas da ficha e a do bando.
 */

/** O golpe de um membro do bando: o token dele e o pedido (o `agirComInvocado` da store). */
export interface GolpeDoBando {
  tokenId: string
  pedido: PedidoDeAcao
}

/** As invocações que o dono tenta na vez dele, na ordem (Ultra primeiro); vazia = nenhuma vale agora. */
export function invocacoesDoRobo(vista: VistaDoRobo, carta: CartaDaOrdem, opcoes: OpcoesDoRobo): PedidoDeInvocacao[] {
  const { sistema, turnos } = vista
  if (!opcoes.invocacao || sistema === null || carta.personagemId === null || carta.bando !== undefined) return []
  const personagem = vista.personagens.find((candidato) => candidato.id === carta.personagemId)
  if (personagem === undefined) return []
  const combate = turnos.combate?.[personagem.id]
  const acoes = acoesDaCarta({ turnos, carta, personagem, sistema, regras: vista.regras })
  const ctx = { personagem, sistema, turnos, acoes }
  const pedidos: PedidoDeInvocacao[] = []
  for (const tecnica of tecnicasNoMenu(personagem, sistema, combate, acoes, null, bonusDaBatalha(turnos.selos, carta.tokenId))) {
    // A técnica à mão e a de custo perguntado o robô pula como nos golpes (`motivoDoPulo`).
    if (tecnica.cartao.aMao === true || tecnica.custo.tipo === 'pergunta' || tecnica.acao === null || tecnica.acao === 'passiva') continue
    const leitura = lerInvocacao(tecnica.cartao, { personagem, sistema, carga: combate?.carga ?? 0 })
    if (leitura === null) continue
    const naOrdem = [...leitura.opcoes].sort((a, b) => Number(b.ultra) - Number(a.ultra))
    for (const opcao of naOrdem) {
      const pedido: PedidoDeInvocacao = { tipo: 'invocar', tokenId: carta.tokenId, cartaoId: tecnica.cartao.id, opcao: opcao.chave, custo: null, acao: tecnica.acao }
      if (motivoDaInvocacao(ctx, pedido) === null) pedidos.push(pedido)
    }
  }
  return pedidos
}

/** Os turnos como o membro do bando os lê: a vez da carta do bando com o gasto DELE (o que `agirComInvocado` monta). */
function turnosDoMembro(turnos: TurnosDaCena, cartaId: string, tokenId: string): TurnosDaCena {
  const semOGastoDaCarta = Object.fromEntries(Object.entries(turnos.gastos).filter(([id]) => id !== cartaId))
  const doMembro = turnos.gastos[chaveDoGastoDoInvocado(cartaId, tokenId)]
  return { ...turnos, gastos: doMembro === undefined ? semOGastoDaCarta : { ...semOGastoDaCarta, [cartaId]: doMembro } }
}

/**
 * Os golpes da carta do bando, membro por membro, na ordem do bando. O teto de golpes por vez vale por membro (o
 * golpe de Ação Livre sem custo não segura a vez para sempre); `golpesNaVez` é o total da carta.
 */
export function golpesDoBando(vista: VistaDoRobo, carta: CartaDaOrdem, opcoes: OpcoesDoRobo): GolpeDoBando[] {
  if (!opcoes.invocacao || carta.bando === undefined) return []
  const membros = membrosDoBando(vista.turnos, carta)
  if (vista.golpesNaVez >= GOLPES_POR_VEZ_MAX * Math.max(1, membros.length)) return []
  return membros.flatMap((membro) => {
    const doMembro: CartaDaOrdem = { id: carta.id, tokenId: membro.tokenId, personagemId: membro.personagemId, nome: membro.nome }
    const pedidos = golpesDoRobo({ ...vista, turnos: turnosDoMembro(vista.turnos, carta.id, membro.tokenId), golpesNaVez: 0 }, doMembro, opcoes)
    // O invocado só golpeia (a store recusa o resto: `agirComInvocado` aceita o Atacar e a técnica).
    return pedidos.filter((pedido) => pedido.tipo === 'atacar' || pedido.tipo === 'habilidade').map((pedido) => ({ tokenId: membro.tokenId, pedido }))
  })
}

/** A casa livre mais perto do dono (anéis em volta dele, dentro da grade); `null` = a grade está cheia. */
export function casaParaOInvocado(tokens: readonly TokenDaVaga[], donoTokenId: string, grade: GradeDaArena): CasaDoTreino | null {
  const dono = tokens.find((token) => token.id === donoTokenId)
  if (dono === undefined) return null
  const ocupadas = new Set(tokens.map((token) => `${token.col},${token.row}`))
  const raioMax = Math.max(grade.colunas, grade.linhas)
  for (let raio = 1; raio <= raioMax; raio += 1) {
    for (let dRow = -raio; dRow <= raio; dRow += 1) {
      for (let dCol = -raio; dCol <= raio; dCol += 1) {
        if (Math.max(Math.abs(dCol), Math.abs(dRow)) !== raio) continue
        const casa = { col: dono.col + dCol, row: dono.row + dRow }
        if (casa.col < 0 || casa.row < 0 || casa.col >= grade.colunas || casa.row >= grade.linhas || ocupadas.has(`${casa.col},${casa.row}`)) continue
        return casa
      }
    }
  }
  return null
}
