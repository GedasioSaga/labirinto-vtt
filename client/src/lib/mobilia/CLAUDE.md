# lib/mobilia: o catálogo de objetos e construções

Os tipos de móvel (`tipos.ts`: `TipoMobilia`, `TIPOS_MOBILIA`), o catálogo das ferramentas Objeto e Construção
(`pecasNovas.ts`: `TIPOS_NO_CATALOGO`, `TIPOS_DO_OBJETO`, `TIPOS_DA_CONSTRUCAO`), os grupos da Construção
(`construcoes.ts`) e os grupos do Objeto (`gruposDoObjeto.ts` e a pasta `doGrupoDoObjeto/`). O rótulo e o
`criarMovel` moram no vizinho `lib/mobilia.ts`, fora desta pasta.

## Regras

- O mapa salvo guarda o **tipo**. Mudar um objeto de grupo, de palavra ou de lugar no painel nunca muda o tipo:
  o mapa antigo abre igual.
- `pecasNovas.ts` é tabela e fica fora da catraca de 1.000 linhas (`scripts/guarda-do-codigo.config.json`). O resto
  desta pasta, `doGrupoDoObjeto/` inclusive, é medido.

## Os grupos do Objeto (`gruposDoObjeto.ts` e `doGrupoDoObjeto/`)

`gruposDoObjeto.ts` é fachada desde 17/12/2026 (etapa 1 da parte 3 da Cidade viva,
`docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`): reexporta tudo o que exportava antes, e quem
chama de fora importa de lá (hoje `components/livro/EscolhaDoObjeto.tsx`, `lib/toolVariants.ts`,
`lib/vida/gente/lugar.ts` e `pecasNovas.test.ts`). O código mora na pasta:

| Arquivo | O que tem |
|---|---|
| `doGrupoDoObjeto/grupos.ts` | `GRUPOS_DE_OBJETO` (a lista, na ordem do painel e do cantinho da barra; os grupos da Construção entram por `GRUPOS_DE_CONSTRUCAO`), `IdDoGrupoDeObjeto`, `GRUPO_PADRAO` ("Outros") |
| `doGrupoDoObjeto/grupoPorTipo.ts` | `GRUPO_DO_OBJETO` (o grupo de cada tipo), `grupoDoObjeto(tipo)`, `partesDoObjeto(catalogo)` (o catálogo em grupos) |
| `doGrupoDoObjeto/palavras.ts` | `PALAVRAS_DO_OBJETO` (as palavras do dia a dia que a busca acha) |
| `doGrupoDoObjeto/busca.ts` | `acharObjetos` (a busca da ficha) e `nomeParaBusca` (sem acento, minúsculo) |

- Direção dos imports: `grupoPorTipo.ts` lê `grupos.ts`; `busca.ts` lê `palavras.ts`; nada da pasta importa a
  fachada (sem ciclo).
- **Peça nova no Objeto:** uma linha em `GRUPO_DO_OBJETO` (`grupoPorTipo.ts`), no bloco do grupo dela; a ordem das
  linhas é a ordem da peça dentro do grupo. Sem a linha ela não some: cai em "Outros", no fim. As palavras de busca
  vão em `palavras.ts`, sem palavra que leve a objeto errado. Nunca escreva linha nova na fachada.
- **Grupo novo ou mudado:** quebra os testes que contam o menu (`lib/toolVariants.test.ts`,
  `components/Toolbar.test.tsx`) e os de `acharObjetos` e dos títulos em `pecasNovas.test.ts`. O aberto/fechado de
  cada grupo no painel é lembrado pelo id: id novo abre fechado uma vez.
- A caminho, pela parte 3: as categorias novas (etapa 2), `epocaDoObjeto.ts` (etapa 3) e a "Regra para objeto novo"
  de lá, que entra neste arquivo junto com a etapa 3.

## `usoDoObjeto.ts` (Cidade viva, C1, 17/12/2026)
- `USO_DO_OBJETO` e `usoDoObjeto(tipo)`: o papel (assento com `lugares`, mesa ou balcão) e a `frente` (`LadoDoObjeto`, sem giro; sul = beira de baixo) dos 28 tipos da parte 1. Mesa e balcão com assento desenhado levam `lugares`.
- Quem lê: `regras/interior/` (`conjunto.ts`), `lib/vida/jeitos/moveis.ts` (conversa e atende) e, na V2, `regras/vida/assentos.ts`.
- Peça nova que senta ou apoia ganha linha aqui, pelo integrador do lote. Teste: `usoDoObjeto.test.ts`.
