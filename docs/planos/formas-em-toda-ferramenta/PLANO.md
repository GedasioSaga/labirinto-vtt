# Formas em toda ferramenta que cria área

Pedido de 31/12/2026: onde dá para criar por pincel ou por formato (círculo, quadrado e afins), dar os dois. Nada sai, só entra.

## As regras, iguais em todas

- Um seletor só, "Fazer com" (`components/formaDoTraco`), no mesmo lugar da ficha: Pincel, Linha, Retângulo, Círculo, Polígono e À mão.
  A forma que a ferramenta já tinha vem primeiro e segue no gesto de antes, sem mudar o que grava.
- Shift deixa o quadrado e o círculo perfeitos. No polígono, Enter, dois cliques ou o primeiro canto fecham, e Backspace tira o último canto.
  Esc desiste. Cada gesto é um Ctrl+Z.
- Cada ferramenta lembra a última forma enquanto o programa está aberto (`stores/formaDasFerramentas.ts`).
- A área vira o mesmo dado de antes (contorno, pincelada, casas). O arquivo não ganha campo nem número novo, e o recorte do jogador não muda.

## A lista de todas as ferramentas

| Ferramenta | Como criava | Entra agora | Não entra, e por quê |
|---|---|---|---|
| Sala, sala de paredes | retângulo, círculo, polígono regular, canto a canto | oval, à mão, pincel | linha: sala é fechada |
| Região | canto a canto, retângulo de arrasto | círculo, à mão, pincel; somar e tirar | linha: região é fechada |
| Parede | reta, curva, à mão | retângulo, círculo, polígono | pincel: parede é linha |
| Chão (peças) | dez formas e canto a canto | à mão, pincel | linha: o chão é fechado |
| Texturas do chão | pincel, balde, borracha | linha, retângulo, círculo, polígono, à mão, para pintar e apagar | |
| Água: lago e mar | à mão, retângulo, ponto a ponto | círculo, pincel | linha: é o rio |
| Água: rio | os três jeitos de riscar | nada | o rio é um caminho, não uma área |
| Zona oculta | retângulo | círculo, polígono, à mão, pincel; somar e tirar | linha: a zona é fechada |
| Revelar e esconder | pincel | linha, retângulo, círculo, polígono, à mão | |
| Carimbos (mato, pedra, flor) | clique, espalhar, traço | espalhar e apagar na área | linha: já é o Traço |
| Buraco e abismo | contornar, pincel | retângulo, círculo, polígono; somar e tirar | linha: o pincel fino já faz |
| Barranco: área alta | pincel | linha, retângulo, círculo, polígono, à mão, para subir e descer | o risco e a rampa são linha, não área |
| Neblina, chuva, neve, brasas, folhas, fumaça | pincel, mapa inteiro | linha, retângulo, círculo, polígono, à mão | |
| Gás | pincel de casas | linha, retângulo, círculo, polígono, à mão | |
| Desenho livre | sete formas | nada | já completo |
| Relevo (montanha, vulcão) | as cinco formas, somar e tirar | nada | já completo |
| Caverna | pincel e salas | fica com o item dela | outro item mexe ali agora |
| Cidade e zona da cidade | à mão, pincel | fica com o item dela | outro item mexe ali agora |
| Raios numa área, borracha, seleção | um ponto, pincel, retângulo | fica para depois | mexem na batalha e na seleção, e pedem gesto próprio |

### Ferramentas que não criam área

- Telhado, perigo, armadilha em área, gatilho, som e luz da sala moram na Sala ou na Região: ganham as formas por elas.
- Luz, som e poça soltos são um ponto com raio: o arquivo guarda um número, não um contorno.
- Trilho, escada, porta, janela, penhasco da costa, rota e canal são caminho ou peça, não área.

## Como foi feito

- `regras/formaDoTraco/contorno.ts`: a área num anel só, em px do mapa, com a ponta da mão aparada; `seCruza` acusa o anel torcido.
- `regras/formaDoTraco/pinceladas.ts`: a área cheia de pinceladas, para o que só guarda pincelada (texturas, clima).
  Um caminho só por pedaço, com ponto de raio em raio: o recorte julga cada pincelada inteira.
- `regras/formaDoTraco/porLugar.ts`: a pintura partida nas divisas de zona oculta e sala secreta.
- `regras/formaDoTraco/casas.ts`: as casas de dentro da área, para revelar e para o gás.
- `regras/formaDoTraco/mexer.ts`: soma ou tira um traço de um contorno que já existe.
- `pixi/canvas/ponteiro/porForma.ts`: um gesto só no editor. Cada ferramenta é uma receita curta em `receitasDaForma.ts`.
- `pixi/formaDoTraco/previaDaForma.ts`: a prévia, com o tamanho em quadrados.

## As situações da névoa

O recorte (`lib/nevoa`) não muda. A área feita por forma tem de sair para o jogador como a mesma área feita pelo gesto antigo:

1. meio na névoa: vai só o pedaço conhecido, com a folga de um raio;
2. toda na névoa: não vai nada;
3. encontra uma zona oculta ou sala secreta: a área é partida na divisa (`porLugar.ts`); a parte de dentro segue a regra do lugar, e a de fora para nela;
4. sala secreta fechada: a pintura que mora nela não vai;
5. sala à mão marcada secreta: não vai, nem a parede;
6. zona redonda, côncava e de pincel: some dentro, aparece na reentrância;
7. contorno torcido: recusado com aviso, nada é criado;
8. zona partida pelo "Tirar": os dois pedaços seguem escondidos;
9. revelar por forma: só dentro da zona e só no andar aberto; esconder de volta devolve o mapa de antes.

## Editar depois de criar

- Com pontos para puxar: Sala, Região, parede solta e Água (lago e mar).
- Com Somar e Tirar pelo pincel na ficha da escolhida: Região, Zona oculta e Abismo. Sair da ferramenta desliga. Na Região com parede na borda, o lado
  que não mudou fica com a dele e a porta volta no lugar mais perto.
- Sala fica sem Somar e Tirar por enquanto: cada aresta dela é uma parede com porta, janela e material próprios, e tem salas de dentro e vizinhas coladas.
  Mudar o contorno pede uma regra para cada uma, e pede a escolha do mestre.
- Sem pontos: a peça de Chão e tudo o que é pintura (Texturas, Clima, Gás, Revelar, objetos espalhados). Pintar por cima e apagar por forma continuam valendo.

## Quanto custa soltar o ponteiro

Só a conta, fora da tela, na primeira vez: área de 300 por 300 com textura, 25 ms; traço de pincel de 300 quadrados virando contorno, 60 ms;
revelar 99 mil células, 63 ms; tirar um pedaço de uma zona com 90 mil células abertas, 134 ms; gás em 90 mil casas, 8 ms; 5 mil objetos numa área, 28 ms.

## Limites

- Textura e clima por forma têm a beira macia do pincel: o canto sai um pouco redondo. Canto vivo com material é o Chão.
- Contorno até 240 cantos (128 onde cada canto é uma parede). O traço de pincel que não cabe sem a beira sair do lugar avisa, e nada é criado.
- Revelar acima de 100 mil células e gás acima de 250 mil casas num gesto só: avisa e não pinta.
