# Ícones da alquimia

Os 23 ícones de item da mecânica de alquimia, desenhados por código (22/12/2026).

- `icones/icones.js`: o módulo. Um arquivo só, sem dependência, com as cores numa tabela no alto (`COR`).
- `icones/folha.jpg`: a folha, com cada ícone grande e a 44 px (o tamanho da mochila).
- `icones/folha.cjs`: refaz a folha. `node docs/design/alquimia/icones/folha.cjs`. Com `--cores`, mostra as seis formas cheias em seis cores.

Cada ícone é um SVG de 256 x 256 com fundo transparente. O traço é o dos ícones de item do esgoto: cor chapada, contorno no tom escuro do próprio material e um brilho. A silhueta de cada flor é única e conta o tema dela.

## Como usar

O arquivo cria o global `IconesDaAlquimia`.

```html
<script src="icones/icones.js"></script>
<script>
  const { icone, corDoIngrediente, ingredientes, frascos, temas } = IconesDaAlquimia

  celula.innerHTML = icone('Flor do Olho')              // 256 px
  celula.innerHTML = icone('Flor do Olho', null, 44)    // 44 px, para a mochila
  celula.innerHTML = icone('Poção', '#5fa65a', 64)      // a poção com líquido verde, a 64 px
</script>
```

- `icone(nome, cor?, lado?)`: devolve o texto do SVG. `cor` é `#rrggbb` e só muda as seis formas cheias; sem ela, vale a cor de fábrica. Nome desconhecido ou cor em outro formato dá erro.
- `corDoIngrediente(nome)`: a cor que representa o ingrediente. Serve para o líquido na bancada e para misturar a cor do resultado.
- `ingredientes`: os 15 ingredientes, a `Água` e o `Frasco vazio`, na ordem da tabela.
- `frascos`: as seis formas cheias.
- `temas`: uma frase curta por ingrediente.

Os nomes têm acento e maiúscula exatamente como estão aqui.

## Ingredientes

| Nome exato | O que se vê | O que a forma conta |
|---|---|---|
| `Flor Vitalis` | cruz de quatro pétalas em coração | vida |
| `Raiz Purifica` | raiz clara de duas pernas, com uma gota limpa | purificação de toxinas |
| `Lírio Amarelo` | lírio aberto de lado, com os estames à mostra | combate venenos |
| `Liana da Neblina` | cipó em espiral, com fios de neblina | paralisia |
| `Flor Solar` | sol de duas camadas de labareda | energia e calor |
| `Flor Lunar` | lua crescente com pétalas por fora e uma estrela no vão | mente, percepção |
| `Flor Rubra` | rosa cheia, com uma gota de sangue | sangue, coagulação |
| `Flor do Sono` | campânula pendurada, de olho fechado | sono |
| `Flor Despertar` | corneta tocando | tira o sono e a paralisia |
| `Flor Aquática` | pétalas em gota sobre a folha que boia | contra queimadura e calor |
| `Flor de Pedra` | seis pétalas lapidadas na rocha | resistência |
| `Flor Branca` | cata-vento branco, com o miolo roxo subindo pelas pétalas | potencializa o que enfraquece |
| `Lírio Azul` | lírio-d'água com um halo atrás | concentração |
| `Flor de Cinzas` | pétalas queimadas na borda, com a brasa viva no miolo e uma já solta | queimadura e regeneração |
| `Flor do Olho` | um olho aberto, com as pétalas de cílios | visão |

## Água e recipientes

| Nome exato | O que se vê |
|---|---|
| `Água` | frasco em gota, com tampa de vidro (cor fixa) |
| `Frasco vazio` | o balão da poção, sem rolha e sem líquido (cor fixa) |

## Formas cheias (aceitam qualquer cor)

| Nome exato | O que se vê | Cor de fábrica |
|---|---|---|
| `Poção` | balão redondo com rolha | `#d2464e` |
| `Antídoto` | tubo alto lacrado com cera, com a folha no rótulo | `#5fa65a` |
| `Óleo` | galheta baixa de bico e asa, com a gota caindo | `#d9a033` |
| `Tônico` | garrafa quadrada com duas setas para cima no rótulo | `#4c86cf` |
| `Bomba de gás` | esfera presa na corda, com o pavio aceso e o gás girando | `#8f76b8` |
| `Pó em saquinho` | saquinho de pano aberto, com o monte aparecendo | `#c9813f` |

A forma diz o que o item é, e a cor diz de que mistura ele saiu. Cor muito escura (perto de `#2f2a3a`) ainda se lê, mas a gota do óleo e o contorno da bomba quase somem no fundo escuro do app.
