# Foundry VTT: módulos, mapas bonitos e reclamações

Pesquisa na internet, só leitura, feita em 22/12/2026.

Como ler as marcas:
- **[li]**: abri a página e o texto está lá.
- **[busca]**: só vi o trecho que o buscador mostrou, não abri a página.
- **[inferência]**: conclusão minha.
- Quando não há marca ao lado do link, é [li].

---

## 0. O tamanho da dependência de módulos

Fonte: [balanço oficial do Foundry, maio/2026](https://foundryvtt.com/article/year-in-review-2026/). Conta só quem aceitou mandar estatística anônima.

- O usuário do meio da lista tem **19 módulos** instalados. A média é 34 e o recorde é 2.383.
- Existem 5.338 módulos aprovados, 38% a mais que no ano anterior.
- 73% dos mestres rodam o jogo no próprio computador, pelo app de mesa.
- Versões em uso: v13 com 63%, v12 com 19%, v14 com 13%, v11 com 5%.

Módulos mais instalados (% dos mundos medidos no balanço):

| # | Módulo | % |
|---|---|---|
| 1 | libWrapper (biblioteca técnica) | 68,9 |
| 2 | socketlib (biblioteca técnica) | 58,8 |
| 3 | Dice So Nice | 55,2 |
| 4 | Dice Tray | 42,1 |
| 5 | Sequencer | 33,1 |
| 6 | Monk's Active Tile Triggers | 31,8 |
| 7 | FXMaster | 29,1 |
| 8 | Tokenizer | 28,3 |
| 9 | TheRipper93 Module Hub | 26,9 |
| 10 | Wall Height | 26,9 |
| 11 | Dynamic Active Effects | 25,6 |
| 12 | Token Action HUD Core | 24,7 |
| 13 | Automated Animations | 24,5 |
| 14 | Levels | 23,6 |
| 15 | lib-ColorSettings (biblioteca técnica) | 23,4 |
| 16 | DDB-Importer | 22,9 |
| 17 | JB2A | 22,3 |
| 18 | PopOut! | 21,2 |
| 19 | Token Magic FX | 21,2 |
| 20 | Midi QoL | 20,8 |
| 21 | Carousel Combat Tracker | 20,4 |
| 22 | Universal Battlemap Importer | 19,1 |
| 23 | Simple Calendar | 18,9 |
| 24 | Monk's TokenBar | 18,1 |
| 25 | Better Roofs | 17,2 |
| 26 | Quick Insert | 16,9 |
| 27 | Token Attacher | 16,6 |
| 28 | Settings Extender | 16,0 |
| 29 | Item Piles | 16,0 |
| 30 | Torch | 15,6 |

---

## A. Módulos, por assunto

"v14" quer dizer que a página diz "verificado" na versão atual do Foundry.

### A1. Sombra (prioridade do dono)

- **[Token Elevation Shadows](https://foundryvtt.com/packages/token-elevation-shadows)**: sombra da ficha conforme a altura e a posição do **sol** (direção e altura no céu). Acompanha o relógio do jogo, some à noite, enfraquece dentro de casa. Quando a ficha voa, a arte sobe e a base, o nome e a barra ficam no chão. O autor diz que não projeta sombra a partir de cada tocha porque é pesado demais.
- **[Sprite Shadows](https://foundryvtt.com/packages/sprite-shadows)**: sombra para ficha e para objeto. Dois modos: mancha oval no chão, ou a própria silhueta da imagem inclinada. v14.
- **[Scene Elevation Region](https://foundryvtt.com/packages/scene-elevation-region)**: faz um pedaço do mapa parecer mais alto, com força de sombra, **textura de transição na borda** e leve movimento de profundidade. v14.
- **[Map Shine Advanced](https://foundryvtt.com/packages/map-shine-advanced)**: troca o desenhista da tela por um com aparência de cinema. Tem sombra longa de prédio, sombra de telhado, sombra de nuvem passando, **luz de janela caindo no chão da sala**, brilho em piso molhado, poeira no ar, copa de árvore balançando. O autor do mapa pinta máscaras em preto e branco dizendo onde cada efeito aparece. Gratuito, v14, ainda na versão 0.12.
- **[Elevated Vision](https://foundryvtt.com/packages/elevatedvision)**: calculava sombra de parede pela altura da luz. **Morto**, parado há quase 3 anos. É um vazio que ninguém preencheu direito. [inferência]
- "Tile Shadows": não achei módulo com esse nome. O mais próximo é o Sprite Shadows.

### A2. Bordas vivas e pintura de terreno (prioridade)

- **[Baileywiki Mass Edit](https://foundryvtt.com/packages/multi-token-edit)**: edita muitos objetos juntos, guarda modelos prontos, **pinta com pincel** e sorteia valores (giro, tamanho, cor). v14. [Explicação dos modelos](https://github.com/Aedif/multi-token-edit/wiki/Presets).
- **[FA Nexus](https://foundryvtt.com/packages/fa-nexus)** [busca]: pinta textura com máscara, mistura de camadas, trilhas e construções dentro do Foundry. A versão de maio/2026 trouxe um modo "só sombra", que não consegui entender como funciona. Textura, trilha e construção são pagas.
- **[Tile FX Painter](https://foundryvtt.com/packages/tile-fx-painter)**: pinta uma área e ela ganha efeito animado: água **com espuma na margem**, lava, gelo com névoa na borda, metal, brilho. v14, muito novo (versão 0.2).
- **[Terrain Mapper](https://foundryvtt.com/packages/terrainmapper)**: área vira platô, rampa ou escada, e a ficha muda de altura sozinha. Preenche o espaço fechado por paredes. v14.
- Não achei módulo que faça **borda viva automática** entre dois terrenos ou no pé da parede. É uma chance clara para o Labirinto. [inferência a partir da busca, não prova de que não existe]

### A3. Luz (prioridade)

O que o [próprio Foundry já faz](https://foundryvtt.com/article/lighting/): luz clara e fraca, cone, cor, força, luz que só acende à noite, fonte de escuridão, passagem animada do dia para a noite, animações (tocha, pulso, névoa, vórtice). Não encontrei nesse artigo sombra projetada por móvel ou ficha: a luz é cortada pela parede. [a segunda frase é inferência]

- **[FXMaster](https://foundryvtt.com/packages/fxmaster)**: clima, partículas, bichos e filtros de cor. Versão paga tem vaga-lumes, vento, areia, luz do sol. v14.
- **[Token Magic FX](https://foundryvtt.com/packages/tokenmagic)**: brilho, contorno, névoa e distorção em ficha, objeto ou área. v14.
- **[Limits](https://foundryvtt.com/packages/limits)**: nevoeiro ou fumaça que limita até onde se vê, a luz chega ou o som vai. v14.
- **[Better Roofs](https://foundryvtt.com/packages/betterroofs)**: melhora o comportamento dos telhados. v14.
- **[Perfect Vision](https://foundryvtt.com/packages/perfect-vision)**: **morto**, parou na v10.

### A4. Mobiliar e montar cena (prioridade)

- **[Baileywiki Maps](https://foundryvtt.com/packages/baileywiki-maps/)**: mais de 20 mil peças e 3 mil **conjuntos prontos** (prédio, acampamento, armadilha), dezenas de pincéis (árvore, entulho, baú, barril) e peças que **geram a cena sozinhas** (vila, doca, caverna, mata). Para assinantes.
- **[Augur: Instant Dungeons](https://foundryvtt.com/packages/instant-dungeons)**: gera masmorra com paredes e portas em segundos e tem a opção **"Populate Rooms"**, que põe uma primeira leva de móveis; tudo continua editável. Pago, v14.
- **[Dungeon Draw](https://foundryvtt.com/packages/dungeon-draw)**: desenha masmorra dentro do Foundry, com temas e paredes automáticas. v14.
- **[Universal Battlemap Importer](https://foundryvtt.com/packages/dd-import)**: traz mapa do Dungeondraft, DungeonFog, Inkarnate e outros já com paredes, luzes, janelas e andares. v14.
- **[Token Attacher](https://foundryvtt.com/packages/token-attacher)**: prende qualquer coisa à ficha (carroça com lanterna, navio com paredes). Parado na v13. O Mass Edit também prende objetos.
- **[Filroden's World Map Builder](https://foundryvtt.com/packages/filrodens-world-map-builder)**: gera o mundo inteiro a partir de um número: clima, rios, cidades, reinos, estradas e história por eras. v14.

### A5. Magia, animação e dados

- **[Dice So Nice](https://foundryvtt.com/packages/dice-so-nice)**: dados 3D com física e temas. É o módulo não técnico mais instalado. v14.
- **[Sequencer](https://foundryvtt.com/packages/sequencer)**: toca efeitos e sons em ordem, presos à ficha. v14.
- **[JB2A](https://foundryvtt.com/packages/JB2A_DnD5e)**: biblioteca de animações de magia e golpe. A parte grátis tem menos cores; a completa é por assinatura. v14.
- **[Automated Animations](https://foundryvtt.com/packages/autoanimations)**: liga a animação ao ataque ou magia sem programar. v14.
- **[Splatter](https://foundryvtt.com/packages/splatter)**: sangue no chão conforme o dano. v14.
- **[Isometric Perspective](https://foundryvtt.com/packages/isometric-perspective)** e **[3D Canvas](https://foundryvtt.com/packages/levels-3d-preview)** (pago): mudam a mesa para vista inclinada ou 3D. v14.

### A6. Mapa que reage e exploração

- **[Monk's Active Tile Triggers](https://foundryvtt.com/packages/monks-active-tiles)**: pisou aqui, acontece aquilo: teleporta, abre porta, toca som, mostra ou esconde, muda parede, rola tabela, chance em %. v14.
- **[Tagger](https://foundryvtt.com/packages/tagger)**: etiqueta em objetos, para os gatilhos acharem. v14.
- **[Smart Doors](https://foundryvtt.com/packages/smart-doors)**: portas sincronizadas, aviso de porta trancada. v14.
- **[Patrol](https://foundryvtt.com/packages/patrol)**: NPC anda em ronda sozinho. v14.
- **[Dynamic Soundscapes](https://foundryvtt.com/packages/dynamic-soundscapes)**: som em camadas, ambiente mais ruídos sorteados. Pago, v14.
- **[Item Piles](https://foundryvtt.com/packages/item-piles)**: saque no chão, baú que muda de imagem, loja, troca entre jogadores. v14.

### A7. Combate, tempo e história

- **[Carousel Combat Tracker](https://foundryvtt.com/packages/combat-tracker-dock)**: fila de iniciativa com retratos no topo. O antigo Combat Carousel foi abandonado.
- **[Monk's Combat Details](https://foundryvtt.com/packages/monks-combat-details)**: aviso com som de "sua vez" e "você é o próximo". v14.
- **[Token Action HUD](https://foundryvtt.com/packages/token-action-hud-core)**: barra de ações da ficha selecionada, sem abrir a folha. v14.
- **[Simple Calendar Reborn](https://foundryvtt.com/packages/foundryvtt-simple-calendar-reborn)**: calendário com estações, luas e nascer do sol. v14.
- **[Theatre Inserts](https://foundryvtt.com/packages/theatre)**: retratos falando, estilo visual novel. v14.
- **[Polyglot](https://foundryvtt.com/packages/polyglot)**: embaralha o texto para quem não fala o idioma. v14.
- **[Tokenizer](https://foundryvtt.com/packages/vtta-tokenizer)**: monta a ficha em camadas, com moldura. v14.
- **[Performance Optimizer](https://foundryvtt.com/packages/performance-optimizer)**: perfis baixo, médio e alto por jogador; avisa quem está travando.

### A8. O que morreu ou foi absorvido

| Módulo | Situação |
|---|---|
| [Levels](https://foundryvtt.com/packages/levels) | Encerrado. A página manda usar os andares nativos da v14 |
| [Wall Height](https://foundryvtt.com/packages/wall-height) | Encerrado, mesma mensagem. Herdeiros: [WAVES](https://foundryvtt.com/packages/waves) (altura de parede, cobertura, espiar; ainda em desenvolvimento) e [Nik's Wall Height](https://foundryvtt.com/packages/niks-wall-height) [busca] |
| [PopOut!](https://foundryvtt.com/packages/popout) | Absorvido: a v14 tem janela destacável de fábrica |
| [Drag Ruler](https://foundryvtt.com/packages/drag-ruler) | Parado na v12; a régua ao arrastar é do núcleo |
| [Simple Calendar](https://foundryvtt.com/packages/foundryvtt-simple-calendar) | Parado há 2 anos e meio; usar o Reborn |
| [Perfect Vision](https://foundryvtt.com/packages/perfect-vision) | Morto (v10) |
| [Elevated Vision](https://foundryvtt.com/packages/elevatedvision) | Morto (v11) |
| [Elevation Ruler](https://foundryvtt.com/packages/elevationruler), [Forien's Quest Log](https://foundryvtt.com/packages/forien-quest-log), [Token Attacher](https://foundryvtt.com/packages/token-attacher) | Só até a v13 |

A [v14](https://foundryvtt.com/releases/14.359) trouxe de fábrica: andares, janelas destacáveis, edição em massa de objetos, gerador de partículas, névoa compartilhada, transições de cena e tremor de tela.

---

## B. Como se faz mapa bonito

### B1. Sombra

1. **Um sol só para o mapa inteiro.** O complemento [Dropshadower do Dungeondraft](https://dungeondraft-encyclopaedia.gitbook.io/guide/custom-assets-and-mods/some-useful-mods/dropshadower) faz isso arrastando um sol: direção, distância, transparência e desfoque. O guia o chama de um dos recursos mais pedidos.
2. **Comprimento por altura da peça.** O [DungeonFog](https://dungeonfog.com/news/new-update-dynamic-lighting) deixa cada peça ter seu comprimento de sombra: banco curto, coluna longa.
3. **A sombra acaba.** No DungeonFog a sombra do móvel sob uma tocha tem fim, em vez de ser um corte preto infinito. O guia do [Dungeondraft](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/objects-tab/objects-tool) critica o contrário: lá o objeto que barra luz escurece a si mesmo.
4. **Escurecer o contato.** Faixa fina e macia no pé da parede e do móvel. Parede sem sombra parece flutuar ([fórum ProFantasy](https://forum.profantasy.com/discussion/comment/86862)) [busca].
5. **Sombra calculada, não pintada.** No [Canvas of Kings](https://steamcommunity.com/app/2498570/discussions/0/4327475059404567235) o autor diz que as sombras são dinâmicas e ninguém precisa pintá-las. A qualidade é configurável.

### B2. Bordas vivas

1. **Mistura quebrada, não degradê.** O [pincel de terreno do Dungeondraft](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/terrain-tab/terrain-brush) mistura até 8 texturas com borda irregular. Dica do guia: pincel grande com força baixa.
2. **Borda própria do material.** No [Material Brush](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/terrain-tab/material-brush) a borda aparece ao soltar o clique e se refaz ao somar área.
3. **Terra no meio.** Entre capim e cascalho vai uma faixa de terra um pouco mais larga que a trilha: capim, terra, cascalho ([ProFantasy](https://forum.profantasy.com/discussion/comment/86862)) [busca]. Erro clássico contado por quem perguntou: só desvanecer a borda faz o capim parecer um lago [li].
4. **Mato só em alguns trechos.** Arbusto e flor em partes da borda, nunca nela toda (mesma conversa) [busca].
5. **Espalhar com sorteio.** O [Scatter do Dungeondraft](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/objects-tab/scatter-tool) sorteia peça, giro, tamanho, cor e distância.
6. **Espalhar com respeito.** No [Canvas of Kings](https://store.steampowered.com/app/2498570/) a floresta se preenche sozinha e não põe árvore na estrada nem na água. Tem decoração de beira de estrada e tipo de borda por campo.
7. **Água rasa na margem.** O [Water Brush](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/terrain-tab/water-brush) usa cor clara na beira e escura no meio, com distância de mistura. Dica: raso transparente e sem linha de borda dá margem suave.
8. **Pontas que somem.** A [ferramenta de trilha](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/terrain-tab/path-tool) tem ponta que desvanece ou afina.

### B3. Luz

1. **Tinta geral mais luz local.** O [Dungeondraft](https://dungeondraft-encyclopaedia.gitbook.io/guide/all-the-tools/effects-tab/light-tool) tinge o mapa todo (azul claro para noite) e põe luzes coloridas por cima.
2. **Luz ambiente por sala**, cone, vidro que deixa passar e luz só de clima, sem sombra ([DungeonFog](https://dungeonfog.com/support/tutorials/lighting)).
3. **Quem recebe luz.** No DungeonFog cada peça escolhe se recebe luz e sombra dos outros.
4. **Luz de janela no chão** e poeira no facho ([Map Shine Advanced](https://foundryvtt.com/packages/map-shine-advanced)).
5. **Tochas em simetria, espaçadas**, nunca uma ao lado da outra (notas do Dungeon Alchemist) [busca].

### B4. Mobiliar

1. **Tema, desenho da sala, pronto.** O [Dungeon Alchemist](https://store.steampowered.com/app/1588530/) põe piso, parede, porta, móveis e luz conforme o tema. Um botão sorteia de novo; dá para trocar o tema da sala pronta. São mais de 6.000 objetos. É por regras, sem IA generativa.
2. **Regras de posição** ([exemplo de gerador](https://www.nullpointer.co.uk/procjam-25-diary-p3-bells-and-whistles.html)): armário encostado na parede, nada na frente da porta, uma casa livre em volta, regra própria por tipo de sala (carteiras em fila). Tirar algumas peças de propósito dá cara de ruína.
3. **Coisas em cima das coisas.** Mesa e altar já vêm com objetos em cima (notas do Dungeon Alchemist) [busca].
4. **Variantes e cor** num painel, conta-gotas de peça, arrastar para fazer fila ou grade, criar pincel com o que está selecionado, **salvar conjuntos** ([atualização de 08/12/2026](https://store.steampowered.com/feeds/news/app/1588530/)).
5. **Cada cópia sai diferente** e peça sobre peça anda junto (Canvas of Kings).
6. **Pacotes por tema** ([Inkarnate](https://inkarnate.com/updates)): mercado com tendas inteiras e rasgadas, esgoto com lodo e plantas; mais 9 mapas modelo.

### B5. Composição

[2-Minute Tabletop](https://2minutetabletop.com/how-to-design-draw-battle-maps/):
- Linha grossa só no que importa (parede, desnível); linha fina para textura e enfeite.
- Não cobrir o mapa com detalhe por igual: juntar em manchas grande, média e pequena.
- O ponto central da cena ganha o maior detalhe.
- Cada casa deve ter um terreno dominante, para o jogador entender.

---

## C. Reclamações sobre o Foundry

1. **Quebra a cada versão.** Jogador em 2026: a API instável e "how things break for weeks or months at a time every year is its single biggest downside" ([fórum Paizo](https://paizo.com/threads/rzs84nph)). A própria [nota da v14](https://foundryvtt.com/releases/14.359) pede cópia de segurança e avisa que os módulos demoram. No balanço de maio, só 13% estavam na v14.
   Chance: tudo de fábrica, atualiza junto, mapa antigo sempre abre.
2. **Difícil para o mestre.** "I bought it, I studied it, I watched Youtube videos, and I still can't wrap my head around it" ([EN World](https://www.enworld.org/goto/post?id=9589234)). "Learning curve for DMs is significant", de quem deu 8,5/10 ([EN World](https://www.enworld.org/goto/post?id=9728249)).
   Chance: a primeira cena bonita em minutos.
3. **Depende de módulos, e módulo morre.** Mediana de 19 instalados; a tabela A8 mostra os abandonados.
   Chance: um programa só.
4. **Conexão e hospedagem.** "Self-hosting can be unreliable", e hospedagem paga traz a mensalidade de volta ([EN World](https://www.enworld.org/goto/post?id=9728249)). O Foundry admite o atrito com certificado no [balanço](https://foundryvtt.com/article/year-in-review-2026/). [The Forge](https://forge-vtt.com/plans) a partir de cerca de US$ 4 a 4,50 por mês [busca, valores divergentes].
   Chance: link que abre no navegador sem mexer no roteador.
5. **Celular não é suportado.** Resposta do suporte e módulo de celular "still not very usable" ([Paizo](https://paizo.com/threads/rzs43r45), [EN World](https://www.enworld.org/posts/9914797/)).
   Chance real, mas o dono pode ter outra prioridade.
6. **Pesa em PC fraco.** Um hospedador resume: o jogo vai na velocidade do jogador mais lento, e mais módulos são mais peso ([foundryserver](https://foundryserver.com/perf)).
   Chance: qualidade de sombra e luz ajustada por jogador.
7. **Conteúdo caro.** Kingmaker a US$ 115 foi chamado de "outrageously expensive"; outros defendem o valor ([EN World](https://www.enworld.org/goto/post?id=9589234)). Muita arte boa fica atrás de assinatura.
8. **Informação espalhada no Discord** ([Paizo](https://paizo.com/threads/rzs84nph)).

Para ser justo, os mesmos lugares elogiam: compra única, muita automação, mapa grande melhor que no Roll20, fácil para o jogador depois de montado.

---

## D. O que eu levaria primeiro [inferência]

Nas quatro prioridades, o que mais aparece e o Foundry não entrega pronto:
1. Sombra única de sol, com comprimento por altura da peça e contato no pé.
2. Borda viva automática: faixa de terra, contorno quebrado, pedra e mato sorteados em alguns trechos.
3. Luz de janela no chão, ambiente por sala, sombra de tocha com fim.
4. Mobiliar por tema com "sortear de novo", objetos sobre mesas e conjuntos salvos.

Não comparei com o que o Labirinto já faz; essa conferência é de outra frente.

## E. O que não consegui confirmar

- Reddit: não permite leitura automática. Nada aqui depende só dele.
- FA Nexus: o site do autor recusou a leitura; só trechos de busca. MapForge: a página não abriu.
- Inkarnate: não confirmei como faz sombra nem borda.
- Dungeon Alchemist: parte das notas de versão só em trecho de busca.
- Fora dos 30 primeiros, não há número de instalação.
- As opiniões da parte C são de pessoas em fóruns, não uma pesquisa com amostra.
