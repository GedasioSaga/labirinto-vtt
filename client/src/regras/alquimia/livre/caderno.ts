import type { ItemDoCatalogo } from '../../../lib/itens/modelo'
import { AGUA, INGREDIENTES_MAX, misturaEscrita, PREFIXO_DO_PERGAMINHO, SECOES_DO_CADERNO, type CadernoNaTela, type IngredienteNaMesa, type PaginaNaTela, type SecaoDoCaderno } from '../bancadaLivre'
import { PAGINAS_MAX, QUEM_MAX, type AjustesDaMistura, type AlquimiaDoGrupo, type PaginaAchada } from '../grupo'
import { CATEGORIA_DA_ALQUIMIA } from '../itens'
import { falhaDaMistura, FALHAS_DA_MISTURA, misturar, type FalhaDaMistura, type ResultadoDaMistura } from './misturar'
import { OPOSTAS, POR_DENTRO, porDentroDe, saoOpostas } from './porDentro'

/**
 * O CADERNO DO GRUPO (docs/design/alquimia/DESENHO.md): as páginas achadas, com quem achou, e o que o mestre mudou nos números.
 * Mora na campanha (`Adventure.alquimia`). O nome e o efeito nunca se guardam: são refeitos da regra na hora, então mudar um
 * número muda a página também. Só o mestre importa daqui; o jogador recebe `cadernoNaTela`. Puro.
 */

export interface PaginaPossivel {
  chave: string
  secao: SecaoDoCaderno
  receita: IngredienteNaMesa[]
}

const agua: IngredienteNaMesa = { id: AGUA, gesto: null }
const comGesto = (id: string): IngredienteNaMesa => ({ id, gesto: porDentroDe(id)?.gesto ?? null })
const claras = POR_DENTRO.filter(({ clara }) => clara !== null).map(({ id }) => id)
const escuras = POR_DENTRO.filter(({ escura, familia }) => escura !== null && familia !== 'torpor').map(({ id }) => id)

function secaoDe(chave: string): SecaoDoCaderno {
  const [tipo, ids = ''] = chave.split(':')
  const quantas = ids.split('.').length
  if (tipo === 'b') return 'uma'
  if (tipo === 'f') return 'falha'
  if (tipo === 'e') return quantas > 1 && ids !== 'liana.sono' ? 'tres' : 'derruba'
  return quantas === 1 ? 'uma' : quantas === 2 ? 'duas' : 'tres'
}

const RECEITA_DA_FALHA: Readonly<Record<FalhaDaMistura, IngredienteNaMesa[]>> = {
  fumaca: OPOSTAS[0].map(comGesto),
  gosma: [{ id: 'vitalis', gesto: 'moer' }],
  cheiro: [comGesto('vitalis'), agua],
}

/** As páginas que têm silhueta: as de uma planta, as de duas, as que derrubam e as do que dá errado. As de três não têm conta. */
export const PAGINAS_DO_CADERNO: readonly PaginaPossivel[] = [
  ...claras.map((id) => ({ chave: `c:${id}`, secao: 'uma' as const, receita: [comGesto(id), agua] })),
  { chave: 'b', secao: 'uma', receita: [comGesto('branca'), agua] },
  ...claras.flatMap((a, i) => claras.slice(i + 1).filter((b) => !saoOpostas(a, b)).map((b) => ({ chave: `c:${a}.${b}`, secao: 'duas' as const, receita: [comGesto(a), comGesto(b), agua] }))),
  ...escuras.map((id) => ({ chave: `e:${id}`, secao: 'derruba' as const, receita: [comGesto('liana'), comGesto(id), agua] })),
  ...['liana', 'sono'].map((id) => ({ chave: `e:${id}`, secao: 'derruba' as const, receita: [comGesto(id), agua] })),
  { chave: 'e:liana.sono', secao: 'derruba', receita: [comGesto('liana'), comGesto('sono'), agua] },
  ...FALHAS_DA_MISTURA.map((qual) => ({ chave: `f:${qual}`, secao: 'falha' as const, receita: RECEITA_DA_FALHA[qual] })),
]

const POSSIVEL: ReadonlyMap<string, PaginaPossivel> = new Map(PAGINAS_DO_CADERNO.map((pagina) => [pagina.chave, pagina]))

/** O frasco de uma página, refeito da regra de agora. */
export function resultadoDaPagina(chave: string, receita: readonly IngredienteNaMesa[], ajustes?: AjustesDaMistura): ResultadoDaMistura {
  const falha = FALHAS_DA_MISTURA.find((qual) => chave === `f:${qual}`)
  return falha === undefined ? misturar(receita, ajustes) : falhaDaMistura(falha, receita, ajustes)
}

/** Anota o que saiu. A página de antes só melhora: ganha a água que faltava na receita, e a marca da Flor Branca. */
export function anotarNoCaderno(grupo: AlquimiaDoGrupo | undefined, { pagina: chave, receita, forte }: Pick<ResultadoDaMistura, 'pagina' | 'receita' | 'forte'>, quem: string): { grupo: AlquimiaDoGrupo; nova: boolean } {
  const antes = grupo ?? { paginas: [] }
  const ja = antes.paginas.find((pagina) => pagina.chave === chave)
  const limpa = receita.filter(({ id }) => !(forte && id === 'branca'))
  if (ja === undefined) return { grupo: { ...antes, paginas: [...antes.paginas, { chave, receita: limpa, quem: quem.slice(0, QUEM_MAX), ...(forte ? { forte: true } : {}) }] }, nova: true }
  const comAgua = !ja.receita.some(({ id }) => id === AGUA) && limpa.some(({ id }) => id === AGUA) && secaoDe(chave) !== 'falha'
  if (!comAgua && (!forte || ja.forte === true)) return { grupo: antes, nova: false }
  const melhor: PaginaAchada = { ...ja, ...(comAgua ? { receita: limpa } : {}), ...(forte ? { forte: true } : {}) }
  return { grupo: { ...antes, paginas: antes.paginas.map((pagina) => (pagina === ja ? melhor : pagina)) }, nova: false }
}

/** O mestre abre uma página para o grupo. */
export function revelarPagina(grupo: AlquimiaDoGrupo | undefined, chave: string): AlquimiaDoGrupo {
  const pagina = POSSIVEL.get(chave)
  return pagina === undefined ? (grupo ?? { paginas: [] }) : anotarNoCaderno(grupo, { pagina: chave, receita: pagina.receita, forte: false }, '').grupo
}

/** O que saiu do caderno com uma página: é só isto que o "Desfazer" devolve. */
export interface PaginaTirada {
  paginas: PaginaAchada[]
}

/** O mestre tira uma página do caderno do grupo. */
export function tirarPagina(grupo: AlquimiaDoGrupo, chave: string): { grupo: AlquimiaDoGrupo; tirada: PaginaTirada } {
  const daqui = (pagina: PaginaAchada): boolean => pagina.chave === chave
  return { grupo: { ...grupo, paginas: grupo.paginas.filter((pagina) => !daqui(pagina)) }, tirada: { paginas: grupo.paginas.filter(daqui) } }
}

/** A página de volta ao caderno como ele está AGORA: o que o grupo achou e o que o mestre mudou no meio ficam como estão. */
export function devolverPagina(grupo: AlquimiaDoGrupo | undefined, tirada: PaginaTirada): AlquimiaDoGrupo {
  const agora = grupo ?? { paginas: [] }
  const faltam = tirada.paginas.filter(({ chave }) => !agora.paginas.some((pagina) => pagina.chave === chave))
  return faltam.length === 0 ? agora : { ...agora, paginas: [...agora.paginas, ...faltam] }
}

const BRANCA: IngredienteNaMesa = comGesto('branca')

function naTela({ chave, receita, quem, forte }: PaginaAchada, ajustes: AjustesDaMistura | undefined): PaginaNaTela {
  const { nome, faz, forma, cor } = resultadoDaPagina(chave, receita, ajustes)
  const semAgua = receita.filter(({ id }) => id !== AGUA)
  const comBranca = forte === true && semAgua.length < INGREDIENTES_MAX ? misturar([...(receita.length < INGREDIENTES_MAX ? receita : semAgua), BRANCA], ajustes).faz : undefined
  return { secao: secaoDe(chave), nome, faz, forma, cor, receita: receita.map((posta) => ({ ...posta })), quem, ...(comBranca === undefined ? {} : { forte: comBranca }) }
}

/** O que o jogador recebe: as páginas achadas, e só o número das que faltam. */
export function cadernoNaTela(grupo: AlquimiaDoGrupo | undefined): CadernoNaTela {
  const paginas = [...(grupo?.paginas ?? [])].sort((a, b) => ordemDaPagina(a.chave) - ordemDaPagina(b.chave))
  const achadas = new Set(paginas.map(({ chave }) => chave))
  const faltam: CadernoNaTela['faltam'] = {}
  for (const { chave, secao } of PAGINAS_DO_CADERNO) if (!achadas.has(chave)) faltam[secao] = (faltam[secao] ?? 0) + 1
  return { paginas: paginas.map((pagina) => naTela(pagina, grupo?.ajustes)), faltam }
}

const ordemDaPagina = (chave: string): number => SECOES_DO_CADERNO.indexOf(secaoDe(chave)) * PAGINAS_MAX + Math.max(0, PAGINAS_DO_CADERNO.findIndex((pagina) => pagina.chave === chave))

export interface PaginaDoMestre extends PaginaNaTela {
  chave: string
  achada: boolean
}

/** O mestre vê tudo: as possíveis e as de três que o grupo achou. */
export function cadernoDoMestre(grupo: AlquimiaDoGrupo | undefined): PaginaDoMestre[] {
  const achadas = new Map((grupo?.paginas ?? []).map((pagina) => [pagina.chave, pagina]))
  const deTres = (grupo?.paginas ?? []).filter(({ chave }) => !POSSIVEL.has(chave))
  return [
    ...PAGINAS_DO_CADERNO.map(({ chave, receita }) => ({ ...naTela(achadas.get(chave) ?? { chave, receita, quem: '' }, grupo?.ajustes), chave, achada: achadas.has(chave) })),
    ...deTres.map((pagina) => ({ ...naTela(pagina, grupo?.ajustes), chave: pagina.chave, achada: true })),
  ]
}

/** O PERGAMINHO: a receita pronta, como item que se entrega. Quem lê é a descrição dele, na mochila e na mesa. */
export function pergaminhoDe(chave: string, grupo: AlquimiaDoGrupo | undefined, imagem: string | null): ItemDoCatalogo | null {
  const receita = grupo?.paginas.find((pagina) => pagina.chave === chave)?.receita ?? POSSIVEL.get(chave)?.receita
  if (receita === undefined) return null
  const { nome, faz } = resultadoDaPagina(chave, receita, grupo?.ajustes)
  return {
    id: `${PREFIXO_DO_PERGAMINHO}${chave.replace(/[:.]/g, '_')}`, nome: `Pergaminho: ${nome}`, descricao: `Na mesa de alquimia: ${misturaEscrita(receita)}. ${faz}`,
    imagem, categoria: CATEGORIA_DA_ALQUIMIA, preco: null, empilhavel: true, tipo: 'outros',
  }
}

/** O grupo com outros números. Nada mudado = o campo sai. */
export function comAjustes({ ajustes: _antes, ...grupo }: AlquimiaDoGrupo, ajustes: AjustesDaMistura | undefined): AlquimiaDoGrupo {
  return { ...grupo, ...(ajustes === undefined ? {} : { ajustes }) }
}
