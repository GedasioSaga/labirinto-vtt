# O que falta para passar o Foundry: lista de escolha

Feita em 22/12/2026, a pedido do dono: "Faça uma pesquisa o que o foundry é melhor que o nosso, porque quero tudo, me traga, ae vou escolher as features". Os números são para ele escolher.

**Fontes:** 3 pesquisas na internet e 2 leituras do nosso código, todas nesta pasta (`pesquisa/`). O Foundry comparado é a 14.371, de 26/11/2026. Ninguém abriu o Foundry: vale o que a documentação, as notas de versão e as páginas dos módulos dizem. Do nosso lado, "falta" quer dizer que a busca no código não achou.

**Tamanho** (julgamento do Claude): P = pequeno, M = médio, G = grande. **Fila** = já pedido pelo dono em 17/12.

## As 4 prioridades do dono (já escolhidas em 22/12)

Regra: o traço continua o atual (Meio-Termo), sem estilo novo nem contorno preto. Todo efeito nasce com liga/desliga e força.

### Sombras
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 1 | Faixa escura, macia e irregular no pé da parede e do móvel | uns 4 px numa casa de 64 (`pixi/paredeEmPecas.ts:56`) | P |
| 2 | Um sol só para o mapa: direção, comprimento e desfoque, que mudam com a hora | direção fixa; só a força muda (`lib/sombra.ts:23,33`) | M |
| 3 | Altura por objeto: banco faz sombra curta, coluna e parede fazem longa | falta | M |
| 4 | Sombra da ficha | falta | P |
| 5 | Sombra que nasce da tocha, com fim | falta; o núcleo do Foundry também não tem | G |

### Bordas vivas
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 6 | Capim, pedra e folha sorteados na beira da trilha e do rio, em trechos e nunca em cima da estrada | beira ondulada; tufos pintados no rio (`lib/terrenoDoChao.ts`, `pixi/agua/shaderDaAgua.ts:456`) | M |
| 7 | Pé da parede vestido: mato por fora; sujeira, teia e entulho por dentro | falta | M |
| 8 | Encontro de dois chãos quebrado, com faixa de terra no meio | borda esfumada (`lib/planoDasTexturas.ts:57`) | M |
| 9 | Margem com água clara e rasa, e pedras | parcial | M |

### Luz
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 10 | Luz que realça a cor do chão e brilho em volta da chama | multiplica: nunca passa da cor do dia e acinzenta (`pixi/mapaDeLuz.ts:554`) | M |
| 11 | Raio claro e raio fraco, cone e giro | um raio só, redondo; cone só no farol | M |
| 12 | Mais animações de luz e luz que pulsa com a música (Fila, 10) | 4 animações; o Foundry tem 20 | M |
| 13 | Claro da janela no chão; anoitecer suave na frente de todos | falta (só o carimbo de clarão; três períodos sem passagem) | M |
| 14 | Escuridão mágica, que uma ficha pode carregar | só cena ou sala escura | M |

### Mobiliar
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 15 | Coisas em cima das coisas: mesa posta, estante cheia, bancada usada | em parte dos cômodos (taverna, quarto, cozinha, loja, sala) | M |
| 16 | Mais peças de verdade: cantos com caixas, tapetes, enfeites | teto de 40 peças, padrão 24 (`regras/interior/limites.ts:11`) | P |
| 17 | Arrumação de referência em todos os modelos | 8 cômodos; o resto é sorteio peça a peça | G |
| 18 | Salvar um conjunto de peças e usar como pincel | grupo só dentro do mapa | M |
| 19 | Estado da sala: arrumada, abandonada, saqueada, queimada | falta | M |

## O que o Foundry tem e nós não

### Mapa e visão
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 20 | Telhado e copa de árvore que abrem só onde a ficha olha | telhado some inteiro; copa não abre | M |
| 21 | Área que age sozinha quando alguém entra ou sai: abre porta, fecha, teleporta, escurece, atrasa | a área só avisa o mestre; os 13 efeitos da automação já existem nas alavancas | M |
| 22 | Altura da ficha e jeito de andar: andar, nadar, voar, escalar (Fila, 5) | falta | G |
| 23 | Modos de visão: enxergar no escuro, sentir atrás da parede, ver invisível | 1 casa fixa no escuro; cegueira | M |
| 24 | Janela por distância: de perto vê, de longe não | janela sempre deixa ver | P |
| 25 | Névoa dividida com quem faltou e botão de reiniciar a névoa | por jogador; reiniciar só na janela de teste | P |
| 26 | Editar vários objetos de uma vez: cor, tamanho, cadeado (Fila, 11) | mover, alinhar, ocultar, camada | M |
| 27 | Trazer mapa pronto de outros programas já com paredes e luzes (módulo) | só imagem de fundo | M |
| 28 | Masmorra gerada já mobiliada (módulo pago) | falta; o Mobiliar já é meio caminho | G |
| 29 | Vídeo como peça do mapa | só em cutscene e chat | P |

### Ficha e combate
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 30 | Régua ao arrastar com custo do terreno e paradas marcadas | só a distância | M |
| 31 | Efeito que muda a ficha e acaba sozinho: cego vê menos, encolher diminui, tocha acende (Fila, 7) | parcial | M |
| 32 | Áreas com furos e casas escolhidas a dedo, presas à ficha, fora da batalha também (Fila, 8) | só na batalha, sem furos | M |
| 33 | Moldura desenhada na ficha, com o personagem saindo do anel | aro de cor, foto cortada em círculo | M |
| 34 | Segunda barra e ajuste rápido de "+5" ou "-5" na ficha | uma barra | P |
| 35 | Efeito do golpe no mapa: flecha, bola de fogo, corte (módulos) | Kirin, canhão e aberturas; sem projétil por arma | G |

### Mesa e campanha
| Nº | Recurso | Nosso hoje | Tam. |
|---|---|---|---|
| 36 | Puxar a tela de todos para um ponto | falta | P |
| 37 | Mapa, ficha ou chat em janela própria no segundo monitor (Fila, 14) | batalha, sons, prelúdio, visão do jogador e TV | M |
| 38 | Conexão de cada jogador na lista do mestre (Fila, 13) | falta | P |
| 39 | Fila de música que toca a próxima sozinha | repetição, até 3 ao mesmo tempo | P |
| 40 | Tabelas de sorteio: nome, tesouro, encontro | falta | M |
| 41 | Rolagem com vários dados juntos, jogador rolando escondido só para o mestre, sussurro e falar como NPC no chat | parcial | M |
| 42 | PDF nos documentos | falta | M |
| 43 | Baralho e cartas | falta | M |
| 44 | Calendário com meses, luas e estações, que muda a luz | dia e 4 apitos; sem meses | M |
| 45 | Barra de atalhos do mestre, arrastando qualquer coisa | falta | M |
| 46 | Campanha inteira num arquivo só, para guardar ou levar | um mapa por vez, em pasta | M |
| 47 | Módulos de terceiros | falta; **não recomendado**: é a origem da maior reclamação do Foundry | G |

## Onde já estamos na frente
Celular do jogador, entrar pela internet sem mexer no roteador e dado 3D de fábrica; puzzles e fechaduras; população de cidade e rotina de NPC; interiores prontos; minijogos em grupo; construtor e balanceador de habilidades; site do Lobby entre sessões; névoa pintada à mão, vários climas juntos e alavanca clicável, que no Foundry são só promessa ou opção de votação da v15.

## Ordem recomendada
1. **Pacote Beleza:** protótipo de 1, 2, 3 e 10; depois 6 e 7; depois 15 e 16. O resto das 4 prioridades vem em seguida, com 5 e 17 por último (os maiores).
2. **Mapa que age e jogo:** 21, 30, 31 e 32.
3. **Pequenos que o grupo sente logo:** 25, 36, 38 e 39.
