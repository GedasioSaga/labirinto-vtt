# População: o que já existe e o que falta (partes 1 a 6 da Cidade viva)

Levantado no código em 26/12/2026, 01:16, sobre o commit `cf26eea2e` (depois da 0.6.62). Planos: `docs/planos/cidade-viva/PLANO.md` e `PARTE-1` a `PARTE-6`.
Os caminhos partem de `client/src/`. Só entra aqui o que o plano ou o dono pediu; ideia do Claude fica na última seção, sem construir.

## Resumo

| Parte | Pronto | Falta |
|---|---|---|
| 1A, o prédio com andares (A0 a A6) | o dado e a regra (A0 e A1) | a fachada na tela, o corte ao entrar, a ficha da sala, a placa e a medida (A2 a A6) |
| 1C, a gente senta (C1 a C6) | tudo | nada |
| 2B, zonas e População (B1 a B8) | B1 a B4, B6 a loja, B7 a pessoa com memória e B8 os eventos e a lista da cidade (27/12) | B5 pincel livre na rua |
| 2D, o continente (D1 a D5) | nada | D1 a D5 |
| 3, categorias, época e objetos modernos | as categorias e a etiqueta de época no painel Objeto | a época da cena e os lotes M1 a M10 (104 objetos) |
| 4, interiores prontos | tudo | nada (os candidatos modernos chegam com os lotes da parte 3) |
| 5, a planta da casa | tudo o que o dono aprovou em 24/12, e a casa com paredes do dono (P1 e P7b, 27/12) | nada |
| 6, a População comanda tudo (a a e) | tudo | nada |
| Conselho dos cômodos, 24/12 | nada | leitos e lojista, a fatia 1 daqui |

## O que existe, com o lugar

**Parte 1A.** A0: `types/mapa/predios.ts:43` (`PredioDaSala`) e `:62` (os efeitos da cena), lidos em `lib/doMapFile/predioDoArquivo.ts` e mudados por `lib/fabricaDoMapa/predios.ts:29`. A1: `regras/predio.ts:252`, com teste. Ninguém da tela nem do Pixi chama essa regra: `pixi/predios/`, `components/sala/SecaoDoPredio.tsx` e `texturas/fachada` não existem.

**Parte 1C.** A tabela de uso em `lib/mobilia/usoDoObjeto.ts:70`; a regra em `regras/vida/assentos.ts:316` e `:328`; o figurante em `lib/vida/gente/senta.ts:220`; a ficha com rotina em `lib/vida/fichas.ts:252`; a jogadora em `lib/nevoa/genteParaJogador.ts` e `net/protocoloDaVida.ts` (`sentados`).

**Parte 2B.** B1: `regras/populacao/censo.ts:121`, `:167` e `:285`, `regras/populacao/zonas.ts`. B2: `stores/aventura/fatiaDaPopulacao.ts:127`. B3: `components/populacao/PaginaPopulacao.tsx:260`. B4: `pixi/canvas/ponteiro/pincelDaZona.ts:50` e `lib/vida/gente/area.ts:123`. Os encaixes de B6 e B8 devolvem o mesmo que receberam: `regras/populacao/efetivo.ts:143` (`comEstabelecimento`) e `:148` (`comEventos`); o tipo dos eventos já está em `types/populacao.ts:118`. De B7 existe só virar ficha (`components/gente/faloComAqueleAli.ts` e `lib/vida/gente/virarFicha.ts`): a ficha nasce com nome de roda, sem o censo e sem a memória.

**Parte 3.** Categorias em `lib/mobilia/doGrupoDoObjeto/`, época em `lib/mobilia/epocaDoObjeto.ts:26` e o filtro em `components/livro/EscolhaDoObjeto.tsx`. `MapData.epoca` não existe. Do lote M7 há a lista em `docs/planos/cidade-viva/lote-M7/LISTA.md`, sem desenho.

**Parte 4.** `regras/interior/modelos.ts:337`, `regras/interior/arranjo.ts`, `regras/interior/meusArranjos.ts`, `regras/interior/aplicar.ts:192` (todos os pisos do prédio) e `components/interior/`.

**Parte 5.** `regras/interior/planta/gerador.ts:879`, `components/interior/PlantaDaCasa.tsx:75`, `regras/interior/planta/oQueCabe.ts:91`. O cômodo gravado é `Region.planta.comodos` (`types/mapa/regioesEAreas.ts`). `regras/interior/planta/comodos.ts` e `components/interior/ComodosDaCasa.tsx` não existem.

**Parte 6.** Os campos da zona em `components/populacao/GenteDaZona.tsx:193`; o teto dos moradores em `lib/vida/gente/area.ts:161`; as salas da cena em `components/populacao/ZonaNestaCena.tsx:26`; a gente sem zona em `components/populacao/GenteSemZona.tsx:18`; o Achar em `components/populacao/CensoDaCidade.tsx:72`; a roupa do padrão em `pixi/gente/desenhoDoBoneco.ts:60`.

## O que falta para leitos e lojista

- A conta de quantos dormem numa peça já existe em `regras/interior/planta/camasDoQuarto.ts:16` (`leitosDa`), mas só o gerador da planta a usa. A lista de camas da rotina das fichas (`lib/vida/jeitos/moveis.ts`) não tem beliche, cama de dossel nem cama-armário.
- O figurante vive preso à sala da área dele e não abre porta (`lib/vida/gente/passo.ts`): não chega ao quarto de porta fechada, não sai de casa e não sobe a escada.
- Nada junta os andares de uma casa para a gente, e nenhuma regra acha o cômodo feito só de paredes para a população (o balde de tinta acha uma área por clique, em `lib/baldeDeTinta.ts:216`, caro demais para 100 camas).

## Ordem de construção, em fatias pequenas

1. **Leitos e lojista** (conselho dos cômodos; metade do B6). FEITA em 26/12/2026, os 7 passos; folha em `docs/design/goal-22-12/provas/populacao-leitos-e-lojista.jpg` e medida em `docs/desempenho/cidade-viva/F1-moradores-300.json` (p95 de 16,8 ms no mestre e na jogadora, nenhuma tarefa longa). O que ela não faz: o morador atravessa móvel ao andar (só não para em cima), não foge de susto nem vira ficha pelo "Falo com aquele ali" (é da fatia 3), e no beliche só se vê quem está em cima. Os passos que ficam em pé sozinhos:
   1. a regra das casas: sala, andares de cima e cômodo só de paredes, com "dorme N" e o porquê;
   2. a regra das camas (cada um na sua) e do lojista (balcão, dono, horário), com o motivo de quem ficou de fora;
   3. o dado no mapa (`MapData.moradia`), o leitor, a cópia e o recorte que nunca o manda;
   4. o passo dos moradores: anda pela casa de dia, abre porta, sobe escada, dorme à noite; o lojista vai e volta;
   5. o desenho de quem dorme, igual no mestre e na jogadora;
   6. a tela na População, com o botão que resolve;
   7. a medida com 300 pessoas no build de produção.
2. **B6, o resto da loja**: preço, boato, fila e equipe. FEITA em 27/12/2026 (`regras/populacao/loja/`, `components/populacao/loja/`, `net/sessao/balcaoNaSessao.ts`). DECISÕES DO CLAUDE: a equipe e a fila são os moradores das casas da cena, e não fichas novas (a cena cheia não ganha ficha para cuidar); as mercadorias continuam no ponto "!" do balcão, que é a mesma banca de sempre; o lojista vende sozinho na hora em que a loja está aberta, e o mestre pode voltar a responder cada pedido; ele compra dos jogadores por metade do preço, e nunca por mais que o preço cheio; o boato só vai a quem fala com ele. O que ela não faz: a loja não gasta dinheiro próprio (compra sem limite), e a fila é só de moradores desta cena. Fechada no mesmo dia, na flecha da loja: a lista diz o nome de quem atende; um ponto "!" serve a uma loja só; quem compra já pode vender o que comprou, também quando é o mestre que aprova; o cartão do jogador leva o nome da loja, sem "ainda não escreveu"; e o ponto que ele só lembra diz o horário, nunca que falta gente.
3. **B7, a pessoa com memória**: o "Falo com aquele ali" sai do censo, com nome, ofício, casa e o que lembra do grupo. FEITA em 27/12/2026 (`regras/populacao/consultaDoMorador.ts`, `lib/vida/gente/moradorViraFicha.ts`, `components/populacao/pessoa/`), sem tela conferida ainda. DECISÕES DO CLAUDE: a pessoa é a da cama do morador, e por isso é a mesma na sessão seguinte; a gente de fundo também vira pessoa; a casa perde um morador, que agora é a ficha e dorme na mesma cama; se ele era o lojista, a loja segue aberta com a ficha no balcão; a campanha sem cidade ganha uma na primeira conversa; os jogadores não leem o nome até o mestre o mostrar em "Nome para os jogadores". Desfazer no mapa tira a ficha, e a pessoa fica no censo. Fechada no mesmo dia, na flecha da loja: o lojista que vira ficha tem o ofício de lojista, atende só nas horas da loja, dorme na primeira em que ela fecha e segue as horas quando elas mudam (na cama dela, subindo a escada se for em outro andar, e sem apagar o que o mestre escreveu nas outras horas); o cartão diz a casa da cena em que ela mora; e o "Falo com aquele ali" em quem já é ficha marca a conversa desta sessão em vez de não achar ninguém. O que a pessoa lembra é o mestre que escreve, uma linha por sessão.
4. **B8, eventos e lista da cidade**: festa, feira e toque de recolher mudam o efetivo; a lista diz onde cada um está. FEITA em 27/12/2026 (`regras/populacao/eventos.ts`, `eventosNaCena.ts`, `bancasDaFeira.ts` e `ondeEsta.ts`; `components/populacao/EventosDaCidade.tsx` e `OndeCadaUmEsta.tsx`). DECISÕES DO CLAUDE: o toque vale de Tarde e de Noite em todas as salas das zonas, menos as Militares, e a feira e a festa em qualquer hora; a festa vence o toque, mas as lojas continuam fechadas; a feira e a festa sobem o teto de moradores da zona; as bancas são objetos de verdade, fora do Ctrl+Z, de 0 a 4 por sala, e só as que a feira pôs saem com ela; só a ficha que veio do censo obedece aos eventos, e a patrulha montada à mão não; a loja que a jogadora só lembra não muda no toque. O que ela não faz: copiar uma sala com a feira ligada leva as bancas como objetos comuns, que não saem ao desligar; e o incêndio do protótipo não tem botão.
5. **A2 a A6, o prédio na tela**: fachada, corte ao entrar, ficha da sala, placa (lê a loja da fatia 1) e medida.
6. **P1 e P7b, a casa com paredes do dono**: mobiliar os cômodos achados e trocar a planta deles. FEITA em 27/12/2026 (`regras/interior/planta/comodosAchados.ts`, `components/interior/ComodosDaCasa.tsx`). DECISÕES DO CLAUDE: a casa só de paredes ganha a ficha Interior ao clicar na parede, na porta ou na área; a passagem sem porta de até 2,5 casas separa dois cômodos, com chave para desligar; o que o dono já pôs dentro fica, porque o modo de fábrica é Somar; o corredor nasce em "Deixar assim"; trocar a planta pergunta antes, oferece tirar também os móveis soltos (desligado de fábrica) e só refaz as paredes no clique da planta; cada clique em Mobiliar é um passo do Ctrl+Z; o Mobiliar de sempre continua embaixo, em "Mobiliar como uma sala só". O que ela não faz: a casa só de paredes não troca de planta, que precisa do contorno da ferramenta Sala; "Meus arranjos" ainda não se aplicam a um cômodo achado.
7. **B5, o pincel livre na rua**, o de maior risco em B.
8. **A época da cena** e o lote **M7 com M1** (a cena do crime e a delegacia); depois M8 com M9, M2 com M3, M4 com M5 e M6 com M10.
9. **D1 a D5, o continente**: medir antes, depois a grade de bioma, a pintura, a névoa e a cidade nele.

A ordem segue o que cada uma destrava: a loja (2) e a pessoa (3) usam as casas da fatia 1, a lista da cidade (4) usa as duas, e a placa do prédio (5) lê o nome da loja. DECISÃO DO CLAUDE: o continente fica por último, porque é o maior e nada acima depende dele. O bairro, a rua e a muralha do pedido de 25/12 têm plano próprio em `docs/planos/cidades-2026-12-25.md` e entram depois desta lista.

## Ideias do Claude, sem construir

- Uma parte dos moradores sair à rua de dia e voltar à noite, e não só o lojista.
- Quem mora na casa sentar à mesa da casa na hora da refeição.
- A taverna alugar as camas livres: "sobra 1 quarto para o grupo".
- Luz da casa apagar quando todos dormem.
