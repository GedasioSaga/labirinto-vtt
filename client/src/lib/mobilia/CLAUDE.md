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
| `doGrupoDoObjeto/grupos.ts` | `GRUPOS_DE_OBJETO` (a lista, na ordem do painel e do cantinho da barra; os grupos da Construção entram por `GRUPOS_DE_CONSTRUCAO`), `IdDoGrupoDeObjeto`, `GRUPO_PADRAO` ("Outros"), `tituloDoGrupo(id)` |
| `doGrupoDoObjeto/grupoPorTipo.ts` | `GRUPO_DO_OBJETO` (o grupo de cada tipo), `grupoDoObjeto(tipo)`, `partesDoObjeto(catalogo)` (o catálogo em grupos) |
| `doGrupoDoObjeto/palavras.ts` | `PALAVRAS_DO_OBJETO` (as palavras do dia a dia que a busca acha) |
| `doGrupoDoObjeto/nomesDeAntes.ts` | `titulosDeAntes(tipo)`: o título do grupo de antes de 18/12/2026 que a busca ainda acha ("sala e quarto" traz a cama) |
| `doGrupoDoObjeto/busca.ts` | `acharObjetos` (a busca da ficha) e `nomeParaBusca` (sem acento, minúsculo) |

- Direção dos imports: `grupoPorTipo.ts` lê `grupos.ts`; `nomesDeAntes.ts` lê `grupoPorTipo.ts`; `busca.ts` lê
  `palavras.ts` e `nomesDeAntes.ts`; nada da pasta importa a fachada (sem ciclo).

### As categorias de 18/12/2026 (etapa 2 da parte 3)
Pedido do mestre: "da para melhorar essas categorias". 33 grupos do Objeto em 5 seções, nesta ordem e sem título de
seção: Casa (Mesas e assentos, Sala, Quarto, Cozinha, Banheiro), Cidade (Rua e calçada, Veículos e transporte, Jardim e
quintal, Esgoto e canal, Feira e barraca, Taverna e festa, Lazer, jogo e esporte, Armazenagem), Trabalho (Escritório e
delegacia, Hospital e necrotério, Perícia e laboratório, Obra e canteiro, Ferraria e mina, Fábrica e usina, Fazenda,
Porto e navio), Aventura (Castelo, Cerco e defesa, Base militar, Mar e piratas, Tesouro, Destroços e sucata) e Mistério
(Templo e ruína, Prisão e cela, Masmorra e armadilha, Sala de tortura, Cemitério, Magia e alquimia).
- Sumiram "Sala e quarto", "Cidade e vila" e "Descanso e brincadeira". Os ids que ficaram com título novo
  (`ruaEJardim` = Jardim e quintal, `feira`, `esporteELazer`, `necroterioELaboratorio` = Hospital e necrotério,
  `oficina` = Ferraria e mina, `temploEMasmorra` = Templo e ruína) guardam o aberto/fechado do painel.
- "Loja e mercado" (`lojaEMercado`) e "Aparelhos e eletrônicos" (`eletronicos`) entram em `grupos.ts` com a primeira
  peça dos lotes M2 e M9 (o lugar está marcado em comentário): grupo vazio não aparece, e o teste de época prende que
  nenhum grupo declarado fica vazio.
- Quem marca um grupo guarda o id, nunca o título: o atalho da árvore (`PARTE_COM_O_ATALHO_DA_ARVORE` em
  `lib/toolVariants.ts`) é `tituloDoGrupo('ruaEJardim')`.
- Quem lê o id do grupo fora daqui: `lib/vida/gente/lugar.ts` (`LUGAR_DO_GRUPO`, o voto da roupa do lugar) mapeia
  todos os grupos desde `8092132ac`. O tipo `Record<Exclude<IdDoGrupoDeObjeto, 'outros'>, LugarDaGente>` obriga a
  linha do grupo novo: sem ela, o tsc quebra.
- Prova: `doGrupoDoObjeto/categorias.test.ts` (os 445 tipos são os de antes, pelo SHA-256 dos ids e pela foto
  `gruposAntesDe18-12.json`; cada um foi pelo caminho da tabela da PARTE-3; o título de antes ainda acha as mesmas
  peças) e as contas do menu em `lib/toolVariants.test.ts` e `components/Toolbar.test.tsx`.

### Regra para objeto novo (PARTE-3)
1. Categoria pelo lugar ou pela função, nunca pela época.
2. Categoria entre 8 e 30 objetos. Passou de 30: parte por lugar. Ficou abaixo de 8 por 2 lotes seguidos: junta com a
   vizinha. (Escritório, Perícia e Obra nasceram com 2 e 3 porque os lotes M1, M7 e M10 as enchem.)
3. Todo objeto novo entra com 4 coisas: grupo (`grupoPorTipo.ts`), época (`epocaDoObjeto.ts`), palavras de busca
   (`palavras.ts`) e, se senta ou apoia, a marca de uso (`usoDoObjeto.ts`).
4. Mudar de categoria nunca muda o tipo. O mapa salvo guarda o tipo, então o mapa antigo abre igual.
- **Peça nova no Objeto:** uma linha em `GRUPO_DO_OBJETO` (`grupoPorTipo.ts`), no bloco do grupo dela; a ordem das
  linhas é a ordem da peça dentro do grupo. Sem a linha ela não some: cai em "Outros", no fim. As palavras de busca
  vão em `palavras.ts`, sem palavra que leve a objeto errado. Nunca escreva linha nova na fachada.
- **Grupo novo ou mudado:** quebra os testes que contam o menu (`lib/toolVariants.test.ts`,
  `components/Toolbar.test.tsx`) e os de `acharObjetos` e dos títulos em `pecasNovas.test.ts`. O aberto/fechado de
  cada grupo no painel é lembrado pelo id: id novo abre fechado uma vez.

## `epocaDoObjeto.ts` (etapa 3 da parte 3, 18/12/2026)
Pedido do mestre: "mesmo tendo coisa modernas eu posso querer usar algo moderno no medieval e virce versa".
- `EPOCA_DO_OBJETO`: uma linha por tipo do Objeto e da Construção, no bloco do grupo dele: `medieval` (só antes da
  indústria; fantasia conta como medieval), `moderno` (só hoje) ou `ambas` (mesa, barril, esgoto, fábrica a vapor,
  sangue no chão). Em 18/12: 140 medievais, 58 modernas e 324 `ambas`, das 522 peças; a lista saiu pela regra e o
  mestre corrige por número na vitrine. Os grupos inteiramente medievais (o Castelo) somem no Moderno.
- `epocaDoObjeto(tipo)`: tipo sem linha = `ambas` (peça esquecida nunca some). `cabeNoFiltro(tipo, filtro)`:
  `FiltroDeEpoca` = `medieval`, `moderno` ou `tudo`; uma época mostra ela mais as `ambas`.
- Quem lê: o painel (`components/livro/EscolhaDoObjeto.tsx`, o filtro Medieval/Moderno/Tudo) e a busca
  (`doGrupoDoObjeto/busca.ts`: "moderno" e "medieval", a partir de 4 letras, acham as peças da época, na última leva).
- Os interiores prontos (`regras/interior/`) NÃO leem esta tabela: lá a época mora no candidato da receita (ausente =
  `ambas`). Ler a tabela como recurso do candidato sem época foi tentado em 18/12 e tirou a peça principal de 2
  variantes (teste 3 de `arranjo.test.ts`); fica para quem cuidar das receitas.
- Teste: `epocaDoObjeto.test.ts` (toda peça do painel tem linha, nenhum grupo declarado fica vazio, o filtro só esconde).

## `moveisDeImagem.ts`: móvel que é um PNG pronto do estúdio (20/12/2026)
Lote 1 da taverna (aprovado pelo dono em 20/12): prateleira de garrafas, banco de encosto alto, barril no cavalete,
lareira de coifa, lareira central e mesa redonda de seis. A arte é do estúdio (`~/jogos/texturas-labirinto/exportado/`,
128 px por casa, margem de 0,125 casa, pivô no meio, cor pintada); o app só encaixa e não tinge.
- `MOVEIS_DE_IMAGEM`: o arquivo, `casasDaImagem` (a lareira central é 2 x 2 de pegada e 3 x 3 de imagem), `encosta`
  (`norte` nos quatro de parede) e `onde` (parede, chão ou mesa). `ehMovelDeImagem(tipo)` diz quem é.
- O PNG mora em `texturas/moveisDeImagem/imagens/<tipo>.png` (vai no bundle pelo `import.meta.glob`, como as paredes),
  com a licença em `CREDITOS.md`. O desenho sai por `pixi/moveis/chaveDeImagem.ts` em qualquer estilo de mapa.
- Para acrescentar um: o tipo em `tipos.ts`, a ficha e o lugar em `pecasNovas.ts`, as 4 coisas da PARTE-3 abaixo, a
  linha aqui, o PNG e a linha do `CREDITOS.md`. O tsc ainda cobra uma linha `semDesenhoPorCodigo` no montador e um
  perfil `derivado` na 3/4 do Meio-Termo (as tabelas cobrem todo tipo) e a linha vazia em `LUGARES_DE_MATERIAL`.
- Os geradores de interior (`regras/interior/`) e a Casa inteira ainda NÃO usam estes 6.
- Teste: `texturas/moveisDeImagem/moveisDeImagem.test.ts` (pegada, encosta, 3 x 3 da lareira central, paleta e busca,
  e o PNG pintado não vazio no tamanho certo, com a sombra). As contas do menu e da caracterização pulam ou contam os 6.

## `usoDoObjeto.ts` (Cidade viva, C1, 17/12/2026)
- `USO_DO_OBJETO` e `usoDoObjeto(tipo)`: o papel (assento com `lugares`, mesa ou balcão) e a `frente` (`LadoDoObjeto`, sem giro; sul = beira de baixo) dos 28 tipos da parte 1. Mesa e balcão com assento desenhado levam `lugares`.
- Quem lê: `regras/interior/` (`conjunto.ts`), `lib/vida/jeitos/moveis.ts` (conversa e atende) e, na V2, `regras/vida/assentos.ts`.
- Peça nova que senta ou apoia ganha linha aqui, pelo integrador do lote. Teste: `usoDoObjeto.test.ts`.
