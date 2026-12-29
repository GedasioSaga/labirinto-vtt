# Protótipo das cidades

Abra o `index.html` com dois cliques (Chrome ou Edge). Não precisa de internet nem de programa ligado.

A cidade murada que abre primeiro é a mesma de antes. O que dá para fazer nela continua igual:

1. **Andar no mapa:** arraste, e use a roda para chegar perto. A tecla 0 mostra a cidade inteira.
2. **Bairro:** contorne um lugar e solte. As casas nascem de frente para as ruas.
3. **Rua:** puxe uma rua por cima das casas. As do caminho desbotam e abrem espaço; o resto fica no lugar.
4. **Muralha:** puxe, ou clique ponto a ponto e termine com dois cliques. Cada quina ganha torre, cada rua ganha portão.
5. **Apagar:** clique numa casa, numa rua ou na muralha. O lote da casa fica vazio até você encher os vazios.
6. **Cartão do bairro:** cor dos telhados, espaçado ou apertado, reto ou torto, tamanho, becos, pátio e sorteio novo.
7. **Abrir uma casa:** dois cliques nela, ou o botão do cartão. Só você vê os cômodos.
8. **Ver como jogadora:** a mesma cidade pela névoa. As setas andam, e toda casa responde "Trancada".

## O que há de novo

Com nada escolhido (tecla Esc), o cartão da direita tem **Tipo de cidade**: Murada, Costeira e Arquipélago.

1. **Costeira:** cidade à beira do mar, com porto, píeres, quebra-mar, praia, falésia e farol. A muralha acaba na água
   com uma torre, e a rua principal desce da praça até o cais.
2. **Arquipélago:** uma ilha grande com muralha e várias pequenas, ligadas por ponte de pedra, ponte de madeira, ponte
   com casas em cima ou balsa.
3. **Ferramenta Água** (só nas cidades de mar): pinte mar ou terra com o pincel, ou contorne. A praia ou a falésia nasce
   sozinha na beira, e o mar leva só as casas que ele alcança. A praça e a muralha são cortadas na margem nova.
4. **Ferramenta Cais:** cais ao longo da margem, píer da terra para o mar, quebra-mar pela água e farol num clique. Os
   barcos encostam sozinhos.
5. **Ilha nova:** com a ferramenta Bairro, contorne um lugar no mar. Nascem a ilha, o bairro e um píer, quando há lugar para ele.
6. **Ponte nova:** puxe uma rua de uma ilha até a outra. Curta vira ponte e longa vira balsa. No cartão da rua dá para
   trocar por madeira, pedra, com casas ou balsa.
7. **A água:** clique nela para trocar a cor e as ondas, de parada a agitada.
8. **Encher:** escolha de 1.000 a 10.000 casas e clique em "Encher". O mapa cresce, os bairros nascem um a um, e o botão
   Parar deixa o que já nasceu. Um Ctrl+Z traz a cidade de antes.

Ctrl+Z desfaz cada gesto e Ctrl+Y refaz. "Outra cidade pronta" sorteia outra do mesmo tipo e "Começar vazio" limpa o mapa.

Três perguntas para você responder depois de brincar:

1. A água parece mar de verdade? As ondas estão calmas demais, agitadas demais ou certas?
2. Quando você puxou uma rua entre duas ilhas ou pintou mar por cima do porto, saiu o que você esperava?
3. Com 10.000 casas, você se acha no mapa, ou fica tudo igual e falta algum marco (bairro rico, praça, templo)?

As próximas cidades (montanhosa, subterrânea, moderna, ficção científica e império) entram no mesmo seletor quando
existirem.

---

Para quem mexe no código: `node docs/design/cidades/fonte/montar.cjs` refaz o `index.html`,
`node docs/design/cidades/fonte/folha.cjs <pasta> [murada|costeira|arquipelago]` pinta as fotos sem navegador e
`node --test docs/design/cidades/cidade.test.mjs` confere as contas (uns seis minutos: são 200 sementes de cada
cidade). As fotos de cidades reais que guiaram o desenho estão em `REFERENCIAS.md`.
