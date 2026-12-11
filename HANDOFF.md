# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 11/12/2026 04:06.

## Objetivo
Cumprir `docs/planos/arrumacao-2026-12/PLANO.md` (/goal do dono de 10/12), fase por fase, partindo da 0.6.35 (aceita). O programa tem de ficar legível para o Claude:
- regra num lugar só;
- arquivos de lógica com até 1.000 linhas;
- o teste da campanha inteira travando a publicação.

## Estado atual
- **Fases 0 e 1 FEITAS.** v0.6.36 PUBLICADA em 11/12 01:00.
- **Fase 2 FEITA.** v0.6.37 PUBLICADA em 11/12 04:03, com a trava. O que entrou:
  - pasta `client/src/regras/` (alcance, congelado, ajudante, veículo, camadas e batalha);
  - rede tolerante em `lib/fio/`;
  - gravação com versão e aviso de "só leitura";
  - névoa, donos e notas no `adventure.json`;
  - batalha no Recuperar.

  O `rg` das regras duplicadas não acha nada fora de `regras/`.
- **Fase 3 em andamento**: workflow wf_a08590b1-1f8, com 3 faixas. A, rede/mestre/Rust: hostSession saindo para `net/sessao`. B, jogador/mapa: PixiCanvas com 5.603 linhas. C, stores/batalha/telas: mapStore em `stores/mapa`. No fim vêm os muros, a fachada tela->net. Os comandos pesados passam por `node scripts/pesado.cjs -- <cmd>`.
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
1. Esperar o workflow wf_a08590b1-1f8. Se parar, retomar com `resumeFromRunId`; o script está na pasta de workflows da sessão.
2. Arquivo que sobrar acima de 1000 linhas vai para uma nova rodada. Depois:
   - `node scripts/guarda-do-codigo.cjs --atualizar-base`, até dar 0 e 0;
   - lista dos e2e vermelhos (`client/e2e/vermelhas-conhecidas.json`) e código morto;
   - a suíte, uma vez.
3. Publicar a versão final pelo caminho de sempre:
   - worktree `../labirinto-release`;
   - bump (`tmp/rel-0.6.37/bump.cjs`, trocando o número);
   - `git push -u origin release/X`;
   - `node scripts/pesado.cjs -- powershell -File tmp/rel-X/orquestra.ps1`.

   Se precisar rodar de novo: `git checkout -- desktop/src-tauri/Cargo.toml`. O print de `docs/verification` não pode mudar (regra 12.12).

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
- rg das regras duplicadas em 11/12 01:05: "linhas fora de client/src/regras: 0".
- v0.6.37: orquestra "04:03:13 R1 FIM exit=0", log "trava: passou", gh release v0.6.37 com latest.json 0.6.37.
