# Roteiro da sessão: Esgoto, a fatia

1. Se o grupo ficar no hub lendo os manômetros, faça o Tri gritar do sudeste e não marque o relógio.
2. Se o grupo explorar A e achar o diário no beco do tanque, não mexa no mapa e marque +1 no relógio quando sair de A.
3. Se o grupo girar a Válvula de B, deixe o coletor baixar (o app faz), diga que o manômetro da cisterna subiu e marque +1 no relógio.
4. Se o grupo atravessar a ponte baixa e passar a grade do fundo, mostre a lanterna do Tri na caixa de areia e marque +1 no relógio (troca de setor).
5. Se o grupo girar a comporta-mestra, faça Abrir comporta (clique direito), Esvaziar no bolsão, pare o relógio e comece a corrida de 4 rodadas.
6. Se o relógio chegar a 4, 6 ou 8, suba o bolsão (Até onde 60, 75 ou 100, e Começar); em 8, arraste o Tri para a grade e o resgate passa a pedir a comporta-mestra.

## Como esta cena foi montada

Por um script descartável em `client/e2e/` (apagado depois de gerar os dois arquivos), com as funções do app: `createEmptyMap` (40 x 30 casas, grade de 64 px), `buildRoomFromDraft` e `buildRegularPolygonRoomFromDraft` (o hub de 8 lados) com `addRoom`, `addDoorOnWall` e `addOpeningOnWall` nas ligações, a lista `aguas` (2 rios, a cisterna em lago e o bolsão em lago com `enchente`), `addProp` (comportas, pontes, pilares, manômetros, manivelas, grade), `addStair` + `addPin` (escadas de bueiro com pino de viagem), pinos alavanca com `aguaLigada` (as 2 válvulas), `comPincelada` (o gás) e a neblina e a fumaça verdes. O relógio é o cronômetro guardado em `adventure.json` (`mesa.cronometros`), parado em 08:00. Id do mapa: `map_esgoto_grande_fatia`, que não colide com a campanha.
