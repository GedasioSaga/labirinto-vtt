# lib/mobilia: o catálogo de objetos e construções

Os tipos de móvel (`tipos.ts`: `TipoMobilia`, `TIPOS_MOBILIA`), o catálogo das ferramentas Objeto e Construção
(`pecasNovas.ts`: `TIPOS_NO_CATALOGO`, `TIPOS_DO_OBJETO`, `TIPOS_DA_CONSTRUCAO`), os grupos da Construção
(`construcoes.ts`) e os grupos do Objeto (`gruposDoObjeto.ts` e a pasta `doGrupoDoObjeto/`). O rótulo e o
`criarMovel` moram no vizinho `lib/mobilia.ts`, fora desta pasta.

## Regras

- O mapa salvo guarda o **tipo**. Mudar um objeto de grupo, de palavra ou de lugar no painel nunca muda o tipo:
  o mapa antigo abre igual.
- As peças de diversão (30/12/2026, `texturas/meioTermo/moveis/`): roda, carrossel, coreto e barraca ganharam versões, e a primeira de cada segue igual à de antes. O que mexe nelas está em `pixi/pecasQueMexem.ts`; na 3/4 elas ficam paradas, menos as que saem iguais nas duas vistas (`vistaDoDesenho`). As 17 da 2ª parte (31/12/2026) moram em `moveis/pontosTuristicos/parte2/`; o relógio e a corrida se leem e mudam por `relogioECorrida.ts`.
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
- Grupo vazio não aparece, e o teste de época prende que nenhum grupo declarado fica vazio. "Aparelhos e eletrônicos"
  (`eletronicos`, lote M9) e "Lanchonete e café" (`lanchonete`, lote M2) entraram em 28/12/2026. "Tapetes, luz e enfeites" (`enfeites`, lote M4) saiu de Sala, que passava de 30.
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
  vão em `palavras.ts`, sem palavra que leve a objeto errado. Nunca escreva linha nova na fachada. Se ela se ergue na
  vista 3/4, a altura vai em `regras/interior/subidaDoDesenho.ts` (`topoDoObjeto.test.ts` acusa a que falta).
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

## `doMovelDaArteNova/`: os móveis da arte de 22/12/2026 (item 16)

- Uma ficha por móvel em `moveis.ts` (nome, grupo, época, busca, versões, altura da sombra, riscos do ícone) e uma linha em
  `ids.ts`. O compilador cobra as outras duas: `LUGARES_DE_MATERIAL` (`texturas/meioTermo/materiais.ts`) e
  `texturas/meioTermo/moveis/doIndice/desenhosDaArteNova.ts`. A luz de quem acende mora em `fogoDeCasa.ts` e `lib/luzDoFogo.ts`.
- `nasceOculta: true` na ficha = a peça nasce com o "Oculto" ligado (`criarMovel` e a troca de Tipo), e a jogadora só a recebe quando o mestre revelar. É a mancha
  de luminol. A cena do crime (28/12/2026) são os 10 ids de antes da delegacia; o número do marcador de prova é a versão dele, de 1 a 20.
- A DELEGACIA (28/12/2026, `docs/planos/cidade-viva/lote-M1/LISTA.md`): os 12 ids de depois da cena do crime, com as fichas em `delegacia.ts` (`moveis.ts` só as junta). O próximo
  lote faz igual: um arquivo por lote. A cela moderna abre pela tabela de `regras/abreEFecha/`; a mesa de escritório é lugar de trabalhar (`lib/vida/jeitos/moveis.ts`).
- TRANSPORTE E ELETRÔNICOS (28/12/2026, `docs/planos/cidade-viva/lote-M8/LISTA.md` e `lote-M9/LISTA.md`): fichas em `transporte.ts` e `eletronicos.ts`. O que
  vira veículo entra em `regras/veiculo/corpo.ts`; onde cada lâmpada fica, em `../luzesDosModernos.ts`. `aposentada: true` numa versão (`../versoes.ts`) = só aparece em quem
  já a usa: é o caso da viatura e da ambulância do Carro moderno, que viraram peças próprias.
- A LOJA E A RUA DE HOJE (28/12/2026, `docs/planos/cidade-viva/lote-M2/LISTA.md` e `lote-M3/LISTA.md`): fichas em `lojaEMercado.ts` e `ruaModerna.ts`. O texto da placa e do
  letreiro mora em `../letreiros.ts`. O contêiner virou peça própria, e a versão da Lixeira de rua se aposentou.
- A CASA E O HOSPITAL DE HOJE (28/12/2026, `lote-M4/LISTA.md` e `lote-M5/LISTA.md`): fichas em `casaModerna.ts` e `hospital.ts`. Fogão a gás, Armário de
  cozinha, Cômoda e Banco de espera já existiam: ganharam versão, luz ou só a busca.
- O LABORATÓRIO E A OBRA DE HOJE (28/12/2026, `lote-M6/LISTA.md` e `lote-M10/LISTA.md`, os últimos lotes): fichas em `laboratorio.ts` e `obra.ts`. A Caçamba da
  Lixeira de rua e o Cavalete do Cone de trânsito se aposentaram: viraram peças próprias. Tapume e andaime esticam por módulo, e o tapume é parede (nasce barrando).
- `../detector.ts` é o PÓRTICO DETECTOR: ligado é a versão `ligado` da peça, e `Prop.detector` guarda só o que o mestre mudou (tempo aceso, luz, volume; formato
  28 do mapa, `lib/doMapFile/formato28.ts`). Quem passou entre os postes é conta de `regras/detectorDeMetais.ts`; a luz e o apito moram em `lib/detector/` e a
  tela, em `components/detector/DetectorNoMapa.tsx` (no mestre por `doApp/detectorNoEditor.tsx`, na jogadora por `player/main.tsx`). Nada vai pela rede: cada
  tela decide pelas fichas que ela mostra.
- As contas do menu estão em `doGrupoDoObjeto/categorias.test.ts`, `lib/toolVariants.test.ts` e `components/Toolbar.test.tsx`.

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

### `doMovelDeImagem/`: os 133 das 8 salas, GERADOS do estúdio (20/12/2026)
Taverna (lote 2), sala de estar, quarto, cozinha, banheiro, loja, adega e oficina, lotes 1 e 2 (o dono aprovou as
folhas do lote 2; os lotes 1 dessas 7 salas entraram por delegação, sem ele ver). Os 5 mais fracos ficaram fora (a lista
`FORA` da curadoria e o `CREDITOS.md`).
- NÃO edite os arquivos da pasta à mão (só `forma.ts`, a interface `DadosDoMovelDeImagem`). Quem gera é
  `node scripts/importar-moveis-de-imagem.cjs` (`--conferir` só valida; `--estudio <pasta>` troca a origem): lê os
  `.json` do estúdio, confere 128 px por casa, margem de 0,125, PNG RGBA de 8 bits, dimensão, id sem colisão; escreve
  `ids.ts` (sem import: `tipos.ts` o lê), um arquivo por sala, `todos.ts`, copia os PNG e refaz o `CREDITOS.md` do
  marcador para baixo. O que é decisão (nome em português, grupo, época, palavras, uso, o ícone emprestado `glifo`, o
  que fica fora) mora em `scripts/importar-moveis-de-imagem.curadoria.cjs`: móvel novo do estúdio entra por lá.
- A pegada é `casas` do `.json` (a `pegadaDoMovel`, o corpo, não é usada). `encosta` é o 1º lado do texto
  `encostaNaParede` do estúdio; `onde` sai do uso (mesa) e da encosta.
- As tabelas leem a pasta por `porMovelDasSalas(valor)` (um `Record` com as chaves exatas, sem cast): a ficha e
  `porPecaNova` (`pecasNovas.ts`), `MOVEIS_DE_IMAGEM`, grupo, época, palavras, uso (só quem senta ou apoia), os
  materiais vazios, o perfil `derivado` e o `semDesenhoPorCodigo` do Meio-Termo. `ehMovelDasSalas(tipo)` diz quem é.
- Sem parente no catálogo: entram juntos entre os objetos e as construções (`PECAS_NOVAS_PRONTAS`), e por último em cada
  grupo do painel (o spread no fim de `GRUPO_DO_OBJETO`). Grupo novo "Loja e mercado" (`lojaEMercado`, a loja inteira).
  O Banheiro passou de 30 (36): falta partir por lugar (regra da PARTE-3).
- O ícone do painel é emprestado de um parente (`tipoDoGlifo`, `moveisDeImagem.ts`; o `icons.tsx` o chama): dois
  objetos podem ter o mesmo ícone no menu, o nome os separa. O traço provisório (`tracosDoGlifo`) é o comum: o aro ou a
  beira e a frente.
- As "mesa…" novas entram nas mesas de jogo (`lib/mesasDeJogo.ts`, a regra do nome).
- Testes: o bloco "os 133" de `moveisDeImagem.test.ts` (catálogo, pegada contra o `.json` do estúdio quando a pasta
  existe, nome único, ícone, grupo, uso) e o sprite de cada um; as contas de menu filtram por `ehMovelDasSalas`.
  Jornada só por cliques: `e2e/task-jornada-moveis-das-salas.spec.ts` (um de cada sala; com
  `LAB_FOLHA_MOVEIS_DAS_SALAS=<png>`, a folha dos 133 em `docs/design/interiores/moveis-das-salas-folha.png`).
- Os geradores de interior (`regras/interior/`) ainda NÃO usam estes 133 (fase A: só catálogo e paleta).

### A Marinha: a cor de escolha e os fios (25/12/2026)
- **A cor** (`pinturaDoObjeto.ts`): o tipo com `pinta` (campo `pintura` do `.json` do estúdio) tem um PNG neutro e uma
  máscara com as duas tintas (`imagens/pintura/`). `mobiliaCor` = corpo, `mobiliaCorDaLinha` = faixa; ausentes = Branco e
  azul. O tingimento é no desenho (`texturas/moveisDeImagem/tingir.ts`), igual no mestre, na jogadora e na imagem salva;
  metal, vidro e luz ficam fora da máscara. Objeto novo que pinta: entregar o PNG neutro e a máscara, sem mexer em código.
- **Quem escolhe**: `components/PinturaDaPeca.tsx` (ficha e vários selecionados); `stores/corLembrada.ts` dá a última cor
  ao próximo.
- **Os fios** (`fio.ts`, campo `fio`): `ehObjetoTracado` junta o muro de fogo e os fios em todo lugar que usa `tracado`. O
  esticado encaixa nos postes (`encaixarNosPostes`) e vira os que ainda estão retos (`girosDosPostes`), num passo só do
  desfazer (`addFio`). O desenho é por conta (`texturas/moveisDeImagem/planejarFio.ts`); o PNG é só o retrato do estúdio.
  Só contam os postes do piso em edição, e com o fio na mão o clique no poste é a ponta dele, não a ficha
  (`objetoPrendeOCliqueDePor`). Quem é poste diz `ehPosteDeFio`: o da Marinha e o de rede da rua, com a travessa no mesmo lugar do desenho. Com o Selecionar, o clique no poste pega o poste, e o do vão, o fio (`pixi/propInteraction.ts`). Mover ou girar o poste leva a ponta (`fiosComOsPostes.ts`, chamado pelo `mapStore.ts` no
  `withHistory` e ao soltar o arrasto; durante o arrasto o fio espera). O fio travado fica, e o poste não gira de novo.
- `luz` = a luz com que o objeto nasce (`luzDeNascenca`); `alturaDaSombra` = quanto a sombra vai mais longe.
- `TAMBEM_NO_GRUPO` (`doGrupoDoObjeto/grupoPorTipo.ts`): a peça de outro grupo que também aparece na Marinha.
- "Sua cor" arrastada é um Ctrl+Z por tinta: `PinturaDaPeca` diz qual tinta mudou, e a store junta os passos dela.
- Testes: `pinturaDoObjeto.test.ts`, `luzDeNascenca.test.ts`, `fio.test.ts`, `components/MobiliaControls.pintura.test.tsx`,
  `stores/mobiliaNoPonto.test.ts`. Jornada só por cliques, com a jogadora e o reabrir: `e2e/marinha-jornada.spec.ts`.

### O Cassino: paletas, luzes que andam, tapete e cordão (26/12/2026, lote 1)
- **As cores prontas são por família** (`PALETAS` em `pinturaDoObjeto.ts`; campo `paleta` do catálogo: `marinha`, `salao` ou
  `feltro`). A última cor lembrada também é por família. Na seleção misturada valem as prontas do primeiro escolhido.
- **As luzes que andam** (`luminosos.ts` e `pixi/luzesQueAndam.ts`): o `.json` do estúdio diz onde fica cada lâmpada
  (`lampadas`), e o programa acende uma onda por cima da imagem parada, só na versão acesa (`versaoAcesa`: jogando, girando,
  aceso). `corre: 'volta'` é a onda; `'bola'`, a bolinha da roleta. Cada lâmpada sobe e desce uma vez a cada 1,6 s, longe do
  limite de três piscadas por segundo. "Menos movimento" deixa tudo aceso e parado.
- **O campo `luminoso`** (`LuminosoDoObjeto`, em `types/mapa/objetos.ts`): `texto` do letreiro (até 24 letras que se veem, 32 na placa de rua e no letreiro luminoso: o emoji de família é uma), `forca` e
  `desligado`. Ausente = de fábrica. Quem escolhe é `components/LuzesDoObjeto.tsx`. Com o campo, o arquivo é do formato 8.
- **O que repete** (campo `repete`, `texturas/moveisDeImagem/repetir.ts`): o tapete esticado guarda a beira e repete o
  desenho do meio em módulos inteiros, até 48.
- **O cordão de veludo** (`cordao.ts`, `texturas/moveisDeImagem/planejarCordao.ts`): é um objeto traçado, como os fios. Um
  poste em cada clique, e outro no meio quando o vão passa de 2,2 casas. Não barra a passagem.
- As mesas de jogar (pôquer, vinte e um, roleta, dados e bacará) estão em `TIPOS_DE_MESA_DE_JOGO`; a mesa do cantador, não.
- **As peças desenhadas por código** (28/12/2026) põem as lâmpadas em `luzesDosModernos.ts`, por versão e na régua do desenho
  (56 px por casa): `corre: 'alterna'` é o giroflex (1,2 s, todos no mesmo compasso), `'respira'` a luzinha, `'fixa'` a tela.
  `clarao` é a luz em volta, e `alto` a altura da lâmpada, que sobe com a peça em 3/4. `nome` é o rótulo da chave na ficha.
  Versão que já estava em mapa salvo e ganha luz leva `nasceDesligada` (o celular aceso): o mapa antigo abre igual.
  `'pulso'` é a linha do monitor cardíaco, que só a luz desenha (o desenho da tela não a tem), e `'gira'` o que dá volta: o ventilador, a
  centrífuga, a betoneira (a força é a velocidade: `rotuloDaForca`; `voltaMs` é o tempo de uma volta). Móvel de imagem com luz
  desenhada por código (o fogão) mora em `LUZES_DOS_MOVEIS_DE_IMAGEM`. Peça que também ilumina o mapa ganha linha em `lib/luzDoFogo.ts`.
- **O nome escrito numa peça desenhada** (28/12/2026, `letreiros.ts`): a tabela diz o rótulo do campo, o teto de letras, o estilo (`pintada` ou
  `caixa`) e, por versão, o retângulo da letra no desenho. Peça nova com texto = uma linha ali; a ficha, a limpeza, o arquivo e a
  rede já leem. `lugarNaPeca` é a conta que sobe a letra e a lâmpada na 3/4. Peça que enche a pegada esticada leva `estica` no lugar
  da letra (`lugarEsticado`) e nas lâmpadas (`luminosos.ts`); sem ele, a luz e a letra crescem por igual e ficam no meio. Teste: `letreiros.test.ts`, que confere com o desenho.
- **Peça que cresce de fábrica depois de publicada**, e tem versão com `tamanho`: ponha `tamanhoDeAntes` em todas as versões
  (`versoes.ts`). Sem ele, a do mapa antigo conta como esticada pelo mestre e não ajusta ao trocar de versão.
- Peça de imagem nova com luz: entregar as lâmpadas no `.json` e a versão acesa, sem mexer em código. Testes: `luminosos.test.ts`,
  `pinturaDoObjeto.test.ts` e `texturas/moveisDeImagem/repetir.test.ts`.

## `usoDoObjeto.ts` (Cidade viva, C1, 17/12/2026)
- `USO_DO_OBJETO` e `usoDoObjeto(tipo)`: o papel (assento com `lugares`, mesa ou balcão) e a `frente` (`LadoDoObjeto`, sem giro; sul = beira de baixo) dos 28 tipos da parte 1. Mesa e balcão com assento desenhado levam `lugares`. `mesinhaNoMeio` = versões em que o lugar do meio é mesa, e ninguém senta.
- Quem lê: `regras/interior/` (`conjunto.ts`), `lib/vida/jeitos/moveis.ts` (conversa e atende) e, na V2, `regras/vida/assentos.ts`.
- Peça nova que senta ou apoia ganha linha aqui, pelo integrador do lote. Teste: `usoDoObjeto.test.ts`.

## As peças que se usam (29/12/2026)
- MÓVEL QUE GUARDA: uma linha em `MOVEIS_QUE_GUARDAM` (`../conteudoDoObjeto.ts`): a tela de abrir (`minigames/movel/`), as versões fechadas e a aberta. Nasce
  desligado ("Guarda itens", na ficha); desligar grava `naoGuarda` e não perde a lista. A chave é o nome do item (`abreCom`), no que se abre: baú e cofre também.
- O quadro de investigação guarda o conteúdo na peça (`Prop.quadro`, `regras/quadro/`), o extintor as cargas (`Prop.extintor`, `regras/extintor.ts`), o pórtico o
  "Só apita com metal" (`detector.soMetal`, `regras/metalNaMochila.ts`). Tudo só do mestre e no formato 36: o recorte leva `quadroNaTela` e `extintorNaTela`, sem número.
- Peça que nasce Oculta avisa o mestre ao ser posta (`../avisoDaPecaOculta.ts`).

## A sala de rádio (29/12/2026)
- Os 24 aparelhos e móveis do grupo `radioETransmissao` são das duas épocas. A lista, com medidas e opções: `docs/planos/transmissao/LISTA.md`.
- LUZ E MOVIMENTO por `Prop.luminoso`: o radar corre como `radar` (`luminosos.ts`; os pontos são enfeite fixo do desenho, nunca ficha nem lugar do mapa) e a antena
  como `peca`, com a chave e a velocidade dela (`vezesDaPeca`, `animadores.ts`). Texto do mestre: `letreiros.ts` (o nome do radar, o visor da bancada).
- IMAGEM DO MESTRE além da pintura: `aceitaImagemDoMestre` e `janelaDaImagem` (`pintura.ts`) servem à bandeira comprida, ao tapete com barra, à torre-farol e ao
  círculo de pouso. Peça nova que receba imagem entra ali e ganha a versão "Imagem sua" (a de janela redonda, também em `PECAS_COM_DISCOS`).

## A mina e a caverna (29/12/2026)
- As 28 peças dos grupos `mina` e `caverna` são das duas épocas (`doMovelDaArteNova/mina.ts` e `caverna.ts`). A lista, com medidas e opções: `docs/planos/subsolo/LISTA.md`.
- A ROCHA é uma só: `porRocha` e `pincelDaRocha` (`texturas/meioTermo/moveis/apoioDoSubsolo.ts`), nos seis materiais de `ROCHAS`. A pedra que o programa pinta na caverna cavada é outra (`texturas/caverna/`), e dela saem o carimbo 'Pedra da caverna' e a parede 'Rocha enrugada' de hoje (`pedra-da-caverna-*`); os antigos seguem nos mapas, com `antiga: true`. A luz que o mestre escolhe em cada peça (`Prop.luz`) mora em `luzDaPeca.ts`; a força fica no campo que a peça já tem, a lâmpada ou o efeito que ilumina (`forcaEmOutroCampo`). O carimbo antigo 'Rocha de caverna' e as
  paredes enrugadas têm as mesmas seis cores. Pedra nova desta família sai dali, e não de um desenho à parte.
- O anel da poça corre como `pinga` (`luminosos.ts`; a conta é `claroDoPingo`, `pixi/luzesQueAndam.ts`). Guincho e britador correm como `peca`, com chave e velocidade.
- O portão de rocha abre pelo "Abre e fecha" (`regras/abreEFecha/tabela.ts`) e tapa a visão (`macica` na linha dele; `ficaAcimaDaNevoa` em
  `lib/obstaculosDeObjeto.ts` o desenha por cima da névoa, como a construção). O detonador é acionador, como a alavanca.
- A VERSÃO pode morar noutro lugar que o tipo (`OpcaoDeVersao.mora`): `chao` é marca rente, por baixo de tudo (dinamite e barril estourados); `noAr`
  é pendurada ou na parede, sem sombra de pé nem peso. Para saber se a peça está no chão, pergunte `moraNoChao(prop)`, e não só o tipo.
- Pedra, estalagmite, raiz e osso solto são CARIMBO. A busca do Objeto mostra o que está em outra ferramenta (`dasOutrasFerramentas`, `components/livro/EscolhaDoObjeto.tsx`).
  Teste: `subsolo.test.ts`.

## A casa de máquinas (29/12/2026)
- As 20 máquinas do grupo `maquinasAVapor` e o cano grosso e a engrenagem de parede do grupo `canosEEngrenagens` são das duas épocas
  (`doMovelDaArteNova/maquinas.ts` e `canos.ts`). A lista, com medidas e opções: `docs/planos/steampunk/LISTA.md`. O desenho mora em
  `texturas/meioTermo/moveis/vapor/`, e o das versões novas de peça antiga, em `vapor/antigas.ts`.
- EFEITO DA PEÇA (`efeitosDaPeca.ts`, tabela em `doEfeito/tabela.ts`): giro, vapor, fumaça, faísca, fornalha e janela, por versão. `Prop.efeitos` guarda só o que o
  mestre mudou (formato 43); máquina nova que mexe ou acende entra na tabela, nunca com um campo próprio. O giro obedece `tempo` por peça
  (`pixi/pecasQueMexem.ts`), e por isso desligar e religar não pula; os pontos que acendem são `pixi/maquinas/luzesDaMaquina.ts`.
- O QUE ESTÁ PINTADO TAMBÉM APAGA: a brasa, o vidro aceso, a baforada ou o arco que faz parte do desenho leva `pintado: true` na tabela. Desligado, a
  imagem sai com `apagada` (`desenhoApagado`, chave `a0` em `pixi/moveis/chaveDoMovel.ts`), e o montador da peça lê `c.apagada`. Peça nova que pinta
  o próprio fogo marca os dois. A força da ficha não repinta: ela muda só a luz da tela.
- ENGRENAGEM: o dente tem o mesmo tamanho em todas (`regras/engrenagem/rodas.ts`: módulo, período pelos dentes e `engrenadaEm`).
- CÉU E DIRIGÍVEIS (30/12/2026, `docs/planos/dirigiveis/LISTA.md`): fichas em `doMovelDaArteNova/dirigiveis.ts`, grupo `ceu`. Os seis que voam guardam os gomos, as hélices, a
  escada e o emblema em `mobiliaForma` (`dirigivel.ts`, texto `voo:...`; de fábrica não grava) e têm quatro lugares de Material, por isso usam os quatro campos de cor. As
  lanternas clareiam o mapa (`lib/luzDoFogo.ts` na peça parada, `lib/luzDoVeiculo.ts` andando), e o lugar dos canhões do de guerra é uma medida só, para o desenho e para o tiro (`canhoesDoCasco`).
  A imagem do mestre no emblema vai em todo lugar dele (`janelasDaImagem`, em `pintura.ts`): um disco por balão, vela, asa e bandeira.
  O nome no casco é o letreiro de sempre, e o balanço (`soNoAr`) só aparece no cartão do veículo. Quem voa é dito em `regras/veiculo/corpo.ts`.
  A 4ª versão, "Destruído" (`destrocos.ts`, formato 55), é a nave caída: desenhos em `texturas/meioTermo/moveis/dirigiveis/destrocos*.ts`, sem sair do chão
  (`regras/veiculo/caido.ts`), com a fumaça fraca e o fogo, que nasce apagado (`nasceDesligado` e `forca`, em `doEfeito/tabela.ts`).
  A conta de cada pixel dos destroços sai de uma grade (`dirigiveis/contaEmGrade.ts`): ruído ou distância novos nesses desenhos passam por ela, senão a pintura volta a levar segundos.
- FUMAÇA E VAPOR (30/12/2026): força, cor (`escura`, `cinza`, `branca`) e vento por peça, no mesmo `Prop.efeitos` (formato 58, só quando mudam). Sem vento escolhido vale o da cena
  (`lib/ventoDaCena.ts`). O vapor com `coluna: true` (`vapor/apoio.ts`) é a coluna dos destroços; os outros seguem com os dois bafos claros da chaminé.
- BASES NO CÉU (30/12/2026, `docs/planos/bases-no-ceu/LISTA.md`): fichas em `doMovelDaArteNova/basesNoCeu.ts`, desenho em `texturas/meioTermo/moveis/basesNoCeu/`, o mesmo grupo
  `ceu`. O animador `passa` é a peça que atravessa a pegada e some nas pontas (a nuvem, a água, os pássaros), e os efeitos `agua` e `nuvem` têm chave, transparência e velocidade.
- BASE DE TRANSMISSÃO POR FORA (30/12/2026, `docs/planos/transmissao-por-fora/LISTA.md`): fichas em `doMovelDaArteNova/basePorFora.ts`, grupo `baseDeTransmissao`, desenho em
  `texturas/meioTermo/moveis/basePorFora/`. As de pedra branca com faixa usam as duas tintas da Marinha (`mobiliaCor` = pedra, `mobiliaCorDaLinha` = faixa), mas são desenho
  do motor e não imagem: a cor entra na chave (`chaveDoMovel.ts`) só quando difere da de fábrica. O emblema é uma versão ("Com emblema", "Lisa", "Imagem sua").
  A lente da torre-farol e a cabeça do holofote de vigia andam pela mesma conta da luz do mapa (`lib/fachoDoFarol.ts`; `varre` = vai e volta em vez de dar a volta).
  A antena parabólica grande e a torre de hastes com cabos são versões das que já existiam (`colossal` e `grande`), e não peças novas; só nessas
  versões elas têm as duas tintas (`COM_TINTA_NA_VERSAO`, por isso `aceitaPintura` pede a versão).
- VULCÃO E LAVA (30/12/2026, `docs/planos/vulcoes/LISTA.md`): fichas em `doMovelDaArteNova/vulcao.ts`, desenho em `texturas/meioTermo/moveis/vulcao/`, grupo `vulcao`. A lava acesa é o efeito `fornalha` ('Lava acesa' ou 'Brasa', com a barra 'Força do calor'); os pontos do clarão (`doEfeito/tabela.ts`) têm de cair em cima do fundido de cada versão, e não numa placa da crosta. A cor delas passa da régua de saturação do catálogo de propósito (`tresQuartos.test.ts` diz quanto).
- Testes: `steampunk.test.ts` (busca, versões, grupos, emenda do cano), `efeitosDaPeca.test.ts` e `pixi/maquinasAndando.test.ts` (o movimento a cada 0,1 s).
- AS PEÇAS DO DIESELPUNK (31/12/2026): as 16 moram em `doMovelDaArteNova/dieselpunk.ts` (registro e palavras de busca) e em `texturas/meioTermo/moveis/dieselpunk/` (desenhos). A esteira anda pelo `passa` com `curso.inteira`, e a prensa bate pelo `vaiEVem` com `curso.batida`. As três de guerra (meia-lagarta, tanque e avião) não respondem a "fábrica" nem a "usina". Prova: `dieselpunk.test.ts`. As peças de antes que ganharam estrago e cor (arame, barreira, armário de ferro, gerador, ouriço, cadinho, guindaste de torre) saem de `deAntes.ts`: o desenho de sempre, e por cima a cor, o corte e a ferrugem; sem cor escolhida, a de fábrica fica pixel por pixel. Versão nova de peça antiga entra também em `VERSOES_DO_FORMATO_66` (`lib/doMapFile/formato66.ts`), senão o app de antes a apaga sem aviso.
- AS PEÇAS DO FROSTPUNK (31/12/2026): as 13 moram em `doMovelDaArteNova/frostpunk.ts` e em `texturas/meioTermo/moveis/frostpunk/`. O efeito `calor` tem alcance em casas e não anima nada na peça: quem o lê é `regras/calor/derrete.ts`. O clarão do gerador pulsa (`pulsa` na luz, `claroDoPulso` em `pixi/maquinas/luzesDaMaquina.ts`). A versão gelada de peça antiga entra também em `VERSOES_DO_FORMATO_71` (`lib/doMapFile/formato71.ts`). O portão de engrenagem abre pela tabela de `regras/abreEFecha/`, e congelado conta como fechado. Prova: `frostpunk.test.ts`.
- AS PEÇAS DAS MEGAESTRUTURAS (31/12/2026, `docs/planos/megaestruturas/LISTA.md`): as 6 moram em `doMovelDaArteNova/megaestruturas.ts` e em `texturas/meioTermo/moveis/megaestruturas/`. A Sombra comprida é tinta no chão: não barra nem faz outra sombra. O alto e o pilar da barragem também não barram: quem segura a ficha é a altura do chão (`regras/muralha/geometria.ts`). O canhão atira pelo canhão que já existe (modelo `gigante`, `regras/canhao.ts`). Gravam o formato 75.
- A MARINHA DE GUERRA (31/12/2026, `docs/planos/marinha-bases/LISTA.md`): 19 peças, com o desenho em `texturas/meioTermo/moveis/marinhaDeGuerra/`. As quatro `muralha*` são o que `regras/muralha/` lê para levantar o alto: mudar a medida de uma muda onde se anda. O nome da base sai na placa do `porticoDeEntrada` (`letreiros.ts`).
