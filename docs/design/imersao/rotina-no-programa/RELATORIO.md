# R1.3: a arte final da gente de fundo, no programa

Pedido do goal (item 8): "Gente de fundo no programa, com passo, roupa do lugar, luz e sombra. Pronto: o conselho compara com o protótipo e diz que está igual ou melhor."

## As provas (volta 2 do conselho, 15/12/2026)

Spec: `client/desempenho/prova-gente-r13.spec.ts` (`LAB_PROVA_GENTE=1`, sobre o build com a sonda). Toda ampliação é por vizinho mais próximo. O zoom saiu em 36,2 px por casa (a roda do mestre anda em degraus; o alvo era 37,4), igual no protótipo; a jogadora ficou em 35,7.

- `roupa-do-lugar.png`: 7 salas de lajotas, 4 figurantes em cada, tela do mestre de dia, cada sala ampliada 2x. O lugar é lido do mapa pela mesma conta do app (`lib/vida/gente/lugar.ts`), sem escolha forçada:
  - cidade: "Praça", padrão (nem objeto nem nome decidem);
  - porto: pelo nome "Cais velho";
  - oficina: pelos objetos bigorna + fornalha (sala "Sala A");
  - templo: pelos objetos altar + braseiro (sala "Sala B");
  - militar: pelo nome "Quartel";
  - castelo: pelo nome "Salão do trono";
  - campo: pelos objetos feno + arado (sala "Sala C").
- `detalhe-do-boneco.png`: um boneco da cidade, um do templo e um militar, ampliados 8x (a luz no peito vem de cima, a cabeça faz sombra no ombro).
- `folha-do-passo.png`: 12 quadros a cada ~60 ms de um boneco só, sem ficha nem rótulo na frente, ampliados 4x: o protótipo em cima (tela do mestre do protótipo, recorte no lugar do figurante) e o programa embaixo (o recorte segue a reta do deslize, então o pender e o subir ficam no quadro). Os números do balanço são os do protótipo (0,07 rad, 0,03 casa): a 36 px por casa o pender move a cabeça uns 2 px, o que fica pequeno nos dois.
- `lado-a-lado.png`: a tela do jogador do protótipo ao lado da tela da jogadora no programa, de dia e de noite. O programa usa um pátio de lajotas com paredes, 3 tochas que crepitam, 36 figurantes e a vista da Ana de 9 casas (metade à noite). De dia a beira preta da vista aparece; de noite a gente perto das tochas esquenta e a de longe escurece no azul da noite, mantendo o contorno e um resto de cor. Por isso a tinta da noite sobre a gente não mudou (item 4 do conselho).
- O gráfico do passo é teste, amostrado a cada 0,1 s sem desenhar: `client/src/pixi/gente/passoDoBoneco.test.ts` e `camadaDaGente.test.ts`.

## O que mudou no boneco (volta 1)

- Braços com mãos, peito com luz de cima e sombra da cabeça, contorno no tom escuro da própria cor (ESTILO-DO-RPG, regras 1 e 5). As 8 roupas, as 5 peles e os 6 cabelos do protótipo.
- Roupa do lugar: 7 lugares, cada um com 8 cores e as peças dele (gorro e lenço no porto, boina e avental na oficina, capuz e estola no templo, elmo e ombreiras no militar, tiara, gola e capa no castelo, chapéu de palha no campo). A cidade usa as cores do protótipo. O lugar é lido nesta ordem: a escolha do mestre na área (`roupaDoLugar`; desligada = cidade); os objetos da sala pelo grupo do catálogo, com pelo menos 2; palavras do nome da sala; cidade.
- O passo (`client/src/pixi/gente/passoDoBoneco.ts`): ritmo e força crescem com a velocidade, o corpo pende para o lado em que anda, entra em 70 ms e sai em 80 ms. Com "Menos movimento" ou o balanço desligado na área, fica parado; o deslize continua.
- Luz e sombra: a gente fica embaixo do mapa de luz nos dois lados e, na jogadora, embaixo da névoa e da penumbra (faixa `genteDaVida`). No protótipo os figurantes são desenhados por cima do escuro.
- Opções por área: `roupaDoLugar` (ligada, lugar) e `balanco` (ligado, força de 0,5 a 1,5). Ainda sem tela: entram no painel da gente (R1.4).

## Medida `rotina-80-30-5` (p95 do quadro e maior tarefa; a volta 2 não mudou código)

| Trecho | Mestre antes | Mestre depois | Jogadoras antes | Jogadoras depois |
|---|---|---|---|---|
| Janela 1 | 16,6 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 |
| Janela 2 (tiro) | 16,7 ms, 87 ms | 8,4 ms, 51 ms | 16,7 ms, 0 | 8,4 ms, 0 |
| Janela 3 | 25 ms (reprova), 0 | 16,6 ms, 93 ms | 16,7 ms, 0 | 8,4 ms, 78 ms |
| Pico | 24,9 ms (reprova), 87 ms | 8,4 ms, 51 ms | 16,7 ms, 0 | 8,4 ms, 0 |

Os JSON e os relatórios estão em `docs/desempenho/rotina-r13/`. No depois, a janela 3 reprovou outro item: as 5 jogadoras receberam 7 envios da vida no mesmo segundo (o teto é 5), na janela da tarefa de 93 ms do mestre. O R1.3 não muda o envio; o build tinha as mudanças ainda não commitadas do R0.2b em `net/sessao/`. A causa não foi investigada.
