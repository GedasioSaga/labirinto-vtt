import type { IdDoGrupoDeObjeto } from '../doGrupoDoObjeto/grupos'
import type { EpocaDoObjeto } from '../epocaDoObjeto'
import type { MovelDeImagem } from '../moveisDeImagem'
import type { FichaDaPecaNova } from '../pecasNovas'
import type { TipoMobilia } from '../tipos'
import type { UsoDoObjeto } from '../usoDoObjeto'

/**
 * OS DADOS DE UM MÓVEL DE IMAGEM DAS 8 SALAS (20/12/2026): tudo o que o catálogo precisa dele, num lugar só. Os
 * arquivos de cada sala nesta pasta são GERADOS por `scripts/importar-moveis-de-imagem.cjs` (o estúdio dá a pegada, a
 * imagem e o lado que encosta; a curadoria dá o resto). Quem lê: `moveisDeImagem.ts`, `pecasNovas.ts` (a ficha), as
 * tabelas do grupo, da época, das palavras e do uso, e as do Meio-Termo que cobrem todo tipo. Só `import type` aqui:
 * os arquivos gerados não puxam nada em tempo de execução, então qualquer módulo do catálogo os lê sem ciclo.
 */
export interface DadosDoMovelDeImagem extends FichaDaPecaNova, MovelDeImagem {
  /** O grupo do Objeto (`doGrupoDoObjeto/grupoPorTipo.ts`). */
  readonly grupo: IdDoGrupoDeObjeto
  readonly epoca: EpocaDoObjeto
  /** As palavras do dia a dia que a busca do painel acha (`doGrupoDoObjeto/palavras.ts`). */
  readonly palavras: readonly string[]
  /** Só o que senta ou apoia (`usoDoObjeto.ts`): o assento e o encosto da gente de fundo leem. */
  readonly uso?: UsoDoObjeto
  /** O tipo de quem o ícone do painel é emprestado (`components/glifosDaArtePorTema.tsx`, `tipoDoGlifo`). */
  readonly glifo: TipoMobilia
  /** A pasta do estúdio (`adega-lote1`...) e o `nome` do `.json` de lá. */
  readonly lote: string
  readonly estudio: string
}
