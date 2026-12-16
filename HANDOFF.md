# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 16/12/2026 01:30.

## Objetivo
/goal do dono de 14/12 às 23:01, literal no topo de `PEDIDOS.md`: **mecânicas novas e gente viva no programa** (itens 1 a 10). Prazos: 1 a 3 até 16/12; 4 até 17/12; 5 até 20/12; 7 a 9 até 21/12; 6 até 24/12; 10 até 28/12. Conselho no fim de cada coisa, **no máximo 3 voltas**. O dono liberou publicar sozinho nesta sessão (14/12 23:03). Em 15/12 ele pediu duas vezes menos teste: às 09:53 ("chega de tanto teste, publica logo") e às 18:12, sobre a rotina ("já gostei do resultado, vá em frente"). Com isso a rotina fica aprovada por ele, sem conselho, e cada parte leva só o teste essencial: tipos, guarda, segredo, campanha e 1 jornada por cliques.

O mapa novo, o nome dele e os segredos moram fora do repositório (público), em `~/jogos/`; o mapa está pausado depois das 80 peças.

## Estado atual

Noite de 15/12, por ordem do dono (22:03): máximo de 3 testes certeiros por coisa, conselho com no máximo 3 voltas, versões publicadas sem pedir, de 3 a 4 agentes ao mesmo tempo (PEDIDOS; memória autonomia-15-12-noite).

| Item | Situação |
|---|---|
| 1 a 5 | FECHADOS e publicados (0.6.41, 0.6.42, 0.6.43) |
| 6. Parte 3 | Sala que inunda APROVADA na volta 3 (`52c93c99a`; dívida do item 7: o mestre dá 33 ms a 1920 no navegador com a rotina, sem água). Rastros PRONTOS (`2b9096c7f`, `94d46a6a9`, `22ac00d52`, `19455be31`, `ad8831f93`, `378994252`; p95 16,8 ms; vazamento vermelho e depois verde; jornada por gesto verde): conselho volta 1 rodando. Plataforma não começou |
| 7. Peso no app | PASSOU (`3cb68e74a`) |
| 8. Gente de fundo | FECHADO |
| 9. Rotina | Toda construída. Com as 4 regras do protótipo (`8af8018b6`), robô 29,5/38,5/0% e 0 parede/0 preso. Direto e correndo na meta; o cuidado (meta 70) depende do esconderijo, que está fora do goal: decisão do dono (PEDIDOS `c7a6219`) |
| 10. Protótipos | Canhão APROVADO na volta 3 (PEDIDOS `f1cee05`; fila: morteiro inimigo sem círculo, marca do alvo no voo, círculo pequeno, fumaça, carta velha). Som pela porta: conselho NEGOU a volta 1 (tela sobe ao abrir a porta, arcos do peão sumiram, pausa saiu, faltam provas da sala secreta e de quem não ouve); volta 2 em construção (`scratchpad/som-v2.txt`). Mundo que muda em construção (`scratchpad/mundo-que-muda.txt`; os 3 erros TS2305 PedidoDoMundo são dele, ainda fora do git). Depois: vista |
| Pedido novo (21:58) | Perigo/Gás APROVADO na volta 2; revisor de organização APROVADO com 6 leves (`%TEMP%/claude/s/788769819896/gas-org.txt`) |

- **Agentes agora (16/12 01:30):** release 0.6.44 (`scratchpad/rel-0644.txt`: corte `09d080908` + cherry-pick `8af8018b6`, worktree `../labirinto-release`), mundo que muda, som pela porta v2, conselho dos rastros.
- **0.6.44 leva:** rotina inteira com as regras do robô, gente no mapa, gás, sala que inunda, canhão. NÃO leva som pela porta nem rastros (vêm na 0.6.45).

## Próximos passos
1. Conferir o relatório da 0.6.44 (latest.json público em 0.6.44) e registrar no PEDIDOS.
2. Vereditos: rastros (volta 1), som pela porta (volta 2); no máximo 3 voltas cada.
3. Mundo que muda: conselho ao terminar. Depois a vista (item 10) e a plataforma (item 6).
4. Revisores de organização: canhão, rastros, som, mundo. Arrumação do gás (`gas-org.txt`).
5. 0.6.45 com rastros, som e mundo quando aprovados.

**Para o dono decidir:**
   - liberar o esconderijo na furtividade (o "com cuidado" do robô só sobe com ele) ou aceitar 29,5%;
   - apagar `tmp\\indice-r43` (121 MB, 2 junções node_modules; o modo automático barrou);
   - a dívida dos 33 ms do mestre a 1920 no navegador com a rotina;
   - as pastas soltas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`; 2 pastas em `.claude/worktrees` não registradas; 82 branches fora da main;
   - `client/src/lib/condicoes/conversao.ts` (ligar ou apagar); porta que acompanha a parede no Prelúdio; "Deixar Fácil/Justo/Duro";
   - peças do Meio-Termo lentas; a pergunta repetida ao sair sem salvar; as suspeitas de `VAZAMENTOS.md`.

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
Os 10 itens do /goal, cada um com a prova mostrada na conversa. As medidas de cada item estão no texto literal do `PEDIDOS.md`.

## Evidência de 15/12 (tarde)
- **0.6.43 publicada, 14:39 a 14:59** (`tmp/rel-0.6.43/publicar-r1.log`, saída 0): vitest com 5362 testes passando; campanha 4/4; e2e das poças, do corpo e da chuva na 1ª tentativa; "release v0.6.43 publicada com latest.json". O `latest.json` público diz 0.6.43.
- **Item 7 no app** (`docs/desempenho/rotina-r04-app/RELATORIO.md`, seção "Medida depois do degrau 3", `3cb68e74a`): mestre com p95 de 16,8 ms nas 3 janelas e maior tarefa de 58 ms; Ana e Bia com 16,8 ms; no máximo 5 envios por segundo.
- **Herança da exploração** (`b6b917b6b`, teste `hostSession.herancaDaMemoria.desempenho.test.ts`): ms por 10 s aos 10/20/60/120/180/240 s, antes 21/27/61/129/211/258 e depois 18/16/15/15/15/15.
- **200 perseguições** (`lib/vida/perseguicoes.test.ts`): 0 parede, 0 preso, 0 sem voltar, também com metade em "Vai ao alarme" (`8ef3a9ac1`).
- **Robô da furtividade** (travessia, 200 por jeito, `cad468d26`): 42 / 83 / 53%, com 0 parede e 0 preso nas 600.

## Evidência da 0.6.42
- **Publicada, 15/12 11:37 a 11:55** (`tmp/rel-0.6.42/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual).", "assinatura do setup confere com a chave pública do app", "[conferir-repo-publico] nada bloqueia.", "release v0.6.42 publicada com latest.json." Por fora: o `latest.json` do GitHub diz "version": "0.6.42". Antes: tsc 0, vitest dos 18 arquivos das peças com 1313 passando e 2 pulados, guarda OK.

## Evidência da 0.6.41
- **Publicada, 15/12 09:55 a 10:08** (`tmp/rel-0.6.41/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual).", "assinatura do setup confere com a chave pública do app", "[conferir-repo-publico] nada bloqueia.", "release v0.6.41 publicada com latest.json." Por fora: o `latest.json` do GitHub diz "version": "0.6.41".
- **Navegador no ramo, lotes 0 a 5, 15/12 08:21 a 09:41** (`tmp/rel-0.6.41/e2e-juntos.log`): 54, 56, 52, 194, 153 e 151 passaram, 0 falharam.
- **Campanha no ramo de release 093dafd2a, 15/12 07:21** (`tmp/rel-0.6.41/campanha.log`): rodada 1 `Tests 4 passed (4)`, rodada 2 `Tests 4 passed (4)`.
- **Navegador no ramo, lote 0 de 8, 15/12 08:32** (`tmp/rel-0.6.41/e2e-juntos.log`): `54 passaram, 0 falharam (0 novas), 613 s`.
- **Campanha, névoa, arquivo do mapa e ficha do objeto, 14/12 14:11:** `Test Files 193 passed (193)`, `Tests 1460 passed (1460)`, com as partes 2 e 3 no código.
- **Painel, luz, TV e Visão de jogador, 14/12 14:13:** `Test Files 27 passed (27)`, `Tests 225 passed (225)`.
- **Vinte luzes com ritmo à noite, 14/12 14:07:** p95 do quadro 8,4 ms no mestre e na jogadora, tarefa longa 0.

## Evidência da 0.6.40 (publicada)
- **0.6.40 publicada, 14/12 07:28 a 07:38** (`tmp/rel-0.6.40/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual)", "assinatura do setup confere com a chave pública do app", "nada bloqueia", "release v0.6.40 publicada com latest.json". Conferido por fora às 07h40: o `latest.json` público diz 0.6.40 e o instalador baixado do GitHub é igual ao compilado (34.608.131 bytes, SHA-256 começando em `5ab1862a`). O site do Lobby respondeu 200, mas na tela de entrada: a versão dele só foi vista no registro do envio.
- **Suíte completa da 0.6.40, 14/12 03:26 a 06:01** (`tmp/triagem/suite-0640-completa.log`, código `aeb4edf02`): tipos 0 erros; unidade 23.749 testes e 0 falhas; navegador 911 passaram e 0 caíram; tempo 124 passaram e 7 caíram, as 7 conhecidas; desempenho 210. As 248 provas que ela regravou em `docs/` foram devolvidas.
- **Medidas da 0.6.40, 14/12 03:26** (`tmp/noite-0640/medidas-040.log`): trocar de cena 274 ms na primeira ida, 164 ms nas seguintes e 185 ms na volta (maior trava 162 ms); passar a vez 169 ms, pior 210; quadro p95 na luta 17 ms e nenhuma trava de 200 ms; 5 entradas juntas, 1,3 a 1,4 s cada, maior trava do mestre 59 ms.
- **Memória em 30 min, 14/12 02:47 a 03:17** (`tmp/noite-0640/memoria-30min.log`): mestre 78,1 para 82,1 MB, jogador 33,6 para 34,8 MB, programa inteiro no Windows 1.536 para 2.060 MB.
