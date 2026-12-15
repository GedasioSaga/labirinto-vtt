# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 15/12/2026 08:35.

## Objetivo
/goal do dono de 14/12 às 23:01, literal no topo de `PEDIDOS.md`: **mecânicas novas e gente viva no programa** (itens 1 a 10). Prazos: 1 a 3 até 16/12; 4 até 17/12; 5 até 20/12; 7 a 9 até 21/12; 6 até 24/12; 10 até 28/12. Conselho no fim de cada coisa, **no máximo 3 voltas** (decisão de 15/12 04:19; depois vai como está, salvo bug grave). O dono liberou publicar sozinho nesta sessão (14/12 23:03), com suíte, campanha, jornada e conselho passando.

O mapa novo, o nome dele e os segredos moram fora do repositório (público), em `~/jogos/`; o mapa está pausado depois das 80 peças.

## Estado atual

| Item do goal | Situação |
|---|---|
| 1. 80 peças | FECHADO pelo dono (15/12 04:19). Encaixadas na main: `5888e1082`, `1793dc3a3`. Pendente: 4 animações desligadas (sombra da parte que mexe reprova `pixi/pecasQueMexem.test.ts`) e 2 carimbos sem verificação no print; entram numa versão depois da 0.6.41 |
| 2. Comporta | APROVADA pelo conselho (volta 5, `b108c22d4`) |
| 3. 0.6.41 | Em preparo pelo agente de release, no worktree `C:/dev/labirinto-release`, ramo `release/0.6.41` = `093dafd2a` (21e5d594e + conserto do cronômetro `ea96d63ce`). Campanha 2/2 passou (07:21). Navegador em 8 lotes desde 08:21 (`tmp/rel-0.6.41/e2e-juntos.log`): lote 0 com 54 passando e 0 falhas. Faltam: os outros lotes, e2e de tempo, desempenho, barranco e lote2 sozinhos, passeio no app de prova (`%APPDATA%/com.labirinto.noite41`), pacote da cabine + `aprovadas.json`, bump, `publicar-versao.cjs` sem `--publicar`, `conferir-repo-publico`. Depois: conselho da versão, volta 2 de 3 (a volta 1 negou só pela embalagem), publicar |
| 4. Parte 1 | Cartaz, bueiro, cronômetro e cabine aprovados pelo conselho e pelo dono |
| 5. Parte 2 | Poças APROVADAS (volta 2, `25676cfab`; revisor de organização rodando; fila de provas no work state "mecanicas-novas"). Corpo na tela `7a3a96e20`: volta 1 negou só pelo veneno; o brief da volta 2 está em `scratchpad/corpo-volta2.txt` e será lançado quando a suíte da release terminar. Chuva de fogo depois da 0.6.41 |
| 6. Parte 3 | Não começou (rastros, plataformas e elevadores, sala que inunda) |
| 7 a 9. Rotina | R0.1 a R0.3 na main; medida no navegador: cabem 80, p95 16,8 ms. Falta R0.4 no WebView2 (item 7), gente de fundo bonita (item 8) e a rotina completa (item 9). O envio do Caio (1672 B contra 1536 B) está na fila da rotina |
| 10. Protótipos | Depois da rotina, um por vez |

- **Disco:** ~12 GB livres. O vigia `scratchpad/disco/quem-escreve.ps1` grava em `tmp/rel-0.6.41/vigia-n2.log`; abaixo de 5 GB, os testes são derrubados. O arquivo de troca do Windows cresce ~10 GB num pico de memória. Reiniciar o PC devolve ~35 GB (perguntar ao dono antes).
- **Regra da máquina agora:** só a suíte da release roda pesado. Nenhum escritor em `client/src` na main até ela acabar.
- **Ramo de release:** apagar as 3 junções `node_modules` (raiz, client, lobby/nuvem) antes de `git worktree remove`. Acrescentar `"transicao/cabine-subindo"` e `"transicao/cabine-descendo"` ao `aprovadas.json` também na main.

## Próximos passos
1. Esperar o relatório do agente de release; se vier verde, conselho da versão (volta 2 de 3), depois publicar (`--publicar --notas tmp/rel-0.6.41/notas.md`), pacote de animações e push (só com `conferir-repo-publico` saindo 0).
2. Corpo na tela, volta 2 (brief pronto), depois conselho e revisor de organização.
3. Poças: aplicar o que o revisor achar; provas extras do conselho.
4. Chuva de fogo; depois a parte 3 e a rotina (R0.4, item 8, item 9).

**Para o dono decidir:**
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
Os 10 itens do /goal, cada um com a prova mostrada na conversa. As medidas de cada item estão no texto literal do `PEDIDOS.md`.

## Evidência da 0.6.41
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
