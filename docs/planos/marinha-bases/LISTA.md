# Bases da Marinha (cinco bases prontas, a muralha com andar, 19 peças e quatro chãos)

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
desfaz tudo, e Refazer troca só o que o mestre não mexeu.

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

## As 19 peças novas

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

## Os quatro chãos novos

| Cartão | Formas | Onde a base usa |
|---|---|---|
| Convés de navio | Lavado, Cinzento de sol | o píer de madeira |
| Chapa antiderrapante | Cinza, Azul | o gerador e o hangar |
| Pátio com rosa dos ventos | Pintado, Gasto | fica para o mestre pintar |
| Concreto do cais | Seco, Molhado | o cais e a volta das docas |

## O que ficou para depois, com a receita

- **Três paredes**: azul-marinho com rodapé, casco rebitado e pedra com ameias brancas. Modelo: `obsidiana-com-brasa` em
  `texturas/paredes/catalogo.ts`, com a pintura em `pixi/paredeEmPecas.ts` e o id no fim da lista de `types/mapa/paredes.ts`.
- **Sete versões a mais em peças que já existem**: beliche da tropa, mesa de guerra com mapa do mar, sino de alarme, boia de amarrar, caixas de
  munição da Marinha, pilha de balas no berço e alvo de tiro. Entram no fim da lista de versões; a primeira não muda.
