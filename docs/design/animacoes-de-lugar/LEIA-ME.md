# Protótipo das animações de lugar

Abra `index.html` com dois cliques. Não precisa de internet nem de servidor. Nada aqui mexe no programa.

## O que existe hoje

**O que é bom.** Quando o pino revela um lugar, a sua imagem toma a tela com uma animação e som. O tempo, o texto e o jeito são de cada pino: você escolhe se toca só na primeira vez ou sempre, quanto dura, e liga ou desliga movimento, névoa, raios, partículas e som. Quem pede menos movimento no computador recebe uma versão parada. E a peça já nasce pronta para receber animação nova por pacote, sem trocar o programa.

**O que cansou.**

- Há uma revelação só: a moldura que entra pela direita com o painel que se abre. Vale para taverna, caverna e navio do mesmo jeito.
- A outra opção, a panorâmica, é a mesma aproximação lenta em qualquer lugar. Névoa e raios são um véu por cima, sem ligação com a imagem.
- O nome e o texto ficam num painel ao lado, com a mesma cara em todo lugar.
- Quem já viu tem duas saídas: ver tudo outra vez ou não ver nada.

## O que mudou

São 14 animações. O pino escolhe pelo tipo do lugar, e você troca quando quiser.

| Tipo do pino | Animação | O que acontece |
|---|---|---|
| Casa, salão | Quadro na parede | A luz do quadro pisca, pega, e a placa de latão vira. É a de hoje, refeita |
| Região, estrada | Mapa a tinta | O rolo abre, a pena risca a sua imagem e a aguada pinta |
| Pântano, serra | Névoa que abre | A névoa se rasga e mostra o lugar por camadas |
| Caverna, mina | Tocha na caverna | A tocha entra e a luz corre pela pedra |
| Castelo, taverna | Porta dupla | Um fio de luz, o rangido, e o pó no facho |
| Cidade, porto | Telhados da cidade | A câmera desce por trás dos telhados e passa entre eles |
| Praia, navio | Onda do mar | A onda lava a tela e deixa o lugar na areia |
| Floresta, jardim | Galhos que se afastam | As folhas abrem caminho até a clareira |
| Ruína, masmorra | Ruína que se monta | Blocos caem e encaixam; a pedra do meio acende as juntas |
| Templo, altar | Vitral que acende | Um vidro de cada vez, até virar a imagem |
| Perigo, covil | Corte seco | Dois cortes, um respiro, quatro riscos |
| Laboratório, fábrica | Comporta rebitada | Engrenagens dente por dente, ferrolhos, vapor |
| Sonho, magia | Tinta na água | A gota cai e a tinta vira o lugar |
| Passado, memória | Lembrança | O papel revela em cinza, e a cor volta |

- **Qualquer imagem.** Quadrada, em pé, faixa larga, escura, clara ou nenhuma. Ela nunca estica, nunca é cortada no fim, e o nome nunca fica em cima dela.
- **O nome entra feito do lugar:** gravado no latão, em brasa, riscado na pedra, na areia, em vidro dourado. São 13 letreiros, trocáveis.
- **Quem já viu** vê a versão de 1 segundo. Você pode trocar por "toca inteira" ou "não toca".
- **Pular** funciona a qualquer momento: clique, botão ou Esc.
- **Menos movimento:** nada anda. A luz passa do fundo para a frente do lugar em 2 segundos, e o nome acende.

## Como mexer

1. Clique em **Mostrar o lugar**. O som só toca depois do primeiro clique; é regra do navegador.
2. Clique nas miniaturas de baixo. Elas já são pintadas com a imagem do pino.
3. **Arraste uma imagem sua** para qualquer canto da página.
4. Mude o **Tipo do pino** no cartão: a animação troca sozinha.
5. Em cima, passe para **Jogadora e mestre**. Clique num pino apagado na tela do mestre: ele aparece no mapa dela e a animação toca. O cartão "o que ela vê" copia a tela dela no mesmo instante. Feche e clique no mesmo pino de novo, agora no mapa dela, para ver a versão de 1 segundo.
6. **Mais escolhas** guarda força, partículas, volume, câmera, letreiro, cor e menos movimento.
7. **Tela cheia** mostra no tamanho da mesa.

## O que foi medido

Uma abertura no navegador com a página final, em tela cheia, 1920 x 1080, num notebook com placa RTX 3050.

| O que | Meta | Medido |
|---|---|---|
| Duração de fábrica | até 5 s | de 3,6 a 5,0 s |
| Versão de quem já viu | 1 s | 1 s |
| Fluidez (95 de cada 100 quadros) | até 20 ms | 16,8 ms nas 14 |
| Maior travada durante a animação | abaixo de 200 ms | 141 ms, uma vez, na primeira que toca; nenhuma nas outras 13 |
| Montar uma animação antes de tocar | sem meta | de 0,24 a 0,49 s; a imagem anterior fica até a nova estar pronta |
| Pular | na hora | menos de 0,05 s |
| Imagem parada no fim | igual à sua | igual em 13; no quadro na parede, a moldura faz uma sombra fina na beira |
| Último décimo de segundo | parado | parado nas 14 |
| Volume percebido | igual entre elas | de -21,0 a -20,4 LUFS, pico até -3,3 dB, sem estalo nas pontas |
| Texto cortado ou fora da janela | nenhum | nenhum, em 1920 x 1080 e em 1366 x 768 |

**O que não passou liso:** ao abrir a página, antes de aparecer qualquer coisa, há uma espera única de até 0,8 s. É provável que seja o navegador acordando a placa de vídeo. Não acontece de novo.

Os quatro testes estão verdes: duração e fim, pular em qualquer instante, imagem de qualquer forma, e nada sobrando depois de fechar.

Medir não é ouvir. Os 14 sons estão em `.wav` na pasta de provas, e quem decide se um deles cansa é você.

## Decisões do Claude, para você confirmar

- Cada animação tem um começo só dela. Na revisão, seis perderam o "sair do preto" que se repetia.
- De fábrica nenhuma passa de 5 segundos. A régua vai até 8, e a página avisa quando passa de 5.
- De fábrica, quem já viu vê a versão de 1 segundo.
- "Corte seco" pisca menos de três vezes por segundo e com vermelho fechado, para não fazer mal a quem é sensível.
- As cinco imagens de prova e o mapa foram pintados por código para este protótipo. Não vão para o programa.
- A profundidade da imagem é um palpite por conta simples. Ela acerta paisagem e erra um pouco em retrato; por isso o movimento é curto e some no fim.

## Três perguntas

1. **Quais ficam?** Diga as que você quer no programa e as que pode jogar fora.
2. **Alguma cansou ou demorou?** Diga qual e em que momento.
3. **Qual som incomodou?**

## O que não está aqui

- As escolhas não ficam guardadas: ao recarregar, a página volta ao começo.
- O cartão grande com descrição, dos pinos, não foi repetido. A animação entra antes dele.
- O texto comprido escrito letra por letra, da moldura de hoje, ficou de fora: aqui há nome e uma linha.

## Para quem mexe no código

- `fonte/criar.js` segue o contrato do programa: `criar(canvas, imagem, opções)` devolve `atualizar(tS)`, `ajustarTela` e `descartar`. A mais, devolve `pronto`: a placa compila ao lado, e quem espera por ele não vê a primeira imagem atrasar.
- `fonte/conta/`: a regra pura (tempo, composição, profundidade). `fonte/estilos/`: as 14, cada uma com o desenho, o tempo e o som. `fonte/pintura/`: os materiais e as letras. `fonte/motor.js`: a placa de vídeo. `fonte/som/`: os instrumentos. `fonte/tela/`: a página.
- Cada quadro é uma lista de passos. A página e as ferramentas pintam a mesma lista, então dá para conferir uma animação sem abrir navegador.
- Tudo a partir da raiz do repositório, com o começo `docs/design/animacoes-de-lugar/fonte/`: `montar.cjs` monta a página; `node --test …lugares.test.mjs` testa; `passeio.cjs <pasta>` abre o navegador uma vez e mede; `ferramentas/olhar.mjs` pinta folhas de quadros; `ferramentas/ouvir.mjs` mede os sons; `ferramentas/grafico.mjs` faz o gráfico do movimento; `ferramentas/compilar.mjs` diz quanto cada desenho demora para compilar no navegador.
