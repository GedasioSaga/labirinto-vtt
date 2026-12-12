# doPainelDosFios

Os pedaços do painel dos fios na tela (`puzzles/fios/PainelDosFios.tsx`), tirados dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `PainelDosFios.tsx` continua sendo a porta: reexporta o que exportava (`BaseDosFios`, `nomeDaPecaDeFio`; quem chama não muda), importa o `fios.css` e guarda o painel que se mexe (o lance previsto, a rajada, o contato, os estalos, o giro, o fio puxado pelo dedo e pelo teclado, e o HTML).

As camadas, de baixo para cima (nenhuma importa o `PainelDosFios.tsx`; a regra vem da porta `../fios`):

- `naTela.ts`: a casa em % do quadro (`px`, `py`, `lugarDaCasa`), a cor de cada fio, a luz da corrente, os lados ligados, o nome de uma peça e a linha e a coluna.
- `desenhos.tsx`: os gradientes de metal, o cano de cobre, cada peça (`DesenhoDoFio`), o fusível e a base fixa (`BaseDosFios`).
- `correnteNaTela.ts`: as linhas de luz da corrente por cor e as pontas soltas.
- `fioPuxado.ts`: a trilha do fio, um passo do fio (recolhe, corta, avança ou é barrado), a vizinha no rumo do dedo e a comparação de dois fios.

O teste: `painelDosFios.caracterizacao.test.tsx` prende o HTML de cada jeito do painel e o que o teclado, o clique e o dedo mandam e tocam (snapshot em `__snapshots__/`; o som é um dublê).
