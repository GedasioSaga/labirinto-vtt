# client/src/pixi/bordas: o desenho das bordas vivas

Recebe as peças prontas de `regras/bordas/` e só pinta. A mesma pintura no editor, na jogadora e na imagem exportada.

- `atlasDasBordas.ts`: os desenhos das peças em até 3 folhas de 2048 x 2048, pintados uma vez e divididos por todos. `pegarAtlas()` conta os usos; quem pega tem de `largar`. A sombra curta já vem na célula.
- `desenhoDasBordas.ts`: um conjunto de partículas por bloco e por folha. Só o bloco que mudou é refeito, e o que está fora da vista não se desenha. As partículas são paradas: depois de criar o conjunto é preciso `update()`, senão o Pixi não manda nada para a placa.
- `matoNoTrilho.ts` (28/12/2026): a peça com o meio em cima do leito ou da ponte de um trilho não é desenhada. É só desenho, com os trilhos que aquela tela já tem: a conta das bordas não sabe de trilho, e por isso a falta de uma peça nunca aponta à jogadora uma linha que ela não vê.
- `bordasNoEditor.ts`: assina a store, conta em fatias de até 8 ms (a edição na hora; o mapa que abre, só quando a página folga, com `lib/noOcioso.ts`: o mato é enfeite e não pode atrasar o chão) e responde pela imagem exportada (`pintarAParte`, do mapa já sem segredo). `el.dataset.bordas` diz quantas peças estão na tela: é por ele que os testes de navegador perguntam.

A jogadora usa o mesmo desenho em `player/vista/bordasNaCena.ts`, debaixo da máscara da névoa, com o que veio em `bordasVistas`. Ela não conta nada.
