# Roteiro da sessão: Esgoto, a fatia crescida (F1b, 19/12/2026)

1. Se o grupo ficar no hub lendo os manômetros ou tentando a porta de ferro, faça o Tri gritar do sudeste; arrombar: 2 sucessos, **+1 no relógio por tentativa**.
2. Se o grupo explorar A e achar o diário e a máscara no beco do tanque, não mexa no mapa; **+1** quando sair de A.
3. Se o grupo falar com a Mirta no acampamento, negocie (a máscara ou levá-la ao bueiro, **+1**); fechado o trato, aprove a Chave da grade e destranque a grade quando a usarem.
4. Se o grupo girar a Válvula de B, deixe o coletor baixar (o app faz), ponha o sifão em Baixa, diga que o manômetro da cisterna subiu e marque **+1**.
5. Se o grupo cruzar a ponte baixa, mostre a lanterna do Tri; pela grade do fundo eles **veem** o Tri (preso, água na cintura), que grita onde está a roda. **+1** por troca de setor.
6. Se o grupo entrar na galeria do rato-rei, solte o enxame (luta **+1**); o apito do ninho espanta os ratos uma vez. Na caverna de fungos, o lodo (luta **+1**).
7. Se o grupo entrar em C, pergunte: banqueta ou canal? No canal, o gás pergunta a cada ficha (com a máscara, "Nada").
8. Se o grupo girar a válvula de desvio, deixe o sifão baixar (o app faz), ponha o vertedouro em Alta e marque **−2** (só na 1ª vez).
9. Se o grupo pegar a roda e voltar ao hub (a porta de ferro abre por dentro), feche a Grande Comporta (clique direito no objeto), pause o bolsão e **congele** o relógio: o leito da enxurrada vira caminho até a cisterna.
10. Se o grupo girar a comporta-mestra **depois** do passo 9, abra o objeto comporta-mestra, esvazie o bolsão e comece a corrida de 4 rodadas, com o Algo grande puxando para a grade. Antes do passo 9, desfaça o puxão ("o volante não cede").
11. Se o relógio chegar a 4, 6 ou 8, suba o bolsão (Até onde 60, 75 ou 100 e Começar) e faça o que a cola diz (ratos, Algo grande, o Tri na grade).

## Quanto dura (PALPITE, grupo de 3 a 5 que não conhece a solução)

Nenhum grupo jogou esta cena; os minutos são palpite de mesa, sem medida.

| Trecho | Minutos (palpite) |
|---|---|
| Hub: chegada, manômetros, porta de ferro, o Tri gritando | 10 a 15 |
| A: galerias, placa, beco do tanque (diário, máscara), Válvula de B | 20 a 30 |
| Acampamento: a conversa com a Mirta (encontro social) | 15 a 25 |
| B: coletor, ponte baixa, caixa de areia, ver o Tri pela grade | 15 a 20 |
| Galeria do rato-rei, relógio de pressão, ninho | 15 a 20 |
| Luta: enxame de ratos e rato-rei | 20 a 30 |
| Baixios: galeria do lodo, caverna de fungos, vertedouro | 15 a 20 |
| Luta: lodo que sobe | 15 a 20 |
| C: entrar, banqueta ou canal, gás, painel, desvio, a roda | 30 a 45 |
| Volta ao hub e a Grande Comporta | 10 a 15 |
| D: comporta-mestra, corrida de 4 rodadas, Algo grande, soltar o Tri, sair | 25 a 35 |
| Mesa travada e dicas (2 ou 3 vezes) | 10 a 20 |
| **Soma, se o grupo passar por tudo** | **220 a 325 (3h40 a 5h25)** |

- **Rota curta** (arrombar a porta de ferro logo, roda, Grande Comporta, comporta-mestra, Tri): hub 15 + A 25 + C 35 + volta 10 + D 30 + dicas 15 = **cerca de 2h10**. É o piso: abaixo das 2 h só se o grupo pular A inteiro.
- **Rota típica** (Válvula de B, ver o Tri, sul ou chave da Mirta até C, desvio, roda, comporta-mestra): **2h40 a 3h30**.
- **O que leva a sessão para perto de 4 h:** as duas lutas e a conversa com a Mirta; os 3 becos com prêmio; o grupo dividido entre a Válvula de B e o sul; o relógio chegar a 8 (resgate debaixo d'água, mais 15 a 20 min).
- **O que a encurta:** arrombar a porta de ferro na primeira hora; o apito ou a máscara pularem as lutas e o gás; um jogador que leia o diário e o relógio de pressão cedo; o mestre dar a dica 3 cedo demais.

## Lacunas (o que você faz na mão, e o que faltou como peça)

- **Uma alavanca move uma água só.** A Válvula de B não baixa o sifão sozinha; a válvula de desvio não sobe o vertedouro sozinha. Você faz (lacuna 2 do plano).
- **O relógio não anda por estado:** +1, −2 e o congelar são gestos seus (lacuna 1).
- **A comporta-mestra não sabe da Grande Comporta:** o app deixa puxar antes; você desfaz.
- **A roda não liga à comporta:** é um item na mochila; quem fecha a Grande Comporta é você (decisão de 14/12; o jogador girar a roda é decisão do dono, pergunta 2 do plano).
- **Porta de ferro:** "abre só de um lado" é do app; o arrombar e a grade destrancada com a chave ficam com você. PALPITE: não conferi se a chave da mochila abre sozinha uma porta trancada de parede (o `doorKey` que conheço é do pino de viagem).
- **As fichas dos encontros ficam à vista** quando a ficha do jogador as enxerga (não há ficha escondida do jogador). Para surpresa, deixe-as fora do mapa e arraste na hora.
- **Faltou peça:** grade de canal que sobe, válvula de registro, régua de nível, túnel submerso (o sifão usa pontes de laje no fundo, que a água Alta cobre), chão de caverna e neblina só em C (a neblina verde é do mapa inteiro). Tudo é arte provisória (D7 e D8 do plano).

## Como esta cena foi montada

Por um spec descartável em `client/e2e/` (apagado depois de gerar o `map.json`; o `adventure.json` da F1 ficou igual), refeito do zero com as funções do app, como na F1: `createEmptyMap` (80 x 54 casas, grade de 64 px), `buildRoomFromDraft` e `buildRegularPolygonRoomFromDraft` com `addRoom` (35 salas, a fatia da F1 deslocada +24 e +6 casas, mesmos ids e nomes), as ligações por `addDoorOnWall` e `addOpeningOnWall` (a parede certa achada pelo ponto, porque uma parede cortada ganha ids novos), `setDoorOpensFrom` na porta de ferro e `locked` na grade, a lista `aguas` (8 águas), `addProp` (48 objetos), `addStair` + `addPin` (as 3 escadas da F1) e 21 pinos (3 alavancas com `aguaLigada`, 6 com `item`), 8 fichas, 7 luzes, `comPincelada` (o gás) e a neblina e a fumaça verdes da F1.

## Aceite e provas (19/12/2026, das 20h27 às 20h47, hora do `date`)

- (a) Abre no mestre e na jogadora sem erro de página. A store lê 8 águas (sifão Alta, vertedouro Baixa, bolsão com enchente a 30%), 8 portas (1 trancada, 1 de um lado só), 2 comportas, 21 pinos, 6 itens, 9 fichas, 35 salas, 7 luzes e o gás.
- (b) Busca em grade com `validateTokenMove`. Sem mexer em nada: nem a roda nem o Tri. Só a Válvula de B: roda (pelo sifão) e Tri (pela grade de B). Só a porta arrombada ou só a chave: roda e Tri (pelo sul). Só a comporta-mestra: Tri pela cisterna (a regra do volante é sua). Grade e desvio: roda sim, Tri não. Tudo resolvido: todas as 35 salas alcançadas e 4 rotas ao Tri (grade de B, galeria da cisterna, leito da enxurrada, sifão). Saídas: H 4, A 3, B 3, C 4, S 2, D 4; becos com prêmio: tanque, relógio de pressão, ninho, sala do desvio.
- (c) As 3 alavancas e as 2 comportas, mexidas 2 vezes, voltam ao arquivo.
- (d) O relógio andou 3 segmentos (05:00 na jogadora) e recuou 2 (07:00).
- (e) Quadro p95 de 0,7 a 1,2 ms, 60 fps, nenhuma tarefa longa no mestre e na jogadora (RTX 3050, Chromium 1243, servidor de desenvolvimento, sem cargo nem rustc rodando).
