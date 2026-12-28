import { semAcento, semAcentoComMapa, trechoEm, type Trecho } from './enciclopedia'
import type { EscritoLido, LeituraDoQuadro } from './leituraDoQuadro'

/**
 * A BUSCA NOS QUADROS (28/12/2026): nota, texto solto, texto de seta, nome de
 * moldura e nome de quadro, sem acento e sem caixa, em todas as páginas. Todas as
 * palavras têm de estar no mesmo texto: uma em cada nota não é achado. Primeiro
 * os nomes (quadro, depois moldura), que são os lugares; depois o que está
 * escrito dentro. Só do mestre.
 */

export interface QuadroNaBusca {
  readonly id: string
  /** Vazio = o quadro não tem nome, e só o que está escrito nele entra na busca. */
  readonly nome: string
  readonly leitura: LeituraDoQuadro
}

export interface EscritoAchado {
  readonly quadroId: string
  /** A forma em que a câmera para; `null` = o quadro inteiro. */
  readonly formaId: string | null
  readonly tipo: 'quadro' | 'moldura' | EscritoLido['tipo']
  readonly trecho: Trecho
}

export interface AchadosNosQuadros {
  readonly achados: readonly EscritoAchado[]
  /** Quantos ficaram de fora do limite. */
  readonly aMais: number
}

const MAXIMO_DE_ACHADOS = 40
const NENHUM: AchadosNosQuadros = { achados: [], aMais: 0 }

interface TextoDoQuadro {
  readonly formaId: string | null
  readonly tipo: EscritoAchado['tipo']
  readonly texto: string
  readonly limpo: string
}

/** Tirar o acento de 30 quadros a cada tecla seria à toa: a leitura só muda quando o quadro grava. */
const limpos = new WeakMap<LeituraDoQuadro, readonly TextoDoQuadro[]>()

function textosDe(leitura: LeituraDoQuadro): readonly TextoDoQuadro[] {
  const guardados = limpos.get(leitura)
  if (guardados !== undefined) return guardados
  const novos = [
    ...leitura.molduras.map(({ formaId, nome }) => ({ formaId, tipo: 'moldura' as const, texto: nome, limpo: semAcento(nome) })),
    ...leitura.escritos.map(({ formaId, tipo, texto }) => ({ formaId, tipo, texto, limpo: semAcento(texto) })),
  ]
  limpos.set(leitura, novos)
  return novos
}

/** O pedaço com a palavra marcada. O mapa de posições só se faz para quem aparece na lista. */
function trechoDo(texto: string, palavra: string): Trecho {
  return trechoEm({ corpo: texto, corpoSemAcento: semAcentoComMapa(texto) }, palavra) ?? { antes: texto, achado: '', depois: '' }
}

export function buscarNosQuadros(quadros: readonly QuadroNaBusca[], consulta: string, limite = MAXIMO_DE_ACHADOS): AchadosNosQuadros {
  const palavras = semAcento(consulta).split(/\s+/).filter((palavra) => palavra !== '')
  if (palavras.length === 0) return NENHUM
  const maisLonga = palavras.reduce((maior, palavra) => (palavra.length > maior.length ? palavra : maior))
  const temTudo = ({ limpo }: TextoDoQuadro) => palavras.every((palavra) => limpo.includes(palavra))
  const nomes: (TextoDoQuadro & { readonly quadroId: string })[] = []
  const molduras: typeof nomes = []
  const escritos: typeof nomes = []
  for (const { id: quadroId, nome, leitura } of quadros) {
    const doQuadro: TextoDoQuadro = { formaId: null, tipo: 'quadro', texto: nome, limpo: semAcento(nome) }
    if (temTudo(doQuadro)) nomes.push({ ...doQuadro, quadroId })
    for (const texto of textosDe(leitura)) if (temTudo(texto)) (texto.tipo === 'moldura' ? molduras : escritos).push({ ...texto, quadroId })
  }
  const todos = [...nomes, ...molduras, ...escritos]
  return {
    achados: todos.slice(0, limite).map(({ quadroId, formaId, tipo, texto }) => ({ quadroId, formaId, tipo, trecho: trechoDo(texto, maisLonga) })),
    aMais: Math.max(0, todos.length - limite),
  }
}
