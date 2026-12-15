# R1.3: a arte final da gente de fundo, no programa

Pedido do goal (item 8): "Gente de fundo no programa, com passo, roupa do lugar, luz e sombra. Pronto: o conselho compara com o protótipo e diz que está igual ou melhor."

## As provas

- `lado-a-lado.png`: protótipo aprovado × programa, no mesmo zoom (37,4 px por casa), de dia e de noite, com a multidão andando. São 5 capturas de canvas: 2 do protótipo, 2 da tela do mestre e 1 da tela da jogadora de noite (a tinta cheia e a penumbra; o mestre vê a noite pela metade, `TINTA_NO_EDITOR`). Os cones das 30 fichas com vida (o pior caso do R0) foram escondidos só na foto. Spec: `client/desempenho/prova-gente-r13.spec.ts` (`LAB_PROVA_GENTE=1`).
- `folha-do-passo.png`: a folha de contato do passo, 12 recortes do mestre a cada ~60 ms, com o tempo embaixo (saiu da medida, `folhaDoBalanco` do `peso-da-rotina.spec.ts`).
- O gráfico do passo virou teste, amostrado a cada 0,1 s sem desenhar: `client/src/pixi/gente/passoDoBoneco.test.ts` e `camadaDaGente.test.ts`.

## O que mudou no boneco

- Braços com mãos, peito com luz de cima e sombra da cabeça, contorno no tom escuro da própria cor (ESTILO-DO-RPG, regras 1 e 5). As 8 roupas, as 5 peles e os 6 cabelos do protótipo.
- Roupa do lugar: 7 lugares (cidade, porto, oficina, templo, militar, castelo, campo), cada um com 8 cores e as peças dele (gorro e lenço no porto, boina e avental na oficina, capuz e estola no templo, elmo e ombreiras no militar, tiara, gola e capa no castelo, chapéu de palha no campo). A cidade usa as cores do protótipo.
- Como o lugar é lido (`client/src/lib/vida/gente/lugar.ts`), nesta ordem: a escolha do mestre na área (`roupaDoLugar`; desligada = cidade); os objetos da sala pelo grupo do catálogo, com pelo menos 2; palavras do nome da sala; cidade.
- O passo (`client/src/pixi/gente/passoDoBoneco.ts`): o balanço do protótipo (giro 0,07 rad, subida 0,03 casa) com ritmo e força que crescem com a velocidade (quem foge balança mais), o corpo pende para o lado em que anda, entra em 70 ms e sai em 80 ms. Com "Menos movimento" ou o balanço desligado na área, fica parado; o deslize continua.
- Luz e sombra: a gente fica embaixo do mapa de luz nos dois lados (a noite escurece e as tochas e as luzes com ritmo pegam nela). Na jogadora ela desceu para baixo da névoa e da penumbra (faixa `genteDaVida`). No protótipo os figurantes são desenhados por cima do escuro.
- Opções liga/desliga com valor, por área: `roupaDoLugar` (ligada, lugar) e `balanco` (ligado, força de 0,5 a 1,5). Ainda sem tela: entram no painel da gente (R1.4).

## Medida `rotina-80-30-5` (p95 do quadro e maior tarefa)

| Trecho | Mestre antes | Mestre depois | Jogadoras antes | Jogadoras depois |
|---|---|---|---|---|
| Janela 1 | 16,6 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 |
| Janela 2 (tiro) | 16,7 ms, 87 ms | 8,4 ms, 51 ms | 16,7 ms, 0 | 8,4 ms, 0 |
| Janela 3 | 25 ms (reprova), 0 | 16,6 ms, 93 ms | 16,7 ms, 0 | 8,4 ms, 78 ms |
| Pico | 24,9 ms (reprova), 87 ms | 8,4 ms, 51 ms | 16,7 ms, 0 | 8,4 ms, 0 |

Os dois rodaram com a máquina carregada (outros builds, disco baixo); a tela vai a 120 Hz. Os JSON e os relatórios estão em `docs/desempenho/rotina-r13/` (`medida-antes.json`, `medida.json`). No depois, a janela 3 reprovou outro item: as 5 jogadoras receberam 7 envios da vida no mesmo segundo (o teto é 5), na janela da tarefa de 93 ms do mestre. O R1.3 não muda o envio; o build tinha as mudanças ainda não commitadas do R0.2b em `net/sessao/`. A causa não foi investigada.
