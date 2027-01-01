/**
 * A GENTE PELA TELA DO CONSTRUTOR: o que o botão da ficha, a etiqueta do placar e o clique no mapa fazem com um morador, com a loja da casa e com
 * o NPC solto na rua. O NPC é a ficha comum do mapa (`Token.npc`): aqui não há cópia do nome nem do lugar dele.
 */
import { addPin, buildPin } from '../../lib/mapFactory'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { tokenRadiusFor } from '../../lib/tokenPlacement'
import { seatTokenCenter } from '../../lib/tokenSize'
import { snapPointForTarget } from '../../pixi/tokenInteraction'
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { LOJAS, PREDIOS, ZONAS } from '../../regras/construtor/catalogo'
import { chaveDoMorador, nomeDoOficio, type Morador } from '../../regras/construtor/gente'
import { chaveDoOficio, ligacaoDaCasa, numeroNoCenso, type DeOndeVem } from '../../regras/construtor/genteDoMapa'
import type { PartesDaPessoa } from '../../regras/construtor/gestosDaGente'
import { dianteDaPorta, lojaDaPorta } from '../../regras/construtor/lojaNaPorta'
import type { Casa, TipoDeLote } from '../../regras/construtor/tipos'
import { lojaDaCasa } from '../../regras/construtor/vestir'
import { lojaNova } from '../../regras/loja/regrasDoPino'
import { pessoaDoCenso } from '../../regras/populacao/censo'
import type { Pin, Token } from '../../types/map'
import type { LugarDaLoja } from '../../types/mapa/loja'
import { useAdventureStore } from '../adventureStore'
import { criarToken } from '../criarToken'
import { useMapStore } from '../mapStore'
import { useTelaDaLojaStore } from '../telaDaLojaStore'
import { useConstrutorStore } from './construtorStore'
import { fazerNoConstrutor } from './fazerNoConstrutor'
import { useMaoDoConstrutor } from './maoDoConstrutor'

/** O mapa e as cidades da População de agora. */
export const deOndeVem = (): DeOndeVem => ({ map: useMapStore.getState().map, cidades: useAdventureStore.getState().adventure?.populacao?.cidades ?? [] })
const gradeDaCidade = (): number => {
  const { cidade, grid } = useMapStore.getState().map
  return cidade?.grade ?? grid
}

// ---------------------------------------------------------------- o morador

/** Muda uma pessoa no lugar em que ela mora: a do censo na campanha, a deste mapa na casa. */
export function mudarQuemMora(casa: Casa, pessoa: Morador, partes: PartesDaPessoa): void {
  const chave = chaveDoMorador(pessoa)
  const ligacao = ligacaoDaCasa(deOndeVem(), casa)
  const n = numeroNoCenso(chave)
  if (ligacao === null || n === null) return fazerNoConstrutor({ tipo: 'mudarPessoa', casa: casa.id, chave, partes })
  const { ela, jeito, oficio: pedido, ...iguais } = partes
  // A dona da loja só tem o ofício da loja enquanto ninguém mexe nela (`comODonoDaLoja`): mudou outra coisa, o que estava na tela fica escrito.
  const daLoja = chaveDoOficio(pessoaDoCenso(ligacao.cidade, ligacao.zona, n).oficio) === pessoa.oficio ? undefined : pessoa.oficio
  const oficio = pedido === undefined ? daLoja : pedido
  useAdventureStore.getState().mudarPessoaDoCenso(ligacao.cidade.id, { zona: ligacao.zona.id, n }, {
    ...iguais,
    ...(ela === undefined ? {} : { dela: ela }),
    ...(jeito === undefined ? {} : { traco: jeito }),
    // O censo guarda a palavra, e não a chave do catálogo.
    ...(oficio === undefined ? {} : { oficio: oficio === null ? null : nomeDoOficio({ oficio, ela: ela ?? pessoa.ela }) }),
  })
  return undefined
}

// ---------------------------------------------------------------- a loja da casa

const CENARIO: Readonly<Partial<Record<string, LugarDaLoja>>> = { ferraria: 'ferreiro', taverna: 'taverna', botica: 'boticario', livraria: 'livraria', armazem: 'armazem', emporio: 'armazem' }

/** A loja desta casa. Na primeira vez o ponto nasce na porta, secreto e sem nome, e a casa guarda qual é: daí em diante um anda com o outro. */
export function abrirALoja(casa: Casa): void {
  const { map, pisoAtivo, setPisoAtivo } = useMapStore.getState()
  const { abrir } = useTelaDaLojaStore.getState()
  const achada = lojaDaPorta(map, casa)
  if (achada !== null) return abrir(achada.id)
  // A casa é do térreo: o ponto nasce lá.
  if (pisoAtivo !== 0) setPisoAtivo(0)
  const pin: Pin = { ...buildPin(`pin_${crypto.randomUUID()}`, dianteDaPorta(map, casa), 'exclamacao'), ...lojaNova(), vitrine: { cenario: CENARIO[lojaDaCasa(casa) ?? ''] ?? 'liso' }, secret: true }
  return fazerNoConstrutor({ tipo: 'lojaNaPorta', casa: casa.id, ponto: pin.id }, { junto: (m) => addPin(m, pin), aoEntrar: () => abrir(pin.id) })
}

// ---------------------------------------------------------------- o ofício que falta

const LOTES: readonly TipoDeLote[] = ['simples', 'densas', 'nobre', 'comercio', 'oficina', 'porto', 'templo']
const lojaDoOficio = (oficio: string): string | null => Object.keys(LOJAS).find((id) => LOJAS[id]?.dono === oficio) ?? null
/** O tipo de bairro em que mais gente tem este ofício. */
const bairroDoOficio = (oficio: string): TipoDeLote => [...LOTES].sort((a, b) => (ZONAS[b].gente.oficios[oficio] ?? 0) - (ZONAS[a].gente.oficios[oficio] ?? 0))[0]
/** O nome do que traz o ofício: a loja dele, ou o bairro. */
export function oQueTraz(oficio: string): string {
  const loja = LOJAS[lojaDoOficio(oficio) ?? '']
  return loja === undefined ? `bairro: ${ZONAS[bairroDoOficio(oficio)].nome.toLowerCase()}` : loja.nome.toLowerCase()
}
/** Põe na mão a loja que traz o ofício ou, sem loja, o bairro. */
export function pegarOficio(oficio: string): void {
  const { abrir, mexer } = useMaoDoConstrutor.getState()
  const loja = lojaDoOficio(oficio)
  const uso = LOJAS[loja ?? '']?.uso
  if (loja === null || uso === undefined) {
    mexer('zonas', { tipo: bairroDoOficio(oficio), modo: 'por' })
    abrir('zonas')
    return
  }
  const predio = PREDIOS.find((p) => p.loja === loja) ?? PREDIOS.find((p) => p.uso === uso) ?? PREDIOS[0]
  mexer('predios', { grupo: 'predio', peca: predio.id, loja, giro: 0, girado: false })
  abrir('predios')
}

// ---------------------------------------------------------------- o NPC solto

/** Os NPCs que se pegam com a Cidade na mão: os do térreo. */
const npcsDoChao = (): readonly Token[] => useMapStore.getState().map.tokens.filter((t) => t.npc === true && pisoDe(t) === 0)
/** O NPC debaixo deste ponto, em quadrados da cidade. O de cima ganha. */
export function npcEm(x: number, y: number, folga: number): Token | null {
  const grade = gradeDaCidade()
  const { grid } = useMapStore.getState().map
  return [...npcsDoChao()].reverse().find((t) => comprimento(t.x / grade - x, t.y / grade - y) <= tokenRadiusFor(grid, t.size) / grade + folga) ?? null
}
export const npcDoMapa = (id: string | null): Token | null => (id === null ? null : (npcsDoChao().find((t) => t.id === id) ?? null))
/** O meio e o tamanho do NPC, em quadrados da cidade. */
export function rodaDoNpc({ x, y, size }: Pick<Token, 'x' | 'y' | 'size'>): { readonly x: number; readonly y: number; readonly r: number } {
  const grade = gradeDaCidade()
  return { x: x / grade, y: y / grade, r: tokenRadiusFor(useMapStore.getState().map.grid, size) / grade }
}
/** O NPC nasce na rua ou na praça, sem nome para os jogadores. */
export function porNpcAqui([x, y]: Ponto): void {
  const { gente, fica, abrir } = useMaoDoConstrutor.getState()
  const { pisoAtivo, setPisoAtivo } = useMapStore.getState()
  if (pisoAtivo !== 0) setPisoAtivo(0)
  const grade = gradeDaCidade()
  const id = criarToken(gente.nome, { at: { x: x * grade, y: y * grade }, npc: true, semNomeParaEles: true }, null)
  if (!fica.gente) abrir('selecionar')
  if (id !== null) useConstrutorStore.getState().escolherNpc(id)
}
/** Como o arrasto de toda ficha: livre, ou no meio da casa com o encaixe de Token ligado. */
export function moverNpc(id: string, [x, y]: Ponto): void {
  const grade = gradeDaCidade()
  const { map, snapTargets, setTokenPosition } = useMapStore.getState()
  const solto = { x: x * grade, y: y * grade }
  const em = snapTargets.token ? seatTokenCenter(solto, snapPointForTarget('token', map.gridShape, solto.x, solto.y, map.grid), map.grid, npcDoMapa(id)?.size ?? 1) : solto
  setTokenPosition(id, em.x, em.y)
}
/** Outro igual ao lado, que é outra pessoa: sem a ficha de personagem nem o lugar no censo do primeiro. */
export function copiarNpc(id: string): void {
  const npc = npcDoMapa(id)
  if (npc === null) return
  const { map, addToken } = useMapStore.getState()
  const { censo: _censo, ...resto } = npc
  const novo = crypto.randomUUID()
  addToken({ ...resto, id: novo, x: npc.x + map.grid * npc.size, characterId: null, publicName: null })
  useConstrutorStore.getState().escolherNpc(novo)
}
export function apagarNpc(id: string): void {
  useMapStore.getState().removeToken(id)
  useConstrutorStore.getState().escolher([])
}
