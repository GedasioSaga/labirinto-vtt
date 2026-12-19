# 04. Esgoto real e desenho de labirinto com água

Pesquisa de 19/12/2026 (fase 1 do esgoto grande, só leitura). Junta (1) como esgotos de verdade são construídos e operados, (2) como jogos e masmorras de mesa montam labirintos complexos com água, comportas e válvulas, e (3) uma **estrutura proposta** para o esgoto do dono, ainda sem desenho de mapa.

Lido antes de fechar a estrutura: `01-mecanicas.md` (o que o app já faz e as lacunas), `03-referencias-mapas.md` §6 (cisterna de pilares e comporta-mestra), `05-esgoto-do-dono.md` (o mapa dele, 123 x 64 casas) e `06-referencias-do-dono.md` (os 5 mapas que ele mandou; ajustes na §3.10). Este documento **não repete** os três: cita-os quando usa uma conclusão deles e discorda com argumento onde é o caso (§3.9).

Escala do Labirinto: **1 casa = 1,5 m**. "PALPITE" marca o que vem de fonte fraca, de trecho de busca que não abri, ou de cálculo meu.

Direito autoral: jogos e módulos citados só como referência de estrutura; nada de arte, texto ou mapa deles entra no app.

---

## 1. Esgoto real: fatos, com fonte

### 1.1 Como a rede se ramifica

- **Paris:** "elementary sewers flow into secondary collectors, which then join main collectors and outfalls." A rede corre por gravidade para noroeste; só bairros baixos têm estação de bombeamento. Quase toda a rede é "visitável" (dá para entrar a pé); só os emissários fogem dessa regra. Fonte: livreto oficial do Museu dos Esgotos de Paris, https://musee-egouts.paris.fr/wp-content/uploads/2023/10/Livret_Visite_ENGLISH.pdf (lido o texto do PDF).
- **Londres (Bazalgette, 1859-1865):** cerca de 21.000 km de esgotos locais alimentam 720 km de esgotos principais, que caem em **6 interceptores** (~160 km), que levam tudo para leste até as estações de tratamento de Beckton e Crossness. Três interceptores ficam ao norte do rio; o mais baixo corre dentro do Victoria Embankment. Fonte: https://en.wikipedia.org/wiki/London_sewer_system.
- **Paris hoje:** cerca de 2.600 km (a Wikipédia francesa também dá 2.400 km de galerias visitáveis, sem conciliar); 5 grandes coletores por volta de 1900; 5 emissários até Achères. Pico numa tempestade violenta: **até 300 m³/s**. Fonte: https://fr.wikipedia.org/wiki/%C3%89gouts_de_Paris.
- **As galerias levam o nome da rua de cima** ("The galleries are named after the streets they run along"). Fonte: https://www.sortiraparis.com/en/what-to-visit-in-paris/history-heritage/articles/349608-can-you-visit-paris-s-sewers-the-incredible-underground-city-that-runs-beneath-the-capital. Para o jogo: placa na parede é sinalização legítima, não é trapaça de legibilidade.

### 1.2 Tamanhos (metros e casas)

| Peça | Medida real | Em casas (1,5 m) | Fonte |
|---|---|---|---|
| Esgoto elementar de Paris (sob cada rua) | largura 1,30 m; altura **mínima 1,80 m**; sem canal central | ~1 casa | fr.wikipedia (largura); livreto do museu (altura) |
| Coletor secundário de Paris | largura 3 m; canal (cunette) 1,20 m | 2 casas; canal ~1 | fr.wikipedia |
| Coletor principal de Paris (sob bulevares) | largura 5 a 6 m; canal 3,50 m; "equipped with footways" dos dois lados | 3,5 a 4 casas; canal ~2,5 | fr.wikipedia; livreto do museu |
| Passarela lateral (banqueta) do coletor principal | (5 - 3,5) / 2 = 0,75 m a (6 - 3,5) / 2 = 1,25 m de cada lado | 0,5 a 0,8 casa | **PALPITE (cálculo meu)**: a fonte não dá a banqueta |
| Emissário (redondo, não visitável) | 2,5 a 6 m de diâmetro | 1,7 a 4 casas | fr.wikipedia |
| Túnel-reservatório Ivry-Masséna | 6,8 m de diâmetro, 1,86 km, 80.000 m³ | 4,5 casas | fr.wikipedia |
| Poço de visita (bueiro) de Paris | "usually located every 50 metres"; tampa de até 80 cm; chaminé com escada e galeria curta até o esgoto; ~30.000 na cidade | **1 a cada ~33 casas** | livreto do museu |
| Esgoto local de Londres (plano de 1856) | ~0,9 m de diâmetro | 0,6 casa: só rastejando | https://en.wikipedia.org/wiki/Great_Stink |
| Saída principal de Londres | 3,4 m de altura | ~2,3 casas | Great Stink (Wikipedia) |
| Interceptor de Brighton (1870s) | 5 pés (1,5 m) e 7 pés (2,1 m) de diâmetro | 1 e 1,4 casa | https://www.subbrit.org.uk/sites/brighton-sewers/ |
| Túneis de transbordo de Brighton | **dois túneis paralelos** de 8 pés (2,4 m) | 1,6 casa cada | subbrit (Brighton) |
| Cloaca Maxima (Roma) | 2,7 m alt. x 2,12 m larg. no cais; 3,30 m x 4,50 m na saída | 1,4 a 3 casas de largura | https://www.turismoroma.it/en/places/cloaca-maxima |
| Seção "ovo" vitoriana | largura : altura = 2 : 3 (fundo estreito acelera a água rala) | — | PALPITE: Britannica 1911 por trecho de busca, não abri |

Adaptação de mesa: banqueta real (menos de 1 casa) não cabe uma ficha. No mapa, **banqueta = 1 casa**, coletor principal = canal de 2 a 3 casas + 1 casa de cada lado (exagero de ~1,5x, licença de jogo). Elementar = corredor de 1 casa só em trecho curto (fila indiana irrita com 4 a 6 fichas).

### 1.3 Como se controla a água (o que vira puzzle)

- **Comporta de descarga (penstock), Londres 1851:** portas de madeira ou ferro em ranhuras nas partes largas do esgoto, presas por ferrolhos. A água represa atrás; tirar os ferrolhos faz a porta "suddenly fly back" e solta a onda. Os homens se abrigam em **nichos laterais** enquanto a onda passa. Uma porta erguida demais "nearly swamped three of us"; para não serem levados, eles prendiam "their heads fast up against the crown of the sewer". **Esgoto sem saída não se lava.** Ratos em número "frightful" perto do mercado. Fonte: Mayhew, *London Labour and the London Poor*, vol. 2, https://dl.tufts.edu/teiviewer/parent/rv043431c/chapter/c8s31.
- **Barco-comporta (bateau-vanne), Paris:** "un barrage mobile posé au fond de l'égout": 10 m x 2,5 m (6,7 x 1,7 casas), mais de 9 t, folga de ~2 cm de cada lado; a comporta represa a água na frente e, ao abrir, solta 1 a 3 m³/s que empurra o lodo até uma caixa de areia. Fonte: https://www.paris.fr/pages/le-bateau-vanne-a-retrouve-les-egouts-36599. O livreto acrescenta: 6 a 8 homens, preso por correntes a argolas na alvenaria, avança "in fits and starts"; tem dispositivo **anti-afundamento** quando a água sobe.
- **Vagão-comporta (wagon-vanne):** para coletores menores; uma válvula represa, a pressão da água empurra o vagão para frente. Livreto do museu.
- **Caixa de areia (grit chamber):** "Collectors open at regular intervals onto chambers that are wider and deeper" para receber o lodo. Livreto do museu.
- **Desvio (bypass):** "Structures designed to divert water from one collector to another in order to empty the grit chamber". Livreto do museu. **É a válvula de redirecionar do jogo, real.**
- **Tanque de descarga (flush tank):** na cabeça de um esgoto elementar, guarda muita água limpa e abre "once or twice a year": a água "makes a dramatic escape". Livreto do museu.
- **Câmara de descarga e vertedouro (spillway):** galerias entre coletor e rio, "safety valves" da rede; as câmaras têm **válvulas** para guardar o máximo de água numa tempestade. Numa cheia do rio, os vertedouros **se fecham** para o rio não entrar na rede. Livreto do museu.
- **Sifão:** Paris tem 7; o do Alma (1868) passa o esgoto da margem esquerda **por baixo do Sena**. Livreto do museu. No jogo: a passagem submersa.
- **Vertedouro de tempestade, Brighton:** cada saída tinha um "overflow weir" para chuva forte; um vertedouro sob o Albion Hotel joga o excesso nos túneis de transbordo; hoje portões barram a maré e só abrem em emergência; uma **porta estanque** foi posta depois de uma inundação. Fonte: subbrit (Brighton).
- **Chaminé de ventilação, Brighton (1876):** poço com chaminé de 102 pés e uma **fornalha de coque acesa dia e noite** puxando o ar do esgoto. Fonte: subbrit (Brighton). Ótimo marco de cena e fonte de luz.
- **Tábuas de vertedouro e comporta de rosca no Fleet (Londres):** PALPITE, relato de explorador urbano por trecho de busca (a página deu 403).

### 1.4 O que se acha lá dentro

- **Gás.** O sulfeto de hidrogênio cheira a ovo podre a partir de 0,01-1,5 ppm, mas a ~100 ppm dá **"loss of smell after 2-15 minutes (olfactory fatigue)"**; 500-700 ppm: "Staggering, collapse in 5 minutes". Fonte: OSHA, https://www.osha.gov/hydrogen-sulfide/hazards. O livreto de Paris fala em gases "lethal or explosive" em espaço confinado e lista detector de gás e máscara de fuga no equipamento do égoutier. Metano: risco de explosão e de tirar o oxigênio; **cerca de 43% das mortes em espaço confinado são de quem tentou resgatar** (PALPITE: relatório antigo do NIOSH por trecho de busca, não abri). Para o jogo: **"parei de sentir o cheiro" é o sinal de perigo**, não o contrário.
- **Água que sobe rápido.** St. Paul (EUA): meia polegada de chuva em ~30 min levou 2 de 8 operários num esgoto; Chicago 2013: um operário sem cinto foi levado e parou a um quarteirão de onde entrou. Fonte: busca com notícias (NBC, Firehouse); trechos de busca, PALPITE no detalhe. O fato firme é o de Mayhew acima: a onda chega de repente e derruba.
- **Lodo e areia.** Paris tira ~4.500 t por ano das caixas de areia por sucção. Livreto do museu.
- **Ratos.** Ratazana marrom (fr.wikipedia); visitantes de Brighton usam luva contra ratos e são avisados da doença de Weil (subbrit).
- **Cano de tudo.** A galeria de Paris é também galeria técnica: água potável e não potável, água gelada de ar-condicionado, cabos; correio pneumático até 1984. Mais de 100.000 ligações de casa e 20.000 bocas de lobo. Livreto do museu.
- **Piso escorregadio, degraus e cano no teto** estão no aviso de segurança do museu. Livreto do museu.

---

## 2. Doze princípios de labirinto com água

Cada um com exemplo e fonte. "Na mesa" diz como usar no esgoto do dono.

1. **O laço é o tijolo do labirinto, não o corredor.** "These loops are the basic building blocks for non-linear dungeons." Exemplo: Caverns of Thracia (Jaquays). Fonte: The Alexandrian, *Xandering the Dungeon* parte 2, https://thealexandrian.net/wordpress/13103/roleplaying-games/xandering-the-dungeon-part-2-xandering-techniques. Na mesa: todo setor tem 2 jeitos de entrar; nenhum setor é ponta de árvore.
2. **Entrar pelo meio.** "Midpoint entry": o grupo começa no meio e escolhe a direção; a dificuldade pode subir para os dois lados. Fonte: mesma parte 2. Na mesa: o Castelo desce direto no hub, não na ponta do mapa.
3. **Várias entradas e ligações verticais criam laços de graça.** "each additional connection you draw between levels creates new looping paths"; Thracia tem "three separate entrances to the first level". Fontes: parte 2 e parte 1, https://thealexandrian.net/wordpress/13085/roleplaying-games/jaquaying-the-dungeon. Na mesa: poços de visita (1 a cada ~33 casas no real) são saídas e entradas alternativas, e o canal (nível baixo) contra a banqueta (nível alto) é uma "minor elevation shift".
4. **Caminho secreto e incomum premia curiosidade.** Não precisa ser porta escondida: túnel desabado, queda, ponte de corda; exemplo da própria fonte: "A submerged bypass connecting two seemingly unrelated lakes." Fonte: parte 2. Na mesa: o sifão afogado (real em Paris) liga a sala das máquinas ao bolsão do Tri por baixo d'água.
5. **O nível da água é uma chave que muda o mapa inteiro, e por isso precisa ser lido de longe.** No Templo da Água de Ocarina of Time, tocar a canção no símbolo muda a água em níveis e abre caminhos; foi tão confuso que no 3DS entraram **luzes vermelhas e verdes** marcando onde subir ou baixar a água, e Aonuma pediu desculpas pela dificuldade. Fonte: https://en.wikipedia.org/wiki/Water_Temple_(Ocarina_of_Time). Na mesa: cada setor tem um **manômetro** (régua de nível pintada) visível do hub; o estado de cada válvula se vê do outro lado.
6. **Mostre o estado e o alvo.** No Abandoned Cistern de Baldur's Gate 3, duas válvulas (nível e temperatura) têm medidores com uma **marca verde de ótimo**, cada estágio dura 3 turnos, e uma **válvula de emergência** desfaz os dois. Fonte: https://bg3.wiki/wiki/Abandoned_Cistern. Na mesa: toda válvula é **reversível** e há um "desfazer" físico (válvula de alívio) para o grupo nunca travar o próprio jogo.
7. **Todo gargalo tem três saídas.** "For any conclusion you want the PCs to make, include at least three clues", e para cada problema que trava a aventura, "I make sure there's at least three solutions." Fonte: The Alexandrian, *Three Clue Rule*, https://thealexandrian.net/wordpress/1118/roleplaying-games/three-clue-rule. Exemplo de jogo: a mesma comporta de BG3 abre por puzzle, por Atletismo CD 25 **ou** por uma segunda rota pela mansão vizinha (bg3.wiki). Na mesa: o bolsão do Tri abre por drenagem, pelo sifão ou pelo leito seco + corda.
8. **Trava dura, trava mole.** Requisito duro só se resolve do jeito previsto; o mole "only encourages the player to proceed in a certain way, but has dev-intended ways to be ignored or bypassed." Fonte: Boris the Brave, *Lock and Key Dungeons*, https://www.boristhebrave.com/2021/02/27/lock-and-key-dungeons. Na mesa: quase toda trava é mole (porta emperrada: Atletismo alto ou alavanca; água alta: nadar com risco). Dura só a Grande Comporta.
9. **O atalho que só abre do lado de lá fecha o laço e mata a volta chata.** No gerador de Unexplored, a porta de mão única serve para "cut down on player backtracking"; o laço tem entrada e alvo e dois arcos até o alvo. Fonte: Boris the Brave, *Dungeon Generation in Unexplored*, https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/. Exemplo: em Dark Souls o elevador da Undead Parish leva "right back down to Firelink Shrine"; "You don't find shortcuts in Dark Souls, you find how one area is connected to the other." Fonte: https://www.thegamer.com/dark-souls-1-fromsoftwares-magnum-opus-of-interconnected-level-design/.
10. **Hub com marco e saída trancada.** Um dos tipos de laço de Unexplored é o *Hub*: o laço todo aberto para explorar e a saída presa atrás de um desafio; outro, o *ThreeLeverHub*, tranca o objetivo atrás de três chaves espalhadas. Fonte: Boris the Brave (Unexplored). O Templo da Água tem a torre central como marco. Na mesa: a câmara octogonal (que o dono já fez, `05-esgoto-do-dono.md`) é o hub e o marco; o objetivo pede 2 coisas de 2 setores.
11. **Voltar só vale se o lugar mudou.** "something needs to have changed since the last time you were there, something major"; bem feita, a volta faz o jogador "see the level" de outro jeito. Fonte: Dylan Woodbury, Game Developer (2010), https://www.gamedeveloper.com/design/backtracking-and-non-essential-areas. Na mesa: a água baixa transforma o canal de B num corredor novo, com a ponte e a grade que estavam no fundo; ninguém refaz um caminho igual.
12. **Pressão de tempo é um relógio à vista, com segmentos.** Relógio de 4 (complexo), 6 (complicado) ou 8 segmentos (assustador); o de perigo enche com as consequências e, cheio, "the danger comes to fruition"; dá para correr dois relógios um contra o outro, ligar um que destrava outro, ou fazer cabo de guerra ("some events will tick the clock up and some will tick it down"). Fonte: SRD de Blades in the Dark, https://bladesinthedark.com/progress-clocks. Na mesa: o Relógio da Cheia (§3.6).

Medida de complexidade (do princípio à régua): o **diagrama de Melan** endireita o mapa, apaga voltas sem escolha e salas de um cômodo só, e deixa só as **bifurcações** (decisões) e os **laços reais**; falso laço (duas rotas para o mesmo lugar sem diferença) vira linha reta. Fonte: https://thealexandrian.net/wordpress/45711/roleplaying-games/jaquaying-the-dungeon-addendum-how-to-use-a-melan-diagram. A fonte não dá número; contar bifurcações e laços depois da poda é inferência minha, e é a régua que uso na §3.8.

Exemplos que procurei e ficaram fracos (não sustentam princípio sozinhos): Resident Evil 2 (só achei detonado das peças de xadrez, nada de desenho de água); Dishonored, Flooded District (só trechos: a água como rota de fuga, e uma crítica a paredes invisíveis em volta da água; não abri); Wind Waker, Torre dos Deuses (água que sobe e desce sozinha em ciclo de segundos, por trecho de guia; não abri); Hollow Knight e Metroid (trava por habilidade, artigos de opinião). Thief não pesquisei.

---

## 3. Estrutura proposta (sem desenhar o mapa)

Todas as escolhas abaixo são **decisão do Claude** (o dono deu liberdade: "pode fazer o que deixa o labirinto mais legal"). O esgoto novo nasce em **cena nova**; o mapa do dono não é tocado (`PEDIDOS.md`, regra de 19/12).

### 3.1 Tamanho

- Teto do app: **500 casas de lado** (`client/src/lib/mapFactory.ts:383`, `MAP_SIDE_MAX`).
- Medido em desempenho: mapa sintético de **200 x 200 casas** (`docs/desempenho/0.6.39/*.json`, `"casas": "200x200"`), com meta de 55 fps para ficha andando e textura até 4096 px de lado (`docs/desempenho/limites.json`).
- O do dono: 123 x 64 casas (`05-esgoto-do-dono.md`).
- **Proposta: 180 x 120 casas (270 m x 180 m), 21.600 casas, ~54% do medido.** Grande o bastante para 4 setores + hub + cisterna sem ser planície vazia. Ficar abaixo de 200 x 200 deixa folga para o custo de muita água, névoa e gás ao mesmo tempo, **que ninguém mediu nesse tamanho** (risco R6).

### 3.2 Os setores

| Setor | Onde (aprox.) | Tamanho | Água no começo | Controlado por | Papel |
|---|---|---|---|---|---|
| **H. Câmara de Junção** (hub, octogonal) | centro-norte | ~24 x 24 | Anel de água + ralo (abismo de cena) | — | Entrada pela escada do Castelo (Subsolo 1). Marco. Painel com 3 manômetros (A, B, Cisterna). A **Grande Comporta** fica aqui, sem a roda. |
| **A. Galerias Velhas** | noroeste | ~60 x 45 | **Baixa** (seco, lodo) | — | O miolo apertado: elementares de 1 casa e secundários de 2, placas com nome de rua, ratos. Tem a **Válvula de B** e um poço de visita para a cidade. |
| **B. Coletor Grande** | leste | ~55 x 80 | **Alta** | Válvula de B (em A) | Canal de 3 casas com banquetas. Na Baixa aparecem a **ponte baixa** e o caminho até os fundos de C. |
| **C. Casa das Máquinas e Vertedouros** | oeste | ~50 x 60 | Baixa, com **névoa** | — | Setor escuro com gás verde. Tem a **roda da Grande Comporta**, a **válvula de desvio** e o sifão afogado. |
| **D. Cisterna de Pilares e Bolsão do Tri** | sul / sudeste | ~70 x 35 | **Alta e subindo** | Comporta-mestra de saída (na própria cisterna) | O "chefe" do mapa. Pilares meio afundados; o Tri numa plataforma de manutenção do bolsão vizinho. Saída da água para um rio subterrâneo atrás de grade. |

A cisterna de pilares e a comporta-mestra vêm de `03-referencias-mapas.md` §6.2 (concordo: dá um **nível** para mexer, o que abismo e rio não dão). O ralo do octógono fica como marco de cena, sem papel no puzzle (também como lá).

### 3.3 Por que a água sobe (a história em uma frase)

Lá em cima chove; a **Grande Comporta** do hub está emperrada aberta e deixa a enxurrada entrar; a **comporta-mestra** de saída da cisterna está entupida e fechada. A cisterna enche e reflui para o bolsão onde o Tri se escondeu. **O grupo não causa a cheia: chega no meio dela** (ver §3.9).

### 3.4 O laço de dependência

```
           Castelo (Subsolo 1)
                 |
   cidade ~~ [A] ===== [H] hub ----x---- [C]       x = porta emperrada (trava mole)
   (bueiro)   |  \       |  \             |  ^
              |   \      |   \ leito seco |  |  atalho de mão única C -> H
              |  válvula |    (só com a   |  |
              |   de B   |    Grande      |  |
              v          |    Comporta    |  |
             [B] --------+    fechada)    |  |
     ponte baixa (só Baixa) ---------> fundos de C
              |                    \      |
        grade do fundo de B         \  sifão afogado (nadar)
              |                      \    |
              +------> [D] Cisterna e Bolsão do Tri ----> poço de visita final (saída)
```

1. Do hub só se anda em **A** (seco). B está em Alta; C tem a porta emperrada (Atletismo alto abre, com barulho que avança o relógio).
2. Em A, a **Válvula de B** baixa B. **Consequência em outro lugar:** a água de B vai pelo desvio para a cisterna; o manômetro da cisterna no hub sobe e o Relógio da Cheia ganha +1 (cabo de guerra: drenar ajuda e custa).
3. B em Baixa: a **ponte baixa** aparece e leva aos **fundos de C**. No leito de B se vê a **grade do fundo** que dá na cisterna, trancada do lado de D.
4. Em C (névoa e gás): a **roda da Grande Comporta**, a **válvula de desvio** (manda a água de B para a cisterna ou para o vertedouro) e o **sifão afogado** para D.
5. De C, a porta de ferro abre **só por dentro** para o hub (atalho, fecha o laço H-A-B-C-H).
6. No hub, com a roda: fechar a Grande Comporta **para a água que entra** (o "portão que faz a água parar" do dono). O relógio congela, e o coletor seca a jusante e vira **leito seco** do hub até a borda da cisterna (segundo atalho).
7. Na cisterna: subir à plataforma da **comporta-mestra** e abrir. A cisterna desce para Baixa, os pilares e a escada do fundo aparecem, o bolsão do Tri drena.
8. Do bolsão, a grade do fundo de B abre por dentro (terceiro laço H-B-D-H) e o **poço de visita final** sobe para a cidade.

### 3.5 Becos, atalhos e a ponte

- **3 atalhos:** (1) porta de ferro C para H, mão única; (2) leito seco H para D, só com a Grande Comporta fechada; (3) grade do fundo de B, aberta do lado de D.
- **3 becos com prêmio** (beco vazio é o que cansa):
  - Em A, o **tanque de descarga** sem saída: o diário de um égoutier com o esquema das válvulas (pista 1) e equipamento (máscara de fuga, corda).
  - Em B, uma **caixa de areia** funda: a lanterna do Tri e pegadas molhadas indo para o sul (pista sobre o Tri).
  - Em C, o **sifão afogado**: beco para quem não nada; para quem nada, 6 casas debaixo d'água até D (a terceira solução do gargalo).
- **A ponte que só existe na Baixa:** passarela de pedra baixa em B, coberta na Alta. O app já faz isso: ponte e degraus que passam só na Baixa (`01-mecanicas.md`, "fora da lista porque já existe").

### 3.6 O setor da névoa

Setor C, a casa das máquinas. Real (§1.4): o gás junta nas partes baixas e **o nariz para de avisar** depois de alguns minutos. No jogo:

- Neblina e fumaça verdes do Ambiente + gás pintado nos bolsões baixos + sala escura (tudo já existe, `01-mecanicas.md` §1 item 5).
- Andar na banqueta (alto) evita o gás; o canal seco (baixo) é mais curto e cheio de gás: escolha de risco.
- A roda da comporta fica numa sala alta e limpa; a válvula de desvio, numa sala baixa com gás. Quem tem a máscara de fuga do beco de A passa melhor.
- Pista sonora: a fornalha da chaminé de ventilação (Brighton, §1.3) ronca e dá luz. É o marco do setor C.

### 3.7 O Tri e o Relógio da Cheia

- **Onde:** plataforma de manutenção no bolsão ao lado da cisterna, com a perna presa numa grade, água pela cintura. Três pistas até ele: a lanterna e as pegadas (beco de B), a marca de giz "T" nas paredes, a voz dele ecoando pelas portas perto de D.
- **Relógio da Cheia: 8 segmentos** (o "assustador" do Blades), desenhado ou no cronômetro do app, **à vista dos jogadores**.
  - +1 a cada **turno de exploração** (10 min no jogo; na mesa, mais ou menos a cada troca de setor ou ação demorada).
  - +1 ao drenar B para a cisterna (passo 2), +1 por luta barulhenta ou porta arrombada.
  - **Congela** com a Grande Comporta fechada. **Desce 2** se a válvula de desvio mandar a água para o vertedouro.
  - 4/8: o manômetro da cisterna no vermelho e a água no peito do Tri. 6/8: o nível do bolsão sobe uma faixa e a voz dele some. 8/8: veja abaixo.
- **Se zerar (saída justa, sem morte seca):** o bolsão enche e a correnteza arrasta o Tri para a grade da comporta-mestra. O resgate continua, mais caro: debaixo d'água, preso à grade, com testes de fôlego. Falhar o relógio piora a cena, não acaba a aventura (decisão do Claude, pergunta 3).
- **Clímax em rodadas:** ao abrir a comporta-mestra, a cisterna desce, mas a correnteza puxa tudo para a grade (Mayhew: a onda derruba). **Relógio de corrida de 4 segmentos**, 1 por rodada: soltar o Tri (2 sucessos) antes de a corrente levar alguém para a grade. Enxame de ratos fugindo da água como ameaça, não chefe grande.
- **No app hoje:** a sala que inunda tem tempo de 10 s a 30 min e o mestre aperta Começar; o cronômetro troca um estado ao zerar, mas **não começa a enchente sozinho** (`01-mecanicas.md`, lacuna 4). Recomendo pôr a enchente do bolsão em ~3 min reais por faixa e o mestre clicar junto com o relógio.

### 3.8 Régua de complexidade (contada no esquema da §3.4)

- **Laços reais: 4** (H-A-B-C-H; H-C-D-H pelo leito; H-B-D-H pela grade; A-cidade-Castelo-H pela superfície).
- **Bifurcações com escolha: ~12** (3 no hub, 4 em A, 2 em B, 3 em C), **~16 com a grade 3 x 3** da §3.10, que também soma laços internos (não contados acima).
- **Gargalo duro: 1** (bolsão do Tri) com 3 soluções.
- **Becos: 3**, todos com prêmio.
- Alvo de sessão de 3 a 4 h com 4 a 6 jogadores: **12 a 18 lugares com conteúdo**, não mais (PALPITE de experiência de mesa, sem fonte). O mapa grande serve ao espaço; a contagem de lugares é o que pesa no tempo.

### 3.9 Onde discordo do 03

O `03-referencias-mapas.md` §6.2/6.3 propõe: quem **fecha** a comporta-mestra enche a cisterna e inunda o bolsão. Concordo com a cisterna, a comporta-mestra e o rio atrás da grade. Discordo de a cheia ser **disparada pelo grupo**:

- É uma armadilha que o jogador não tinha como prever. O resgate vira culpa, não tensão.
- O pedido é o Tri "prestes a inundar" **já ao chegar**; a cheia tem de vir antes do grupo.
- O cabo de guerra (drenar B ajuda e custa, o desvio alivia, a Grande Comporta congela) dá escolha com consequência sem punir a ignorância.

Fica do 03: a cisterna como "chefe" do mapa e a roda da comporta guardada longe (lá, o nicho das alavancas; aqui, a casa das máquinas em C).

### 3.10 Ajustes depois dos 5 mapas do dono (`06-referencias-do-dono.md`)

Os mapas que ele mandou batem com o esgoto real da §1 e mudam o desenho em 7 pontos:

1. **Malha com poço redondo nas junções:** vale no setor A e no coletor de B. Cada cruzamento importante tem um poço redondo, que serve de marco, de bifurcação de Melan e de lugar do poço de visita (Paris: 1 a cada ~33 casas). Fica mais laço e menos árvore, o princípio 1.
2. **Anel de canal em volta da sala:** o **bolsão do Tri fica dentro de um anel de água** que sai da cisterna. Para chegar a ele é preciso atravessar a água: nadar, esperar a drenagem ou usar a tábua de ponte. O "só passa depois de drenar" do dono ganha forma. Um segundo anel, em A, cerca o acampamento (item 6).
3. **Câmara de máquina:** já é o setor C. Ganha o painel "qual canal está aberto" da imagem 5. Junto com os manômetros do hub, é a legibilidade do princípio 5.
4. **Grade de câmaras (o labirinto dentro do labirinto):** proponho **3 x 3 em vez de 4 x 4**, no setor C, entre os fundos (onde chega a ponte baixa) e a sala da roda. São 9 câmaras e 4 comportas de duas posições (16 combinações), e o painel da casa das máquinas mostra o estado. A 4 x 4 tem 16 câmaras e daria umas 9 a 12 comportas: em sessão de 3 a 4 h, com o mestre mexendo cada comporta na mão (lacuna 1 ainda aberta), toma a sessão (PALPITE de mesa). A grade é **trava mole**: o sifão e a porta emperrada continuam como outras rotas (princípio 7). É a pergunta 6.
5. **Rocha de 50 a 65%:** em 180 x 120 isso dá ~7.500 a 10.800 casas de túnel, canal e sala. Labirinto tem parede. Isso corrige o "quase sem paredes" do mapa dele (`05`) e ajuda a máquina (R6): menos água e gás para desenhar.
6. **Lugar de tema diferente e ponto de vida:** um **acampamento de égoutiers** em A, com luz quente e anel de água em volta. Alguém dá a dica nível 3 (§4) e vende corda ou máscara. A **caverna de fungos** da imagem 7 entra como borda natural da cisterna em D: a água que sai pela comporta-mestra cai no rio subterrâneo por ali.
7. **Luz que guia:** verde frio nos canais (já é a névoa verde do dono), quente nas salas seguras (acampamento, sala da roda, plataforma do Tri). A cor diz onde está a água e onde está o abrigo, sem placa. E há **três escalas de passagem**, como no real: canal (coletor de 2 a 3 casas), galeria seca de 2 casas (só andável na Baixa) e cano de rastejar de 1 casa (o esgoto local de Londres, ~0,9 m), este só como atalho secreto curto.

Nada disso muda o laço da §3.4: entra dentro dele.

---

## 4. O fluxo do puzzle, em 10 passos, e a dica escalonada

1. Descer do Castelo ao hub. Ver os 3 manômetros (A seco, B cheio, cisterna no vermelho) e a Grande Comporta sem roda. Ouvir o Tri ao longe.
2. Tentar C: porta emperrada. Arrombar (barulho, +1) ou deixar para depois.
3. Explorar A: placas de rua, ratos, o beco do tanque com o diário (esquema das válvulas).
4. Girar a Válvula de B: B baixa; o manômetro da cisterna sobe; relógio +1.
5. Atravessar B pela ponte baixa; no beco da caixa de areia, a lanterna e as pegadas do Tri. Ver a grade do fundo (trancada do outro lado).
6. Chegar aos fundos de C. Névoa e gás: banqueta ou canal.
7. Em C: pegar a roda; decidir a válvula de desvio (vertedouro desce o relógio 2). Quem nada pode ir já pelo sifão.
8. Abrir a porta de ferro por dentro e voltar ao hub pelo atalho.
9. Pôr a roda e fechar a Grande Comporta: a água para, o relógio congela, o leito seco abre até a cisterna.
10. Na cisterna: subir à comporta-mestra, abrir, relógio de corrida de 4 rodadas, soltar o Tri, sair pelo poço de visita final (ou pela grade de B).

**Dica escalonada** (uma por vez, quando a mesa travar por uns 10 min reais; regra de três pistas):

1. **O mundo fala:** som de água para o lado certo, o manômetro mexendo, o Tri gritando de onde está.
2. **Um teste dá a resposta:** Investigação ou ofício (engenharia, pedreiro) lê o esquema do diário ou a seta pintada pelos égoutiers.
3. **Um NPC diz:** o Tri grita "a roda fica na casa das máquinas!"; ou aparece um égoutier fugindo da água.
4. **O mestre diz direto**, fora do personagem, e o relógio não anda nesse minuto.

---

## 5. Riscos do projeto e como evitar

| # | Risco | Como evitar |
|---|---|---|
| R1 | **Labirinto que cansa:** corredor igual, beco vazio, se perder sem graça. | Poda de Melan antes de desenhar (todo trecho tem escolha ou conteúdo); 1 marco por setor (octógono, fornalha, cisterna de pilares, placas de rua); beco sempre com prêmio; poço de visita a cada ~33 casas como ponto de referência. |
| R2 | **Confusão do Templo da Água:** ninguém sabe o nível de cada parte. | Manômetros à vista no hub; consequência sempre visível; válvula de alívio desfaz tudo; nenhuma ação irreversível (sem chave gasta no lugar errado). |
| R3 | **Volta chata e quebra de ritmo.** | Cada volta passa por lugar mudado (água baixou); 3 atalhos que abrem por dentro; o relógio dá motivo para andar e não para varrer cada casa. |
| R4 | **Mestre sobrecarregado:** hoje a válvula do jogador não mexe na comporta nem na enchente; o mestre liga tudo na mão (`01-mecanicas.md`, lacuna 1). | Uma folha de 6 linhas "se girar X, faça Y no mapa e marque o relógio"; relógio físico ou cronômetro; com a lacuna 1 feita, quase tudo vira automático. |
| R5 | **O grupo se divide** (um nada pelo sifão, os outros vão pela comporta). | Deixar acontecer: o sifão leva só ao Tri, sem a saída; o mestre alterna cenas curtas; o relógio é um só para todos. |
| R6 | **Peso na máquina:** 21.600 casas com muita água, névoa, gás e enchente ao mesmo tempo, nunca medido. | Medir antes de construir os setores inteiros (cena de teste 180 x 120 só com água e gás); se pesar, cortar para ~150 x 100. |
| R7 | **Relógio punitivo** (o Tri morre e a sessão murcha). | Falhar empurra a cena para pior (§3.7), não acaba; relógio à vista para a pressa ser escolha do grupo. |
| R8 | **Fila indiana:** corredor de 1 casa com 6 fichas. | Elementar de 1 casa só em trechos curtos de A; o resto com 2 casas ou mais. |

### O que cada mecânica que falta custaria (custos de `01-mecanicas.md` §3: S, M, G)

| Precisa para este desenho | Lacuna no 01 | Custo | Sem ela, o mestre... |
|---|---|---|---|
| Válvula de B (objeto) baixando a água de B **e** subindo o manômetro da cisterna | 1 + 2 (estado alcança a água; uma válvula, várias águas) | M (a 1) + S (a 2 junto) | usa o pino Alavanca para B e mexe a cisterna na mão |
| Jogador fechar a Grande Comporta pela roda | 3 (comporta só do mestre) | S com a 1 | recebe o pedido e fecha na mão (clique direito) |
| Relógio começando a enchente do bolsão | 4 | S com a 1 / M sem | aperta Começar na enchente e no cronômetro juntos |
| Entrar no bolsão avisar e começar a cena | 5 (gatilho só avisa) | M | lê o aviso e começa na mão |
| Drenar a cisterna inteira de uma vez | 6 (alagado por setor) | S com a 1 / M | clica cada água |
| Água funda puxar dano ou "no peito" | 8 | M | narra e pede o teste |
| A roda da válvula girando junto | 10 | S | só narra |
| Som de água e cachoeira | 11 | S (arquivo) / M | usa som de sala por arquivo |

Leitura: **a lacuna 1 (M) destrava 4 das 8 linhas.** Sem nenhuma, o esgoto já se joga, com o mestre fazendo a ponte na mão.

---

## 6. O que perguntar ao dono

1. **Tamanho: 180 x 120 casas?** Recomendo sim (cabe no que já se mediu, 200 x 200, com folga). Alternativa: 150 x 100, se a cena de teste pesar.
2. **O Relógio da Cheia fica à vista dos jogadores?** Recomendo sim: a pressa vira escolha deles e o mestre não precisa lembrar de avisar.
3. **Se o relógio zerar, o Tri morre ou é arrastado para a grade (resgate mais caro)?** Recomendo arrastado: a sessão continua, e com mais drama.
4. **O jogador mexe nas comportas pela roda ou válvula, com "perguntar ao mestre"?** Recomendo sim (é a mesma pergunta 1 do `01-mecanicas.md`); muda a decisão de 14/12.
5. **Fazemos a lacuna 1 (estado mexe na água) antes de construir?** Recomendo sim: custo M e tira do mestre 4 das 8 ligações na mão.
6. **A grade de câmaras de religar comportas: 3 x 3 ou 4 x 4?** Recomendo 3 x 3 (9 câmaras, 4 comportas), pelo tempo de sessão e pelo trabalho do mestre (§3.10). A saída fica como decisão do Claude: poço de visita para a cidade, com o bueiro de A como volta ao Castelo.

---

## Fontes que não abri ou que falharam

- 403: Museum of London (Bazalgette), ICE (London sewer system), Zelda Dungeon (Templo da Água), transcrição do Boss Keys (Dark Souls), fórum 28dayslater (Fleet). Falha de TLS: blog de Steve Gaynor sobre hub de BioShock.
- Só trecho de busca (marcados PALPITE no texto): NIOSH 43% de mortes de socorristas; seção ovo 2:3 da Britannica 1911; Wind Waker; Dishonored; notícias de enxurrada (St. Paul, Chicago); *Prismatic Wasteland* (dado de alarme).
- Medidas de banqueta de Paris e altura das galerias por tipo: não achei a tabela oficial (o museu numera os tipos 1 a 13 sem medidas).
- Nenhuma página trouxe instruções para o agente.
