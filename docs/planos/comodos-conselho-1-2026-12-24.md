# Dividir em cômodos: o primeiro conselho (24/12/2026)

Pedido do dono: "Comodo você vai fazer que nem o mobiliar até ficar perfeito, tem que passar pelo conselho pelo menos 2 vezes depois de feito para achar erros e jugar o errado."

**Está pronto?** Não. As paredes fecham, mas a tela apaga trabalho do mestre sem avisar, e quase toda casa é a mesma fila de quartos num corredor. Cinco lentes, cinco revisões às cegas e um presidente; os achados errados saíram. O segundo conselho vem depois destes consertos.

## Lista de trabalho

**A. Perda de trabalho**
1. "Mobiliar" na casa dividida tira os móveis soltos da casa inteira (`aplicar.ts:106`). Travar, com o motivo. Prova: clicar em "Cozinha", 0 móveis mudam.
2. Trocar de planta apaga parede movida e porta trancada ou secreta (`plantaNaCasa.ts:202`). Perguntar antes, com a contagem. Prova: 3 mudanças, aviso "3"; cancelar deixa tudo igual.
3. Reabrir a ficha perde a planta marcada, e uma parede a mais some com as opções (`PlantaDaCasa.tsx:72`, `plantasDaCasa.ts:150`). Reconhecer pela marca gravada. Prova: fechar, pôr parede, reabrir; opções e "Outros móveis" na tela.
4. Redimensionar deixa parede curta (`salas.ts:694`), e "Outros móveis" erra o cômodo. Fechar ao soltar, no mesmo Ctrl+Z; desligar o botão até nova escolha. Prova: 0 vãos em 100 redimensionadas.

**B. Lugar errado**
5. Tapete, barris, horta e canteiro sobre a parede (`naFace.ts:107`). Conferir pelo desenho; não cabe, encolhe ou sai. Prova: 0 em 280 casas.
6. Parede de dentro na beirada da porta da rua (casas 7, 8, 13, 16, 18, 19). Afastar uma casa. Prova: 0 vãos comidos.
7. Peça fora de contexto: tigela sem mesa, poço de pedra no moderno (`anexos.ts:70`), fogão de ferro no medieval, mesa verde no jantar, geladeira na despensa. Prova: 0 de cada em 280.

**C. A casa como casa**
8. Só há plantas com corredor (`rascunho.ts:11`). Criar a do salão, com os cômodos abrindo para ele e uns para os outros. Na 10x8, menos cartões em vez de repetidos. Cota de 6 sem corredor: medieval pobre 5, médio 4, rico 3; moderna 1; com menos cartões, a mesma proporção, para cima. O primeiro cartão medieval é o do salão.
9. Corredor de 2 casas a partir de 200 casas de área interna; abaixo, 1, com no máximo 8 em linha reta (palpite, conferir jogando). Prova: duas fichas se cruzam, e uma 2x2 atravessa o corredor largo.
10. Portas que faltam: sala com corredor (6, 8), depósito com loja (16), oficina com a rua (3). Prova: 0 faltas em 280.
11. Quintal sem portão. Pôr no muro, com opção de desligar. Prova: 0 quintais sem portão.
12. Sala de 1,5 vez o maior quarto na casa rica, tirando um quarto; adega sempre menor que a cozinha. Prova: 0 fora.
13. Camas paralelas com uma casa livre, ou uma só; cama de casal no quarto do casal; um dossel só; lugares à mesa iguais aos das camas, até 8. Prova: 0 faltas.

**D. Tela e textos**
14. A frase do cartão mente (`rotulosDaPlanta.ts:54`): escrever pela planta que saiu. "Desligada, todas as portas começam fechadas." Nome do quintal dentro do quintal. Prova: 0 frases falsas em 100 cartões.

**E. Ganhos**
15. Chão próprio: lajota em cozinha e banheiro, mármore no banheiro rico (`chaoDoQuintal.ts:16`). O verde da grama fica: é o da sala aprovada.
16. Botões só dos tipos que servem (`tipoDaCasa.ts:11`), abrindo em Casa de família. Mercador depois do 10; Senhor depois do 13; "Um cômodo só" vira "Casa pequena"; Apartamento nunca com quintal. Mostrar "Não coube: ..." (`programa.ts:522`).

## Fica para depois
Mobiliar um cômodo só (o primeiro da próxima leva); janelas; telhado sobre o quintal; trocar um cômodo por outro; nome do cômodo no mapa.

## A régua nova
- Conta como falta tudo dos itens 5 a 14, medido pelo desenho, não pela caixa. Sem porcentagem única: publicar as faltas por regra.
- Conta por conjunto: 6 opções sem a cota de salão reprovam.
- Alguém que não construiu escolhe 20 casas ao acaso e as olha.
- Uma partida: grupo, luta no corredor, tela do jogador.

## Decidido no conselho
Não dividir a sala em várias agora: mexe no que o jogador recebe e arrisca vazar segredo. A tela avisa: "Som, segredo e gente valem para a casa inteira."
