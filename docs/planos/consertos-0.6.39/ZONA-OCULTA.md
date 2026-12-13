# Plano: a zona oculta não sai do mestre e não aparece na tela

Só li código; não rodei nada. Salvei cópias dos diffs antigos no scratchpad, fora do repo. Caminhos a partir de `C:\dev\labirinto\client\src\`.

## 1. Como acontece hoje
1. `lib/nevoa/faseDasZonasOcultas.ts:29-33`: pega as zonas ativas do mapa do mestre, com o anel exato.
2. `lib/nevoa/faseDasParedesTetosEVisao.ts:390`: monta `concealed` (zona menos as células do pincel). `lib/fogFilter.ts:493` devolve esse valor.
3. `net/sessao/recorteNaSessao.ts:353`: põe no `snapshot`. `net/viewPatch.ts:557` repete no `view.patch`.
4. `player/conexao/despachoDaTela.ts:45` lê. `player/vista/nevoaNaCena.ts:189-195` pinta preto opaco.

**Canais com o polígono exato:**
- `concealed` no snapshot e no patch.
- Tela da mesa: `net/sessao/esperasEMesaNaSessao.ts:409`.
- Outros andares: `net/sessao/vistaECadernoNaSessao.ts:410`.
- Piso de baixo: `lib/fogFilter.ts:625`, no patch como `ocultoDeBaixo` (`viewPatch.ts:584`).
- Espiar pela passagem: `lib/fogFilter.ts:757`.

**Canais que entregam a forma sem esse campo:**
- **Explorado:** `blocked = concealRings` (`faseDasParedesTetosEVisao.ts:358`) faz `markRings` pular a zona (`recorteNaSessao.ts:266`). Vai um buraco com o formato dela. Igual em planta revelada, mapa dado e mesa retomada (`salaSecreta.ts:90,106`; `memoriaNaSessao.ts:60`).
- **Paredes:** cortadas na borda, com id `~pincelN` mesmo sem pincel (`faseDaMemoria.ts:566`, `pincelNoChao.ts:127`).
- **Visão enviada:** perto de sala escura, a borda da zona vira sombra (`veils`, linha 423).
- **Água, penhasco, barranco, abismo, texturas, neblina e ambiente:** cortados na zona (`faseDosComodos.ts:219`, usado em `faseDoPacote.ts:179-217` e `fogFilter.ts:297-323`).
- **Comportamento:** colega some ao pisar nela (`faseDasFichasELuzes.ts:192`). Sinal, marca, laser e régua falham só ali (`sinaisNaSessao.ts:102,351,521`; `pistasEMapasNaSessao.ts:277`). A caminhada é recusada (`movimentoNaSessao.ts:63`).

Nome, id e células do pincel já não saem (`faseDoPacote.ts:466`).

## 2. O conserto antigo
**Ideia:** para o jogador a zona é chão comum. O polígono não viaja, a memória a marca como chão, e só o conteúdo some. Parede que atravessa sai inteira; forma que entra na zona sai recortada.

- **Ainda vale:** `concealed` vazio, memória sem buraco, parede inteira, porta escondida virando parede lisa, colega visível, véu do escuro, recorte de chão e sala que entram.
- **A main já tem o modelo pronto:** a sala secreta fechada virou "chão vazio" na memória (N3), e água e pincel passam por ela (F-N04/F-N08). É estender essa regra à zona.
- **Dispensável:** `visionWithoutZoneShadows` (cerca de 70 linhas). Desde o FX-SEG-A, parede inteira dentro da zona não tapa (`authorityWalls`, linha 590). Basta estender ao trecho escondido da parede que termina nela.
- **Já resolvido:** o ciclo de import do pincel (`revealBrushCell.ts` é folha).
- **Impossível:** cherry-pick. `fogFilter.ts` virou fachada, e o antigo não conhece água, barranco, texturas, terreno alto nem a sala secreta N3.

## 3. Menor mudança, em etapas
**Etapa 1: tira o polígono e o buraco do fio** (40 a 60 linhas)
- `lib/fogFilter.ts`: linha 493 devolve `concealed: []` e linha 757 (espiada) também. Cala os 6 canais de uma vez, sem mexer no jogador nem no protocolo: o leitor exige a lista (`leitoresDaVista.ts:63`, `espiar.ts:266`) e site ou página antiga continuam lendo. Linha 494: `blocked` passa a ser só os retângulos do pincel (`sightRects`).
- `lib/nevoa/salaSecreta.ts`: `playerBlockedRings` e `memoryVetoRings` sem as zonas; `memoryBlockedRings` sai. `playerHiddenRings` **fica como está** (resgate de ficha fora do chão).
- `net/sessao/memoriaNaSessao.ts:60`: para de apagar a zona na retomada.
- `net/sessao/revelacoesDoMestreNaSessao.ts:319`: a sala toda sob a zona continua não podendo ser dada (senão o explorado ganha a forma dela).
- O `concealed` interno continua existindo: o véu do escuro e o perigo o usam.

**Etapa 2: a tela não denuncia** (150 a 220 linhas, boa parte num módulo novo, `lib/nevoa/zonaComoChao.ts`: `faseDasParedesTetosEVisao.ts` já tem 947 linhas e a trava é 1.000)
- `faseDasParedesTetosEVisao.ts` e `faseDaMemoria.ts`: parede com as duas pontas fora sai inteira. A que termina na zona é cortada igual no pacote e nas duas visões. Porta escondida no meio da parede entra em `secretDoorIds` e sai lisa. O véu só vale para sala escura que não sai no pacote.
- `pincelNoChao.ts`: id sem `~pincel`.
- `faseDosComodos.ts`, `faseDoPacote.ts`, `fogFilter.ts`: terreno atravessa a zona como atravessa a sala secreta, e o que mora nela não sai. Atenção à chave do cache da água (`faseDosComodos.ts:230`). Sala ou desenho com a maior parte na zona não sai.
- `faseDasFichasELuzes.ts`: ficha de colega e a tocha dela seguem a visão; NPC continua escondido.

**Etapa 3: forma que só ENTRA na zona** (corredor, nicho): portar o recorte geométrico para `lib/nevoa/recorteNaZona.ts` (450 a 550 linhas). Hoje essas formas já vão inteiras no fio e só o preto as cobre, então sem esta etapa passam a **aparecer**. O código antigo cobre peça de chão, Sala e desenho; textura pintada é caso novo.

**Escolha:** 1 e 2 em commits separados, publicadas juntas. Só a 1 deixaria vãos na parede e corredores à mostra. Antes de publicar, contar nos mapas do dono quantas zonas têm chão, sala ou textura entrando pela borda: se houver, a 3 entra na mesma versão.
**Rejeitadas:** pintar com a cor do chão no navegador (o polígono continua no fio); apagar o campo do protocolo (quebra site e página antiga).

## 4. Riscos
- **Mestre:** nada muda no editor (`pixi/drawConcealZones.ts` lê o mapa dele). O aviso visual do limite da zona para o jogador some.
- **Quem já explorou:** a mesa salva já tem o buraco gravado e ele continua viajando até o jogador rever o lugar. Sugiro preencher na retomada quando toda a volta da zona está explorada (cerca de 15 linhas). Zona posta sobre algo já visto: o item some e, na volta, pode piscar como "mudou" (`player/revisitChanges.ts:380`).
- **Revelar de novo:** a área já aparece como chão explorado. Pelo modo memória, o conteúdo deve surgir só ao ser visto, e não de longe (não conferido em teste).
- **Andar:** o clique dentro da zona passa a ser aceito. Parede escondida ainda barra a ficha.
- **Parede que termina na zona:** a ponta cortada no pacote ainda marca um ponto da borda. É um limite aceito.
- **Batalha:** não achei uso de `concealed` em `components/batalha` nem `lib/batalha`. O esbarrão (`movimentoNaSessao.ts:72`) pode marcar como revelada uma parede de dentro da zona; o recorte continua a cortando. Efeito na tela da luta: não conferido.
- **Mapas salvos:** formato não muda.
- **Outros caminhos:** se a pasta da campanha no Lobby deixa um jogador ler o mapa do mestre: não conferido.

## 5. Testes
- **Do commit antigo, quase como estão** (todos `.test.ts`): `net/hostSession.zonaOculta`, `net/hostBridge.zonaOculta`, `lib/espiar.zonaOculta` (menos o caso em que o leitor descarta `concealed`). Exceções: o caso do corredor recortado é da etapa 3; a ficha de colega é da 2.
- **Com ajuste:** `lib/fogFilter.zonaOculta` e `lib/fogFilter.zonaNaParede` (a maior parte é da etapa 3); `lib/fogFilter.sombraNaZona` (reescrever os casos em que a parede que termina na zona ainda tapa; a main já decidiu o contrário).
- **Atuais que esperam o preto ou o veto:** `e2e/task-conceal-zone.spec.ts` (linhas 152-162; e o Espião da Bia passa a aparecer), `e2e/task-jornada-pincel-revelar-esconder.spec.ts` (testes 1 e 2, talvez 3 e 4), `e2e/task-caminhos-clique-para-andar.spec.ts:307`. Unidade:
  - `lib/`: `fogFilter.test.ts:327`, `fogFilter.pincel`, `fogFilter.revelarEscolhidos`, `fogFilter.companheiro`, `fogFilter.portaSecretaZona`, `fogFilter.cenaEscura`, `nomesDosLugares`, `espiar`.
  - `net/hostSession.*`: `test.ts:124`, `andares`, `pincel`, `revelarEscolhidos`, `caminhada`, `ecoDoSinal`, `laserJogador`, `marcaDestino`, `reguaColega`, `passarMapa`, `retomarExploracao`, `revelarPlanta`, `contornoMapaGrande`.
  - `player/PlayerView.nomesDosLugares`.
  - A lista sai de busca e do diff antigo; a exata só rodando.
- **Teste único que prova** (novo, em `net/hostSession.zonaOculta.test.ts`): duas mesas iguais, uma com zona, alçapão e NPC escondidos e outra sem nada disso. O jogador entra, olha, sai e volta. **As mensagens das duas mesas têm de ser idênticas.** Pega polígono, explorado, parede, visão e id de uma vez. Repetir o molde para andares, mesa, espiada e planta revelada. Na tela, vale o teste 2 de `task-jornada-zona-oculta-sem-buraco`, que sozinho não basta: no fio só olha nome, pino e `concealed`.

## 6. Tamanho
- **Etapas 1 e 2:** 200 a 280 linhas de produção em 11 a 13 arquivos, mais cerca de 20 arquivos de teste (900 a 1.200 linhas, a maioria portada).
- **Etapa 3:** mais 450 a 550 linhas em 4 arquivos e cerca de 400 de teste.
- **Um programador só, em sequência:** as etapas mexem nas mesmas fases. A 1 é curta; a 2 é onde mora o risco.

## Próximo passo
- **Esperar a suíte completa terminar.** Depois `programador`: teste das duas mesas vermelho → etapa 1 → etapa 2 → atualizar `lib/nevoa/CLAUDE.md`. Em seguida `auditor-seguranca` lê o fio.
- **Perguntas ao dono:** (a) a ficha de um colega que pisa na zona continua visível? Recomendo sim: sumir só ali marca o lugar. (b) Ele esconde corredores e salas pela metade com a zona? Se sim, a etapa 3 entra na mesma versão.
