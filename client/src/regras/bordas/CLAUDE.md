# client/src/regras/bordas: o que nasce sozinho na beira

Puras e iguais no mestre e na jogadora: sem React, Pixi, rede nem store. Quem pinta é `pixi/bordas/`. O campo é `MapData.bordas` (tipos em `types/mapa/bordas.ts`); as peças prontas da jogadora viajam em `bordasVistas`.

- `pecas.ts`: a porta de entrada. `pecasDasBordas(map)` devolve as peças em blocos de 8 x 8 casas e guarda o que não mudou; `contaDasBordas` é a mesma conta em fatias, para o editor. Objeto e carimbo não contam: arrastar móvel não refaz o mato.
- `beira.ts` (item 6): capim, pedra e folha na beira de trilha e água. Um ruído largo diz onde há trecho; cada célula sorteia só pela posição dela e pela semente. `NUMEROS_DA_BEIRA`, `TRECHO`, `FAMILIA` e `CHANCE` são os números de aparência.
- `tabelas.ts`: que peça nasce em que chão, e o desenho de cada uma. A ordem de `DESENHOS_DA_PECA` é o número gravado: só acrescente no fim. Desenho novo entra com o `raio` da tinta medido no pior giro. Chão novo da natureza entra em `CHAOS_DE_CADA_CLASSE`, e o de caminho, em `CAMINHOS_PINTADOS`; a tinta de luz ou sombra (`TINTAS_DE_LUZ`) não conta como chão: sem estar lá, ela tapa a trilha e o mato nasce em cima.
- `vizinhanca.ts` e `formas.ts`: a que distância estão a trilha, a água, o mar e a parede, e que chão é aquele ponto. A trilha é medida pelo campo de verdade (`campoDoTerreno`, com a onda e as pedras soltas), não pelo traço.
- `bloco.ts` e `tipos.ts`: a peça em 5 bytes e a lista de tipos. A ordem dos tipos também é o número gravado.
- `mesa.ts`: o mapa como a jogadora poderia conhecer, antes da conta. Tudo o que é secreto sai AQUI: o rio secreto não pode aparecer nem pelo capim que falta.
- `limites.ts`: os limites, o padrão do mapa novo e a força de cada parte.

Regra que não se quebra: nenhuma peça em cima da trilha nem da água, na peça inteira e não só no centro. `beira.test.ts` conta em 200 mapas sorteados. Mudou um número de aparência? Tire foto na mata, no lago e na praia antes de commitar.
