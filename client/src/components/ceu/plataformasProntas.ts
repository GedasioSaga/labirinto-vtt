import type { FloorShapeKind } from '../../lib/floorTool'
import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import type { CaraDaPlataforma } from '../../types/map'

/**
 * As plataformas que a busca do Objeto acha (30/12/2026). Elas não são objeto: escolher uma arma a ferramenta Chão com a cara, a forma e a
 * largura que combinam, e o mestre desenha no tamanho que quiser.
 */
export interface PlataformaPronta {
  readonly id: string
  readonly nome: string
  readonly cara: CaraDaPlataforma
  readonly forma: FloorShapeKind
  /** A largura do traço, para as que se desenham como caminho. */
  readonly larguraEmCasas: number
  readonly palavras: readonly string[]
}

export const PLATAFORMAS_PRONTAS: readonly PlataformaPronta[] = [
  { id: 'plataforma-redonda', nome: 'Plataforma flutuante redonda', cara: 'ferro', forma: 'ellipse', larguraEmCasas: 2, palavras: ['base no céu', 'plataforma aérea', 'disco', 'pouso', 'cidade no céu'] },
  { id: 'plataforma-reta', nome: 'Plataforma flutuante retangular', cara: 'ferro', forma: 'rect', larguraEmCasas: 2, palavras: ['base no céu', 'plataforma aérea', 'cais aéreo', 'doca'] },
  { id: 'plataforma-em-anel', nome: 'Plataforma flutuante em anel', cara: 'ferro', forma: 'anel', larguraEmCasas: 2, palavras: ['base no céu', 'aro', 'arena'] },
  { id: 'plataforma-em-l', nome: 'Plataforma flutuante em L', cara: 'ferro', forma: 'emL', larguraEmCasas: 2, palavras: ['base no céu', 'plataforma aérea', 'canto'] },
  { id: 'plataforma-livre', nome: 'Plataforma flutuante livre', cara: 'ferro', forma: 'livre', larguraEmCasas: 2, palavras: ['base no céu', 'plataforma aérea', 'forma livre', 'ponto a ponto'] },
  { id: 'terraco-de-pedra', nome: 'Terraço de pedra flutuante', cara: 'pedra', forma: 'rect', larguraEmCasas: 2, palavras: ['pedra clara', 'templo no céu', 'base no céu'] },
  { id: 'ilha-de-rocha', nome: 'Ilha de rocha flutuante', cara: 'rocha', forma: 'livre', larguraEmCasas: 2, palavras: ['ilha flutuante', 'pedra flutuante', 'rochedo', 'ilha no céu'] },
  { id: 'ponte-de-ferro', nome: 'Ponte de ferro em arco', cara: 'ponte', forma: 'caminho', larguraEmCasas: 2, palavras: ['ponte', 'viaduto', 'passagem', 'base no céu'] },
  { id: 'passarela-de-grade', nome: 'Passarela de grade', cara: 'passarela', forma: 'corridor', larguraEmCasas: 1, palavras: ['passadiço', 'corrimão', 'ponte estreita', 'base no céu'] },
]

/** As que têm todas as palavras da busca, no nome ou no apelido, pelo começo da palavra: o "L" de "em L" não acha o L de "anel". */
export function acharPlataformasProntas(consulta: string): readonly PlataformaPronta[] {
  const pedacos = normalizarParaBusca(consulta).split(/\s+/).filter((p) => p !== '')
  if (pedacos.length === 0) return []
  return PLATAFORMAS_PRONTAS.filter((p) => {
    const texto = ` ${normalizarParaBusca([p.nome, ...p.palavras].join(' '))}`
    return pedacos.every((pedaco) => texto.includes(` ${pedaco}`))
  })
}
