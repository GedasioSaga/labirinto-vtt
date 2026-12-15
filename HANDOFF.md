# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 15/12/2026 13:06.

## Objetivo
/goal do dono de 14/12 às 23:01, literal no topo de `PEDIDOS.md`: **mecânicas novas e gente viva no programa** (itens 1 a 10). Prazos: 1 a 3 até 16/12; 4 até 17/12; 5 até 20/12; 7 a 9 até 21/12; 6 até 24/12; 10 até 28/12. Conselho no fim de cada coisa, **no máximo 3 voltas** (15/12 04:19). O dono liberou publicar sozinho nesta sessão (14/12 23:03) e, em 15/12 09:53, mandou parar de testar tanto ('chega de tanto teste, publica logo, agora'): as versões saem com testes focados.

O mapa novo, o nome dele e os segredos moram fora do repositório (público), em `~/jogos/`; o mapa está pausado depois das 80 peças.

## Estado atual

| Item do goal | Situação |
|---|---|
| 1. 80 peças | FECHADO. **Publicadas na 0.6.42** (15/12 11:55). 4 animações chegam paradas (sombra da parte que mexe) e 2 carimbos sem conferir no print |
| 2. Comporta | APROVADA (volta 5) e publicada na 0.6.41 |
| 3. 0.6.41 | **PUBLICADA** 15/12 10:08 (`71d75a11b`), por ordem do dono, sem a suíte inteira nem o conselho da versão |
| 4. Parte 1 | Cartaz, bueiro, cronômetro e cabine aprovados e publicados na 0.6.41 |
| 5. Parte 2 | **FECHADO.** Poças (volta 2 + arrumação `0cda65962`), corpo na tela (volta 2 `ff2d4573d` + arrumação `05e105548`) e chuva de fogo (volta 2 `46abc1c7e` + retoques `3b3a5e423`), todos aprovados. Vão na 0.6.43, em preparo pelo agente de release (worktree `../labirinto-release`, ramo `release/0.6.43` de `3b3a5e423`, brief `scratchpad/rel-0643.txt`) |
| 6. Parte 3 | Não começou (rastros, plataformas e elevadores, sala que inunda) |
| 7. Peso no app | R0.2b feito (`cb4ae7259`, rev por jogadora). Falta o R0.4 (WebView2), depois da 0.6.43. A investigar: na medida do R1.3 houve 7 envios da vida num segundo (teto 5) |
| 8. Gente de fundo | R1.3, arte final (`c0ff5f84d`): passo, roupa do lugar (7 lugares), luz e sombra; p95 de 8,4 ms. **No conselho, volta 1** (comparando com o protótipo). Faltam R1.1, R1.2 e R1.4 (áreas, susto, painel) |
| 9. Rotina completa | R2.1 a R2.3 (Token.vida, 5 jeitos, palpite, dia) em construção (`scratchpad/r2.txt`). Depois: R2.4, R3, R4, R5 |
| 10. Protótipos | Depois da rotina |

- **Disco:** oscila entre 2 e 12 GB por causa de builds de outros projetos do dono (sistema-de-credito em Rust e um compilador de C#). O arquivo de troca do Windows cresce até ~20 GB e volta sozinho. Os agentes conferem o disco antes de comando pesado. As pastas datadas de `graphify-out` foram apagadas (só ficou 2026-12-15).
- **Regras desta sessão:** 3 escritores no máximo, em arquivos disjuntos. Comandos pesados por `scripts/pesado.cjs`. Release sempre de commit fixo, num worktree; apague as 3 junções `node_modules` antes de `git worktree remove`.

## Próximos passos
1. Esperar a 0.6.43 publicada e conferir o latest.json.
2. Veredito do conselho do R1.3; consertar se negar (no máximo 3 voltas).
3. R1.1, R1.2 e R1.4 (áreas, susto, painel), quando o R1.3 fechar. Esperar o R2.1 a R2.3.
4. R0.4 no app (item 7), com a causa dos 7 envios por segundo.
5. R2.4, R3, R4 e R5 (item 9); parte 3 (item 6).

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
