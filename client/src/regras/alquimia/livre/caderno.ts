import type { ItemDoCatalogo } from '../../../lib/itens/modelo'
import { AGUA, contaDaMesa, FEITAS_MAX, INGREDIENTES_MAX, mesaDaConta, misturaEscrita, PREFIXO_DO_PERGAMINHO, SECOES_DO_CADERNO, type CadernoNaTela, type IngredienteNaMesa, type MisturaFeitaNaTela, type PaginaNaTela, type SecaoDoCaderno } from '../bancadaLivre'
import { PAGINAS_MAX, QUEM_MAX, type AjustesDaMistura, type AlquimiaDoGrupo, type MisturaFeita, type PaginaAchada, type RetratoDaPagina } from '../grupo'
import { CATEGORIA_DA_ALQUIMIA } from '../itens'
import { falhaDaMistura, FALHAS_DA_MISTURA, misturar, type FalhaDaMistura, type ResultadoDaMistura } from './misturar'
import { OPOSTAS, POR_DENTRO, porDentroDe, saoOpostas } from './porDentro'

/**
 * O CADERNO DO GRUPO (docs/design/alquimia/DESENHO.md): as páginas achadas, com quem achou, e o que o mestre mudou nos números.
 * Mora na campanha (`Adventure.alquimia`). A página achada guarda o que se descobriu (`retrato`): mudar um número ou desligar uma
 * regra vale para o próximo frasco, e a página só muda quando alguém faz a mistura de novo. Só o mestre importa daqui; o jogador
 * recebe `cadernoNaTela`. Puro.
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

/** Esta receita, com as regras de agora, ainda dá esta página. */
const aindaDa = (chave: string, receita: readonly IngredienteNaMesa[], ajustes: AjustesDaMistura | undefined): boolean => resultadoDaPagina(chave, receita, ajustes).pagina === chave

/**
 * A página depois desta mistura. A de antes só melhora: ganha a água que faltava na receita e a marca da Flor Branca, e o que se lê
 * nela é o que saiu agora. A receita que o mestre fez deixar de valer dá lugar à que acabou de dar certo.
 */
function paginaDepois(ja: PaginaAchada | undefined, { pagina: chave, receita, forte }: Pick<ResultadoDaMistura, 'pagina' | 'receita' | 'forte'>, quem: string, ajustes: AjustesDaMistura | undefined): PaginaAchada {
  const limpa = receita.filter(({ id }) => !(forte && id === 'branca'))
  const comAgua = ja !== undefined && !ja.receita.some(({ id }) => id === AGUA) && limpa.some(({ id }) => id === AGUA) && secaoDe(chave) !== 'falha'
  const pagina: PaginaAchada = { chave, receita: ja === undefined || comAgua || !aindaDa(chave, ja.receita, ajustes) ? limpa : ja.receita, quem: ja?.quem ?? quem.slice(0, QUEM_MAX), ...(forte || ja?.forte === true ? { forte: true } : {}) }
  const retrato = aindaDa(chave, pagina.receita, ajustes) ? retratoDe(pagina, ajustes) : ja?.retrato
  return { ...pagina, ...(retrato === undefined ? {} : { retrato }) }
}

const CHEIRO = 'f:cheiro'

/** A mesa lembra o que esta mistura deu. A mão que passou do ponto não apaga o que já se sabia dela. */
function feitasDepois(feitas: Readonly<Record<string, MisturaFeita>> = {}, mesa: readonly IngredienteNaMesa[], feita: MisturaFeita): Readonly<Record<string, MisturaFeita>> {
  const conta = contaDaMesa(mesa)
  const { [conta]: antes, ...outras } = feitas
  if (antes !== undefined && (feita.chave === CHEIRO || (antes.chave === feita.chave && antes.nome === feita.nome))) return feitas
  return Object.fromEntries([...Object.entries(outras), [conta, feita] as const].slice(-FEITAS_MAX))
}

/** Anota o que saiu. `mesa` = o que a pessoa pôs, com os gestos dela; ausente = o mestre mostrou a página. Nada de novo = o mesmo objeto, e ninguém recebe o caderno outra vez. */
export function anotarNoCaderno(grupo: AlquimiaDoGrupo | undefined, resultado: Pick<ResultadoDaMistura, 'pagina' | 'receita' | 'forte' | 'nome'>, quem: string, mesa?: readonly IngredienteNaMesa[]): { grupo: AlquimiaDoGrupo; nova: boolean } {
  const comPagina = anotarPagina(grupo ?? { paginas: [] }, resultado, quem)
  if (mesa === undefined) return comPagina
  const { feitas } = comPagina.grupo
  const depois = feitasDepois(feitas, mesa, { chave: resultado.pagina, nome: resultado.nome })
  return depois === feitas ? comPagina : { ...comPagina, grupo: { ...comPagina.grupo, feitas: depois } }
}

function anotarPagina(antes: AlquimiaDoGrupo, resultado: Pick<ResultadoDaMistura, 'pagina' | 'receita' | 'forte'>, quem: string): { grupo: AlquimiaDoGrupo; nova: boolean } {
  const ja = antes.paginas.find((pagina) => pagina.chave === resultado.pagina)
  const depois = paginaDepois(ja, resultado, quem, antes.ajustes)
  if (JSON.stringify(depois) === JSON.stringify(ja)) return { grupo: antes, nova: false }
  return { grupo: { ...antes, paginas: ja === undefined ? [...antes.paginas, depois] : antes.paginas.map((pagina) => (pagina === ja ? depois : pagina)) }, nova: ja === undefined }
}

/** O mestre abre uma página para o grupo. */
export function revelarPagina(grupo: AlquimiaDoGrupo | undefined, chave: string): AlquimiaDoGrupo {
  const pagina = POSSIVEL.get(chave)
  return pagina === undefined ? (grupo ?? { paginas: [] }) : anotarPagina(grupo ?? { paginas: [] }, { pagina: chave, receita: pagina.receita, forte: false }, '').grupo
}

/** O que saiu do caderno com uma página: é só isto que o "Desfazer" devolve. */
export interface PaginaTirada {
  paginas: PaginaAchada[]
  feitas: Record<string, MisturaFeita>
}

/** O mestre tira uma página do caderno do grupo, e a mesa esquece as misturas que deram nela. */
export function tirarPagina({ paginas, feitas = {}, ...resto }: AlquimiaDoGrupo, chave: string): { grupo: AlquimiaDoGrupo; tirada: PaginaTirada } {
  const daqui = (uma: { chave: string }): boolean => uma.chave === chave
  const saem = Object.entries(feitas).filter(([, feita]) => daqui(feita))
  const ficam = Object.entries(feitas).filter(([, feita]) => !daqui(feita))
  return {
    grupo: { ...resto, paginas: paginas.filter((pagina) => !daqui(pagina)), ...(ficam.length === 0 ? {} : { feitas: Object.fromEntries(ficam) }) },
    tirada: { paginas: paginas.filter(daqui), feitas: Object.fromEntries(saem) },
  }
}

/** A página de volta ao caderno como ele está AGORA: o que o grupo achou e o que o mestre mudou no meio ficam como estão. */
export function devolverPagina(grupo: AlquimiaDoGrupo | undefined, tirada: PaginaTirada): AlquimiaDoGrupo {
  const agora = grupo ?? { paginas: [] }
  const faltam = tirada.paginas.filter(({ chave }) => !agora.paginas.some((pagina) => pagina.chave === chave))
  if (faltam.length === 0) return agora
  const feitas = { ...tirada.feitas, ...agora.feitas }
  return { ...agora, paginas: [...agora.paginas, ...faltam], ...(Object.keys(feitas).length === 0 ? {} : { feitas }) }
}

const BRANCA: IngredienteNaMesa = comGesto('branca')

/** O que a página diz com as regras de agora. */
function retratoDe({ chave, receita, forte }: Pick<PaginaAchada, 'chave' | 'receita' | 'forte'>, ajustes: AjustesDaMistura | undefined): RetratoDaPagina {
  const { nome, faz, forma, cor } = resultadoDaPagina(chave, receita, ajustes)
  const semAgua = receita.filter(({ id }) => id !== AGUA)
  const comBranca = forte === true && semAgua.length < INGREDIENTES_MAX ? misturar([...(receita.length < INGREDIENTES_MAX ? receita : semAgua), BRANCA], ajustes).faz : undefined
  return { nome, faz, forma, cor, ...(comBranca === undefined ? {} : { forte: comBranca }) }
}

/** O que a mesma receita dá com as regras de agora, quando já não é o que o grupo descobriu. */
function outroAgora({ retrato, ...pagina }: PaginaAchada, ajustes: AjustesDaMistura | undefined): RetratoDaPagina | null {
  if (retrato === undefined) return null
  const agora = retratoDe(pagina, ajustes)
  return agora.nome === retrato.nome && agora.faz === retrato.faz ? null : agora
}

function naTela(pagina: PaginaAchada, ajustes: AjustesDaMistura | undefined): PaginaNaTela {
  const { chave, receita, quem, retrato = retratoDe(pagina, ajustes) } = pagina
  return { secao: secaoDe(chave), ...retrato, receita: receita.map((posta) => ({ ...posta })), quem, ...(outroAgora(pagina, ajustes) === null ? {} : { mudou: true }) }
}

function feitaNaTela(conta: string, { chave, nome }: MisturaFeita, ajustes: AjustesDaMistura | undefined): MisturaFeitaNaTela {
  // A mão que passou do ponto não é regra: o que o mestre muda não a desmente.
  if (chave === CHEIRO) return { nome, falhou: 'mao' }
  const mesa = mesaDaConta(conta)
  const agora = mesa === null ? null : misturar(mesa, ajustes)
  return { nome, ...(chave.startsWith('f:') ? { falhou: 'nada' } : {}), ...(agora === null || (agora.pagina === chave && agora.nome === nome) ? {} : { mudou: true }) }
}

/** O que o jogador recebe: as páginas achadas, o que cada mistura já feita deu, e só o número das que faltam. */
export function cadernoNaTela(grupo: AlquimiaDoGrupo | undefined): CadernoNaTela {
  const paginas = [...(grupo?.paginas ?? [])].sort((a, b) => ordemDaPagina(a.chave) - ordemDaPagina(b.chave))
  const achadas = new Set(paginas.map(({ chave }) => chave))
  const faltam: CadernoNaTela['faltam'] = {}
  for (const { chave, secao } of PAGINAS_DO_CADERNO) if (!achadas.has(chave)) faltam[secao] = (faltam[secao] ?? 0) + 1
  const feitas = Object.entries(grupo?.feitas ?? {}).map(([conta, feita]) => [conta, feitaNaTela(conta, feita, grupo?.ajustes)] as const)
  return { paginas: paginas.map((pagina) => naTela(pagina, grupo?.ajustes)), faltam, ...(feitas.length === 0 ? {} : { feitas: Object.fromEntries(feitas) }) }
}

const ordemDaPagina = (chave: string): number => SECOES_DO_CADERNO.indexOf(secaoDe(chave)) * PAGINAS_MAX + Math.max(0, PAGINAS_DO_CADERNO.findIndex((pagina) => pagina.chave === chave))

export interface PaginaDoMestre extends PaginaNaTela {
  chave: string
  achada: boolean
  /** O que a mesma receita dá com as regras de agora, quando já não é o que o grupo descobriu. */
  agora?: string
}

function doMestre(pagina: PaginaAchada, achada: boolean, ajustes: AjustesDaMistura | undefined): PaginaDoMestre {
  const agora = outroAgora(pagina, ajustes)
  return { ...naTela(pagina, ajustes), chave: pagina.chave, achada, ...(agora === null ? {} : { agora: `${agora.nome}. ${agora.faz}` }) }
}

/** O mestre vê tudo: as possíveis e as de três que o grupo achou. */
export function cadernoDoMestre(grupo: AlquimiaDoGrupo | undefined): PaginaDoMestre[] {
  const achadas = new Map((grupo?.paginas ?? []).map((pagina) => [pagina.chave, pagina]))
  const deTres = (grupo?.paginas ?? []).filter(({ chave }) => !POSSIVEL.has(chave))
  return [
    ...PAGINAS_DO_CADERNO.map(({ chave, receita }) => doMestre(achadas.get(chave) ?? { chave, receita, quem: '' }, achadas.has(chave), grupo?.ajustes)),
    ...deTres.map((pagina) => doMestre(pagina, true, grupo?.ajustes)),
  ]
}

/** O PERGAMINHO: a receita pronta, como item que se entrega. Quem lê é a descrição dele, na mochila e na mesa: tem de dar certo com as regras de agora. */
export function pergaminhoDe(chave: string, grupo: AlquimiaDoGrupo | undefined, imagem: string | null): ItemDoCatalogo | null {
  const receitas = [grupo?.paginas.find((pagina) => pagina.chave === chave)?.receita, POSSIVEL.get(chave)?.receita].filter((receita) => receita !== undefined)
  const receita = receitas.find((uma) => aindaDa(chave, uma, grupo?.ajustes)) ?? receitas[0]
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
