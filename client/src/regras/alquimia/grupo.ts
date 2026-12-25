import { caraLida, ehContaDaMesa, FAZ_MAX, FEITAS_MAX, misturaLida, NOME_MAX, type CaraDoFrasco, type IngredienteNaMesa } from './bancadaLivre'

/**
 * O QUE A CAMPANHA GUARDA da alquimia do grupo (`Adventure.alquimia`, docs/design/alquimia/DESENHO.md): as páginas achadas e o que o
 * mestre mudou. Aqui só a forma: o leitor da campanha também vai na página do jogador, e por isso não conhece a tabela. Quem dá
 * sentido a cada chave é `livre/`, que só o mestre importa. Puro.
 */

/** O que a página dizia quando foi feita. `forte` = o que a Flor Branca faz com ela, se alguém já experimentou. */
export interface RetratoDaPagina extends CaraDoFrasco {
  forte?: string
}

export interface PaginaAchada {
  chave: string
  /** Como o grupo fez, com os gestos certos. */
  receita: IngredienteNaMesa[]
  /** O nome de quem achou; vazio = o mestre revelou. */
  quem: string
  /** Já fizeram com a Flor Branca. */
  forte?: true
  /** O que se descobriu: número ou regra que o mestre muda depois não troca o nome nem o efeito dela. Ausente = lê-se da regra de agora. */
  retrato?: RetratoDaPagina
}

/** O que o mestre mudou nos números da mistura, e o que desligou. A lista do que existe mora em `livre/ajustes.ts`. */
export interface AjustesDaMistura {
  numeros?: Record<string, number>
  desligados?: string[]
}

/** Uma mistura já feita: a página que ela deu (`f:gosma` = deu em nada) e o nome do que saiu. */
export interface MisturaFeita {
  chave: string
  nome: string
}

export interface AlquimiaDoGrupo {
  paginas: PaginaAchada[]
  /** Toda mistura que alguém fez na mesa, pela conta dela (`contaDaMesa`), da mais antiga à mais nova. */
  feitas?: Record<string, MisturaFeita>
  ajustes?: AjustesDaMistura
}

export const QUEM_MAX = 60
/** Mais páginas do que existem é lixo no arquivo. */
export const PAGINAS_MAX = 600
const AJUSTES_MAX = 300

/** `c:olho.pedra`, `f:gosma`, `b`: a letra da página e de um a três nomes. */
const CHAVE_DA_PAGINA = /^[a-z](:[a-z]+([.][a-z]+){0,2})?$/
const CHAVE_DO_AJUSTE = /^[a-z]+[.][a-zA-Z.]+$/

const ehObjeto = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null && !Array.isArray(valor)

function ajustesDoArquivo(valor: unknown): AjustesDaMistura | undefined {
  if (!ehObjeto(valor)) return undefined
  const numeros = Object.entries(ehObjeto(valor.numeros) ? valor.numeros : {}).filter((par): par is [string, number] => CHAVE_DO_AJUSTE.test(par[0]) && typeof par[1] === 'number' && Number.isFinite(par[1])).slice(0, AJUSTES_MAX)
  const desligados = (Array.isArray(valor.desligados) ? valor.desligados : []).filter((chave): chave is string => typeof chave === 'string' && CHAVE_DO_AJUSTE.test(chave)).slice(0, AJUSTES_MAX)
  if (numeros.length === 0 && desligados.length === 0) return undefined
  return { ...(numeros.length === 0 ? {} : { numeros: Object.fromEntries(numeros) }), ...(desligados.length === 0 ? {} : { desligados: [...new Set(desligados)] }) }
}

function retratoDoArquivo(valor: unknown): RetratoDaPagina | undefined {
  const cara = caraLida(valor)
  if (cara === null || !ehObjeto(valor)) return undefined
  return { ...cara, ...(typeof valor.forte === 'string' && valor.forte.length <= FAZ_MAX ? { forte: valor.forte } : {}) }
}

function feitasDoArquivo(valor: unknown): Record<string, MisturaFeita> | undefined {
  const lidas = Object.entries(ehObjeto(valor) ? valor : {}).flatMap(([conta, feita]): [string, MisturaFeita][] => {
    if (!ehContaDaMesa(conta) || !ehObjeto(feita) || typeof feita.chave !== 'string' || !CHAVE_DA_PAGINA.test(feita.chave) || typeof feita.nome !== 'string') return []
    return [[conta, { chave: feita.chave, nome: feita.nome.slice(0, NOME_MAX) }]]
  })
  return lidas.length === 0 ? undefined : Object.fromEntries(lidas.slice(-FEITAS_MAX))
}

/** A alquimia do grupo como estava no arquivo da campanha. O torto sai sozinho; nada sobrou = `undefined`. */
export function alquimiaDoArquivo(valor: unknown): AlquimiaDoGrupo | undefined {
  if (!ehObjeto(valor)) return undefined
  const vistas = new Set<string>()
  const paginas = (Array.isArray(valor.paginas) ? valor.paginas.slice(0, PAGINAS_MAX) : []).flatMap((bruta: unknown): PaginaAchada[] => {
    if (!ehObjeto(bruta)) return []
    const { chave, quem, forte } = bruta
    const receita = misturaLida(bruta.receita)
    if (typeof chave !== 'string' || !CHAVE_DA_PAGINA.test(chave) || vistas.has(chave) || receita === null || typeof quem !== 'string') return []
    vistas.add(chave)
    const retrato = retratoDoArquivo(bruta.retrato)
    return [{ chave, receita, quem: quem.slice(0, QUEM_MAX), ...(forte === true ? { forte: true } : {}), ...(retrato === undefined ? {} : { retrato }) }]
  })
  const ajustes = ajustesDoArquivo(valor.ajustes)
  const feitas = feitasDoArquivo(valor.feitas)
  if (paginas.length === 0 && ajustes === undefined && feitas === undefined) return undefined
  return { paginas, ...(feitas === undefined ? {} : { feitas }), ...(ajustes === undefined ? {} : { ajustes }) }
}
