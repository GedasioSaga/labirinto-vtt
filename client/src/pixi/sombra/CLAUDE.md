# client/src/pixi/sombra: a sombra no chão

O desenho das sombras do mapa (`MapData.sombras`), no editor, na tela da jogadora e na imagem exportada. As contas moram em `regras/sombra/`.

## O caminho
1. `pecasDaSombra.ts`: do mapa às peças com pé, cada uma com os contornos em px de mundo. Peça igual volta como o MESMO objeto, e é por isso que só o que mudou se refaz.
2. `silhuetaDoMovel.ts`: o contorno do móvel, tirado do desenho dele. Puxa o motor dos móveis: entra só por `import()`. Até chegar, vale a caixa; quando chega, `assinarSilhuetas` avisa.
3. `pinturaDoBloco.ts`: dos contornos aos pixels de um pedaço de bloco. Sem Pixi, dá para testar.
4. `sombraDoPe.ts`: os blocos de 8 casas presos ao mundo, o que está sujo e o orçamento do quadro (5 ms). Andar e dar zoom não repintam.
5. `noEditor.ts` e `player/vista/sombrasNaCena.ts`: de que lista a sombra sai em cada tela.

## Regras
- A camada `sombrasDoChao` fica EMBAIXO de carimbo, móvel e parede: é o que garante que a sombra nunca pinta o topo deles. Não suba.
- O tapete é objeto e cobriria a sombra da mesa. Por isso existe `noTapete`, que pinta só dentro dos tapetes e fica logo acima deles: `noTapete.ts` no editor, `moveisComTapete.ts` na jogadora.
- Na jogadora a camada tem a máscara do conhecido, e a lista é a do recorte: o secreto não chega, então não tem sombra.
- Ligadas as sombras, a parede e o móvel perdem a sombra pintada neles (`sombrasNovasLigadas` e `versaoDaSombraPintada`, em `lib/sombra.ts`). Sombra nova assada em peça tem de respeitar as duas. A sombra à parte do móvel de imagem e do Desenhado sai em `pixi/drawPropSilhouettes.ts`; a de contato que já vem dentro do PNG do estúdio fica.
- `medidas.ts` publica `data-sombras-*` no elemento do mapa: é por ali que as jornadas e a medida de desempenho leem.
