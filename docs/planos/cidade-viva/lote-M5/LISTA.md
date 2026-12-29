# Lote M5: o hospital de hoje (10 objetos)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M2 e M3. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no ano
atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem logotipo e sem
  letra que se leia.
- **Sem cruz vermelha**, que é um sinal protegido: o remédio é uma pílula de duas cores e o socorro uma gota verde.
- Todas as novas são da época `moderno` e moram em **Hospital e necrotério**.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,4 casa.
- Só a mesa de cirurgia, o biombo e o armário de remédios têm corpo de barrar; nenhuma nasce barrando.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Suporte de soro (`suporteDeSoro`) | base de cinco pés com 51 a 61 cm; 1,3 a 2,8 m de altura | 0,5 x 0,5 | com a bolsa, com sangue, vazio, tombado (1,5 x 0,5) | nada parecido |
| 2 | Monitor cardíaco (`monitorCardiaco`) | tela de 32 a 34 x 28 a 30 x 14 a 19 cm; o pé de rodinhas é medida nossa | 0,6 x 0,6 | batendo, sem pulso, desligado | `monitorComTeclado` é o do computador |
| 3 | Cadeira de rodas (`cadeiraDeRodas`) | 1,1 a 1,2 x 0,6 a 0,7 m | 0,7 x 1 | vazia, com manta, com soro | nada parecido |
| 4 | Biombo hospitalar (`biomboHospitalar`) | medida nossa: três folhas de 60 a 70 cm | 2 x 0,5 | três folhas, uma folha (0,9 x 0,5), manchado | `biombo` é o de madeira e papel |
| 5 | Armário de remédios (`armarioDeRemedios`) | 90 x 41 cm, 1,8 m de altura | 0,9 x 0,4 | fechado, aberto (0,9 x 0,8), arrombado, vazio | nada parecido |
| 6 | Carrinho de emergência (`carrinhoDeEmergencia`) | 65 a 93 x 48 a 56 cm, 1 a 1,1 m de altura | 0,8 x 0,55 | fechado, gaveta aberta (0,8 x 0,9), com desfibrilador | nada parecido |
| 7 | Longarina de espera (`bancoDeEspera`) | já existe | 1,6 x 0,6 | as de sempre | é o Banco de espera: a busca acha, e a do meio com mesinha deixa de contar como lugar |
| 8 | Mesa de cirurgia (`mesaDeCirurgia`) | 2 x 0,5 m, 67 a 97 cm de altura; foco de 50 a 70 cm | 2 x 1 | com o foco, coberta, usada | `macaHospitalar` anda; esta é fixa, com a lâmpada em cima |
| 9 | Cilindro de oxigênio (`cilindroDeOxigenio`) | o pequeno: 11 cm de diâmetro e 64 cm; o grande é medida nossa | 0,4 x 0,4 | de pé, no carrinho (0,5 x 0,5), par (0,7 x 0,4), caído (1,3 x 0,4) | nada parecido |
| 10 | Lixeira hospitalar (`lixeiraHospitalar`) | medida nossa: 50 litros de pedal | 0,5 x 0,5 | de pedal, para agulhas, tombada (0,9 x 0,5) | `lixeiraDePedal` é a do banheiro |

## Como ficou (28/12/2026)

- As nove novas entraram em `client/src/lib/mobilia/doMovelDaArteNova/hospital.ts`, com 30 versões. A longarina é o Banco de espera, que
  já existia.
- **O batimento** anda da esquerda para a direita, uma passada a cada 2 segundos. Com menos movimento ligado no computador, a linha fica
  inteira acesa e parada.
- **O foco da cirurgia** ilumina o mapa em volta da mesa, sem tremer, e a mesma chave apaga os dois.
- **A longarina com mesinha** passou a ter dois lugares: ninguém mais senta em cima da mesinha.
- **A enfermaria moderna do Mobiliar** usa o biombo hospitalar e o suporte de soro. Em Muita, também o armário de remédios, a lixeira e a
  longarina. As velas ficaram só no medieval.

## As opções

- **Mesa de cirurgia com o foco**: o foco ilumina o mapa de verdade, com liga e desliga e força.
- **Monitor cardíaco**: a linha do batimento anda na tela, com liga e desliga e força. Em "Sem pulso" a linha é reta.
- **Cadeira de rodas** e **Longarina de espera**: a gente da casa senta nelas.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. As fotos foram abertas em 28/12/2026.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Mesa de cirurgia | a coluna no meio, o colchão preto em gomos e o prato redondo de lâmpadas num braço vindo do teto | foto "Laparoscopic operating theatre.jpg", Dr.jayesh amin, Wikimedia Commons (CC BY-SA 3.0): só o jeito |
| Mesa de cirurgia | 2.000 x 500 mm, altura de 670 a 970; foco de 500 e 700 mm | fichas em medicalexpo.com e trivitron.com: só a medida |
| Monitor cardíaco | fundo preto, uma linha por medida, cada uma de uma cor, com os números à direita | foto "Vital signs monitor display.jpg", James Stenberg, Wikimedia Commons (domínio público): só o jeito |
| Monitor cardíaco | 322 x 276 x 137 e 336 x 297 x 187 mm | fichas em somatechnology.com: só a medida |
| Suporte de soro | a bolsa pendurada na altura da cabeça, com o tubo descendo | foto "Patient lying in hospital bed in intensive care unit in Germany in 2015.jpg", Pittigrilli, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Suporte de soro | base de cinco pés de 20 a 24 polegadas | universalmedicalinc.com e alimed.com: só a medida |
| Cadeira de rodas | o assento e o encosto de lona preta entre as duas rodas grandes, com as pequenas e os estribos na frente | foto "Medline F-1 manual wheelchair 1.JPG", Stephen B Calvert Clariosophic, Wikimedia Commons (CC BY-SA 4.0): só o jeito, sem a marca |
| Cadeira de rodas | teto de 1.200 x 700 mm; as comuns de 1.100 a 1.200 x 600 a 700 | norma ISO 7193, trecho em cdn.standards.iteh.ai: só a medida |
| Carrinho de emergência | gavetas vermelhas de alturas diferentes, tampo claro com beira e o aparelho em cima | fotos "WaterlooRedCrashCart.png", Paul Odermatt (CC BY 4.0), e "Crash cart 001.jpg" (CC BY-SA 4.0), Wikimedia Commons: só o jeito, sem a marca |
| Carrinho de emergência | 67 x 49, 76 x 56, 93 x 56 e 65 x 48 cm | somatechnology.com, globalindustrial.com, webstaurantstore.com e healthmanagement.org: só a medida |
| Armário de remédios | 900 x 410 x 1.800 mm, duas portas | medicalexpo.com: só a medida |
| Cilindro de oxigênio, visto do alto | o ombro redondo claro com o corpo de outra cor e a tampa da válvula no meio | foto "Oxygen cylinders at the hospital in Tomaszów Mazowiecki, Poland.jpg", WrS.tm.pl, Wikimedia Commons (domínio público): só o jeito |
| Cilindro de oxigênio | 11,2 x 63,8 cm e 11,1 x 65,1 cm | airgas.com e websites.umich.edu: só a medida |
| Lixeira para agulhas | a caixa vermelha com a tampa branca de funil e o selo amarelo | foto "Sharps container - cropped.jpg", Joe Mabel, Wikimedia Commons (CC BY-SA 3.0): só o jeito, sem a marca e sem o sinal |
| Suporte de soro, biombo, cadeira e armário vistos do alto | procurei em 28/12/2026 e não achei foto do alto com licença livre: a proporção é nossa | nenhuma |
