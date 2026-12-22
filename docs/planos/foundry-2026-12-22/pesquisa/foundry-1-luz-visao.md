# Foundry VTT (núcleo, sem módulos): luz, sombra, visão, névoa, paredes, regiões, andares e efeitos

Pesquisa de 22/12/2026. Só páginas públicas do foundryvtt.com.

**Como ler.** As colunas "O que faz" e "Desde" vêm da fonte ligada na linha. Onde aparece **[inferência]**, a conclusão é minha. A coluna "Por que é bom" é sempre leitura minha, salvo quando cito a fonte.
"Antes da v11" quer dizer que já existia e não achei a versão exata.

## 1. Versão atual

- **Estável atual: v14, compilação 14.371, de 26/11/2026** ([lista de versões](https://foundryvtt.com/releases/)). A primeira estável da v14 foi a 14.359, de 01/04/2026.
- **A v15 ainda não saiu.** Na 14.371 eles dizem que atrasaram o começo da v15 para cuidar de segurança ([14.371](https://foundryvtt.com/releases/14.371)). Não há nenhuma compilação 15.x na lista.

| Versão | 1ª estável | O que trouxe nesta área |
|---|---|---|
| v9 | não conferi a data | Luz adaptativa (cores se misturam sem lavar o mapa), motor novo de visão, 5 animações de luz, modo de desempenho ([9.238](https://foundryvtt.com/releases/9.238)) |
| v10 | 31/08/2022 | Modos de visão e de detecção, telhado que abre pela visão, imagem e cores da névoa, tocha refeita ([10.283](https://foundryvtt.com/releases/10.283)) |
| v11 | 24/05/2023 | Paredes por distância (janela), sons de porta, clima por shader, névoa mais rápida ([11.299](https://foundryvtt.com/releases/11.299)) |
| v12 | 22/05/2024 | Regiões de cena, escuridão de verdade, ambiência de cor dia/noite, elevação nas peças, som abafado por parede ([12.324](https://foundryvtt.com/releases/12.324)) |
| v13 | 27/04/2025 | Portas animadas, prioridade luz x escuridão, token que emite escuridão, luz que reage ao som, custo de movimento por região ([13.341](https://foundryvtt.com/releases/13.341)) |
| v14 | 01/04/2026 | Andares na mesma cena, superfícies, névoa compartilhada, transições de cena, regiões presas ao token, tremor de tela, partículas ([14.359](https://foundryvtt.com/releases/14.359)) |

## 2. Luz ambiente

Fonte principal: [Lighting](https://foundryvtt.com/article/lighting/).

| Recurso | O que faz e o que o mestre mexe | Desde | Por que é bom |
|---|---|---|---|
| Criar luz arrastando | Clica e arrasta; metade do raio vira luz clara e metade fraca. Botão direito liga e desliga. Shift + roda gira. | antes da v11 | Cria uma tocha em 1 gesto |
| Raio claro e raio fraco | Dois raios em unidades da grade; qualquer um pode ser 0 | antes da v11 | A regra do jogo (claro/fraco) sai da própria luz |
| Ângulo e rotação | Ângulo de emissão até 360 graus e rotação | antes da v11 | Lanterna, farol, luz de janela |
| Cor e intensidade da cor | Cor livre; intensidade padrão 0,5; 0 = sem cor | antes da v11 | Clima sem mudar o alcance |
| Faixa de escuridão | Só acende entre um mínimo e um máximo de escuridão da cena | antes da v11 | Postes e velas acendem sozinhos à noite |
| Limitada por paredes | Liga/desliga o corte da luz pelas paredes | antes da v11 | Luz mágica pode atravessar |
| Fornece visão | Os tokens controlados passam a enxergar o que está nessa luz | antes da v11 | Câmera, farol, cristal de vigia |
| Luminosidade | Padrão 0,5; mínimo 0. Para escurecer, usa-se fonte de escuridão | antes da v11; na v12 a caixa de escuridão tomou o lugar do truque do valor negativo | Brilho separado da cor |
| Atenuação | Suavidade da passagem claro, fraco, escuro: 1 = bem gradual, 0 = borda dura | barra na [v10](https://foundryvtt.com/releases/10.260); antes era caixa "Gradual Illumination" | Tira a cara de "disco recortado" |
| Saturação, contraste e sombras do fundo | Mudam o desenho **debaixo** da luz; -1 de saturação deixa preto e branco; "sombras" escurece primeiro as partes escuras | v9 em diante **[inferência]** | A luz realça a arte em vez de só clarear |
| Técnica de coloração | 11 no artigo: Legacy, Adaptive Luminance (padrão), Internal/External Halo, Color Burn, Internal/External Burn, Low/High/Invert Absorption, Natural Light. Mais 2 na v14: Adaptive Attenuation e Natural Attenuation | v9; as 2 últimas na [14.349](https://foundryvtt.com/releases/14.349) | É o que faz a luz "grudar" no piso |
| Prioridade | Quando luz e escuridão se cruzam, ganha a maior; empate dá escuridão | [v13](https://foundryvtt.com/releases/13.341) | Resolve "a magia de luz vence a escuridão?" |
| Elevação da luz | Luz acima do telhado não ilumina embaixo dele | [v12](https://foundryvtt.com/releases/12.316) | Lua no telhado, sala escura |
| Prévia ao vivo, seleção em grupo, rótulo do raio | A luz muda na tela enquanto o mestre mexe; dá para mover e copiar várias | [14.354](https://foundryvtt.com/releases/14.354) | Afinação sem abre e fecha |
| Token com luz | Mesmos controles, presos ao token | antes da v11 | Tocha na mão |
| Efeito ativo que muda a luz do token | Um efeito com prazo pode ligar luz, visão, imagem | [v14](https://foundryvtt.com/releases/14.353) | Tocha que apaga quando o efeito acaba |

### Animações da luz

Controles: tipo, velocidade (0 = parada, mas com o visual), inverter sentido, intensidade.

| Grupo | Animações | Origem |
|---|---|---|
| Fogo e lâmpada | Torch (refeita na v10), Flickering Light, Pulse, Sunburst | [artigo](https://foundryvtt.com/article/lighting/), [10.260](https://foundryvtt.com/releases/10.260) |
| Magia | Bewitching Wave, Pulsing Wave, Fairy Light, Ghostly Light, Mysterious Emanation, Vortex, Swirling Fog | artigo |
| Barreira | Energy Field, Hexa Dome, Light Dome | artigo |
| Cor | Chroma, Radial Rainbow, Swirling Rainbow | artigo |
| Alarme | Siren, Revolving | [11.297](https://foundryvtt.com/releases/11.297) |
| Som | Sound-Reactive Pulse: pulsa com o áudio do jogo; pode seguir só grave, médio ou agudo | [13.338](https://foundryvtt.com/releases/13.338) |
| Só para escuridão | Magical Darkness, Roiling Mass, Black Hole ([12.321](https://foundryvtt.com/releases/12.321)); Smoke/Fog ([13.340](https://foundryvtt.com/releases/13.340)) | notas |

Total que consegui ligar a uma fonte: 20 de luz e 4 de escuridão. A API também tem um shader "StarLight" que o artigo não cita; não confirmei se aparece no menu.

## 3. Escuridão e luz geral da cena

| Recurso | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Fonte de escuridão | A "luz" vira escuridão: apaga luz, corta a visão como parede; quem está dentro quase não vê para fora | [v12](https://foundryvtt.com/releases/12.324) | Escuridão mágica com regra, não só tinta | [Lighting](https://foundryvtt.com/article/lighting/) |
| Borda visível da escuridão | O efeito passa um pouco do raio para o jogador entender que há algo ali | v12, ampliada na v13 | O jogador não confunde com parede | [13.341](https://foundryvtt.com/releases/13.341) |
| Token que emite escuridão | O monstro carrega a própria escuridão | v13 | Vilão assustador | [13.333](https://foundryvtt.com/releases/13.333) |
| Nível de escuridão | 0 = meio-dia, 1 = meia-noite | antes da v11 | Um número só muda a cena | [Scenes](https://foundryvtt.com/article/scenes/) |
| Botões dia e noite | Transição suave até 0 ou 1, igual para todos os conectados | antes da v11 | Anoitecer na frente dos jogadores | [Lighting](https://foundryvtt.com/article/lighting/) |
| Travar a escuridão | Impede mudança sem querer | v12 | Masmorra não amanhece | [12.316](https://foundryvtt.com/releases/12.316) |
| Luz global | Todos veem tudo que está na linha de visão, sem precisar de luz | antes da v11 | Cena externa de dia sem pôr luz | [Scenes](https://foundryvtt.com/article/scenes/) |
| Limite da luz global | Ao passar de certa escuridão, a luz global desliga sozinha | antes da v11 | A mesma cena serve de dia e de noite | [Scenes](https://foundryvtt.com/article/scenes/) |
| Ambiência de cor, dia e noite | Dois jogos de matiz, intensidade, luminosidade, saturação e sombras: um para o claro, outro para o escuro, com ciclo entre eles | v12 | Sol vermelho, casa assombrada, nave fria | [12.324](https://foundryvtt.com/releases/12.324), [API](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.EnvironmentData.html) |

O dia e a noite **não** andam sozinhos com o relógio do jogo no núcleo: isso aparece só como possibilidade numa opção da votação da v15.

## 4. Visão e detecção

Fonte: [Tokens](https://foundryvtt.com/article/tokens/). O artigo é antigo em parte; as notas corrigem abaixo.

| Recurso | O que faz | Desde | Por que é bom |
|---|---|---|---|
| Visão por token | Alcance sem luz (0 = humano no breu) e ângulo | antes da v11 | Cada jogador vê o que o personagem vê |
| União de visões | Sem token selecionado, soma a visão dos seus tokens; com um só, mostra a dele | antes da v11 | Bom para quem tem familiar |
| Modos de visão (aparência) | Básica; Visão no escuro (sem cor onde não há luz); Monocromática; Tremor (radar que pulsa); Amplificação de luz (óculos noturnos, verde por padrão) | v10 | A tela muda de verdade conforme o personagem |
| Ajuste fino da visão | Cor, atenuação, brilho, saturação, contraste | v10 | Um modo vira vários |
| Modos de detecção (regra) | Um token pode ter vários, cada um com alcance: Percepção de luz, Visão no escuro (era "Basic Sight"), Ver invisível, Sentir invisível, Sentir tremor, Ver tudo, Sentir tudo | v10; Percepção de luz e o novo nome na v12 ([12.317](https://foundryvtt.com/releases/12.317), [12.320](https://foundryvtt.com/releases/12.320)) | "Ver" para na parede; "Sentir" atravessa. Regra fácil de explicar |
| Destaque do detectado | Token achado por sentido especial aparece com efeito próprio | v10 ([10.279](https://foundryvtt.com/releases/10.279)) | O jogador sabe que sentiu, não que viu |
| Sentir tremor ignora quem voa | Não detecta quem está acima do chão | v10 | Detalhe de regra pronto |
| Cegueira e invisibilidade | Condições mudam a visão; "Ver tudo" é anulado por cegueira | v10 | Condição tem efeito no mapa |
| Prévia da visão ao arrastar | Opção do mundo: luz e visão em tempo real durante o arrasto | não achei a versão | Decidir o passo ([Settings](https://foundryvtt.com/article/settings/)) |
| Várias amostras do token | Testa visão em todas as casas que o token ocupa, não só no centro | [14.353](https://foundryvtt.com/releases/14.353) | Monstro grande não some à toa |

## 5. Névoa

| Recurso | O que faz | Desde | Por que é bom | Fonte |
|---|---|---|---|---|
| Exploração gravada | Guarda por usuário o que já foi visto | antes da v11 | Mapa se desenha com o jogo | [Scenes](https://foundryvtt.com/article/scenes/) |
| 3 modos: desligada, individual, compartilhada | Na compartilhada, todos veem o que qualquer um explorou, até quem faltou | v14 | Resolve "eu faltei e meu mapa está preto" | [14.353](https://foundryvtt.com/releases/14.353), [14.359](https://foundryvtt.com/releases/14.359) |
| Imagem no não explorado | Uma arte cobre o que falta explorar | v10 | Pergaminho em vez de preto | [10.273](https://foundryvtt.com/releases/10.273) |
| Cores do explorado e do não explorado | Uma cor para cada | v10 | Lê-se o que é lembrança e o que é agora | [10.273](https://foundryvtt.com/releases/10.273) |
| Reiniciar | Zera para todos, até quem está fora | antes da v11 | 1 clique | [Lighting](https://foundryvtt.com/article/lighting/) |
| Revelar para todos | Existe "uma forma de revelar" | v11 | Não confirmei onde fica na tela | [11.299](https://foundryvtt.com/releases/11.299) |
| Névoa por andar | Cada andar tem a própria imagem de não explorado | v14 | Andar de cima com outra cara | [14.364](https://foundryvtt.com/releases/14.364), [API](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.LevelData.html) |

**Falta no Foundry:** névoa pintada à mão pelo mestre. Está só prometida para a v15 ([votação v15](https://foundryvtt.com/article/v15-patreon-vote/)).

## 6. Paredes

Fonte: [Walls](https://foundryvtt.com/article/walls/), atualizado em 24/10/2026.

**4 canais separados:** movimento, luz, visão e som. Movimento é sim ou não. Os outros três têm 5 níveis: nenhum, normal, limitado, proximidade e proximidade inversa.

| Tipo pronto | Movimento | Visão | Som | Para que serve |
|---|---|---|---|---|
| Sólida | bloqueia | bloqueia | bloqueia | Pedra |
| Terreno | bloqueia | só da 2ª parede em diante | bloqueia | Ver a pedra ou a moita, mas não atrás |
| Invisível | bloqueia | passa | passa | Mureta, vidro, campo de força |
| Etérea | passa | bloqueia | bloqueia | Parede falsa, cortina de fumaça |
| Porta | muda com o estado | muda | muda | Porta comum |
| Porta secreta | como porta | como porta | como porta | Jogador não vê o ícone; só o mestre abre |
| Janela | bloqueia | depende da distância | depende da distância | Colar o rosto no vidro |

| Recurso | O que faz | Desde | Por que é bom |
|---|---|---|---|
| Proximidade e inversa | Deixa ver só de perto, ou só de longe, com distância em unidades | v11 ([11.292](https://foundryvtt.com/releases/11.292), [11.293](https://foundryvtt.com/releases/11.293)) | Janela, seteira, beirada de fosso |
| Atenuação da proximidade | O que passa cresce aos poucos ao chegar perto | v11 | Sem estalo de liga/desliga |
| Um lado só | A parede vale só de uma direção | antes da v11; renomeada "Restriction Direction" na [13.338](https://foundryvtt.com/releases/13.338) | Espelho falso, saliência |
| Estados da porta | Aberta, fechada, trancada; botão direito tranca; trancada chacoalha com som | antes da v11; sons na v11 | O jogador entende sem o mestre falar |
| Sons de porta | Conjuntos de abrir, fechar, trancar e testar; 9 no começo, mais 6 na [11.297](https://foundryvtt.com/releases/11.297), mágicas na [12.319](https://foundryvtt.com/releases/12.319), metal pesado na [13.337](https://foundryvtt.com/releases/13.337); botão de ouvir | v11 ([11.295](https://foundryvtt.com/releases/11.295)) | Clima com um menu |
| Som local da porta | Só ouve quem está perto | v12 ([12.316](https://foundryvtt.com/releases/12.316)) | Porta ao longe vira pista |
| Porta animada | 5 jeitos: sobe, desce, desliza, gira na dobradiça, gira no meio. Textura, espelhar, dupla, lado, duração em ms, força (0 a 2) | v13 ([13.332](https://foundryvtt.com/releases/13.332)) | Efeito grande, pouco trabalho |
| Fechar todas as portas | Botão da camada | v11 | Arrumar a cena para outra sessão |
| Paleta | Edita várias paredes de uma vez, clona propriedades | v14 ([14.354](https://foundryvtt.com/releases/14.354)) | Corrigir 40 paredes em 1 ação |

A parede da v14 **não tem campo de altura própria** no esquema da [API](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.WallData.html). Ela pertence a um ou mais andares ([14.359](https://foundryvtt.com/releases/14.359)). **[inferência]** Muro baixo dentro do mesmo andar não sai pronto do núcleo.

### Som e parede

[Ambient Sounds](https://foundryvtt.com/article/ambient-sound/) e [12.324](https://foundryvtt.com/releases/12.324).
- Som em raio, com volume que cai com a distância, preso ou não às paredes, e faixa de escuridão (grilo só à noite).
- v12: efeito normal e efeito "abafado" quando há parede no meio: filtro grave, filtro agudo e eco.

## 7. Telhado, peças por cima e oclusão

Fonte: [Tiles](https://foundryvtt.com/article/tiles/), de 22/09/2026.

| Recurso | O que faz | Desde | Por que é bom |
|---|---|---|---|
| Some inteiro (Fade) | A peça inteira fica transparente com token embaixo; o mestre escolhe quanto | antes da v11 | Copa de árvore |
| Radial | Abre um círculo em volta do token, do tamanho dele | antes da v11 | Ponte, mata fechada |
| Por visão | Abre só onde o token enxerga, mesmo de fora | v10 ([10.273](https://foundryvtt.com/releases/10.273)) | Espiar pela janela da cabana: o melhor dos 4 |
| Por superfície | Abre conforme a superfície tampada; é o padrão com andares | v14 ([14.355](https://foundryvtt.com/releases/14.355)) | Andar de cima não esconde quem está embaixo |
| Combinar modos | Mais de um modo na mesma peça | v14 ([14.355](https://foundryvtt.com/releases/14.355)) | Telhado que faz os dois |
| Barra luz / barra clima | Telhado fechado segura a chuva e esconde a luz de dentro; aberto, inverte | v12 (antes era "telhado") | Chove fora, lareira dentro |
| Some ao passar o mouse | Vê o que há embaixo; na v14 só em área vista ou explorada | v12; [14.361](https://foundryvtt.com/releases/14.361) | Mestre acha o que escondeu |
| Limite de transparência | Define a partir de que opacidade a peça conta como sólida | [14.359](https://foundryvtt.com/releases/14.359) | Buraco no desenho é buraco de verdade |

## 8. Andares na mesma cena (v14)

Fontes: [14.354](https://foundryvtt.com/releases/14.354), [14.355](https://foundryvtt.com/releases/14.355), [demo Restored Keep](https://foundryvtt.com/packages/restored-keep-levels), [API LevelData](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.LevelData.html).

| Recurso | O que faz | Por que é bom |
|---|---|---|
| Andares empilhados | Cada andar tem base e topo, fundo, primeiro plano, névoa e a lista de andares visíveis dele | Castelo inteiro sem trocar de cena |
| Ver, andar e lutar entre andares | Atirador na sacada, esconder embaixo da ponte, voar | Combate vertical de verdade |
| Objeto em vários andares | Luz, parede, som e peça em um, alguns ou todos os andares | Árvore posta 1 vez, vista de 3 andares |
| Trocar de andar | Região: ao entrar, oferece a troca; dá para limitar por tipo de movimento ([14.361](https://foundryvtt.com/releases/14.361)) | Escada em 1 região |
| Superfície | Região que barra luz, visão, movimento e som por cima e/ou por baixo | Chão e teto de verdade |
| Revelar superfície alta | De baixo quase não se vê a sacada; de longe vê-se mais | Imita o ângulo de visão |
| Aviso de outro andar | Ícone só ao passar o mouse; ponto na navegação mostra em que andar cada um está ([14.358](https://foundryvtt.com/releases/14.358)) | Ninguém se perde |
| Pré-carregar andar e puxar todos para um andar | [14.364](https://foundryvtt.com/releases/14.364), [14.362](https://foundryvtt.com/releases/14.362) | Subir a escada sem espera |

## 9. Regiões de cena

Fonte: [Scene Regions](https://foundryvtt.com/article/scene-regions/), de 18/10/2026. Criadas na v12; gabaritos de magia viraram regiões na v14.

- **Formas:** retângulo, círculo, elipse, cone, anel, linha, emanação, polígono, casas da grade ([14.370](https://foundryvtt.com/releases/14.370)) e buracos que subtraem. Também dá para criar a forma a partir de paredes.
- **Presas ao token** (v14): acompanham e giram com ele, como uma aura.
- **Cortadas por paredes** (v14): a bola de fogo não atravessa a parede.
- **Quem vê:** só na camada, só destrancada, mestre, observadores ou sempre.

| Comportamento pronto (12) | O que faz | Desde |
|---|---|---|
| Ajustar escuridão | Substitui, clareia ou escurece só ali; passando do limite, a área fica sem luz de verdade | v12 |
| Suprimir clima | Não chove dentro | v12 |
| Teleportar token | Outra região, até em outra cena; vários destinos, com escolha ou sorteio (v14) | v12 |
| Pausar o jogo | Com opção de "só uma vez" | v12 |
| Texto que sobe | Mostra um aviso | v12 |
| Executar macro | Roda uma macro no evento | v12 |
| Executar script | Roda código no evento | v12 |
| Ligar/desligar comportamento | Placa de pressão que aciona outra coisa | v12 |
| Custo de movimento | Terreno difícil, por tipo de movimento | v13 |
| Aplicar efeito | Dá um efeito ao entrar e tira ao sair | v14 |
| Trocar de andar | Escada | v14 |
| Definir superfície | Chão, teto | v14 |

**Eventos:** token entra, sai, começa a mover para dentro ou fora, move dentro, animação entra ou sai, início e fim de turno e de rodada, borda mudou, comportamento ligado, desligado, visto e não visto. Lista na [API](https://foundryvtt.com/api/v14/variables/CONST.REGION_EVENTS.html).

## 10. Clima, transições e efeitos

| Recurso | O que faz | Desde | Observação |
|---|---|---|---|
| Clima da cena | Neblina ([11.292](https://foundryvtt.com/releases/11.292)); neve, nevasca, chuva e temporal ([11.293](https://foundryvtt.com/releases/11.293)); folhas de outono ([API da v13](https://foundryvtt.com/api/v13/classes/foundry.canvas.containers.AutumnLeavesWeatherEffect.html); na API da 14.371 essa classe não aparece mais) | v11 | O campo da cena guarda **um** efeito. Força e direção da chuva só por código |
| Transição de cena | 13 tipos na API: fade, dots, crosshatch, glitch, hole, holeSwirl, hologram, morph, swirl, waterDrop, waves, whiteNoise, wind. Duração ajustável | [14.352](https://foundryvtt.com/releases/14.352), [API](https://foundryvtt.com/api/v14/classes/foundry.canvas.rendering.filters.TextureTransitionFilter.html) | As notas falam em "14 opções"; não achei a 14ª |
| Tremor de tela | Tremor suave que perde força; não roda no modo fotossensível | [14.355](https://foundryvtt.com/releases/14.355), [API](https://foundryvtt.com/api/v14/classes/foundry.canvas.animation.CanvasShakeEffect.html) | Só por código |
| Partículas | Gerador leve, com máscara por parede | [14.355](https://foundryvtt.com/releases/14.355), [14.360](https://foundryvtt.com/releases/14.360) | Só por código |
| Efeitos em linha do tempo (VFX) | Projétil, magia; experimental | [14.356](https://foundryvtt.com/releases/14.356) | Só por código |
| Modo fotossensível | Reduz efeitos que piscam, como tremor e detecção | já existia na v11 | Acessibilidade |
| Filtro de cor do ambiente | Pós-processamento no mapa (ver seção 3) | [12.316](https://foundryvtt.com/releases/12.316) | |
| Profundidade | Luz e visão respeitam a elevação do que está na tela; mais precisa na v11 | [10.278](https://foundryvtt.com/releases/10.278), [11.294](https://foundryvtt.com/releases/11.294) | Mapa de profundidade, não sombra projetada |
| Suavização das bordas (SMAA) | Trocou o FXAA | [12.318](https://foundryvtt.com/releases/12.318) | |

**Bloom:** não achei. A lista de filtros da [API v14](https://foundryvtt.com/api/v14/modules/foundry.canvas.rendering.filters.html) não tem nenhum. **[inferência]** O núcleo não oferece bloom; o brilho vem das técnicas de coloração.

## 11. Desempenho

Fonte: [Settings](https://foundryvtt.com/article/settings/).

| Recurso | O que faz | Desde |
|---|---|---|
| Modo de desempenho | Baixo, médio, alto, máximo; escolhido sozinho pelo computador | [v9](https://foundryvtt.com/releases/9.238) |
| Limite de quadros | Padrão 60 | antes da v11 |
| Desligar animação da luz / da visão | Cada jogador escolhe na máquina dele | antes da v11 |
| Escala de resolução, suavização no zoom, desligar o mapa | Para máquina fraca | antes da v11 |
| Iluminação a 50% da resolução | Exceto no modo máximo | [14.352](https://foundryvtt.com/releases/14.352) |
| Névoa em segundo plano | Trabalho pesado fora da tela principal | [11.292](https://foundryvtt.com/releases/11.292) |
| Textura comprimida | Menos memória de vídeo **[inferência]**; eles citam uma cena de 36.000 x 48.000 pixels na [14.368](https://foundryvtt.com/releases/14.368) | Basis na [12.316](https://foundryvtt.com/releases/12.316), KTX2 na [13.338](https://foundryvtt.com/releases/13.338), fundos e peças pela tela na [14.362](https://foundryvtt.com/releases/14.362) |

## 12. Onde o Foundry ainda é fraco

Fonte da maioria: [votação da v15](https://foundryvtt.com/article/v15-patreon-vote/). A lista mostra o que eles admitem não ter.

- **Sombra projetada.** Não achei nenhum controle que faça parede, móvel ou token jogar sombra com comprimento e direção. O campo "sombras" só escurece as partes escuras do desenho. A direção do sol ou da lua, "para módulos e criadores desenharem sombras", é só uma possibilidade da opção 2. **[inferência]** É a maior brecha para passar na frente.
- **Névoa à mão:** garantida para a v15.
- **Vários climas juntos, chuva vista de cima, som casado, ciclo com o relógio:** opção 2 (Global Environment).
- **Fogo, fumaça, água, lava e ácido por área; luz em forma de polígono:** opção 7 (Special Effect Regions).
- **Alavanca, baú e porta com interação pronta:** opção 5 (Interactable Objects).
- **Vários modos de visão no token e sentido impreciso (vulto):** opção 4.
- **Passos com som por piso:** opção 8.
- **Copa de árvore com paralaxe:** opção 6.

As opções 2, 4, 5, 6, 7 e 8 eram candidatas. Só a vencedora entra na v15 com certeza.

## 13. O que não consegui confirmar

- **Quem ganhou a votação da v15.** Fechou em 30/11/2026; não achei o resultado, e o Patreon recusou a leitura automática.
- **Artigo próprio de andares** na base de conhecimento: os endereços que tentei não existem. A seção 8 vem das notas, da demo e da API.
- **Folhas de outono na v14:** a classe existia na v13 e sumiu da API da 14.371. Pode ter sido refeita com o gerador de partículas novo ou retirada; não achei nota.
- **Menu de clima e de transição na tela:** li as notas e a API, não a tela.
- **Versão exata** do que está como "antes da v11".
- **Atenuação:** o artigo de luz ainda descreve a caixa "Gradual Illumination", mas a nota da v10 diz que virou barra. Fiquei com a nota.
- Não usei o programa: "por que é bom" é avaliação, não teste.
