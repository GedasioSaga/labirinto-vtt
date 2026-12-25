# Objetos da Marinha (25/12/2026)

Pedido do dono, literal: "Eu quero que você desenhe tambem alguns objetos que tenham haver com a Marinha, eu quero uma torre de comunicações pode ser estrutura, fios, paineis comunicadores. Com a opção de colocar a cor de branco e azul fora outras cores."

## Como a cor funciona

- Uma solução para todos. A peça é uma imagem neutra com uma máscara: vermelho é o corpo, verde é a faixa. As duas tintas entram na hora de desenhar; metal, vidro, fio e luz não mudam.
- As duas moram em campos que o objeto já tinha (`mobiliaCor` e `mobiliaCorDaLinha`). Sem cor gravada vale Branco e azul. O formato do mapa e a rede não mudaram.
- Cores prontas: Branco e azul, Cinza naval, Azul-marinho e dourado, Verde militar, Vermelho e preto, Madeira e latão. "Sua cor" tem as duas tintas livres.
- Onde se escolhe: na ficha do objeto, na caixa de vários selecionados, e a última cor fica lembrada para o próximo objeto, neste computador.
- Outro objeto ganha a cor à escolha com a imagem neutra, a máscara e `pinta: true` no `.json` do estúdio.

## Decisões do Claude

- A Marinha é um grupo novo. As peças do mar que já existiam aparecem também nele, sem sair do grupo delas.
- A casa de rádio tem duas versões, com e sem telhado, trocadas na ficha ou por um acionador. O telhado que some sozinho quando alguém entra ficou de fora: exige que o desenho conheça as fichas nas duas telas.
- A caixa de junção tem as versões fechada e aberta.
- A torre joga a sombra mais longe, pela altura dela. A altura vale só para as peças novas.
- O mastro com bandeira e a antena parabólica já existiam no catálogo e não foram desenhados de novo.

## Referências vistas

Só para olhar a forma e a proporção. Nenhuma imagem foi copiada, recortada nem usada como textura, e nenhuma está no repositório.

| Objeto | Referência | Autor e licença |
|---|---|---|
| Lanterna de sinais | Wikimedia Commons, "US Navy 020623-N-5329L-007 Signalman 2nd Class" | U.S. Navy, domínio público |
| Lanterna de sinais | Wikimedia Commons, "170619-N-PO203-050" | Office of Naval Research, CC BY 2.0 |
| Boia de sinal | Wikimedia Commons, "NS-01156 - Bell Buoy" e "NS-01152 - Bell Buoy" | Dennis G. Jarvis, CC BY-SA 2.0 |
| Mesa e painel comunicador | Wikimedia Commons, "Telefunken ship radio room 1919" | Rupert Stanley, domínio público |
| Mesa e painel comunicador | Wikimedia Commons, "Marconi spark transmitter on SS Minnetonka 1902" | H. C. Marillier, domínio público |
| Caixa de junção | Wikimedia Commons, "Eldre utvendig koblingsskap for strøminntak" | Fredrik Lindseth, CC BY-SA 4.0 |
| Caixa de junção | Wikimedia Commons, "002 2012 03 08 Stromerzeugung und Transport" | Friedrich Haag, CC BY-SA 4.0 |
| Carretel de cabo | Wikimedia Commons, "Construction site with large wooden cable drums" | Profpcde, CC0 |
| Mapa com luzes | Wikimedia Commons, "No 11 Fighter Group's Operations Room, Uxbridge (1943)" | Charles Cundall, domínio público |
| Casa de rádio | Wikimedia Commons, "Isfjord radio on Svalbard seen from west" | CC BY-SA 2.5 |
| Torre e mastro | Wikipedia, "Lattice tower" e "Radio masts and towers" (texto) | CC BY-SA |

Sem imagem consultada: poste de fio (só medidas da travessa em texto) e alto-falante no poste.
