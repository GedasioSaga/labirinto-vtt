# Itens 1, 4 e 6: provas, erros em arquivo e medidas

Levantamento de 13/12, 23h11-23h40, só leitura. [F] = lido no código ou no disco. [S] = suposição. Caminhos relativos a C:/dev/labirinto.

## PERIGO ANTES DO ITEM B
- [F] **O app de prova usa as MESMAS credenciais do app do dono.** Os nomes no Gerenciador de Credenciais são fixos e não dependem do identificador: Lobby `desktop/src-tauri/src/nuvem.rs:120`, Google `preludio/google.rs:173`, Gemini `ia.rs:26`. Com a cópia completa da campanha, `iniciarNuvem()` (`client/src/main.tsx:43`, `net/nuvem/nuvemNoApp.ts:249`) lê `nuvem/campanhas.json` e sincroniza com o Lobby REAL. **A cópia não pode levar a pasta `nuvem/`.**
- [F] Já aconteceu com o Google em 16/11: um build de prova feito com as variáveis do Google começou a cópia no Drive do dono. Monte sem `LABIRINTO_GOOGLE_CLIENT_ID` e `LABIRINTO_GOOGLE_CLIENT_SECRET` (`google.rs:44-45`).
- [F] Na main a versão é **0.6.9** (`tauri.conf.json:4`, `Cargo.toml:3`). Sem trocar no `-c`, o app de prova se acha velho, pode oferecer atualização, e o registro de erro sai com a versão errada.
- [F] Disco: 13 GB livres, piso de 8. Os dados do dono têm 1,4 GB e um target release antigo tinha 3,2 GB. Fica no limite.

## ITEM A
**1. Contagem em `client/src`, sem testes [F]: 59 `console.warn/error` (4 são `error`)**
| Grupo | Nº | Onde |
|---|---|---|
| Desenho, textura, shader, miniatura, cenário | 37 | `pixi/` 14, `texturas/desenhado/` 15, `stores/miniaturasDasCenas.ts:225,315,332`, `cenario/` 2, outros 3 |
| Pacotes baixados e atualização | 15 | `lib/pacoteDeAnimacoes.ts` 8, `minigames/pacoteDeMinigames.ts` 4, `AvisoDeAtualizacao.tsx:65,107`, `lib/atualizacao.ts:147` |
| Rede | 2 | `lib/fio/rotaProtegida.ts:22`, `lib/fio/leitorTolerante.ts:29` |
| Tela do mestre caiu | 1 | `EditorErrorBoundary.tsx:56` |
| Página do jogador / site do Lobby | 2 + 2 | `player/PlayerView.tsx:529`, `player/ErrorBoundary.tsx:36`; `lobby-site/dados/` |

- Mudos (contagem por regex, aproximada, inclui jogador e site): 130 `catch {}` vazios ou só com comentário e 80 `.catch(() => undefined/null/{})`. São 785 `catch` ao todo, 438 sem capturar o erro. Os que vi são em geral de propósito (armazenamento bloqueado, áudio). Disco, para olhar primeiro: `lib/mapFileIO.ts` (5), `lib/tokenLibrary.ts` (4), `lib/savedTable.ts` (3), `stores/recoveryAutosave.ts`.
- Janelas extras: nenhuma tem ErrorBoundary na entrada lida (batalha). Um erro de desenho ali deixa a janela branca sem registro [S para sons, prelúdio e visão].
- Rust: 2 `eprintln!` (`net/animacoes.rs:547`, `net/minigames.rs:488`), que somem no release (`main.rs:1`, sem console). 1 `.expect` (`lib.rs:123`). Nenhum `panic!` fora de teste. Cerca de 56 `let _ =` (aviso à janela, limpeza).
- `Cargo.toml` usa `panic = "abort"` no release: um panic em qualquer tarefa fecha o app inteiro, calado. A tarefa da sala (`net/commands.rs:291`) joga fora o resultado de `serve`: se ela terminar com erro, ninguém sabe.

**2. Captura global: não existe** `window.onerror`, `unhandledrejection` nem `panic::set_hook` [F]. Entradas: `index.html`→`src/main.tsx`; `batalha.html`→`batalhaJanela/entrada.tsx`; `sons.html`→`sonsJanela/entrada.tsx`; `preludio.html`→`preludio/janela/entrada.tsx`; `visao-jogador.html`→`player/visaoDeTeste/entrada.tsx`; `player.html`→`player/boot.tsx`.

**3. Menor corte: um módulo novo (ex.: `lib/registroDeErros.ts`), ligado no alto de `src/main.tsx`**
- Ouve `error` e `unhandledrejection` e embrulha `console.warn/error` uma vez. Pega os 55 pontos do mestre sem editar nenhum, inclusive o ErrorBoundary e a rede.
- Permissão já existe, só na janela `main` (`capabilities/default.json`: write, mkdir, stat, rename, escopo `$APPDATA/**/*`). `batalha.json` e `sons.json` não têm fs, e a Visão de jogador nem tem capability. Elas mandariam o erro à main por `BroadcastChannel`, como já fazem com os pedidos.
- Append pronto: `lib/chatStore.ts:211` (`writeTextFile` com `append: true`), com fila única que sobrevive a falha (`:125-131`). `writeTextFileSafely` (`lib/doMapFileIO/gravacaoSegura.ts:111`) reescreve tudo: serve para girar o arquivo no teto, não para cada linha.
- Versão: `getVersion()` (`lib/atualizacao.ts:139`). É assíncrona: guarde na abertura.
- Laço: a falha da gravação não pode chamar o `console` embrulhado. Ponha trava de reentrada, junção de repetidos e teto por minuto.
- Privacidade: `erro.message` pode levar nome de mapa ou caminho com o usuário do Windows (ex.: `mapFileIO.ts:113`). Grave data local, versão, janela, prefixo fixo, `erro.name` e o primeiro quadro da pilha. A mensagem só com caminho, IP, e-mail e texto entre aspas cortados. `rotaProtegida` já corta em 200 caracteres, mas não limpa.
- Rust: `std::panic::set_hook` gravando no mesmo arquivo antes do abort é um segundo corte pequeno. Sem ele, queda do Rust não deixa rastro. Dois escritores no mesmo arquivo: prefira um arquivo só do Rust.
- Para provocar um: pelo CDP, `setTimeout(() => { throw new Error('prova') })`. Pelo uso [S]: estragar `animacoes/` da cópia e cair em `pacoteDeAnimacoes.ts:408-412`.

**4. Navegador do jogador**
- Fora (recomendo): custo zero. A falha do mestre ao atender o jogador já entra, por `rotaProtegida('mestre', ...)`.
- Dentro: mensagem nova em `net/protocolo/` (interface, `case`, lista do `protocol.ts`), leitor, tratador, teto por jogador e limpeza de texto vindo de fora. Abre porta para jogador encher o disco do mestre. Meio-termo barato: guardar os últimos N só no aparelho dele.

## ITEM B
**1. Como foi dirigido**
- O `RESULTADO.md` só diz 9222 + `connectOverCDP` (playwright 1.62.1 da raiz). O repo só cita a variável (`HANDOFF-2026.md:363`). Os comandos abaixo saíram das conversas de 16 e 17/11. Os scripts (`tmp/auditoria-2026-11-16e`, `-17`) foram apagados, e nada útil sobrou em `tmp/` nem em `docs/`.
- Montar (17/11, 3m54s, EXIT=0), em bash na raiz:
```
printf '{"identifier":"com.labirinto.p1prova","productName":"Labirinto Auditoria"}' > tmp/X/tauri-aud.json
env -u LABIRINTO_GOOGLE_CLIENT_ID -u LABIRINTO_GOOGLE_CLIENT_SECRET CARGO_TARGET_DIR=C:/dev/labirinto/tmp/X/target ./node_modules/.bin/tauri build --no-bundle -c tmp/X/tauri-aud.json
```
- Some `"version"` ao JSON (ver PERIGO). Conferência usada: `grep -c -a 'apps.googleusercontent.com' labirinto.exe` = 0.
- Abrir: `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333" ./labirinto.exe`. A janela da batalha deve aparecer como outra página no mesmo CDP [S].
- Pastas hoje: `p1prova` em Roaming (817 KB: animacoes, maps, preparo, sons) e em Local; `provafogo` só em Local.

**2. Cliques** (modelos: `client/e2e/helpers/lanDeMentira.ts:165-183` e `205-238`)
- Abrir sala: "Carregar Mapa existente" > aventura > aba "Grupo" > "Abrir mesa online" (`components/painelDaSala/AbrirSala.tsx:81,85`). Com mesa guardada, pergunta se retoma ou faz mesa nova.
- Jogador: `http://<IP da rede>:7777/player`. Se a porta estiver ocupada, tenta até 7786 (`net/server.rs:51-52`). A sala escuta no IP privado e em 127.0.0.1 (`commands.rs:253-260`). Campos "Código da mesa online" e "Seu nome" > "Entrar" > "Aguardando o mestre atribuir um personagem". O mestre clica "Atribuir <ficha>" no cartão dele. Não clique em "Tornar pública". Exe novo pode abrir a pergunta do Firewall [S].
- Batalha: Livro da mesa > aba "Batalha" > "Iniciar batalha" (Shift+B) > "Iniciar com N" (`livro/ControleDaBatalha.tsx:266`, `QuemEntraNaBatalha.tsx:124`). Precisa de sistema e fichas ligadas. Spec modelo: `e2e/recarregar-trocar-bala-pela-lan.spec.ts:104-108`.
- Janela própria: na mesma aba, "Conduzir a batalha" > "Em janela" (`batalhaJanela/TelaDaBatalhaNoApp.tsx:136-147`), ou "Abrir em outra janela" no menu da mesa (`:47`). Prova no app: "A mesa da batalha está na outra janela." Volta: "Trazer para o app".
- Viagem: pino tipo viagem > "Leva a…" > "Passagem": Pede ao mestre, Livre, Com passe, Trancada (`PinTravelControls.tsx:404,485`, `lib/pins.ts:363`). **Não existe botão "Atravessar".** O jogador toca o pino > "Passar" (livre) ou "Pedir para passar" (`player/cartaoDoPino/textos.ts:67-88`), às vezes com confirmação. O mestre: "Deixar ir" (`GrupoCompacto.tsx:579`). O jogador lê "Você chegou". Spec: `e2e/task-jornada-viagem-do-jogador.spec.ts`.

**3. O que o jogador deve ver**
- F5: volta sozinho, sem formulário (`player/main.tsx:344-362`). O segredo fica em `localStorage['labirinto.resume']` (`prazos.ts:8`, `pagina/memoriaDaEntrada.ts:50`), com o mesmo jogador e as mesmas fichas. "Conectando…", depois mapa, e a faixa da batalha é reenviada (`net/sessao/entradaNaSessao.ts:470`). Escolha de golpe pela metade se perde [S]. Nenhum e2e que achei faz F5 no jogador; os `reload` são todos do mestre.
- Queda: o mapa fica, com o véu "Reconectando…" (`player/ReconnectingOverlay.tsx`). Aos 30 s aparece "A rede ainda não voltou. Continuo tentando sozinho." e o botão "Reconectar". A faixa da batalha some e volta com o reenvio (`socketEVoltaDeQueda.ts:218`).
- Prazos: silêncio 5 s; tentativas após 1, 2, 4, 8, 16 s, teto de 30; cada uma vale 8 s. Tentativas em cerca de 1, 3, 7, 15 e 31 s. Se a recusa do Windows demorar, a última passa de 35 s [S]: **não reprove antes de ~45 s**. O mestre vê a queda em até 10 s (`limitesDaPonte.ts:67`).

**4. Cortar 30 s**
- `setOffline` não serve como prova: não achei garantia de que corta WebSocket já aberto [S], e na volta ele dispara `online`, que apressa a reconexão (`usarMenusNotasECaminho.ts:182`).
- Recomendo um repassador TCP em Node (~25 linhas) em `127.0.0.1:7900` → `127.0.0.1:7777`. Derrubar = destruir os sockets e fechar o listener. O servidor aceita: só exige `Origin` igual ao `Host` e IP literal (`net/server/origem.rs:16-24`, `host_is_literal`). O jogador entra pelo repassador desde o início: o segredo é guardado por endereço e porta.
- Segundo modo útil: segurar os bytes sem fechar (Wi-Fi que some), que exercita os 5 s de silêncio. A prova "pela rede" usa o IP da LAN direto.

## ITEM C
Base: `client/desempenho/acoes/`, mapas copiados (p1321, p442, p240, p152, p124) em `%TEMP%/labirinto-desempenho/mapas`, ainda lá. Roda no Chromium com Tauri de mentira, não no app. Exige máquina calma e 8 GB livres.
Antes: `node scripts/pesado.cjs -- node client/desempenho/acoes/preparar.cjs --builds --lados depois` (o build guardado é do commit 86030fd0, anterior ao código de hoje).

| Medida | Existe? | Comando e falta |
|---|---|---|
| Troca de cena | Sim | `node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao trocar` (1.321 ↔ 152, 3 idas e voltas). Só há o lado antes; falta medir o depois. Troca pela store (`acoes.cjs:132`), sem jogador na mesa |
| Batalha | Não | Só `LAB_DES_BATALHA=1` no `scripts/medir-desempenho.cjs`, que liga a grade pela store, sem cartas nem vez (`mapa-grande.spec.ts:806`). Falta uma ação com N fichas, passar a vez e atacar |
| Memória em 30 min | Não | Só textura na placa (`pagina.cjs:382`). Falta roteiro de 30 min com heap por CDP após coleta de lixo, a cada 1 min. No app de prova, medir também os processos |
| 5 entradas juntas | Não | `--acao jogador` mede 1 entrada com tela. Há `jogadorSemTela` (`mesa.cjs:223`), mas `NOMES` só tem 4 (`:20`). Falta entrar os 5 juntos |

- **Alerta das 5 entradas no app real:** o teto é 4 conexões ainda sem `join` por IP (`net/server.rs:49,216`); a quinta recebe 503. Como é a primeira entrada, a tela mostra erro com "Reconectar" e não tenta sozinha. De um PC só, divida entre 127.0.0.1 e o IP da LAN, ou registre o efeito.

Números comparáveis: `docs/desempenho/0.6.39/*.json`, `docs/planos/consertos-0.6.39/VELOCIDADE-RESULTADO.md`, `docs/desempenho/linha-de-base-2026-10-27.json`.
- Troca (antes, medianas): primeira ida responde em 729 ms e assenta em 4,7 s; idas seguintes 119 ms; volta 528 ms.
- 1 jogador entrando (depois): tela responde em 1.157 ms no de 1.321 e 1.726 ms no de 442; maior trava do mestre, 271 e 639 ms.
- Batalha, heap e 5 entradas: não achei número antigo.

## Não cobri
- Não li os 785 `catch` um a um, nem as entradas de sons e prelúdio por dentro.
- Nada foi rodado: o corte do WebSocket pelo Playwright e os tempos de volta estão só deduzidos do código.
- `docs/planos/nenhuma-noite-se-perde/PLANO.md` é citado no PEDIDOS, mas ainda não existia.
