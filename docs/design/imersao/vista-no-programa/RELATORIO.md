# A vista do jogador no programa (item 10): relatório

16/12/2026. Prova: `client/e2e/vista-do-jogador-jornada.spec.ts`, só cliques, na LAN de mentira (o mestre é o app inteiro, a Bia é o `player.html` inteiro). Três cenas da Torre do Farol: Mirante (N08, onde a Bia está), Adega (N07, secreta) e Cozinha (N06, com o Vigia). A jornada começa pela vista vermelha: sem nada ligado, a Bia não tem retrato, paisagem nem abertura.

## O que o mestre faz

Tudo fica em Livro › Esta cena › "A vista do jogador":

- **Andar:** escreve o Prédio e o nome do andar (até 4 letras).
- **Retrato:** escolhe "Farol". A prévia mostra as divisas dos três andares, com o N07 marcado "(secreto)", e um deslizante por divisa. Em "Nomes", "Iguais aos seus" avisa que os números entregam o andar secreto; "Sem número" diz que não entregam.
- **Lado de fora:** liga "Mostrar a paisagem além da beira do prédio" (Céu alto, Altura, Desfoque) e lê "Os ajustes estão bons. Confira na tela de um jogador."
- **Abertura:** escolhe a Sala (Sacada) e clica em "Abrir para o andar de baixo". Depois escolhe o andar de baixo (Cozinha N06), o Fundo, "Imagem parada" ou "Ao vivo" (Recomendado), "Só na beira" ou "De qualquer lugar", a Altura, e tem o botão "Tirar".

Prints: `programa-mestre-retrato-1280.png`, `programa-mestre-fora-1280.png`, `programa-mestre-baixo-parada-1280.png` e `programa-mestre-baixo-aovivo-1280.png`.

## O que a jogadora vê

- **Retrato do prédio:** o botão abre o farol com só o andar dela aceso ("Você está aqui", sem número) e uma fumaça sobre o N06, que ela não conhece. O N07 não aparece em lugar nenhum da página, nem o nome do prédio.
- **Lado de fora:** além da beira do mapa aparece a paisagem (céu, desfocado e escuro pela altura), com a beirada clara.
- **Olhar para baixo:** pela Sacada aparece o andar de baixo, azulado. Na "Imagem parada", sem ninguém. No "Ao vivo", a ficha do Vigia aparece no ponto que a paralaxe do protótipo dá.

Prints: `programa-jogadora-retrato-1280.png`, `programa-jogadora-fora-1280.png`, `programa-jogadora-baixo-parada-1280.png` e `programa-jogadora-baixo-aovivo-1280.png`. A comparação lado a lado com o protótipo está em `folha-lado-a-lado.png`.

## O p95

Medido na tela da Bia com a Sacada em "Ao vivo", o Céu alto e a rotina ligada no Pátio (24 figurantes e um guarda), numa janela de 6 s:

- **p95 de 16,9 ms** em 361 quadros (o limite é 17 ms; a 60 Hz, um quadro é 16,7 ms);
- **maior tarefa longa: 0 ms** (o limite é 200 ms).

O registro está em `medida-p95.json`.

## Defeitos que a jornada achou (consertados)

1. **A paisagem e as aberturas não apareciam.** O canvas da vista era montado fora do pai do canvas do mapa, então ficava por baixo dele e com outro `offsetParent`. Agora vai por portal para o pai do mapa, como o canvas do canhão.
2. **O painel da jogadora cobria o retrato.** O retrato é um diálogo modal, mas o `z-index` dele ficava preso no invólucro do mapa. Agora o diálogo vai para o `<body>`.
3. **A coluna do Livro do mestre rolava para o lado.** O `fieldset` nasce com a largura mínima do conteúdo, e a prévia e os deslizantes ficavam lado a lado. Agora o grupo encolhe e os deslizantes descem para baixo da prévia.

## O que ficou de fora e por quê

- **Só o retrato do farol.** Cada retrato é arte por código (`lib/vista/arteDaVista.ts`), e só o farol foi pintado. Para outros prédios, o mestre usa "Enviar a minha".
- **As divisas mudam por deslizante, um por andar, ao lado da prévia.** No protótipo, a divisa é arrastada sobre o desenho. O deslizante funciona também pelo teclado; arrastar na prévia fica para outra rodada.
- **O contorno verdadeiro aparece só em frase no mestre.** A conta existe (`contornoVerdadeiro`, em `regras/olharParaBaixo.ts`) e a tela da jogadora a usa, mas o mestre só lê "Daqui os jogadores podem ver o andar de baixo, até a beira da abertura." Desenhar o contorno no mapa do mestre exige mexer no canvas Pixi dele (`pixi/canvas/`), o que esta entrega não fez.
- **O lado de fora começa além do retângulo do mapa** (o recorte de `desenharFora`). O vazio dentro do retângulo, fora das salas, continua com o fundo do mapa. Recortar a paisagem pelo contorno das salas pediria a máscara da tela dela no Pixi.
