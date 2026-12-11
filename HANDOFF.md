# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 11/12/2026 00:10.

## Objetivo
Cumprir `docs/planos/arrumacao-2026-12/PLANO.md` (/goal do dono de 10/12), fase por fase, partindo da 0.6.35 (aceita). Deixar o programa legível para o Claude: regra num lugar só, arquivos de lógica até 1.000 linhas, teste da campanha inteira travando a publicação.

## Estado atual
- Fase 0 em andamento.
- Disco: 26 GB livres. Apagados `C:/dev/Jogo Magic/target` e o Temp antigo, ambos com ok do dono.
- 20 worktrees velhos removidos, com patches fora do git em `docs/arquivo/worktrees/`. Ficaram 3 com trabalho fora da main: `agent-aad5854a2ce6d4548`, `wf_78f14e41-17a-2` e `wf_d613a259-429-22`.
- 20 branches apagadas, com a lista em `docs/arquivo/branches-apagadas-2026-12-11.txt`. Os 9 stashes viraram patch em `docs/arquivo/stashes/`.
- Pasta principal limpa. Commits: b601b4840, 370abc564, 4f544f7a7, 9ecdceae7, 50f1858b0.
- `docs/REGRAS-DE-TRABALHO.md` virou a fonte única das regras.
- Rodando agora, com 3 agentes em arquivos separados:
  - teste da campanha inteira + trava no `scripts/publicar-versao.cjs`;
  - `scripts/guarda-do-codigo.cjs`;
  - `ARCHITECTURE.md` e os `CLAUDE.md` da raiz e de cada pasta.
- `tsc` passa (exit 0) só com `NODE_OPTIONS=--max-old-space-size=12288`.
- Ainda soltas, para o dono decidir: as pastas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`, e `.claude/worktrees/agent-ac34e3a0d5a4beb5b` e `wf_319c925b-2b1-3`. Nenhuma é worktree registrado. Mais 83 branches fora da main.

## Próximos passos
1. Fechar a Fase 0:
   - PEDIDOS.md vira só a fila aberta, com o histórico em `docs/arquivo/PEDIDOS-2026.md`;
   - receber o teste da campanha e a trava;
   - publicar com a trava.
2. Fase 1: ligar a guarda no publicar; conferir o `ARCHITECTURE.md` e os `CLAUDE.md`.
3. Fase 2: criar a pasta `client/src/regras/` e unificar as cópias listadas no plano; rede tolerante; versão no arquivo salvo.
4. Fase 3: partir os gigantes na ordem do plano.

## Critério de pronto
São os 5 itens do fim do `PLANO.md`. A prova é a saída na conversa de:
- `node scripts/guarda-do-codigo.cjs` (0 e 0);
- o teste da campanha e a trava recusando quando ele falha;
- o `rg` das regras duplicadas;
- `tsc` com exit 0 e a suíte;
- `git status` limpo e a versão publicada.

## Evidência
- `tsc` com 12 GB de memória: exit 0 em 11/12. Sem o limite, exit 134 (falta de memória).
- `df` em 11/12 00:00: C: com 26 GB livres.
- `git worktree list`: main mais os 3 que ficaram. `git stash list`: vazio.
