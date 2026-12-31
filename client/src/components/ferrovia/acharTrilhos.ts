import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { useFerramentaDosTrilhos } from '../../stores/ferramentaDosTrilhos'
import { useMapStore } from '../../stores/mapStore'
import type { TipoDoTrilho } from '../../types/mapa/ferrovia'

/** Os trilhos na busca do Objeto: quem procura "trem" ou "locomotiva" ali acha a ferramenta que os faz. */
const DE_TODOS = 'trilho trilhos trem trens linha ferrovia vagão'
const LINHAS: readonly { readonly id: TipoDoTrilho; readonly nome: string; readonly apelidos: string }[] = [
  { id: 'carga', nome: 'Trilho com trem de carga', apelidos: 'locomotiva a diesel dieselpunk estação pátio de manobra fábrica usina' },
  { id: 'metro', nome: 'Trilho com metrô', apelidos: 'subterrâneo túnel estação' },
  { id: 'mina', nome: 'Trilho de mina', apelidos: 'carrinho vagonete' },
]

export interface TrilhoAchado {
  readonly id: TipoDoTrilho
  readonly nome: string
}

/** As linhas com todas as palavras da busca, pelo começo de cada uma. */
export function acharTrilhos(consulta: string): readonly TrilhoAchado[] {
  const pedacos = normalizarParaBusca(consulta).split(' ').filter((p) => p !== '')
  if (pedacos.length === 0) return []
  return LINHAS.filter(({ nome, apelidos }) => {
    const texto = ` ${normalizarParaBusca(`${nome} ${apelidos} ${DE_TODOS}`)}`
    return pedacos.every((pedaco) => texto.includes(` ${pedaco}`))
  })
}

/** Põe a ferramenta Trilhos na mão, pronta para desenhar esta linha. */
export function escolherTrilho(id: string): void {
  const linha = LINHAS.find((l) => l.id === id)
  if (linha === undefined) return
  const { setModo, setTipo } = useFerramentaDosTrilhos.getState()
  setModo('desenhar')
  setTipo(linha.id)
  useMapStore.getState().setActiveTool('trilhos')
}
