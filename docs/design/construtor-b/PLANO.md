# Mesa de desenho: a página de decisão

Uma frase: **desenhe a forma do bairro no chão, ela se enche na hora, e tudo o que nasceu se pega com o mesmo cursor.**

## A tela (1920 x 1080)

- O mapa ocupa tudo. Nada de painel fixo: o que se abre, abre junto da coisa.
- **Esquerda, a paleta de pincéis**, com o nome escrito: Cursor, Bairro, Rua, Casa, Árvore, Muro, Água, Gente, Apagar. O pincel
  escolhido abre ao lado a gaveta dele: a forma do traço (à mão, pincel, retângulo, círculo, ponto a ponto, encher o
  quarteirão) e o que ele põe.
- **Em cima, os números** (casas, moradores, quem trabalha, ofícios que faltam), Começar, Desfazer, Refazer, Vistas e Ver como
  jogadora. **Embaixo, o relógio** da gente na rua. **À direita, o cartão Experimente**, que se dobra.
- **Junto da coisa escolhida:** alças, a barrinha com o que dá para fazer com ela, e a ficha, que fica aberta enquanto ele
  passeia de coisa em coisa. No alto da ficha, o caminho: Bairro › Quarteirão › Casa. Clicar no caminho sobe.

## Os gestos

| Gesto | Efeito |
|---|---|
| Arrastar no chão / roda | anda no mapa / chega perto (botão direito, do meio e Espaço também andam) |
| Clique | escolhe o que está ali: casa, árvore, muro, rua, bairro, água. Segundo clique no chão do bairro: o quarteirão |
| Shift + clique, Shift + arrastar | soma à escolha, laça com uma caixa |
| Arrastar uma casa ou árvore | muda de lugar; perto da rua ela vira de frente e gruda |
| Alça redonda / losango do meio / alça de girar | puxa o ponto / cria um ponto ali / gira |
| Pincel na mão + arrastar | desenha. Com pincel na mão, clicar numa coisa pronta ainda a escolhe |
| Esc ou botão direito | larga o pincel, depois larga a escolha |
| Ctrl+Z, Ctrl+Y, Ctrl+C, Ctrl+V, Ctrl+D, Delete, R | desfaz, refaz, copia, cola, duplica, apaga, gira |

Bairro, Muro e Água soltam o pincel depois de um traço (o que nasceu já vem escolhido, com as alças); Rua, Casa, Árvore, Gente
e Apagar ficam na mão. A chave "Ficar na mão" muda isso em cada um.

## Um modelo só

- **Área** (`areas`): forma + o que nasce + estilo + a gente. É o bairro. Desenhada dentro de outra, é um **pedaço** dela, e só
  troca o que nasce ali. Zona e população não existem à parte: são campos da área.
- **Rua** (`ruas`): pontos, largura, chão. Cais, píer e quebra-mar também são ruas; a ponte é calculada onde a linha cruza água.
- **Casa** (`casas`): lugar, giro, tamanho, andares, telhado, quem mora. **Objeto** (`objetos`): árvore, horta, barril, barraca.
- **Muro** (`muros`): pontos; torre e portão calculados. **Água** (`agua.formas`): traço ou contorno, a última forma vence.
- **Pessoa**: calculada da casa e da área (mesma casa, mesma gente) até ele mexer nela; aí fica gravada na casa.

Quem depende de quem: `água → rua (ponte) → quarteirão → lote → casa → quintal → gente`. O lote não é guardado: é o lado da rua
que coube. O estado é um valor só, nunca mudado no lugar: desfazer é voltar ao valor anterior, inteiro.

## Como o que foi mexido à mão sobrevive

Cada coisa tem a marca `mao` (ele pôs, moveu, girou ou trocou) e a casa pode ter `tranca`. Depois de todo gesto roda **um**
arrumador, só na caixa que mudou:

1. Sai o que nasceu sozinho e agora atrapalha (rua nova, água, forma que encolheu, casa posta à mão).
2. O que é `mao` fica. Se algo passou por cima, ele dá um passo para o lugar livre mais perto; nunca some.
3. O que tem `tranca` não anda: a rua e o muro desviam, e a água deixa uma ilhota.
4. Nascem ruas só em quarteirão grande demais, casas só em frente de rua vazia, quintal só de casa nova. O resto não se mexe.
5. Lugar que ele esvaziou fica na lista de `vazios` e não enche sozinho; "Encher os vazios" limpa a lista.
6. Casa à mão longe da rua ganha um caminho de terra até a rua mais perto.

"Refazer só este quarteirão" é o passo 1 tirando tudo o que não é `mao`, com outra semente.

## Resposta na hora

O mapa é pintado em azulejos por Workers, com o pintor das cidades. Por cima há uma camada leve: contorno, alças, a coisa na mão
e as casas que acabaram de nascer. O gesto se vê nela no mesmo quadro; o azulejo chega logo depois.
