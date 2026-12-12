# doFios

Os pedaços da regra dos fios e conexões (`puzzles/fios/fios.ts`), tirados dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `fios.ts` continua sendo a porta: reexporta tudo o que exportava (quem chama não muda) e guarda os nomes, a leitura do `futuro`, o começo, o progresso e a regra do host, o fusível que falta, a vista e o que a tela prevê, e os textos do mestre.

As camadas, de baixo para cima (cada uma só importa as de baixo; nenhuma importa o `fios.ts`):

- `grade.ts`: o `SEM_COR`, o teto das lembranças, o que cabe numa placa de cada lado, as saídas de cada forma no giro, a vizinha de cada lado, a distância e o embaralho.
- `corrente.ts`: a corrente do modo girar (`energiaDaPlaca`: redes, fontes, curto entre cores, lâmpadas acesas) e o `todasAcesas`.
- `pares.ts`: os pares do modo pares, os terminais sem par, o estado da placa e a conferência de um fio (`conferirCaminho`).
- `placa.ts`: a placa de fábrica, a gerada pela semente (em cache) e a montada, e o fusível que falta cravado no giro do resolvido.
- `buscaDosPares.ts`: a busca da solução dos pares na placa montada (em profundidade, com poda e teto de passos; em cache).

Puro: sem React, sem rede. A tela calcula a corrente e os fios com a mesma regra do host.

Os testes: `../fios.test.ts` (a regra pelo motor e a vista no fio) e `fios.caracterizacao.test.ts` (o que cada função da porta devolve, com snapshot em `__snapshots__/`; a varredura das placas geradas vira resumo FNV-1a).
