# HANDOFF (curto; o de antes está em `docs/arquivo/HANDOFF-ate-27-12-2026.md`)

Atualizado em 28/12/2026 04:35 (hora do `date`).

## Objetivo
Goal do dono de 27/12/2026, 16:00: todo item de "O que falta no Labirinto" na `FILA.md` como "feito" ou "bloqueado", o último teste curto da main verde e a flecha de bugs com 2 rodadas sem achado novo. A cada 5 novidades pode sair uma versão. As regras estão em `docs/REGRAS-DE-TRABALHO.md`, no começo de "Onde e como gravar".

## Estado atual
- **0.6.67 PUBLICADA em 28/12 às 00:54** (ramo `release/0.6.67`). Antes: 0.6.65 (27/12, 19:16) e 0.6.66 (27/12, 22:15). A **0.6.68** sai do ramo `release/0.6.68`, sobre `19dac9525`: animações à escolha, gente na rua, prédio por fora, bingo, areia no mar, fundo que se mexe, registro da batalha e consertos.
- **Main protegida:** só pull request com o job "curto" verde e o ramo em dia. PR 1 a 35 entraram até 28/12, 04:15.
- **Fila, mapa e defeitos:** `FILA.md`, `MAPA.md` e `BUGS.md` na pasta principal, fora do git. A fila sai de `~/jogos/flechas/fila.json` por `node ~/jogos/flechas/fila.cjs`, que também refaz a página que o dono acompanha.
- **Ferramentas das flechas** em `~/jogos/flechas/`: `abrir.sh` (árvore do item), `mandar.sh` (envia e espera o teste curto), `pedir.sh` (abre o pull request), `juntar.sh` (só quem conduz), `fechar.sh`, `vitrine.sh` (árvore só para olhar na tela), `REGRAS.md` e `TELA.md` (o que todo agente lê). Roteiros dos workflows em `tmp/flechas/` (`item.js`, `bugs.js`, `mapear.js`).
- **Trabalho solto antigo** da pasta principal: guardado no ramo local `guarda/pasta-principal-2712` e num stash. Nunca enviar ao GitHub.

## Próximos passos
1. Ler `FILA.md`: o que está "em andamento" tem árvore em `C:/dev/lab/<nome>`; workflow que caiu retoma do que está gravado no ramo.
2. Manter até 5 itens em obra; dois itens no mesmo arquivo, um depois do outro.
3. Cada item que entra na main vai para a conferência na tela, uma por vez, até 10 minutos.
4. Fila vazia: rodadas da flecha de bugs (`tmp/flechas/bugs.js`) até duas sem achado novo.
5. Publicar: ramo `release/<versão>` em `C:/dev/labirinto-fecho`, `subir-versao.cjs`, enviar com `-u`, cancelar a rodada grande que o envio dispara, `publicar-versao.cjs --publicar --com-google --notas` pela fila `vez.cjs build` com `NODE_OPTIONS=--max-old-space-size=12288`, baixar de volta e conferir a assinatura (`conferir-assinatura.cjs`).

## Critério de pronto
- Nenhuma linha viva da `FILA.md` fora de "feito" ou "bloqueado" (com o motivo).
- `bash ~/jogos/flechas/main-verde.sh` mostra `success` no último commit da main.
- `FILA.md` registra duas rodadas seguidas da flecha de bugs sem achado novo.

## Evidência
- Teste grande de código no commit `19dac9525`: só 2 retratos vencidos pelo ícone novo do pincel Zona, refeitos em seguida (rodada 52244095788 do GitHub).
- Instalador da 0.6.67 baixado de volta: 50.135.503 bytes, assinatura válida, `latest.json` em 0.6.67; site do Lobby responde 302 (pede o login).
- Conferência na tela da 0.6.68: folhas em `tmp/tela/pre-0668*` (fora do git).

## Cuidados
- **Memória do PC:** cada `tsc` local inchava o arquivo de memória do Windows em uns 11 GB. A fila `vez.cjs` recusa `tsc`; os tipos rodam no GitHub. Piso de 8 GB livres no disco.
- O pull request é público e os jogadores podem ler: segredo que ainda vaza não vai escrito lá.
- Antes de `git worktree remove`, tirar as junções `node_modules` (o `fechar.sh` faz).
