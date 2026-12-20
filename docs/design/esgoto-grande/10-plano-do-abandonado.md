# 10. Plano do esgoto abandonado: engrenagens primeiro, água depois

19/12/2026, das 22h26 às 22h39 (hora do `date`). Análise e plano do Fable 5.2; o Opus constrói, o Fable confere. Só leitura: nada do app, das pastas `fatia/` e `grande/` nem do montador foi mudado. Substitui as seções 2, 3, 5 e 7 do `08-plano-da-expansao.md`; o diagnóstico (seção 1) e o checklist (seção 6) do 08 continuam. **PALPITE** = não medido nem lido no repo. Toda duração traz "conta" ou PALPITE.

## Resumo (para ler ao dono)

1. O esgoto vira um lugar **abandonado**: sem inimigos, sem gente, só o Tri para resgatar. O jogo é puzzle, gás que dá dano, válvulas, pontes inundadas e portas que roteiam a água.
2. A sessão tem **duas partes**. Parte 1: achar **6 engrenagens** com o esgoto parado (as válvulas ficam atrás de grades). Parte 2: com as engrenagens no eixo-mestre o esgoto liga, as grades abrem e começa o circuito da água.
3. Tudo isso se monta com peças que o app já tem. Só uma melhoria de código é recomendada: **a válvula mexer na água sozinha (P1)**.
4. A sessão será de **um jogador só**, e ele resolve rápido. A conta honesta: andar, ler e clicar, sem pensar, dá cerca de **55 minutos** no mapa inteiro (conta com dois PALPITES). As 3 horas só fecham somando o tempo de **resolver** cada puzzle, e esse tempo ainda é PALPITE.
5. Com a régua de hoje, o desenho dá **3h30 de piso** para um jogador que não erra (conta sobre régua PALPITE). Se ele resolver cada puzzle na metade do tempo, cai para cerca de 2 horas. Por isso o plano tem como **medir**: um piso calculado por script antes, e a hora real de cada trecho na primeira sessão.
6. O mapa continua 140 x 96. O que muda é a densidade: mais puzzle por sala, menos sala vazia. O Rio de Baixo deixa de ser opcional.

## 1. A verdade nova

**As ordens do dono (literal, `PEDIDOS.md:39-42`):** 22:24, lugar abandonado, sem inimigos, foco em puzzles, gás com dano, válvulas, pontes inundadas e portas que abrem e fecham para a água passar. 22:26, "gostei só das engrenagens": a primeira parte é achá-las, e só depois as válvulas funcionam. 22:27, por volta de **3 horas no mínimo**, e a duração **medida**, não suposta. 22:29, **um jogador só**, que faz tudo rápido.

| Cai do 08 | Fica do 08 |
|---|---|
| A reviravolta, o chefe em 3 fases, o segundo final do Boro | O tamanho 140 x 96 e os 5 setores (Mercado, Montante, Fornalha, Eclusas, Rio de Baixo com a Obra Velha) |
| Os 7 encontros novos e os 4 da fatia: assembleia, facções, Boro, vigia, catadores, tecelã, sanguessugas; as fichas de Mirta, ratos, rato-rei, lodo e a coisa (as salas ficam) | O Tri como única ficha; o cofre com a senha em duas metades; a grade de câmaras das Eclusas; a onda da descarga como armadilha |
| Comprar nas barracas, favores, patrulha, furtividade | Um relógio só, de 8 segmentos; toda válvula com volta; nenhum setor é ponta (3 ligações ou mais) |
| Itens de cura e o mapa rasgado (ideias do Claude que o dono não quis) | A construção por etapas jogáveis, o montador com ids fixos, a conferência do Fable |
| A régua de 5 minutos por sala (era de grupo, com luta e conversa) | As provas do aceite: busca em grade, densidade, peso |

**O que o dono NÃO pediu, e por isso não entra:** inimigo, NPC vivo, loja, cura, mapa rasgado, segundo relógio, arte nova, andar novo. Código novo: só a P1, e só com o sim dele.

## 2. A régua de tempo refeita (para um jogador só)

**O que se sabe (fato):**
- A fatia (19 lugares, 12 salas com conteúdo) durou no máximo 1 hora **com um grupo**, com lutas e conversa (`PEDIDOS.md:33` e `:36`).
- O dono estimou em 5 minutos a fatia pequena para quem sabe a solução (`PEDIDOS.md:29`).
- O mapa que a T1 tem no disco agora (`grande/map.json`, lido às 22h30) tem 64 salas, 55 pinos e **901 palavras** de texto: a 200 palavras por minuto, são 4,5 minutos de leitura (conta).
- A rota curta da fatia tinha 124 passos (08, seção 1). A patrulha do app anda 2 casas por segundo (`09`, linha 3 da tabela): 124 passos dão 1 minuto (conta; a velocidade do arrasto do jogador não foi medida, PALPITE).

**O que é PALPITE:** quanto um jogador sozinho leva para resolver cada tipo de coisa. Não há medida nenhuma de sessão sem luta, nem de sessão com um jogador só. A mesma fatia, com um jogador, deve durar menos que 1 hora (PALPITE).

**A régua nova, por tipo (minutos de um jogador competente que não erra; tudo PALPITE, a corrigir na primeira sessão):**

| Tipo | Régua | De onde vem o tempo |
|---|---|---|
| Caminhada | casas ÷ 2 por segundo | o script conta as casas da rota |
| Leitura | palavras ÷ 200 por minuto | o script conta as palavras dos pinos |
| Sala de achado (abrir, ler, pegar) | 1 | um gesto e um texto |
| Câmara de gás (decidir e cruzar, ou dar a volta) | 2 | a escolha e o dano |
| Fechadura (senha já sabida, cofre de disco, lock pick) | 2 | o minijogo |
| Válvula simples (girar e ir ver o que mudou) | 2 | ir e voltar |
| Travessia de ponte inundada (achar a válvula, baixar, voltar, cruzar) | 4 | a volta |
| Puzzle de quadro (canos giratórios, fusíveis, combinação) | 6 | resolver na tela |
| Puzzle de água em cadeia (2 a 3 passos) | 8 | entender o que liga a quê |
| Grade das Eclusas (4 válvulas, 16 combinações) | 15 | tentativa e leitura do painel |

**O piso calculado do desenho (conta sobre a régua acima):**

| Parcela | Parte 1 | Parte 2 | Soma |
|---|---|---|---|
| Caminhada (1.500 e 1.800 casas, PALPITE até o script contar) | 12 | 15 | 27 |
| Leitura (meta de 2.400 e 1.200 palavras) | 12 | 6 | 18 |
| Gestos sem pensar (cerca de 60, a 10 s; PALPITE) | 5 | 5 | 10 |
| **Piso mecânico (o que o script mede de verdade)** | **29** | **26** | **55 min** |
| Resolver, pela régua (seção 3: 61 na Parte 1; 87 mais 20 das duas cadeias de apoio na Parte 2) | 61 | 107 | 168 |
| **Piso obrigatório** | **1h30** | **2h13** | **3h43** |

- Tirando os 10 minutos de gestos, que já estão dentro da régua de cada puzzle: **3h33**. É este o número do plano: **piso obrigatório de cerca de 3h30** (conta sobre régua PALPITE).
- **Se a régua estiver 30% alta**, o piso cai para 2h43. **Se o jogador resolver na metade**, cai para 2h09. O piso mecânico de 55 minutos é o único chão firme.
- **Botões para subir o tempo sem redesenhar:** a dificuldade de cada fechadura e de cada puzzle (fácil, normal, difícil); 2 puzzles de quadro de reserva já no mapa, com a porta aberta, que o mestre fecha se o ritmo estiver rápido (mais 12 minutos, conta); 2 engrenagens a mais (mais 20, conta).
- **140 x 96 continua.** Para um jogador, andar rende quase nada (2 casas por segundo): aumentar o mapa só aumenta o cansaço. O que muda é a meta por sala (seção 6, aceite d).

**Metas de contagem (por script):** 6 engrenagens; 17 válvulas ou mais; 12 travessias de ponte inundada ou mais, 8 delas cobertas no começo; 8 bolsões de gás ou mais; 6 puzzles de quadro ou mais (4 das engrenagens e 2 de reserva), fora o eixo; 10 fechaduras ou mais; 2 cadeias de água de 3 elos.

**Como medir (pedido do dono):**
1. **Antes, o piso por script** (`piso-de-tempo`, tarefa T4, e uma prévia a cada etapa): soma as casas da rota obrigatória pela busca do aceite, as palavras de cada pino da rota e os gestos de cada puzzle, e imprime por trecho: mecânico, régua, soma. Se o obrigatório ficar abaixo de 3h30, a etapa ganha puzzle, travessia ou volta. **Piso calculado não é duração real**: o jogador procura, erra, pergunta, e o mestre narra.
2. **Depois, a hora real.** O app já grava hora em quatro lugares: a pista que entra no caderno do jogador quando ele lê um pino (`ClueEntry.at`, `client/src/net/protocolo/mensagensDoMestre.ts:327-334`), o recado (`NoteEntry.at`, `:288-291`), o chat (`ChatEntry.at`, `:607-609`) e a viagem entre cenas (`TravelLogEntry.at`, `client/src/lib/travelLog.ts:8-11`). **Não achei** registro com hora de porta aberta, alavanca puxada, estado trocado ou entrada em sala (procurei por nome; PALPITE de que não existe).
   - **Sem código (vale já):** cada setor e cada puzzle abre com um pino de texto, então a hora de leitura de cada pino marca o trecho. PALPITE: não conferi se o caderno fica gravado depois da sessão nem como exportá-lo; a T4 confere. Garantia barata: o mestre digita uma palavra no chat a cada marco ("fornalha"), e o chat guarda a hora.
   - **Plano B, no papel:** a folha de tempos de 1 página (uma linha por trecho: previsto, hora em que entrou, hora em que saiu).
   - **Proposta de código P7 (levar ao dono depois da P1, uma por vez):** o diário da sessão com hora, uma linha por acontecimento (pino lido, alavanca, estado, porta, primeira entrada em sala, relógio), com exportar. A folha de tempos se preencheria sozinha. Custo PALPITE: S a M.

## 3. O desenho

**As duas partes, com peças que existem.**
- Um estado da aventura **"Esgoto" (Parado, Funcionando)**, que começa em Parado. O estado move porta, luz, zona oculta e pino (`09`, linha 1; `client/src/lib/estadoDoMundo.ts`).
- **Válvula travada = válvula atrás de uma grade.** Cada válvula fica num nicho fechado por uma grade que depende do estado: Parado, trancada; Funcionando, aberta. Uma luz verde ao lado acende junto. Tudo pelo app, provado na T0 (`09`, linha 1). As 5 válvulas que já existem ganham o nicho no montador (não na pasta `fatia/`).
- **O eixo-mestre**, na casa das máquinas (o centro do mapa). Três jeitos de montar, do melhor ao pior:
  1. **Puzzle de encaixe:** um quadro com 6 encaixes onde o jogador põe as engrenagens da mochila; completo, abre a porta da sala de partida (`client/src/puzzles/tipos.ts:97-129`, até 12 encaixes na `:54`; o desfecho abre a porta ligada, `:228-239`). Zero gesto do mestre. **PALPITE: a T0 não sondou o puzzle por script.**
  2. **Tampas com mecanismo:** 6 portas em fila, cada uma com a fechadura Mecanismo pedindo uma engrenagem (`client/src/lib/fechaduras/tipos.ts:75-82`; provado na T0, `09`, linha 2). Zero gesto.
  3. **O mestre aprova:** a alavanca de partida pergunta ao mestre (Deixar ou Recusar), e ele deixa quando vê as 6 peças. 1 gesto.
- Na sala de partida, a **alavanca de partida** (objeto da lista `OBJETOS_QUE_MUDAM_O_MUNDO`, `client/src/regras/mundoQueMuda.ts:28-36`) troca o estado para Funcionando sem perguntar.
- **Cada etapa é jogável:** o quadro pede só as engrenagens que já existem no mapa (3 depois da T1b, 6 depois da T2).

**O que trava a exploração na Parte 1 (sem mexer na água):** o gás (dano), as pontes que já começam cobertas (a água Alta com "Barra a passagem" cobre ponte e degraus; na Baixa, passam: `client/src/lib/agua/regra.ts:24-28` e `:120`), as portas com fechadura ou chave (`09`, linha 2), as salas escuras e o vapor (vê-se 2 casas, `client/src/lib/hazards.ts:50`). A busca do aceite prova que a água do começo deixa chegar às 6 engrenagens.

**As 6 engrenagens** (item de mochila em pino; a "Lista do capataz", no suporte vazio da sala da roda, dá uma charada por peça):

| # | Onde | O que pede (régua) | Pistas (3) | Jeitos | A falha custa | A volta |
|---|---|---|---|---|---|---|
| G1 | Beco do tanque (A) | achado e fechadura (3) | lista; diário; a caixa aberta à vista | lock pick, ou a chave do acampamento | nada: é a que ensina | porta do beco |
| G2 | Ninho (sul do centro) | gás, escuro, quadro de canos (9) | lista; marcas de arrasto; o esquema na sala do relógio de pressão | pelo canal seco com gás (curto) ou pela banqueta (longo); com a máscara, sem dano | dano do gás; o quadro errado castiga com dano (`puzzles/tipos.ts:241-246`) | galeria do lodo |
| G4 | Depósito do croque (Montante) | fechadura e quadro (8) | lista; a sala das réguas; a placa do depósito | o quadro, ou forçar com o croque (gesto do mestre) | senha errada trava por um tempo | Poço de serviço (só abre deste lado) |
| G5 | Depósito da Fornalha | gás, vapor, quadro de fusíveis (11) | lista; o esquema na sala das caldeiras; o ronco da fornalha | pelo corredor do vapor ou pela banqueta de fora | dano; no vapor vê-se 2 casas | túnel do carvão (só abre deste lado) |
| G6 | Casa de manobra (Eclusas) | 2 câmaras de gás, labirinto fixo, fechadura, quadro (13) | lista; o painel das eclusas; as teias nas câmaras sem saída | 2 caminhos pela grade parada | dano; beco de câmara | galeria do sul |
| G3 | Cofre do capataz (Mercado) | juntar a senha e abrir (4) | meia senha na Fornalha, meia nas Eclusas; o livro de contas | a senha, ou arrombar (gesto do mestre) | senha errada trava | escadaria da represa |

Mais 10 achados de apoio (lista, chave, máscara, tocha, croque, corda e 4 pistas: 10) e o eixo (3). Soma da Parte 1 pela régua: **61** (conta). O cofre é a última: pede duas idas, mas o jogador já está nesses setores atrás da G5 e da G6.

**Um jogador só, sem cansar:** a casa das máquinas é o centro, e cada setor volta a ela por uma porta que só abre do lado de lá (`setDoorOpensFrom`, `client/src/lib/fabricaDoMapa/portas.ts:418`; a fatia já usa uma). O jogador não precisa entregar peça por peça: junta e entrega quando passar. Regra do aceite: nenhuma volta obrigatória com mais de 60 casas sem um ponto de conteúdo.

**A Parte 2: a espinha da água.** Ligar o esgoto abre as grades de manobra. O alvo fica à vista desde a Parte 1: o **corredor das quatro trancas**, na cisterna, com 4 grades em fila e 4 luzes apagadas, antes da comporta-mestra. Cada grade depende de um estado, a "linha" de um setor. A última válvula de cada linha é um pino Alavanca que troca uma água e um estado no mesmo puxão (`client/src/types/mapa/pinos.ts:495-508`). Cada tranca também cede no arrombar (gesto do mestre, +1 no relógio): nenhuma é trava de um jeito só.

| Setor (tema, marco, luz) | A linha da Parte 2 (régua) | Pistas | Jeitos | A falha custa | Liga-se a |
|---|---|---|---|---|---|
| **N. Montante** (cantaria molhada; os 2 poços da chuva; luz fria) | **Cadeia 1, 3 elos (18):** a Válvula de B baixa o coletor; a ponte baixa e a banqueta aparecem e levam ao tanque; o Registro da descarga esvazia o tanque; no fundo seco está a válvula da Linha Norte. Depois, a galeria vira a onda: correr de nicho em nicho | manômetro do hub; sala das réguas; a régua pintada na parede do tanque | voltar pela galeria (a onda) ou pela banqueta | a onda leva até a rampa: +1 | galeria norte de C (2 vãos); bueiro de A; coletor B; Mercado |
| **O. Fornalha** (ferro e canos; a fornalha que puxava o ar do esgoto, `04`, seção 1.3; luz laranja) | **Cadeia 2, 3 elos (14):** o registro do resfriamento baixa o canal; 2 pontes de laje aparecem; do outro lado, a válvula do vapor abre 2 portas; atrás delas, a válvula da Linha Oeste | esquema na sala das caldeiras; o chiado atrás da porta; a cor do cano | pela ordem certa, ou pelo túnel do carvão (por fora, mais longo) | vapor solto com o canal alto fecha a porta de volta (volta girando de novo); gás: dano | casa das máquinas; sala do desvio; vertedouro; Mercado |
| **E. Eclusas** (tijolo, teias, salas escuras; a grade de 9 câmaras) | **A grade (23):** 4 válvulas; cada uma move 2 ou 3 grades (um estado) e 1 água de câmara com ponte. Alvo: a câmara 9, com a válvula da Linha Leste | o painel mostra as 16 combinações; marcas de água nas paredes | 2 combinações servem; a volta pelo sul existe | câmara errada alaga a ponte (dá a volta); a válvula vermelha: +1 | sala do relógio de pressão; ninho; Rio de Baixo |
| **R. Rio de Baixo e Obra Velha** (caverna, cogumelos-lanterna, pedra antiga; o pórtico) | **Linha Sul (24):** o registro do rio baixa o rio e 2 travessias de pedra aparecem; a gruta dos esporos (gás); o pórtico pede 3 sinais vistos em 3 setores (Selo rúnico, `fechaduras/tipos.ts:7`); o Dreno Velho é a válvula da linha | sinais na sala das réguas, no painel das eclusas e na sala das caldeiras | o selo, ou a fenda alagada (só com o rio baixo) | selo errado: dano; esporos: dano | caverna de fungos; vertedouro; galeria do lodo; Eclusas |
| **M. Mercado abandonado** (represa seca, barracas vazias, a tribuna; luz quente) | **Apoio (8):** as bombas baixam o anel da casa do capataz; a descarga de emergência é armadilha (+2) | o livro de contas; o quadro das bombas | bombas, ou a corda com gancho | descarga: +2 | antecâmara de C; casa das máquinas; Montante; Fornalha |
| **Centro** (a fatia) | **Apoio (12):** desvio, sifão e vertedouro. **Final (8):** a roda (do cofre) fecha a Grande Comporta, o leito seca, as 4 trancas, a comporta-mestra, soltar o Tri | manômetros; painel dos canais | leito seco ou sifão | relógio | tudo |

Soma da Parte 2 pela régua: 18 + 14 + 23 + 24 + 8 = **87**, mais as duas cadeias de apoio, **20** (conta).

- **O Mercado, o que muda no que a T1 constrói:** sem assembleia, Boro, vigia nem venda; os 3 itens das barracas viram achados; as pistas da reviravolta viram pistas das engrenagens; o cofre guarda a roda e a G3; as duas alavancas de lá passam a ficar atrás de grade de manobra. Nada é refeito.
- **O Rio de Baixo vira obrigatório** (era opcional no 08): sem a Linha Sul o piso cai 24 minutos (conta).
- **Puzzle que pede duas mãos ao mesmo tempo: nenhum.** Troquei: a corrida de 4 rodadas vira sequência (abrir, descer, soltar); a onda é "puxa e corre", um jogador; o puzzle de cooperação do app (`client/src/puzzles/cooperacao/`) não entra.
- **O relógio, um só, de 8 segmentos.** Parado em 0 na Parte 1 (a água está parada; o Tri grita, preso, com água na cintura). Começa quando o esgoto liga: a água volta a correr, e a placa do eixo avisa antes. Sobe: cada linha ligada (+1), a válvula vermelha, a onda, arrombar uma tranca, a descarga de emergência (+2). Desce: o desvio ao vertedouro (−2, uma vez), as bombas (−1, uma vez). Congela com a Grande Comporta fechada. Em 4, 6 e 8, o bolsão sobe; em 8, o resgate fica mais caro e o Tri não morre. A T3 entrega a tabela; alvo: de 5 a 7 no final.

## 4. Itens e puzzles de achar objetos

- **Cura: nenhum item.** O dono disse "gostei só das engrenagens" (`PEDIDOS.md:40`). O dano do gás fica com a mesa dele. Se pedir de novo, as 4 ideias estão em `PEDIDOS.md:38`.
- **Mapa rasgado: fora**, pela mesma ordem.
- **As engrenagens: o puzzle de achar objetos da sessão** (seção 3). Peças: item em pino, mochila, puzzle de encaixe ou fechadura Mecanismo, estado da aventura.
- **Achar e juntar informação, que já estava no 08 e não é item novo:** a senha do cofre em duas metades e os 3 sinais do pórtico.
- **Itens de apoio que já existem no mapa** (17 pinos com item em `grande/map.json`, lidos por script): a Roda da Grande Comporta, 2 máscaras de fuga (com ela o mestre responde "Nada" ao gás), a tocha de piche, o croque, a corda com gancho, a chave da grade, a chave de manobra e a tábua encalhada. Nenhum novo além das 6 engrenagens.

## 5. O que o mestre faz à mão, e a P1

**O que nenhuma peça faz sozinha hoje:**
- **O gás pergunta ao mestre a cada entrada** (Dano, Envenenado, Nada); a resposta pronta vira só o primeiro botão: "nada sai sozinho" (`client/src/types/mapa/gas.ts:22-27`; o dano vai de 1 a 99, `client/src/regras/gas.ts:13`). É 1 clique por entrada.
- **A comporta e a sala que inunda só o mestre mexe**; uma alavanca troca 1 água só (`client/src/lib/lever.ts:39-42`); o estado não alcança água, comporta nem enchente (`01`, lacunas 1 e 2).
- **A onda** é o botão "Avançar esteiras" a cada rodada, e **o vapor** não liga por estado (`09`, linhas 4 e 5). Saída sem código: o vapor fica sempre ligado.
- **A patrulha saiu** do desenho (não há quem patrulhe).

| | Sem a P1 | Com a P1 |
|---|---|---|
| Ligações à mão | cerca de 12 blocos: 6 no centro (Válvula de B, desvio, Grande Comporta, comporta-mestra, o bolsão em 4, 6 e 8, a porta de ferro), 2 na Montante, 1 na Fornalha, 1 no Rio de Baixo, 1 a 2 no Mercado, 0 nas Eclusas | cerca de 5: o relógio, a onda, o clique do gás, os arrombamentos e a Grande Comporta (decisão de 14/12) |
| O que a válvula consegue | baixar ou subir **uma** água e mover portas. "Rotear" é meio fingido: a água sai daqui, e o mestre a põe ali | uma válvula baixa um canal, sobe outro, fecha a comporta (o leito seca e vira caminho) e esvazia uma sala: é a porta que abre e fecha para a água passar, ao pé da letra |
| O ritmo | com um jogador só não há conversa de mesa para cobrir a pausa: cada ajuste do mestre aparece. PALPITE: 1 gesto de até 2 cliques por puzzle passa; 3 cliques em painéis diferentes quebram | o mestre narra e cuida do relógio |

**Recomendo: sim, fazer a P1.** Ela é o coração da Parte 2. Custo: **M** pelo 01 (lacuna 1; a lacuna 2 sai junto como S); PALPITE meu: 1 a 2 dias de um programador, com o caso novo no teste da campanha inteira. Sem ela o esgoto funciona, desenhado para 1 água por válvula; com ela, a T3b religa as águas por estado.

**A pergunta ao dono (uma só, agora):** "Quer que eu faça a válvula mexer sozinha na água: baixar um canal, subir outro, fechar a comporta e esvaziar a sala, tudo num giro do jogador? Recomendo sim: é uma melhoria média de código, e sem ela o senhor ajusta a água à mão umas 12 vezes na sessão, em vez de umas 5."

## 6. A fila de construção

Um construtor por vez no mapa. Aceites (a) a (h) do 08 continuam; mudam os de baixo.

| # | Tarefa | Aceite, com prova |
|---|---|---|
| T1 | **Em curso (Opus):** a base 140 x 96, o Mercado e a Montante abandonados | o do 08, sem fichas de criatura (o arquivo de 22h30 já tem só o Tri) |
| T1b | **As duas partes na base.** Primeiro passo, uma sonda de 1 execução: o puzzle de encaixe e um puzzle de quadro montados por script, e a porta com puzzle e chave. Depois: o estado Esgoto, o eixo-mestre, a sala de partida, as grades de manobra nas 5 válvulas, as G1, G2 e G4, o cofre com a G3, as 4 trancas na cisterna, o relógio parado na Parte 1 | (p1) busca com `validateTokenMove` (`client/e2e/esgoto/busca.ts`): com Esgoto em Parado e nenhuma alavanca, **nenhum pino de válvula é alcançável** e todas as engrenagens da etapa são, sem gesto do mestre; (p2) com Funcionando, todas as válvulas; (p3) o eixo abre com as peças e não abre com uma a menos; (p4) a casa do capataz é alcançável na Parte 1 (hoje o anel está em Alta no arquivo) |
| JL1 | **Teste do jogador-leitor**, rodada 1 (seção 7), e a conferência curta do Fable | relatório; nenhum puzzle obrigatório marcado "não dá só com o que vi" |
| T2 | **Fornalha e Eclusas:** G5, G6, as meias senhas, as Linhas Oeste e Leste | (p1) a (p3) com 6 engrenagens; a cadeia 2 provada por busca em 3 passos (antes de cada elo, o seguinte não é alcançável); a grade com 2 combinações que servem |
| T3 | **Rio de Baixo e Obra Velha:** a Linha Sul, o final e a tabela do relógio | o Tri solto com as 4 linhas; a cadeia 1 provada em 3 passos; a tabela do relógio |
| T3b | **Só se a P1 entrar:** religar as águas por estado | cada válvula mexida 2 vezes volta ao arquivo; as ligações à mão contadas: 5 ou menos |
| T4 | **A folha do mestre:** cola, roteiro, folha de tempos e o script `piso-de-tempo` | cada nome em negrito existe no mapa; **o piso obrigatório impresso dá 3h30 ou mais**, com o mecânico à parte; toda duração traz "conta" ou PALPITE |
| JL2 e T5 | Jogador-leitor, rodada 2, e a conferência do Fable (checklist do 08, seção 6) | os 12 itens do 08, mais as contagens da seção 2 |

**Aceites que mudam em todas as etapas:**
- **(d) Densidade:** nos setores novos, **20% ou menos de salas sem nada** (era 30%); nenhuma sala com mais de 60 casas sem ponto de conteúdo; rocha entre 50 e 65%.
- **(i) Mão:** **2 ligações à mão ou menos por setor novo** (era 4) e 1 ou menos por puzzle.
- **(j) Cada puzzle e cada perigo** tem na cola: o que pede, as 3 pistas, 2 ou 3 jeitos, o que a falha custa e a volta.
- **(l) Contagem por script** das metas da seção 2, e o piso por trecho.
- **(f) Peso:** como no 08, contra `docs/desempenho/limites.json` (parado 58 fps, ficha 55 fps, p95 até 20 ms, tarefa longa até 100 ms), no mestre e na jogadora, dizendo que é servidor de desenvolvimento.

## 7. O teste de jogador-leitor (protocolo)

1. **O que a jogadora recebe:** só o recorte dela, o mesmo que o app manda (`filterMapForPlayer`, `client/src/lib/fogFilter.ts`): as salas, portas e objetos que a ficha enxerga, o texto dos pinos que leu, a mochila e as recusas ("a água barra a passagem"). Um arreio em `client/e2e/esgoto/` (a T1b o escreve, sobre `e2e/helpers/lanDeMentira.ts`) devolve isso em texto a cada passo e aceita os gestos dela: andar, abrir, ler, pegar, puxar, usar a chave, digitar a senha.
2. **O que NÃO recebe:** a cola, o roteiro, o `map.json`, o montador, este plano. Se o pedido ao agente contar a solução, a rodada não vale.
3. **Como joga:** um agente novo, sozinho, com a regra de passo e de visão do app. Lê cada pino, olha cada objeto, entra em cada sala, anota num caderno e só então decide. Um mestre-robô faz as ligações à mão da cola, sem dar dica.
4. **O que relata, por trecho:** onde faltou pista; onde o texto confunde; becos sem prêmio; puzzle que não dá para resolver só com o que viu; onde precisou adivinhar. E os números: casas andadas, palavras lidas, gestos, a parte do mapa vista e, pela régua, o tempo de cada trecho.
5. **Quando roda:** depois da T1b e depois da T3.

**O limite, dito sem enfeite:** ele mede o piso de **leitura e de caminho** com número, e acha pista que falta. **Não mede duração de mesa nem diversão:** não cansa, não se entedia, lê em velocidade de máquina, e os minijogos de tela entram pelo gabarito, com o tempo da régua. Um agente sozinho se parece mais com a sessão de um jogador do que com a de um grupo, mas não substitui o jogador do dono.

## 8. Riscos, decisões e contradições

**Decisões do dono, uma por vez, nesta ordem:**
1. **A P1** (a pergunta da seção 5). Recomendo sim.
2. **Puzzles de tela (canos giratórios, fusíveis, combinação) nas portas?** São peças do app (`client/src/puzzles/`), não código novo, mas não são "de água". Recomendo sim: os 4 das engrenagens valem 24 dos 168 minutos de resolver (conta: 4 a 6 minutos); trocados por fechadura comum (2 minutos cada), o piso cai de 3h33 para cerca de 3h15, e somem os 12 minutos de reserva.
3. **O diário da sessão com hora (P7)**, só depois da primeira sessão mostrar se a folha de papel basta. Recomendo esperar.

**Decisões do Claude, que o dono pode trocar:** 6 engrenagens; o relógio parado na Parte 1; as 4 trancas em fila, cada uma arrombável; o Rio de Baixo obrigatório; o vapor sempre ligado; o cofre como última engrenagem.

**Contradições achadas (relato; nada resolvido fora deste documento):**
- `PEDIDOS.md:36` diz que a régua de 5 minutos por sala "vale como está" (prova com grupo). O dono disse depois que a sessão é de **um jogador**. A régua de grupo não serve; a nova é PALPITE.
- A meta era "2 a 4 horas" (`PEDIDOS.md:29`). Agora é "3 horas no mínimo" (`:41`), com um jogador (`:42`). Vale a última.
- `PEDIDOS.md:39` deixava os itens de cura; `:40` os tira. Vale a `:40`.
- O pedido é que o piso por script passe de 3 horas. O que o script mede de verdade (andar, ler, clicar) dá cerca de 55 minutos neste tamanho; o resto vem da régua, que é PALPITE. Mantive os dois números separados.
- A D3 do `PLANO.md` diz que a cheia já acontece e o grupo não a dispara. Com as válvulas mortas na Parte 1, um relógio correndo puniria sem dar remédio; por isso ele fica parado e começa quando o esgoto liga, com aviso na placa.
- O `PLANO.md`, seção 2, diz que só a Grande Comporta é trava dura. O eixo das engrenagens é uma segunda, pedida pelo dono. As 4 trancas ficaram arrombáveis para não ser a terceira.
- O 08 dava o Rio de Baixo como opcional e 4 ligações à mão por setor. Com 3 horas de piso e um jogador, viram obrigatório e 2.
- No arquivo de 22h30 o anel da casa do capataz está em Alta. O cofre é engrenagem da Parte 1, sem válvula. PALPITE: não conferi se há outro caminho; a T1b prova (p4).
- A cola de `grande/` no disco às 22h30 ainda fala de assembleia, Boro e vigia; o mapa já tem só o Tri. É a T1 no meio do trabalho, não um erro.
- "Gás que dá dano": no app o dano sai por um clique do mestre, não sozinho (`types/mapa/gas.ts:26`).
- O cofre aceita uma fechadura só (`09`): a senha é a fechadura; arrombar é gesto do mestre.

**Riscos:**
- **A régua é PALPITE.** Só a primeira sessão do jogador corrige. Freios: os botões da seção 2 e a folha de tempos.
- **Andar sem fazer nada.** Um jogador sozinho cansa de volta vazia. Freios: as portas de mão única até o centro, a regra das 60 casas e o lugar que muda na Parte 2 (o que estava coberto aparece).
- **A Parte 1 parecer só caça de chave.** Cada engrenagem tem um perigo diferente (gás, escuro, vapor, labirinto).
- **A sonda do puzzle falhar.** Há os jeitos 2 e 3 do eixo; os puzzles de quadro viram fechaduras e o piso cai (decisão 2).
- **Mestre ocupado sem a P1.** O teto de 1 gesto por puzzle e o desenho de 1 água por válvula.
- **O que não se sabe até a primeira sessão real:** o tempo de resolver cada tipo de puzzle, a velocidade do arrasto, quanto o mestre narra, e se o jogador lê tudo ou pula.
