# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 15/12/2026 20:50.

## Objetivo
/goal do dono de 14/12 às 23:01, literal no topo de `PEDIDOS.md`: **mecânicas novas e gente viva no programa** (itens 1 a 10). Prazos: 1 a 3 até 16/12; 4 até 17/12; 5 até 20/12; 7 a 9 até 21/12; 6 até 24/12; 10 até 28/12. Conselho no fim de cada coisa, **no máximo 3 voltas**. O dono liberou publicar sozinho nesta sessão (14/12 23:03). Em 15/12 ele pediu duas vezes menos teste: às 09:53 ("chega de tanto teste, publica logo") e às 18:12, sobre a rotina ("já gostei do resultado, vá em frente"). Com isso a rotina fica aprovada por ele, sem conselho, e cada parte leva só o teste essencial: tipos, guarda, segredo, campanha e 1 jornada por cliques.

O mapa novo, o nome dele e os segredos moram fora do repositório (público), em `~/jogos/`; o mapa está pausado depois das 80 peças.

## Estado atual

| Item do goal | Situação |
|---|---|
| 1. 80 peças | FECHADO; publicadas na 0.6.42 |
| 2. Comporta | FECHADO; publicada na 0.6.41 |
| 3. 0.6.41 | PUBLICADA 15/12 10:08 |
| 4. Parte 1 | FECHADO; publicada na 0.6.41 |
| 5. Parte 2 | FECHADO: poças, corpo na tela e chuva de fogo aprovados e publicados na **0.6.43** (15/12 14:59, `release/0.6.43` = `276f1d04c`) |
| 6. Parte 3 | Sala que inunda feita (`449bf80a1`, `5f66940d2`; faltam a entrada pela porta, o transbordar, o "anda devagar" e a água que aparece 2,1 s depois na jogadora). Rastros e plataforma não começaram |
| 7. Peso no app | **PASSOU** (`3cb68e74a`): mestre em 16,8 ms nas 3 janelas no app, sem piorar com o tempo, depois do conserto da herança da exploração (`b6b917b6b`) |
| 8. Gente de fundo | **FECHADO**: arte aprovada pelo conselho na volta 3 (`c0ff5f84d`, `a6de34206`); áreas, susto, "Falo com aquele ali" e painel (`703814f0c`, `5641d2d74`, `e870b6f45`) |
| 9. Rotina completa | Feito: o dia de cada um (R2), barulho e olhos (R3), guarda que investiga, cartão, alarme, nível, luta e pausa (R4, com 200 perseguições, 0 parede e 0 preso), furtividade por cena e tela da jogadora (R5: `38cbc76ba`, `ae43d0d25`, `c792807c1`, `3b5475c42`), guarda que persegue a jogadora (`cad468d26`). **Falta o robô bater as metas:** dá 42 / 83 / 53% (cuidado / direto / correndo) contra ≥70 / 35-60 / ≤15. Um agente traz 2 regras do protótipo (o olhar que balança e o estranhar a cada +20) e mede 1 vez (brief `scratchpad/r5-regras-prototipo.txt`). O "com cuidado" depende do esconderijo, que o goal deixa fora: **perguntado ao dono** |
| 10. Protótipos | Depois da rotina. O dono perguntou do canhão: a resposta foi "depois da rotina, como no plano", **perguntado se ele quer antes** |

- **Na main agora:** o agente das 2 regras do guarda e um testador arrumando ~31 testes vermelhos (snapshots `App.caracterizacao`, `propsDaSala`, `PropertiesPanel.*`, velhos por causa das mecânicas de hoje). Briefs em `scratchpad/`.
- **Perguntas abertas ao dono:** (1) o esconder entra na furtividade, como no protótipo? (2) canhão antes ou depois da rotina? (3) apagar `tmp\indice-r43` (121 MB, com 2 junções `node_modules`; o modo automático bloqueou o agente, e eu não apago sem o ok dele).
- **Disco:** oscila entre 2 e 15 GB por causa de builds de outros projetos dele (`sistema-de-credito` em Rust, um compilador de C#). Os agentes conferem antes de comando pesado. As pastas datadas de `graphify-out` foram apagadas (só ficou a de 2026-12-15).
- **Regras desta sessão:** no máximo 3 escritores, em arquivos disjuntos, com commit por índice parcial quando o arquivo é dividido. Release sempre de commit fixo, num worktree, apagando as 3 junções `node_modules` antes de `git worktree remove`. Agente que bate o limite de 200 passos: comece um novo com o relatório dele. Agente que terminou e ainda tem trabalho em segundo plano: TaskStop, para não acordar e mexer nos mesmos arquivos.

## Próximos passos
1. O relatório das 2 regras do guarda. Se o robô ainda não bater, levar os números ao dono com o motivo (e o esconderijo).
2. Os testes vermelhos zerados.
3. **0.6.44**: rotina inteira, gente de fundo, sala que inunda e os consertos (de um commit fixo da main, testes focados, como a 0.6.43).
4. Parte 3: rastros e plataforma (planos em `docs/planos/mecanicas-novas/PLANO.md`, seções 1 e 3b). Depois o conselho da parte 3 e o revisor de organização da rotina e da inundação.
5. Faltas da R5: o botão de pedra e de lanterna na jogadora, o fôlego que limita o movimento real, o anel em volta da ficha e o olhar que some aos poucos.
6. Item 10, um protótipo por vez (canhão primeiro, com o desenho de cima refeito).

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
