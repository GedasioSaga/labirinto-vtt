# mundo/: o mapa do mundo pintado

O pintor e os trabalhadores do mapa do mundo, os mesmos no editor e na página da jogadora. A conta é de `regras/mundo/`; a tela do mestre, de `components/mundo/`; a dela, de `player/mundo/`.

- `mundo.worker.ts` é o trabalhador: um deles ergue o mundo, acha caminhos e corta a folha dela, e os outros pintam azulejos de 512 px. `operarios.ts` os abre e entrega as letras; `trabalho.ts` é a lista do que se pede e do que volta. Nada pesado roda na página: o mundo todo leva mais de um segundo. `palcoDeOlhar.ts` é a tela de quem só olha (a jogadora, a TV e o mestre em outra cena). A tarefa `miniatura` roda num trabalhador à parte (`pedirUmaVez`), que fecha ao terminar.
- `erguidos.ts` guarda os últimos mundos erguidos, pela identidade das partes da cena. A cena nunca muda por dentro.
- `vista.ts` é a tela: aproximar, arrastar, a folha de longe por baixo e os azulejos nítidos por cima, com teto de memória. O que anda sobre o mapa é uma `Camada`.
- `papelEmBranco.ts` é o papel que tapa o que o grupo não conhece: o mesmo na tela (`vista.ts`) e na imagem que o mestre baixa (o `juntar` do trabalhador).
- `mao.ts` são as ferramentas do mestre; com `soOlhar`, o mouse só anda e aproxima. `ferramentas.ts` é a lista delas.
- `formaEscolhida.ts` é o contorno e os pontos do que ele pegou com um clique (serra, rio, estrada, fronteira, chão pintado). A conta do que muda é de `regras/mundo/naMao.ts`; a barrinha é `components/mundo/BarrinhaDoMundo.tsx`. O mundo só se refaz ao soltar.
- `viagemNaTela.ts` é a bandeira do grupo, o caminho e a régua. Com um veículo (`porVeiculo`), o desenho dele anda no lugar da bandeira, virado para o caminho.
- `pintor/` tem os seis estilos. O desenho é o do protótipo aprovado: mudar cor, traço ou letra só com pedido.
- `letras/` são fontes abertas (SIL OFL 1.1), com a licença ao lado.

Fecha tudo o que abre: `vista.fechar()`, `mao.fechar()` e `pintores.fechar()`.
