# Subsolo, cavernas e minas (28 objetos, carimbos, chãos e paredes)

Lista do lote de 29/12/2026, no molde de `docs/planos/transmissao/LISTA.md`. Pedido do dono (29/12): "eu gostaria de objetos, texturas,
paredes e estruturas, com o tema de subsolo, cavernas, minas, vulcões e lava". Vulcão e lava são o lote seguinte.

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca e sem letra: a placa de
  perigo só tem símbolo.
- Todas são das duas épocas e moram em dois grupos novos do menu Objeto, **Mina** e **Caverna e gruta**. "Ferraria e mina" passa a se
  chamar **Ferraria e oficina**.
- 1 casa = 1 metro. O que é miúdo na vida sai maior na mesa, e nada fica abaixo de 0,5 casa.
- Só a coluna de caverna nasce barrando a passagem. O portão de rocha barra a passagem e a visão quando está fechado.
- O que o mestre espalha às dezenas (pedra, cascalho, estalagmite, raiz, osso solto) continua no menu Carimbos, como já era. A busca do
  menu Objeto passa a mostrar também o que está lá.
- Nada novo no arquivo do mapa: a versão, o material, a luz e o "Abre e fecha" usam os campos que já existiam.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Veio de minério (`veioDeMinerio`) | mancha de 1 a 3 m na parede da galeria | 2 x 1 | ouro, prata, ferro, cobre, cristal, carvão | `pilhaDeMinerio` é o que já saiu da rocha |
| 2 | Guincho de mina (`guinchoDeMina`) | tambor de 0,6 a 1 m sobre cavaletes | 2 x 1,6 | girando, parado, só a roldana no cavalete (1,4 x 1) | `sarilhoDeCorda` é o do poço |
| 3 | Elevador de mina (`elevadorDeMina`) | gaiola de 1,2 x 1,5 m num poço de 2 x 2 m | 2 x 2 | gaiola no alto, gaiola embaixo, cabo partido | `elevadorAntigo` é o de prédio |
| 4 | Britador (`britador`) | boca redonda de 1 a 1,5 m, com o cone no meio | 2,2 x 1,8 | girando, parado, emperrado | nada parecido |
| 5 | Barril de pólvora (`barrilDePolvora`) | 40 x 60 cm | 0,7 x 0,7 | fechado, três barriletes, tombado, com o pavio aceso, aberto, estourado | já estava desenhado e não estava no menu |
| 6 | Dinamite (`dinamite`) | bananas de 20 cm | 0,8 x 0,6, em cima da mesa | feixe, caixa, com pavio comprido (1,2 x 0,8), estourada | nada parecido |
| 7 | Detonador (`detonador`) | caixa de 20 x 20 x 40 cm com alavanca em T | 0,8 x 0,8 | armado, apertado, sem fio | nada parecido |
| 8 | Lampião de mineiro (`lampiaoDeMineiro`) | 12 x 25 cm | 0,5 x 0,5, em cima da mesa | aceso, pendurado no gancho (0,6 x 0,9), apagado | `lampiao` é o de casa |
| 9 | Capacete de mineiro (`capaceteDeMineiro`) | 25 x 30 cm | 0,6 x 0,6, em cima da mesa | com vela, com lampião, com picareta (1,2 x 0,8) | nada parecido |
| 10 | Caixote de ferramentas (`caixoteDeFerramentas`) | 80 x 50 cm | 1 x 0,7 | cheio, fechado, tombado (1,4 x 1) | `caixote` é o fechado, de carga |
| 11 | Placa de perigo (`placaDePerigo`) | 60 x 60 cm num poste | 0,9 x 0,6 | de pé, na parede, caída | `placaDeMadeira` é lisa |
| 12 | Passarela alta de madeira (`andaimeDeMadeira`) | 1,2 m de largura | 4 x 1,4, no chão | reta, canto, ponta fechada, quebrada, com degraus | já estava desenhada e não estava no menu |
| 13 | Plataforma de madeira (`plataformaDeMadeira`) | 3 x 3 m, 1 m de altura | 3 x 3 | com escada, sem escada, quebrada | `palcoDeMadeira` é o do teatro |
| 14 | Tábuas tortas (`tabuasTortas`) | tábuas de 3 m x 25 cm | 3 x 1,2, no chão | três, duas, partida no meio | nada parecido |
| 15 | Coluna de caverna (`colunaDeCaverna`) | 0,6 a 1,5 m, do chão ao teto | 1,4 x 1,4 | inteira, fina (1 x 1), partida (2,2 x 1,4) | a estalagmite é um carimbo |
| 16 | Rachadura no chão (`rachaduraNoChao`) | fresta de 5 a 40 cm | 3 x 1, no chão | fina, larga (3 x 1,2), em estrela (2,4 x 2,4) | o Abismo é outra ferramenta, e é fundo de verdade |
| 17 | Buraco com luz (`buracoComLuz`) | abertura no teto de 2 a 3 m, com o mato que nasce embaixo | 2,4 x 2,4, no chão | luz do sol, luar, sem luz | nada parecido |
| 18 | Poça que pinga (`pocaQuePinga`) | 1 a 2 m | 1,8 x 1,4, no chão | pingando, parada, com musgo | a Poça é outra ferramenta; esta é enfeite, com a goteira |
| 19 | Cristais que brilham (`cristaisQueBrilham`) | cachos de 0,5 a 1 m | 1,4 x 1,2 | azul, lilás, verde, âmbar, apagado | o carimbo de cristal não acende |
| 20 | Cogumelo gigante (`cogumeloGigante`) | de invenção, com 2 m de chapéu | 2 x 2 | azul, verde, rosado, cortado | nada parecido |
| 21 | Cogumelos que brilham (`cogumelosQueBrilham`) | punhado de 1 m | 1,2 x 1 | azul, verde, rosa | o carimbo de cogumelo não acende |
| 22 | Ninho de galhos (`ninhoDeGalhos`) | 1,5 a 2 m | 1,8 x 1,8, no chão | vazio, com ovos | já estava desenhado e não estava no menu |
| 23 | Osso gigante (`ossoGigante`) | de bicho de invenção | 6 x 1,8 | comprido, vértebra, fila de vértebras, costela, caixa de costelas | já estava desenhado e não estava no menu |
| 24 | Pintura rupestre (`pinturaRupestre`) | painel de 2 m | 2 x 1,4, na parede ou no chão | caçada, mãos, espirais | nada parecido |
| 25 | Arco natural de pedra (`arcoNatural`) | vão de 3 a 4 m | 4 x 1,6 | inteiro, com musgo, partido | nada parecido |
| 26 | Portão de rocha (`portaoDeRocha`) | laje de 1 m de largura | 2 x 0,8 | fechado, aberto | `celaModerna` também corre; este se esconde na rocha |
| 27 | Ponte de rochas (`ponteDeRochas`) | 4 x 2,5 m | 4 x 2,5, no chão | de granito, escura, em brasa, com um vão | já estava desenhada e não estava no menu |
| 28 | Mochila de couro (`mochilaDeCouro`) | 35 x 45 cm | 0,7 x 0,8 | fechada, aberta, bolsa pequena, revirada | já estava desenhada e não estava no menu |

Peças antigas que ganham versão: pilha de minério (prata, cobre e carvão), carrinho de mina (com carvão), escora de mina (dupla, 2 x 1,4)
e bigorna (de campo). Boca de caverna, boca de mina, desmoronamento, escada de mão, altar, fogueira apagada e saco de dormir já existiam:
ganham palavras de busca e aparecem também nos grupos novos.

Materiais novos: **rocha parda**, **rocha vulcânica** e **rocha de cristal**, que valem para as pedras do lote.

## As opções

- **Cristais, cogumelos, lampião, capacete e buraco com luz**: acendem o mapa na cor da versão, com chave e força na ficha.
- **Guincho e britador**: a peça gira, com chave e velocidade. Parados, ficam onde estavam. Na vista 3/4 ficam parados.
- **Poça que pinga**: o anel abre e some a cada pingo, com chave e velocidade. Com "menos movimento" o anel fica parado.
- **Portão de rocha**: abre de verdade, pela seção "Abre e fecha" ou por um "Ao acionar". A laje corre para o lado em 2,6 segundos.
  A rocha tapa a visão sempre, e a laje só fechada: a jogadora não recebe o que está atrás. A chave "Tapa a visão" da ficha desliga.
- **Dinamite e barril estourados**: são a marca queimada no chão. Ficam por baixo dos outros objetos e não pesam na placa de pressão.
- **Detonador**: entra no "Ao acionar", como a alavanca. Na lista dele o mestre põe o que quiser: abrir o portão, trocar a dinamite ou o
  barril para "estourado", soltar fumaça na sala.

## Referências

Tudo é desenho nosso, por código. Das fotos saíram só o jeito e a proporção das coisas: nenhuma imagem foi copiada, decalcada nem
guardada no repositório. Elas foram abertas em 29/12/2026, para conferir o desenho.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Capacete de mineiro | o lampião fica preso na testa, com o refletor redondo virado para a frente | foto "Miner's helmet with carbide lamp", Cullen328, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Detonador | caixa de madeira em pé, haste no meio e punho em T | foto "Blasting machine - CIL no 30", Cantons-de-l'Est, Wikimedia Commons (CC BY-SA 4.0): só o jeito, sem a marca |
| Elevador de mina | a gaiola corre entre guias, com a caçamba dentro | foto "Hoisting cage in pit", Arnoldius, Wikimedia Commons (CC BY-SA 2.5): só o jeito |
| Escora dupla e passarela | esteios abertos para fora e a travessa em cima, repetidos galeria adentro | foto "Adit 2 Timbering (1)", Partonez, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Arco natural de pedra | o arco é a própria rocha, grosso dos dois lados e fino no meio | foto "La Ventana Natural Arch", James St. John, Wikimedia Commons (CC BY 2.0): só o jeito |
| Guincho, britador, coluna, buraco com luz e cristais vistos do alto | procurei em 29/12/2026 e não achei foto do alto com licença livre: a vista de cima é proporção nossa | nenhuma |

## Carimbos, chãos e paredes

- **Carimbos** (famílias novas): Rocha de caverna em seis cores (3 casas, oito desenhos cada; é o bloco solto, o monte de pedra e a beira da
  gruta) e Estalactite caída, inteira e partida (2,6 casas).
- **Chãos**: Túnel com marca de roda (deitado e em pé), Caverna com cristais (azuis e âmbar) e Caverna úmida (molhada e com musgo). O chão
  de caverna liso, em lascas e de cascalho já existia.
- **Paredes**: Rocha enrugada em seis cores e Rocha escorada, com um travessão de madeira a cada duas casas. A beira é reta, como toda
  parede: a rocha larga e torta da borda da gruta é outro trabalho. Até lá, o carimbo de rocha encostado por fora faz esse papel.

## Como ficou (29/12/2026)

- As 28 peças estão no menu, com 98 versões ao todo, e as quatro antigas ganharam a versão nova delas.
- A pedra das peças, do carimbo e da parede é a mesma, nas mesmas seis cores: cinza, parda, vulcânica, de gelo, de deserto e de cristal.
- A busca do menu Objeto mostra o que está nos Carimbos. Escolher um achado abre os Carimbos com ele na mão.
- Fica como enfeite: a explosão da dinamite e do barril é a versão "estourado", que o detonador pode acionar, e o elevador é o desenho por
  cima do transporte que o mestre já tem.
- Ficou para depois: mobiliar sozinho uma sala como "Mina" ou "Acampamento na caverna"; a borda de rocha larga e torta; vulcão e lava.
