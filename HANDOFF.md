# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 13/12/2026 05:58.

## Objetivo
O plano `docs/planos/arrumacao-2026-12/PLANO.md` (/goal do dono de 10/12): fases 0 a 3 feitas e publicadas. **Falta 1 dos 5 itens: a suíte completa rodada no fim só com os vermelhos da lista.** Depois, o aceite do dono. A Fase 4 é regra permanente, escrita no `CLAUDE.md` da raiz.

## Estado atual
- **Versões do plano:** 0.6.36 (fases 0 e 1, 11/12 01:00), 0.6.37 (fase 2, 11/12 04:03) e **0.6.38 (fase 3, 13/12 03:41)**, todas com a trava.
- **Código:** nenhum arquivo de lógica acima de 1.000 linhas, nenhum import proibido, regras repetidas só em `client/src/regras/`, 427 itens sem uso apagados.
- **Testes de navegador:** a lista de vermelhos agora vem de uma rodada completa. São 25 linhas: 15 de 7 defeitos antigos do app e 10 de velocidade. Motivos em `docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md`.
- **Trava:** `node scripts/publicar-versao.cjs --so-trava` confere a pasta limpa, a guarda e o teste `client/src/lib/campanhaInteira.idaEVolta.test.ts`.
- **Comando pesado:** `node scripts/pesado.cjs -- <cmd>`.
- **Disco:** 12 GB livres. Conferir antes de trabalho pesado (piso de 8 GB).
- **Windows Update:** reinicia sozinho fora do horário ativo (8h às 2h). Pausar antes de trabalhar de madrugada.

## Próximos passos
0. **Rodar a suíte completa de novo, só quando o dono mandar** (cerca de 2h20): `node scripts/teste-rapido.cjs --nivel 2`. A de 13/12 (03:43 a 05:31) ficou vermelha com 13 falhas fora da lista, já corrigidas nos testes (65268638c e 92b473b68; motivos no E2E-VERMELHOS.md). A repetição de prova foi parada às 05:57 pelo Claude Code, por pouca memória. Antes: fechar o que puder, para sobrar memória. Depois: devolver com `git restore` as provas que ela regrava em `docs/`.
1. Aceite do dono da 0.6.38 (`node ~/.claude/scripts/aceite.js sim|nao`).
2. Sugestão para a 0.6.39, só consertos: "Bugs achados nos testes de navegador" no `PEDIDOS.md`, começando pelo segredo da zona oculta que vaza para o jogador. O conserto está pronto na branch `auto/f-zona-oculta-sem-buraco-3` (32d59fb37).
3. **Para o dono decidir:**
   - as pastas soltas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`;
   - 2 pastas em `.claude/worktrees` que não estão registradas, e 3 worktrees com trabalho fora da main;
   - 82 branches fora da main;
   - `client/src/lib/condicoes/conversao.ts`: pronto e nunca ligado. Ligar ou apagar;
   - 2 recursos nunca ligados que saíram na limpeza: porta que acompanha a parede no Prelúdio, e "Deixar Fácil/Justo/Duro";
   - peças do Meio-Termo lentas para pintar: otimizar as piores ou ter limite por tamanho;
   - a pergunta repetida das alterações ao sair sem salvar.

## Para publicar a próxima
Antes de compilar, rode `node scripts/conferir-repo-publico.cjs` na pasta da release. A 0.6.38 foi barrada só no fim da compilação, por um print regravado em `docs/verification`. O passo a passo é o mesmo: worktree `../labirinto-release`, 3 junções `node_modules` (raiz, client, lobby/nuvem), bump, push da branch e `tmp/rel-0.6.38/orquestra.ps1` como modelo. Apagar as junções antes de `git worktree remove`.

## Critério de pronto
Os 5 itens do fim do `PLANO.md`. Em 13/12 quatro foram mostrados na conversa; falta a suíte completa.

## Evidência
- `node scripts/guarda-do-codigo.cjs` em 13/12 03:12: "0 arquivos de lógica acima de 1000 linhas", "0 imports proibidos", GUARDA OK, exit 0.
- rg das regras duplicadas em 13/12 03:12: nada fora de `client/src/regras/` (exit 1).
- `rtk proxy npx tsc --noEmit` em 13/12 03:15: exit 0, no app e nos testes de navegador.
- `--so-trava` em 13/12 03:15: exit 0. Com `TRAVA_SIMULAR_FALHA=1`: "TRAVA: teste da campanha inteira falhou; nada foi publicado.", exit 1.
- Suíte completa em 12/12, 19:29 a 21:42: 23.587 testes de unidade sem falha; navegador com 832 verdes e 205 vermelhos. Depois da triagem, rodada dos 108 arquivos com vermelho (13/12, 02:26 a 03:06): 332 passaram e 27 falharam, 23 da lista e 4 de velocidade que passaram logo depois, sozinhos.
- v0.6.38: orquestra "03:41:09 R1 FIM exit=0", release no GitHub com `latest.json` 0.6.38, instalador respondendo 200.
