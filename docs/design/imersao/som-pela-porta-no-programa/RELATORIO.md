# Som pela porta no programa (ideia 7), 16/12/2026

Volta 3 do conselho (16/12/2026): a pausa da cena calando de verdade, medida no que sai do mestre e das duas jogadoras, e a ficha "Quem ouve agora" seguindo a pausa das salas. Volta 2: a tela que subia, os arcos, as duas pausas, as provas da sala secreta e das duas fichas, a frase sem vírgula solta, o que sai e o que fica embaixo do mapa e o gráfico com a Lara. Os prints são da janela inteira, sem recorte.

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
- Abrir pelo menu já não sobe o app. A causa: o menu põe o foco no item quando o ponteiro passa nele, e a casca do app (`.lb-editor`, do tamanho da janela, com `overflow: hidden`) ainda rolava por código, 150 px. Agora ela é `overflow: clip` e nunca rola (`client/src/main.css`).
- Em cima do mapa ficam as duas pílulas: "Da cena" (música e efeitos) e "Das salas" (quantas soam). Um clique pausa, outro traz de volta. As salas pausadas mandam a lista vazia a todas; a cena pausada vai a volume 0 na mesa e no app, e volta ao volume pedido. Com "Das salas" pausada, a ficha "Quem ouve agora" diz "pausado" e zera a barrinha de quem ouviria, como "Sai para a Lara: nada" embaixo do mapa.
- Embaixo do mapa: "Sai para a Lara: Oficina" e "Fica com você: ..." com o porquê (sala secreta, longe, portas demais, ninguém na mesa ou "você pausou").
- A frase de "Deixar vazar" fica sempre à vista (é aviso, não balão).

## O que a jogadora ouve e lê
- Ela recebe só o que a ficha dela ouviria: o som sem nome, o volume, o corte do agudo, se está abafado, o lado em 8 direções e o texto. Nunca recebe a sala, o nome do arquivo, o "abafa" nem nada da sala secreta.
- O som toca pelo mesmo tocador dos objetos, agora com um filtro passa-baixa por voz.
- Embaixo do mapa aparece uma frase, por exemplo "Um som, abafado, vem de baixo, à esquerda" ou, claro, "Um som vem de baixo, à esquerda". Ela serve a quem joga sem som e some quando não chega nada.
- Em volta do peão dela, arcos azuis do lado de onde vem o som: de 1 a 3 pelo volume, tracejados quando abafado. O que vaza pela parede não tem lado, então não ganha arco. Eles só levam o lado e a força.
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

## A pausa cala de verdade (volta 3)
- Medido na jornada, no sinal que sai de cada página, na última ligação antes do alto-falante (RMS, `client/e2e/helpers/volumeDaPagina.ts`). Um loop "Vento" da aba Sons toca para a mesa, e a Oficina soa pela porta fechada para a Bia (Lara) e a Ana (Rui).

  | Página | Tocando | As duas pílulas pausadas, 3 s | Depois dos dois cliques |
  |---|---|---|---|
  | Mestre | 0,03384 | 0 | 0,03384 |
  | Bia | 0,03412 | 0,00001 | 0,03411 |
  | Ana | 0,03399 | 0,00001 | 0,03400 |

- Calado é abaixo de 0,0005. As duas jogadoras ficam sem frase e sem arco, e o volume pedido do som da sala volta a 0,12 para a Bia.
- A pausa já calava antes desta volta: o código não mudou, só ganhou a prova. Os números estão em `volumes-da-pausa.json`.
- Provas: `programa-mestre-pausado-1280.png` (Lara e Rui "pausado", barrinhas zeradas, "Sai para a Lara: nada"), `programa-jogadora-pausado-1280.png`, `programa-jogadora-2-pausado-1280.png` e `programa-mestre-de-volta-1280.png` (as pílulas de volta).

## Provas (3 testes, volta 2; a jornada ampliada na volta 3)
1. `client/src/regras/somPelaPorta.test.ts`: porta fechada abafa, porta aberta deixa passar mais alto e claro, e a parede corta.
2. `client/src/net/hostSession.somPelaPorta.test.ts`, o vazamento:
   - nasceu vermelho, porque o recorte levava `regions[].som` com o nome do arquivo do mestre;
   - ficou verde com o `som` fora do `regionForPlayer`;
   - confere também a sala secreta calada e o controle com "Deixar vazar";
   - volta 2: os arcos levam só lado, força e abafado, o vazamento não tem arco, e as salas pausadas chegam vazias a ela.
3. `client/e2e/som-pela-porta-jornada.spec.ts`, só por cliques, com a LAN de mentira: o mestre liga o som da Oficina, a Bia (com a Lara) ouve abafado e vê o arco, ele abre a porta pelo menu (o topo do mapa fica no mesmo lugar e a casca não rola) e ela ouve claro; ele fecha e volta abafado; um loop da aba Sons toca, as duas pílulas pausam (nada sai do mestre, da Bia nem da Ana por 3 s, e a ficha diz "pausado") e dois cliques trazem tudo de volta. O segundo teste do arquivo prova a ficha: duas fichas (o Tomé longe demais) e o Cofre secreto com as frases inteiras em 1280 e 1920. Cada clique no mapa confere com `document.elementFromPoint` que cai no próprio canvas.

O som da Oficina também entrou no teste da campanha inteira (ida e volta do arquivo).

## O que ficou de fora
- O barulho da própria porta ("Uma porta bateu") e a opção "portas que ele ainda não viu também soam".
- Destacar o som ou mandá-lo para o fundo, e o seletor "Você ouve" do mestre.
- A cena pausada cala (volume 0): o loop segue correndo calado, e volta do ponto onde está, não de onde parou. A pílula "Da cena" não diz o nome do que toca.
- Som que atravessa pisos: só conta o piso da sala.
- O caminho escolhido é o de menor custo (distância + 4 por porta fechada), não o de maior volume como no protótipo. Muda pouco: só em mapa com caminhos quase iguais.
