# Megaestruturas: a planta de cada uma, as peças e as medidas

Pedido de 29/12/2026: estruturas enormes, que se veem de longe, onde se entra, e em que o mestre muda tudo o que pode.

De cima, um colosso vira um retângulo grande. O tamanho se percebe por outras coisas: a sombra comprida no chão, os andares em degraus, a ponte sobre o vazio, a casinha ao lado e o que se mexe. Toda planta daqui usa as cinco.

## O que está pronto

| Estrutura | Planta (casas) | Andares | Por dentro |
|---|---|---|---|
| Torre-fábrica no buraco | 66, 82 ou 104 de lado | 3 a 5 | -1 fundição; 0 galeria, salão das máquinas e as quatro pontes; alojamento; comando com varanda; pouso no alto |
| Muralha-barragem | 64, 82 ou 100 por 58 | 2 ou 3 | -2 poço das turbinas (só com 3); -1 galeria, salão das turbinas e comando; 0 vale, casa de força e a estrada no alto da parede |
| Castelo-gigante | 52 x 70, 64 x 84 ou 80 x 104 | 2 a 4 | O corpo é a planta: portões nos pés, galerias nas pernas e nos braços, salão no peito e fornalha no coração; em cima, o trono e o comando atrás dos olhos |
| Cidade que anda | veículo de 18 x 12, 24 x 16 ou 30 x 20; convés de 58 x 36, 74 x 44 ou 92 x 54 | 2 ou 3 | -1 casa das máquinas; 0 convés com o bairro; 1 passarela e ponte de comando (só com 3) |

### Torre-fábrica no buraco
- O poço são quatro abismos, um entre cada par de pontes. O que sobra de chão entre dois é a ponte: cair é pelo lado, passar é pelo meio.
- O elevador e as escadas ficam no mesmo canto em todos os andares.
- As casas fazem um anel torto na beira. Destruída, sobram sempre duas pontes.

### Muralha-barragem
- A parede é relevo no mesmo piso, com altura 5 (`regras/muralha/geometria.ts`). O vale é o chão comum; quem sobe é o alto. A escada da torre de cada ponta entra pelo sul.
- Cada comporta tem um rio só dela. Fechada, a calha seca e dá para andar nela. Funcionando, metade nasce aberta; Parada, todas fechadas; Em ruína, uma emperrada aberta.
- No comando da galeria há uma alavanca por comporta, e uma no chão que mexe em todas.
- Um canhão gigante por pilar. O que não couber vira aviso no painel, não some calado.
- Rompida, um vão leva a água e a estrada; as duas torres continuam de pé, uma de cada lado.

### Castelo-gigante
- Um colosso de pedra deitado, com a cabeça em cima e a entrada nos pés. Torres nos ombros, salas redondas nos joelhos, braços e pernas como galerias, salão no peito.
- O rosto e a mão são peças. "Respira" e "Acordado" nascem desligados, e o tremor respeita "menos movimento".

### Cidade que anda
- No mapa, ela é um veículo como os outros: tem ficha, faixa na cor do mestre e lugar para subir. O passo é o do veículo.
- "Criar o convés pronto" faz a cena de dentro, com a proa à direita. A saída do convés dá para a rua, na casa certa conforme a frente do veículo.
- A rua do meio vai da popa à proa. Chaminés e tanques ficam na popa; as casas (10, 17 ou 30), no resto; a sala das cartas, na torre da proa.
- O miolo desce à casa das máquinas e, com 3 andares, sobe à ponte de comando pela passarela.
- As ruas do convés são de chapa: o calçamento de pedra fica por baixo do ferro na pilha do terreno.
- O Ctrl+Z não tira o veículo que já tem convés, para não prender quem está lá dentro. Ele sai apagando a ficha.

## As escolhas
Tamanho, andares, material (pedra, ferro, latão), estado (Funcionando, Parada, Em ruína, Destruída), canhões, chaminés ou comportas, dia ou noite, gente de fundo, o que se mexe (chave e força), semente e nome (até 24 letras, o que a placa mostra).

Só no castelo-gigante: Respira e Acordado. Só na cidade que anda: Anda sobre (esteiras ou pernas) e Frente (os quatro lados).

## As peças novas

| Peça | Medida (casas) | Versões |
|---|---|---|
| Ponte de treliça | 12 x 5 | Inteira, Gasta, Caída |
| Sombra comprida | 16 x 16 | De torre, De muralha, De gigante, De cidade |
| Alto da barragem | 10 x 6 | Inteira, Gasta, Rompida |
| Pilar da barragem | 9 x 9 | Com escada, Sem escada, Gasto |
| Face da barragem | 10 x 6 | Em degraus, Com os tubos, Com a calha, Gasta |
| Canhão gigante duplo | 6 x 3 | Pronto, Coberto, Quebrado |
| Rosto de colosso | 11 x 11 | Inteiro, Gasto, Partido |
| Mão de colosso | 10 x 9 | Aberta (polegar à direita ou à esquerda), Fechada, Partida |
| Cidade que anda | 24 x 16 | De esteiras, De pernas, Em ruína, Queimada |

O resto é feito do que já existia: chaminé, caldeira, turbogerador, comporta, alavanca, holofote, casa, letreiro.

## As medidas de verdade
Serviram para a proporção, não para a escala: uma represa real não cabe em mapa nenhum.

| O quê | Medida | Fonte |
|---|---|---|
| Represa de gravidade, concreto | 285 m de alto, 700 m de comprido, 15 m de largo no alto e 200 m na base | en.wikipedia.org/wiki/Grande_Dixence_Dam |
| Torre de resfriamento | até 200 m de alto e 100 m de largo | en.wikipedia.org/wiki/Cooling_tower |
| Escavadeira de rodas | 96 m de alto, 225 m de comprido, 46 m de largo, roda de 21 m, anda de 2 a 10 m por minuto, 5 pessoas | en.wikipedia.org/wiki/Bagger_293 |
| Plataforma de petróleo de base de concreto | base de 85 m e estrutura de 111 m de alto | en.wikipedia.org/wiki/Oil_platform |

Consultadas em 31/12/2026. O texto da Wikipedia é CC BY-SA 4.0; daqui saíram só os números, nenhuma imagem nem trecho.

O que elas ensinaram: a represa é muito mais larga embaixo que em cima, por isso a face em degraus toma o dobro da estrada; e a máquina que anda é comprida e devagar, com pouca gente.

## O que falta
1. **Cidade-montanha em camadas** (opcional). Receita: uma planta nova em `regras/megaestruturas`, com três ou quatro anéis de relevo (altura 1 a 4), rua em caracol ligando os anéis, casario em cada anel (`casario.ts`) e o palácio no alto, sobre `obra.ts`.
2. **Cânion de máquinas** (opcional). Receita: dois paredões de relevo com um abismo no meio, três pontes de treliça, casas de máquinas dos dois lados e guindastes na beira.
3. **Rastro da cidade que anda**: o sulco no chão por onde ela passou. Receita: uma textura de chão `sulco` e o caminho do veículo guardado em poucos pontos.
4. **Esteira correndo e perna que pisa** quando a cidade anda. Receita: separar a esteira como peça que mexe (`corre`, em `dieselpunk/apoio.ts`) e ligá-la ao passo do veículo.
