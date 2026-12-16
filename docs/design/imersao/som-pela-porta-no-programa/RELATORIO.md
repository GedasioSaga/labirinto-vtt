# Som pela porta no programa (ideia 7), 16/12/2026

Protótipo aprovado: `docs/design/imersao/som-pela-porta/`. A folha lado a lado está em `folha-lado-a-lado.png` (a fonte é `folha-lado-a-lado.html`), e o gráfico em `grafico-volume-e-filtro.svg`.

## O que o mestre faz e vê
- Na Sala, a ficha "Som da sala" tem a chave "Faz som". Ligada, a sala começa com Máquina, 70%, até 12 casas e "Porta fechada abafa" em 60%.
- No alto da ficha fica "Quem ouve agora": cada ficha com uma barrinha de volume e o jeito como o som chega ("baixinho, abafado"), e embaixo, por onde ele vem ("a 4 casas, 1 porta fechada"). Quem não ouve ganha o porquê: sala secreta, portas demais, ou longe ou atrás de parede.
- Logo abaixo ficam o som e o jeito de tocar (os mesmos ajustes do som de objeto), "Porta fechada abafa" e "O que o jogador lê".
- Na sala secreta aparecem as frases inteiras que o conselho pediu:
  - a sala fica calada quando está escondida dos jogadores ou quando a passagem secreta ainda não foi achada, qualquer uma das duas;
  - ligar "Deixar vazar" faz sair o próprio som da sala, baixo e abafado, sem dizer de que lado;
  - o ouvido pode reconhecer o som mesmo com o texto "Algo atrás da parede".
- Para abrir ou fechar a porta, o mestre usa o menu dela no mapa (botão direito, Abrir ou Fechar). A linha de "Quem ouve agora" muda na hora.

## O que a jogadora ouve e lê
- Ela recebe só o que a ficha dela ouviria: o som sem nome, o volume, o corte do agudo, se está abafado, o lado em 8 direções e o texto. Nunca recebe a sala, o nome do arquivo, o "abafa" nem nada da sala secreta.
- O som toca pelo mesmo tocador dos objetos, agora com um filtro passa-baixa por voz.
- Embaixo do mapa aparece uma frase, por exemplo "Um som, abafado, vem de baixo, à esquerda". Ela serve a quem joga sem som e some quando não chega nada.
- Números da jornada:

  | Porta | Volume | Corte do agudo |
  |---|---|---|
  | Fechada | 0,12 | 680 Hz (abafado) |
  | Aberta | 0,38 | 13.500 Hz (claro) |
  | Fechada de novo | 0,12 | 680 Hz |

## Medido, não ouvido
- Os números saem dos atributos `data-volume` e `data-filtro-hz` da tela da jogadora: o que ela pediu ao áudio, amostrado a cada 0,1 s.
- A curva suave do gráfico é a rampa `setTargetAtTime` do tocador (sobe em 0,12 s e desce em 0,22 s). Ela foi calculada a partir desse pedido, não gravada da placa de som.
- Ninguém ouviu, e não há `.wav`.

## Provas (3 testes)
1. `client/src/regras/somPelaPorta.test.ts`: porta fechada abafa, porta aberta deixa passar mais alto e claro, e a parede corta.
2. `client/src/net/hostSession.somPelaPorta.test.ts`, o vazamento:
   - nasceu vermelho, porque o recorte levava `regions[].som` com o nome do arquivo do mestre;
   - ficou verde com o `som` fora do `regionForPlayer`;
   - confere também a sala secreta calada e o controle com "Deixar vazar".
3. `client/e2e/som-pela-porta-jornada.spec.ts`, só por cliques, com a LAN de mentira: o mestre liga o som da Oficina, a Bia ouve abafado, ele abre a porta e ela ouve claro; ele fecha e volta abafado.

O som da Oficina também entrou no teste da campanha inteira (ida e volta do arquivo).

## O que ficou de fora
- O barulho da própria porta ("Uma porta bateu") e a opção "portas que ele ainda não viu também soam".
- Pausar as salas e a cena (as duas pílulas do protótipo), destacar o som ou mandá-lo para o fundo, e o seletor "Você ouve" do mestre.
- Som que atravessa pisos: só conta o piso da sala.
- O caminho escolhido é o de menor custo (distância + 4 por porta fechada), não o de maior volume como no protótipo. Muda pouco: só em mapa com caminhos quase iguais.
