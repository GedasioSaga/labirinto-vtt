# Lote M10: a obra (8 objetos), o último dos lotes modernos

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M4 e M5. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no ano
atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem logotipo e sem
  letra que se leia: o cavalete da polícia é azul e branco, sem a palavra.
- Todas são da época `moderno` e moram em **Obra e canteiro**.
- 1 casa = 1 metro. Nada fica abaixo de 0,4 casa, a não ser a espessura do tapume, que é parede.
- O tapume é parede e já nasce barrando. A caçamba e o banheiro têm corpo de barrar, mas só barram se o mestre ligar.
- **Andaime e tapume esticam**: ganham mais um quadro de tubos, ou mais uma chapa, e nunca uma chapa mais larga.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Andaime (`andaime`) | quadros de 1,5 x 1 e 2 x 1 m; pranchas de 33 e 37 cm | 2 x 1, estica | com pranchas, sem pranchas, desmontado | `andaimeDeMadeira` é o antigo, de paus amarrados |
| 2 | Betoneira (`betoneira`) | 1,74 a 1,82 x 0,97 a 1,14 m, 1,5 m de altura (400 litros) | 1,5 x 1,1 | girando, parada, despejando (1,8 x 1,1) | nada parecido |
| 3 | Caçamba de entulho (`cacambaDeEntulho`) | 3,2 x 1,7 x 1 m (5 m³) | 2,8 x 1,7 | cheia, vazia, coberta | a versão Caçamba da `lixeiraDeRua`, pequena demais, se aposentou |
| 4 | Tapume (`tapume`) | chapa de 1,1 x 2,2 e 1,22 x 2,44 m; o metálico, 2 x 2,2 m | 2 x 0,3, estica | madeira, metálico, derrubado (2 x 1,2) | `cercaDeAlambrado` deixa ver através |
| 5 | Pilha de tijolos (`pilhaDeTijolos`) | medida nossa: um palete de 1 x 1 m | 1 x 1 | arrumada, tijolos soltos (1,4 x 1,2), blocos | `monteDeEntulho` é o que sobrou da parede |
| 6 | Sacos de cimento (`sacosDeCimento`) | 60 x 30 x 20 cm (50 kg) | 1,1 x 0,9 | pilha, um saco (0,7 x 0,5), rasgado | `sacosDeGrao` é o de estopa |
| 7 | Cavalete de obra (`cavaleteDeObra`) | 61 cm de largura, 1,15 m de altura, faixas de 20 a 30 cm | 1,2 x 0,5 | listrado, da polícia, tombado (1,2 x 0,9) | a versão Cavalete do `coneDeTransito` se aposentou |
| 8 | Banheiro químico (`banheiroQuimico`) | 1,12 x 1,22 m, 2,31 m de altura | 1,2 x 1,2 | fechado, aberto (1,2 x 2), fileira (3,6 x 1,2), tombado (2,2 x 1,2) | nada parecido |

O cone de trânsito, o carrinho de mão, a escada de mão, os paletes e o monte de entulho já existiam e passam a aparecer também em
**Obra e canteiro**.

## Como ficou (28/12/2026)

- As oito são novas e entraram em `client/src/lib/mobilia/doMovelDaArteNova/obra.ts`, com 25 versões. Obra e canteiro passa de 4 para 12 peças
  próprias.
- **A caçamba da Lixeira de rua e o cavalete do Cone de trânsito se aposentaram**: o mapa que já os tem abre igual, e o painel oferece as
  peças novas. A busca por "caçamba" e por "cavalete" acha as novas.
- **O arquivo do mapa não mudou de formato.**

## As sobras do Mobiliar de hoje, resolvidas na mesma leva

- **Cozinha moderna**, em qualquer riqueza: barril e saco de grão viram caixote de verdura, de laranja ou de garrafas; cesto de vime vira
  vaso ou caixote de maçã. **Sala moderna**: o baú vira cômoda. **Loja moderna**: o alfaiate usa um manequim, e a de penhores, uma caixa.
- **O micro-ondas** fica do tamanho dele: usa o fundo inteiro da bancada e nunca encolhe mais de um décimo.
- **O modelo Hospital** entrou no Mobiliar, sem altar: enfermaria (os leitos em uma ou duas filas), recepção, sala de cirurgia e
  consultório. Na Pouca, o soro sai junto com o leito dele. No medieval ele se chama
  Enfermaria. O nome da sala o sugere (hospital, enfermaria, clínica, consultório, cirurgia, ambulatório) e, no moderno, diz qual das
  quatro sai: "Sala de cirurgia" ganha a mesa de cirurgia, e "Recepção do hospital", o balcão. O depósito, o celeiro e o jardim do
  hospital seguem sendo depósito, celeiro e jardim.
- **O monitor cardíaco** desligado fica sem linha. **O ventilador** não pula quando a velocidade muda. A versão "A de fora" do
  ar-condicionado se chama **Unidade externa**.

## As opções

- **Betoneira girando**: o tambor gira devagar, com liga e desliga e velocidade.
- **Cavalete de obra**: os dois faróis piscam um de cada vez, com liga e desliga e força.
- **Caçamba**: a cor da chapa muda pelo material.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas e o jeito das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. As fotos foram abertas em 28/12/2026.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Caçamba de entulho, vista do alto | a caixa mais estreita no fundo que na boca, a beira dobrada e os ganchos dos lados | foto "Debris bin (43695976985).jpg", Eric Fischer, Wikimedia Commons (CC BY 2.0): só o jeito, sem a marca |
| Caçamba de entulho | a tinta gasta até a ferrugem nas quinas e a nervura grossa no meio da chapa | foto "Blue yellow skip.jpg", Digitura, Wikimedia Commons (CC0): só o jeito |
| Caçamba de entulho | 3,2 x 1,7 x 1 m | anúncio de aluguel em solutudo.com.br: só a medida |
| Betoneira | o tambor de barriga com a cinta de dentes, o motor de um lado e o par de rodas | foto "Abandoned concrete mixer (7244449816).jpg", photobeppus, Wikimedia Commons (CC BY-SA 2.0): só o jeito |
| Betoneira | a pequena, de tambor laranja, no meio da obra | foto "Base preparation.jpg", Donna Alvita, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Betoneira | 1818 x 1052 x 1475, 1823 x 1140 x 1458 e 1735 x 972 x 1558 mm | lojadomecanico.com.br e aecweb.com.br: só a medida |
| Andaime | os quadros de tubo em fila, as pranchas no piso e o guarda-corpo | foto "2018061101 Wurzener Strasse 56 Rohbau Moto G4 2018.jpg", VSchagow, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Andaime | quadros de 1,5 x 1 e 2 x 1 m, pisos de 200 x 33 e 150 x 37 cm | orcamentor.com e aecweb.com.br: só a medida |
| Tapume | chapas de 2,20 x 1,10 e 2,44 x 1,22 m; metálico de 2 x 2,2 m | madeiramadeira.com.br, telhanorte.com.br e aecweb.com.br: só a medida |
| Sacos de cimento | o papel pardo com a faixa de cor, os cantos quadrados e a pilha trançada no palete | foto "Portland Cement Bags.jpg", KVDP, Wikimedia Commons (domínio público): só o jeito, sem a marca |
| Sacos de cimento | 60 x 30 x 20 e 45 x 25 x 10 cm | telhanorte.com.br: só a medida |
| Cavalete de obra | a tábua de faixas de viés laranja e brancas entre dois pés em A | foto "Barricade (17183577115).jpg", Tony Webster, Wikimedia Commons (CC BY 2.0): só o jeito |
| Cavalete de obra | 61 cm de largura e 114 a 116 cm de altura; faixas de 20 a 30 cm | lawsonproducts.com e trafficsafetystore.com: só a medida. Na mesa ele é o largo, de 1,2 m |
| Banheiro químico | o corpo de cor viva com a porta de molduras e o teto claro arredondado | fotos "Custer Johns 1 (21107421).jpg" e "Custer Johns 2 (21107437).jpg", mexican 2000, Wikimedia Commons (CC BY-SA 2.0): só o jeito |
| Banheiro químico, por dentro e do alto | o banco cinza com a tampa redonda e o mictório no canto | foto "Bagnochimicointerno.jpg", Alienotto, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Banheiro químico | 112 x 122 x 231 cm | webstaurantstore.com e unitedrentals.com: só a medida |
| Tijolo e bloco | o tijolo de 9 x 19 cm e o bloco de 14 x 19 x 39 cm são medida nossa: procurei em 28/12/2026 e não achei ficha que pudesse citar | nenhuma |
| Andaime, betoneira, tapume, tijolos e banheiro vistos do alto | procurei em 28/12/2026 e não achei foto do alto com licença livre: a vista de cima é proporção nossa | nenhuma |

## O que ficou de fora de todos os lotes

Com os lotes M6 e M10 as 104 peças do plano estão feitas ou respondidas. Duas saíram de propósito, na segunda volta do lote M7:

- **Tripé com flash**: deu lugar ao Celular no chão, que rende mais numa investigação. Nada parecido existe hoje.
- **Saco mortuário**: repetia o Corpo amortalhado, que é o parente dele.

O **cavalete de polícia** tinha ficado para depois; ele entra aqui, como versão do cavalete de obra.
