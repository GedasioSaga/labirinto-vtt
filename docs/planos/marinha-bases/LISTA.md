# Bases da Marinha (cinco bases prontas, a muralha com andar, 26 peças, quatro chãos e três paredes)

Lista do lote de 31/12/2026, no molde de `docs/planos/vulcoes/LISTA.md`. Pedido do dono: "preciso de mais disso, preciso de mais estruturas,
texturas, objetos da marinha. Faça mais bases: 1- Bases simples 2-Bases Medias 3-Bases Gigantes 4-Fortalezas 5-Ilhas inteiras". Em 29/12:
"no geral sempre vou querer que de para personalizar o maximo que eu eu posso".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo: luz de cima à esquerda, nada miúdo no zoom de 100%.
- O emblema é nosso: a rosa de oito pontas. Nada de nome, símbolo ou uniforme de obra de terceiros.
- Nada do que já existe muda de cara. O arquivo do mapa sobe para o formato **65**; o mapa antigo abre igual.
- A base é feita de paredes, portas, chãos, objetos e gente comuns: depois de pronta, o mestre mexe em qualquer coisa.

## O que já existia e foi aproveitado

`canhaoDeMuralha`, `torretaEmDomo`, `torreaoComFaixa`, `torreFarol`, `portaoDaBase`, `circuloDePouso`, `holofoteDeVigia`, `guindasteDePorto`,
`boiaDeSinal`, `mastroDeSinais`, `ponteLevadica`, o píer, o bote e a parede Pedra branca com faixa. Não havia navio de guerra, doca nem hangar.

## As cinco bases (painel Bases da Marinha)

| Tipo | Jeitos | Terreno, em casas, no tamanho normal |
|---|---|---|
| Simples | vigia, fortim | 48 x 41 |
| Média | pátio, doca | 80 x 66 |
| Gigante | estaleiro, quartel | 138 x 108 |
| Fortaleza | anéis, estrela | 104 x 110 |
| Ilha inteira | baía, pico, comprida | 154 x 116 |

O terreno já conta o mar em volta. O mestre escolhe o tamanho, o estado (nova, em uso, abandonada, destruída), os prédios, a guarnição, os
canhões e de quem são, a cor da faixa e do telhado, o emblema, o lado do portão, a hora e a semente. Tirar devolve o mapa de antes, um Ctrl+Z
desfaz tudo. Refazer põe a base inteira de novo: se o mestre mudou alguma peça dela (a tranca, o que há no baú, o canhão, a luz, o lugar), o
painel avisa que essas mudanças se perdem e pergunta antes. O que ele pôs por cima fica. A base refeita maior do que era vai para o terreno livre
mais perto quando não cabe no dela.

A conta mora em `client/src/regras/marinha/`: `planta.ts` sorteia, `vistoria.ts` confere se dá para ir a pé do portão a cada porta e
`montar.ts` leva ao mapa. O robô `bases.robo.test.ts` faz isso com 60 sementes de cada tipo.

## A muralha com andar

`muralhaReta`, `muralhaQuina`, `muralhaTorre` e `muralhaPortao` são relevo no mesmo piso: a face barra, o alto é chão, e a escada da torre
sobe. O canhão posto em cima atira por cima da beira. A altura nasce em 3 casas (de 2 a 5) e segue a peça quando ela anda. Regra em
`client/src/regras/muralha/`.

## Medidas de referência

Só medida e planta, nenhum desenho copiado. Os verbetes são da Wikipédia em inglês, sob a licença CC BY-SA.

| Verbete | O que saiu dele |
|---|---|
| Martello tower, Coastal battery | a base simples: uma torre baixa, a peça que gira em arco e o alojamento ao lado |
| Fort Boyard, Sea fort, Château d'If | a fortaleza em anéis, com o pátio no meio e o mar em volta |
| Bastion fort, Suomenlinna | a fortaleza em estrela e a ilha com muro só do lado do mar aberto |
| Naval base, Dry dock | a gigante: docas secas com navio, guindastes, oficinas e quartéis |
| Barracks, Casemate | os cômodos do alojamento e do paiol, e a espessura do muro |

## As 26 peças novas

As fichas estão em `client/src/lib/mobilia/doMovelDaArteNova/marinhaDeGuerra.ts`, e o desenho, em
`client/src/texturas/meioTermo/moveis/marinhaDeGuerra/`. A primeira versão é a de partida.

| Peça | Na mesa (casas) | Versões |
|---|---|---|
| `muralhaReta` | 10 x 5 | Nova, Gasta, Rompida |
| `muralhaQuina` | 5 x 5 | Nova, Gasta, Com emblema |
| `muralhaTorre` | 7 x 7 | Com escada, Com emblema, Gasta, Sem escada |
| `muralhaPortao` | 10 x 5 | Nova, Com emblema, Gasta |
| `porticoDeEntrada` | 6 x 1,6 | Com placa, Com emblema, Gasto |
| `bateriaEmArco` | 7,6 x 4,4 | Com trilho, De lajes, Gasta |
| `canhaoGiratorioDuplo` | 4 x 2 | Pronto, Coberto, Quebrado |
| `casamata` | 4,4 x 3,4 | De concreto, Gramada, Gasta |
| `torreDeComando` | 4,6 x 4,6 | Nova, Com emblema, Gasta |
| `docaSeca` | 13 x 5,4 | Com navio, Vazia, Alagada |
| `guindasteDeCais` | 7 x 3,4 | Parado, Com carga, Gasto |
| `portaoDoMar` | 6 x 2,4 | Fechado, Aberto, Arrombado |
| `correnteDoPorto` | 8 x 1 | Esticada, Com boias, Partida |
| `estatuaDoAlmirante` | 3 x 3 | De pedra, De bronze, Derrubada |
| `obstaculosDeTreino` | 7 x 3 | Com traves, Com rede, Gasta |
| `arquibancadaDeFormatura` | 6 x 2,6 | Com toldo, Aberto, Gasto |
| `armarioDeArmas` | 2,4 x 0,9 | Cheio, Vazio, Arrombado |
| `bancadaDeRancho` | 4 x 1,8 | Servida, Limpa, Revirada |
| `painelDeComando` | 3 x 1,2 | Ligado, Desligado, Quebrado |
| `minaMaritima` | 2 x 2 | Boiando, Na areia, Aberta |
| `periscopio` | 1,4 x 1,4 | Em uso, Recolhido, Quebrado |
| `quadroDePatentes` | 2,4 x 1 | Completo, Uma patente, Gasto |
| `rampaDeBarcos` | 6 x 4 | Com bote, Vazia, Gasta |
| `celaDoMar` | 4 x 3,4 | Seca, Alagada, Arrombada |
| `sireneDeAlarme` | 1,6 x 1,6 | Parada, Tocando, Quebrada |
| `boiaDeAmarrar` | 1,4 x 1,4 | Boiando, Com o cabo, Na areia |

A mina, a sirene e a cela são só desenho: a mina não explode sozinha, a sirene não toca som, e a grade da cela não tem tranca. Para isso o mestre
usa a armadilha, o som e a porta que o programa já tem.

## Os quatro chãos novos

| Cartão | Formas | Onde a base usa |
|---|---|---|
| Convés de navio | Lavado, Cinzento de sol | o píer de madeira |
| Chapa antiderrapante | Cinza, Azul | o gerador e o hangar |
| Pátio com rosa dos ventos | Pintado, Gasto | fica para o mestre pintar |
| Concreto do cais | Seco, Molhado | o cais e a volta das docas |

## As três paredes novas

| Parede | Onde a base usa |
|---|---|
| Azul-marinho com rodapé | o comando e a casa do comandante |
| Casco rebitado | o hangar e a oficina |
| Pedra com ameias brancas | o terraço da torre da fortaleza |

A folha de peças de cada uma sai do gerador do estúdio (Python, sem sorte solta), como as outras; a receita está em
`client/src/texturas/paredes/catalogo.ts`.

## As seis versões novas em peças que já existiam

A primeira versão de cada peça não muda. O desenho está em `client/src/texturas/meioTermo/moveis/versoes/daMarinhaVersoes.ts`.

| Peça | Versão nova | Onde a base usa |
|---|---|---|
| `beliche` | Da tropa | o alojamento |
| `mesaDeMapas` | De guerra, com navios | a sala de guerra |
| `sinoNoSuporte` | De alarme | o pátio da simples e da média |
| `caixasDeMunicao` | Da Marinha | o arsenal, o paiol e a torre |
| `pilhaDeBalasDeCanhao` | No berço de ferro | o paiol e o pátio |
| `alvoDeArcoEFlecha` | De tiro | junto ao muro, onde a tropa treina |

A boia de amarrar virou peça própria, porque a boia de sinal é uma imagem pronta, e não um desenho por código.
