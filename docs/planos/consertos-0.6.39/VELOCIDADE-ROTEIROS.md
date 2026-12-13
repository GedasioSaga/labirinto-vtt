F4, etapa 2: roteiros escritos. Nada medido, nenhum commit, `client/src` e `client/e2e` intocados. `node --check` passou nos 9 .cjs. O `.ts` editado não passou por tsc. Nenhum roteiro de medição rodou ainda, com ou sem navegador: espere ajuste na primeira rodada.

**BLOQUEIO: disco em 6,9 GB livres (era 7,2 às 11:44, com a suíte rodando).** O passo 1 se recusa a construir abaixo de 8 GB.

**Arquivos**
- Novos, em `C:\dev\labirinto\client\desempenho\acoes\`: `comum.cjs`, `preparar.cjs`, `pagina.cjs`, `mesa.cjs`, `acoes.cjs`, `perfil.cjs`, `medir-acoes.cjs`, `recorte-puro.cjs`.
- Editados:
  - `C:\dev\labirinto\scripts\medir-desempenho.cjs`: opção `--sem-zonas`. Não combine com as metas F9, que cobram o cenário de zona.
  - `C:\dev\labirinto\client\desempenho\mapa-grande.spec.ts`: `--sem-zonas` e os textos atuais da mesa online, que estavam quebrados.
  - `C:\dev\labirinto\docs\desempenho\README.md`: seção curta de uso.

**Já rodei (leve):** a cópia dos 5 mapas para `%TEMP%\labirinto-desempenho\mapas\p<paredes>` (17 MB). O SHA256 da origem está em `mapas\origem.json`, fora do repo. Conferi só por contagem se cada mapa tem o que a ação pede.

**Ordem dos comandos** (da raiz; prefixo `node scripts/pesado.cjs -- node client/desempenho/acoes/`). Tempos estimados, não medidos, com os dois lados; com `--lados antes`, metade.
1. `preparar.cjs --builds --lados antes`: 3 a 5 min. Depois dos consertos, o mesmo com `--lados depois`.
2. Fumaça: `medir-acoes.cjs --acao andar --mapas 124 --lados antes --pares 1`: ~2 min. Apague o `andar-124.base.json` que ela grava.
3. `recorte-puro.cjs` (5 mapas): 3 a 6 min
4. `medir-acoes.cjs --acao andar` (1321, 240): ~18 min
5. `... --acao arrastar` (parede e sala; 1321, 442): ~16 min
6. `... --acao chao` (1321, 124): ~10 min
7. `... --acao abrir` (5 mapas): ~15 min
8. `... --acao trocar` (1321 e 152): ~9 min
9. `... --acao jogador` (1321, 124): ~12 min
10. `... --acao objetos` (240, 152): ~14 min
11. `... --acao camera` (1321, 240): ~12 min

Total: ~1h50 com os dois lados. `--perfil` soma as 15 funções mais caras, numa rodada à parte.

**Como usar**
- Agora: 3 a 11 com `--lados antes`, para escolher as 3 piores (grava `.base.json`). Depois dos consertos: só as escolhidas, com os dois lados.
- São 5 rodadas por lado, mais 1 descartada, alternando A, B. Com 5 amostras, o p95 é a pior delas.
- O "antes" padrão é 4f087afb4. Se a F1 mudar o recorte, use `--antes <commit logo antes da F4>`: senão a comparação mistura as duas frentes e a igualdade acusa diferença esperada.
- Os roteiros param se a CPU estiver acima de 20%, ou se `client/src` ou o commit mudou desde o build do lado "depois".

**O que não cobri**
- "Objetos prontos" não tem gancho em nenhum dos builds. Uso a última textura de bytes enviada à placa, que inclui chão pintado.
- O tempo por recorte não sai separado no navegador; vem do `recorte-puro.cjs`.
- Trocar de cena é pela store (`switchScene`), não por clique. Passo de jogador é por mensagem; só 1 dos 4 tem tela.
- O mapa de 240 não tem sala que dê para arrastar; por isso parede e sala usam o de 442.
- Se o mouse não pegar a peça, o arrasto vai pela store, e o JSON diz (`parede_pelo`, `sala_pelo`, `chao_pelo`).
- É Chromium sem janela, não o WebView2 do app. Imagens da mídia global não carregam, igual nos dois lados.

**Fato para a escolha:** o mapa de 1.321 tem visão de 25 casas e 720 paredes ao alcance de uma ficha; nos outros quatro são de 6 a 12. A lentidão de andar deve se concentrar nele (hipótese; o passo 3 confirma).
