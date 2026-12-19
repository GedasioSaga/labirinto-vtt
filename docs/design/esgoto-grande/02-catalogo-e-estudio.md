# Esgoto grande, fase 1, parte 2: o que existe de arte, o que falta e como se faz

Feito pelo Claude em 19/12/2026 (17:58, hora do `date`), só leitura do código, de `docs/design/` e do estúdio
`~/jogos/texturas-labirinto`. Pedido: PEDIDOS.md, "O ESGOTO GRANDE", 19/12 17:50. 1 casa = 1,5 m. **PALPITE** marca o que
não foi conferido no arquivo.

---

## 1. O que JÁ EXISTE para esgoto

### 1.1 Objetos (ferramenta Objeto)

Fonte do nome e do tamanho: `client/src/lib/mobilia/pecasNovas.ts` (linhas 596 a 900). Versões: `lib/mobilia/versoes.ts`.
Desenho: `client/src/texturas/meioTermo/moveis/<tipo>.ts`, arte por código no motor do Meio-Termo. O grupo **Esgoto e
canal** (`doGrupoDoObjeto/grupoPorTipo.ts:323` e `:450-460`) tem 9 peças hoje, e o teto do grupo é 30.

| Peça (tipo) | Casas | Versões | Como fica no esgoto |
|---|---|---|---|
| Cano (`cano`) | 1x1, estica | Reto, Cotovelo, Junção em T, Com válvula; material ferro, latão, cobre, inox, barro | O tubo deitado no chão com flanges, ferrugem, limo e poça de vazamento. Emenda pela grade: dá para montar a rede de canos. |
| Saída de esgoto (`saidaDeEsgoto`) | 1x1 | Seca, Escorrendo (fio de água animado) | A boca de cano na parede soltando água no canal. Pequena: serve para cano, não para túnel. |
| Comporta (`comporta`) | 2x1 | Fechada, Aberta; **troca no jogo** | Pilares de pedra, folha de tábuas, pórtico de ferro com volante vermelho. Com "Corta a água" seca o rio até a foz (`lib/agua/comporta.ts`). É a única peça com troca em jogo. |
| Bueiro (`bueiro`) | 1x1 | Fechado, Aberto | Grade rente com moldura de pedra; aberto, a tampa ao lado. |
| Ralo de masmorra (`raloDeMasmorra`) | 1x1 | Seco, Transbordando | Grelha de piso; transbordando serve de ralo da sala que inunda. |
| Grade de corredor (`gradeDeCorredor`) | 2x0,25 | Inteira, Arrombada | Grade de barras de pé atravessando a passagem. Não sobe (é desenho fixo). |
| Degraus para o canal (`degrausParaOCanal`) | 1x2 | não | Descem da beira até a água. Na Água Alta ficam cobertos (`docs/design/agua-niveis/`). |
| Cisterna (`cisterna`) | 3x3 | Com água, Seca | Boca redonda de pedra com água parada. |
| Fungos pequenos, médios, grandes (`fungosPequenos/Medios/Grandes`) | 1x1, 2x2, 3x3 | não | Cachos de fungo claro no tijolo. Fraqueza anotada: o pequeno vira manchinha (PEDIDOS.md:660). |
| Ponte (`ponte`) | 4x1 | Forma Madeira, Pedra, Corda, **Laje** (a laje é do esgoto, 08/12) | Atravessa o canal; na Água Alta a água a cobre e, com "Barra a passagem", não se passa (`lib/agua/regra.ts`). |
| Passarela de tábuas (`passarelaDeTabuas`) | 3x1 | não | Tábuas sobre a água ou a lama. |
| Ponte de pedra quebrada, de tábuas quebrada (`ponteDePedraQuebrada`, `ponteDeTabuasQuebrada`) | 4x1 | não | Ponte que não leva ao outro lado: serve de beco sem saída. |
| Ponte de corrente, ponte levadiça, ponte sobre pilares | 4x1, 3x2, 5x2 | não | Do castelo e do templo; a de corrente cabe num poço fundo. |
| Manivela de válvula (`manivelaDeValvula`) | 1x1, de frente | não, só enfeite | Roda grande de cinco raios num cano que sai do piso, encostada na parede. Lê bem de longe. |
| Painel de válvulas (`painelDeValvulas`) | 2x1, de frente | não | Chapa com manômetros: casa de máquinas do esgoto. |
| Alavanca de parede, de chão, painel de alavancas | 0,75, 1x1, 1,5x0,75 | não | O enfeite das alavancas; quem liga a água é o **pino** Alavanca (`lib/lever.ts:39`, `aguaLigada`: troca Alta e Baixa). |
| Tubulão, tubulão em pé, feixe de canos (`tubulao`, `tubulaoVertical`, `feixeDeCanos`) | 3x3, 4x4, 4x1 | tubulão: Reto, Cotovelo, T, Com válvula, Boca aberta e outras; feixe: Reto, Cotovelo, Descendo no ralo | Os canos grossos da fábrica; servem de cano-mestre do esgoto. |
| Bomba de pistão, roda d'água (`bombaDePistao`, `rodaDagua`) | 3x2, 3x2 | não | Casa de bombas do esgoto. |
| Escada de marinheiro (`escadaDeMarinheiro`), escada de mão | 1x3, 0,5x1,5 | Inteira, Com gaiola, Partida / Encostada, Deitada | A escada de ferro que sobe ao bueiro. |
| Alçapão (`alcapao`) | 1x1 | Fechado, Aberto | Passagem para o nível de baixo. |
| Corrente, corrente pendurada, guincho de corrente | 1x1, 1x1, 1,5x1,5 | pendurada: Com gancho, Com grilhão | O mecanismo da grade e da comporta. |
| Teia de aranha, ossos, crânio, ossada gigante | 1x1, 1,5x1, 0,5, 4x3 | não | O canto esquecido; a ossada gigante para a criatura do esgoto. |
| Monte de entulho, escombros de pedra, barril quebrado, caixote, cama de trapos | 1,5x1,25, 2x2, 1x1, 1x0,7, 1x2 | não | Desabamento que fecha caminho; o acampamento de quem se perdeu (o Tri). |
| Tocha de parede, lanterna gradeada de parede, lampião | 0,4x0,5, 0,4x0,5, 0,5 | tocha: cor da chama | A luz do esgoto (tocha e lampião acendem e apagam). |
| Pilar, coluna lisa, coluna quebrada | 1x1, 1x1, 2x1 | não | O suporte da abóbada. |
| Cascata em degraus (`cascataEmDegraus`) | 2x3 | não | Do templo; serve de queda entre dois níveis de canal. |
| Portão com grade levadiça (`portaoComGradeLevadica`) | 4x2 | não | Do castelo: o portão de pedra com grade. No esgoto do castelo, a entrada. |

### 1.2 Chão (ferramenta Texturas e o material do piso)

O id da biblioteca serve no pincel Texturas e no **material** da peça de chão (`FloorPiece.material`,
`types/mapa/chaoEAgua.ts:91`). Fonte: `client/src/texturas/embutidas.ts:1439-1568`; o desenho é `texturas/chaos/<id>.ts`.

| Textura (id) | Como fica no esgoto | Estado |
|---|---|---|
| **Cartão Esgoto**: Lajotas (`lajotas-do-esgoto`), Galeria redonda (`galeria-redonda`), Tijolo (`tijolo-de-esgoto`) | Lajotas quadradas molhadas; anéis de galeria para a sala redonda e o túnel; tijolo molhado com poças | Tijolo no app desde a v0.6.13 (`9c37456cb`); lajotas e galeria desde a v0.6.31 (`d52e3a76f`). Fraqueza anotada: as lajotas repetem de longe (PEDIDOS.md:660). |
| Pedras com lama, Pedra com musgo, Rocha de caverna, Ladrilho azulado, Piso de masmorra, Paralelepípedo | Chão de galeria velha, do castelo e da caverna; o ladrilho é o que o dono usa hoje | No app |
| Chão de metal: Grade (`chao-de-metal-grade`), Chapa xadrez, Placas; Grade sobre o composto | Passarela de grade vista de cima (só textura, sem guarda-corpo) | No app |
| Rua de lama, Terra rachada, Cascalho | Fundo de canal sem água, se for preciso | No app |

### 1.3 Parede (material da parede com textura)

Fonte: `types/mapa/paredes.ts:42-75` e `client/src/texturas/paredes/catalogo.ts`; imagens em
`client/src/texturas/paredes/imagens/<id>.png`, geradas no estúdio em Python.

| Material | Como fica no esgoto |
|---|---|
| **Tijolo com limo** (`tijolo-com-limo`, lote L05, feito para o esgoto) | Tijolo pardo e lavado com junta verde de limo. A parede principal do esgoto. No app desde a v0.6.13. |
| Pedra com musgo, Rocha de caverna, Castelo, Pedra de fortaleza | Galeria de cantaria do castelo e a caverna que o esgoto corta |
| Parede de canos (`parede-de-canos`), Ferro, Ferro remendado, Concreto | Casa de bombas e trecho moderno |
| Janela com grade (`Wall.janela` + `Wall.grade`, `paredes.ts:183-189`) | A grade de prisão no traço: deixa ver e barra o passo |

### 1.4 Carimbos

Fonte: `client/src/carimbos/novos/<id>.ts` e `carimbos/embutidos.ts:1300`.

- **Do esgoto e da sujeira:** Poça de esgoto (`poca-de-esgoto`), Limo, Musgo, Lama, Mancha de ferrugem, Lixo espalhado, Ratos,
  Ossos espalhados, Rachadura no chão, Vapor de cano, Espuma d'água, Mato na fresta, Fuligem, Cabos no chão, Seixos, Poça.
- **Clima e luz:** Nuvem de fumaça escura, Nuvem de gás roxo, Cogumelos que brilham, Morcegos, Clarão de janela (a luz deitada
  no piso, que serve de base para a luz do bueiro).

### 1.5 Água, gás, fumaça e neblina (não são material: são ferramentas próprias)

- **Água** (`types/mapa/chaoEAgua.ts:201`): cor pronta **Água de esgoto** (`#3b4c3c`, sujeira boiando, `lib/agua/campo.ts:71`);
  rio com beira de pedra (`beira: 'pedra'`), anel, nível **Alta/Baixa** (troca em 1,2 s, a laje encharca e seca em 8 s,
  `lib/agua/trocaDeNivel.ts`), "Barra a passagem", rio seco pela comporta e a **sala que inunda** (`enchente`, nível 0 a 100,
  ralo de origem, `lib/agua/enchente.ts`). A cachoeira existe (`lib/agua/cachoeira.ts`); fraqueza anotada: cortina fraca.
- **Perigo:** Poça (`LiquidoDaPoca`: água, sangue, óleo, lama, ácido, lava) e Gás pintado (`types/mapa/gas.ts`), que vira a
  "névoa tóxica densa" aprovada hoje (PEDIDOS.md:20, aplicação em andamento).
- **Ambiente:** Neblina do mapa e pincel de Neblina com cor (`types/mapa/ambiente.ts:21-54`), efeito Fumaça, chão molhado
  (`pixi/chaoMolhado.ts`), zona de perigo de fumaça e vapor por sala (`Hazard`).
- **Porta:** a animação "Grade que sobe" (`client/src/animacoes/porta/grade.ts`, 600 ms, som de grade) já está no pacote.
- **Plataforma que sobe e desce** na mesma cena (`types/mapa/plataformas.ts`: madeira, metal, gaiola).

### 1.6 O que o `docs/design/esgoto/` já fez

- `texturas/gerar-folha.mjs` + `folha.png` (08/12): monta no editor de verdade o cartão Esgoto (lajotas, galeria redonda,
  tijolo) a 25, 50 e 100% e a Água de esgoto ao lado da de pântano. **Entrou no app** (v0.6.31).
- `objetos/folha.png` (08/12): fungos nos 3 tamanhos, degraus para o canal, cisterna e as 4 formas da ponte (madeira, pedra,
  corda, laje) sobre a água verde. **Entrou no app** (commit `4c3f9f25a`, v0.6.31).
- `provas/cano-recortado` e `provas/regressao-0632`: provas de conserto (o cano recortado e uma regressão da 0.6.32 na borda
  da água do jogador), não arte nova.
- O lote L05 do plano de arte por tema (`docs/design/arte-temas/PLANO.md:324-336`: cano, saída, comporta, versões do bueiro,
  do ralo e da grade, limo, tijolo de esgoto, tijolo com limo) está todo no app (limo, chão e parede desde a v0.6.13, conferido; as peças, PALPITE da mesma época); folha em `docs/design/arte-temas/folhas/L05.png`.

---

## 2. O que FALTA, em ordem de impacto

Critério: primeiro o que faz a mecânica ser lida pelo jogador (água alta e baixa, válvula, comporta, sala que inunda), depois o
que dá cara e caminho ao labirinto. **Var.** = variação de peça que já existe (versão nova ou forma nova). Esforço: S = um
desenhista, sem regra nova; M = desenho com versões ou animação já existente; G = desenho mais regra ou animação nova.

O estilo meio-termo vale para todos (`docs/design/ESTILO-DO-RPG.md`): contorno no tom escuro da própria cor, nunca preto; cores
contidas (a água e o limo verde-oliva, nunca verde-limão, regra 5); formas grandes e calmas, sem micro-detalhe repetido; o que
diz "o que é" tem de ler a 25% (como os flanges do cano).

| # | Peça | Tipo | Casas | Função de jogo | Versão meio-termo | Esf. |
|---|---|---|---|---|---|---|
| 1 | **Grade de canal** | objeto, **Var.** da grade de corredor | 2 a 4 x 0,5 (estica) | Barra o passo e deixa a água e a visão passarem. Baixada, Erguida e Arrombada, com troca em jogo como a comporta. A peça que separa "parar a água" (comporta) de "abrir o caminho" (grade). | Barras de ferro escuro de cima, ponta clara; lixo e espuma juntados a montante; erguida, só a travessa e a sombra comprida | M (o desenho é S; a troca em jogo e o barrar o passo são regra, ver pergunta 2) |
| 2 | **Válvula de registro com estado** | objeto, **Var.** do Cano Com válvula | 1x1 | O jogador vê se a válvula está Aberta ou Fechada antes de mexer (ponteiro da haste, volante virado). Troca em jogo. Hoje a manivela é só enfeite e quem liga a água é o pino Alavanca. | O volante vermelho gasto do cano e da comporta (a família); seta pintada no corpo | S (desenho) + M se tiver troca em jogo |
| 3 | **Leito seco do canal** | chão novo (pode ser **Var.** de Pedras com lama) | textura | O que aparece quando a comporta seca o canal: lodo rachado, poças rasas, lixo e uma moeda. Sem ele o canal seco mostra o piso de baixo. | Pardo-esverdeado escuro, rachaduras largas e calmas (sem hachura), poças com brilho fraco | M |
| 4 | **Régua de nível e linha da enchente** | objeto de parede, de frente + carimbo | 0,5x1 (régua) | O jogador lê se a água está alta ou baixa e até onde a sala vai encher. Versões Baixa e Alta; o carimbo é a faixa encardida na parede na altura da cheia. | Régua de ferro com faixas brancas e vermelhas desbotadas, números grandes; a linha é uma mancha larga, não risco fino | S |
| 5 | **Ralo grande da enchente** | objeto, **Var.** do ralo de masmorra | 2x2 | Marca por onde a sala inunda (o `ralo` da enchente). Seco, Borbulhando (o fio de água/bolhas do animador) e Transbordando. | A grelha do ralo em ferro grosso dentro da moldura de cantaria, a água escura aparecendo entre as barras | S |
| 6 | **Boca de galeria** | objeto novo | 3x2 | De onde vem a água do canal: o túnel em arco na parede. Seca, Escorrendo, Jorrando (fio de água largo). Com a comporta fechada a montante, o mestre troca para Seca. | Arco de tijolo com limo, a escuridão do túnel em degradê (sem preto puro), a cortina de água caindo no canal | M |
| 7 | **Passarela de ferro em grade** | objeto, **Var.**: 5ª forma da ponte ("Grade") | 3x1 a 4x1 | Atravessa o canal por cima, com guarda-corpo. Dá ao mapa a regra "a passarela alta fica acima da Água Alta" se o dono quiser (hoje a Alta cobre toda ponte: regra nova, ver pergunta 2). | A grade da textura `chao-de-metal-grade` com o guarda-corpo de aço da fábrica, ferrugem nas pontas | M |
| 8 | **Porta estanque com volante** | animação de porta nova (pacote) | vão de porta | A porta de ferro que só abre depois de girar o volante: fecha uma ala do labirinto. Sai pelo pacote de animações, sem versão do app. | Folha de chapa rebitada, volante vermelho no meio que gira antes de a folha correr | M |
| 9 | **Comporta de ferro (eclusa)** | objeto, **Var.**: forma Ferro da comporta | 4x1 | Corta um canal largo (a comporta de hoje tem 2 casas; esticada, os pilares podem deformar, PALPITE). Herda Corta a água e a troca em jogo. | Folha de chapa com reforços em X, pórtico mais alto, o mesmo volante | M |
| 10 | **Cantaria do esgoto** | parede nova | parede | A galeria de pedra do castelo (o esgoto é o Subsolo 1 do Castelo): blocos grandes molhados, base mais escura com a linha da água. Casa com as Lajotas do esgoto. | Cinza-esverdeado frio, junta escura, limo só na base, nunca na parede inteira (regra da Tijolo com limo) | M |
| 11 | **Luz do bueiro** | carimbo, **Var.** do Clarão de janela | 2x2 a 3x3 | O feixe de luz redondo que cai do bueiro no teto, com a sombra da grade: marca uma saída e corta a neblina. | Disco de luz fria de beira mole, a grade em sombra, poeira no feixe (se ficar pesado, sem poeira) | S |
| 12 | **Arco de tijolo sobre o canal** | objeto novo | 3x1 (alto) | A abóbada que cruza a galeria a cada trecho: dá ritmo ao túnel longo e esconde o que vem depois. | Arco de tijolo com limo visto de cima e de lado, sombra comprida no chão | M |
| 13 | **Marcas pintadas da galeria** | carimbo novo, com variantes | 1x1 | Número da galeria, seta, X de perigo, marca de giz de quem se perdeu (o Tri deixou setas). Dá orientação e pista num labirinto. | Tinta branca e vermelha gasta, traço largo, nada de letra pequena | S |
| 14 | **Cano quebrado vazando** | versão nova do cano | 1x1 | Fonte de água da sala que inunda, ou o motivo de um trecho alagado. Vazando e Jorrando (fio de água). | O cano de ferro com a ponta rasgada, a poça espalhando | S |
| 15 | **Degraus largos para o canal** | **Var.** dos degraus | 3x2 | Rampa de entrada no canal raso; a Alta cobre e a Baixa revela (a regra já existe). | Mesmos degraus de cantaria, mais largos, limo na beira de baixo | S |
| 16 | **Pertences do Tri** | objeto novo | 1x1 | O acampamento do NPC perdido: mochila, lampião caído, cantil. Pista de que ele passou ali. | Lona e couro em pardo e verde-musgo, nada de cor forte | S |
| 17 | **Escotilha de ferro** | versão nova do alçapão | 1x1 | A passagem para o nível de baixo, trancada por volante. | Chapa redonda com volante pequeno | S |
| 18 | **Jangada de tábuas** | objeto novo | 2x1 | Atravessar a água alta. Só desenho: andar com a ficha em cima não existe (regra nova, fica fora se o dono não pedir). | Tábuas amarradas, uma vara apoiada | S (desenho), G (regra) |

Fora da lista, por já existirem e só precisarem de melhoria: as lajotas que repetem de longe, o fungo pequeno que vira
mancha e a cortina fraca da cachoeira (PEDIDOS.md:660). O Desenhado (3º estilo) não tem nenhuma peça de esgoto: no estilo
Desenhado o esgoto usa o desenho do Atual (PALPITE pelo `PLANO.md:16`, que diz isso para os objetos).

---

## 3. O pipeline de arte

### 3.1 Cada tipo de peça: onde nasce, como entra, quem aprova

O que foi conferido: o estúdio é uma cópia do projeto Godot do Desenhado mais o gerador de paredes em Python. **Ele não faz
objeto nem chão do estilo de hoje (o Atual, meio-termo)**: esses são código no app desde 28/11 (`arte-temas/PLANO.md:7`,
decisão do Claude) e a leva de objetos de 11/11 foi feita assim por decisão do dono (memória `objetos-95-em-lotes`).

| Peça | Onde nasce | Comando | O que sai | Como entra no app |
|---|---|---|---|---|
| **Objeto** (Atual) | App: `client/src/texturas/meioTermo/moveis/<tipo>.ts` (`montar<Tipo>`), versão em `moveis/versoes/<tipo>Versoes.ts` | não tem comando de geração: é código; a folha de aprovação vai para `docs/design/esgoto-grande/folhas/<id>.png` | O desenho, com material tingível, 3/4, sombra | Integrador: `lib/mobilia/tipos.ts` (`TIPOS_MOBILIA`), `pecasNovas.ts` (nome, tamanho, `PECAS_NOVAS_PRONTAS`, traço do Simples), `moveis/index.ts` (`MONTADORES`, `TIPOS_COM_TEXTURA`), `versoes.ts`, ícone, e as 4 coisas da regra da pasta: grupo (`grupoPorTipo.ts`), época (`epocaDoObjeto.ts`), palavras (`palavras.ts`) e uso (`usoDoObjeto.ts`). Sai com versão do app (o atualizador). |
| **Chão** (Atual, Texturas e material do piso) | App: `client/src/texturas/chaos/<id>.ts` (`cor(u, v)`) | código; folha pelo molde de `docs/design/esgoto/texturas/gerar-folha.mjs` (precisa do vite de pé) | A textura que repete, sem emenda | Uma linha em `texturas/embutidas.ts`, no cartão `forma: { grupo: 'esgoto' }`. Alternativa sem versão do app: `client/src/animacoes/textura/<id>.ts` + `.json` pelo pacote (`scripts/pacote-animacoes.cjs`); se a textura do pacote serve de material do piso, PALPITE. |
| **Parede** | Estúdio, Python (numpy e PIL): `prova/paredes/materiais/<id>.py`, um arquivo por material, molde `tijolo-com-limo.py`, usando `gerar_paredes_v2.py` | `python prova/paredes/materiais/<id>.py` na raiz do estúdio (o gerador inteiro roda em cerca de 30 s) | `exportado/paredes-v2/<id>.png` (folha de peças 512x512 com alfa) + `amostras/<id>.png` + `prova/paredes-novas/<id>-folha.png` e `.txt` | Copiar para `client/src/texturas/paredes/imagens/` e `imagens/amostras/`; a linha entra **no fim** de `MATERIAIS_DA_PAREDE` (a posição entra na semente das juntas) e o id em `MaterialDaParede` (`types/mapa/paredes.ts`). Versão do app. |
| **Carimbo** | App: `client/src/carimbos/novos/<id>.ts` | código | `DefinicaoDeCarimbo` | Linha em `carimbos/novos/index.ts`; ou pelo pacote (`animacoes/carimbo/<id>.ts`), sem versão do app. |
| **Animação de porta** (porta estanque) | App: `client/src/animacoes/porta/<id>.ts` + `<id>.json` (molde `grade.ts`) | `node scripts/pacote-animacoes.cjs` (confere) e `--publicar` depois da aprovação | Módulo ES assinado na release `animacoes` | O app pega ao abrir ou no botão "Procurar animações novas" (memória `transicoes-especiais`). |
| **Desenhado** (3º estilo, opcional) | Estúdio, Godot 4.7.2: `texturas/<id>/textura.gdshader` + `config.json`, molde `_modelo-movel/` ou `_modelo/` | Pela fila: `node ~/.claude/scripts/suite-lock.cjs --nome <id> -- "<Godot_v4.7.2-stable_win64_console.exe>" --path <projeto> --script res://scripts/exportar_uma.gd -- --textura=<id> --folha --prova=<pasta>` (com `SUITE_LOCK_DIR=~/.claude/state/godot-lock`). **Sem `--headless`**: no headless a espera não acaba. Folha do lote: `folha_do_lote_moveis.gd --familia=<id>` | `exportado/<id>/base-*.png`, `detalhes.png`, `textura.json`; folha em `prova/<id>/` | Copiar para `godot/desenhado/exportado/<id>/` do repo: o app lê por `import.meta.glob` (`client/src/texturas/desenhado/arquivos.ts:19`). Atenção: o README do estúdio ainda aponta para `C:/dev/labirinto-desenhado`, worktree obsoleto; o `--path` certo é o projeto do estúdio ou `godot/desenhado` do repo (PALPITE de qual é a fonte da verdade hoje). |

**O que o dono aprova antes:**
- Objeto e carimbo: a folha do lote (25, 50 e 100%, sobre o chão do esgoto), mandada também como página privada, porque imagem
  mandada solta não apareceu para ele (memória `objetos-95-em-lotes`). Ele pede refação pelo número.
- Chão e parede: a folha sobre o mapa real em 3 zooms, cores contidas, sem listra fina, sem emenda, sem repetição visível
  (memória `texturas-sem-estourar`). Partir das cores que ele já usa (o ladrilho e a neblina verde do esgoto dele).
- Animação (porta estanque): protótipo como página avulsa primeiro; depois o pacote (memória `transicoes-especiais`).
- Ordem dele que pesa aqui: mostrar imagem nas opções ambíguas; protótipo aprovado encerra as voltas; testes só os necessários.

**Tempo e cuidado (PALPITE, pela leva de 14/11: 152 itens em cerca de 4h30 com 7 desenhistas e 1 integrador):** S cerca de
20 a 40 min de desenhista; M cerca de 1 h; G 2 a 3 h mais a regra. Parede em Python: cerca de 1 h por material para acertar a
cor e a folha (o gerador roda em segundos). O integrador leva cerca de 30 min por lote mais os testes da área.

### 3.2 O que roda em paralelo e o que colide

- **Em paralelo, sem conflito:** cada desenhista só cria arquivos novos (`moveis/<tipo>.ts`, `moveis/versoes/<tipo>Versoes.ts`,
  `chaos/<id>.ts`, `carimbos/novos/<id>.ts`, `prova/paredes/materiais/<id>.py`, a folha). Isso já rodou com 7 desenhistas na
  main (14/11). Para esta frente o teto é 5 agentes (PEDIDOS.md:12).
- **Um integrador por vez:** `tipos.ts`, `pecasNovas.ts`, `moveis/index.ts`, `versoes.ts`, `grupoPorTipo.ts`, `palavras.ts`,
  `epocaDoObjeto.ts`, `usoDoObjeto.ts`, o arquivo de ícones, `embutidas.ts`, `carimbos/novos/index.ts`, `paredes/catalogo.ts`
  e `types/mapa/paredes.ts`. Peça nova muda as contas dos testes do menu e das categorias (`categorias.test.ts`,
  `lib/toolVariants.test.ts`, `components/Toolbar.test.tsx`): o integrador acerta isso junto.
- **Regra em jogo** (troca da grade, válvula com estado, passarela acima da Alta) mexe em `lib/agua/`, `net/` e no jogador:
  um dono só, em sequência, nunca junto do integrador.
- **Godot:** sempre pela fila (o cache `.godot/` estraga com dois ao mesmo tempo). Meio-Termo e Rust: 1 escritor por vez
  (memória do dono).

### 3.3 Há algo melhor que o Godot?

- **Objeto, chão e carimbo do estilo de hoje: o código do app é melhor que o Godot.** O motor do Meio-Termo já dá material
  tingível, versões, 3/4, sombra, Simples e a mesma cara das 522 peças do Objeto e da Construção (`epocaDoObjeto.ts`, 18/12). Feito no Godot, cada peça viraria PNG fixo, sem
  troca de material, e teria cara diferente das vizinhas.
- **Parede: Python no estúdio** (o formato 2 já é dele; aprovado pelo dono em 07/11).
- **Godot só para o Desenhado**, se o dono quiser o esgoto também no 3º estilo (depois, como lote à parte).
- **Blender (há MCP dele) não é recomendado:** o 3D por código foi recusado 3 vezes pelo dono (memória `judge-token-3d`).
- Proposta para o dono, então: "a arte nova do esgoto sai no código do app (objeto, chão, carimbo) e no Python do estúdio
  (parede); o Godot fica para o estilo Desenhado". Ver pergunta 1.

---

## 4. Perguntas ao dono

1. **Onde fazer a arte nova do esgoto?** Recomendo: objeto, chão e carimbo no código do app (a mesma cara das 522 peças que já existem, com
   material e versões) e parede no Python do estúdio; o Godot só se você quiser o esgoto também no estilo Desenhado.
2. **A grade de canal e a válvula mudam no meio do jogo, como a comporta?** Recomendo: sim para a grade (Baixada/Erguida, barra
   o passo) e para a válvula (mostra Aberta/Fechada), ligadas ao pino Alavanca que já troca a água. A passarela de ferro que
   fica acima da Água Alta fica para depois, se você quiser.
3. **Quantas peças nesta leva?** Recomendo: as 11 primeiras da lista (as que o jogador precisa para ler a água e os
   mecanismos), uma folha só para você aprovar, e o resto depois de você jogar o esgoto.
4. **O leito seco do canal pode ser uma textura nova** (lodo rachado com poças), ou serve a Pedras com lama que já existe?
   Recomendo: textura nova, porque o canal seco é o momento em que a comporta funciona e precisa ler na hora.
5. **Consertar junto as fraquezas antigas do esgoto** (lajotas que repetem de longe, fungo pequeno que vira mancha, cachoeira
   com cortina fraca)? Recomendo: sim, no mesmo lote, porque o esgoto grande vai usar as três o tempo todo.
