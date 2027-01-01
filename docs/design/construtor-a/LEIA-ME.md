# Construtor de cidade

População, bairro e zona numa mecânica só. Desenhe a forma de um bairro e ele se enche de ruas, casas e gente. Depois, tudo se pega e se muda.

## Abrir

Dois cliques em `index.html`. Não precisa de internet nem de servidor. Foi pensado para PC, em 1920 por 1080.

A cidade fica guardada sozinha no navegador e volta de onde parou. Em **Guardar**, no alto, dá para salvar num arquivo e abrir um arquivo.

## Como mexer

| Quero | Faço |
|---|---|
| Um bairro novo | Arraste no mapa dando a volta num pedaço de terra e solte. Também dá por retângulo, círculo, ponto a ponto e pincel |
| Mudar a forma dele | Clique nele e puxe as bolinhas da beira. O losango entre duas cria mais uma; dois cliques, ou o botão direito, tiram |
| Mover ou girar o bairro | As duas alças escuras em cima dele: quatro setas e seta curva |
| Crescer ou encolher com pincel | Aumentar e Diminuir, na barrinha ao lado dele |
| Só um quarteirão | Clique no bairro e clique de novo no quarteirão. A ficha enche só ele com outra coisa |
| Um lugar sem casa | Tipo "Deixar vazio", ou apague as casas. "Encher os vazios" traz de volta |
| Praça ou rua dentro do bairro | Desenhe por cima: as ruas de dentro abrem lugar |
| Mudar quem mora | Na ficha do bairro: pessoas por casa, ofícios, horários, riqueza e perigo. Ou o pincel, em Gente |
| Mudar uma casa | Clique nela. Arraste para mover, puxe os lados para o tamanho, a alça da frente para girar |
| Prender uma casa | Trancar. Nada mexe nela |
| Dar nome | O campo da ficha começa vazio. Só o que você escrever aparece no mapa |
| Muralha | Água e muros, Muralha. Grossura e distância das torres estão ali; o portão se abre onde a rua cruza |
| Dividir, juntar, apagar um trecho de rua | Clique na rua: a barrinha traz os três |
| Tirar árvores ou casas | Apagar. Para só um tipo de planta, use Verde |
| Várias de uma vez | Em Selecionar, arraste uma caixa. Shift junta mais uma |
| Mostrar um bairro à jogadora | "A jogadora conhece este bairro", na ficha, e "Ver como jogadora", no alto |
| Ver mais mapa | Clique de novo na categoria acesa: a gaveta recolhe e a ferramenta continua na mão |
| Voltar atrás | Ctrl+Z, em tudo |

Teclado: V, B, U, C, G, A, P e X trocam a ferramenta, na ordem Selecionar, Bairros, Ruas, Casas, Gente, Água, Plantas e Apagar; M é a muralha; os números também servem. R gira; Shift traça reto; Alt solta a casa da rua; Ctrl+C, Ctrl+V e Ctrl+D copiam; Backspace tira o último ponto de um traço; Delete apaga; Esc larga uma coisa de cada vez; botão direito ou Espaço arrastam o mapa; a roda aproxima.

## O que tem dentro

- `fonte/`: a conta da cidade, sem tela. `mesa.js` guarda os registros e o desfazer; `cidade.js` acha lotes e quarteirões; `bairro.js` e `arruar.js` são a forma que se enche; `gestos.js` e `terreno.js` são o que se faz; `gente.js` é quem mora; `arquivo.js` é a cidade em dados; `mundo.js` é o terreno e a cidade pronta; `catalogo.js` são os números que mudam tudo.
- `fonte/pintura/` e `fonte/motor.js`: o desenho, que roda fora da página para ela não parar.
- `fonte/tela/`: o que se vê e se toca.
- `testes/robo.test.mjs`: um robô de semente fixa que faz 300 gestos sorteados e confere a cidade depois de cada um.
- `PLANO.md`: o que cada função faz, o modelo de dados e as decisões.

Montar de novo: `node docs/design/construtor-a/fonte/montar.cjs`. Testar: `node --test docs/design/construtor-a/testes/robo.test.mjs`. Ver um pedaço do mapa em imagem, sem navegador: `node docs/design/construtor-a/fonte/folha.cjs pasta-de-saida cidade 7`.

## Três perguntas

1. O bairro se encheu do jeito que você esperava, ou as ruas de dentro deviam ser mais, menos, ou outras?
2. A barrinha ao lado ajuda, ou atrapalha a ver o que está embaixo?
3. O que você tentou fazer e não conseguiu?
