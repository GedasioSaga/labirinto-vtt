# Automação dos acionáveis: válvula, alavanca, roda e tudo que se puxa

19/12/2026, das 22h42 às 22h50 (hora do `date`). Só plano: nada de `client/src` mudou. Fontes: `docs/design/esgoto-grande/01`, `08`, `09`, `10`, as colas de `fatia/` e `grande/`, e o código citado linha a linha. Toda duração aqui é PALPITE.

## 1. O que o dono pediu

1. "Sim, eu quero [a válvula mexer sozinha na água]" (19/12, 22h41): é a P1 do plano 10.
2. "Objetos que são válvulas, alavancas e coisas puxáveis, é bom criar uma mecânica em cima disso, de automatizar certas coisas."
3. Depois, também por voz: "O jogador vai poder clicar nessas válvulas para mudar? Essa é a ideia." O toque é do jogador. O mestre também pode acionar.
4. Cada acionável leva uma **lista de efeitos** que acontecem sozinhos. Cada efeito liga e desliga e tem valor, sem nada embutido na peça (regra de 28/11, "tudo personalizável").
5. É do app inteiro, para qualquer mapa. O esgoto é o primeiro a usar, sem ligação feita à mão.

**O que ele NÃO pediu:** editor de código, "programação visual" com caixinhas e fios, nem linguagem de regra. O mestre configura com cliques numa ficha, e o jogador dispara tocando no objeto.

## 2. O que existe hoje

**Os acionáveis e o que cada um faz:**

| Acionável | Onde | O toque do JOGADOR faz | O "Acionar" do MESTRE faz |
|---|---|---|---|
| Pino **Alavanca** | `types/mapa/pinos.ts:495-508` (`portaLigada`, `aguaLigada`, `mudaOMundo`) | `pin.lever` → `handlePinLever` (`net/sessao/portasEPinosNaSessao.ts:590-631`). Uma água **ou** uma porta (`lib/lever.ts:136-140`). A água troca de nível **na hora, sem perguntar** (`:616-623`). A porta abre ou fecha, menos a trancada (`:625-631`). Com `mudaOMundo`, também pede a troca do estado | "Acionar agora" (`doApp/painelDoPino.ts:100-111`, `stores/mapa/fatiaDasSalasEPinos.ts:187`) chama `pullLever` (`lib/lever.ts:64-76`): mexe na porta ou na água, **nunca no estado**. É assimétrico com o toque do jogador |
| Objeto que muda o mundo (7: alavanca de parede e de chão, painel de alavancas, manivela de válvula, painel de válvulas, disjuntor, roda de empurrar) | `regras/mundoQueMuda.ts:28-36`, `Prop.mudaOMundo` (`types/mapa/objetos.ts:196`) | `objeto.acionar` (`player/conexao/pedidosDosMinigames.ts:414`) → `handleObjetoAcionar` (`portasEPinosNaSessao.ts:640-666`). Só **um estado** | Não achei botão de acionar o objeto (rg por "Acionar agora" só acha o pino). PALPITE |
| **Comporta** | `lib/agua/comporta.ts`, versões Fechada/Aberta (`lib/mobilia/versoes.ts:103`) | Nada: o jogador não aciona (decisão de 14/12; fora da lista `:28-36`) | Clique direito ou a ficha: `trocarComporta` (com empurrão e Ctrl+Z, `stores/CLAUDE.md`, "A comporta") |
| Minijogo **Alavanca da ponte ao vivo** | `net/alavancaNoHost.ts:16-27` | Partida no mestre; no fim abre a porta ligada | Começa a partida |
| Puzzle de tela | `puzzles/tipos.ts:228-239` | O desfecho dá item, moedas, documento e `abrePorta` | — |
| Fechadura e chave | `lib/fechaduras/tipos.ts:7`, `lib/doorKey.ts:17-19` | Minijogo, ou "Usar chave" sem o mestre (`09`, linha 2) | Destranca no painel da porta |

**Precedente que serve de molde:** o cronômetro já tem uma lista de ações ao zerar, cada uma com `ligada` e valor: frase, tremer, pausar e trocar estado (`regras/cronometro.ts`, `AcaoAoZerar`). É a forma que o dono descreveu.

**O que o estado da aventura move:** `aplicarEstadoNoMapa` (`lib/estadoDoMundo.ts:140-147`) grava o efeito na porta (aberta, fechada, trancada), no pino de viagem (passagem), na zona oculta (oculta, revelada) e na luz (acesa, apagada), em todas as cenas carregadas (`stores/aventura/fatiaDaMesa.ts:66-90`). Também anda a rotina de NPC (`planejarRotina`, `:74`).

**O que o estado NÃO alcança:**
- o nível da água (`Agua.nivel`); só o pino, com 1 água (`lib/lever.ts:39-42`);
- a comporta e a sala que inunda (lacuna 1 do `01`). A enchente tem regras puras com `agora` (`lib/agua/enchente.ts:186-203`), mas só o painel chama (`stores/mapa/fatiaDaEnchente.ts:80-82`);
- o vapor e a fumaça: o perigo não tem `porEstado` (`types/mapa/regioesEAreas.ts:69-76`); liga e desliga por `setRoomHazard` (`lib/hazards.ts:159`), à mão;
- o gás pintado: não tem campo de ligado (`types/mapa/gas.ts:38-45`);
- a esteira: `advanceConveyors` anda **todas** de uma vez, no botão (`lib/conveyors.ts:240`; `09`, linha 5);
- o som, o item, o cronômetro (este só recebe "trocar estado" ao zerar), e a versão do objeto. A manivela nem tem versões em `lib/mobilia/versoes.ts` (lacuna 10 do `01`).

**Como o toque do jogador vira ação do mestre (objeto):**
1. A página acha o objeto sob o dedo (`player/vista/toquesNaTela.ts`) e manda `objeto.acionar`.
2. O mestre confere:
   - jogando, e a cena não está pausada;
   - o limite de toques por jogador (`withinDoorLimit`, `portasEPinosNaSessao.ts:118`);
   - o objeto está no recorte DELE;
   - uma ficha dele encostada (`fichaAlcancaObjeto`, `:662`; a regra de alcance já existe).
3. A resposta é sempre `pin.lever.answer: pulled`, igual para todo objeto desses, ligado ou não (`:663-665`). As recusas são só `unavailable`, `far` e `stuck` (`net/protocolo/mensagensDoMestre.ts:66`), sem texto do mestre.
4. A ponte (`net/ponte/mundoQueMudaNaPonte.ts`) segue o `perguntar`:
   - ligado (o padrão, `regras/mundoQueMuda.ts:43-45`): Pedidos com Deixar e Recusar;
   - desligado: muda na hora, e o aviso traz Desfazer.
   - Puxar de novo enquanto o mestre decide não abre outro pedido (`:7`).
5. O app recalcula com o mundo da hora do Deixar e chama `trocarEstadoDoMundo` (`doApp/mundoQueMudaNoApp.ts:108-116`).
6. A jogadora recebe só o mundo depois, pelo recorte, e os recados do que as fichas dela viram ou ouviram (`net/CLAUDE.md:120`).

**Desfazer, hoje:** a mudança que veio do jogador entra por `applyPlayerChange` (`stores/mapStore.ts:429-437`) e fica **fora** do Ctrl+Z do mestre. Quem a desfaz é o botão Desfazer do aviso (`mundoQueMudaNoApp.ts:121-125`).

**As lacunas que esta mecânica fecha:**
- **Lacuna 1** do `01`: o estado não alcança água, comporta nem enchente.
- **Lacuna 2** do `01`: uma válvula mexe em uma água só.
- **Lacuna 5** do `01`: o gatilho de área só avisa. Fica para a v2, seção 3.
- **P6** do `08`: a esteira anda no botão.
- E as do `09`, linhas 4 e 5: o vapor não liga por estado; a patrulha é da sessão (saiu do desenho do 10).

**Contradições achadas (relato, nada resolvido em silêncio):**
- O `01` (lacuna 1) propõe "Depende de" no alvo: a água obedece a um estado. O dono agora descreve uma lista de efeitos no acionável. Esta proposta faz a lista e mantém o "Depende de" de hoje. Um efeito "trocar estado" liga as duas.
- O pedido deste plano diz que "o pino Alavanca é um minijogo do jogador". No código, o pino `alavanca` é um puxão simples (`handlePinLever`). O minijogo é outra coisa: a "Alavanca da ponte ao vivo" (`net/alavancaNoHost.ts`).
- A cola da Montante diz que o Registro da descarga "abre a comporta do tanque" (`grande/cola-do-mestre.md:68`). O pino não alcança comporta hoje. O próprio `grande/roteiro.md` marca esse ponto como PALPITE.

## 3. O desenho

**Dois modelos possíveis:**
- **A. "Depende de" no alvo**, como propõe o `01`.
- **B. Lista no acionável**, como pede o dono.

**Decisão do Claude, que o dono pode trocar:** B é a cara para o mestre ("esta válvula faz isto, isto e isto"). Por baixo, os efeitos chamam as regras puras que já existem.

**O dado (nomes de campo são PALPITE):** `automacao` opcional no `Prop` e no `Pin`. Mapa sem o campo abre e grava igual.

**Opções do acionável:**
- **quem aciona:** só o mestre / o jogador toca e o mestre aprova / o jogador toca e roda sozinho;
- **só de perto:** liga e desliga; o padrão é ligado, com a regra de alcance de hoje;
- **puxar de novo:** volta tudo / faz de novo / nada;
- **trava:** de 0 a 10 s, padrão 2. Toques dentro da trava não fazem nada;
- **emperrada quando:** um estado num valor, ou "falta o item X na mochila", com a frase que o jogador lê.

**Cada efeito, até 12 por acionável:** `ligado`, `tipo`, `alvo`, `valor`. Opcionais:
- **atraso**: de 0 a 60 s;
- **só se**: o estado X vale Y;
- **uma vez só**.

O efeito guarda o `antes` que a volta devolve, como o `GatilhoDoMundo.antes` (`types/mapa/estadoDoMundo.ts:38-41`).

**Ordem:** a lista roda de cima para baixo, num mapa por vez. A volta roda de baixo para cima, com o contrário de cada efeito: baixar e subir, abrir e fechar, ligar e desligar, +N e −N.

**Tipos de efeito da v1, pelo que o esgoto mais precisa:**

| # | Tipo | Valor | A regra que já existe e que o efeito chama |
|---|---|---|---|
| 1 | Trocar estado | estado e valor | `trocarEstadoDoMundo` (`stores/aventura/fatiaDaMesa.ts:66`) |
| 2 | Água: nível | Alta, Baixa ou inverter | `comNivelDaAgua` (`lib/lever.ts:50`) |
| 3 | Sala que inunda | começar (com "até onde"), pausar, esvaziar | `comEnchenteComecada`, `comEnchentePausada`, `comEnchenteEsvaziando` (`lib/agua/enchente.ts:186-198`) |
| 4 | Comporta | abrir ou fechar | `comComportaTrocada` (`lib/agua/comporta.ts:151`) + `comFichasEmpurradas` (`lib/agua/empurraoDaComporta.ts`) |
| 5 | Porta | abrir, fechar, trancar, destrancar | o `door` de sempre, como `pullLever` (`lib/lever.ts:74-75`) |
| 6 | Luz | acender ou apagar | `Light.apagada` (`types/mapa/luzes.ts:54`) |
| 7 | Vapor ou fumaça na sala | pôr ou tirar | `setRoomHazard` (`lib/hazards.ts:159`) |
| 8 | Gás pintado | ligar ou desligar | **campo novo** em `GasPintado` (`types/mapa/gas.ts:38`); desligado não pergunta nem desenha |
| 9 | Esteira | avançar 1 vez a da sala X, ou N rodadas, 1 a cada S s | **regra nova** por sala; hoje `advanceConveyors` anda todas (`lib/conveyors.ts:240`) |
| 10 | Relógio (cronômetro) | +/− segundos, começar, pausar | `stores/cronometroStore.ts`. Na cola, 1 segmento = 1 min (`fatia/cola-do-mestre.md:11`) |
| 11 | Avisar | frase a quem tocou, ou a quem está na sala; som de uma vez | `scene.note` (`net/CLAUDE.md:120`); o som pelos Sons ao vivo (`net/ponte/sonsAoVivoNaPonte.ts`), PALPITE se toca uma vez só |
| 12 | Versão do objeto | a roda gira, a alavanca baixa | `mobiliaVersao` + `trocaEmJogo` (`lib/mobilia/versoes.ts:47`). Só nos objetos que têm arte de versão: a manivela não tem |

**Fica para a v2:** gatilho de área (lacuna 5); "acionar outro acionável" (encadear); temporizador que repete sozinho; "o cronômetro chegou em X" disparando efeitos (o bolsão em 4, 6 e 8); condição com E e OU; dar item, dano, cutscene; alvo em outra cena (na v1, só a cena do acionável; o estado já cruza cenas).

**Onde mora:**
- **A ligação:** no mapa (`Prop` e `Pin`), como `mudaOMundo`. O alvo é um id da mesma cena.
- **A regra:** pura, em `client/src/regras/automacao.ts` (novo), sem React, Pixi, rede nem store (`regras/CLAUDE.md`, "A regra de pureza").
  - `planoDoToque(acionavel, mapa, estados, mochila)`: os efeitos que valem agora, ou a recusa.
  - `aplicarNoMapa(mapa, efeitos, agora, novoId)`: o mapa depois.
  - `pedidosForaDoMapa`: o que vai à aventura e à mesa (estado, relógio, aviso, som).
- **A jogadora:** nunca recebe a lista, como `mudaOMundo` (`regras/mundoQueMuda.ts:7-8`). O recorte é lista do que vai (`lib/fogFilter.ts`), então o campo novo fica de fora sem mexer lá. O teste de vazamento prova.

**O disparo pelo jogador (o caminho principal):**
1. A jogadora toca no objeto ou no pino no mapa dela. A mensagem é a de hoje (`objeto.acionar`, `pin.lever`): **o protocolo não muda para acionar**.
2. O mestre, a fonte da verdade, confere tudo o que já confere (seção 2). Depois confere a trava e o "emperrada quando".
3. O mestre aplica a lista conforme "quem aciona":
   - **sozinho:** aplica na hora, e o aviso traz Desfazer;
   - **aprova:** abre Pedidos com a prévia ("Ver a lista", como hoje);
   - **só o mestre:** recusa `unavailable`, igual a objeto enfeite.
4. O resultado chega a todos pelo recorte (`view.patch`), pelo recorte da enchente e pelos recados. Não há mensagem nova para isso.

**Recusa com frase:** "A válvula está emperrada: falta a engrenagem." Só quem tocou a recebe. Hoje a recusa não tem texto (`mensagensDoMestre.ts:66`), então a frase **muda o protocolo**: um campo opcional em `pin.lever.rejected`, com a versão em `net/protocolo/versaoDoProtocolo.ts`. O jogador antigo lê a frase de sempre.

**Dois toques seguidos, ou o mestre junto:**
- O host é um laço só e aplica um toque por vez.
- Com "aprova", há um pedido aberto por acionável, como hoje. O "Acionar" do mestre nesse meio fecha o pedido e aplica **uma** vez.
- Com "sozinho", o segundo toque dentro da trava responde `pulled` e não faz nada. Fora da trava, é a volta.
- Dois jogadores no mesmo instante: o segundo cai na trava. Não há efeito duplicado.

**O mestre aciona:** um botão "Acionar agora" na ficha do objeto e no pino roda a **mesma** lista. É um passo do Ctrl+Z dele (`withHistory`, como `fatiaDasSalasEPinos.ts:187-188`). Isso também acerta a assimetria de hoje: o "Acionar" do pino não troca o estado.

**Desfazer:**
- O toque do jogador é **uma** mudança, com Desfazer no aviso, como hoje.
- O Desfazer roda a volta inteira e cancela os efeitos com atraso que ainda não rodaram.
- O Ctrl+Z do mestre continua sem desfazer a mudança do jogador (`mapStore.ts:429`).

**Mapa antigo:** sem `automacao`, tudo igual. `portaLigada`, `aguaLigada` e `mudaOMundo` continuam valendo. Com os dois, o antigo roda primeiro e a lista depois. Não há conversão automática: a ficha oferece "Passar para a lista", com um clique.

**A comporta:** um efeito de válvula a abre e fecha. A comporta em si continua sem toque do jogador, salvo a decisão 3 da seção 7.

## 4. A tela do mestre

Na ficha do objeto (`components/livro/FichaDoObjeto.tsx`, ao lado de "Muda o mundo", `:23`) e no painel do pino (`components/PinControls.tsx`), uma seção nova: **"Ao acionar"**. A ficha só aparece nos objetos da lista (`regras/mundoQueMuda.ts:28-36`), na comporta e no pino Alavanca.

**No topo:**
- "Quem aciona: [Só eu] [O jogador, e eu aprovo] [O jogador, sozinho]";
- "[x] Só de perto";
- "Puxar de novo: [Volta tudo] [Faz de novo] [Nada]";
- "Emperrada quando: [estado] = [valor] / falta [item]", com a caixa da frase.

**Cada efeito numa linha:**
- o interruptor;
- a frase pronta ("Baixar a água **Coletor B**");
- o alvo, escolhido na lista ou com "apontar no mapa", que acende o alvo;
- o valor;
- "depois de [0] s", "só se..." e "uma vez só", que se abrem num clique.

**Embaixo:**
- "+ Efeito", com o menu em 5 grupos: Água, Portas e luz, Perigo, Mundo, Mesa;
- "Acionar agora";
- "Ver no mapa", que pisca todos os alvos.

**(i) A Válvula de B** (manivela de válvula, sala do coletor):
> Quem aciona: **O jogador, sozinho** · Só de perto · Puxar de novo: **Volta tudo**
> Emperrada quando: **Esgoto = Parado** → "A válvula não gira: o eixo-mestre está parado."
> 1. [ligado] Baixar a água **Coletor B**
> 2. [ligado] Subir a água **Tanque da Montante**
> 3. [ligado] Relógio da Cheia: **−1 min**
> 4. [ligado] Avisar quem tocou: "O manômetro da cisterna sobe."
> 5. [ligado] Girar o objeto (versão **Aberta**)

**(ii) A válvula do vapor** (Fornalha):
> Quem aciona: **O jogador, sozinho** · Puxar de novo: **Volta tudo**
> 1. [ligado] Pôr **vapor** na sala **Corredor do vapor**
> 2. [ligado] Fechar a porta **Caldeiras | Corredor**
> 3. [ligado] Fechar a porta **Corredor | Covil**
> 4. [desligado] Som: chiado (o mestre deixou pronto, mas desligado)

**(iii) O registro do resfriamento** (Fornalha):
> Quem aciona: **O jogador, e eu aprovo** · Puxar de novo: **Nada**
> 1. [ligado] Baixar a água **Canal do resfriamento**
> 2. [ligado] Destrancar e abrir a porta **Grade do resfriamento**
> 3. [ligado] Acender a luz **Luz verde da grade**
> 4. [ligado] Avisar a sala: "A água some pelo ralo; uma grade range."

**No aviso do toque:** "Bia girou a Válvula de B: 5 coisas mudaram · Ver a lista · Desfazer". Com "aprova", o mesmo texto vem com Deixar e Recusar, como hoje.

## 5. A fila de construção

Regra do dono: o aceite é escrito antes de codar. Um escritor por vez em `regras/`, `stores/` e `lib/agua`. As fatias de tela e de rede só correm em paralelo se os arquivos forem disjuntos.

**Ordem:** (a), (b), (e), (d), (c), (f). A (e) é o caminho principal. O montador do esgoto (`client/e2e/esgoto/`) escreve o JSON direto, então ele usa a lista antes da ficha existir.

| Fatia | O que | Arquivos | Aceite: "X até este comando passar" | Dono | PALPITE |
|---|---|---|---|---|---|
| (a) | Modelo, leitor tolerante, `planoDoToque` (ordem, volta, só se, uma vez só, emperrada, trava) | `types/mapa/automacao.ts` (novo), `regras/automacao.ts` (novo), `lib/doMapFile/automacaoDoArquivo.ts` (novo), uma linha em `lib/mapFile.ts` | `cd client; npx vitest run src/regras/automacao.test.ts`: o campo torto sai e o resto fica; o mapa sem o campo sai igual no `serializeMap`; a lista de 5 roda em ordem e a volta ao contrário; "uma vez só" não repete; emperrada devolve a frase | `programador-frontend` | 0,5 dia |
| (b) | Efeitos 1 a 6 aplicados no mapa: estado, nível, enchente, comporta com empurrão, porta, luz | `regras/automacao/efeitosDoMapa.ts` (novo). Só chama `lib/agua` e `lib/lever.ts`, sem editar | `npx vitest run src/regras/automacao.efeitos.test.ts`: o exemplo (i) baixa o Coletor e sobe o Tanque, e a volta devolve os dois; a ficha no leito sai quando a comporta abre; a enchente esvazia | o mesmo, depois da (a) | 1 dia |
| (e) | O toque do jogador, o "Acionar" do mestre, a trava, a recusa com frase, o Desfazer | `net/sessao/portasEPinosNaSessao.ts` (`handleObjetoAcionar`, `handlePinLever`), `net/ponte/automacaoNaPonte.ts` (novo, no molde de `mundoQueMudaNaPonte.ts`), `doApp/automacaoNoApp.ts` (novo), `net/protocolo/` (a frase), `player/conexao/despachoDosItens.ts:163` | (1) `npx vitest run src/net/hostSession.automacao.test.ts`: o recorte nunca leva a lista; a recusa chega só a quem tocou; 2 toques no mesmo instante dão 1 mudança; longe dá `far`. (2) `npx playwright test e2e/automacao-jornada.spec.ts`, com `e2e/helpers/lanDeMentira.ts`, só por gesto: a jogadora encosta e clica na válvula, o mestre não clica nada, e a água baixa **na tela dela**; com "aprova", o Deixar é o único clique do mestre | 1 escritor em `net/` | 1,5 dia |
| (d) | A ficha "Ao acionar" e o "Acionar agora" | `components/livro/AoAcionarFicha.tsx` (novo), `FichaDoObjeto.tsx`, `PinControls.tsx`, `stores/mapa/acoesDosObjetos.ts` (`updateProp`) | `npx playwright test e2e/ao-acionar-jornada.spec.ts`, só por gesto: o mestre monta o exemplo (iii) com cliques, aciona, e o Ctrl+Z devolve tudo num passo | `designer-opus` + `programador-frontend` | 1,5 dia |
| (c) | Efeitos 7 a 12: vapor, gás ligado, esteira por sala e por rodadas, relógio, aviso e som, versão | `regras/gas.ts` + `types/mapa/gas.ts` (campo novo), `lib/conveyors.ts` (avançar uma sala), `regras/automacao/efeitosDaMesa.ts` (novo) | `npx vitest run src/regras/automacao.mesa.test.ts src/regras/gas.test.ts`: o gás desligado não pergunta; a esteira de outra sala não anda; o atraso roda e o Desfazer o cancela | 1 escritor (gás e esteira) | 1,5 dia |
| (f) | Campanha, guarda, docs | `lib/campanhaInteira.idaEVolta.test.ts` (uma válvula com 3 efeitos, ao lado da roda e da Chave geral, `:342-343`) | `npx vitest run src/lib/campanhaInteira.idaEVolta.test.ts` e `node scripts/guarda-do-codigo.cjs` passam; a aventura antiga abre e regrava igual | `programador-frontend` | 0,5 dia |

**Depois da (f):** a T3b do plano 10 religa as válvulas do esgoto pela lista. O aceite dela: "ligações à mão contadas: 5 ou menos" (`10`, seção 6).

**A atualizar na mesma tarefa:**
- o `CLAUDE.md` de `regras/`, `net/`, `player/` e `stores/`. O `stores/CLAUDE.md` está sujo de outra frente: combinar antes de editar;
- um diagrama novo, `docs/diagrams/automacao-dos-acionaveis.html`: toque → mestre → efeitos → recorte. Hoje não há diagrama do mundo que muda no `INDEX.md`;
- a linha nova no `docs/diagrams/INDEX.md`.

## 6. Balanceador e regras do repo

- **Balanceador:** a regra vale para mecânica de batalha. Nenhum efeito da v1 tira vida nem mexe em turno, então **não se aplica**. Se a v2 trouxer "dano", ele entra no balanceador junto.
- **Teste da campanha inteira:** **aplica-se.** A lista mora no mapa, e o "uma vez só" e o `antes` são marcas gravadas. A fatia (f) trava a publicação.
- **Efeito novo vira opção liga/desliga com valor:** é o modelo inteiro. Cada efeito, a trava, o "só de perto" e a frase da recusa são opções. Nada vai embutido na manivela.
- **Catraca de 1.000 linhas:** a regra nasce em arquivos novos de `regras/automacao/`. `portasEPinosNaSessao.ts` tem 673 linhas: a lógica nova vai para a ponte nova, não para ele.

## 7. Riscos e decisões

**Riscos:**
- **Ordem:** dois efeitos no mesmo alvo (abrir e depois trancar a mesma porta). O último manda. A ficha avisa "dois efeitos na mesma porta". Uma porta com "Depende de" segue o estado, aplicado depois do efeito de porta.
- **Ciclo infinito:** a v1 não encadeia, então não há ciclo. Na v2, um teto de 1 nível e a lista do que já rodou.
- **Efeito que o mestre não vê** (outra sala, cena de fundo): o aviso diz a cena; "Ver a lista" e "Ver no mapa".
- **Vários jogadores de uma vez:** a trava e o laço único (seção 3).
- **Atraso e app fechado:** o atraso vive só no app aberto, como `EnchenteDaAgua.desde` (`types/mapa/chaoEAgua.ts:177`). Ao fechar, o que faltava se perde. Por isso o teto é 60 s.
- **Vazamento:** a recusa com frase conta que o objeto faz algo. É opção do mestre e vem desligada.
- **Desempenho:** a troca de nível já teve tarefas de 54 a 130 ms (`PEDIDOS.md:686`). Três águas e uma comporta num toque pode passar disso: medir na cena do esgoto contra `docs/desempenho/limites.json`. PALPITE de que piora.
- **Sujos de outras frentes:** `lib/vida/*`, `lib/caminhamento/*` e `stores/CLAUDE.md` não são desta mecânica. Nenhuma fatia os toca, salvo a linha do `stores/CLAUDE.md` na (f), combinada.

**Decisões do dono, uma por vez, nesta ordem:**
1. **O padrão de "quem aciona" num acionável novo.** Recomendo "o jogador, sozinho", com Desfazer no aviso: é o que ele pediu ("o jogador vai poder clicar para mudar"), e com um jogador só cada aprovação vira uma pausa visível. O mestre troca para "eu aprovo" nos que quiser vigiar.
2. **Puxar de novo volta tudo?** Recomendo sim por padrão: toda válvula do esgoto tem volta (regra do `08`). "Nada" fica para alavanca de uma vez só.
3. **A roda da Grande Comporta na mão do jogador** (lacuna 3 e P4; muda a decisão de 14/12). Recomendo sim, por um suporte acionável com "emperrada quando falta o item Roda" e o efeito "fechar comporta". A comporta em si continua sem toque direto.
4. **Atraso na v1, e o temporizador que repete na v2?** Recomendo assim: o atraso de até 60 s cobre "a água baixa e, 5 s depois, a grade range". O que repete e o "relógio chegou em X" pedem um relógio próprio.

**Decisões do Claude (o dono pode trocar):** a lista no acionável (modelo B); alvos só da mesma cena na v1; a trava de 2 s; até 12 efeitos; sem conversão automática dos mapas antigos.

## 8. O que o esgoto ganha

São as cerca de 12 ligações à mão do plano 10 (seção 5, "Sem a P1"). A lista de cada bloco foi lida em `fatia/cola-do-mestre.md:37-79` e em `grande/cola-do-mestre.md`. Onde o 10 só dá o número por setor, marquei a minha leitura.

| # | Ligação à mão hoje | Efeitos da v1 que a eliminam | Cai? |
|---|---|---|---|
| 1 | Válvula de B: o sifão em Baixa, o relógio +1, o manômetro | 2 (nível), 10 (relógio), 11 (avisar) | Sim |
| 2 | Válvula de desvio: o vertedouro em Alta, o relógio −2 só na 1ª vez | 2, 10 com "uma vez só" | Sim |
| 3 | Grande Comporta: fechar, pausar o bolsão, congelar o relógio | 4, 3, 10 (pausar), "emperrada quando falta a Roda" | Só com a decisão 3 |
| 4 | Comporta-mestra: desfazer o puxão antes da GC; depois abrir, esvaziar o bolsão | "emperrada quando GC = Aberta" ("o volante não cede"), 4, 3, 2 | Sim; a corrida de 4 rodadas fica à mão |
| 5 | O bolsão sobe quando o relógio passa por 4, 6 e 8 | Nenhum: quem dispara é o relógio, não um toque (v2) | Não (3 gestos) |
| 6 | Porta de ferro: arrombar, +1 no relógio | Não é acionável. A fechadura Arrombar já existe (`lib/fechaduras/tipos.ts:7`), mas o +1 sobra | Não |
| 7 | Montante: Registro da descarga (o tanque baixa, a comporta do tanque, a luz azul, −1 uma vez) | 2, 4, 6, 10 | Sim |
| 8 | Montante: a onda, "Avançar esteiras" a cada rodada | 9 (N rodadas, 1 a cada S s) | Sim |
| 9 | Fornalha: a válvula do vapor (vapor e 2 portas) | 7, 5 (exemplo ii) | Sim |
| 10 | Rio de Baixo: o registro do rio baixa o rio (minha leitura) | 2, 10 | Sim |
| 11 | Mercado: as bombas baixam o anel, −1 uma vez (minha leitura) | 2, 10 | Sim |
| 12 | Mercado: a descarga de emergência, +2 e a armadilha (minha leitura) | 2 ou 3, 10, 11 | Sim |

**Saldo:** caem 9, ou 10 com a decisão 3, **só se o toque do jogador rodar os efeitos sozinho** ("o jogador, sozinho"). Com "eu aprovo", cada uma vira 1 clique de Deixar, o que ainda é melhor que hoje (2 a 3 cliques em painéis diferentes, `10`, seção 5).

**Sobra à mão:** o bolsão em 4, 6 e 8; os arrombamentos e o +1 deles; a corrida da comporta-mestra; o clique do gás a cada entrada (fora da lista do 10); e a Grande Comporta, se a decisão 3 for não. São cerca de 4 a 5, dentro do "5 ou menos" da T3b. Com um jogador só, o toque dele é o caminho normal: nenhuma válvula espera o mestre.
