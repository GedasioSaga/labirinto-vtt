import { listaEscrita } from './preparo'
import { ingredienteDe, type EtapaDoPreparo, type GestoDoPreparo } from './tabela'

/**
 * A BANCADA LIVRE, a parte que a página do jogador pode conhecer (docs/design/alquimia/DESENHO.md): o que ela põe, o gesto que
 * escolhe, as etapas que isso vira e a cara do caderno. Nada aqui diz o que uma mistura faz: a regra mora em `livre/`, que a
 * página nunca importa (`livre/segredo.test.ts`). Puro.
 */

/** O gesto que se escolhe para uma planta. Misturar é o fim de toda mistura, e não se escolhe. */
export type GestoDaPlanta = Exclude<GestoDoPreparo, 'misturar'>
export const GESTOS_DA_PLANTA: readonly GestoDaPlanta[] = ['moer', 'extrair', 'ferver']

export const AGUA = 'agua'
/** De um a três ingredientes por mistura, com a água na conta. */
export const INGREDIENTES_MAX = 3

/** Um ingrediente na bancada. A água não tem gesto. */
export interface IngredienteNaMesa {
  id: string
  gesto: GestoDaPlanta | null
}

/** O que sai no frasco, pela forma do desenho (`minigames/alquimia/icones.ts`). */
export const FORMAS_DO_FRASCO = ['Poção', 'Antídoto', 'Tônico', 'Óleo', 'Bomba de gás', 'Pó em saquinho', 'Fumaça', 'Gosma', 'Cheiro', 'Luz engarrafada'] as const
export type FormaDoFrasco = (typeof FORMAS_DO_FRASCO)[number]

export type TipoDaMistura = 'util' | 'estranho' | 'ruim'
export const TIPOS_DA_MISTURA: readonly TipoDaMistura[] = ['util', 'estranho', 'ruim']

/** O que se lê num frasco e numa página: o nome, o efeito, a forma e a cor. */
export interface CaraDoFrasco {
  nome: string
  faz: string
  forma: FormaDoFrasco
  cor: string
}

export const NOME_MAX = 120
export const FAZ_MAX = 1200

/** A cara que veio do fio ou do arquivo. `null` = torta. */
export function caraLida(valor: unknown): CaraDoFrasco | null {
  if (typeof valor !== 'object' || valor === null) return null
  const { nome, faz, forma, cor } = valor as Partial<Record<keyof CaraDoFrasco, unknown>>
  const daLista = FORMAS_DO_FRASCO.find((uma) => uma === forma)
  if (typeof nome !== 'string' || nome.length > NOME_MAX || typeof faz !== 'string' || faz.length > FAZ_MAX || daLista === undefined) return null
  return typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor) ? { nome, faz, forma: daLista, cor } : null
}

/** O frasco que saiu, como a página o mostra. Só chega depois da mistura feita. */
export interface FrascoNaTela extends CaraDoFrasco {
  tipo: TipoDaMistura
  /** A página do caderno que esta mistura abriu agora. Ausente = o grupo já a tinha. */
  nova?: true
}

export const SECOES_DO_CADERNO = ['uma', 'duas', 'derruba', 'falha', 'tres'] as const
export type SecaoDoCaderno = (typeof SECOES_DO_CADERNO)[number]
export const NOME_DA_SECAO: Readonly<Record<SecaoDoCaderno, string>> = {
  uma: 'De uma planta',
  duas: 'De duas plantas',
  derruba: 'O que derruba',
  falha: 'O que deu errado',
  tres: 'Misturas de três',
}

/** Uma página achada, como o grupo a lê. */
export interface PaginaNaTela extends CaraDoFrasco {
  secao: SecaoDoCaderno
  receita: IngredienteNaMesa[]
  /** Quem achou; vazio = o mestre revelou. */
  quem: string
  /** O que a Flor Branca faz com ela, depois que alguém experimentou. */
  forte?: string
  /** O mestre mudou as regras depois: esta receita já não dá o que está escrito. A página não muda, e a bancada não promete. */
  mudou?: true
}

/**
 * Uma mistura que o grupo já fez, do jeito que foi posta: o que saiu. `falhou` = deu em nada, ou a mão passou do ponto. `mudou` = o
 * mestre mudou as regras depois, e agora sai outra coisa. A tela diz que mudou, nunca o que sai.
 */
export interface MisturaFeitaNaTela {
  nome: string
  falhou?: 'nada' | 'mao'
  mudou?: true
}

/** O caderno do grupo no fio: o que já se sabe e quantas faltam em cada parte, nunca quais. */
export interface CadernoNaTela {
  paginas: PaginaNaTela[]
  faltam: Partial<Record<SecaoDoCaderno, number>>
  /** O que já se fez na mesa, pela conta da mistura (`contaDaMesa`). Ausente = nada ainda. */
  feitas?: Record<string, MisturaFeitaNaTela>
}

/** Quantas páginas o grupo tem, de quantas. As de três plantas são achado a mais: não têm conta certa. */
export function contaDoCaderno({ paginas, faltam }: CadernoNaTela): { achadas: number; total: number } {
  const achadas = paginas.filter(({ secao }) => secao !== 'tres').length
  return { achadas, total: achadas + Object.values(faltam).reduce((soma, quantas) => soma + quantas, 0) }
}

/** O item que leva uma receita escrita começa assim (`livre/caderno.ts` o faz; a mesa o mostra). */
export const PREFIXO_DO_PERGAMINHO = 'alq_pergaminho_'

/** O que o "Preparar" manda: a receita da mesa, ou o que está na mesa Livre. */
export type OQuePreparar = { receita: string } | { mistura: IngredienteNaMesa[] }

const temAgua = (mesa: readonly IngredienteNaMesa[]): boolean => mesa.some(({ id }) => id === AGUA)

/** Uma a três coisas diferentes, uma planta no mínimo, e toda planta com o gesto escolhido. */
export function misturaPronta(mesa: readonly IngredienteNaMesa[]): boolean {
  return mesa.length <= INGREDIENTES_MAX && mesa.some(({ id }) => id !== AGUA) && new Set(mesa.map(({ id }) => id)).size === mesa.length && mesa.every(({ id, gesto }) => (id === AGUA) === (gesto === null))
}

/** A mistura do fio ou do arquivo. `null` = não é uma mistura que se faz na mesa. */
export function misturaLida(valor: unknown): IngredienteNaMesa[] | null {
  if (!Array.isArray(valor) || valor.length > INGREDIENTES_MAX) return null
  const lida = valor.flatMap((posta: unknown): IngredienteNaMesa[] => {
    if (typeof posta !== 'object' || posta === null) return []
    const { id, gesto } = posta as { id?: unknown; gesto?: unknown }
    if (typeof id !== 'string' || ingredienteDe(id) === null) return []
    if (id === AGUA) return [{ id, gesto: null }]
    const certo = GESTOS_DA_PLANTA.find((nome) => nome === gesto)
    return certo === undefined ? [] : [{ id, gesto: certo }]
  })
  return lida.length === valor.length && misturaPronta(lida) ? lida : null
}

/** O preparo que a mesa pede: um gesto por planta, com a água na primeira que ferve, e no fim tudo se mistura. */
export function etapasDaMistura(mesa: readonly IngredienteNaMesa[]): EtapaDoPreparo[] {
  const plantas = mesa.filter(({ id }) => id !== AGUA)
  const fervida = temAgua(mesa) ? plantas.findIndex(({ gesto }) => gesto === 'ferver') : -1
  const etapas = plantas.map(({ id, gesto }, i): EtapaDoPreparo => (i === fervida ? ['ferver', id, AGUA] : [gesto ?? 'moer', id]))
  const falta = plantas.length > 1 || (temAgua(mesa) && fervida < 0)
  return falta ? [...etapas, ['misturar']] : etapas
}

const FAZ_O_GESTO: Readonly<Record<GestoDaPlanta, string>> = { moer: 'moer', extrair: 'extrair', ferver: 'ferver' }

/** "Flor Vitalis (extrair), Raiz Purifica (moer) e Água": as palavras dos botões da mesa. */
export const misturaEscrita = (mesa: readonly IngredienteNaMesa[]): string =>
  listaEscrita(mesa.map(({ id, gesto }) => `${ingredienteDe(id)?.nome ?? id}${gesto === null ? '' : ` (${FAZ_O_GESTO[gesto]})`}`))

/** A mesma mistura em qualquer ordem dá a mesma conta: "agua:+vitalis:moer". */
export const contaDaMesa = (mesa: readonly IngredienteNaMesa[]): string => mesa.map(({ id, gesto }) => `${id}:${gesto ?? ''}`).sort().join('+')

/** Quantas misturas feitas o caderno lembra: as mais antigas saem primeiro. */
export const FEITAS_MAX = 400
const CONTA_DA_MESA = /^[a-z]+:[a-z]*([+][a-z]+:[a-z]*){0,2}$/
export const ehContaDaMesa = (valor: string): boolean => CONTA_DA_MESA.test(valor)

/** O caminho de volta da `contaDaMesa`. `null` = não é uma mistura que se faz na mesa. */
export const mesaDaConta = (conta: string): IngredienteNaMesa[] | null =>
  misturaLida(conta.split('+').map((posta) => {
    const [id, gesto] = posta.split(':')
    return { id, gesto }
  }))

const paginaCom = ({ paginas }: CadernoNaTela, conta: string): PaginaNaTela | null => paginas.find(({ secao, receita }) => secao !== 'falha' && contaDaMesa(receita) === conta) ?? null

/** O que a bancada promete: a página do grupo com esta mistura, os mesmos gestos e o que ela ainda dá. `null` = nada a prometer: veja `feitaDaMistura`. */
export function paginaDaMistura(caderno: CadernoNaTela, mesa: readonly IngredienteNaMesa[]): PaginaNaTela | null {
  const pagina = paginaCom(caderno, contaDaMesa(mesa))
  return pagina?.mudou === true ? null : pagina
}

/** O que esta mistura deu da última vez, com os mesmos gestos. `null` = ninguém fez isto ainda. */
export function feitaDaMistura(caderno: CadernoNaTela, mesa: readonly IngredienteNaMesa[]): MisturaFeitaNaTela | null {
  const conta = contaDaMesa(mesa)
  const feita = caderno.feitas?.[conta] ?? null
  const pagina = paginaCom(caderno, conta)
  // A página velha com o mesmo nome: mudou só o número, que a memória da mesa não guarda.
  return pagina?.mudou === true && (feita === null || feita.nome === pagina.nome) ? { nome: pagina.nome, mudou: true } : feita
}
