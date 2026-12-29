import { formatNoteTime } from '../../player/PlayerNotebook'
import type { TokenContract } from '../../types/map'
import { nomesDeAtribuir } from '../AtribuirToken'

export interface RoomPanelToken {
  id: string
  name: string
  /** Cena de FUNDO onde a ficha está; ausente = a cena aberta no editor. */
  sceneName?: string
  /** Ficha de NPC: fica fora dos botões de um clique (continua na lista). */
  npc?: boolean
  /** Cor do disco do token no mapa (`#rrggbb`): o retrato sem foto na lista de atribuir. */
  cor?: string
  /** A cópia embutida da foto (`Token.imageData`); ausente = disco com as iniciais. */
  retrato?: string
}

/** 0 = cena aberta, 1 = outra cena: a ficha que o mestre está vendo vem antes. */
function sceneRank(token: RoomPanelToken): number {
  return token.sceneName === undefined ? 0 : 1
}

/**
 * Botões de um clique: só ficha SEM dono e que não é NPC, de qualquer cena.
 * Ficha de outro jogador nunca vira um clique — o clique errado derrubaria
 * quem está jogando; ela fica na lista, marcada, com confirmação.
 */
export function quickAssignTokens(tokens: RoomPanelToken[], owners: ReadonlyMap<string, string>): RoomPanelToken[] {
  return tokens
    .filter((token) => !owners.has(token.id) && token.npc !== true)
    .sort((a, b) => sceneRank(a) - sceneRank(b))
    .slice(0, QUICK_ASSIGN_MAX)
}

/** Paleta das bolinhas dos botões de um clique: tons distintos e legíveis no tema escuro. */
const TOKEN_DOT_COLORS = ['#e57373', '#64b5f6', '#81c784', '#ffd54f', '#ba68c8', '#4dd0e1', '#ff8a65', '#a1887f']

/**
 * Cor estável por token (hash do id), para diferenciar de relance dois tokens
 * de nome parecido. Depende só do id: renomear não troca a cor.
 */
export function tokenDotColor(tokenId: string): string {
  let hash = 0
  for (let i = 0; i < tokenId.length; i += 1) hash = (hash * 31 + tokenId.charCodeAt(i)) >>> 0
  return TOKEN_DOT_COLORS[hash % TOKEN_DOT_COLORS.length]
}

/** "Biblioteca · " para ficha de outra cena; nada para a da cena aberta. */
function scenePrefix(token: RoomPanelToken): string {
  return token.sceneName === undefined ? '' : `${token.sceneName} · `
}

/**
 * Texto da opção: `<option>` nativo não aceita elemento filho, então a bolinha
 * é um caractere. `owner`: quem joga com ela hoje ("Machado — de Bruno").
 */
export function assignOptionLabel(token: RoomPanelToken, owner?: string): string {
  const npc = token.npc === true ? ' (NPC)' : ''
  const ownedBy = owner === undefined ? '' : ` — de ${owner}`
  return `● ${scenePrefix(token)}${token.name}${npc}${ownedBy}`
}

/**
 * Quantos tokens viram botão de um clique no card de quem está esperando. O
 * resto continua na lista suspensa abaixo — com 20 tokens a fileira de botões
 * viraria um paredão e o mestre leria mais devagar que no `<select>`.
 */
export const QUICK_ASSIGN_MAX = 6

/** Nome acessível do botão de um clique; é por ele que o mestre e o teste acham o token. */
export function quickAssignLabel(token: RoomPanelToken): string {
  return `${scenePrefix(token)}Atribuir ${token.name}`
}

/**
 * Candidatas a ajudante: só ficha SEM dono (emprestar a de outro jogador
 * derrubaria quem joga com ela), NPC primeiro — é o caso de quase sempre.
 */
export function lendableTokens(tokens: RoomPanelToken[], owners: ReadonlyMap<string, string>): RoomPanelToken[] {
  return tokens.filter((token) => !owners.has(token.id)).sort((a, b) => (a.npc === true ? 0 : 1) - (b.npc === true ? 0 : 1) || sceneRank(a) - sceneRank(b))
}

/** Prazos do empréstimo. `null` = "Até eu tirar"; o resto em minutos do relógio do mestre. */
export const LOAN_DURATIONS: readonly { value: string; label: string; minutos: number | null }[] = [
  { value: '15', label: '15 minutos', minutos: 15 },
  { value: '30', label: '30 minutos', minutos: 30 },
  { value: '60', label: '1 hora', minutos: 60 },
  { value: '120', label: '2 horas', minutos: 120 },
  { value: 'manual', label: 'Até eu tirar', minutos: null },
]

export const LOAN_DURATION_DEFAULT = '30'

/** "Tiziu — ajudante até 21:30 · levar o recado": o que o mestre lê no card de quem segura a ficha. */
export function loanBadge(name: string, contrato: TokenContract): string {
  const prazo = contrato.ate === null ? 'até eu tirar' : `até ${formatNoteTime(contrato.ate)}`
  return `${name} — ajudante ${prazo}${contrato.tarefa === '' ? '' : ` · ${contrato.tarefa}`}`
}

/**
 * Nome da ficha para o botão "Remover …", com o mesmo número da lista de
 * atribuir quando o nome repete na cena ("Alce 3"); `null` quando ela não
 * existe em cena nenhuma (desfeita com Ctrl+Z): não há nome para mostrar.
 */
export function tokenName(tokens: RoomPanelToken[], tokenId: string): string | null {
  return nomesDeAtribuir(tokens).get(tokenId) ?? null
}
