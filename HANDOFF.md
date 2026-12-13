# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 12/12/2026 21:45.

## Objetivo
Cumprir `docs/planos/arrumacao-2026-12/PLANO.md` (/goal do dono de 10/12), fase por fase, partindo da 0.6.35 (aceita). O programa tem de ficar legível para o Claude:
- regra num lugar só;
- arquivos de lógica com até 1.000 linhas;
- o teste da campanha inteira travando a publicação.

## Estado atual
- **Fases 0 e 1 FEITAS.** v0.6.36 PUBLICADA em 11/12 01:00.
- **Fase 2 FEITA.** v0.6.37 PUBLICADA em 11/12 04:03, com a trava. Regras em `client/src/regras/`, rede tolerante em `lib/fio/`, gravação com versão, mesa no `adventure.json`, batalha no Recuperar.
- **Fase 3: gigantes partidos.** Workflow wf_a08590b1-1f8, 48 agentes, 0 erros. A guarda dá 0 e 0, e a base foi zerada (6e80f73). As telas falam com a rede por `client/src/servicos/` e `client/src/tipos/rede.ts`.
- **Fim da Fase 3**:
  - Documentos: FEITOS (ab0492e0b, 9e5cf9a22, 79fe2f9ba, 359970609 e 7910652c7).
  - Código morto: FEITO, 427 itens em 5 grupos, até a1046c079.
  - E2E da lista antiga: FEITO, de 147 para 6 (`docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md`, 7e31e7808).
  - Suíte completa em 12/12 21:42: unidade toda verde (23.587); navegador com 205 vermelhos, 199 fora da lista.
  - RODANDO: triagem dos 199, workflow wf_63fbe3dc-b36, na sessão 8e7ff01e. Os erros estão em `tmp/triagem/falhas.json`.
- **Trava**: `node scripts/publicar-versao.cjs --so-trava` confere, nesta ordem, a pasta limpa, a guarda e o teste `client/src/lib/campanhaInteira.idaEVolta.test.ts`.
- **Comando pesado**: `node scripts/pesado.cjs -- <cmd>`. O dono vivo segura a trava por até 3 h, porque o notebook entra em espera com a tampa fechada.
- **Disco**: 16 GB livres em 12/12 14:46. O Windows Update comeu espaço em 11/12.
- **Windows Update**: reinicia sozinho fora do horário ativo (8h às 2h). Trabalho de madrugada pode cair de novo se o dono não pausar as atualizações.
- **GitHub**: main enviada em 12/12 14:49 (b596e17d8).
- **Para o dono decidir**:
  - as pastas soltas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`;
  - 2 pastas em `.claude/worktrees` que não estão registradas;
  - 3 worktrees com trabalho fora da main;
  - 82 branches fora da main.

## Próximos passos
1. Esperar o wf_63fbe3dc-b36. Na mesma sessão, retomar com `resumeFromRunId`. Em sessão nova, conferir `git log -- client/e2e` e lançar só o que falta.
2. Defeito do app que veio da arrumação: consertado antes de publicar. Defeito antigo: fila do PEDIDOS e `client/e2e/vermelhas-conhecidas.json`.
3. Rodar de novo os que falharam (ou a suíte inteira, se `client/src` mudou), atualizar `E2E-VERMELHOS.md` e mostrar a lista ao dono. Repetir guarda, rg, tsc e a trava.
4. Publicar a 0.6.38 pelo caminho de sempre e conferir antes que há disco:
   - worktree `../labirinto-release`, com as junções node_modules;
   - bump (copiar `tmp/rel-0.6.37/bump.cjs` e trocar o número);
   - `git push -u origin release/0.6.38`;
   - `node scripts/pesado.cjs -- powershell -File tmp/rel-0.6.38/orquestra.ps1`.

   Se precisar rodar de novo: `git checkout -- desktop/src-tauri/Cargo.toml`. O print de `docs/verification` não pode mudar (regra 12.12). Depois de publicar, apagar as junções antes de `git worktree remove`.

## Critério de pronto
São os 5 itens do fim do `PLANO.md`, mostrados na conversa:
- guarda com 0 e 0 (já mostrado em 12/12 01:55);
- teste da campanha passando e a trava recusando quando ele falha (já mostrado em 11/12 00:31);
- `rg` das regras duplicadas só dentro de `regras/` (já mostrado em 12/12 01:57);
- `tsc` com exit 0 e a suíte;
- `git status` limpo e a versão final publicada.

## Evidência
- `node scripts/guarda-do-codigo.cjs` em 12/12 01:55: "0 arquivos de lógica acima de 1000 linhas", "0 imports proibidos", GUARDA OK, exit=0.
- rg das regras duplicadas em 12/12 01:57: "linhas fora de client/src/regras: 0".
- `node scripts/publicar-versao.cjs --so-trava` em 11/12 00:31: exit=0. Com `TRAVA_SIMULAR_FALHA=1`: "TRAVA: teste da campanha inteira falhou; nada foi publicado.", exit=1.
- v0.6.37: orquestra "04:03:13 R1 FIM exit=0", gh release v0.6.37 com latest.json 0.6.37.
- O workflow da Fase 3 devolveu tsc exit 0 e a campanha verde no fim de cada faixa e dos muros. O grafo de import das 6 páginas não mudou.
