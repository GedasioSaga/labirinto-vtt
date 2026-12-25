/**
 * OS GRUPOS DO OBJETO, fachada. O código mora em `lib/mobilia/doGrupoDoObjeto/` desde 17/12/2026 (etapa 1 da
 * parte 3 da Cidade viva: a tabela passou das 1.000 linhas). Este arquivo reexporta tudo o que exportava antes;
 * importe daqui. Peça nova no catálogo ganha a linha no arquivo da pasta, nunca aqui:
 * - `grupos.ts`: a lista dos grupos, na ordem do painel (`GRUPOS_DE_OBJETO`, `GRUPO_PADRAO`, `tituloDoGrupo`);
 * - `grupoPorTipo.ts`: o grupo de cada tipo (`GRUPO_DO_OBJETO`, `grupoDoObjeto`) e o catálogo em grupos (`partesDoObjeto`);
 * - `palavras.ts`: as palavras do dia a dia que a busca acha (`PALAVRAS_DO_OBJETO`);
 * - `busca.ts`: a busca da ficha (`acharObjetos`, `nomeParaBusca`), que também acha pelo título de antes de 18/12/2026
 *   (`nomesDeAntes.ts`) e pela época (`lib/mobilia/epocaDoObjeto.ts`).
 */
export { GRUPO_PADRAO, GRUPOS_DE_OBJETO, tituloDoGrupo } from './doGrupoDoObjeto/grupos'
export type { IdDoGrupoDeObjeto } from './doGrupoDoObjeto/grupos'
export { GRUPO_DO_OBJETO, grupoDoObjeto, partesDaEscolha, partesDoObjeto } from './doGrupoDoObjeto/grupoPorTipo'
export type { ParteDoObjeto } from './doGrupoDoObjeto/grupoPorTipo'
export { PALAVRAS_DO_OBJETO } from './doGrupoDoObjeto/palavras'
export { acharObjetos, nomeParaBusca } from './doGrupoDoObjeto/busca'
