# client/src/pixi/sombra: a sombra no chão

O desenho das sombras do mapa (`MapData.sombras`), no editor, na tela da jogadora e na imagem exportada. As contas moram em `regras/sombra/`.

## O caminho
1. `pecasDaSombra.ts`: do mapa às peças com pé, cada uma com os contornos em px de mundo. Peça igual volta como o MESMO objeto, e é por isso que só o que mudou se refaz.
2. `silhuetaDoMovel.ts`: o contorno do móvel, tirado do desenho dele. Puxa o motor dos móveis: entra só por `import()`. Até chegar, vale a caixa; quando chega, `assinarSilhuetas` avisa.
3. `pinturaDoBloco.ts`: dos contornos aos pixels de um pedaço de bloco. Sem Pixi, dá para testar.
4. `lugarDaPeca.ts`: a altura de cada peça na pilha de camadas (`deBaixo`, a opacidade da camada, `sobOsTapetes`) e onde a sombra das de baixo entra no mundo.
5. `blocosDaSombra.ts`: uma camada de blocos de 8 casas presos ao mundo, o que está sujo e o orçamento do quadro (5 ms). Andar e dar zoom não repintam.
6. `sombraDoChao.ts`: junta as duas camadas, a do PÉ e a do SOL, que leem as mesmas peças. Sol novo é pintado inteiro por trás e só então cruza com o de antes; sol que muda no meio disso espera.
7. `sombraDoCarimbo.ts`: a sombra da árvore e da pedra. Não é projetada: a silhueta já assada é levada por uma matriz para onde o sol manda. A de lado deita; a vista de cima se afasta pela altura e deixa rastro até o pé; a copa só se afasta.
8. `noEditor.ts` e `player/vista/sombrasNaCena.ts`: de que lista a sombra sai em cada tela.

## Regras
- A direção, o comprimento e a força saem só de `solDaCena` (`regras/sombra/sol.ts`). Cada tela chama `definirSolDaCena` (`lib/sombra.ts`) com o sol dela, e quem não recebe a cena (os carimbos, o telhado) lê `solDaCenaAgora()`.
- Onde duas sombras do sol se cruzam o chão não escurece duas vezes: a pintura junta tudo por união antes de amaciar (`encher(..., true)`), e a dos carimbos é uma camada só.
- Sem sol, com as sombras ligadas, o carimbo fica com a sombra curta de contato (`SOL_DE_CONTATO`), senão a pedra flutua. O telhado fica sem nenhuma, como a parede e o móvel (`sombraDoTelhadoAgora`, em `pixi/telhadosRenderer.ts`).
- A camada `sombrasDoChao` fica EMBAIXO de carimbo, móvel e parede: é o que garante que a sombra nunca pinta o topo deles. Não suba.
- Mas o mestre move as camadas: a parede pode morar em Salas (desenhada abaixo da sombra) ou ficar a 50%, e o móvel do mapa Simples é uma mancha translúcida. Quem não cobre a sombra entra em `PecasDaCena.corpos`, e a pintura contorna o corpo dela (`PedidoDoBloco.fora`). A sombra das de baixo sai em `deBaixo`, logo embaixo delas: a textura pintada por cima da parede cobre a parede e a sombra juntas. Com duas camadas de baixo, vale a mais funda.
- O contorno e o corpo têm de ser o que está NA TELA: a pedra do Desenhado é mais grossa que a linha (`espessuraDaPedra`), e o móvel em linhas usa o contorno das linhas. Jeito novo de desenhar parede ou móvel muda `tracoDaCena`.
- No editor a parede fica abaixo do tapete: a que passa por baixo dele não o escurece (`passaSob`); a de fora, encostada, escurece.
- O tapete é objeto e cobriria a sombra da mesa. Por isso existe `noTapete`, que pinta só dentro dos tapetes e fica logo acima deles: `noTapete.ts` no editor, `moveisComTapete.ts` na jogadora.
- Na jogadora a camada tem a máscara do conhecido, e a lista é a do recorte: o secreto não chega, então não tem sombra.
- Ligadas as sombras, a parede e o móvel perdem a sombra pintada neles (`sombrasNovasLigadas` e `versaoDaSombraPintada`, em `lib/sombra.ts`). Sombra nova assada em peça tem de respeitar as duas. A sombra à parte do móvel de imagem e do Desenhado sai em `pixi/drawPropSilhouettes.ts`; a de contato que já vem dentro do PNG do estúdio fica.
- `medidas.ts` publica `data-sombras-*` no elemento do mapa: é por ali que as jornadas e a medida de desempenho leem.
