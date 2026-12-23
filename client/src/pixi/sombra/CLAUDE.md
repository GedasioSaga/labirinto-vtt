# client/src/pixi/sombra: a sombra no chão

O desenho das sombras do mapa (`MapData.sombras`), no editor, na tela da jogadora e na imagem exportada. As contas moram em `regras/sombra/`.

## O caminho
1. `pecasDaSombra.ts`: do mapa às peças com pé, cada uma com os contornos em px de mundo. Peça igual volta como o MESMO objeto, e é por isso que só o que mudou se refaz. As casas com telhado entram à parte (`telhadosDaCena.ts`, `PecasDaCena.telhados`), pela planta e na altura da parede mais alta: só a sombra do sol as olha.
2. `silhuetaDoMovel.ts`: o contorno do móvel, tirado do desenho dele. Puxa o motor dos móveis: entra só por `import()`. Até chegar, vale a caixa; quando chega, `assinarSilhuetas` avisa.
   O contorno de um objeto sozinho sai de `contornosDoObjeto` (`pecasDaSombra.ts`), que diz também se ainda é a caixa provisória. O aviso de que dá para usar (`pixi/avisoDeUso/`) usa o mesmo.
3. `pinturaDoBloco.ts`: dos contornos aos pixels de um pedaço de bloco. Sem Pixi, dá para testar. A sombra das casas com telhado (`PedidoDoBloco.telhados`) é amaciada à parte e cortada pela planta de todas elas: na rua cai a do quarteirão inteiro, e no chão de dentro só valem as paredes. É por isso que a jogadora, que de fora conhece duas paredes da casa, vê a mesma sombra que o mestre.
4. `lugarDaPeca.ts`: a altura de cada peça na pilha de camadas (`deBaixo`, a opacidade da camada, `sobOsTapetes`) e onde a sombra das de baixo entra no mundo.
5. `blocosDaSombra.ts`: uma camada de blocos de 8 casas presos ao mundo, o que está sujo e o orçamento do quadro (5 ms). Andar e dar zoom não repintam.
6. `sombraDoChao.ts`: junta as duas camadas, a do PÉ e a do SOL, que leem as mesmas peças. Sol novo é pintado inteiro por trás e só então cruza com o de antes; sol que muda no meio disso espera.
7. `sombraDoCarimbo.ts`: a sombra da árvore e da pedra. Não é projetada: a silhueta já assada é levada por uma matriz para onde o sol manda. A de lado (`em-pe`) deita e gira a base com o sol; a baixa e larga (arbusto, capim) vai em leque, até 13 cópias em volta do pé (`matrizesDaSombraDoSol`, em `carimbos/arte.ts`; não prenda a largura ao eixo da tela: com o sol de lado a sombra vira uma agulha). A vista de cima se afasta pela altura e deixa rastro até o pé; a copa só se afasta. Com o sol da cena, o pedaço é cortado na beira do mapa (`fimDoMapa`), como a sombra da parede. Teste: `sombraDoCarimbo.test.ts`. A silhueta vem assada com a beira quase firme; a borda macia do sol é do pedaço inteiro (`PedacoDeSombra.borda`), borrada numa tela menor, e a camada multiplica, como a do chão. A prévia do pincel mostra a silhueta sem a borda.
8. `noEditor.ts` e `player/vista/sombrasNaCena.ts`: de que lista a sombra sai em cada tela.

## Regras
- A direção, o comprimento, a borda macia e a força saem só de `solDaCena` (`regras/sombra/sol.ts`). Cada tela chama `definirSolDaCena` (`lib/sombra.ts`) com o sol dela, e quem não recebe a cena (os carimbos) lê `solDaCenaAgora()`.
- Onde duas sombras do sol se cruzam o chão não escurece duas vezes: a pintura junta tudo por união antes de amaciar (`encher(..., true)`), e a dos carimbos é uma camada só. Entre as duas camadas ainda soma: a sombra da árvore que cai em cima da do muro.
- Sem sol, com as sombras ligadas, o carimbo fica com a sombra curta de contato (`SOL_DE_CONTATO`), senão a pedra flutua. O telhado só traz a sombra dele com as sombras da cena desligadas (`forcaDaSombraDoTelhado`, em `pixi/telhadosRenderer.ts`); ligadas, a casa inteira faz a dela no chão.
- A camada `sombrasDoChao` fica EMBAIXO de carimbo, móvel e parede: é o que garante que a sombra nunca pinta o topo deles. Não suba.
- Mas o mestre move as camadas: a parede pode morar em Salas (desenhada abaixo da sombra) ou ficar a 50%, e o móvel do mapa Simples é uma mancha translúcida. Quem não cobre a sombra entra em `PecasDaCena.corpos`, e a pintura contorna o corpo dela (`PedidoDoBloco.fora`). A sombra das de baixo sai em `deBaixo`, logo embaixo delas: a textura pintada por cima da parede cobre a parede e a sombra juntas. Com duas camadas de baixo, vale a mais funda.
- O contorno e o corpo têm de ser o que está NA TELA: a pedra do Desenhado é mais grossa que a linha (`espessuraDaPedra`), e o móvel em linhas usa o contorno das linhas. Jeito novo de desenhar parede ou móvel muda `tracoDaCena`.
- No editor a parede fica abaixo do tapete: a que passa por baixo dele não o escurece (`passaSob`); a de fora, encostada, escurece.
- O tapete é objeto e cobriria a sombra da mesa. Por isso existe `noTapete`, que pinta só dentro dos tapetes e fica logo acima deles: `noTapete.ts` no editor, `moveisComTapete.ts` na jogadora.
- Na jogadora a camada tem a máscara do conhecido, e a lista é a do recorte: o secreto não chega, então não tem sombra.
- Ligadas as sombras, a parede e o móvel perdem a sombra pintada neles (`sombrasNovasLigadas` e `versaoDaSombraPintada`, em `lib/sombra.ts`). Sombra nova assada em peça tem de respeitar as duas. A sombra à parte do móvel de imagem e do Desenhado sai em `pixi/drawPropSilhouettes.ts`; a de contato que já vem dentro do PNG do estúdio fica.
- `medidas.ts` publica `data-sombras-*` no elemento do mapa: é por ali que as jornadas e a medida de desempenho leem.
