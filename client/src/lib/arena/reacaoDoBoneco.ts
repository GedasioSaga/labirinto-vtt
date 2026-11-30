import { MODIFICADOR_DA_REACAO_MAX, type AlvoDoGolpe, type GolpeDaBatalha, type PedidoDeReacao, type RolagemDaReacao, type SaidaDaReacao, type SeloDaBatalha } from '../batalha/combate'
import { saidasComOsSelos } from '../batalha/condicoes'
import type { VezEsperada } from '../batalha/ponte'
import { saidasDaRolagem } from '../batalha/reacao'
import { cartaDaVez, type TurnosDaCena } from '../batalha/turnos'
import type { ReacaoDoBoneco } from './tipos'

/**
 * O BONECO REAGE SOZINHO (seção 4.3 do plano; decisão 1 do usuário): o
 * próximo passo automático do boneco na batalha da arena.
 *  - "parado": golpe esperando o boneco = Não reagir (toma o golpe inteiro);
 *  - "d20": rola com o modificador dele e, com o dado na mesa, escolhe a
 *    melhor defesa que o dado liberou: esquiva > metade > cheio. Nunca o
 *    contra-ataque (o boneco não age); o crítico entra quando o dado manda;
 *  - a vez dele: passa sozinha (com a vez esperada), assim os selos dele
 *    contam (Q4).
 * Reação primeiro, depois a vez. Quem chama (`stores/arenaStore.ts`) espera
 * um instante antes de cada passo, para o d20 e o número aparecerem.
 *
 * Puro: sem store.
 */

/**
 * A melhor saída que o dado liberou, sem o contra-ataque e sem as que os
 * selos do boneco tiram (F2, fatia A: Aéreo tira a Esquiva; a batalha recusa
 * a saída tirada, e o robô pediria a mesma sem fim).
 */
export function melhorDefesa(rolagem: Pick<RolagemDaReacao, 'd20' | 'modificador' | 'total' | 'd20DaEsquiva'>, selosDoBoneco: readonly Pick<SeloDaBatalha, 'nome'>[] | undefined): SaidaDaReacao {
  // F2 (revisão da fatia E): o boneco Marcado só esquiva se o dado da esquiva também deixa.
  return saidasComOsSelos(saidasDaRolagem(rolagem), selosDoBoneco).find((saida) => saida !== 'contra') ?? 'cheio'
}

/** O modificador no teto da reação (o que a batalha aceita). */
function modificadorValido(modificador: number): number {
  if (!Number.isFinite(modificador)) return 0
  return Math.min(MODIFICADOR_DA_REACAO_MAX, Math.max(-MODIFICADOR_DA_REACAO_MAX, Math.trunc(modificador)))
}

/**
 * O próximo pedido de reação do boneco num golpe que espera por ele; `null` =
 * nenhum golpe esperando o boneco. `selos` = os da cena (`turnos.selos`): os
 * do boneco tiram saídas da escolha (Aéreo).
 */
export function reacaoDoBoneco(
  golpes: readonly GolpeDaBatalha[] | undefined,
  bonecoTokenId: string,
  reage: ReacaoDoBoneco,
  modificador: number,
  selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'nome'>[] | undefined,
): PedidoDeReacao | null {
  return reacaoDoRobo(golpes, bonecoTokenId, reage, modificador, selos, null)
}

/**
 * B6 do balanceador completo: o que o robô do treino decide além do boneco (`lib/treino/roboDaReacao.ts` monta pelas
 * opções dele). Sem escolhas (`null`), o passo é exatamente o do boneco.
 */
export interface EscolhasDaReacao {
  /** A técnica de reação no lugar do d20 (antes dele); `null` = o d20 de sempre, e no Overload ou na Surpresa, receber o golpe. */
  tecnica: (golpe: GolpeDaBatalha, alvo: AlvoDoGolpe) => PedidoDeReacao | null
  /** Com o dado liberando o contra-ataque: `true` = "Contra-atacar" no lugar da melhor defesa. */
  contra: (golpe: GolpeDaBatalha, alvo: AlvoDoGolpe) => boolean
}

/**
 * O passo do boneco com as escolhas do robô do treino (B6): a técnica de reação vem antes do d20 (e é a única defesa do
 * Overload e da Surpresa), e o contra-ataque, quando o dado o libera e as escolhas o querem, no lugar da melhor defesa.
 * `escolhas` `null` = `reacaoDoBoneco`, letra por letra (a Arena do app e o site seguem com ele).
 */
export function reacaoDoRobo(
  golpes: readonly GolpeDaBatalha[] | undefined,
  tokenId: string,
  reage: ReacaoDoBoneco,
  modificador: number,
  selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'nome'>[] | undefined,
  escolhas: EscolhasDaReacao | null,
): PedidoDeReacao | null {
  for (const golpe of golpes ?? []) {
    const alvo = golpe.alvos.find((candidato) => candidato.tokenId === tokenId)
    if (alvo === undefined || alvo.danoFinal !== undefined || !alvo.podeReagir) continue
    if (reage === 'parado') return { tipo: 'naoReagir', golpeId: golpe.id, tokenId }
    const tecnica = alvo.rolagem === undefined && escolhas !== null ? escolhas.tecnica(golpe, alvo) : null
    if (tecnica !== null) return tecnica
    // Overload e Surpresa não rolam o d20 (só a técnica que vale contra eles defende, e o boneco não usa técnica): recebe o golpe.
    if (golpe.overload || golpe.surpresa) return { tipo: 'naoReagir', golpeId: golpe.id, tokenId }
    if (alvo.rolagem === undefined) return { tipo: 'rolar', golpeId: golpe.id, tokenId, modificador: modificadorValido(modificador) }
    const selosDeQuemReage = (selos ?? []).filter((selo) => selo.tokenId === tokenId)
    const liberaOContra = escolhas !== null && saidasComOsSelos(saidasDaRolagem(alvo.rolagem), selosDeQuemReage).includes('contra')
    const saida = liberaOContra && escolhas.contra(golpe, alvo) ? 'contra' : melhorDefesa(alvo.rolagem, selosDeQuemReage)
    return { tipo: 'escolher', golpeId: golpe.id, tokenId, saida }
  }
  return null
}

/**
 * L2 (laboratório §3.2, "Reação"): o próximo pedido de reação de um invocado que desvia sozinho (a peça com "d20 +
 * N"): o mesmo passo do boneco que rola, com o N da peça; os selos dele entram como os do boneco. `null` = nenhum
 * golpe esperando um invocado assim (o sem desvio tem a pílula "Não reage" e nem chega a esperar).
 */
export function reacaoDosInvocados(turnos: Pick<TurnosDaCena, 'golpes' | 'invocados' | 'selos'>): PedidoDeReacao | null {
  for (const invocado of turnos.invocados ?? []) {
    if (invocado.reage === undefined) continue
    const pedido = reacaoDoBoneco(turnos.golpes, invocado.tokenId, 'd20', invocado.reage.mod, turnos.selos)
    if (pedido !== null) return pedido
  }
  return null
}

/** A vez é do boneco? A vez esperada para passá-la; senão `null`. */
export function vezDoBoneco(turnos: TurnosDaCena, bonecoTokenId: string): VezEsperada | null {
  const carta = cartaDaVez(turnos)
  if (carta === null || carta.tokenId !== bonecoTokenId) return null
  return { cartaId: carta.id, rodada: turnos.rodada }
}

/** O próximo passo automático do boneco: reagir ou passar a vez. */
export type PassoDoBoneco = { tipo: 'reagir'; pedido: PedidoDeReacao } | { tipo: 'passarVez'; esperado: VezEsperada }

/**
 * Reação primeiro, depois a vez; `null` = nada esperando o boneco. `caidos`
 * (`tokensCaidos`): com todo mundo além do boneco caído, a vez NÃO passa
 * sozinha — voltaria a ele, rodada após rodada, sem fim; o mestre decide.
 */
export function passoDoBoneco(turnos: TurnosDaCena, bonecoTokenId: string, reage: ReacaoDoBoneco, modificador: number, caidos: ReadonlySet<string>): PassoDoBoneco | null {
  const pedido = reacaoDoBoneco(turnos.golpes, bonecoTokenId, reage, modificador, turnos.selos)
  if (pedido !== null) return { tipo: 'reagir', pedido }
  const esperado = vezDoBoneco(turnos, bonecoTokenId)
  if (esperado === null) return null
  const alguemJoga = turnos.cartas.some((carta) => carta.tokenId !== bonecoTokenId && !caidos.has(carta.tokenId))
  return alguemJoga ? { tipo: 'passarVez', esperado } : null
}
