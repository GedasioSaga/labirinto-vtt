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

Com nada escolhido (tecla Esc), o cartão da direita tem **Tipo de cidade**: Murada, Costeira, Arquipélago, Moderna e Sci-fi. As duas últimas são as
novas.

1. **Moderna:** malha de ruas com avenidas em diagonal e uma rotatória, faixa, meio-fio, faixa de pedestre, semáforo e
   poste. Centro de prédios altos, prédios com piscina e garagem, casas com quintal e cerca, fábrica com tanques, mercado
   com vagas pintadas, posto, escola com quadra, hospital, delegacia, praça, parque com lago, rio com ponte, viaduto e
   trem com estação. Há carros parados e carros andando devagar em volta de cada quarteirão, também na cidade que você
   desenha do zero.
2. **Sci-fi:** torres e cúpulas de vidro, plataformas suspensas em dois níveis ligadas por passarelas, trilho aéreo,
   praça de hologramas, espaçoporto com naves, usina com núcleo que brilha e, embaixo, o bairro gasto de contêineres e
   néon. No lugar da muralha há um **Escudo** com portões.
3. **Bairro por uso:** contorne um lugar e escolha o Uso, a altura, o espaço, o verde e a idade. O que estava ali dentro
   sai e o bairro novo nasce. No sci-fi dá para escolher o nível: chão, suspenso 1 ou suspenso 2. Apagar um bairro deixa
   de pé as ruas que servem aos vizinhos, e apagar uma plataforma leva junto as passarelas que se apoiavam nela.
4. **Rua, avenida, viaduto, trilho, rio e passarela:** tudo sai da ferramenta Rua; o cartão pergunta qual. O viaduto sobe,
   passa por cima das outras ruas e desce, sempre em terra firme. A passarela só existe no sci-fi.
5. **Abrir um prédio:** dois cliques abrem o térreo e a alça Andar escolhe o andar. Só você vê os cômodos.
6. **Dia e noite:** com nada escolhido, ligue a Noite. Acendem janelas, postes, faróis e néon, e uma alça regula a força
   da luz.
7. **Encher** também vai até 10.000 nas duas. Nasce o número pedido ou um pouco mais, porque o último bairro começado
   termina. A sci-fi cheia tem regiões de cada uso e plataformas em vários anéis.

A cidade moderna não tem muralha, então a ferramenta Muralha some nela. Na vista da jogadora, o que está em cima de uma
plataforma do sci-fi ainda não aparece: ela anda na rua.

## O que já havia nas cidades de mar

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
8. **Encher:** escolha de 1.000 a 10.000 casas e clique em "Encher". O mapa cresce, os bairros nascem aos poucos, e o botão
   Parar deixa o que já nasceu. Um Ctrl+Z traz a cidade de antes.

Ctrl+Z desfaz cada gesto e Ctrl+Y refaz. "Outra cidade pronta" sorteia outra do mesmo tipo e "Começar vazio" limpa o mapa.

Três perguntas para você responder depois de brincar:

1. Dá para jogar a sua investigação do ano atual nesta cidade moderna? Que lugar faltou (banco, bar, cemitério, metrô por
   dentro)?
2. À noite, a cidade ficou boa de ler ou escura demais? Em que ponto da alça você deixou a força da luz?
3. No sci-fi, você quer que a jogadora também suba nas plataformas e ande lá em cima, ou elas servem só de paisagem?

As próximas cidades (montanhosa, subterrânea e império) entram no mesmo seletor quando existirem.

---

Para quem mexe no código: `node docs/design/cidades/fonte/montar.cjs` refaz o `index.html`,
`node docs/design/cidades/fonte/folha.cjs <pasta> [murada|costeira|arquipelago|moderna|scifi] [noite]` pinta as fotos sem navegador,
`node --test docs/design/cidades/cidade.test.mjs` confere as contas das cidades antigas (uns seis minutos) e
`node --test docs/design/cidades/cidadeDeHoje.test.mjs`, as da moderna e da sci-fi (uns dois minutos). São 200 sementes de
cada cidade. O código das duas novas mora em `fonte/hoje/`. As fotos de cidades reais que guiaram o desenho estão em `REFERENCIAS.md`.
