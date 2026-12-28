# Lote M9: aparelhos e eletrônicos (10 objetos novos e 1 melhorado)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde dos lotes M7 e M1. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no
ano atual".

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`). Sem marca, sem letra que
  se leia, sem ícone de ninguém: o que a tela mostra são blocos de cor e linhas.
- Todas são da época `moderno` e moram no grupo novo **Aparelhos e eletrônicos**.
- **A tela fica deitada para trás**, para se ver o que ela mostra: vista bem de cima, uma tela em pé seria um risco.
- O que é pequeno na vida sai maior na mesa, para se reconhecer com 50 px por casa.
- Nenhuma barra a passagem de fábrica, como os outros móveis de sala.
- Televisão, notebook, telefone, monitor e impressora ficam por cima das mesas.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Televisão (`televisao`) | 55 polegadas: 1,23 x 0,29 m com o pé | 1,3 x 0,6 | ligada, sem sinal, desligada, de tubo (0,9 x 0,8) | `tvComRack` é o móvel de sala inteiro; esta é só o aparelho, com a imagem à vista |
| 2 | Notebook (`notebook`) | 0,32 x 0,22 m | 0,6 x 0,5 | aceso, apagado, fechado (0,6 x 0,4) | nada solto |
| 3 | Celular (`celularNoChao`) | 0,15 x 0,07 m | 0,45 x 0,3 (era 0,3 x 0,2) | as quatro de antes e a nova, sem trinca | já existia, só trincado; ganha a tela sem trinca, cresce de fábrica e aparece também aqui |
| 4 | Telefone de mesa (`telefoneDeMesa`) | 0,19 x 0,19 m | 0,55 x 0,55 | no gancho, tocando, fora do gancho (0,86 x 0,61), de disco | o da `mesaDeEscritorio` é pintado no tampo; este vai em qualquer mesa e toca |
| 5 | Monitor com teclado (`monitorComTeclado`) | 24 polegadas: 0,54 x 0,20 m com o pé | 0,9 x 0,7 | ligado, desligado, dois monitores (1,4 x 0,7) | `mesaComComputador` é a mesa inteira; este vai em cima de qualquer tampo |
| 6 | Impressora (`impressora`) | A4 a laser: 0,36 x 0,36 m | 0,65 x 0,6 | pronta, imprimindo, sem papel | nada parecido |
| 7 | Copiadora (`copiadora`) | 0,57 x 0,72 m, 0,89 m de altura | 0,9 x 0,9 | fechada, copiando (tampa aberta, vidro aceso) | nada parecido |
| 8 | Câmera de segurança (`cameraDeSeguranca`) | uns 0,2 m | 0,65 x 0,52 | de parede, domo (0,5 x 0,5), quebrada | nada parecido |
| 9 | Caixa eletrônico (`caixaEletronico`) | 0,48 a 0,83 x 0,67 a 1,00 m, 1,33 a 1,50 m de altura | 0,8 x 0,8 | ligado, fora do ar, arrombado (1 x 1,1) | nada parecido |
| 10 | Rack de servidor (`rackDeServidor`) | 0,60 x 1,07 m, 1,99 m de altura | 0,8 x 1,1 | fechado, aberto, fileira de três (2,4 x 1,1) | nada parecido |
| 11 | Painel de monitores (`painelDeMonitores`) | seis telas de 24 polegadas: 1,65 m de largura | 2 x 0,8 | ligado, sem sinal, desligado, com mesa (2 x 1,3) | nada parecido |

## Como ficou (28/12/2026)

- As dez novas entraram em `client/src/lib/mobilia/doMovelDaArteNova/eletronicos.ts` e abriram o grupo **Aparelhos e eletrônicos**.
- Aparecem também nesse grupo, sem sair do delas: o Celular, a TV com rack e a Mesa com computador.
- **O Celular foi melhorado, não repetido**: versão Sem trinca, 0,45 x 0,3 casa de fábrica e o Brilho da tela.
- O telefone e a câmera ficaram maiores do que na vida (0,55 e 0,65 casa), para se reconhecerem no zoom de 100%.
- O rack não tem ventilador redondo no teto: visto de cima parecia um fogão.
- Além do Brilho da tela e da Luzinha, a copiadora copiando tem a **Luz do vidro** e o rack, as **Luzinhas**.

## As luzes (opção liga e desliga, com força)

- **Brilho da tela**: o clarão em volta da tela acesa. A imagem da tela é a versão da peça; o brilho é a chave.
- **Luzinha**: o ponto vermelho da câmera, os pontos do rack, o telefone que toca.
- As versões apagadas não têm chave nenhuma na ficha.
- A luz nasce ligada nas versões acesas, menos no Celular com **Tela acesa** e **Tocando**: essas duas já estavam em mapa
  salvo, sem brilho, e abrem como eram. O mestre liga o brilho na ficha. A **Sem trinca** é nova e nasce brilhando.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas: nenhuma imagem foi copiada, decalcada nem guardada no
repositório.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Televisão | 1.230 a 1.243 mm de largura e 250 a 338 de fundo com o pé | fichas de 55 polegadas em sony.co.in e productsupport.johnlewis.com: só a medida |
| Monitor | 540 x 200 x 414 mm com o pé | manual do LG 24MR400 em manualslib.com e ficha do Lenovo D24-40 em psref.lenovo.com: só a medida |
| Telefone de mesa | 188 x 189 mm | ficha do Yealink T31P em avpartsmaster.co.uk: só a medida |
| Copiadora | 565 x 722 x 897 mm com o alimentador | ficha de uma A3 em canon.co.uk: só a medida |
| Caixa eletrônico | 480 x 674 x 1.328 mm (o menor) e 831 x 996 x 1.499 mm (o de saguão) | fichas NCR SelfServ 23 em hansab.com e MX7800 em cennox.com: só a medida |
| Rack de servidor | 600 x 1.070 x 1.991 mm | ficha de um rack de 42U em boxxe.com e ATEN RE42U100 em aten.com: só a medida |
| Notebook, impressora, câmera e celular | medida de uso comum, sem ficha conferida | nenhuma |
