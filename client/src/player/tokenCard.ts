import type { CarriedItem, MapData, RegionPoint, Token, Wall } from '../types/map'
import { distanceToWall, findDoorAt } from '../lib/doorReach'
import { carriedItemsOf, tokensTouch } from '../lib/items'
import type { TokenAction, TokenActionRejection } from '../lib/tokenActions'
import type { ItemGivenMessage } from '../net/protocol'
import { casasAteOCorpo, pontoNoCorpo, temCorpo } from '../regras/veiculo/corpo'

/**
 * CARTÃO DA FICHA ALHEIA: o toque curto numa ficha que não é do jogador abre o
 * cartão dela. As fichas alheias não pegam o toque (`tokenTouch.ts`: ele passa
 * para o palco, que rola o mapa); é o palco que pergunta, no toque parado,
 * se havia uma ficha alheia sob o dedo.
 */

/** O raio desenhado da ficha, o mesmo de `PlayerView` (meia casa por tamanho, nunca menos de 4 px). */
function tokenRadius(token: Token, grid: number): number {
  return Math.max((grid / 2) * token.size, 4)
}

/**
 * Ficha ALHEIA sob o ponto do mundo, da desenhada por último para a primeira
 * (a de cima ganha). `tolerance` engorda o alvo para o dedo, em px de mundo.
 * A própria nunca: ela é arrastada, não lida.
 */
export function findOtherTokenAt(tokens: readonly Token[], ownTokens: readonly string[], point: RegionPoint, grid: number, tolerance: number): Token | null {
  const own = new Set(ownTokens)
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i]
    if (own.has(token.id)) continue
    // V3 dos veículos: o bote e o carro respondem no retângulo deles.
    if (temCorpo(token) ? casasAteOCorpo(token, grid, point) * grid <= tolerance : Math.hypot(point.x - token.x, point.y - token.y) <= tokenRadius(token, grid) + tolerance) return token
  }
  return null
}

/**
 * Ficha alheia que o TOQUE CURTO abre, já decidida contra a porta sob o mesmo
 * dedo. O toque curto é o único jeito de o jogador alternar uma porta, e o
 * alvo engordado da ficha (raio + folga) cobre a porta inteira quando a
 * ficha está na casa ao lado. Com porta dentro da folga, a ficha só ganha se
 * o dedo está DENTRO do disco dela e mais perto do centro dela que da linha
 * da porta; senão, o toque é da porta (`null` aqui).
 */
export function findTappedOtherToken(
  tokens: readonly Token[],
  ownTokens: readonly string[],
  walls: readonly Wall[],
  point: RegionPoint,
  grid: number,
  tolerance: number,
): Token | null {
  const token = findOtherTokenAt(tokens, ownTokens, point, grid, tolerance)
  if (token === null) return null
  return portaSobAFicha(token, walls, point, grid, tolerance) === null ? token : null
}

/**
 * A porta que ganha da ficha sob o mesmo dedo: há porta dentro da folga, e o dedo não está no miolo da ficha. Serve à
 * alheia (acima) e à própria (25/12/2026): ela pega o dedo antes do palco, e a porta colada nela não abria pelo meio.
 */
export function portaSobAFicha(token: Token, walls: readonly Wall[], point: RegionPoint, grid: number, tolerance: number): Wall | null {
  const door = findDoorAt(walls, point, tolerance)
  if (door === null) return null
  const toCenter = Math.hypot(point.x - token.x, point.y - token.y)
  return (temCorpo(token) ? pontoNoCorpo(token, grid, point) : toCenter < tokenRadius(token, grid)) && toCenter < distanceToWall(point, door) ? null : door
}

/**
 * "Dar item" no cartão, com o que esta tela já sabe — a mesma régua do
 * `item.give` no host: a ficha de um colega ou um NPC (desde a N1, 02/12, com
 * o "Aceitar" do mestre), e só das fichas dele ENCOSTADAS nela. Os itens são os dessas fichas: o host
 * recusaria (`far`) item de uma ficha dele que está longe.
 */
export type GiveChoice = { kind: 'ready'; items: CarriedItem[] } | { kind: 'empty' } | { kind: 'far' } | { kind: 'npc' }

export function giveChoiceFor(map: MapData, ownTokens: readonly string[], targetId: string): GiveChoice {
  const target = map.tokens.find((t) => t.id === targetId)
  // N1 da troca com NPC (02/12): o NPC também recebe, com o "Aceitar" do mestre (a conexão manda `troca.dar`).
  if (target === undefined || ownTokens.includes(targetId)) return { kind: 'npc' }
  const touching = map.tokens.filter((t) => ownTokens.includes(t.id) && tokensTouch(t, target, map.grid))
  if (touching.length === 0) return { kind: 'far' }
  const items = touching.flatMap(carriedItemsOf)
  return items.length === 0 ? { kind: 'empty' } : { kind: 'ready', items }
}

/**
 * DAR ITEM (decisão 8 do mestre): o aviso curto de quem deu ("Você deu Faca
 * a Bruno") e de quem recebeu ("Ana deu Faca a você"), igual nos três
 * caminhos (painel, inventário, cartão da ficha). Moedas: "pagou".
 */
export function itemGivenText(msg: Pick<ItemGivenMessage, 'papel' | 'verbo' | 'oQue' | 'quem'>): string {
  return msg.papel === 'deu' ? `Você ${msg.verbo} ${msg.oQue} a ${msg.quem}` : `${msg.quem} ${msg.verbo} ${msg.oQue} a você`
}

/** O nome no cartão: o que o jogador vê. O mestre escondeu o nome ("Nome para os jogadores" vazio)? "Alguém". */
export function tokenCardName(token: Token): string {
  const name = token.name.trim()
  return name === '' ? 'Alguém' : name
}

/**
 * Onde está o pedido de ação: esperando o mestre, ou a resposta. `waiting`
 * fica até a resposta; as outras somem sozinhas. `targetName` é o nome que o
 * JOGADOR viu no cartão — o host nunca manda o nome de volta. `reply`: o que o
 * mestre escreveu só para ele (o que o NPC responde); com ele, a resposta vira
 * cartão e fica até o jogador fechar.
 */
export type TokenActionNotice =
  | { id: number; phase: 'waiting'; action: TokenAction; targetName: string }
  | { id: number; phase: 'accepted' | 'refused'; action: TokenAction; targetName: string; reply?: string }
  | { id: number; phase: 'rejected'; reason: TokenActionRejection; action: TokenAction; targetName: string }

/** A ação dita com a ficha, como frase: "Falar com Severa", "Ação com Severa". */
export function tokenActionPhrase(action: TokenAction, targetName: string): string {
  switch (action) {
    case 'falar':
      return `Falar com ${targetName}`
    case 'acao':
      return `Ação com ${targetName}`
  }
}

/** O título do aviso de quem SOFREU a ação ("Bruno falou com Lírio", "Bruno agiu com Lírio"); o texto do colega vai embaixo. */
export function actedOnTitle(notice: { from: string; action: TokenAction; tokenName: string }): string {
  return notice.action === 'falar' ? `${notice.from} falou com ${notice.tokenName}` : `${notice.from} agiu com ${notice.tokenName}`
}

const REJECTION_TEXT: Record<TokenActionRejection, string> = {
  unavailable: 'Não dá para fazer isso agora.',
  pending: 'Você já tem um pedido esperando o mestre.',
  too_soon: 'Espere um instante antes de pedir de novo.',
}

/** O texto do mestre, quando a resposta trouxe um; `null` = só o aviso curto. */
export function tokenActionReply(notice: TokenActionNotice): string | null {
  return (notice.phase === 'accepted' || notice.phase === 'refused') && notice.reply !== undefined ? notice.reply : null
}

/**
 * O aviso de baixo da tela para cada fase do pedido (e o título do cartão da
 * resposta em texto). Texto por tipo de pedido (caça J14): "aceitou" não dizia
 * o que aconteceu. Falar aceito sem resposta escrita: a conversa segue na
 * mesa; com resposta, o cartão é a fala do NPC. Ação aceita: "deixou".
 */
export function tokenActionNoticeText(notice: TokenActionNotice): string {
  const phrase = tokenActionPhrase(notice.action, notice.targetName)
  switch (notice.phase) {
    case 'waiting':
      return `Pedido ao mestre: ${phrase}. Aguardando…`
    case 'accepted':
      if (notice.action === 'acao') return `O mestre deixou: ${phrase}`
      return notice.reply === undefined ? 'O mestre ouviu. A resposta vem na mesa.' : `${notice.targetName} responde`
    case 'refused':
      return `O mestre recusou: ${phrase}`
    case 'rejected':
      return REJECTION_TEXT[notice.reason]
  }
}
