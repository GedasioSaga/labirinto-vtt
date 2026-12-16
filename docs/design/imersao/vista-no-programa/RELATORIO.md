# A vista do jogador no programa (item 10): relatório

16/12/2026, atualizado na volta 3 do conselho. Prova: `client/e2e/vista-do-jogador-jornada.spec.ts`, só cliques, na LAN de mentira (o mestre é o app inteiro, a Bia é o `player.html` inteiro). Três cenas da Torre do Farol:

- **Mirante (N08, onde a Bia está).** Não enche o retângulo do mapa: uma casa de vazio em cima e dos lados e um canto de 3 × 2 casas sem sala em cima à esquerda (a Galeria começa depois dele). Não tem parapeito.
- **Adega (N07, secreta).** A sala acaba numa parede a 9 casas.
- **Cozinha (N06, com o Vigia).** A sala ocupa o mapa inteiro, com a despensa, o balcão e o fogão.

A jornada começa pela vista vermelha: sem nada ligado, a Bia não tem retrato, paisagem nem abertura. Um segundo teste, "Prédio alto", abre um prédio de 13 andares.

## O que o mestre faz

Tudo fica em Livro › Esta cena › "A vista do jogador". As caixas de marcar são o interruptor do Livro, e as listas usam a seta fina do Livro.

- **Andar:** escreve o Prédio e o nome do andar (até 4 letras).
- **Retrato:** escolhe "Farol". A prévia mostra as divisas dos andares, com o N07 marcado "(secreto)", e um deslizante por divisa. Em "Nomes", "Iguais aos seus" mostra em vermelho "Os números entregam o andar secreto: pula de N06 para N08", com o botão "Mostrar sem números". "Sem número" diz que os números não entregam.
- **Lado de fora:** liga "Mostrar a paisagem além da beira do prédio" (Paisagem, Altura, Desfoque) e lê "Os ajustes estão bons. Confira na tela de um jogador."
- **Abertura:** escolhe a Sala (Sacada) e clica em "Abrir para o andar de baixo". Depois escolhe o andar de baixo, o Fundo, "Imagem parada" ou "Ao vivo" (Recomendado), "Só na beira" ou "De qualquer lugar" e a Altura. Tem também o botão "Tirar". Escolher a Adega mostra "Este andar é secreto: pela abertura os jogadores vão vê-lo."
- **A área que os jogadores podem ver** (foto 7 do protótipo):
  - No lugar da Sacada, o mestre vê o andar de baixo em miniatura, azulado como a jogadora o vê.
  - Por cima vai pintada a área que dá para ver de algum lugar permitido, cortada pelas salas desse andar. A conta é `areaQueDaParaVer`, em `regras/olharParaBaixo.ts`: o contorno verdadeiro sobre o chão das salas à mostra, com sala secreta ou escondida de fora.
  - O tracejado laranja marca onde a abertura cai lá embaixo. A linha laranja da beira e a legenda "Daqui os jogadores podem ver" continuam.
  - Nada é pintado fora da abertura: o andar de cima e a ficha da Lara ficam como estão. O teste lê a tinta do canvas: zero no ponto da Lara e mais que zero no meio da Sacada.
  - A forma muda com as paredes. A Adega sai cortada na parede do fundo; a Cozinha sai inteira. O teste confere que as duas formas são diferentes.

Prints: `programa-mestre-retrato-entrega-1280.png`, `programa-mestre-retrato-1280.png`, `programa-mestre-fora-1280.png`, `programa-mestre-baixo-secreto-1280.png` (a Adega), `programa-mestre-baixo-parada-1280.png` (a Cozinha) e `programa-mestre-baixo-aovivo-1280.png`.

## O que a jogadora vê

- **Retrato do prédio:**
  - O botão abre o farol com só o andar dela aceso ("Você está aqui", sem número).
  - O andar aceso entra na fumaça por degradê, sem linha. Na coluna x = 545 do print, entre y = 290 e 350, o maior salto de cor entre dois pixels vizinhos caiu de 49 para 14 (soma dos três canais).
  - A fumaça tem nuvens claras e escuras, e as bordas do quadro ficam na sombra, como na foto 3.
  - O N07 não aparece em lugar nenhum da página, nem o nome do prédio.
- **Lado de fora:** a paisagem (céu desfocado e escuro pela altura) aparece além do retângulo do mapa e também dentro dele, onde não há sala: o céu chega até a beira da Galeria e do Salão, no canto vazio do Mirante. O fio claro na beira era a parede do parapeito da cena de teste (a cor de parede do programa, `#d8d2c4`, de `pixi/drawWalls.ts`). Sem o parapeito, o recorte de 21 × 21 px em volta de (522, 212) não tem nenhum pixel claro nos três prints da jogadora (`recorte-fio-522-212-ampliado.png`, ampliado 4 vezes).
- **Olhar para baixo:** pela Sacada aparece o andar de baixo, azulado. Na "Imagem parada", sem ninguém. No "Ao vivo", a ficha do Vigia aparece no ponto que a paralaxe do protótipo dá, apagada e azulada como o andar dela, nunca na cor viva.

Prints: `programa-jogadora-retrato-1280.png`, `programa-jogadora-fora-1280.png`, `programa-jogadora-baixo-parada-1280.png` e `programa-jogadora-baixo-aovivo-1280.png`. A comparação lado a lado com o protótipo está em `folha-lado-a-lado.png`.

## Prédio alto

13 andares (N11 a N01, SOLO e SUB), com o N07 secreto no meio.

- **No mestre:** a prévia dá nome aos 13 andares sem um nome cobrir outro. A divisa aparece como "N07 (secreto)", e o aviso vermelho diz "pula de N06 para N08", com "Mostrar sem números" ao lado (`programa-mestre-predio-alto-1280.png`).
- **Na jogadora:** o Caio volta à mesa com o nome dele (a mesa guardada da aventura), com a ficha e a memória das 13 cenas. No retrato dele os 13 nomes aparecem sem encavalar, sem fumaça, com o "Você está aqui" ao lado do N11 (`programa-jogadora-predio-alto-1280.png`).

Os dois lados conferem por teste que nenhum nome cobre outro.

## O p95

Medido na tela da Bia com a Sacada em "Ao vivo", o Céu alto e a rotina ligada no Pátio (24 figurantes e um guarda), numa janela de 6 s:

- **p95 de 16,8 ms** em 361 quadros (o limite é 17 ms; a 60 Hz, um quadro é 16,7 ms);
- **maior tarefa longa: 0 ms** (o limite é 200 ms).

O registro está em `medida-p95.json`.

## Traços que o conselho apontou na volta 2

- **O branco no mapa do Prédio alto** (x ≈ 770, y ≈ 197-247): é a parede do meio que todo andar da cena de teste tem (`w-meio-*`, em x = 8 casas, da casa 1 à 2). Não é desenho da vista.
- **O azul encostando na Lara** (x ≈ 900-923, y ≈ 395): é a parede `w-cozinha-meio` da Cozinha, vista pela Sacada. A paralaxe a leva para a beira esquerda da abertura, e o recorte da abertura a corta ali. Não escapa da abertura.

## Defeitos que a jornada achou (consertados)

1. **A paisagem e as aberturas não apareciam.** O canvas da vista era montado fora do pai do canvas do mapa, então ficava por baixo dele e com outro `offsetParent`. Agora vai por portal para o pai do mapa, como o canvas do canhão.
2. **O painel da jogadora cobria o retrato.** O retrato é um diálogo modal, mas o `z-index` dele ficava preso no invólucro do mapa. Agora o diálogo vai para o `<body>`.
3. **A coluna do Livro do mestre rolava para o lado.** O `fieldset` nasce com a largura mínima do conteúdo, e a prévia e os deslizantes ficavam lado a lado. Agora o grupo encolhe e os deslizantes descem para baixo da prévia.
4. **O contorno verdadeiro pintava um retângulo sobre o andar de cima** (volta 3), cobrindo a Lara. Agora a área fica no lugar da abertura, sobre o andar de baixo e cortada pelas salas dele.

## O que ficou de fora e por quê

- **Só o retrato do farol.** Cada retrato é arte por código (`lib/vista/arteDaVista.ts`), e só o farol foi pintado. Para outros prédios, o mestre usa "Enviar a minha".
- **As divisas mudam por deslizante, um por andar, ao lado da prévia.** No protótipo, a divisa é arrastada sobre o desenho. O deslizante funciona também pelo teclado; arrastar na prévia fica para outra rodada.
- **A miniatura do mestre não mostra as fichas de baixo.** Ela mostra o andar e a área. Quem está lá embaixo o mestre vê na própria cena de baixo.
