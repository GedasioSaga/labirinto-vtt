# Mesa de desenho: população, bairro e zona numa coisa só

Protótipo. Abra `index.html` com dois cliques, no Edge ou no Chrome. Não precisa de internet nem de instalar nada.

**A ideia:** você desenha a forma do bairro no chão e ela se enche na hora. Depois, tudo o que nasceu se pega com o mesmo
cursor: clicou, a barrinha e a ficha abrem ao lado da coisa. Bairro, zona e gente são a mesma ficha.

## Como mexer

| Quero | Faço |
|---|---|
| Um bairro novo | Pincel **Bairro** e arraste a volta dele no chão. Também dá por pincel, retângulo, círculo, ponto a ponto ou enchendo o quarteirão entre as ruas |
| Trocar o que nasce, o estilo, a gente | Clique no bairro. Tudo está na mesma ficha: o que nasce, quantos moram, no que trabalham, a que horas saem |
| Mexer só num quarteirão | Clique no bairro e clique de novo no quarteirão: **Refazer só este**, ou escolha outra coisa para ele |
| Um pedaço diferente dentro do bairro | Desenhe outro bairro por dentro dele: só aquele pedaço muda |
| Mudar a forma depois | Puxe as bolinhas da beira. O losango no meio cria um ponto. **Aumentar** e **Diminuir** fazem isso com o pincel |
| Mudar uma casa | Clique nela: gire, suba um andar, abra por dentro, troque telhado e cor, tranque, veja quem mora |
| Mover | Arraste a casa ou a árvore. Bairro, rua, muro e água andam pela alça de quatro setas |
| Várias de uma vez | Shift e arraste uma caixa, ou Shift e clique uma a uma |
| Tirar ou pôr árvore | Pincel **Apagar** (só plantas) e pincel **Árvore** |
| Desfazer | Ctrl+Z, tantas vezes quanto quiser. Ctrl+Y refaz |

Outras teclas: roda chega perto; botão direito, do meio ou Espaço andam no mapa; `R` gira; Delete apaga; Ctrl+C, Ctrl+V e
Ctrl+D copiam; Esc larga. Cada pincel tem letra: V, B, U, C, A, M, G, P e X, na ordem da paleta.

**Começar**, no alto, troca entre o terreno vazio, a cidade pronta e uma cidade de quatro mil casas. O cartão
**Experimente** tem cinco desafios que se marcam sozinhos.

## O que nunca se perde

O que você pôs, moveu ou trocou à mão fica quando o bairro é refeito. Se uma rua nova passa por cima, a casa dá um passo para
o lugar livre mais perto. O que está trancado nem anda: a rua, o muro e a água desviam. Lugar que você esvaziou não enche
sozinho; a ficha do bairro oferece "Encher os vazios".

## Decisões do Claude

1. **Bairro dentro de bairro é um pedaço, não outro bairro.** Assim uma praça ou um mercado no meio não parte o bairro em dois.
2. **Bairro, Muro e Água soltam o pincel depois do traço**, e o que nasceu já vem escolhido. Rua, Casa, Árvore, Gente e Apagar
   ficam na mão. A chave "Ficar na mão" muda isso em cada um.
3. **A rua feita fora de bairro já nasce com casas dos dois lados.** Uma chave na gaveta desliga.
4. **Casa longe da rua ganha um caminho de terra** até a rua mais perto, em vez de ser recusada. Se casas que nasceram sozinhas
   fecham a passagem, saem só as que estão no caminho.
5. **A gente é calculada da casa e do bairro**, e só o que você escreve fica guardado. Os cinco personagens são exemplos: no
   programa viriam da sua lista.
6. **Numa cidade enorme o desenho espera o dedo parar um instante.** O contorno segue o dedo sempre; as casas em volta se
   arrumam quando ele descansa ou solta. É isso que mantém o arrasto liso com quatro mil casas.
7. **A água larga demais (mais de 60 quadrados) não ganha ponte:** a rua para em dois píeres.

## O que este protótipo não faz

Não salva: fechou a página, acabou. Não fala com o programa. Dinheiro e missão ficaram de fora, como você pediu.

## Três perguntas para você

1. Ao desenhar um bairro, as ruas de dentro devem nascer sozinhas, como agora, ou ele deve nascer só com casas na beira e
   esperar você riscar as ruas?
2. A ficha que abre ao lado da coisa ajuda, ou você prefere só a barrinha, com a ficha num clique a mais?
3. A gente na rua como ponto colorido basta para sentir a cidade viva, ou quer algo mais?

## Para quem mexe no código

- `node fonte/montar.cjs` junta tudo em `index.html`.
- `node --test "testes/*.test.mjs"` roda os testes: um robô de semente fixa faz trezentos gestos no terreno vazio e trezentos na cidade
  pronta, e confere que nada fica em cima de nada, que toda casa tem rua, que o que é dele continua e que desfazer tudo volta ao
  começo. O outro teste confere que a cena mandada aos pedaços é igual à cena inteira. `SEMENTE=12` antes do comando sorteia
  outra partida.
- `index.html?medir` deixa a mesa em `window.medir`, para medir quadros.
- `fonte/modelo.js` diz o que existe; `gestos.js`, o que se faz; `encher.js` e `arruar.js`, como o bairro se enche;
  `ficha.js` e `painel.js`, a tela. O pintor e a água vêm de `../cidades/fonte`.
