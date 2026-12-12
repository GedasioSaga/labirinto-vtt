# doMotor

Os pedaços do motor dos puzzles (`puzzles/motor.ts`), tirados dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `motor.ts` continua sendo a porta: reexporta tudo o que exportava (quem chama não muda) e guarda a `agirNoPuzzle` e as jogadas de cada mecânica (camadas, mistura, combinação, giratórias, deslizantes, sombra, espelhos, fios, caixa de música, xadrez, estátuas, bolinha, interruptores e cooperação).

As camadas, de baixo para cima (cada uma só importa as de baixo; nenhuma importa o `motor.ts`):

- `leituras.ts`: o progresso inicial, o que está num encaixe (`postaEm`, só a chave própria), o encaixe cheio, a contagem "2 de 3", o peso e a soma da bandeja, as peças postas e a mesma pessoa.
- `andamento.ts`: o `Andamento` (a cópia que o motor muda), a recusa, o fim (sobe o `rev`), o conferir, o resolver (com o desfecho), o errar (com o castigo), o castigo a cada N e a mochila (a vaga posta, tirar uma unidade, devolver, receber e o id livre).
- `encaixes.ts`: pôr a peça (inteira ou metade), tirar, a bandeja e o "Trocar" da troca de peso.

Puro: sem React, sem rede e sem relógio. Nunca muda o que recebeu; pedido recusado devolve o mesmo progresso, sem subir o `rev`.

Os testes de cada mecânica moram na pasta dela (`../<mecanica>/*.test.ts`). `motor.caracterizacao.test.ts` prende o encaixe de peça, as metades, a troca de peso, a devolução e o castigo (snapshot em `__snapshots__/`).
