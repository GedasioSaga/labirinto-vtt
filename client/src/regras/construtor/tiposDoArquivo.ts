/**
 * O QUE O ARQUIVO DO MAPA GUARDA DO CONSTRUTOR (formato 82), só os tipos. Mora sozinho porque `MapData` o lê, e tudo o que importa o mapa vem
 * junto: o núcleo da nuvem não pode arrastar a conta da cidade (`lib/nuvem/pureza.test.ts`).
 */
import type { Registros, Tabela } from './tipos'

export interface DadosDaCidade {
  readonly versao: number
  readonly largura: number
  readonly altura: number
  readonly semente: number
  readonly proximo: number
  readonly tabelas: { readonly [T in Tabela]: readonly Registros[T][] }
}

/** O `EloDaCidade` em listas, e a marca de cada peça como ela era: é por ela que se sabe o que outra ferramenta mudou. */
export interface EloGuardado {
  readonly pecas: readonly (readonly [registro: number, peca: string, marca: string])[]
  /** `anel` é -1 quando é a água inteira. */
  readonly aguas: readonly (readonly [registro: number, agua: string, anel: number, marca: string])[]
  readonly pracas: readonly (readonly [area: number, bairro: number])[]
  readonly bairros: readonly (readonly [id: number, marca: string])[]
  readonly muros: readonly (readonly [id: number, marca: string])[]
  readonly nascidos: readonly number[]
}

export interface ConstrutorNoMapa {
  readonly dados: DadosDaCidade
  readonly elo: EloGuardado
  readonly marca: string
}
