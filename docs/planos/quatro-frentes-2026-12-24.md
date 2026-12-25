# As 4 frentes (24/12/2026)

Ordem do dono, em 24/12/2026, depois da 0.6.60. O texto literal está no `PEDIDOS.md`, "AS 4 FRENTES". Regra dele: "Cada linha [...] fica com a respectiva parte, você vai fazendo feature por feature, ajuste por ajuste, finaliza um para começar o outro, isso para cada frente."

## Como as frentes trabalham

- Quatro frentes ao mesmo tempo, **uma tarefa por vez em cada uma**. A próxima só começa com a anterior pronta e conferida.
- Teto de 5 agentes: 4 construtores e 1 vaga para conferir. O conselho usa mais lugares por alguns minutos, porque ele pediu.
- Quem constrói não confere. Toda tela nova tem foto lida, e todo jogo segue as camadas de teste de jogos (robô que joga como gente, gráfico do movimento, folha de contato, som medido).
- Cada frente fica na sua pasta. Arquivo comum passa pela trava "costura".
- Nenhuma frente publica. O condutor publica de vez em quando, sem perguntar (autorizado pelo dono em 24/12/2026): só lote pronto e conferido por outro agente, com a rodada final inteira verde. O que não passar fica de fora e é dito a ele.
- Conselho sem dar volta: se uma passagem não achar nada útil, a frente acaba.

## Frente 1: Cômodos, depois População

1. **Dividir em cômodos** como o Mobiliar, até ficar perfeito. Paredes que fecham primeiro. Depois de pronto, **conselho pelo menos 2 vezes**, para achar erro e julgar o que está errado. Folha numerada para o dono aprovar.
2. **População:** levantar o que falta (partes 1 a 6 em `docs/planos/cidade-viva/`), fazer tudo, e então **conselho de 2 a 3 vezes** por erro, desempenho e o que mais cabe. Não achou mais nada: para.

Pastas: `client/src/regras/interior/`, `client/src/regras/populacao/`, `client/src/lib/vida/gente/`, `client/src/components/populacao/`, `components/gente/`, `components/interior/`.

## Frente 2: Prelúdio

1. O plano aprovado, P0 a P8, em `preludio-2026-12-24.md`.
2. **Laço com o conselho:** ver o que falta, fazer, repetir. Acaba quando o conselho não achar problema nem recurso útil.

Pastas: `client/src/preludio/`, `client/src/lib/preparo/`.

## Frente 3: Controles, mesa de jogo de verdade e objetos

1. **Primeira leva** dos 8 controles, em `controles-que-se-explicam-2026-12-24.md`, na ordem, começando pelos Sons.
2. **"Barra a passagem" fácil de achar** nos objetos, desligada por padrão. Ela já existe (ficha do objeto, seção "No mapa"), e o dono não a encontrou. Conferir quais tipos nascem com ela ligada.
3. **Um mestre e um jogador jogando**, como no esgoto, com o conselho olhando. Bug e lentidão: conserta na hora. Ideia de imersão: **só anota**, em `ideias-de-imersao-2026-12-24.md`, sem construir.
4. **Foco na utilidade dos objetos:** quais já fazem algo (como a mesa de alquimia) e quais parecem que deviam fazer.

## Frente 4: Jogos de carta, puzzles e alquimia (não tem fim)

1. **Jogos de carta na mesa:** Uno, Truco, Blackjack (21) e Buraco (Canastra), ao lado de Xadrez, Damas e Dominó. Jogam só jogadores, ou jogadores e mestre. A mão de cada um nunca chega ao outro, nem no fio.
2. **Mais visuais para os puzzles de encaixe:** hoje são Fonte, Porta de brasões, Cofre e Altar. O caso que ele mostrou foi uma "Bancada de engrenagens" desenhada num altar com velas, num esgoto. Maquinários, portas, mesas, bancadas, painéis, e continuar inventando.
3. **Alquimia:** criar as combinações com as flores. "Um jogo supremo de mistureba." Esta ordem libera as combinações, que antes esperavam por ele.
4. Arte e protótipo pelo estúdio de jogos (`/game-studios`), Godot e Blender. A ordem também libera desenho novo para esta frente; nas outras, a arte segue encerrada.
5. Não tem fim: entrega em lotes pequenos, e para quando ele mandar.

Pastas: `client/src/minigames/`, `client/src/components/jogosDeMesa/`, e os estúdios fora do repositório.

## Quando acaba

| Frente | Acaba quando |
|---|---|
| 1 | Cômodos aprovados por ele e 2 conselhos sem erro grave; População com 2 a 3 conselhos e nada útil a acrescentar |
| 2 | O conselho não acha problema nem recurso útil |
| 3 | Os 8 controles e o "Barra a passagem" prontos; a rodada de jogo sem bug grave novo; as ideias escritas |
| 4 | Só quando ele mandar parar |

## A fila de cada frente (25/12 02:10)

O dono, em 25/12: "Essa ideias voc~e coloca nas suas respectivas flechas" (frentes). Uma tarefa por vez em cada uma, de cima para baixo.

| Frente | Agora | Depois, nesta ordem |
|---|---|---|
| **1. Cômodos e População** | A partida dentro da casa | População (leitos, lojista, cada um na sua cama), com 2 a 3 conselhos; **cidades**: o bairro de teste (rua, quarteirão, muralha, 300 telhados), depois casa que se abre, cor por bairro, nome na curva, altura com número, lugares com ícone, cais (`cidades-2026-12-25.md`) |
| **2. Prelúdio** | Acertos da última conferência | Achar o que está escondido; teia de personagens; fluxograma; faixa do tempo; quadro ao lado do mapa (P7); porta à vista (P8); conselho |
| **3. Objetos com utilidade e imersão** | (vaga aberta para o canhão) | **Canhão completo, requisito da 0.6.62**; narração na tela (1); grade, jaula e portão (8); eco do mecanismo (9); ingredientes que ele escolhe (5); 2ª leva dos controles; outra sessão de jogo |
| **4. Jogos, puzzles, arte e alquimia** | Buraco; Cada um vê uma parte e Balança | Objetos da Marinha; alquimia com todas as flores; puzzle do barco; lote 3 de visuais; mais dois tipos novos, e assim por diante |

Planos: `ideias-escolhidas-2026-12-25.md` (canhão, 1, 8, 9, 5), `objetos-da-marinha-2026-12-25.md`, `puzzle-do-barco-2026-12-25.md`, `preludio-tempo-fluxo-teia-2026-12-25.md`, `visuais-de-puzzle.md`, `../design/puzzles/FILA.md`.

## Consertos pequenos na fila da 0.6.62 (25/12 08:36)

- **O primeiro clique da jogadora no mapa prende a tela por um décimo de segundo** (117 ms em produção): é a saída de som abrindo na hora (`client/src/lib/sons/contexto.ts`). Abrir antes, com a página parada, e só destravar no clique. Prova: a mesma medida, antes e depois, em produção.
- **Tapete visto de perto (3x) leva 51 a 58 ms para ser desenhado**, com a meta em 50, desde a 0.6.60. Baratear o desenho sem mudar a cara dele.
- **Puzzle das Estátuas e do Xadrez:** o editor promete "Se errar" e a seção não aparece (`castigaAoMexer`).
- **Jogos de carta:** no Uno e no Truco, o clique na carta vizinha é roubado pela carta erguida.
- **Ideia para o dono decidir (25/12):** objeto do mapa com vida (barril, porta, caixote), para o canhão e os golpes poderem quebrar. Hoje nenhum objeto tem vida.
- **Tipos dos testes de navegador:** `tsconfig.e2e.json` tem 8 erros (5 em `task-jornada-barco.spec.ts`; 1 em `estatuas-no-mapa-deslize`, `task-jornada-controles-que-se-explicam` e `task-sons-do-jogador`).
