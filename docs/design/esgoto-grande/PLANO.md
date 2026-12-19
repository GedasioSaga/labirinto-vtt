# Plano do esgoto grande (19/12/2026)

Rascunho do Claude, a passar pelo conselho. O dono pediu (19/12, por voz) um esgoto grande, complexo como labirinto, com água alta e baixa, pontes, válvulas que abrem e fecham, névoa, o portão que faz a água parar (a comporta), partes alagadas que se drenam para passar e o NPC Tri perdido na sala que está prestes a inundar. Ele deu liberdade total ("pode fazer o que deixa o labirinto mais legal", "pode deixar o recomendado, quero só que seja realmente divertido").

Base: os seis documentos desta pasta. `01-mecanicas.md` (o que o app já faz e as lacunas), `02-catalogo-e-estudio.md` (objetos, texturas e como fazer arte), `03-referencias-mapas.md` (padrões de layout), `04-esgoto-real-e-design.md` (esgoto de verdade, princípios, estrutura), `05-esgoto-do-dono.md` (o mapa dele, lido do disco) e `06-referencias-do-dono.md` (os 5 mapas que ele mandou).

## 1. O que é, em uma frase

Uma cena nova de 180 x 120 casas, o esgoto do Castelo, em 4 setores mais um hub, onde o grupo chega no meio de uma cheia que já está acontecendo, gira válvulas que mudam a água em outro lugar e corre contra um relógio de 8 segmentos para tirar o Tri da sala que inunda, sem nunca travar o próprio jogo.

## 2. Regras que não mudam

- O mapa do dono (cena "Castelo: Dentro – subsolo 1" da Tasmaturi Village) **não é editado**. O esgoto novo é arquivo e cena novos.
- Cada válvula é **reversível** (há sempre um jeito de desfazer) e **toda ação tem consequência visível em outro lugar**.
- Todo setor tem 2 entradas; nenhum é ponta de árvore. Todo beco sem saída tem prêmio.
- Quase toda trava é mole (tem mais de um jeito de passar). Dura, só a Grande Comporta.
- Direito autoral: os mapas de referência servem para aprender padrão; nada deles é copiado.
- Regras do repo: recurso novo nasce na pasta do assunto; regra do jogo em `client/src/regras/`; arquivo de lógica até 1.000 linhas; `CLAUDE.md` da pasta atualizado na mesma tarefa; guarda do código passa; o que toca dado do grupo entra no teste da campanha inteira; efeito novo é opção liga/desliga com valor; diagrama de fonte editada é atualizado.
- Publicar só com a palavra do dono.

## 3. Decisões do Claude (o dono pode trocar qualquer uma)

| # | Decisão | Por quê |
|---|---|---|
| D1 | Cena nova de 180 x 120 casas (plano B: 150 x 100 se a medida de peso reprovar) | Cabe no que já foi medido (200 x 200) com folga; maior que a planície de 123 x 64 do dono |
| D2 | Destino da água: **cisterna de pilares** no lugar do abismo da direita, com uma comporta-mestra que solta a água num rio subterrâneo atrás de grade; o poço do octógono vira ralo de cena | Dá um nível para mexer, o que abismo e rio não dão |
| D3 | A cheia **já está acontecendo** quando o grupo chega; o grupo não a dispara | Armadilha imprevisível vira culpa, não tensão (04, §3.9; discordo do 03 neste ponto) |
| D4 | Relógio da Cheia de 8 segmentos, à vista dos jogadores; se zerar, o Tri é arrastado para a grade (resgate mais caro), não morre | A pressa vira escolha do grupo; falhar piora a cena e não acaba a aventura |
| D5 | O jogador gira a roda e a válvula, com "perguntar ao mestre" ligado | O dono pediu "as válvulas vão poder abrir e fechar"; muda a decisão de 14/12 de que só o mestre mexe na comporta |
| D6 | Fazer antes as lacunas de código 1, 2, 3, 4 e 6 de `01-mecanicas.md` | A 1 sozinha (estado mexe na água) tira do mestre 4 de 8 ligações na mão |
| D7 | Saída: poço de visita para a cidade; o bueiro do setor A é a volta ao Castelo | Fecha o laço pela superfície |
| D8 | Arte: objetos, chão e carimbos como código do app; parede por Python; porta animada pelo pacote assinado; Godot só no estilo Desenhado | `02-catalogo-e-estudio.md` |
| D9 | Primeira leva de arte: 11 peças numa folha só para o dono aprovar | `02`, pergunta 3 |
| D10 | Um **trecho opcional** de grade de câmaras **3 x 3** (não 4 x 4) no setor C: 9 câmaras e 4 comportas de duas posições (16 combinações), trava mole (o sifão e a porta emperrada seguem como outras rotas), só depois do resto funcionar | Vem do mapa de referência 5 (`06`); a 4 x 4 pediria de 9 a 12 comportas na mão do mestre e tomaria a sessão (`04`, §3.10) |
| D11 | Os ajustes da §3.10 de `04` entram no desenho: poços redondos nos cruzamentos, anel de água em volta do bolsão do Tri, acampamento de égoutiers em A (ponto de vida e dica nível 3), caverna de fungos em D como borda natural da cisterna, três escalas de passagem (canal, galeria seca de 2 casas só na Baixa, cano de rastejar de 1 casa como atalho secreto) | Vêm dos 5 mapas do dono, sem mudar o laço da §3.4 |

## 4. O mapa

Tamanho e proporção: 180 x 120 casas (1 casa = 1,5 m); rocha de 50 a 60% do retângulo; canal de 2 a 3 casas com banqueta de 1 casa dos dois lados; túnel de 5 a 7 casas de parede a parede nos coletores; salas de 4 x 4 a 6 x 6; poço de visita a cada cerca de 33 casas; luz verde fria nos canais e quente nas salas habitadas.

| Setor | Onde | Água no começo | Papel |
|---|---|---|---|
| **H. Câmara de Junção** (o octógono do dono) | centro-norte | anel de água e ralo | Entrada pela escada do Castelo, 3 manômetros (A, B, cisterna), a Grande Comporta sem a roda |
| **A. Galerias Velhas** | noroeste | Baixa | Elementares de 1 casa e secundários de 2, placas com nome de rua, ratos; a Válvula de B; o bueiro para o Castelo e o poço para a cidade; beco do tanque com o diário |
| **B. Coletor Grande** | leste | Alta | Canal de 3 casas com banquetas; na Baixa aparecem a ponte baixa e a grade do fundo; beco da caixa de areia (lanterna e pegadas do Tri) |
| **C. Casa das Máquinas e Vertedouros** | oeste | Baixa, com névoa e gás | Roda da Grande Comporta, válvula de desvio, sifão afogado, fornalha como marco |
| **D. Cisterna de Pilares e Bolsão do Tri** | sul / sudeste | Alta e subindo | O "chefe" do mapa; a comporta-mestra; o Tri numa plataforma de manutenção no bolsão ao lado, num anel de canal |

Do mapa do dono entram: os canais retos com banqueta, as 7 pontes de madeira, as 3 comportas (viram comportas de ramal), os 6 canos grandes, o octógono, as duas piscinas, as salas pequenas do canto e o Tri. Das referências: a malha com laços e poços redondos nas junções, o anel de canal em volta de sala, a câmara de máquina, o tema diferente num canto.

O laço de dependência, os 10 passos do puzzle, a dica em 4 degraus, os becos, os 3 atalhos e os riscos R1 a R8 estão em `04-esgoto-real-e-design.md` (§3 a §5). Este plano não os repete: **vale o que está lá**, com as decisões acima.

## 5. Fases, quem faz e o que prova

Cada fase fecha com commit só dos próprios caminhos. A ordem é a das dependências: F0 antes de tudo; F1 e F2 em paralelo; F3 depois das duas; F4 e F5 no fim.

### F0. Sondagem (1 agente, leitura e medida)

- Descobrir como se carrega um mapa novo sem tocar na campanha do dono (o carregador do arquivo do mapa, a importação, o lugar onde a cena nova mora) e como montá-lo por script com as funções do próprio app.
- Cena de teste de 180 x 120 só com água em 3 níveis, gás pintado, neblina e fumaça verdes e uma enchente, no navegador (Chromium 1243 pelo `LAB_NAVEGADOR`), sem Tauri.
- **Aceite:** p95 do quadro e nenhuma tarefa longa de 200 ms ou mais dentro dos limites de `docs/desempenho/limites.json` (55 fps com a ficha andando). Se reprovar, o plano B é 150 x 100. Entrega: 1 página com a medida, o caminho de carga e a decisão.

### F1. As lacunas de código (1 escritor, `programador-frontend`)

- Lacuna 1: o estado da aventura passa a mexer na água (nível Alta/Baixa), na comporta e na enchente (`types/mapa/estadoDoMundo.ts` e quem aplica). Lacuna 2: uma válvula move várias águas (`lib/lever.ts` guarda hoje um id só). Lacuna 3: o jogador aciona a comporta pela roda, com "perguntar ao mestre" ligado (`regras/mundoQueMuda.ts`). Lacuna 4: a enchente começa sozinha quando o grupo entra na sala (gatilho que troca um estado). Lacuna 6: "drenar o setor" de uma vez.
- Cada efeito novo é opção liga/desliga com valor. Mestre e jogador desenham igual (a regra mora em `regras/`).
- **Aceite, escrito antes:** (a) o teste da campanha inteira ganha um caso com válvula, comporta e enchente ligadas ao estado, grava, reabre e confere igual; (b) um teste por lacuna: girar a válvula muda as águas ligadas, desfazer volta, o jogador vê o mesmo que o mestre; (c) tsc e guarda passam. Cada lacuna é um commit.

### F2. A arte (até 5 `designer-opus` em arquivos novos, mais 1 integrador)

- 11 peças: (1) grade de canal que sobe e barra o passo; (2) válvula de registro aberta ou fechada; (3) leito seco, chão novo; (4) régua de nível e carimbo da linha da enchente; (5) ralo grande da enchente; (6) boca de galeria em arco; (7) passarela de ferro; (8) porta estanque com volante, animação pelo pacote; (9) comporta de ferro larga; (10) parede de cantaria, em Python; (11) luz do bueiro no teto. Segue a lista de `02`, sem o arco de tijolo, que fica para depois.
- Os desenhistas criam só arquivos novos. O integrador faz sozinho os registros que cruzam todos (`tipos.ts`, `pecasNovas.ts`, `moveis/index.ts`, `versoes.ts`, catálogo das paredes, testes de contagem do menu).
- **Aceite:** folha de contato com as 11 a 25, 50 e 100% sobre o chão do esgoto, lida por mim, e o dono aprova antes de o integrador ligar; cor sem estourar; as peças que trocam no jogo (1, 2, 9) ligadas ao estado da F1.

### F3. A montagem do mapa (1 dono, depois de F0, F1 e F2)

- Um dono só, em sequência, por setor: H, A, B, C, D. Cada setor termina com uma prova (print de tela lido, no máximo 5 no total).
- Inclui os sons e a luz por setor, o relógio da cheia, os pinos (escada para o Castelo, poço para a cidade), as pistas do Tri e o diagrama dos setores e laços (`diagram-design`, com linha em `docs/diagrams/INDEX.md`).
- **Aceite:** 4 laços reais; cerca de 12 bifurcações; 3 atalhos; 3 becos com prêmio; 12 a 18 lugares com conteúdo; rocha entre 50 e 60%; todas as válvulas reversíveis.

### F4. As provas (agentes de leitura mais 1 verificador)

- **Resolvedor:** um programa que percorre o grafo de estados (válvulas x comportas x relógio) e prova que o Tri é alcançável em qualquer ordem de ações e que não existe estado sem volta.
- **Robô de jogador** com atraso de reação de cerca de 250 ms: percorre os 10 passos e chega ao Tri; na solução direta o relógio não zera.
- **Gráfico:** nível de cada água e relógio amostrados a cada 0,1 s numa partida, e a folha de contato de 12 a 16 quadros da enchente do bolsão.
- **Peso:** p95 do quadro durante a jogada e nenhuma tarefa longa de 200 ms ou mais, no mestre e na jogadora.
- A suíte da campanha inteira roda uma vez no fim.

### F5. A entrega

- Rascunho para o dono jogar 3 rodadas, mais 3 perguntas: foi justo ou deu raiva, em que momento? algo lento, rápido ou estranho? algum som cansou? Depois só se ajustam números (velocidade, tamanho, janela de tempo). Publicar só com a palavra dele.

## 6. Quem faz o quê, e o limite de agentes

- Até 5 agentes nesta frente, além dos 3 das outras frentes. F1 tem 1 escritor. F2 tem até 5 em arquivos disjuntos. F3 tem 1 dono. Tudo direto na main, commit só dos próprios caminhos.
- Todo agente de escrita é Opus em xhigh; a síntese é 1 agente, nunca fan-out.

## 7. O que pode dar errado

Os riscos R1 a R8 de `04` (labirinto que cansa, confusão de nível, volta chata, mestre sobrecarregado, grupo dividido, peso na máquina, relógio punitivo, fila indiana). Dois a mais deste plano:

- **Escopo:** código, arte e mapa juntos é muita coisa. Por isso as fases têm aceite e commit; o trecho opcional (D10) só entra depois de a F4 passar.
- **Eu não jogo:** as provas dizem que dá para resolver e que roda bem; só o dono diz se é divertido. Por isso a F5 é o teste que decide.

## 8. Perguntas que ficam para o dono (já com a resposta do Claude)

1. Tamanho de 180 x 120? Sim, salvo a F0 reprovar.
2. Relógio à vista dos jogadores? Sim.
3. Zerar o relógio arrasta o Tri para a grade? Sim.
4. O jogador gira a roda, com "perguntar ao mestre"? Sim.
5. Fazer a lacuna 1 antes de construir? Sim.
6. Saída pelo poço para a cidade? Sim.
