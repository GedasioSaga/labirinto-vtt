import type { BlocoDaCaverna } from './caverna'

/** O que nasce sozinho na cidade, nos grupos em que o mestre tira. */
export type GrupoDoLugar = 'arvores' | 'moitas' | 'pedras' | 'rocas' | 'coisas'

/**
 * O QUE O MESTRE TIROU DA CIDADE (formato 84): marcas do LUGAR, e não da planta. Uma malha por grupo, na grade da cidade, com o texto da
 * caverna (`regras/caverna/malha.ts`): 0 a planta nasce como sempre, 1 ali não há planta, 2 ali ela fica mesmo com o chão pintado ou as
 * plantas em volta tiradas. O quintal continua inteiro: a marca vale na hora de ver (`regras/cidade/doLugar/queSeVe.ts`), e por isso
 * refazer o bairro não traz a planta de volta. Só do mestre: nunca sai dele.
 */
export interface TiradoDaCidade extends Readonly<Partial<Record<GrupoDoLugar, readonly BlocoDaCaverna[]>>> {
  /** As plantas em volta: da cidade inteira, ou só destes bairros. */
  readonly emVolta?: 'cidade' | readonly number[]
}
