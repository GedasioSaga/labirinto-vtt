# doDuelo

Os pedaços da regra pura do duelo entre contas (`lib/treino/duelo.ts`), tirados dela na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `duelo.ts` continua sendo a porta: reexporta tudo o que exportava, então quem chama não muda.

- `tipos.ts`: o estado gravado (`DueloGravado`), as jogadas, as recusas, o estado no fio e a `VERSAO_DO_MOTOR_DO_DUELO`.
- `recalculo.ts`: o papel da mira no site. O servidor refaz o dano, o custo, a ação, o selo e o bônus do pedido com as leituras do motor (o cliente não manda número), e confere a área da técnica pelas casas.

Os testes da área continuam ao lado do `duelo.ts` (`duelo*.test.ts`). Nenhum arquivo daqui importa o `duelo.ts` (sem ciclo).
