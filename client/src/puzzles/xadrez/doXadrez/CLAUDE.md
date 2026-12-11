# doXadrez

Os pedaços do xadrez com regras (`puzzles/xadrez/xadrez.ts`), tirados dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `xadrez.ts` continua sendo a porta: reexporta tudo o que exportava (quem chama não muda) e guarda os nomes das peças, a leitura do `futuro`, a conferência da posição (curta, longa e o selo), o jogo no progresso e os textos e a vista.

As camadas, de baixo para cima (cada uma só importa as de baixo; nenhuma importa o `xadrez.ts`):

- `constantes.ts`: os tetos da ficha, os tetos da busca em trabalho (não relógio) e a versão do selo. Mudou a busca ou um teto, sobe o `VERSAO_DA_BUSCA` à mão.
- `tabuleiro.ts`: o tabuleiro em números (`Tab`), montar e desmontar, os destinos, o xeque, o lance aplicado e os lances legais das brancas, das pretas e das sentinelas.
- `busca.ts`: o mate forçado (`forcaMate`, a resposta das pretas que mais adia), o caminho nas marcas e as memórias por posição. O trabalho da última busca sai por `trabalhoDaUltimaBusca()`.

Os testes continuam ao lado do `xadrez.ts` (`xadrez.test.ts`) e a jornada em `client/e2e/task-jornada-xadrez.spec.ts`. A busca é determinística: a mesma posição dá a mesma resposta em qualquer máquina (o host e o editor nunca discordam).
