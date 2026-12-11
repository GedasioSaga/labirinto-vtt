# daCobertura

As tabelas do registro de cobertura do robô (`lib/treino/coberturaDoRobo.ts`), tiradas dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `coberturaDoRobo.ts` virou o índice: reexporta cada tabela e monta a `TABELAS_DA_COBERTURA`. Quem chama continua importando de lá.

- `base.ts`: o tipo `Cobertura`, os atalhos (`MOTOR`, `SEMPRE`, `pelaOpcao`, `pula`, `NO_MAPA`), os motivos que se repetem e os pulos do robô (`PULOS_DO_ROBO`).
- `pecas.ts`: as peças da técnica (famílias, Imbuir, Devolve, fórmula, lado do efeito, Acumulador).
- `efeitos.ts`: os efeitos da mecânica (efeitos, reviver, condição posta, usos, formas do alvo, tipos do golpe).
- `condicoes.ts`: as condições (peças, bloqueios, opções, contas da vez, agarra, saídas, mantida, selos com regra).
- `respostasESelos.ts`: respostas, perguntas, marca e selos da técnica.
- `formas.ts`: a peça Forma (ligações, mod, status).
- `esperta.ts`: as leituras da Estratégia Esperta.
- `itens.ts`: itens e armas.
- `pedidos.ts`: os pedidos à batalha (ação, invocação, respostas da marca, saídas da reação).
- `lojaEMesa.ts`: as funções da store da batalha e as capacidades da mesa (andar, mover, muralha, salto, armadilha, Achar).
- `caracterizacao.test.ts`: os nomes exportados e o hash dos valores, gravados antes de partir.

Tabela nova: na pasta do assunto, exportada aqui, reexportada e posta na `TABELAS_DA_COBERTURA` do `coberturaDoRobo.ts` (o `coberturaDoRobo.test.ts` cobra). Só tipos de fora: nenhum import de valor de outra pasta (o Worker não ganha nada no pacote).
