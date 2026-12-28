# Lote M8: transporte (9 objetos)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M7 e M1. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no
ano atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`): sem preto puro, contorno
  no tom escuro da própria cor, cor contida. Sem marca, sem placa com texto, sem palavra na lataria, sem cruz vermelha e
  sem estrela da vida (são símbolos protegidos).
- Todas são da época `moderno` e moram em **Veículos e transporte**.
- **A escala é a do Carro moderno de hoje**: o sedã de 4,7 x 1,9 m tem 3 x 1,5 casas. Os compridos encolhem um pouco no
  comprimento (o ônibus de 12 m pediria 7,7 casas) e nenhum fica mais estreito que o carro ao lado.
- **A frente é a DIREITA** com o objeto sem giro: é o que "Virar veículo" lê (`client/src/regras/veiculo/corpo.ts`).
- Barram a passagem de fábrica os que uma pessoa não atravessa: viatura, ambulância, ônibus, furgão, caminhão e o carro
  batido. Moto e bicicleta não. O food truck também não, porque a caixa dele inclui o toldo onde o freguês fica.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | Lugares ao virar veículo | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|---|
| 1 | Viatura de polícia (`viaturaDePolicia`) | sedã de 5,15 x 1,56 m de altura; SUV de 5,05 x 2,10 m, 1,76 m de altura | 3,2 x 1,6 | sedã, SUV, à paisana (luz solta no teto) | 4 | era uma versão do Carro moderno; vira peça própria, com o giroflex que liga e desliga |
| 2 | Ambulância (`ambulancia`) | 6,0 x 2,0 m, 2,6 m de altura | 3,8 x 1,7 | fechada, portas abertas com a maca (4,6 x 1,7) | 4 | era uma versão do Carro moderno; vira peça própria, no tamanho certo e com luzes |
| 3 | Moto (`moto`) | 2,02 x 0,80 m, 1,06 m de altura | 1,5 x 0,7 | parada, de entrega com baú, tombada (1,5 x 1,1) | 2 | nada parecido |
| 4 | Bicicleta (`bicicleta`) | 1,75 x 0,60 m | 1,4 x 0,6 | em pé, com cesta, tombada (1,4 x 0,9) | 1 | nada parecido |
| 5 | Ônibus (`onibus`) | 12,1 x 2,55 m, 3,1 m de altura | 7,6 x 2 | urbano, escolar | 20 | nada parecido |
| 6 | Furgão (`furgao`) | 5,98 x 2,06 m, 2,65 m de altura | 3,7 x 1,6 | fechado, portas abertas (4,4 x 1,6), com escada no teto | 8 | nada parecido |
| 7 | Caminhão (`caminhao`) | baú de 4,9 x 2,4 m, uns 7,5 m com a cabine | 4,8 x 1,8 | baú, carroceria aberta, com carga | 3 | nada parecido |
| 8 | Carro batido (`carroBatido`) | o sedã de 4,7 m | 3,2 x 1,8 | de frente, de lado, capotado | não vira veículo | nada parecido |
| 9 | Food truck (`foodTruck`) | caixa de 4,9 x 2,4 m, 3,1 m de altura; janela de 1,8 m | 4 x 2,4 | aberto (toldo e balcão), fechado (4 x 1,8) | 3 | `barraca` é a de feira; este anda |

## Como ficou (28/12/2026)

- As nove entraram em `client/src/lib/mobilia/doMovelDaArteNova/transporte.ts`, no grupo Veículos e transporte, com 24 versões.
- **Viatura e ambulância saíram do Carro moderno.** Quem já tem uma no mapa continua com ela; no painel só aparece a peça nova.
- **Oito viram veículo**, com a frente certa e os lugares da lista (dá para mudar). O carro batido não anda.
- **O giroflex** tem chave e força na ficha da peça e no cartão Veículo. Quem liga é o mestre; a jogadora que dirige vê a luz
  girar com o carro e não ganha controle. Ao virar objeto de novo a escolha continua.
- Quem dirige senta no meio do teto, e a ficha tapa a barra: é o clarão no chão, dos dois lados, que mostra a luz ligada.
- O arquivo do mapa não mudou de formato: a luz usa o campo que o Cassino já tinha.
- Não entrou: sirene (som) e farol aceso. Ficam para outro item, se o dono quiser.

## As luzes (opção liga e desliga, com força)

- **Giroflex** na viatura e na ambulância: vermelho e azul na viatura, vermelho e branco na ambulância, em contratempo.
  Uma volta leva 1,2 segundo, e todos os giroflex do mapa batem juntos: cinco viaturas lado a lado não viram pisca-pisca.
- Nasce ligado; o mestre desliga e escolhe a força na ficha da peça e na ficha do veículo. A versão guarda o desenho, a chave
  guarda a luz.
- A luz gira junto com o corpo quando a peça vira veículo.
- Com "menos movimento" ligado, as lâmpadas ficam acesas e paradas.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada
nem guardada no repositório.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Viatura | a barra de luz atravessa o teto logo atrás do para-brisa, com a tampa clara e as pontas de cor; o para-brisa escuro é a maior mancha vista de cima | foto "Swedish police car from above.JPG", Albin Olsson, Wikimedia Commons (CC BY-SA 3.0): só o jeito |
| Viatura | SUV de 198,8 x 82,6 x 69,4 polegadas; sedã de 202,9 polegadas de comprimento e 61,3 de altura | guia de frota da Ford (ford.com, MY25 PIU) e autopadre.com (sedã de 2013): só a medida |
| Os carros num pátio | a proporção entre carro, furgão e vaga vistos do alto | foto "Topdown look of a carpark near Club Street.jpg", Wanderingchina (Bob Tan), Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Ambulância | 236 polegadas de comprimento e 103 de altura; portas de trás de folha dupla | ficha "Transit Type II" em penncare.net: só a medida |
| Moto | 1.960 a 2.030 mm de comprimento, 750 a 820 de largura, 1.050 a 1.090 de altura | fichas de motos de 125 e 300 cc em motorcycles.honda.com.au e 1000ps.com: só a medida |
| Bicicleta | 169 a 178 cm de comprimento, guidão de 56 a 62 cm | fichas em solebicycles.com, mooncool.com e bikeinsights.com: só a medida |
| Ônibus | 12.135 x 2.550 mm, 3.095 mm de altura | ficha de um urbano de 12 m em mercedes-benz-bus.com, e dimensions.com "City, Transit Buses": só a medida |
| Furgão | 5.981 mm de comprimento, 2.059 de largura, 2.650 de altura | swissvans.com, vansdirect.co.uk e vanreviewer.co.uk: só a medida |
| Caminhão | baú de 16 pés de comprimento por 96 polegadas de largura | enterprisetrucks.com: só a medida; o comprimento com a cabine é conta nossa |
| Food truck | caixa de 14 a 22 pés, 96 polegadas de largura, 120 a 124 de altura; janela de 72 x 36 polegadas | ficha "F59 Foundation food truck" em morganolson.com e um edital em bidnetdirect.com: só a medida |
| Moto, bicicleta, ônibus e caminhão vistos de cima | sem foto com licença livre que servisse na busca de 28/12/2026: proporção das medidas acima | nenhuma |
