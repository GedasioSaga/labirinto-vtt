# Foundry VTT hoje: cena, fichas, combate, mesa e estrutura (fora de luz e visão)

Pesquisa feita em 22/12/2026, só leitura. Luz, visão, paredes, regiões e níveis são de outro relatório; aqui só aparecem quando encostam em outro recurso.

## Como ler

- **O que faz** e **Desde**: lido na fonte indicada na linha.
- **Por que é bom**: é **inferência minha**, salvo quando diz "lido".
- **Desde "antes da v11"**: o recurso está na base de conhecimento atual e não apareceu como novidade nas notas de v11 a v14 que li. A versão exata de estreia não foi lida.
- Recursos marcados **[API]** existem para programadores de sistemas e módulos. O mestre comum não tem botão para eles.
- Nada foi testado dentro do Foundry. Tudo vem de documentação e notas de versão.

## Versão atual

| Geração | Primeira versão estável | Data |
|---|---|---|
| v11 | [11.299](https://foundryvtt.com/releases/11.299) | 24/05/2023 |
| v12 | [12.324](https://foundryvtt.com/releases/12.324) | 22/05/2024 |
| v13 | [13.341](https://foundryvtt.com/releases/13.341) | 27/04/2025 |
| v14 | [14.359](https://foundryvtt.com/releases/14.359) | 01/04/2026 |
| **Atual** | [**14.371**](https://foundryvtt.com/releases/14.371) | 26/11/2026 |

A v15 ainda não tem versão publicada na [página de versões](https://foundryvtt.com/releases/). Só há promessas (seção 19).

O que cada geração trouxe nas áreas deste relatório:

- **v11**: banco de dados novo, pastas dentro dos compêndios, aventura com importação parcial, dicas com mini-vídeo, cadeado na barra de macros.
- **v12**: anel dinâmico do token, dado físico, efeitos no som ambiente, canais de som, grade com estilos, transição na troca de arte do token.
- **v13**: régua ao arrastar, tipos de movimento, custo de terreno, histórico de movimento, marcador de turno, interface nova com tema claro e escuro.
- **v14**: áreas de efeito refeitas, efeitos ativos refeitos, janelas destacáveis, edição em massa, transições de cena, texto rico no chat.

---

## 1. Construção da cena: peças e edição

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Tiles (peças) | Imagem ou vídeo solto sobre o mapa, com posição, giro, tamanho, opacidade e elevação. Jogador não mexe nessa camada. | antes da v11 | Monta ou enfeita o mapa sem editor de imagem. | [Tiles](https://foundryvtt.com/article/tiles/) |
| Vídeo como peça | Aceita .webm (com transparência), .mp4 e .m4v. A peça tem início automático, repetição e volume. | antes da v11 | Fogueira, água e portal animados na mesma ferramenta da imagem parada. | [Media](https://foundryvtt.com/article/media/), [API](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.TileVideoData.html) |
| Tile Browser com "Asset Grid Size" | Arrasta a imagem da janela de arquivos para o mapa. Informa-se em quantos pixels por casa a arte foi feita e ela entra no tamanho certo. | antes da v11 | Resolve a mistura de pacotes de artistas com escalas diferentes. | [Tiles](https://foundryvtt.com/article/tiles/) |
| Alças iguais em todas as formas | Mover, girar e redimensionar com as mesmas alças. Redimensiona na proporção, a menos que segure ALT. | v14 | Aprende uma vez, serve para tudo. | [14.349](https://foundryvtt.com/releases/14.349), [14.352](https://foundryvtt.com/releases/14.352) |
| Girar com a roda do mouse por cima | Gira o objeto em que o mouse está parado, sem abrir janela. | v14 | Enfeitar um cômodo fica rápido. | [14.368](https://foundryvtt.com/releases/14.368) |
| Ponto de âncora configurável | Escolhe o ponto de origem do giro e da posição. | v14 | Porta, alavanca e ponteiro giram pelo eixo certo. | [14.349](https://foundryvtt.com/releases/14.349) |
| Modos de ocultação da peça | A peça some por inteiro, em círculo em volta do token ou conforme a visão. Desde a v14 dá para combinar modos. | combinar: v14 | Telhado e copa de árvore abrem só onde o personagem está. | [Tiles](https://foundryvtt.com/article/tiles/), [14.355](https://foundryvtt.com/releases/14.355) |
| Telhado clareia ao passar o mouse | A peça de cima fica translúcida para o mestre quando o mouse passa. | v12 | O mestre vê embaixo sem desligar nada. | [12.316](https://foundryvtt.com/releases/12.316) |
| Paleta de objetos | Define os valores dos próximos objetos. Com vários selecionados, muda todos de uma vez: aplicar, copiar propriedades, desfazer. Vale para todas as camadas, menos a de tokens. | v14 | Trocar cor de 30 tochas ou opacidade de 20 peças vira um clique. | [14.354](https://foundryvtt.com/releases/14.354), [Tiles](https://foundryvtt.com/article/tiles/) |
| Aba de objetos da cena | Lista tudo que há na camada, com busca por nome e filtros (elevação, trancado, cor da luz etc.). Duplica, tranca e esconde em lote. | v14 | Acha a peça perdida embaixo de outra. | [14.353](https://foundryvtt.com/releases/14.353), [14.356](https://foundryvtt.com/releases/14.356), [14.361](https://foundryvtt.com/releases/14.361) |
| Copiar, colar e recortar | Ctrl+C, Ctrl+V e Ctrl+X em qualquer objeto do mapa. | recortar: v13 | Repete um cômodo mobiliado. | [13.339](https://foundryvtt.com/releases/13.339) |
| Desfazer maior | Ctrl+Z guarda 100 ações em vez de 10. | v13 | Dá coragem para experimentar. | [13.337](https://foundryvtt.com/releases/13.337) |
| Prévia ao vivo na configuração | A mudança aparece no mapa antes de salvar. | todas as camadas: v14 | Acaba o vai e volta da janela. | [14.354](https://foundryvtt.com/releases/14.354) |
| Trazer para frente e mandar para trás | Teclas `[` e `]`. | v12 | Ordem das peças sem abrir configuração. | [12.316](https://foundryvtt.com/releases/12.316) |
| Trancar, esconder, colocar já escondido | ALT ao soltar coloca a peça escondida. "Apagar tudo" poupa o que está trancado. | poupar trancados: v14 | Prepara surpresa e evita acidente. | [Controls](https://foundryvtt.com/article/controls/), [14.359](https://foundryvtt.com/releases/14.359) |
| Imagem de frente da cena | Uma imagem do tamanho do mapa, sempre por cima de tudo. | antes da v11 | Beirais e sombras de estrutura feitos fora entram prontos. | [Canvas Layers](https://foundryvtt.com/article/canvas-layers/) |

**Limite do Foundry:** não encontrei sorteio de imagem nem mistura de bordas entre peças no núcleo. Os dados oficiais da peça na [API v14](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.TileData.html) não têm esses campos no primeiro nível, e uma busca só trouxe módulos para trocar a imagem da peça.

## 2. Desenhos, notas, grade e medida

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Drawings (desenhos) | Retângulo, elipse, polígono, mão livre com suavização e texto. Linha, preenchimento, padrão e texto ajustáveis. Permissão por papel. | antes da v11 | Jogador rabisca o plano no mapa. | [Drawings](https://foundryvtt.com/article/drawings/) |
| Desenho como informação | O desenho pode ser objeto do mapa ou informação, que fica por cima da névoa e da luz. | v12 | Legenda e seta visíveis para todos sempre. | [12.317](https://foundryvtt.com/releases/12.317) |
| Map Notes (notas de mapa) | Alfinete com ícone, cor, tamanho e texto, ligado a uma página ou título do diário. | antes da v11 | O segredo da sala abre no lugar dela. | [Map Notes](https://foundryvtt.com/article/map-notes/) |
| Visibilidade da nota pela permissão | Jogador só vê o alfinete se tem acesso à página. Há opção global e "pular para o alfinete". | antes da v11 | Revelar a página já revela o ponto no mapa. | [Map Notes](https://foundryvtt.com/article/map-notes/) |
| Nota em área já explorada | O alfinete aparece no que já foi explorado, mesmo sem o token ali. | v14 | Mapa vira memória do grupo. | [14.355](https://foundryvtt.com/releases/14.355) |
| Tipos de grade | Sem grade, quadrada e quatro variações de hexágono. Tamanho, cor, opacidade, unidade e ferramenta de alinhar à imagem. | antes da v11 | Serve de masmorra a mapa de viagem. | [Scenes](https://foundryvtt.com/article/scenes/) |
| Estilos da linha da grade | Estilos e espessura diferentes para a linha. | v12 | Grade discreta que não estraga a arte. | [12.316](https://foundryvtt.com/releases/12.316) |
| Regra de diagonal | Ajuste do núcleo para contar a diagonal. | v12 | A medida bate com a regra da mesa. | [12.316](https://foundryvtt.com/releases/12.316) |
| Formas de token em hexágono | Formato próprio para criatura grande no hexágono. | v12 | Monstro grande não fica torto. | [12.316](https://foundryvtt.com/releases/12.316) |
| Régua com pontos e altura | Mede com paradas no caminho e mudança de elevação. ALT esconde dos outros. | altura e tecla R: v13 | Mestre mede sem denunciar o plano. | [Measurement](https://foundryvtt.com/article/measurement/), [13.337](https://foundryvtt.com/releases/13.337) |
| Mudar o tamanho da cena | Os objetos são reposicionados junto. | v11 | Troca a imagem sem refazer a cena. | [11.292](https://foundryvtt.com/releases/11.292) |

## 3. Navegação entre cenas

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Barra de cenas | Atalhos no topo. Cada cena pode aparecer só para o mestre ou também para jogadores, com outro nome para eles. | antes da v11 | O nome "Covil do lich" não vaza. | [Scenes](https://foundryvtt.com/article/scenes/) |
| Ver ou ativar | "Ver" abre só para o mestre; "ativar" leva todos. | antes da v11 | Prepara a próxima cena com a sessão rolando. | [Scenes](https://foundryvtt.com/article/scenes/) |
| Pré-carregar cena | Manda todos baixarem as imagens antes da troca. | antes da v11; menu da barra lateral e listas de música: v14 | A troca não para para carregar. | [Scenes](https://foundryvtt.com/article/scenes/), [14.362](https://foundryvtt.com/releases/14.362) |
| Transição de cena | Esmaecer por padrão, com efeito e duração por cena. A API lista 13 efeitos: esmaecer, pontos, falha, buraco, redemoinho, holograma, ondas, vento etc. | v14 | Dá ar de cinema sem módulo. | [14.352](https://foundryvtt.com/releases/14.352), [API](https://foundryvtt.com/api/v14/classes/foundry.canvas.rendering.filters.TextureTransitionFilter.html) |
| Transição ao teleportar | A região de teleporte escolhe a animação ao mudar de cena. | v14 | Portal mágico e escada ficam diferentes. | [14.353](https://foundryvtt.com/releases/14.353) |
| Puxar todos para um nível | Menu do nível tem "Pull Everyone". | v14 | Junta o grupo espalhado. | [14.362](https://foundryvtt.com/releases/14.362) |
| Quem está vendo qual nível | Pontinhos por usuário em cada nível. | v14 | Mestre vê quem se perdeu. | [14.358](https://foundryvtt.com/releases/14.358) |
| Música, diário e clima da cena | Cena liga a lista de música, a página do diário e um efeito de clima. | antes da v11 | Trocar de cena troca o ambiente inteiro. | [Scenes](https://foundryvtt.com/article/scenes/) |

## 4. Fichas de token

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Protótipo e token ligado ou solto | O ator guarda o modelo. O token do herói é ligado à ficha; cada goblin tem vida própria. | antes da v11 | Um goblin serve para dez. | [Tokens](https://foundryvtt.com/article/tokens/) |
| Duas barras por token | Barras ligadas a atributos, com seis níveis de visibilidade. | antes da v11; animadas: v14 | Mestre decide quem vê a vida de quem. | [Tokens](https://foundryvtt.com/article/tokens/), [14.354](https://foundryvtt.com/releases/14.354) |
| Mudar vida pelo token | No menu do token, digitar +5 ou -5 já altera a barra. | antes da v11 | Dano em dois segundos, sem conta. | [Tokens](https://foundryvtt.com/article/tokens/) |
| Texto flutuante | "-5" sobe em cima do token quando o valor muda. | antes da v11 | Todos percebem o golpe. | [Settings](https://foundryvtt.com/article/settings/) |
| Dynamic Token Ring (anel dinâmico) | Anel, fundo e personagem são camadas separadas. Cor do anel e do fundo por token. | v12 | Todos os tokens ficam com a mesma família visual. | [Dynamic Token Rings](https://foundryvtt.com/article/dynamic-token-rings/) |
| Personagem sai do anel | Espada, asa ou chifre passam por cima da borda. | v12 | Dá profundidade com arte 2D comum. | [Dynamic Token Rings](https://foundryvtt.com/article/dynamic-token-rings/) |
| Anel que reage | O anel pode piscar em dano ou cura, quando o sistema de jogo usa isso. | v12 | Retorno visual sem olhar o chat. | [Dynamic Token Rings](https://foundryvtt.com/article/dynamic-token-rings/) |
| Disposição | Borda por lado: amigo, neutro, hostil, secreto. | antes da v11 | Leitura rápida da luta. | [Tokens](https://foundryvtt.com/article/tokens/) |
| Imagem sorteada | O modelo aponta para vários arquivos e cada token sai com uma arte. Dá para escolher outra depois. | antes da v11 | Bando de bandidos sem clones. | [Tokens](https://foundryvtt.com/article/tokens/) |
| Transição ao trocar a arte | Troca com esmaecer, redemoinho, holograma e outros. | v12 | Transformação de lobisomem de graça. | [12.318](https://foundryvtt.com/releases/12.318) |
| Tokens empilhados | Tratamento de vários tokens na mesma casa; o que está sob o mouse sobe temporariamente. | v12 | Dá para pegar o de baixo. | [12.318](https://foundryvtt.com/releases/12.318), [12.322](https://foundryvtt.com/releases/12.322) |
| Padrões por tipo de ator | Ajuste geral do token vale para heróis, inimigos etc. | por tipo: v13 | Configura uma vez a mesa toda. | [13.333](https://foundryvtt.com/releases/13.333) |

## 5. Movimento do token

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Token Drag Measurement (régua ao arrastar) | Mostra distância e custo enquanto arrasta. Foi o recurso mais votado pelos apoiadores para a v13 (lido). | v13 | Ninguém mais conta casa. | [13.332](https://foundryvtt.com/releases/13.332) |
| Pontos no caminho | Ctrl+clique marca paradas, botão direito tira, Esc cancela. | v13 | Contorna a armadilha em um só gesto. | [13.332](https://foundryvtt.com/releases/13.332), [Measurement](https://foundryvtt.com/article/measurement/) |
| Altura durante o arrasto | Roda do mouse ou teclas mudam a elevação no trecho. | v13 | Voo e escada entram na conta. | [Measurement](https://foundryvtt.com/article/measurement/) |
| Tipo de movimento por trecho | Andar, voar, nadar, escavar, escalar, rastejar, teleportar. Tab troca no meio do arrasto. | v13 | "Ando, pulo o buraco, subo a escada" num arrasto. | [13.340](https://foundryvtt.com/releases/13.340) |
| Custo de terreno | Área com custo por tipo de movimento, somado pela régua. | v13 | Lama pesa para quem anda, não para quem voa. | [13.335](https://foundryvtt.com/releases/13.335), [13.341](https://foundryvtt.com/releases/13.341) |
| Parede no caminho | A linha fica tracejada onde não passa. Desde a v14 mostra o último ponto alcançável. | v13 / v14 | Erro aparece antes de soltar. | [Measurement](https://foundryvtt.com/article/measurement/), [14.352](https://foundryvtt.com/releases/14.352) |
| Régua dos outros | Os aliados veem o trajeto; ALT esconde. | v13 | Grupo planeja junto; mestre guarda segredo. | [Measurement](https://foundryvtt.com/article/measurement/) |
| Histórico de movimento | Rastro do que o token já andou no turno. Limpa no início do turno ou por botão. | v13; limpeza de todos: v14 | Acaba "quanto eu já andei?". | [13.333](https://foundryvtt.com/releases/13.333), [Combat](https://foundryvtt.com/article/combat/) |
| Virar para onde anda | O token gira na direção do movimento, com opção de travar a arte. | v13 | Tokens vistos de cima parecem vivos. | [13.337](https://foundryvtt.com/releases/13.337) |
| Teleporte entre cenas | Entrar na área leva a outro ponto ou cena, com confirmação e, na v14, vários destinos. | v12 / v14 | Escada funciona sem o mestre. | [12.324](https://foundryvtt.com/releases/12.324), [12.328](https://foundryvtt.com/releases/12.328), [14.349](https://foundryvtt.com/releases/14.349) |
| Movimento planejado **[API]** | Sistema pede um trajeto e só executa quando confirmado. | v14 | Base para "mover e depois atacar". | [14.357](https://foundryvtt.com/releases/14.357) |

## 6. Combate

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Rastreador de combate | Ordem, rodada e turno. Rola de todos ou só dos NPCs. Iniciativa editável à mão. | antes da v11 | Fluxo completo sem papel. | [Combat](https://foundryvtt.com/article/combat/) |
| Jogador encerra o próprio turno | Jogador rola a iniciativa e passa a vez. | antes da v11 | Mestre deixa de ser porteiro. | [Combat](https://foundryvtt.com/article/combat/) |
| Vários combates | Mais de um ao mesmo tempo, presos ou não à cena. Podem ter nome. | nome: v14 | Grupo dividido em duas lutas. | [Combat](https://foundryvtt.com/article/combat/), [14.361](https://foundryvtt.com/releases/14.361) |
| Combatente escondido e derrotado | Esconde da lista; marca derrotado e pula. | antes da v11 | Emboscada e limpeza da ordem. | [Combat](https://foundryvtt.com/article/combat/) |
| Marcador de turno | Imagem ou vídeo sob o token da vez, girando ou pulsando, com cor do lado. Pode mudar por token. | v13; arte nova: v14 | Todos sabem de quem é a vez olhando o mapa. | [13.332](https://foundryvtt.com/releases/13.332), [14.358](https://foundryvtt.com/releases/14.358) |
| Sons de combate | Avisos de início, "sua vez" e "você é o próximo", com temas. Cada pessoa escolhe o seu. | antes da v11; prévia: v11 | Traz de volta quem se distraiu. | [Combat](https://foundryvtt.com/article/combat/), [11.292](https://foundryvtt.com/releases/11.292) |
| Iniciativa em grupo **[API]** | Existe o grupo de combatentes no núcleo, para dar suporte a "group initiative". | v13 | Seis goblins agem juntos. | [13.337](https://foundryvtt.com/releases/13.337) |
| Aviso ao apagar quem está lutando | Confirma antes de apagar o token. | v13 | Evita quebrar a ordem. | [13.332](https://foundryvtt.com/releases/13.332) |

## 7. Efeitos ativos

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Efeito que muda a ficha | Soma, subtrai, multiplica, limita ou troca um valor enquanto ativo, e devolve ao sair. Tem ordem de prioridade. | antes da v11; subtrair e refeito: v14 | Bênção liga e desliga sem o jogador lembrar. | [Active Effects](https://foundryvtt.com/article/active-effects/) |
| Efeito vindo de item | Equipar a espada aplica o bônus. | antes da v11 | Item faz o que diz. | [Active Effects](https://foundryvtt.com/article/active-effects/) |
| Efeito que muda o token | Altera luz, imagem, visão, nome, transparência e tipo de movimento. | v14 | "Invisível" e "tocha acesa" mudam o mapa sozinhos. | [Active Effects](https://foundryvtt.com/article/active-effects/), [14.349](https://foundryvtt.com/releases/14.349) |
| Duração com fim automático | Segundos, turnos ou rodadas; acaba no começo ou fim do turno, no fim do combate etc. | automático: v14 | Condição não fica esquecida. | [14.349](https://foundryvtt.com/releases/14.349), [14.353](https://foundryvtt.com/releases/14.353) |
| Biblioteca de efeitos | Efeito fica no compêndio e é arrastado para o token. | v14 | Efeito novo sem mexer na ficha. | [14.349](https://foundryvtt.com/releases/14.349) |
| Área que aplica efeito | Entrar na região aplica o efeito. | v14 | Névoa venenosa funciona sozinha. | [14.352](https://foundryvtt.com/releases/14.352) |

**Atenção:** quais números podem mudar depende do sistema de regras instalado (lido). O núcleo é o motor, não as regras.

## 8. Áreas de efeito

Os "Measured Templates" acabaram na v14 e viraram regiões com um "Measured Template Mode" ([14.352](https://foundryvtt.com/releases/14.352), [14.359](https://foundryvtt.com/releases/14.359)).

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Formas prontas | Círculo, cone, linha, retângulo; na v14 também anel e emanação (em volta do token). | novas: v14 | Cobre quase toda magia. | [Scene Regions](https://foundryvtt.com/article/scene-regions/) |
| Modo de área para jogador | Vem ligado para jogadores: cor do usuário, respeita parede, mostra medida e destaca as casas atingidas. | v14 | Jogador mira a bola de fogo sem ajuda. | [Scene Regions](https://foundryvtt.com/article/scene-regions/) |
| Área cortada por parede | A forma se molda às paredes que bloqueiam movimento. | v14 | Explosão não atravessa a porta. | [Scene Regions](https://foundryvtt.com/article/scene-regions/) |
| Área presa ao token | A região anda e gira com ele. | v14 | Aura que acompanha o paladino. | [Scene Regions](https://foundryvtt.com/article/scene-regions/) |
| Casa a casa, com buracos | Forma feita de casas escolhidas; a forma "buraco" tira aliados da área. | v14 (tela em 14.370) | "Bola de fogo cuidadosa". | [14.370](https://foundryvtt.com/releases/14.370), [Scene Regions](https://foundryvtt.com/article/scene-regions/) |

## 9. Dados e fórmulas

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Fórmulas completas | Ficar com maiores ou menores, rolar de novo, explodir, contar sucessos, mínimo e máximo, grupos, parênteses, funções. | antes da v11 | Serve a qualquer sistema. | [Dice](https://foundryvtt.com/article/dice/), [Modifiers](https://foundryvtt.com/article/dice-modifiers/), [Advanced](https://foundryvtt.com/article/dice-advanced/) |
| Valor da ficha na fórmula | `@atributo` puxa o número do personagem. | antes da v11 | Subiu de nível, o botão continua certo. | [Dice](https://foundryvtt.com/article/dice/) |
| Rolagem no meio do texto | `[[ ]]` rola na hora; `[[/roll ]]` vira botão. | antes da v11 | Dano da armadilha rola dentro do diário. | [Dice](https://foundryvtt.com/article/dice/) |
| Pública, mestre, às cegas, só eu | Às cegas, o jogador rola e só o mestre vê. Pode revelar depois. | antes da v11 | Mantém a dúvida em furtividade e percepção. | [Dice](https://foundryvtt.com/article/dice/) |
| Dado físico | Cada tipo de dado pode ser digital ou digitado à mão. Dado Bluetooth precisa de módulo. | v12; padrão para todos: v14 | Quem ama o dado real entra na conta automática. | [12.317](https://foundryvtt.com/releases/12.317), [12.324](https://foundryvtt.com/releases/12.324), [14.355](https://foundryvtt.com/releases/14.355) |

**Limite do Foundry:** dado 3D não é do núcleo; a página de [ajustes](https://foundryvtt.com/article/settings/) cita o módulo Dice So Nice.

## 10. Chat

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Comandos | Falar como personagem, fora dele, emote, sussurro para um ou vários. | antes da v11 | Sem procurar botão. | [Chat](https://foundryvtt.com/article/chat/) |
| Balão de fala | A frase aparece sobre o token e a câmera pode ir até ele. | antes da v11 | NPC parece falar no mapa. | [Chat](https://foundryvtt.com/article/chat/) |
| Modos para qualquer mensagem | O modo de visibilidade vale para tudo, não só dados, e ganhou "como personagem". | v14 | Um controle só. | [14.355](https://foundryvtt.com/releases/14.355), [14.366](https://foundryvtt.com/releases/14.366) |
| Caixa sempre visível e aviso | Com o painel fechado, a mensagem nova aparece por cima. | v13 | Tela cheia sem perder conversa. | [13.333](https://foundryvtt.com/releases/13.333), [13.341](https://foundryvtt.com/releases/13.341) |
| Texto rico | Formatação na caixa de escrever. | v14 | Carta e placa bonitas. | [14.352](https://foundryvtt.com/releases/14.352) |
| Exportar e destacar | Salva o registro; mensagem abre em janela própria. | antes da v11 | Resumo da sessão pronto. | [Chat](https://foundryvtt.com/article/chat/) |

## 11. Diário e editor

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Páginas de vários tipos | Texto, Markdown, HTML, imagem, PDF e vídeo no mesmo documento, com índice e categorias. | antes da v11; categorias: v13 | Um lugar para a campanha. | [Journal](https://foundryvtt.com/article/journal/) |
| Bloco secreto | Trecho que só o mestre vê, com botão de revelar. | antes da v11 | Mesma página para mestre e jogador. | [Journal](https://foundryvtt.com/article/journal/) |
| Mostrar aos jogadores | Abre a página ou imagem na tela deles. | antes da v11 | Entregar pista é um clique. | [Journal](https://foundryvtt.com/article/journal/) |
| Permissão por página | Nenhum, limitado, observador ou dono. | antes da v11 | Revela aos poucos. | [Journal](https://foundryvtt.com/article/journal/) |
| Links para tudo | Arrastar cria link para ficha, item, cena, música, macro ou título. Do link dá para arrastar o monstro ao mapa. | antes da v11 | A página vira painel da sessão. | [Journal](https://foundryvtt.com/article/journal/) |
| Conteúdo embutido | `@Embed` mostra outra página ou tabela dentro do texto. | v12 | Corrige em um lugar, muda em todos. | [12.318](https://foundryvtt.com/releases/12.318), [Journal](https://foundryvtt.com/article/journal/) |
| Escrita ao mesmo tempo | Várias pessoas editam juntas, com gravação automática. | antes da v11 | Diário do grupo durante a sessão. | [Journal](https://foundryvtt.com/article/journal/) |
| Busca no texto | Acha pelo conteúdo, não só pelo nome. | v11 | "Onde citei o barão?" | [11.299](https://foundryvtt.com/releases/11.299) |
| Editor melhor | Tamanho e cor da letra, seção que recolhe, legenda, tabelas melhores. | v14 | Documento com cara de livro. | [14.349](https://foundryvtt.com/releases/14.349), [14.352](https://foundryvtt.com/releases/14.352) |

## 12. Tabelas de sorteio e cartas

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Tabela com pesos | Faixa ou peso por resultado; botão calcula as faixas. | antes da v11 | Raridade sem conta. | [Roll Tables](https://foundryvtt.com/article/roll-tables/) |
| Tabela dentro de tabela | O resultado pode ser outra tabela, rolada sozinha. | antes da v11 | Tesouro em cascata. | [Roll Tables](https://foundryvtt.com/article/roll-tables/) |
| Sem repetir | Resultado sorteado fica travado até reiniciar. | antes da v11 | Boato único não sai duas vezes. | [Roll Tables](https://foundryvtt.com/article/roll-tables/) |
| Criar da pasta | Botão direito numa pasta vira tabela. | antes da v11 | Pasta de magias vira pergaminho aleatório. | [Roll Tables](https://foundryvtt.com/article/roll-tables/) |
| Tabela rolável no diário | Embutida na página, com botão. | v12 | Encontro aleatório na página da floresta. | [12.318](https://foundryvtt.com/releases/12.318), [Roll Tables](https://foundryvtt.com/article/roll-tables/) |
| Cartas | Baralho, mão e pilha: dar, comprar, passar, jogar, embaralhar. Carta com várias faces. | antes da v11 | Taverna e sistemas com cartas. A própria página chama o núcleo de "somewhat basic" (lido). | [Cards](https://foundryvtt.com/article/cards/) |

## 13. Som

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Listas de música | Em ordem, aleatória, tudo junto ou mesa de efeitos. Transição suave e importação da pasta. | antes da v11 | Clima e efeitos no mesmo lugar. | [Playlists](https://foundryvtt.com/article/playlists/) |
| Três volumes por pessoa | Música, ambiente e interface. | antes da v11 | Cada um ajusta sem pedir. | [Playlists](https://foundryvtt.com/article/playlists/) |
| Som por posição | Ponto com raio, volume que cai com a distância e bloqueio por parede. Pode depender da escuridão. | antes da v11 | Ouve-se a cachoeira antes de ver. | [Ambient Sound](https://foundryvtt.com/article/ambient-sound/) |
| Som abafado | Filtro diferente para som limpo e para som atrás de parede; também eco. | v12 | Briga atrás da porta soa atrás da porta. | [12.324](https://foundryvtt.com/releases/12.324) |
| Som de porta | Sons ao abrir, fechar e trancar. | v11 | Imersão barata. | [11.295](https://foundryvtt.com/releases/11.295), [11.297](https://foundryvtt.com/releases/11.297) |
| Dono da lista | Jogador pode controlar uma lista. | v12 | Bardo cuida da trilha. | [12.319](https://foundryvtt.com/releases/12.319), [12.324](https://foundryvtt.com/releases/12.324) |

## 14. Macros e atalhos

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Barra de atalhos | 10 espaços em 5 páginas por usuário, teclas de 0 a 9. | antes da v11; cadeado: v11 | Ações favoritas na mão. | [Macros](https://foundryvtt.com/article/macros/), [11.297](https://foundryvtt.com/releases/11.297) |
| Arrastar para a barra | Item, tabela, diário ou macro vira botão. | antes da v11 | Personaliza sem programar. | [Macros](https://foundryvtt.com/article/macros/) |
| Macro de chat ou script | Texto e rolagem prontos, ou código. | antes da v11 | Do simples ao avançado. | [Macros](https://foundryvtt.com/article/macros/) |
| Aprovação de script | Script de jogador comum só roda para os outros com aval do mestre. | v14 (14.371) | Segurança da mesa. | [14.371](https://foundryvtt.com/releases/14.371), [Macros](https://foundryvtt.com/article/macros/) |
| Teclas configuráveis | Tela para rever e trocar atalhos. O mouse não é configurável. | antes da v11 | Adapta a quem usa. | [Keybinds](https://foundryvtt.com/article/keybinds/), [Controls](https://foundryvtt.com/article/controls/) |

## 15. Compêndios, pastas e aventuras

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Compêndios | Bibliotecas de fichas, itens e cenas carregadas só quando abertas. | antes da v11 | Mil monstros sem pesar a mesa. | [Compendium](https://foundryvtt.com/article/compendium/) |
| Pastas nos compêndios | Pastas dentro do pacote e pastas de pacotes. | v11 | Biblioteca grande continua achável. | [11.293](https://foundryvtt.com/releases/11.293), [11.295](https://foundryvtt.com/releases/11.295) |
| Busca dentro de todos | Um campo procura no conteúdo de todos os pacotes. | v14 | Acha o monstro sem saber o livro. | [14.358](https://foundryvtt.com/releases/14.358) |
| Aventura inteira | Cenas, fichas, diário, tabelas, música e macros num pacote só, com os links funcionando. | antes da v11 | Troca e guarda campanha completa. | [Adventure](https://foundryvtt.com/article/adventure/) |
| Importar só parte | Escolhe o que entra. | v11 | Pega só o mapa e os monstros. | [11.297](https://foundryvtt.com/releases/11.297) |
| Início rápido | Aventura já na criação do mundo. | v14 | Primeira sessão em minutos. | [14.353](https://foundryvtt.com/releases/14.353) |

## 16. Usuários, permissões e presença

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Papéis e matriz de permissões | Jogador, jogador confiável, assistente e mestre, com tabela do que cada um pode. | antes da v11 | Ajudante sem dar tudo. | [Users](https://foundryvtt.com/article/users/) |
| Acesso por documento | Nenhum, limitado, observador ou dono, por pessoa e por pasta. | antes da v11 | "Limitado" mostra o NPC sem os números, se a ficha do sistema fizer isso. | [Users](https://foundryvtt.com/article/users/) |
| Pings | Ponto simples, alerta e "puxar", em que o mestre leva a vista de todos. Seta na borda se está fora da tela. | antes da v11 | "Olhem aqui" sem falar coordenada. | [Pings](https://foundryvtt.com/article/pings/) |
| Estado da conexão | Atraso ao lado do nome; indicador de ausente. | v13 / v14 | Sabe quem travou e quem saiu. | [13.332](https://foundryvtt.com/releases/13.332), [14.355](https://foundryvtt.com/releases/14.355) |
| Entrar como o jogador | Mestre abre a sessão de outro usuário. | v14 | Testa o que ele vê. | [14.356](https://foundryvtt.com/releases/14.356) |

## 17. Interface e acessibilidade

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Janelas destacáveis | Ficha ou diário vira janela de verdade, fora do mapa. Venceu a votação dos apoiadores (lido). | **v14**, não v13 | Segundo monitor de verdade. | [14.349](https://foundryvtt.com/releases/14.349), [Year in Review 2026](https://foundryvtt.com/article/year-in-review-2026/) |
| Tema claro e escuro | Segue o computador e pode mudar por janela. | v13 | Conforto à noite. | [13.334](https://foundryvtt.com/releases/13.334), [13.341](https://foundryvtt.com/releases/13.341) |
| Escala, letra e transparência | Tamanho da interface, da letra e esmaecer painéis. | v13 | Tela 4K ou vista cansada. | [13.341](https://foundryvtt.com/releases/13.341) |
| Barra lateral que fecha | Clicar na aba aberta recolhe. | v13 | Mais mapa. | [13.339](https://foundryvtt.com/releases/13.339) |
| Dica com mini-vídeo | O botão mostra um vídeo curto do uso. | v11 | Ensina na hora certa. | [11.298](https://foundryvtt.com/releases/11.298), [11.299](https://foundryvtt.com/releases/11.299) |
| Tours | Passo a passo que destaca a tela. Painel para ver, continuar e reiniciar. | antes da v11 | Jogador novo aprende sozinho. | [Tours](https://foundryvtt.com/article/tours/) |
| Modo fotossensível | Reduz clarões e pisca-pisca. | antes da v11; mais telas: v11 e v14 | Mesa segura para todos. | [11.297](https://foundryvtt.com/releases/11.297), [14.366](https://foundryvtt.com/releases/14.366) |
| Tradução por pacote | Módulos de idioma mudam a interface. | antes da v11 | Comunidade traduz. | [Modules](https://foundryvtt.com/article/modules/) |

## 18. Instalação, cópia de segurança, entrada, módulos e desempenho

| Recurso no Foundry | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Cópias e snapshots | Cópia por mundo, sistema ou módulo, ou retrato de tudo, com anotação e restauração. | v11 (11.311) | Voltar atrás em cliques. | [Backups](https://foundryvtt.com/article/backups/) |
| Cópia antes de restaurar | Guarda o estado atual antes de voltar ao antigo. | v14 | Restaurar errado tem volta. | [14.366](https://foundryvtt.com/releases/14.366) |
| Versão portátil | Roda de uma pasta ou pendrive no Windows. | v13 | Testa versão nova sem mexer na boa. | [13.340](https://foundryvtt.com/releases/13.340) |
| Entrada só pelo navegador | Jogador não instala nada; recebe um link. | antes da v11 | Convite simples. | [Hosting](https://foundryvtt.com/article/hosting/) |
| Certificado com um clique | Liga a conexão segura (Let's Encrypt). | v14 (14.369) | Libera câmera e microfone. | [14.369](https://foundryvtt.com/releases/14.369) |
| Voz e vídeo | Chamada dentro da mesa, com apertar para falar. Precisa de conexão segura. | antes da v11 | Dispensa outro programa. | [Audio/Video](https://foundryvtt.com/article/audio-video/) |
| Módulos e sistemas | Instala pela lista interna, atualiza tudo e tranca versão. Em maio de 2026: 475 sistemas e 5.338 módulos aprovados (lido). | antes da v11 | O que falta no núcleo, alguém fez. | [Modules](https://foundryvtt.com/article/modules/), [Year in Review 2026](https://foundryvtt.com/article/year-in-review-2026/) |
| Modo de desempenho | Quatro níveis, teto de quadros, resolução e opção de desligar o mapa. | antes da v11 | PC fraco também joga. | [Settings](https://foundryvtt.com/article/settings/) |
| Memória de imagens | Descarta imagens sem uso; aceita textura KTX2. | v13 | Menos queda em mapa grande. | [13.338](https://foundryvtt.com/releases/13.338) |
| Mundo abre mais rápido | No exemplo deles, de 25,3 s para 10,4 s e de 11,3 s para 5,0 s. | v14 | Sessão começa antes. | [14.358](https://foundryvtt.com/releases/14.358) |

**Limites do Foundry (lidos):**

- Para receber jogadores de fora em casa é preciso abrir porta no roteador; não achei túnel embutido ([Hosting](https://foundryvtt.com/article/hosting/)).
- Mudança de geração pede reinstalar tudo ([14.359](https://foundryvtt.com/releases/14.359)).
- A cópia não leva mídia que esteja fora das pastas dos pacotes ([Backups](https://foundryvtt.com/article/backups/)).
- Celular e tablet: os requisitos falam em tela mínima de 1366 x 768 e em uso com mouse e teclado; Safari não é aceito ([Requirements](https://foundryvtt.com/article/requirements/)).

### Só para programador (v14)

Gerador de partículas, tremor de tela e linha do tempo de efeitos existem como ferramentas de programação, com partes ainda experimentais ([14.355](https://foundryvtt.com/releases/14.355), [14.356](https://foundryvtt.com/releases/14.356)). O mestre não tem botão "explosão" no núcleo.

## 19. O que o Foundry só prometeu para a v15

Fonte: [votação da v15](https://foundryvtt.com/article/v15-patreon-vote/), aberta de 06 a 30/11/2026.

- **Compromissos da equipe:** revisão da experiência de uso, base para celular (diário e biblioteca como segunda tela), névoa manual, tradução de compêndios, desempenho.
- **Opções em votação:** etiquetas e busca de arte; ambiente com clima, som e dia e noite; desenho com pincéis; visão melhor; objetos interativos (alavancas, baús); tipos de cena (mapa regional, vinheta, paralaxe); regiões com efeitos especiais; som de passos do token.

**Inferência:** essa lista mostra lacunas do núcleo hoje. É onde outro programa pode passar na frente: objetos interativos, clima com dia e noite, pincéis, som de passos e celular.

## 20. Não confirmado

| Assunto | Situação |
|---|---|
| Sorteio de imagem e mistura entre peças do mapa | Não achei no núcleo. Só o sorteio de imagem do **token** foi confirmado. |
| Achar caminho sozinho em volta das paredes | As notas da v13 falam da ideia e há função para programador. Não confirmei botão para o usuário. |
| Botão de iniciativa em grupo | O suporte interno existe (13.337). A página de combate não mostra tela para isso. |
| Colar objetos de uma cena em outra | Copiar e colar está confirmado; atravessar cenas não estava escrito no que li. |
| "Seguir a câmera do mestre" o tempo todo | Só achei o ping que puxa a vista uma vez. |
| Vencedor da votação e data da v15 | Não encontrei. |
| Versão de estreia do que é anterior à v11 | Não pesquisei nota por nota. |
