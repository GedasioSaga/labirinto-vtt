# Protótipo dos pinos

Abra `index.html` com dois cliques. Não precisa de internet nem de servidor. Nada aqui mexe no programa.

## O que existe hoje

**O que é bom.** O pino já faz muita coisa. São cinco tipos: "!", "?", Viagem, Alavanca e Minigame. Ele guarda nome, descrição, imagem e cor, abre sozinho a algumas casas de distância, conta falas uma a uma, dá item, tranca com segredo, abre porta, mexe na água, vende, serve de cabine, leva para outro lugar, prende numa ficha e avisa só quem o mestre escolher.

**O que é fraco.**

- Quase tudo mora num painel comprido, uma opção embaixo da outra. Quem não sabe que existe não acha.
- No mapa, tudo é uma bolinha com um de 7 sinais. Um baú, uma armadilha e uma loja parecem iguais.
- Cravar é seco: escolher o tipo, clicar, ir até o painel, preencher.
- O mestre não vê no mapa quem já abriu, o que está escondido e o que já foi usado.
- A lista de pinos busca por nome, mas não filtra por tipo nem por estado, e só muda um por vez.

## O que mudou

- **A bandeja de pinos.** Os pinos ficam fincados num couro embaixo do mapa. Clique num deles, ou aperte a tecla, e ele vai para a ponta do mouse. Clique no mapa e ele crava, balança e assenta. O cartão abre dele, já com o cursor no nome. Você escolhe pela intenção ("Pista", "Perigo", "Alguém"), e cada uma já vem com cara e comportamento.
- **O pino bonito.** 9 formas, 6 materiais, 12 cores mais a sua, 75 ícones com busca, ou a sua imagem. Dá para guardar o seu pino na bandeja.
- **O que acontece vira frase.** "Quando alguém chegar a 3 casas, mostrar o cartão e tocar o sino." Você troca as palavras sublinhadas. Sete modelos prontos: baú, armadilha, carta, placa, NPC com pergunta, passagem secreta e altar.
- **O estado aparece no próprio pino,** só na sua tela: tracejado é escondido, bolinhas coloridas são quem já abriu, cadeado é trancado, certo é usado.
- **Muitos pinos não viram bagunça.** Perto um do outro, eles se juntam num monte com número, que abre em leque.
- **Caminho.** Um fio liga os pinos em ordem e mostra até onde o grupo chegou.
- **A tela da jogadora.** Pino novo faz uma onda e fica com um ponto dourado. O cartão é grande, com a imagem em destaque. Ela marca como resolvido, escreve uma nota só dela e chama o grupo para um ponto.

## Como mexer

1. Aperte **2** e clique no mapa. Escreva um nome e aperte **Enter**.
2. Arraste uma imagem do seu computador para cima do mapa.
3. Clique na **Barraca de temperos**, depois em **Mais escolhas**, e mude a forma e o material.
4. Em **O que acontece**, aperte **Experimentar**: a tela dela aparece pequena no canto.
5. Passe para a **Tela da jogadora**. Clique no chão para andar e nos pinos para abrir. Ande perto do espantalho. No salão, clique na laje solta.
6. No botão do frasco, em cima, **Encha com 300 pinos** e use a roda do mouse.

Shift + clique crava vários seguidos. Shift + arrastar laça vários. **R** repete o último, **C** e **V** copiam e colam só o estilo, **L** abre a lista, **/** busca, **Ctrl+Z** volta um gesto. O botão **?** mostra o resto.

De fábrica, só aparecem a bandeja e o cartão. A lista e as outras escolhas ficam fechadas até você abrir.

## Onde fica cada coisa de hoje

Nada do pino de hoje sai. No programa, cada coisa ganha lugar aqui:

| Hoje | Aqui |
|---|---|
| Tipos "!", "?", Viagem, Alavanca, Minigame | Viram intenções na bandeja, e o tipo antigo continua valendo por baixo |
| Nome, descrição, imagem | No cartão que abre do pino |
| Cor, tamanho, ícone | Aba Aparência |
| Abrir ao chegar perto, falas em partes, item que se pega, porta, água, minigame, peça de coleção, mudar o mundo | Aba O que acontece, uma frase para cada |
| Viagem: destino, várias saídas, passe, motivo, mão única, transição | Frase "levar para outra cena", com essas escolhas dentro dela |
| Fechadura com segredo (teclado e volantes) | Aba Quem vê, em Trancado |
| Loja, cabine e fila | Continuam com a tela própria; o pino Loja abre a loja |
| Quem vê, oculto, mostrar agora a…, ler só de perto | Aba Quem vê |
| Preso a uma ficha, ligação com o Prelúdio | Aba Quem vê, em Só para você |
| Lista com busca | A mesma lista, agora com filtros, camadas e mudar vários |

Neste protótipo **não** funcionam de verdade: a água, o minigame, a batalha, a loja, a cabine, os volantes da fechadura, as várias saídas da viagem e o pino preso a uma ficha. O pino leva até a porta deles; do outro lado é o que o programa já tem.

## O que foi medido

Um robô com ritmo de gente (250 ms de atraso e mão que erra um pouco) usou a página pelo mouse e pelo teclado:

| Medida | Meta | Deu |
|---|---|---|
| Cravar um pino e escrever o nome | até 6 s | 3,0 a 3,4 s |
| Achar um pino entre 100 | até 5 s | 1,8 a 2,0 s |
| 300 pinos: tempo de cada quadro (95% deles) | até 20 ms | 16,8 ms |
| Tarefa mais longa | menos de 200 ms | nenhuma passou de 50 ms |

Os sons foram medidos (volume, pico, estalo), mas medir não é ouvir. Quem decide se um deles cansa é você.

## Decisões do Claude, para você confirmar

- Os pinos são de papel, madeira, latão e cera, para combinar com o mapa. Não há personagem nenhum: gente só aparece com a sua imagem.
- Cada camada tem duas chaves: "eu vejo" e "eles veem". Assim dá para arrumar um segredo sem mostrar e sem perder de vista.
- Se um pino pede perícia ou item, quem não tem não fica sabendo que ele existe.
- Marcar como resolvido vale para o grupo; a nota vale só para quem escreveu.
- O pino que você acabou de cravar, ou que está aberto, nunca some dentro de um monte.
- Painel aberto pelo teclado aparece na hora, sem deslizar.

## Três perguntas

1. **Quando ela acha um pino escondido, quem fica sabendo?** Aqui, só quem achou, e ela decide se conta. A outra opção é aparecer para todos.
2. **Os 11 pinos da bandeja são os que você mais usa?** Diga qual falta e qual sobra. As teclas seguem a sua ordem.
3. **O fio do caminho aparece para elas?** Aqui elas veem só o pedaço por onde já passaram. Pode ser nunca, ou também quantos faltam.

## Para quem mexe no código

- `fonte/conta/`: a regra pura, sem tela: cravar, mudar, desfazer, frases, quem vê, montes, busca. O que a jogadora recebe sai de `quemve.js`, e o segredo do mestre não passa por ali.
- `fonte/arte/`: formas, materiais e ícones, desenhados por código.
- `fonte/tela/`: a página. O mapa é um canvas só (`quadro.js`).
- `fonte/cenas.cjs` pinta as três cenas com as texturas do programa.
- Montar: `node docs/design/pinos/fonte/montar.cjs`. Testar: `node --test docs/design/pinos/fonte/conta/pinos.test.mjs`. Passear e medir: `node docs/design/pinos/fonte/passeio.cjs <pasta>`.
