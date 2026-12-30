# Base de transmissão por fora: a lista do que entra

A casca da sala de rádio (`docs/planos/transmissao/LISTA.md`): a torre-farol branca com faixa, os torreões, o muro, as antenas grandes, o que dá energia,
o pátio e a trepadeira. As peças das duas listas se misturam no mesmo mapa.

## Regras do lote

- Traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`), visto de cima, sem contorno preto. Pedra branca suja de tempo, latão e ferro contidos.
- Nada miúdo no zoom de 100%: a peça que se mexe tem 1,8 casa ou mais.
- A cor é do mestre: tudo o que é branco com faixa usa as duas tintas da Marinha (corpo e faixa), com seis combinações prontas e "Sua cor".
- O emblema é o da casa (anel, estrela e quatro marcas). Ele sai na versão Lisa, e troca-se pela versão "Imagem sua".
- Tudo o que gira, varre, acende, fumega ou solta vapor tem chave, e a barra de força ou de velocidade. Quem pede menos movimento vê parado.
- Toda peça tem três versões ou mais. Tudo é achado pelo nome no painel.

## Peças novas (objetos)

| # | Peça (`id`) | Medida real | Na mesa (casas de 1,5 m) | Versões | Já existe parecido |
|---|---|---|---|---|---|
| 1 | Torre-farol (`torreFarol`) | tambor de 9 m | 6 x 6 | com emblema, lisa, gasta, imagem sua | `farol` (3 casas, de pedra) |
| 2 | Torreão com faixa (`torreaoComFaixa`) | 4,5 m | 3 x 3 | com ameias, com telhado, com canhão, gasto | `torreaoComCanhao` |
| 3 | Guarita de pedra (`guaritaDePedra`) | 2,7 m | 1,8 x 1,8 | com telhado, com ameias, gasta | `guarita` (de madeira) |
| 4 | Antena-mastro (`antenaMastro`) | mastro fino, cabos em 7,5 m | 5 x 5 | com travessas, com hastes, com pratos, torta | `mastroDeAntena` (1 casa) |
| 5 | Gerador de fora (`geradorDeFora`) | 4,5 x 2,7 m | 3 x 1,8 | ligado, antigo, enferrujado | `gerador` (portátil) |
| 6 | Caixa de força (`caixaDeForca`) | 2,1 x 1,5 m | 1,4 x 1 | fechada, aberta, queimada | `quadroDeDisjuntores` (de parede) |
| 7 | Poste com corrente (`posteComCorrente`) | 4,5 m por trecho | 3 x 0,6, estica | com corrente, com corda, caída | `cordaoDeVeludo` |
| 8 | Poste de alto-falantes (`posteDeAltoFalantes`) | 2,1 m | 1,4 x 1,4 | quatro, dois, torto | `altoFalanteNoPoste` (1 casa) |
| 9 | Holofote de vigia (`holofoteDeVigia`) | 1,5 m de lente | 1,8 x 1,8 | no tripé, com grade, gasto, quebrado | `holofoteGiratorio` (dá a volta) |
| 10 | Hélice de vento (`heliceDeVento`) | 5 a 6 m | 4 x 4 | três pás, muitas pás, gasta, quebrada | `cataVento` (de fazenda) |
| 11 | Portão da base (`portaoDaBase`) | vão de 3 m | 4 x 1,4 | fechado, aberto, arrombado | `portaoDeRocha` |
| 12 | Mureta da base (`muretaDaBase`) | 4,5 m por trecho | 3 x 0,6, estica | lisa, com pilares, gasta | `barreiraDeConcreto` |
| 13 | Círculo de pouso (`circuloDePouso`) | 9 m | 6 x 6, no chão | com emblema, com H, liso, gasto, imagem sua | nada |
| 14 | Trepadeira de parede (`trepadeiraDeParede`) | 4,5 m por trecho | 3 x 1, estica | cheia, com flores, rala, seca | carimbos `Hera no muro`, `Cordão de hera` |
| 15 | Canos de parede (`canosDeParede`) | 4,5 m por trecho | 3 x 0,7, estica | retos, com curva, com registro, vazando | `feixeDeCanos`, `canoGrosso` |
| 16 | Radiografia (`radiografia`) | negatoscópio de 1,5 m | 1 x 0,8 | tórax, mão, crânio | `mesaDeLuz` |

## Versões novas em peça que já existia (a primeira versão não muda)

| Peça | Versão | Casas | Por quê |
|---|---|---|---|
| Antena giratória | Colossal | 6 x 6 | o prato grande sobre a casa de máquinas, no garfo, que gira devagar |
| Torre de hastes | Grande | 6 x 6 | a torre de treliça com a roda de hastes, com cabos, na medida do pátio |
| Sacos de areia | Em curva | 3 x 1,8 | o ninho em meia-lua |
| Sacos de areia | Pilha alta | 2 x 1,2 | o monte de sacos empilhados |

## Já existem: só entram no grupo e na busca

`antenaParabolica`, `torreDeRadio`, `torreDeComunicacoes`, `mastroDeAntena`, `altoFalanteNoPoste`, `bandeiraComprida` (quatro versões e a imagem do
mestre), `mastroComBandeira`, `canhaoDeMuralha`, `cancelaListrada`, `barreiraDeConcreto`, `holofoteGiratorio`, `farol`, `guarita`, `feixeDeCanos`,
`canoGrosso`. Carimbos `Hera no muro` e `Cordão de hera`.

## Parede e chão novos

| Onde | Id | O que é |
|---|---|---|
| Parede | `pedra-branca-com-faixa` | bloco branco com uma faixa pintada no meio, na cor que o mestre quiser |
| Chão | `laje-de-base` | laje clara e gasta, em blocos grandes |
| Chão | `laje-de-base-faixa-*` | a mesma laje com uma faixa pintada: azul, vermelha ou amarela, deitada ou em pé |

## A cena pronta

**Base de transmissão**, de dia ou de noite, em dois botões na ferramenta Chão (`regras/transmissao/cenaPronta.ts`): uma ponta de pedra à beira do mar,
murada, com a torre-farol, as antenas, a sala de rádio mobiliada e a trepadeira. Entra por cima do que existe, e um Ctrl+Z tira tudo.

## Referências

O que cada uma ensinou. Da Wikipédia em inglês (texto CC BY-SA 4.0, lida em 30/12/2026).

| Peça | O que a referência ensinou | Verbete |
|---|---|---|
| Torre-farol | a sala da lanterna é toda de vidro, com uma galeria aberta em volta; a faixa pintada serve para reconhecer a torre de dia; a lente junta a luz em poucos fachos que varrem a volta | Lighthouse |
| Antena-mastro | o mastro fino não se aguenta sozinho: de dois a quatro andares de cabos, em três rumos a 120 graus | Guyed mast |
| Antena colossal | o refletor é uma cuia, o captador fica no foco, e a cuia grande tem uma armação por trás | Parabolic antenna |
| Holofote | os de guerra tinham de 90 a 152 cm de lente, e viravam para todo lado | Searchlight |
| Círculo de pouso | um círculo, uma letra H, ou os dois, para se ver do alto | Helipad |
| Hélice de vento | muitas pás (de oito a dez) sobre uma armação de treliça, com quase 5 m | Windpump |

As medidas sem fonte acima são estimativa nossa, tiradas do tamanho de gente e das peças que já existem.

Tudo é desenho nosso, por código: nenhuma imagem foi copiada, decalcada nem guardada no repositório.
