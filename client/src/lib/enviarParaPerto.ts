import type { MapData, Token } from '../types/map'
import { gatherSpots, type ChaoDaReuniao } from './gatherParty'
import { grupoDaFicha, textoDeBusca } from './pastasDeFichas'
import type { Personagem } from './personagem'
import { withPlayerVisibleTokens } from './pinTravel'
import { mapaDoPiso, pisoDe } from './pisos'
import { tokenSizeInSquares } from './tokenSize'

/**
 * "ENVIAR PARA PERTO DE ›" do botão direito (pedido de 25/11/2026: "um botão
 * de enviar para perto de outro NPC ou para perto de um jogador no mapa,
 * porque eu to criando várias cópias do mesmo NPC") — a parte pura: quem o
 * submenu oferece e onde cada ficha assenta. Quem move (num passo do Ctrl+Z)
 * é `stores/enviarParaPerto.ts`.
 */

/** Uma linha do submenu: o token do mapa e o que a lista mostra dele. */
export interface AlvoDoEnvio {
  token: Token
  /** A ficha ligada (o retrato); `undefined` = token sem ficha. */
  personagem: Personagem | undefined
  /** O nome como o mestre o distingue: cópias do mesmo nome ganham número ("Zumbi 2"). */
  nome: string
  jogador: boolean
}

/**
 * Jogador = o token não é NPC e é ficha de jogador (a marca do token ou o tipo
 * da ficha ligada). O resto (NPC, inimigo, token sem ficha) vai na lista dos NPCs.
 */
function ehJogador(token: Token, personagem: Personagem | undefined): boolean {
  if (token.npc === true) return false
  return token.playerCharacter === true || (personagem !== undefined && grupoDaFicha(personagem) === 'jogadores')
}

/**
 * Os tokens do mapa aberto para onde a seleção pode ir, menos os que vão:
 * JOGADORES primeiro, depois os NPCs, cada grupo em ordem de nome (com o
 * número no lugar certo: "Zumbi 2" antes de "Zumbi 10"). `rotulos` = os nomes
 * numerados do mapa (`nomesNumerados`).
 */
export function alvosParaPerto(
  tokens: readonly Token[],
  personagens: readonly Personagem[],
  rotulos: ReadonlyMap<string, string>,
  indo: readonly string[],
): AlvoDoEnvio[] {
  const vao = new Set(indo)
  const porId = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  const alvos = tokens
    .filter((token) => !vao.has(token.id))
    .map((token): AlvoDoEnvio => {
      const personagem = token.characterId === null ? undefined : porId.get(token.characterId)
      return { token, personagem, nome: rotulos.get(token.id) ?? (token.name.trim() || 'Token sem nome'), jogador: ehJogador(token, personagem) }
    })
  return alvos.sort((a, b) => Number(b.jogador) - Number(a.jogador) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true, sensitivity: 'base' }))
}

/** Os alvos cujo nome bate com a busca (sem acento, sem caixa). Busca vazia: todos. */
export function filtrarAlvos(alvos: readonly AlvoDoEnvio[], busca: string): AlvoDoEnvio[] {
  const termo = textoDeBusca(busca)
  return termo.length === 0 ? [...alvos] : alvos.filter((alvo) => textoDeBusca(alvo.nome).includes(termo))
}

/** A ordem em que as fichas do envio sentam: a de jogadora à vista, a de jogadora que o mestre escondeu, a sem dona. */
function vezDeSentar(token: Token, chao: ChaoDaReuniao | null): number {
  if (chao === null) return 2
  return token.hidden === true || token.secret === true ? 1 : 0
}

/** Onde cada ficha assenta, o piso do alvo e as que não couberam. */
export interface LugaresPertoDoAlvo {
  piso: number
  lugares: { id: string; x: number; y: number }[]
  /** Os ids que não acharam casa livre perto do alvo: ficam onde estão. */
  semLugar: string[]
}

/**
 * As casas livres mais perto do token `alvoId`, uma para cada ficha de
 * `tokenIds` (menos o próprio alvo), no PISO DO ALVO: a procura do "Reunir o
 * grupo aqui" (`gatherSpots`) no recorte daquele piso, então a ficha nunca cai
 * dentro de parede, do outro lado de uma, nem em cima de outra ficha de lá;
 * várias se espalham em volta, a primeira mais perto. As que vão não contam
 * como obstáculo (saem do lugar). `null` = o alvo não está no mapa.
 *
 * A FICHA DE JOGADORA (28/12/2026): `chaoDe` dá o mapa como a dona a tem na
 * tela, e a casa dela é procurada nele. O que ela não vê, parede ou ficha, não
 * a desvia: a casa pulada contaria que há algo ali. `null` = ficha sem dona.
 * Por isso ela senta primeiro, e quem o mestre escondeu desvia dela. O corpo do
 * alvo ocupa sempre, mesmo escondido: "perto" não é dentro dele.
 */
export function lugaresPertoDoAlvo(map: MapData, alvoId: string, tokenIds: readonly string[], chaoDe: (token: Token) => ChaoDaReuniao | null = () => null): LugaresPertoDoAlvo | null {
  const alvo = map.tokens.find((token) => token.id === alvoId)
  if (alvo === undefined) return null
  const piso = pisoDe(alvo)
  const ids = new Set(tokenIds)
  const indo = map.tokens
    .filter((token) => ids.has(token.id) && token.id !== alvoId)
    .map((token) => ({ token, chao: chaoDe(token) }))
    .sort((a, b) => vezDeSentar(a.token, a.chao) - vezDeSentar(b.token, b.chao))
  const foraDaConta = new Set([alvoId, ...indo.map(({ token }) => token.id)])
  const lugares: LugaresPertoDoAlvo['lugares'] = []
  const semLugar: string[] = []
  const sentadas: Token[] = []
  for (const { token, chao } of indo) {
    const doPiso = mapaDoPiso(chao?.mapa ?? map, piso)
    const semQuemVai = { ...doPiso, tokens: doPiso.tokens.filter((t) => !foraDaConta.has(t.id)) }
    const moradoras = chao === null ? semQuemVai : withPlayerVisibleTokens(semQuemVai)
    const [casa = null] = gatherSpots(
      { ...moradoras, tokens: [...moradoras.tokens, alvo, ...sentadas] },
      { x: alvo.x, y: alvo.y },
      [tokenSizeInSquares(token)],
      new Set(),
      [],
      (p) => chao === null || !chao.cortada(alvo, p),
    )
    if (casa === null) semLugar.push(token.id)
    else {
      lugares.push({ id: token.id, x: casa.x, y: casa.y })
      sentadas.push({ ...token, x: casa.x, y: casa.y })
    }
  }
  return { piso, lugares, semLugar }
}
