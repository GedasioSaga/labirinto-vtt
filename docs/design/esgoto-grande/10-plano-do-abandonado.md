# 10. Plano do esgoto abandonado: engrenagens primeiro, água depois

19/12/2026. Versão 1 das 22h26 às 22h39 (commit `34649b2de`); **versão 2 das 22h41 às 22h50** (hora do `date`), por 3 ordens novas do dono. Análise e plano do Fable 5.2; o Opus constrói, o Fable confere. Só leitura: nada do app, das pastas `fatia/` e `grande/` nem do montador foi mudado. Substitui as seções 2, 3, 5 e 7 do `08-plano-da-expansao.md`; o diagnóstico (seção 1) e o checklist (seção 6) do 08 continuam. **PALPITE** = não medido nem lido no repo. Toda duração traz "conta" ou PALPITE.

## Resumo (para ler ao dono)

1. O esgoto é um lugar **abandonado**: sem inimigos, sem gente, só o Tri para resgatar. O jogo é puzzle, gás que dá dano, válvulas, pontes inundadas e portas que roteiam a água.
2. **Duas partes.** Parte 1: achar **6 engrenagens** com o esgoto parado (as válvulas ficam atrás de grades). Parte 2: com as engrenagens no eixo-mestre o esgoto liga, as grades abrem e começa o circuito da água.
3. **Quem gira a válvula é o jogador**, no mapa dele; o app aplica e mostra a todos. A automação que o senhor aprovou (cada válvula, alavanca ou roda com a sua lista de efeitos) entra como peça pronta a partir da etapa T3b. Há um plano B de uma linha, caso ela não venha.
4. **Nenhuma história para ler.** O mapa só leva rótulo curto e neutro (nome da válvula, número do eixo, esquema). Cada setor deixa 3 lugares vazios para o senhor pôr a sua história.
5. **"Triplica":** a conta honesta. A parte firme (andar, ler, clicar) vai de cerca de 58 minutos para cerca de **1h40**, não para 2h45. Passar disso, neste tamanho de mapa, só com volta vazia, texto ou clique repetido, que é enrolação. O que cresce de verdade é a quantidade de coisa para fazer: de 59 para **134** (2,3 vezes).
6. Com a régua de resolver, que ainda é PALPITE, o piso fica entre **3h53** (se ele resolver tudo na metade do tempo) e **6h55** (se a régua estiver certa). Pode virar duas noites. Por isso a construção é em **4 camadas, cada uma jogável e medida**: o senhor para na camada em que o tempo bastar.
7. O mapa continua 140 x 96.

## 1. A verdade nova

**As ordens do dono (literal, `PEDIDOS.md:39-42`, `:46` e `:47`):** 22:24, abandonado, sem inimigos, foco em puzzles, gás com dano, válvulas, pontes inundadas e portas que abrem e fecham para a água passar. 22:26, só as engrenagens: a primeira parte é achá-las, e só depois as válvulas funcionam. 22:27, por volta de 3 horas no mínimo, medidas. 22:29, um jogador só. 22:41, sim à válvula que mexe na água, ampliada para uma **mecânica de automação** de tudo que se puxa ou gira; e "55 minutos, muito pouco. Triplica. Adiciona mais coisa pra fazer dentro desse local." 22:43, "tire as histórias para ler [...] a história sou eu que faço." 22:44, o jogador clica nas válvulas.

| Cai | Fica |
|---|---|
| A reviravolta, o chefe, os 11 encontros, as facções, a venda, a patrulha, as fichas de criatura | 140 x 96 e os 5 setores (Mercado, Montante, Fornalha, Eclusas, Rio de Baixo com a Obra Velha) |
| Itens de cura e o mapa rasgado | O Tri como única ficha; o cofre com código em duas metades; a grade das Eclusas; a onda como armadilha |
| **Toda história para ler:** diários, bilhetes, livro de contas, registros, a "lista do capataz", a senha em forma de frase | Um relógio só, de 8 segmentos; toda válvula com volta; nenhum setor é ponta |
| A régua de 5 minutos por sala (era de grupo, com luta e conversa) | As etapas jogáveis, o montador com ids fixos, a conferência do Fable |

**O que o dono NÃO pediu, e não entra:** inimigo, NPC vivo, loja, cura, mapa rasgado, texto de história, segundo relógio, arte nova, andar novo, mapa maior. Código novo: só a automação (aprovada; o plano dela é de outro agente, em `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md`, que às 22h46 ainda não estava no disco).

## 2. A régua de tempo e a conta do "triplica"

**O que se sabe (fato):**
- A fatia (19 lugares) durou no máximo 1 hora **com um grupo**, com lutas e conversa (`PEDIDOS.md:33` e `:36`). Com um jogador só, a mesma fatia deve durar menos (PALPITE).
- O mapa da T1 no disco às 22h30 (`grande/map.json`) tinha 64 salas, 55 pinos e 901 palavras: 16 por pino.
- A patrulha do app anda 2 casas por segundo (`09`, linha 3 da tabela). A velocidade do arrasto do jogador não foi medida (PALPITE).

**O que é PALPITE:** quanto um jogador sozinho leva para resolver cada tipo de coisa. Não há medida nenhuma.

**A régua por tipo (minutos de um jogador competente que não erra; tudo PALPITE, a corrigir na primeira sessão):**

| Tipo | Régua | | Tipo | Régua |
|---|---|---|---|---|
| Caminhada | casas ÷ 2 por segundo | | Travessia de ponte inundada (achar a válvula, baixar, voltar, cruzar) | 4 |
| Leitura de rótulo | palavras ÷ 200 por minuto | | Puzzle de tela (canos giratórios, fusíveis, combinação) | 6 |
| Achado (abrir e pegar) | 1 | | Cadeia de água (entender o que liga a quê) | 8 |
| Câmara de gás, fechadura, válvula solta | 2 cada | | Grade das Eclusas (4 válvulas, 16 combinações) | 15 |

**A conta, camada por camada** (a parte firme é o que um script conta: casas, palavras e gestos; os gestos foram contados um a um desta vez: pino 4 s, porta 3 s, item 5 s, válvula 10 s, fechadura 30 s, puzzle de tela 60 s, tudo PALPITE):

| Camada | O que entra | Parte firme | Piso com a régua |
|---|---|---|---|
| C1 | O plano de 22h39 sem a história: 6 engrenagens, 17 válvulas, 12 travessias, 8 bolsões de gás, 6 puzzles de tela, 10 fechaduras | 58 min (andar 27, ler 6, gestos 25) | 3h21 (conta: 27 + 6 + 168) |
| C2 | **Água, com a automação:** válvulas e alavancas de 17 para 40, travessias de 12 para 24, cadeias de 2 para 7, gás de 8 para 16 com ventilação | 80 min (mais 7 de andar, 8 de água que leva tempo, 7 de gestos) | 5h40 (mais 15 e mais 124 da régua) |
| C3 | **Puzzles de tela** de 6 para 14 e fechaduras de 10 para 16 (depende da decisão 1 da seção 8) | 94 min | 6h42 (mais 2 e mais 60) |
| C4 | **12 selos de manobra** para colecionar e **6 desafios opcionais** com prêmio | 98 min | 6h55 (mais 1 e mais 12); os desafios, opcionais, somam 48 |

- **A parte firme chega a 1h38, 1,7 vez os 58, e não ao triplo (2h54).** Faltariam 76 minutos de mão e pé. Só haveria três jeitos de consegui-los, e os três são enrolação para um jogador só: (1) andar mais 9.000 casas, o que pede mapa maior ou volta vazia; (2) ler mais 15.000 palavras, o que o dono proibiu; (3) mais 76 puzzles de tela, o mesmo tipo repetido 5 vezes por setor.
- **Parte do salto de 55 para 98 é só contagem mais fina.** O número de 22h39 contava 60 gestos por alto e 18 minutos de leitura que agora saiu. Com a contagem de hoje, o plano antigo dá 58.
- **O que triplica de verdade é a quantidade de coisa:** 59 unidades (6 + 17 + 12 + 8 + 6 + 10) viram 134 (6 + 40 + 24 + 16 + 14 + 16 + 12 + 6): 2,3 vezes. Chegar a 3 vezes (177) pede mais 43, e aí o setor começa a repetir o mesmo puzzle.
- **Se a régua estiver 30% alta**, o piso final cai de 6h55 para 5h06; **se o jogador resolver na metade**, para 3h53 (conta: 51 firmes sem os gestos, mais a régua de 364).
- **Onde "mais coisa" vira enrolação:** volta sem nada novo no caminho; texto que não muda nenhuma decisão; esperar a água sem ter o que fazer; o terceiro puzzle de tela igual no mesmo setor; fechadura sem pista (tentativa e erro); coleção sem prêmio.

**Metas de contagem (por script), no fim das 4 camadas:** 6 engrenagens; 40 válvulas e alavancas; 24 travessias de ponte inundada, 16 cobertas no começo; 16 bolsões de gás, 8 com ventilação; 14 puzzles de tela, fora o eixo; 16 fechaduras; 7 cadeias de água (4 linhas de 4 a 5 elos e 3 entre setores); 12 selos; 6 desafios opcionais. Por setor: 5 válvulas, 3 travessias, 2 bolsões de gás, 2 puzzles de tela e 2 selos, ou mais.

**Texto: teto, não meta.** 12 palavras por pino e 1.800 no mapa, no máximo; nenhum nome de personagem, nenhuma frase que conte o que aconteceu. O arquivo de 22h30 tem 16 palavras por pino e 7 itens de história: a T1b corta.

**Como medir (pedido do dono):**
1. **Antes, o piso por script** (`piso-de-tempo`, com uma prévia a cada etapa): imprime por trecho as casas da rota obrigatória, as palavras, os gestos e a régua. **Piso calculado não é duração real**: o jogador procura, erra e pergunta, e o mestre narra a história dele.
2. **Depois, a hora real.** O app já grava hora quando o jogador lê um pino (`ClueEntry.at`, `client/src/net/protocolo/mensagensDoMestre.ts:327-334`), no recado (`:288-291`), no chat (`:607-609`) e na viagem entre cenas (`client/src/lib/travelLog.ts:8-11`). **Não achei** registro com hora de porta, alavanca, estado ou entrada em sala (procurei por nome; PALPITE de que não existe).
   - **Sem código:** cada puzzle tem um pino de rótulo, e a hora em que ele é lido marca o trecho (PALPITE: não conferi se o caderno fica gravado depois da sessão; a T4 confere). Garantia barata: o mestre digita uma palavra no chat a cada marco.
   - **Plano B, no papel:** a folha de tempos de 1 página (previsto, hora em que entrou, hora em que saiu).
   - **Proposta P7, para depois:** o diário da sessão com hora, que preencheria a folha sozinho. Custo PALPITE: S a M. A automação pode trazer isso de carona (cada efeito rodado já é um acontecimento), PALPITE.

## 3. O desenho

**Quem aciona é o jogador.** Toda válvula, alavanca e roda do esgoto é tocada na tela dele, com a ficha encostada; o mestre é a fonte da verdade (aplica e manda a todos). Há dois caminhos no app: o pino Alavanca, que troca 1 água e 1 estado no mesmo puxão (`client/src/types/mapa/pinos.ts:495-508`; o host aplica na hora, `01`, linha "A válvula"), e o objeto que muda o mundo (`handleObjetoAcionar`, `client/src/net/sessao/portasEPinosNaSessao.ts:645`). O padrão de fábrica pergunta ao mestre antes (`perguntar: true`, `client/src/regras/mundoQueMuda.ts:44`): **no esgoto, toda válvula vai com `perguntar: false`**. O toque do jogador até o estado não foi provado na T0 (`09`, PALPITE): a T1b prova de ponta a ponta.

**As duas partes, com peças que existem.**
- Um estado **"Esgoto" (Parado, Funcionando)**, que começa em Parado. O estado move porta, luz, zona oculta e pino (`09`, linha 1; `client/src/lib/estadoDoMundo.ts`).
- **Válvula travada = válvula atrás de uma grade** que depende do estado: Parado, trancada; Funcionando, aberta, com uma luz verde que acende junto (provado na T0, `09`, linha 1). O jogador só consegue tocar a válvula depois que o esgoto liga.
- **O eixo-mestre**, na casa das máquinas (o centro). Três jeitos, do melhor ao pior: (1) **puzzle de encaixe** com 6 encaixes para as engrenagens da mochila, que completo abre a sala de partida (`client/src/puzzles/tipos.ts:97-129` e `:228-239`; PALPITE: não sondado por script); (2) **6 tampas em fila com a fechadura Mecanismo**, uma engrenagem cada (`client/src/lib/fechaduras/tipos.ts:75-82`; provado, `09`, linha 2); (3) a alavanca de partida pergunta ao mestre, que deixa ao ver as 6 peças (1 gesto).
- Na sala de partida, a **alavanca de partida** (`OBJETOS_QUE_MUDAM_O_MUNDO`, `client/src/regras/mundoQueMuda.ts:28-36`) troca o estado para Funcionando.

**O que trava a Parte 1, sem mexer na água:** o gás (dano), as pontes que já começam cobertas (a água Alta com "Barra a passagem" cobre ponte e degraus; na Baixa, passam: `client/src/lib/agua/regra.ts:24-28` e `:120`), as portas com fechadura ou chave (`09`, linha 2), as salas escuras e o vapor (vê-se 2 casas, `client/src/lib/hazards.ts:50`).

**As pistas das engrenagens, sem história.** A "lista do capataz" sai: era a voz de um personagem. No lugar: (1) cada encaixe vazio do eixo tem um número e uma lâmpada de cor; (2) a sala que guarda a peça tem a placa "EIXO 3" na porta e uma luz da mesma cor, vista de longe; (3) a peça fica à vista antes de ser alcançável (atrás de uma grade, do outro lado de um canal). Se o senhor quiser também um nome de setor na etiqueta do encaixe ("Eixo 3: Montante"), é rótulo, não história; a decisão é sua.

| # | Onde | O que pede | Jeitos | A falha custa | A volta |
|---|---|---|---|---|---|
| G1 | Beco do tanque (A) | achado e fechadura; é a que ensina | lock pick ou a chave | nada | porta do beco |
| G2 | Ninho (sul do centro) | gás, escuro, puzzle de canos | canal seco com gás (curto) ou banqueta (longo); a máscara tira o dano | dano; o puzzle errado castiga (`puzzles/tipos.ts:241-246`) | galeria do lodo |
| G4 | Depósito da Montante | fechadura e puzzle de tela | o puzzle, ou forçar com o croque (teste na mesa) | código errado trava por um tempo | poço de serviço (só abre deste lado) |
| G5 | Depósito da Fornalha | gás, vapor, puzzle de fusíveis | corredor do vapor ou banqueta de fora | dano; no vapor vê-se 2 casas | túnel do carvão (só abre deste lado) |
| G6 | Casa de manobra (Eclusas) | 2 câmaras de gás, labirinto parado, fechadura | 2 caminhos pela grade | dano; beco de câmara | galeria do sul |
| G3 | Cofre (Mercado) | juntar as 2 metades do código (placas na Fornalha e nas Eclusas) | o código, ou arrombar (teste na mesa) | código errado trava | escadaria da represa |

**Um jogador só, sem cansar:** a casa das máquinas é o centro, e cada setor volta a ela por uma porta que só abre do lado de lá (`setDoorOpensFrom`, `client/src/lib/fabricaDoMapa/portas.ts:418`). As peças podem ser entregues todas de uma vez. Nenhuma volta obrigatória com mais de 60 casas sem uma coisa para fazer.

**A Parte 2: a espinha da água.** O alvo fica à vista desde a Parte 1: o **corredor das quatro trancas**, na cisterna, 4 grades em fila com 4 luzes apagadas, antes da comporta-mestra. Cada grade abre com a "linha" de um setor; cada uma também cede no arrombar (teste na mesa, +1 no relógio). **[A]** marca o que depende da automação, com o efeito; sem ela vale o plano B da seção 5.

| Setor (tema, marco, luz) | A linha e o que entra a mais | Depende da automação [A] | A falha custa | Liga-se a |
|---|---|---|---|---|
| **N. Montante** (cantaria molhada; os 2 poços da chuva; luz fria) | **Linha Norte, 5 elos:** a Válvula de B baixa o coletor; a ponte baixa leva ao tanque alto; o registro 1 esvazia o alto para o baixo; o fundo seco mostra o registro 2; ele solta o tanque baixo na galeria (a onda); a válvula da linha fica no fundo. Mais 2 travessias, 1 puzzle de tela, 2 gás, 2 selos | subir água (o tanque baixo enche); avançar a esteira (a onda anda sozinha); mover o relógio | a onda leva até a rampa: +1 | galeria norte de C (2 vãos); bueiro de A; coletor B; Mercado |
| **O. Fornalha** (ferro e canos; a fornalha que puxava o ar do esgoto, `04`, seção 1.3; luz laranja) | **Linha Oeste, 5 elos:** o registro do resfriamento baixa o canal; 2 pontes aparecem; acender a fornalha tira o gás de 3 câmaras; a válvula do vapor abre 2 portas; o registro da caldeira; a válvula da linha. Mais 2 travessias, 2 puzzles de tela, 3 gás, 2 selos | desligar o gás (ventilação); ligar e desligar o vapor | vapor solto com o canal alto fecha a porta de volta (gira-se de novo); gás: dano | casa das máquinas; sala do desvio; vertedouro; Mercado |
| **E. Eclusas** (tijolo, teias, escuro; a grade de 9 câmaras) | **Linha Leste:** 4 válvulas, cada uma move 2 ou 3 grades e 1 água de câmara; alvo, a câmara 9. Mais 4 travessias, 2 puzzles de tela, 2 gás, 2 selos. **Cadeia entre setores:** a eclusa-mestra manda a água ao resfriamento da Fornalha (lá sobe, aqui baixa) | várias águas num giro | câmara errada alaga a ponte (dá a volta); a válvula vermelha: +1 | sala do relógio de pressão; ninho; Rio de Baixo |
| **R. Rio de Baixo e Obra Velha** (caverna, cogumelos-lanterna, pedra antiga; o pórtico) | **Linha Sul, 5 elos:** o registro do rio baixa o rio; 2 travessias de pedra; a gruta dos esporos (gás); o pórtico pede 3 símbolos vistos em placas de 3 setores (Selo rúnico, `fechaduras/tipos.ts:7`); a comporta do dreno seca o leito; o Dreno Velho é a válvula da linha. **4 desafios opcionais** com prêmio e **um segundo caminho que só aparece com a água baixa** (zona oculta por estado, `09`, linha 6). 2 selos | fechar a comporta; inundar e esvaziar sala com tempo (desafio) | símbolo errado: dano; esporos: dano | caverna de fungos; vertedouro; galeria do lodo; Eclusas |
| **M. Mercado abandonado** (represa seca, bancas vazias, a tribuna; luz quente) | **Apoio:** as bombas baixam o anel do cofre. **Cadeia entre setores:** a descarga de emergência enche a galeria da Montante e seca o anel. O **cofre dos selos** (prêmio da coleção). 1 puzzle de tela, 2 selos | várias águas num giro | descarga: +2 | antecâmara de C; casa das máquinas; Montante; Fornalha |
| **Centro** (a fatia) | **Cadeia entre setores:** o desvio baixa o sifão e sobe o vertedouro e o Rio de Baixo. **Final:** a roda fecha a Grande Comporta, o leito seca, as 4 trancas, a comporta-mestra esvazia a cisterna e o bolsão, soltar o Tri. 2 desafios opcionais, 1 puzzle de tela, 2 selos | várias águas; esvaziar a sala; subir o bolsão em 4, 6 e 8; mover o relógio | relógio | tudo |

- **Duas cadeias em que a primeira válvula revela a segunda** já valem sem a automação: a Linha Norte (o coletor baixo dá a ponte até o registro) e a Linha Oeste (o canal baixo dá as pontes até o vapor). Com a automação entram as 3 cadeias entre setores.
- **O Mercado, o que muda no que a T1 constrói:** sem assembleia, vigia nem venda; os itens das bancas viram achados; os textos de história saem; o cofre guarda a roda e a G3, com um código neutro em 2 placas; as duas alavancas de lá ficam atrás de grade. Nada é refeito.
- **Nenhum puzzle pede duas mãos ao mesmo tempo:** tudo em sequência, com a resposta do primeiro passo aparecendo no mapa. O puzzle de cooperação do app (`client/src/puzzles/cooperacao/`) não entra.
- **Lugares para a história do dono:** 3 pinos por setor (18), sem texto, com rótulo neutro ("N-1"), para o senhor escrever depois. PALPITE: escondê-los do jogador até lá (vi `pinAudiences` em `client/src/App.tsx`, não conferi como grava).
- **O relógio, um só, de 8 segmentos.** Parado em 0 na Parte 1 (a água está parada). Começa quando o esgoto liga. Sobe: cada linha ligada, a válvula vermelha, a onda, arrombar uma tranca (+1), a descarga de emergência (+2). Desce: o desvio (−2, uma vez), as bombas (−1, uma vez). Congela com a Grande Comporta fechada. Em 4, 6 e 8 o bolsão sobe; em 8 o resgate fica mais caro e o Tri não morre.

## 4. Itens e coisas para colecionar

- **Cura e mapa rasgado: fora** (`PEDIDOS.md:40`).
- **As 6 engrenagens:** o puzzle de achar objetos da Parte 1.
- **12 selos de manobra (decisão do Claude, opcional, o dono pode tirar):** uma coleção, peça do app (`Pin.colecao`, `client/src/types/mapa/pinos.ts:554`; regra em `client/src/lib/colecao.ts`, até 60 peças). Cada selo é uma chapa com um número, 2 por setor, sempre atrás de uma ação (uma travessia, um gás, um desafio). Completa, a coleção mostra a combinação do **cofre dos selos** (`colecao.ts:34-42`), e o prêmio é mecânico: a chave-mestra que abre os atalhos de mão única pelos dois lados. Sem texto de história.
- **Achar e juntar informação:** o código do cofre em 2 placas e os 3 símbolos do pórtico.
- **Itens de apoio que já estão no mapa:** a roda, 2 máscaras de fuga (com ela o mestre responde "Nada" ao gás), a tocha, o croque, a corda com gancho, 2 chaves e a tábua. Os 7 itens de história do arquivo de 22h30 (diários, livro de contas, registro, bilhete, bolsa, caixa) saem ou viram rótulo.

## 5. A automação, o toque do jogador e o que fica à mão

**O que nenhuma peça faz sozinha hoje:** o gás pergunta ao mestre a cada entrada, e a resposta pronta é só o primeiro botão ("nada sai sozinho", `client/src/types/mapa/gas.ts:22-27`; dano de 1 a 99, `client/src/regras/gas.ts:13`); a comporta e a sala que inunda só o mestre mexe; uma alavanca troca 1 água só (`client/src/lib/lever.ts:39-42`); a onda é o botão "Avançar esteiras", e o vapor não liga por estado (`09`, linhas 4 e 5).

**Com a automação** (peça disponível a partir da T3b; os efeitos que o desenho usa: mudar estado; baixar, subir, esvaziar e inundar água; fechar a comporta; abrir, fechar e trancar porta; ligar e desligar luz, vapor e gás; avançar a esteira; mover o relógio), supondo o toque do jogador rodando os efeitos:

| | Hoje, sem a automação | Com a automação |
|---|---|---|
| Ligações à mão | cerca de 12 blocos (6 no centro, 2 na Montante, 1 na Fornalha, 1 no Rio de Baixo, 1 a 2 no Mercado) | **2 a 4:** o clique do dano do gás (PALPITE se ela cobre); os arrombamentos (teste na mesa); a Grande Comporta, se a decisão 2 for "não"; o bolsão em 4, 6 e 8, se ela não tiver gatilho pelo valor do relógio (PALPITE) |
| O que a válvula faz | 1 água e as portas de 1 estado | várias águas, comporta, sala, vapor, gás, onda e relógio num giro: a porta que abre e fecha para a água passar, ao pé da letra |
| O ritmo com um jogador | cada ajuste do mestre aparece, porque não há conversa de mesa para cobrir a pausa (PALPITE: 1 gesto por puzzle passa, 3 quebram) | o mestre narra a história dele |

**Plano B, se a automação não vier:** fica a camada 1 com 1 água por válvula, sem as 3 cadeias entre setores e sem a ventilação; a onda volta a ser o botão do mestre, o vapor fica sempre ligado, e as ligações à mão ficam em cerca de 12.

**Plano B do toque:** se a sonda mostrar que o toque na válvula-objeto não chega ao estado sem aprovação, todas as válvulas viram pino Alavanca (o caminho que o host já aplica na hora); se nem isso, o mestre dá um "Deixar" por válvula (1 clique).

## 6. A fila de construção

Um construtor por vez no mapa (é um arquivo só). Os aceites (a) a (h) do 08 continuam.

| # | Tarefa | Camada | Aceite, com prova |
|---|---|---|---|
| T1 | **Em curso (Opus):** a base, o Mercado e a Montante | C1 | o do 08, sem fichas de criatura |
| T1b | **As duas partes na base.** Primeiro, uma sonda de 1 execução: (s1) **o toque da jogadora de ponta a ponta** com `e2e/helpers/lanDeMentira.ts`: ela toca o pino Alavanca e o objeto com `perguntar: false`, o mestre aplica, e o recorte dela muda (a água baixa, a porta abre); (s2) o puzzle de encaixe e um puzzle de tela montados por script; (s3) a porta com puzzle e chave. Depois: o estado Esgoto, o eixo, a sala de partida, as grades nas 5 válvulas, G1, G2, G4, o cofre com a G3, as 4 trancas, o corte dos textos, os 18 lugares de história | C1 | (p1) busca com `validateTokenMove` (`client/e2e/esgoto/busca.ts`): com Esgoto em Parado, **nenhuma válvula é alcançável** e todas as engrenagens da etapa são; (p2) com Funcionando, todas as válvulas; (p3) o eixo abre com as peças e não abre com uma a menos; (p4) o cofre é alcançável na Parte 1 (hoje o anel está em Alta no arquivo); (p5) o teto de palavras |
| JL1 | **Jogador-leitor**, rodada 1, e a conferência curta do Fable | | nenhum puzzle obrigatório marcado "não dá só com o que vi" |
| T2 | **Fornalha e Eclusas:** G5, G6, as 2 placas do código, as Linhas Oeste e Leste de 3 elos | C1 | (p1) a (p3) com 6 engrenagens; a Linha Oeste provada por busca, elo por elo |
| T3 | **Rio de Baixo e Obra Velha:** a Linha Sul, o final, a tabela do relógio | C1 | o Tri solto com as 4 linhas; a Linha Norte provada elo por elo; piso impresso de 3h15 ou mais |
| T3c | **Puzzles de tela e fechaduras** (só com o sim da decisão 1) | C3 | 14 e 16 contados; 2 ou mais por setor, nenhum tipo repetido 3 vezes no setor |
| T3d | **Os 12 selos, o cofre dos selos, os 6 desafios opcionais e o segundo caminho** (os desafios com [A] esperam a T3b) | C4 | a coleção fecha e mostra a combinação; cada desafio tem prêmio e volta |
| T3b | **Com a automação:** (1) religar o que era à mão (águas, comporta, sala, onda, vapor, gás, relógio); (2) as cadeias novas, em 2 rodadas (norte e oeste; leste, sul e centro) | C2 | cada válvula girada 2 vezes volta ao arquivo; 7 cadeias provadas elo por elo; ligações à mão contadas: 4 ou menos |
| T4 | **A folha do mestre:** cola, roteiro, folha de tempos e o script `piso-de-tempo` | | o script imprime a parte firme (1h35 ou mais) e o piso com a régua (6h30 ou mais com as 4 camadas); toda duração traz "conta" ou PALPITE |
| JL2 e T5 | Jogador-leitor, rodada 2, e a conferência do Fable (08, seção 6) | | os 12 itens do 08, mais as contagens da seção 2 |

- **A ordem não espera a automação:** T3c e T3d não dependem dela e rodam enquanto o código é feito; a T3b entra quando a peça existir.
- **O custo (PALPITE):** eram 5 rodadas do Opus; agora são **10** (T1, T1b, T2, T3, T3c, T3d, as 3 da T3b, T4), mais 2 do jogador-leitor e 3 do Fable. A F1b levou 23 minutos para 25 salas (fato, 08); a 30 a 45 minutos por rodada, são **5 a 8 horas** em fila, fora o código da automação. Dá para ter 2 agentes ao mesmo tempo (o construtor e quem escreve o arreio do jogador-leitor e o script do piso, em arquivos separados), não mais.
- **Parar no meio é permitido:** cada camada fecha jogável, com o piso impresso.

**Aceites que mudam em todas as etapas:**
- **(d) Densidade:** nos setores novos, **10% ou menos de salas sem nada** (era 30%); toda sala com mais de 40 casas tem uma coisa para fazer; nenhuma volta de mais de 60 casas sem nada; rocha entre 50 e 65%.
- **(i) Mão:** até a T3b, 2 ligações à mão ou menos por setor novo; depois dela, 4 ou menos no mapa todo.
- **(j) Cada puzzle e cada perigo** tem na cola: o que pede, as pistas (placa, luz, peça à vista, esquema), 2 ou 3 jeitos, o que a falha custa e a volta.
- **(m) Texto:** 12 palavras por pino e 1.800 no mapa, no máximo, contadas por script; nenhum nome de personagem.
- **(f) Peso:** como no 08, contra `docs/desempenho/limites.json` (parado 58 fps, ficha 55 fps, p95 até 20 ms, tarefa longa até 100 ms), no mestre e na jogadora; medir de novo depois da T3b, porque o mapa terá mais válvulas e mais águas do que a sondagem mediu.

## 7. O teste de jogador-leitor (protocolo)

1. **O que a jogadora recebe:** só o recorte dela, o mesmo que o app manda (`filterMapForPlayer`, `client/src/lib/fogFilter.ts`): o que a ficha enxerga, o rótulo dos pinos que leu, a mochila e as recusas. Um arreio em `client/e2e/esgoto/`, sobre `e2e/helpers/lanDeMentira.ts`, devolve isso em texto e aceita os gestos dela: andar, abrir, ler, pegar, puxar, girar, usar a chave, digitar o código.
2. **O que NÃO recebe:** a cola, o roteiro, o `map.json`, o montador, este plano. Se o pedido ao agente contar a solução, a rodada não vale.
3. **Como joga:** um agente novo, sozinho, com a regra de passo e de visão do app. Olha cada objeto, lê cada placa, entra em cada sala, anota e só então decide. Até a T3b, um mestre-robô faz as ligações à mão da cola, sem dar dica.
4. **O que relata, por trecho:** onde faltou pista (sem texto de história, a pista é placa, luz e peça à vista: é aqui que o teste mais vale); onde o rótulo confunde; becos sem prêmio; puzzle que não dá para resolver só com o que viu; e os números: casas, palavras, gestos e a parte do mapa vista.
5. **Quando roda:** depois da T1b e depois da última camada construída.

**O limite:** ele mede **caminho, rótulos e gestos** com número e acha pista que falta. **Não mede duração de mesa nem diversão:** não cansa, não se entedia, e os puzzles de tela entram pelo gabarito, com o tempo da régua. Um agente sozinho se parece com a sessão de um jogador só, mas não a substitui.

## 8. Riscos, decisões e contradições

**Decisões do dono, uma por vez, nesta ordem** (a P1 já foi respondida: sim, ampliada):
1. **Puzzles de tela (canos giratórios, fusíveis, combinação) nas portas?** São peças do app (`client/src/puzzles/`), não código novo, mas não são "de água". Recomendo sim: valem 84 minutos da régua (conta: 14 a 6) e são o que mais segura um jogador rápido; sem eles a camada 3 quase some.
2. **O jogador fecha a Grande Comporta com a roda (P4)?** Hoje só o mestre mexe em comporta (pedido de 14/12, "só o mestre mexe", `PEDIDOS.md:333` e `:437`). Recomendo sim, por coerência com "o jogador clica nas válvulas": com o sim, o final roda sem um clique do mestre (a roda encaixa, a comporta fecha, o bolsão para, o relógio congela); com o não, é o único bloco à mão que sobra no centro.
3. **O diário da sessão com hora (P7):** esperar a primeira sessão e o plano da automação.

**Decisões do Claude, que o dono pode trocar:** 6 engrenagens; o relógio parado na Parte 1; as 4 trancas arrombáveis; o Rio de Baixo obrigatório; os 12 selos; as 4 camadas e a ordem delas; o teto de 12 palavras por pino.

**Contradições achadas (relato; nada resolvido fora deste documento):**
- **"Triplica" contra "dentro desse local" e contra a regra das 60 casas.** A parte firme chega a 1h38 (1,7 vez), não a 2h54. O triplo pede mapa maior, texto ou repetição. A quantidade de coisa cresce 2,3 vezes.
- **"Triplica os 55" contra "tire as histórias".** 18 dos 55 minutos eram leitura, que saiu. A base real ficou em 58 pela contagem fina de gestos; mantive os dois números à vista.
- **3 horas no mínimo contra 4 camadas.** Com a régua certa o piso passa de 6 horas: duas noites. Com a régua pela metade, 3h53. Só a primeira sessão diz qual.
- **Sem história contra "3 pistas por puzzle".** As pistas eram quase todas texto. Agora são placa, luz e peça à vista; o risco de puzzle ilegível subiu, e o jogador-leitor é quem pega.
- **O arquivo da T1 (22h30) contra a ordem de 22:43:** 901 palavras, 7 itens de história e uma senha em forma de frase. A T1b corta; a cola de lá ainda fala de assembleia e vigia (a T1 está no meio do trabalho).
- **"O jogador clica" contra a decisão de 14/12** (comporta só do mestre): virou a decisão 2.
- **O plano da automação não estava no disco às 22h46.** Usei os nomes de efeito que o coordenador passou; podem mudar.
- `PEDIDOS.md:36` (a régua de 5 minutos "vale como está", com grupo) contra um jogador só (`:42`); "2 a 4 horas" (`:29`) contra "3 horas no mínimo" (`:41`).
- A D3 do `PLANO.md` (a cheia já acontece) contra o relógio parado na Parte 1; e a regra "só a Grande Comporta é trava dura" contra o eixo das engrenagens, pedido pelo dono.
- No arquivo de 22h30 o anel do cofre está em Alta, e o cofre é engrenagem da Parte 1. PALPITE: não conferi outro caminho; a T1b prova (p4).
- "Gás que dá dano": no app o dano sai por um clique do mestre (`types/mapa/gas.ts:26`).

**Riscos:**
- **A régua é PALPITE.** O piso com ela vai de 3h53 a 6h55. Freios: as camadas, a dificuldade de cada fechadura e puzzle, a folha de tempos.
- **Sessão longa demais para uma noite.** As 4 linhas da Parte 2 são pontos naturais de pausa.
- **O toque do jogador falhar na sonda.** Há o plano B do toque (seção 5).
- **A automação atrasar ou mudar.** As camadas 1, 3 e 4 não dependem dela; a 2 espera.
- **Repetição.** 134 coisas em cerca de 110 salas (PALPITE na contagem de salas): a regra de não repetir o tipo 3 vezes no setor e o jogador-leitor seguram.
- **Andar sem fazer nada.** As portas de mão única, a regra das 60 casas e o lugar que muda quando a água baixa.
- **O que não se sabe até a primeira sessão real:** o tempo de resolver cada tipo, a velocidade do arrasto, quanto a história do dono ocupa, e se uma noite basta.
