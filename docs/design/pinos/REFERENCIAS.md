# De onde vieram as ideias

Só as ideias. O desenho, os nomes, os textos e os números são deste protótipo. Como o repositório é público, jogo aparece sem o nome.

| Ideia | De onde | O que virou aqui |
|---|---|---|
| Dois textos no mesmo pino, um do mestre e um dos jogadores, e borda de estado só na tela do mestre | [Pin Cushion](https://foundryvtt.com/packages/pin-cushion) | "Só para você" no cartão, e os sinais de estado em cima do pino |
| Pino oculto fica tracejado e translúcido; o novo herda o estilo do último | [Ajuda do Roll20, pinos de mapa](https://help.roll20.net) | O tracejado, repetir o último e colar só o estilo |
| Lugar tem quatro estados: desconhecido, boato, conhecido e visitado; e há modelos prontos | [Wayfinder's Atlas](https://foundryvtt.com/packages/wayfinders-atlas) | Escondido, achado, aberto e usado, e os sete modelos |
| Notas de mapa que respeitam a névoa | [Foundry, map notes](https://foundryvtt.com/article/map-notes/) | A sala fechada esconde também os pinos de dentro |
| Quando / E se / Então: a automação dispara quando algo **muda**, não enquanto está assim | [Home Assistant](https://www.home-assistant.io/docs/automation/how-automations-react-to-changes/) | A frase com "Quando" e uma lista do que fazer. Chegar perto dispara uma vez por chegada |
| Quem não programa confunde "assim que" com "enquanto" | [Artigo de 2023 sobre regras de gatilho](https://arxiv.org/abs/2310.06509), só o resumo | As frases usam "quando alguém chegar", e a chave "só uma vez" fica à vista |
| Lista curta de gatilhos, e um botão para testar na hora | Manual de um módulo de gatilhos para mesa virtual | Sete gatilhos e o botão Experimentar |
| Cravar em série, e grupos com cor e permissão | [Kanka, mapas](https://docs.kanka.io) | Shift + clique, e camadas com "eu vejo" e "eles veem" |
| Tecla, clique, nome; Ctrl+Enter segue para o próximo | [Figma, comentários e seções](https://help.figma.com) | O mesmo ritmo para cravar |
| Comentário com "resolver" e "não lido" | [Figma, comentários](https://help.figma.com) | Marcar como resolvido e o ponto dourado de pino novo |
| Copiar só o estilo | [Excalidraw](https://github.com/excalidraw/excalidraw) | C e V |
| Juntar marcadores e abrir em leque | [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) | O monte com número e o leque |
| O nome some quando ia cobrir outro | [MapLibre](https://maplibre.org) | Os nomes embaixo dos pinos |
| Chamar o grupo por intenção, sem precisar falar | Análise de um jogo de tiro em equipe de 2019 | Olhem aqui, Quero ir lá, Cuidado |
| Pista nova entra num lugar só dela, para ser lida depois | Artigo do Game Developer sobre jogos de investigação | O Diário |

## O que evitar

Reclamações que se repetem em fóruns de mesa virtual, e o que foi feito:

- "O jogador não vê o pino e eu não sei por quê." O cartão diz numa frase quem vê, e o espelho mostra a tela dela.
- "Ele vê, mas não abre." Pino sem ação abre assim mesmo o que já foi lido, ou balança para dizer que não há nada.
- "O texto fica cortado e não rola." O cartão cresce, e rola quando não cabe.
- "Queria outro tamanho, outro ícone, a minha imagem." É a primeira aba.
- "Separar o texto do mestre e o do jogador confunde." Há um texto só; o lembrete do mestre fica à parte, com esse nome.
