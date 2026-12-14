# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 14/12/2026 07:40.

## Objetivo
Dois trabalhos em paralelo:

1. **/goal "Nenhuma noite se perde"** (literal no topo de `PEDIDOS.md`): provar a 0.6.39 por cliques, voltar no tempo, pontos no Drive, erros em arquivo, tela inteira de 51 para até 18, medidas. **Cumprido em 14/12 às 06h17:** os 6 itens foram mostrados e a 0.6.40 foi montada. **Publicada em 14/12 às 07h38**, depois do "Pode publicar o 0.6.40" do dono (07h26).
2. **Mapa novo** (pedido de 13/12 às 23h27, literal fora do repo, no `PEDIDO.md` da pasta do mapa em `~/jogos/`): arte em Opus max com o conselho, no máximo 3 testes ao todo. Ideia que não seja objeto nem textura só vai para `IDEIAS.md` de lá, e ele só recebe a lista quando perguntar. Repo público: nada do mapa nem dos segredos dele aqui.

## Estado atual

| Item do goal | Situação em 14/12 às 06h18 |
|---|---|
| 1. 0.6.39 por cliques | **Feito**: 7 de 7 (`tmp/noite-0640/provas/quatro.cjs`) |
| 2. Voltar no tempo | **Feito**: 7 de 7 por cliques às 03h24 no app empacotado do código final (`aeb4edf02`), volta em 5,5 s, já com os consertos da revisão de perda de dados |
| 3. Pontos no Drive | **Feito**: `302f7dfc2`, 12 testes com o Drive simulado |
| 4. Erros em arquivo | **Feito**: `8da423dd9`. Provocados no app empacotado, na janela do mestre e na da batalha (`provas/erro.cjs`) |
| 5. Tela inteira | **Feito**: `379f9f75f` e `73294f0c2`. De 18 (51 no começo) para 0 em 140 passos |
| 6. Medidas | **Feito** na 0.6.40, às 03h26 (tabela na Evidência) |
| Suíte completa | **Verde** às 06h01, no código final: nenhuma falha nova |
| 0.6.40 no ar | **Publicada** às 07h38: instalador no GitHub e site do Lobby. Branch `release/0.6.40` (`beee8c78c`) enviada; worktree removido |

- **Plano do goal:** `docs/planos/nenhuma-noite-se-perde/PLANO.md` (decisões, contrato Rust/TypeScript, ondas) e os três detalhes ao lado.
- **App de prova:** `tmp/noite-0640/` (cópia da campanha em `%APPDATA%\com.labirinto.noite`, sem a pasta `nuvem` de propósito). `montar-app.sh <código> <id> <nome> <saída>` monta sem Google e com outro identificador. O driver fica em `provas/comum.cjs`.
- **0.6.39 publicada em 13/12 às 22:26, com a trava.** A suíte completa dela fechou: ver Evidência.
- **Vermelhos aceitos:** 7, todos do Meio-Termo lento para pintar (`client/e2e/vermelhas-conhecidas.json`; motivos em `docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md`).
- **Cópia da campanha:** `Documentos\Labirinto-copias\2026-12-13-antes-da-0.6.39`.
- **Disco:** piso de 8 GB antes de trabalho pesado (15 GB livres às 01h38).
- **Windows Update:** reinicia sozinho fora do horário ativo (8h às 2h). Se cair, retome por este arquivo.

## Próximos passos
1. **Do dono, agora que a 0.6.40 saiu:** aceitar a atualização no programa e pedir aos jogadores que recarreguem a página (F5). As notas dizem isso.
2. O atualizador não volta de versão sozinho. Se a 0.6.40 falhar numa noite de jogo, o caminho é instalar a 0.6.39 por cima, pela página de versões do GitHub; ainda não foi provado que ela abre a campanha salva na 0.6.40 (é o item 1 da próxima direção).
3. Mapa novo: o `ESTADO.md` da pasta dele diz onde parou. As peças dele entram no catálogo na 0.6.41, separadas da 0.6.40.
4. Próxima direção pelo conselho: `docs/planos/nenhuma-noite-se-perde/PROXIMA-DIRECAO.md`, com o texto do /goal pronto. Nada começou; espera o dono colar.
5. Do dono, sem travar: o roteiro de 20 min (`docs/planos/consertos-0.6.39/ROTEIRO.md`), ligar o Drive e marcar a mesa. Aceite com `node ~/.claude/scripts/aceite.js sim|nao [--refez] [nota]`.
6. **Para o dono decidir:**
   - as pastas soltas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`;
   - 2 pastas em `.claude/worktrees` que não estão registradas, e 3 worktrees com trabalho fora da main;
   - 82 branches fora da main (as da zona oculta foram refeitas na main, e as antigas seguem guardadas);
   - `client/src/lib/condicoes/conversao.ts`: pronto e nunca ligado. Ligar ou apagar;
   - 2 recursos nunca ligados que saíram na limpeza: porta que acompanha a parede no Prelúdio, e "Deixar Fácil/Justo/Duro";
   - peças do Meio-Termo lentas para pintar: otimizar as piores ou ter limite por tamanho;
   - a pergunta repetida das alterações ao sair sem salvar;
   - atributo exato de NPC nos dados 3D, terreno alto e porta secreta: suspeitas da auditoria (`VAZAMENTOS.md`).

## Achados pequenos, sem conserto ainda
- Tela do jogador a 1280 px, com 1 combatente visível: "Registro" e "vez fora da sua vista" passam da borda do cartão da luta.
- Lista de cenas do mestre: com a linha no topo da lista, a barrinha de atalhos dela cobre o nome, e o clique cai em "Recado".
- `girassol` aparece duas vezes no pacote de animações (2 avisos no console do mestre).
- O Pixi avisa `[BindGroup] a 'textureSource' was destroyed while still bound to a shader` dezenas de vezes ao salvar e trocar de cena. Já existia antes; o arquivo de erros só o deixou à vista.
- **Memória do Windows sobe na luta, cada vez menos:** em 30 min o programa inteiro foi de 1.536 para 2.060 MB. Do minuto 2 ao 12 foram 26 MB por minuto; do 12 ao 22, 17; do 22 ao 29, 13. A parte do JavaScript fica parada (78 para 82 MB). O roteiro passa a vez e gira o zoom sem parar, com 1,5 s de pausa, ritmo que nenhuma mesa tem. Antes de consertar, falta medir o app parado, em ritmo de gente e por processo.
- Salvar o mapa em outra pasta não leva a imagem de item que está dentro de baú nem a figura própria dos desafios (`client/src/lib/midiaDaPasta.ts:105`). Visto só no código.
- Voltar no tempo: escolher a data do último Salvar, sem nada mudado, reinicia à toa (não perde nada). Sons e regras do campo mudados menos de 0,4 s antes do reinício não entram. Um mapa apagado que nenhum ponto viu fica 7 dias na lixeira da pasta, mas nenhuma tela o traz de volta.

## Limites aceitos na 0.6.39
- O vulto chega ao jogador com o mesmo código interno que a ficha tinha à luz.
- O chão que termina dentro da zona oculta mostra a ponta dele.
- O que o mestre mudar em outro andar entre uma sessão e outra aparece na aba quando a mesa reabre.
- Na luta, aliado do mesmo lado aparece inteiro mesmo longe no escuro (de propósito).

## Para publicar a próxima
Antes de compilar, `node scripts/conferir-repo-publico.cjs`. Depois: worktree `../labirinto-release`, 3 junções `node_modules` (raiz, client, lobby/nuvem), bump, push da branch e `tmp/rel-0.6.39/orquestra.ps1` como modelo. Apagar as junções antes de `git worktree remove`.

Suíte completa: `node scripts/teste-rapido.cjs --nivel 2` (2h20; `--so vitest` repete só a unidade, 35 min). Ela regrava imagens em `docs/`: devolver com `git restore`. Não editar `client/src` nem varrer o disco (`du`) enquanto a etapa do navegador roda. Um spec sozinho precisa de `LAB_NAVEGADOR` apontando para o `chrome.exe` do `chromium-1243`.

## Critério de pronto
Os 6 itens do /goal com a saída mostrada na conversa, a 0.6.40 montada sem publicar, e o mapa novo aberto e conferido no programa.

## Evidência
- **0.6.40 publicada, 14/12 07:28 a 07:38** (`tmp/rel-0.6.40/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual)", "assinatura do setup confere com a chave pública do app", "nada bloqueia", "release v0.6.40 publicada com latest.json". Conferido por fora às 07h40: o `latest.json` público diz 0.6.40 e o instalador baixado do GitHub é igual ao compilado (34.608.131 bytes, SHA-256 começando em `5ab1862a`). O site do Lobby respondeu 200, mas na tela de entrada: a versão dele só foi vista no registro do envio.
- **0.6.40 montada, 14/12 06:04 a 06:17** (`tmp/rel-0.6.40/montar-r1.log`): "assinatura do setup confere com a chave pública do app", "nada bloqueia", "sem --publicar: nada foi enviado (nem Cloudflare, nem GitHub)". `Labirinto_0.6.40_x64-setup.exe` com 34.606.177 bytes, SHA-256 começando em `64E35DB5`, e `latest.json` na versão 0.6.40. O GitHub seguia com a v0.6.39 como última, e sem branch nem tag da 0.6.40.
- **Trava de publicar, 14/12 06:04** (`--so-trava` na branch da 0.6.40): guarda OK, 0 arquivos acima de 1.000 linhas, 0 imports proibidos; campanha inteira 4 de 4.
- **Suíte completa da 0.6.40, 14/12 03:26 a 06:01** (`tmp/triagem/suite-0640-completa.log`, código `aeb4edf02`): tipos 0 erros; unidade 23.749 testes e 0 falhas; navegador 911 passaram e 0 caíram; tempo 124 passaram e 7 caíram, as 7 conhecidas; desempenho 210. As 248 provas que ela regravou em `docs/` foram devolvidas.
- **Voltar no tempo por cliques, 14/12 03:24** (app empacotado de `aeb4edf02`, 72 arquivos da cópia; `tmp/noite-0640/voltar-final.log`): 7 de 7. Apagar sala e mudar Força de 46 para 47, salvar, fechar, reabrir, voltar em 5,5 s: 72 arquivos por hash, 0 diferentes; "ponto antes-de-restaurar com os 2 arquivos mudados, iguais aos do Salvar"; "Pontos: 10, 18.3 MB no disco (teto 500); só arquivos .json".
- **Medidas da 0.6.40, 14/12 03:26** (`tmp/noite-0640/medidas-040.log`): trocar de cena 274 ms na primeira ida, 164 ms nas seguintes e 185 ms na volta (maior trava 162 ms); passar a vez 169 ms, pior 210; quadro p95 na luta 17 ms e nenhuma trava de 200 ms; 5 entradas juntas, 1,3 a 1,4 s cada, maior trava do mestre 59 ms.
- **Memória em 30 min, 14/12 02:47 a 03:17** (`tmp/noite-0640/memoria-30min.log`): mestre 78,1 para 82,1 MB, jogador 33,6 para 34,8 MB, programa inteiro no Windows 1.536 para 2.060 MB.
- **Consertos da revisão da volta:** Rust `cargo test --lib pontos` 74 passaram; tela 414 de 414 em 56 arquivos; `src/net/nuvem` 79 de 79.
- **Salvar do maior mapa, 14/12 02:15** (1.321 paredes, 1,4 MB, 10 vezes): 0.6.39 mediana 466 ms e pior 507 ms; 0.6.40 com o ponto mediana 447 ms e pior 540 ms. 12 pontos em 20 MB.
- **Erros em arquivo, 14/12 02:12:** `2026-12-14 02:12:44 | 0.6.40 | main | erro | TypeError: prova do item 4: erro provocado` e `2026-12-14 02:12:50 | 0.6.40 | batalha | erro | RangeError: …` em `%APPDATA%\com.labirinto.noite40\erros\erros.log`.
- **Tela inteira, 14/12:** `"depois":{"token.move.accepted":140,"patch":243,"token.move.rejected":29}`, 0 telas cheias. Área da rede: 2.555 testes passaram.
- **Pontos no Drive, 14/12 01:42:** `cargo test --lib pontos::no_drive`: 12 passaram, 0 falharam.
- **Item 1, 14/12 01:13:** 7 de 7 no app da 0.6.39 sobre a cópia. Ida pelo pino 1,2 s e volta 0,7 s; janela nativa abriu em 0,4 s e a vez mudou em 0,3 s; F5 devolveu o mapa em 0,4 s; queda de 30 s voltou em 9,4 s com a vez certa. Fotos em `tmp/noite-0640/provas/saida/`.
- **Suíte completa da 0.6.39, 13/12 22:29 a 14/12 00:50** (`tmp/triagem/suite-0639-completa.log`): tipos 0 erros; unidade 23.659; navegador 910 passaram e 1 caiu; tempo 124 passaram e 7 conhecidas; desempenho 210. A que caiu (dança pela rede) coincidiu com uma varredura de disco minha. Repetida sozinha às 01:19: "4 passed (4.2m)".
- **Pontos no Rust:** `cargo test --lib` 217 passaram e 1 ignorado; clippy limpo. Na cópia da campanha (72 arquivos, 17,5 MB): primeiro ponto 309 ms, salvar com 1 mapa mudado 91 a 120 ms, volta na abertura 988 ms, 21 pontos em 51 MB.
- **Gatilhos e Lobby:** 265 de 265 na área dos gatilhos, 79 de 79 em `src/net/nuvem`.
- **Ensaio das medidas na 0.6.39, 01:27:** trocar de cena 385 ms na primeira ida e 152 ms nas seguintes; passar a vez 169 ms; 5 entradas juntas, 1,8 s cada e maior trava do mestre de 72 ms.
- Consertos da 0.6.39 (zona oculta, vazamentos, velocidade): `docs/planos/consertos-0.6.39/`.
