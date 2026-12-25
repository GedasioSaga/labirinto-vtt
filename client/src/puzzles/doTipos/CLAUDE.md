# doTipos

Os blocos de tipos e constantes de cada mecânica de puzzle, tirados do `puzzles/tipos.ts` na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` continua sendo a porta: reexporta tudo com `export *` (quem chama não muda) e guarda o núcleo (o puzzle gravado, os encaixes, o desfecho e o castigo, o progresso, as peças desenhadas, a ação, a recusa, o efeito, o contexto do motor e a vista do jogador).

Um arquivo por mecânica: `combinacao`, `giratorias`, `interruptores`, `cooperacao`, `mistura`, `camadas`, `deslizantes`, `sombra`, `bolinha`, `espelhos` (com a `PecaQueFaltaNaVista`, que os interruptores e os fios também usam), `fios`, `caixaDeMusica`, `estatuas`, `xadrez`, `olhares` ("Cada um vê uma parte", 24/12/2026) e `balanca` (25/12/2026).

Regras da pasta:

- Só tipos e constantes, como o `tipos.ts`: do app e do `tipos.ts`, só `import type`. Assim `types/map.ts`, `minigames/tipos.ts`, a rede e as telas dependem daqui sem ciclo em tempo de execução.
- Nenhum arquivo daqui importa valor do `tipos.ts`; entre si, só `import type`.
- Mecânica nova ganha arquivo próprio aqui e uma linha `export *` no `tipos.ts`.
- `tipos.caracterizacao.test.ts` prende os nomes e os valores de todas as constantes que o `tipos.ts` exporta (snapshot em `__snapshots__/`).
