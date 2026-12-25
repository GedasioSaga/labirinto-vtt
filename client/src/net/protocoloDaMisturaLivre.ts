import { isRecord } from '../lib/fio/validar'
import { FORMAS_DO_FRASCO, misturaLida, SECOES_DO_CADERNO, TIPOS_DA_MISTURA, type CadernoNaTela, type FrascoNaTela, type PaginaNaTela } from '../regras/alquimia/bancadaLivre'

/**
 * O QUE A MESA LIVRE CONTA (docs/design/alquimia/DESENHO.md): o frasco que saiu e o caderno do grupo, lidos do fio. As duas vistas são
 * lista branca do lado do mestre (`regras/alquimia/livre/caderno.ts`), e aqui só se confere a forma. Página torta sai sozinha: o resto
 * do caderno segue valendo.
 */

const NOME_MAX = 120
const FAZ_MAX = 1200
const QUEM_MAX = 60
/** As de uma e de duas plantas são 93; as de três se somam às achadas. */
const PAGINAS_MAX = 600

const ehTexto = (valor: unknown, teto: number): valor is string => typeof valor === 'string' && valor.length <= teto
const ehCor = (valor: unknown): valor is string => typeof valor === 'string' && /^#[0-9a-f]{6}$/i.test(valor)

/** O que o frasco e a página têm em comum: o nome, o efeito, a forma e a cor. */
function lerCara({ nome, faz, forma, cor }: Record<string, unknown>): Pick<FrascoNaTela, 'nome' | 'faz' | 'forma' | 'cor'> | null {
  const daLista = FORMAS_DO_FRASCO.find((uma) => uma === forma)
  return ehTexto(nome, NOME_MAX) && ehTexto(faz, FAZ_MAX) && daLista !== undefined && ehCor(cor) ? { nome, faz, forma: daLista, cor } : null
}

export function lerFrascoNaTela(valor: unknown): FrascoNaTela | null {
  if (!isRecord(valor)) return null
  const cara = lerCara(valor)
  const tipo = TIPOS_DA_MISTURA.find((um) => um === valor.tipo)
  return cara === null || tipo === undefined ? null : { ...cara, tipo, ...(valor.nova === true ? { nova: true } : {}) }
}

function lerPagina(valor: unknown): PaginaNaTela | null {
  if (!isRecord(valor)) return null
  const { quem, forte } = valor
  const cara = lerCara(valor)
  const secao = SECOES_DO_CADERNO.find((uma) => uma === valor.secao)
  const receita = misturaLida(valor.receita)
  if (cara === null || secao === undefined || receita === null || !ehTexto(quem, QUEM_MAX)) return null
  return { secao, ...cara, receita, quem, ...(ehTexto(forte, FAZ_MAX) ? { forte } : {}) }
}

export function lerCadernoNaTela(valor: unknown): CadernoNaTela {
  const lido = isRecord(valor) ? valor : {}
  const paginas = Array.isArray(lido.paginas) ? lido.paginas.slice(0, PAGINAS_MAX).map(lerPagina).filter((pagina) => pagina !== null) : []
  const contas = isRecord(lido.faltam) ? lido.faltam : {}
  const faltam: CadernoNaTela['faltam'] = {}
  for (const secao of SECOES_DO_CADERNO) {
    const quantas = contas[secao]
    if (typeof quantas === 'number' && Number.isSafeInteger(quantas) && quantas > 0 && quantas <= PAGINAS_MAX) faltam[secao] = quantas
  }
  return { paginas, faltam }
}
