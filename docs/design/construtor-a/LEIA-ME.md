# Construtor de cidade, opção A

População, bairro e zona numa mecânica só. A rua cria os lotes, a zona diz o que nasce e quem mora, as casas nascem diante de quem constrói, e tudo se pega e se muda depois.

## Abrir

Dois cliques em `index.html`. Não precisa de internet nem de servidor. Foi pensado para PC, em 1920 por 1080.

## Como mexer

| Quero | Faço |
|---|---|
| Fazer a primeira casa nascer | Arraste no mapa e solte. A página já abre com a rua na mão e casas simples dos dois lados |
| Mudar uma rua depois | Clique nela e puxe os pontos claros. O ponto pequeno entre dois grandes põe mais um; dois cliques num ponto tiram |
| Dividir, juntar, apagar um trecho | Clique na rua: os botões estão na ficha, à esquerda |
| Trocar o que nasce num pedaço | Zonas, escolha o tipo e pinte por cima |
| Mudar quem mora num bairro | Clique num lote do bairro, ou no nome dele na lista da esquerda. Pessoas por casa, ofícios e horários ficam na mesma ficha das casas |
| Mudar uma casa | Em Selecionar, clique nela. Arraste para mover, puxe a bolinha dourada para girar |
| Prender uma casa | Trancar, na ficha. Nada mexe nela |
| Ver a casa por dentro | Abrir por dentro, na ficha |
| Refazer um pedaço | Zonas, "Refaz as casas", e pinte ou clique no quarteirão. Na ficha da casa também há "Refazer só este quarteirão". O que foi mexido à mão fica |
| Pôr um personagem numa casa | Gente, escolha o personagem, clique na casa |
| Tirar só as árvores, ou só as pedras | Verde, escolha a planta, troque para "Tira" e pinte |
| Várias de uma vez | Em Selecionar, arraste uma caixa. Shift junta mais uma |
| Ver mais mapa | Clique de novo na categoria acesa: a gaveta recolhe e a ferramenta continua na mão |
| Voltar atrás | Ctrl+Z, em tudo |

Teclado: 1 a 8 trocam a categoria; R gira 15 graus (Shift+R para o outro lado); Alt solta a casa da rua; Ctrl+C e Ctrl+V copiam e colam; Delete apaga; Esc larga uma coisa de cada vez; botão direito ou espaço arrastam o mapa; a roda aproxima.

## O que tem dentro

- `fonte/`: a conta da cidade, sem tela. `mesa.js` guarda os registros e o desfazer; `cidade.js` acha lotes e quarteirões; `gestos.js` e `terreno.js` são o que se faz; `gente.js` é quem mora; `mundo.js` é o terreno e a cidade pronta; `catalogo.js` são os números que mudam tudo.
- `fonte/pintura/` e `fonte/motor.js`: o desenho, que roda fora da página para ela não parar.
- `fonte/tela/`: o que se vê e se toca.
- `testes/robo.test.mjs`: um robô de semente fixa que faz 300 gestos sorteados e confere a cidade depois de cada um.

Montar de novo: `node docs/design/construtor-a/fonte/montar.cjs`. Testar: `node --test docs/design/construtor-a/testes/robo.test.mjs`. Ver um pedaço do mapa em imagem, sem navegador: `node docs/design/construtor-a/fonte/folha.cjs pasta-de-saida cidade 7`.

## Decisões do Claude

- **Zona e bairro são a mesma coisa.** Pintar encostado num bairro igual aumenta esse bairro; longe dele, nasce outro, com nome próprio. Some a diferença entre "zona" e "bairro" que confundia.
- **O lote nunca se grava.** Ele é uma conta sobre a rua. Por isso puxar uma rua leva os lotes e as casas junto, e nada fica sobrando no lugar velho.
- **O que você mexeu à mão tem dono.** Casa posta, movida, girada ou mudada à mão não sai quando o bairro se refaz. Trancada, nem uma rua nova passa por cima: o gesto é recusado e a tela diz o porquê, em cima da casa.
- **Casa que nasce sozinha cede.** Rua nova, rio ou muralha tiram a que estava no caminho, e a cidade nasce de novo em volta. Um Ctrl+Z devolve tudo junto.
- **A cidade espera quando você desfaz.** Com algo para refazer, nada nasce, para o refazer não se perder. "Continuar a crescer", no alto, solta.
- **Praça e plantação são manchas**, com pontos para puxar, e não lotes de rua.
- **Píer, cais e quebra-mar são três obras separadas**, porque têm largura e chão diferentes.
- **Portão não se põe: acontece** onde a rua atravessa a muralha. Ponte também.
- **A cidade pronta tem três tamanhos**: umas 130, umas 450 e umas 3.000 casas.
- **A hora corre sozinha** (um dia em 18 minutos) e dá para parar ou puxar.
- **O protótipo não guarda nada.** Fechar a página perde a cidade. Guardar é trabalho do programa.

## Três perguntas

1. As casas nascerem devagar é bom de ver, ou você prefere que tudo apareça na hora?
2. Uma ficha só para as casas e a gente do bairro ficou clara, ou ficou comprida demais?
3. Rua primeiro e zona depois é o seu jeito, ou você quer poder pintar casas num lugar sem rua nenhuma?
