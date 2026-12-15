# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 15/12/2026 07:00.

## Objetivo
/goal do dono de 14/12 às 11h05, literal no topo de `PEDIDOS.md`: **o mapa novo pronto para jogar, com gente viva dentro**. Itens 1 a 6 até 17/12; 7 a 9 até 21/12; 10 até 24/12. Publicar e instalar só com o ok dele, a cada versão. Regra dita às 11h10: tudo passa pelo conselho; negou, volta e melhora.

O mapa, o nome dele e os segredos moram fora do repositório (público), na pasta do mapa em `~/jogos/`; o `ESTADO.md` de lá diz onde parou.

## Estado atual

| Item do goal | Situação |
|---|---|
| 1. 80 peças | 76 de 80: superfícies e casas prontas (casas com 3 pendências anotadas no work state "mapa-novo": relógio emblema lento, cuba lenta de perto, linha de 1 px no cadinho). Canhões 6/10, raia `wp6uu6ypp` (run `wf_37e3c9f2-68f`). Depois: refazer `ver-agora.html` e pausar o mapa |
| 2. 16 cenas | 3 cenas consertadas (`wf_690a4bdf-b6f`: 6 consertados, 5 melhoraram; a câmera da chegada é do programa, `player/arrivalCamera.ts`). Faltam as outras 13; pausado pelo dono |
| 3. 0.6.41 | Atmosfera pronta e aprovada: névoa e gás (`276280766`, `1b2567880`), luz com ritmo e objeto que brilha e faz som (`162a55364`). Faltam as peças, a suíte e a campanha |
| 4 e 5. Cópia e mesa de 4 h | Não começaram |
| 6. Protótipos | Fechado pelo dono em 14/12: gostou dos cinco e mandou parar de prototipar. Guardados em `docs/design/imersao/` (`c8ad1ba1f`); os defeitos do conselho viraram requisito em `docs/planos/imersao/O-QUE-O-CONSELHO-PEDIU.md` |
| 7 a 9. Rotina (0.6.42) | R0.1 `aaddfbfdc`+`72ace0e18`; R0.2a `c943917e7`+TV `943d6a232`; R0.3 `2874e43b9`..`1e7faf9bb` (vazamentos da auditoria fechados, vidaSecreta 21/21). **Medida no navegador passa: cabem 80**, mestre e jogadora 16,8 ms p95, maior tarefa 82 ms (`docs/desempenho/rotina-r03/RELATORIO.md`). Falta: tique de 2 cenas 9,3 ms > 8 (otimizador fazendo o degrau 3 só na gente de fundo), R0.4 no WebView2, conselho do R0 |
| 10. Outros protótipos | Depois da rotina, um por vez: canhão, som pela porta, mundo (pino e objetos), vista |

- **Contrato da 0.6.41:** `docs/planos/imersao/C1-ATMOSFERA.md`.
- **Uma coisa pesada por vez:** tsc, navegador e a atualização do grafo juntos já encheram a memória e o disco.
- **Agentes:** teto de 5 em voo; às 17:05, 3 raias de arte, o verificador do R0.1 e o programador do R0.2a.
- **Sobras do R0.1, para o R1:** o botão "Pausar NPCs" (`npcsAndando.ts`) não enxerga a vida; o apito e o "Pular para o posto" (`planejarRotina`) ainda movem ficha com vida; a versão do formato do mapa não subiu; ficha com vida fora de toda Sala fica parada, sem teste; o relógio anda todas as cenas carregadas, não só as com jogador.

- **Comporta (pedido de 19:39):** commits `6f1a4235a`, `c7b6b1da8`; conselho volta 1 NEGOU com 6 impedimentos; o construtor está consertando (provas em `docs/design/comporta/`). Volta 2 em seguida.
- **Disco:** o hook do graphify refazia o grafo inteiro a cada commit e comia ~10 GB por um tempo; o `graph.json` corrompido foi posto de lado (`graphify-out/graph.json.corrompido-20261214`) e o grafo novo saiu às 20:03.

- **/goal NOVO de 14/12 23:01** (literal no topo do PEDIDOS): mecânicas novas e gente viva; conselho no fim de cada coisa, sem limite; plano no máximo 2 voltas; dono liberou publicar sozinho nesta sessão (23:03).
- **Mecânicas, parte 1 (15/12 01:45): as 4 APROVADAS pelo conselho.** Cartaz (volta 7, `a7e1f8480`), bueiro (volta 5, `54944eeed`), cronômetro (volta 4, `4b86812`), cabine (rascunho, `03b9f108f` + arrumação `8b5ca3d`; o dono precisa assistir `docs/design/mecanicas/cabine/prototipo.html`, ouvir os .wav e responder 3 perguntas: duração 5 s ou ~11,7 s, grade abre na chegada, som muda com o sentido; só então pacote + aprovadas.json). Arrumações dos revisores: comporta feita (`06ec58762`, `b7aa80eaa`, cachoeira na jogadora `1f477de0e`), cabine feita, cartaz e bueiro em andamento (briefs em scratchpad/*-arrumacao.txt; fila do bueiro no PEDIDOS). Camada da gente da jogadora consertada (`ad974270f`). Melhorias do cronômetro na fila: recado fixo "Tudo treme!" junto da frase, título "Ao zerar" honesto, dispensar o zerado, gráfico do pulso/tremor.
- **Comporta: APROVADA** pelo conselho na volta 5 (`b108c22d4`), item 2 do goal; arrumação do revisor + melhorias em andamento (`scratchpad/comporta-arrumacao.txt`).
- **Bloqueio de push:** commit `dd4a15d20` tem retrato de arte de terceiros (acervo do dono, com assinatura) nos prints do cartaz; já substituído em `5950a49`, mas o histórico local precisa ser limpo antes de qualquer push (work state "bloqueios-de-publicacao"). Também 5+3 erros de tsc do e2e (`corNaTela`, `luz-com-ritmo`, `cronometro-jornada`).
- **15/12 04:40, decisões do dono (PEDIDOS):** aprovou cabine (como está), tique, cartaz e as 80 peças ("pode postar"); clique direito do jogador continua andando se o lugar permitir; **conselho no máximo 3 voltas para tudo** (depois vai como está, salvo bug grave); publicar sozinho liberado nesta sessão.
- **0.6.41 em preparo** (agente operario): histórico limpo da arte de terceiros (ramo `backup/antes-limpeza-arte-20261215`, árvore idêntica); suíte nível 2: tsc 0, e2e 918/0, vitest 3 falhas (digitais de `cenasDoCatalogo.test.ts`, provável comporta), última parte do navegador rodando. Depois: campanha, conselho da versão, pacote da cabine + aprovadas.json, publicar. Ele grava `tmp/rel-0.6.41/fim.txt` ao terminar.
- **Esperando fim.txt para escrever:** encaixe das 80 peças (próxima versão), corpo na tela e poças (mecânicas parte 2). Chuva de fogo depois da 0.6.41. Rotina: próximo é o item 8 (gente de fundo bonita) quando vagar escritor; R0.4 (peso no app) depois da 0.6.41.
- **15/12 06:30, 0.6.41: conselho da versão volta 1 NEGOU (embalagem, não código).** O publicar-versao.cjs publica o HEAD e exige HEAD igual ao remoto; o HEAD da main já tem as poças (a534d895a, em conselho volta 2) e outras frentes. Plano: release num worktree próprio (../labirinto-release, junções node_modules, apagar antes do worktree remove) num ramo release/0.6.41 = 21e5d594e + cherry-pick ea96d63ce (conserto do segundo que sumia do cronômetro); suíte N2 nesse commit exato e árvore limpa; campanha 4/4 de novo; barranco e peças-lote2 sozinhos 2x cada; passeio curto no app Tauri de prova (sem nuvem/Google; som dos objetos, cronômetro, cabine pelo pacote, comporta, névoa); pacote de animações com a cabine (scripts/pacote-animacoes.cjs + aprovadas.json); nota da versão só com o que o mestre vê. Depois conselho volta 2 e publicar (dono liberou). Escritores na main: encaixe das 80 peças, corpo na tela, poças volta 2.
- **15/12 07:00, release 0.6.41 PAUSADA por disco.** Worktree C:/dev/labirinto-release, ramo release/0.6.41 = 093dafd2a (21e5d594e + conserto do cronômetro; sem poças; 3 junções node_modules: APAGAR antes de git worktree remove). Notas em tmp/rel-0.6.41/notas.md. Cópia da campanha de prova em %APPDATA%/com.labirinto.noite41. A suíte N2 no ramo passou tsc e parou no vitest: o disco caiu a 1,1 GB com outro vitest rodando na main (a memória enche e o arquivo de troca come ~10 GB). Retomar só com NENHUM outro teste/escritor na máquina e ~15 GB livres (candidatos: pastas datadas de graphify-out, cópias de prova antigas com.labirinto.noite e noite40, Temp antigo; ou reiniciar o PC, que devolve ~35 GB). Falta também: acrescentar "transicao/cabine-subindo" e "transicao/cabine-descendo" ao aprovadas.json no ramo e na main; etapas campanha, barranco/lote2 sozinhos, passeio no app Tauri, pacote, bump, build; conselho volta 2; publicar.
- **Escritores na main agora:** encaixe das 80 peças (a098b54870891ae2f), poças volta 2 (a01b0ec14db404ec4), corpo na tela terminando (af452d31601196191; código sem commit na árvore). Quando os três terminarem: congelar a main e rodar a N2 do ramo sozinha.
- **15/12 ~07:30:** poças APROVADAS pelo conselho (volta 2, 25676cfab; fila de provas no work state mecanicas-novas); corpo na tela 7a3a96e20 no conselho volta 1; 80 peças encaixadas (5888e1082, 1793dc3a3; 4 animações desligadas e 2 carimbos a conferir); release 0.6.41 retomada no worktree, sozinha na máquina.

## Próximos passos
0. **14/12 15:55: o dono pausou o mapa novo depois das 30 peças** e pediu foco nas mecânicas (literal no PEDIDOS). Os passos do mapa abaixo esperam ele voltar.
1. Rotina: conferir o R0.1; terminar o R0.2a; depois R0.3 (boneco e peso) e R0.4 (WebView2, 5 jogadoras, fora de foco), números ao dono no formato "Cabem X...". O texto do R0.2b e do R0.3 ainda pede a 5ª volta do conselho, ou o limite de 2 voltas se o dono aceitar.
2. Quando as raias de arte terminarem: encaixar as 80 peças, montar as 16 cenas, fotos e conselho comparando com a imagem do dono.
3. 0.6.41 (o dono disse "preparar agora" às 20:57): esperar a comporta aprovada e o degrau 3 terminarem (ninguém editando `client/src`), então suíte nível 2, teste da campanha, jornada por cliques, conselho. Publicar só com o ok dele.
4. Mapa na cópia da campanha; mesa de 4 h.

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
- **Campanha, névoa, arquivo do mapa e ficha do objeto, 14/12 14:11:** `Test Files 193 passed (193)`, `Tests 1460 passed (1460)`, com as partes 2 e 3 no código.
- **Painel, luz, TV e Visão de jogador, 14/12 14:13:** `Test Files 27 passed (27)`, `Tests 225 passed (225)`.
- **Vinte luzes com ritmo à noite, 14/12 14:07:** p95 do quadro 8,4 ms no mestre e na jogadora, tarefa longa 0.

## Evidência da 0.6.40 (publicada)
- **0.6.40 publicada, 14/12 07:28 a 07:38** (`tmp/rel-0.6.40/publicar-r1.log`, saída 0): "trava: passou (pasta limpa, campanha inteira volta igual)", "assinatura do setup confere com a chave pública do app", "nada bloqueia", "release v0.6.40 publicada com latest.json". Conferido por fora às 07h40: o `latest.json` público diz 0.6.40 e o instalador baixado do GitHub é igual ao compilado (34.608.131 bytes, SHA-256 começando em `5ab1862a`). O site do Lobby respondeu 200, mas na tela de entrada: a versão dele só foi vista no registro do envio.
- **Suíte completa da 0.6.40, 14/12 03:26 a 06:01** (`tmp/triagem/suite-0640-completa.log`, código `aeb4edf02`): tipos 0 erros; unidade 23.749 testes e 0 falhas; navegador 911 passaram e 0 caíram; tempo 124 passaram e 7 caíram, as 7 conhecidas; desempenho 210. As 248 provas que ela regravou em `docs/` foram devolvidas.
- **Medidas da 0.6.40, 14/12 03:26** (`tmp/noite-0640/medidas-040.log`): trocar de cena 274 ms na primeira ida, 164 ms nas seguintes e 185 ms na volta (maior trava 162 ms); passar a vez 169 ms, pior 210; quadro p95 na luta 17 ms e nenhuma trava de 200 ms; 5 entradas juntas, 1,3 a 1,4 s cada, maior trava do mestre 59 ms.
- **Memória em 30 min, 14/12 02:47 a 03:17** (`tmp/noite-0640/memoria-30min.log`): mestre 78,1 para 82,1 MB, jogador 33,6 para 34,8 MB, programa inteiro no Windows 1.536 para 2.060 MB.
