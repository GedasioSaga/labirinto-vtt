import type { IdDoGrupoDeObjeto } from '../doGrupoDoObjeto/grupos'
import type { EpocaDoObjeto } from '../epocaDoObjeto'
import type { MovelDeImagem } from '../moveisDeImagem'
import type { FichaDaPecaNova } from '../pecasNovas'
import type { TipoMobilia } from '../tipos'
import type { UsoDoObjeto } from '../usoDoObjeto'
import type { VersoesDoMovel } from '../versoes'
import type { IdDaPaleta } from '../pinturaDoObjeto'
import type { LampadasDoObjeto } from '../luminosos'
import type { BrilhoDoObjeto } from '../../../types/mapa/objetos'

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
  /** Tem a COR À ESCOLHA (`../pinturaDoObjeto.ts`): a imagem é neutra e a máscara diz o que é corpo e o que é faixa. */
  readonly pinta?: true
  /** De que família são as cores prontas (`../pinturaDoObjeto.ts`). Ausente = as da Marinha. */
  readonly paleta?: IdDaPaleta
  /** Quanto a peça sobe do chão, em casas (`regras/sombra/alturas.ts`). Ausente = uma casa. */
  readonly alturaDaSombra?: number
  /** É um FIO (`../fio.ts`): o mestre o traça, e o desenho sai da linha dele, não da imagem. */
  readonly fio?: 'esticado' | 'chao' | 'cordao'
  /** As versões (`../versoes.ts`); as que não são a 1ª têm imagem própria em `texturas/moveisDeImagem/pintura/`. */
  readonly versoes?: VersoesDoMovel['opcoes']
  /** A luz com que o objeto nasce (`Prop.brilho`); o mestre a muda ou apaga na ficha. */
  readonly luz?: BrilhoDoObjeto
  /** Esticado, o desenho REPETE em vez de esticar (`texturas/moveisDeImagem/repetir.ts`): a beira fixa e o módulo, em casas. */
  readonly repete?: { readonly beira: number; readonly modulo: number }
  /** Tem um letreiro, e este é o texto de fábrica (`../luminosos.ts`). */
  readonly texto?: string
  /** As lâmpadas que andam (`../luminosos.ts`). */
  readonly lampadas?: LampadasDoObjeto
}
