# Vulcões e lava (o vulcão no Relevo, a lava que cai, a erupção, 10 objetos, chãos e paredes)

Lista do lote de 30/12/2026, no molde de `docs/planos/subsolo/LISTA.md`. Pedido do dono (29/12): "eu gostaria de objetos, texturas,
paredes e estruturas, com o tema de subsolo, cavernas, minas, vulcões e lava". O subsolo, as cavernas e as minas são o lote anterior.
Ainda dele, no mesmo dia: "no geral sempre vou querer que de para personalizar o maximo que eu eu posso".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`): luz de cima à esquerda, nada miúdo
  no zoom de 100%. Lava é crosta escura que racha e fogo por baixo, nunca uma faixa laranja lisa.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa.
- Nada do que já existe muda de cara. A peça antiga que ganha versão continua abrindo na de sempre.
- Cada efeito tem chave e valor. O que machuca nasce desligado.
- O vulcão é uma montanha do Relevo com uma boca. O arquivo do mapa sobe para o formato **59** por causa dele; as peças usam o 43.

## O vulcão (Relevo, modo Vulcão, tecla 9)

| Parte | O que é | O que o mestre muda |
|---|---|---|
| Montanha | andares de rocha vulcânica, menos afinados que os da montanha comum, para caber a boca | tamanho (3 prontos ou a régua), altura, andares, irregular, escadas, semente |
| Cratera | o topo aberto, com o lago de lava dentro | largura da boca, fundo |
| Rios de lava | nascem no lago, rompem a borda e caem em cascata em cada degrau | quantos (0 a 4), largura |
| Cinza | o chão em volta | até onde vai |
| Pedras e árvores queimadas | carimbos comuns, que ficam se o vulcão sair | quanto de cada um |
| Atividade | Dormindo (crosta fria), Fumegando (lava escura) e Em erupção (lava viva) | uma escolha só; o que ele mudar à mão fica até trocar a atividade |

Um Ctrl+Z tira tudo. O vulcão procura o lugar mais livre e contorna o que já está no mapa.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Gêiser de vapor (`geiserDeVapor`) | boca de 0,5 a 1 m num cone de 2 m | 2 x 2 | soltando vapor, com enxofre, parado | `respiradouroVulcanico` é a fenda que solta fumaça escura |
| 2 | Poça de lava (`pocaDeLava`) | 1,5 a 3 m | 2,4 x 1,8, no chão | viva, com crosta, esfriada | a Lava da Água é um lago desenhado à mão; esta é um enfeite pronto |
| 3 | Bomba vulcânica (`bombaVulcanica`) | pedra de 0,5 a 1,5 m na cova que ela abriu | 1,6 x 1,6 | em brasa, fria, partida | os carimbos de pedra não têm cova |
| 4 | Coluna de basalto (`colunaDeBasalto`) | feixe de prismas de 40 a 60 cm | 2 x 1,6 | em pé, em degraus, com brasa na junta, tombada | `colunaDeCaverna` é a que liga o chão ao teto |
| 5 | Pedra em corda (`pedraEmCorda`) | língua de lava fria de 2 a 4 m | 3 x 2, no chão | fria, com brasa, partida | nada parecido |
| 6 | Altar de lava (`altarDeLava`) | bloco de 2 x 1 m com um canal na mesa | 2 x 1,4 | aceso, apagado, rachado | `altar` é o de pedra lisa |
| 7 | Forja de lava (`forjaDeLava`) | bancada de 2 x 1,5 m com a boca acesa | 2,4 x 2 | acesa, em brasa, apagada | `forja` queima carvão |
| 8 | Canal de lava (`canalDeLava`) | calha de pedra de 1 m | 3 x 1,2, no chão | correndo, com comporta, seco | `canaleta` é a de água |
| 9 | Estátua de pedra negra (`estatuaDePedraNegra`) | figura de 2 m num pedestal | 1,6 x 1,6 | guardião, com os olhos acesos, partida | as estátuas de hoje são de mármore e de bronze |
| 10 | Casa na cinza (`casaNaCinza`) | casa de 4 x 3 m soterrada até o telhado | 4 x 3 | soterrada, queimada, só as vigas | `ruina` é parede de pedra |

Peças antigas que ganham versão, sem mudar a de partida: respiradouro vulcânico (só fumaça), ponte de rochas (sobre a lava), ponte de
corrente (em brasa e partida), cristais que brilham (brasa e fogo), ossada gigante (petrificada e em brasa) e Cascata do céu (de lava). A
árvore seca mora no carimbo desde 11/2026: a carbonizada e a em brasa são carimbos também.

## Carimbos, chãos e paredes

- Carimbos: **Árvore carbonizada** e **Árvore em brasa** (acende em volta, e a brasa dela pulsa). São eles que nascem em volta do vulcão.
- Carimbos **Veio de lava**, **Veio de lava largo** e **Nó do veio de lava**: a brasa que pulsa na racha do chão. Riscado, o veio segue a
  mão, emenda um no outro e põe um nó em cada quina.
- Material do Relevo: **Cinza**, que também pinta o chão à mão.
- Chãos, no fim do catálogo: **Crosta rachada com brasa**, **Cinza funda** e **Obsidiana**.
- Paredes, no fim do catálogo: **Basalto em colunas com brasa** e **Obsidiana com brasa**.

## Como ficou (30/12/2026)

- **O vulcão, a lava que cai e a erupção:** como na lista de cima. O dano das pedras soma com o da chuva de fogo em 'Dano a céu aberto' e
  nasce desligado.
- **Peças:** as dez, cada uma com 3 ou 4 versões, no grupo 'Vulcão e lava'. A luz delas liga, desliga e muda de força na ficha
  ('Lava acesa' ou 'Brasa'). Só a coluna de basalto e a casa na cinza nascem barrando a passagem; nenhuma machuca sozinha.
- **Peças antigas com versão nova:** Cristais que brilham ('Em brasa'), Cascata do céu ('De lava'), Respiradouro vulcânico ('Só fumaça'),
  Ponte de corrente ('Em brasa' e 'Partida') e Ossada gigante ('Petrificada' e 'Em brasa'). A ponte de rochas já tinha a versão em brasa.
  A ponte partida não segura mais ninguém em cima da lava nem da água. A receita de uma versão nova: a cor no desenho, uma linha em
  `lib/mobilia/versoes.ts`, uma no efeito (`lib/mobilia/doEfeito/tabela.ts`) e, se acende, uma em `lib/luzDoFogo.ts`.
- **O vulcão que sai do lugar:** arrastado, ele para com a cratera na borda do mapa, e o lago e a cinza são refeitos no lugar novo. As
  pedras e as árvores são do mestre e ficam.
- **Chãos:** três cartões de duas formas (Crosta rachada: Quase fechada e Viva; Cinza funda: Lisa e Com pedra-pomes; Obsidiana: Lascada e
  Com brasa), em `texturas/chaos/doVulcao.ts`.
- **Paredes:** Basalto em colunas com brasa (corrida, como a rocha enrugada) e Obsidiana com brasa (em blocos, como a Obsidiana).
- **Cena pronta:** 'Forja no vulcão' é a sexta caverna pronta: o salão com a vala de lava, a praça da forja, o templo no alto com o altar
  entre duas estátuas e as salas de minério. O controle 'Água e lava' tira ou aumenta a lava dela.
- **Fora da lista:** a lava ainda não fere quem pisa nela; ela barra a passagem e cobra o passo, como antes.

## Referências

Tudo é desenho nosso, por código. Das fotos saíram só o jeito e a proporção das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório.

| O quê | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Lago de lava na cratera | placas escuras grandes com linhas de fogo finas entre elas; a beira é mais clara que o meio | "Aerial view of the perched lava lake in Puu OO crater", USGS, Wikimedia Commons (domínio público) |
| Cone visto de cima | a boca não é redonda, e a borda é rompida do lado em que a lava sai | "Puu Oo at Kilauea Volcano Hawaii - Aerial View October 1997", Brian Snelson, Wikimedia Commons (CC BY 2.0): só o jeito |
| Cratera dentro da cratera | a fumaça sai de um canto, não do meio | "Aerial view of Lava lake in Halemaumau Crater vent", USGS, Wikimedia Commons (domínio público) |
| Gêiser com enxofre | a crosta amarela fica na borda da boca, em grãos | "Sulfur Fumarole (23998018863)", USGS, Wikimedia Commons (domínio público) |
| Vapor | a coluna abre depressa e se desfaz no alto | "Long Exposure of Sulfur Vents - Hakone", Ajay Suresh, Wikimedia Commons (CC BY 2.0): só o jeito |
