# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 11/12/2026 00:32.

## Objetivo
Cumprir `docs/planos/arrumacao-2026-12/PLANO.md` (/goal do dono de 10/12), fase por fase, partindo da 0.6.35 (aceita). O programa tem de ficar legível para o Claude:
- regra num lugar só;
- arquivos de lógica com até 1.000 linhas;
- o teste da campanha inteira travando a publicação.

## Estado atual
- **Fases 0 e 1 FEITAS** (commits c3d9d92f1 a a3fd91a4c). **v0.6.36 PUBLICADA** em 11/12 01:00 com a trava (worktree de release já limpo). Fase 2 em andamento: batalha feita (5b837f294, 88128b84e); regras/ do núcleo rodando.
- **Trava**: `node scripts/publicar-versao.cjs --so-trava` confere a pasta limpa, depois a guarda do código, depois o teste `client/src/lib/campanhaInteira.idaEVolta.test.ts`.
- **Guarda** (`scripts/guarda-do-codigo.cjs`, com config e base no mesmo lugar):
  - 86 arquivos acima de 1000 linhas;
  - 90 imports proibidos, todos de tela importando `net/`;
  - a linha de base só desce.
- **Docs**:
  - `ARCHITECTURE.md`;
  - `CLAUDE.md` na raiz e em net, player, pixi, stores, lib/batalha e components/batalha;
  - `docs/REGRAS-DE-TRABALHO.md`;
  - PEDIDOS virou uma fila de cerca de 200 linhas.
- **Mapa da Fase 2**: `docs/planos/arrumacao-2026-12/FASE-2-MAPA.md`. Diz onde cada regra está copiada, os riscos e a ordem.
- **Para o dono decidir**:
  - pastas soltas `../labirinto-backup`, `-f6`, `-mesas`, `-mt8`;
  - 2 pastas em `.claude/worktrees` que não estão registradas;
  - 3 worktrees com trabalho fora da main;
  - 82 branches fora da main.

## Próximos passos
1. Publicar: worktree `../labirinto-release` + bump (tmp/rel-0.6.36/bump.cjs) + `git branch --set-upstream-to` + orquestra.ps1; antes de rodar de novo, `git checkout -- desktop/src-tauri/Cargo.toml` (o build muda o fim de linha).
2. Fase 2, na ordem do FASE-2-MAPA:
   1. alcance;
   2. congelado;
   3. camada oculta (só PlayerView);
   4. ajudante;
   5. veículo;
   6. batalha (selos e reação `por`).

   Depois: rede tolerante, versão no salvo e o que está no localStorage passando para arquivo.
3. Fase 3: partir os gigantes e zerar os 90 imports tela->net.

## Critério de pronto
São os 5 itens do fim do `PLANO.md`, mostrados na conversa:
- guarda com 0 e 0;
- teste da campanha passando e a trava recusando quando ele falha (já mostrado em 11/12 00:31);
- `rg` das regras duplicadas só dentro de `regras/`;
- `tsc` com exit 0 e a suíte;
- `git status` limpo e a versão final publicada.

## Evidência
- `node scripts/publicar-versao.cjs --so-trava` em 11/12 00:31: GUARDA OK, 1 teste passou, "trava: passou", exit=0.
- `TRAVA_SIMULAR_FALHA=1 node scripts/publicar-versao.cjs --so-trava`: "TRAVA: teste da campanha inteira falhou; nada foi publicado.", exit=1.
- `tsc` com `NODE_OPTIONS=--max-old-space-size=12288`: exit 0, rodado pelo agente da trava depois dos commits.
