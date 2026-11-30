# Fechaduras: minigames para abrir portas trancadas

## O pedido (30/11/2026, ~20h, literal)

> "Eu quero fazer algo na porta eu quero adicionar um minigame para abrir portas trancadas 1-lock pick porta simples de madeira, para fazer o minigame tem que ter o item lock pick ae você adiciona 2-É tipo um maquinario que tem que colocar na forma certa para abrir tudo certinho e tambem pode ter ou não um peça faltando, isso é para porta de ferro. 3-Eu quero um para porta tecnologia que tem que colocar uma senha e queria pelo menos mais 3 tipos você decide"

Os 3 a mais são decisão do Claude: Cofre de disco, Selo rúnico e Arrombar.

## Os 6 tipos

Cada porta trancada pode ter uma fechadura. Toda fechadura tem **dificuldade** (Fácil, Normal, Difícil; padrão Normal) e as opções do tipo, todas com padrão. "Tentar de novo" é sempre possível, salvo o que a opção do tipo diz.

| # | Tipo | Porta sugerida | O que o jogador faz | Ao falhar | Opções da porta (padrão) |
|---|------|----------------|---------------------|-----------|--------------------------|
| 1 | **Lock pick** | madeira simples | Gira a tensão e acha o ponto de cada pino antes de o tempo acabar (tensão demais quebra). **Exige um "Lock pick" na mochila** (o host recusa sem ele). | O lock pick pode quebrar e sair da mochila: Fácil 10%, Normal 25%, Difícil 40%. | "O lock pick pode quebrar" (ligado) |
| 2 | **Mecanismo** | ferro | Engrenagens e alavancas a pôr na forma certa até tudo encaixar. Pode faltar uma peça: o encaixe vazio aparece e só fecha com o item na mochila (gasta a peça). | Nada quebra; tenta de novo. | "Falta uma peça" (desligado), o nome da peça (item) e "onde ela está" (nota só do mestre) |
| 3 | **Senha** | tecnologia | Teclado: digita a senha e confere. A senha **nunca** viaja ao jogador: o host confere. | Senha errada. Pode travar depois de N erros (aí só o mestre destrava). | Senha ("1234"), dica (vazia), "Trava depois de N erros" (0 = nunca) |
| 4 | **Cofre de disco** | cofre | Gira o disco e sente/ouve o clique de cada número (a combinação sai da semente da porta). | Nada quebra; tenta de novo. | Só a dificuldade (quantos números e o tamanho da janela do clique) |
| 5 | **Selo rúnico** | pedra antiga | Anéis que giram juntos (girar um arrasta o vizinho) até alinhar os símbolos. | Nada quebra; tenta de novo. | Só a dificuldade (número de anéis e acoplamento) |
| 6 | **Arrombar** | qualquer porta | Sem ferramenta: barra de força com tempo; a Força da ficha alarga a janela boa. | Faz barulho: o mestre lê no aviso. Pode cansar: a ficha espera N s para tentar de novo. | "Faz barulho" (ligado), "Cansa" (desligado; 10 s quando ligado) |

Há um 7º tipo, **De mentira**, só para as provas do núcleo (não aparece no editor; abre num clique).

## Modelo de dados

- A fechadura mora **na porta**: `DoorState.fechadura?: Fechadura` (`client/src/lib/fechaduras/tipos.ts`). Campo opcional: porta sem fechadura é igual a hoje, e mapa salvo antes abre igual (sem linha de migração).
- Do disco só volta fechadura bem formada (`fechaduraLida`, `lib/fechaduras/fechadura.ts`); torta some, e a porta volta a ser só do mestre.
- Só vale com a porta **trancada**: destrancada, a porta abre com o toque de sempre.
- A senha errada conta em `fechadura.erros` (gravado pelo host no mapa do mestre); "Destravar" no editor zera.
- O jogador recebe a fechadura **só enquanto a porta está trancada** e **sem o segredo** (senha, erros, trava, onde está a peça): `fechaduraParaOJogador`, em `lib/fogFilter.ts:withoutLock`. Isto diz ao jogador que a porta está trancada; é de propósito (o cadeado, o teclado e o disco se veem).

## Quem joga

- **Jogador:** com a ficha dele encostada numa porta trancada que tem fechadura, a coluna das ações do lugar ganha **"Tentar abrir"** (mesma pílula do "Espiar"). Abre a moldura do minigame na tela dele.
- **Mestre:** no editor da porta, ficha **"Fechadura"** (tipo, dificuldade, opções) e **"Testar a fechadura"**: joga ali mesmo, sem rede, sem consequência (nada quebra, nada trava, a porta não muda).

## Via de rede (uma coisa, um lugar; sem tocar em `net/protocol.ts`)

Reaproveita as mensagens do puzzle (`net/protocoloDoPuzzle.ts`) com o selo `fechadura:<wallId>` no `desafioId`:

- jogador → host: `puzzle.entrar` (abriu o minigame; o host confere e recusa cedo se faltar o lock pick, a porta travou, ficha longe ou cansada), `puzzle.acao` com a ação `{ tipo: 'fechadura', jogada }` (`venceu`, `falhou` ou `senha` com a tentativa) e `puzzle.sair`;
- host → jogador: `puzzle.recusado` (motivos novos em `TEXTO_DA_RECUSA`), `puzzle.castigo` (erro `fechadura`: falhou, quebrou, senha errada, travou) e `puzzle.resolvido` com `abriuPorta`.
- O host (`net/fechaduraNoHost.ts`, chamado de `hostSession.handlePuzzle`) é a autoridade: alcance, porta trancada, item, trava, cansaço, a senha e os sorteios (quebrar). O resultado vira `AppliedPuzzle` (`net/puzzleNoHost.ts`): destranca e abre a porta (`abrirPorta`), tira o lock pick quebrado ou a peça gasta da mochila, grava os erros da senha, e o aviso vai ao mestre.
- **Confiança:** nos jogos de destreza o host não re-simula a partida; confia no "venceu" do jogador (LAN entre amigos). A senha é a exceção: nunca sai do host.

## Arquivos (recorte para os agentes)

Núcleo (F0, este plano):

- `client/src/lib/fechaduras/` — `tipos.ts` (modelo, nomes, tetos), `fechadura.ts` (leitura, padrão, recorte do jogador, senha, selo), `lockPick.ts` (o item), `roboDeGente.ts` (o robô que joga como gente, metas).
- `client/src/net/fechaduraNoHost.ts` — regra do host, pura.
- `client/src/fechaduras/` — `registro.ts` (os 7 tipos), `tipos.ts` (contrato da tela e do robô), `MolduraDaFechadura.tsx` + `moldura.css` (abrir, fechar, desistir, venceu, falhou), `TelaProvisoria.tsx` (o tipo de mentira e o lugar de cada tela ainda não feita).
- `client/src/components/fechaduras/CampoDaFechadura.tsx` (editor do mestre + Testar) e `client/src/player/fechadura/FechaduraDoJogador.tsx` ("Tentar abrir").

Cada tipo tem a **sua pasta**, já criada com o lugar de cada coisa — `client/src/fechaduras/<tipo>/logica.ts` (regra pura, determinística por semente, e as metas), `robo.ts` (o robô do tipo; `null` = ainda não feito), `Tela.tsx` (a tela; hoje a provisória) e `<tipo>.css`. Quem constrói um tipo edita **só a pasta dele** (e põe provas em `docs/design/fechaduras/<tipo>/`); mudança no núcleo vai como pendência para este plano.

- **2 agentes em paralelo:** A (destreza) = `lockpick`, `cofre`, `arrombar`; B (quebra-cabeça) = `mecanismo`, `senha`, `runas`.
- **3 agentes:** G1 = `lockpick` + `arrombar`; G2 = `cofre` + `runas`; G3 = `mecanismo` + `senha`.

## Contrato de cada tipo

- A tela recebe `PropsDaTela` (`fechaduras/tipos.ts`): a fechadura (sem segredo no jogador), a semente, o movimento reduzido, `aoTerminar({ tipo: 'venceu' | 'falhou' })`, `aoTentarSenha(tentativa)` (só a Senha) e o último aviso do host.
- O robô é `RoboDaFechadura(fechadura, robo: RoboDeGente) => PartidaDoRobo` e joga a `logica.ts` do tipo, sem tela.
- Quando o robô do tipo fica pronto, o `registro.test.ts` passa a cobrar as metas dele.

## Metas do teste de jogos (regra global `~/.claude/rules/teste-de-jogos.md`)

1. **Robô que joga como gente** (`criarRoboDeGente`: reação ~250 ms + variação, nunca abaixo de 150 ms, erro aleatório, semente fixa). Com relógio (Lock pick, Cofre, Runas, Arrombar), 200 partidas por dificuldade:
   - Fácil: abre **>= 90%** em até **45 s**;
   - Normal: **60% a 80%** em até **60 s**;
   - Difícil: **25% a 45%** em até **90 s**.
   - Senha e Mecanismo, sem relógio: medir passos e erros; a Senha certa sempre abre e a errada nunca.
2. **Gráfico do estado** a cada 0,1 s sem render; as propriedades viram teste.
3. **Folha de contato** 12-16 quadros numa imagem, com o tempo embaixo.
4. **Som medido** em render offline: LUFS integrado entre -24 e -16, pico <= -1 dBFS, sem clique nem corte; entregar o `.wav` (medir não é ouvir).
5. **Travada:** p95 do quadro <= 20 ms e nenhuma tarefa longa >= 200 ms durante a jogada.
6. **Print só para layout**, 3 a 5, a 1280x800.
7. **O dono joga por último**: entregue como rascunho para jogar.

## Decisões do Claude (o dono não responde perguntas)

1. Fechadura opcional na porta, só vale trancada; mapa antigo igual.
2. Rede pelo selo `fechadura:<wallId>` sobre as mensagens do puzzle (sem `net/protocol.ts`).
3. O jogador vê a fechadura enquanto trancada, sem segredo (revela "trancada" nessas portas; o cadeado se vê).
4. Lock pick: item de nome "Lock pick" (comparado como o "Abre com": sem caixa, aparado), id fixo `item_lock_pick`, categoria Ferramenta; o editor oferece "Pôr o Lock pick no Acervo".
5. Chance de quebrar o lock pick ao falhar: 10% / 25% / 40%; sorteio no host.
6. Senha: até 12 letras ou números, sem diferença de maiúscula; trava opcional depois de N erros.
7. Arrombar "cansa" = a ficha espera N s (10 s) antes da próxima tentativa nesta porta; o cansaço mora na sessão do host.
8. "Testar a fechadura" do mestre é local, sem consequência.
9. Tipo "De mentira" para as provas do núcleo, fora do editor.
10. A linha "no registro" do mestre é o aviso do puzzle (toast); sem "Ver" para a fechadura.

## FORA DO ARTEFATO: sobreposição com a "fechadura com segredo" do pino (achada na F0)

Já existe (commits `637cdfd71` e `4ce790042`, 24/09/2026) a **fechadura com segredo no PINO**: o pino `exclamacao` com `Pin.segredo = { resposta, forma: 'teclado' | 'volantes', abrePorta? }`; o jogador digita (teclado) ou gira (volantes) no cartão do pino, o host confere sem mandar a resposta e destranca a porta ligada ou a passagem. Endereços: `client/src/lib/pinLock.ts` (`lockAccepts`, `normalizeLockAnswer`, `publicLockOf`), `client/src/player/PlayerLockPad.tsx`, `client/src/components/PinLockControls.tsx`, `client/src/net/hostSession.ts` (a parte "fechadura com segredo"), `client/src/lib/fogFilter.fechadura.test.ts`.

A **Senha** (tipo 3) e o **Cofre de disco** (tipo 4, parecido com os volantes) desta fechadura de porta se sobrepõem a ela. Não decidido na F0 (a fechadura da porta mora na porta; a do pino continua igual). Recomendação do Claude para o orquestrador: a tela da Senha da porta **reaproveita** o teclado do pino (`PlayerLockPad`) e a conferência (`normalizeLockAnswer`), em vez de um segundo teclado; e o editor do pino passa a sugerir "ponha a fechadura na própria porta" quando o `abrePorta` aponta uma porta. Até a decisão, `senhaConfere` (`lib/fechaduras/fechadura.ts`) é uma segunda conferência de senha: pendência abaixo.

## Pendências (nada fica para trás)

- [ ] Decidir a sobreposição com a fechadura com segredo do pino (seção acima) antes de o G3 construir a Senha.
- [ ] `DoorState.fechadura` e `Pin.fechadura` (a forma pública do pino no recorte) têm o mesmo nome em objetos diferentes; renomear um deles se confundir.

- [ ] Telas, lógica e robôs dos 6 tipos (G1, G2, G3), com as 7 camadas do teste de jogos.
- [ ] Arrombar: a Força da ficha alarga a janela (o tipo lê a Força; o núcleo ainda não passa a ficha à tela).
- [ ] Mecanismo: mostrar ao jogador se a ficha tem a peça antes de jogar (hoje o host recusa só no "venceu").
- [ ] Registro persistente das tentativas na página Jogos (hoje é o aviso).
- [ ] Desenho da fechadura no mapa (cadeado, teclado, disco) em `pixi/drawDoors.ts`.

## Estado

- F0 (núcleo): pronta. Modelo, disco, recorte, host, item Lock pick, editor com "Testar a fechadura", "Tentar abrir" e a moldura, o registro com os 7 tipos e as 6 pastas reservadas (tela provisória: "Abrir"/"Falhar"; na Senha, campo e "Conferir"). Provas: `lib/mapFile.fechadura.test.ts`, `lib/fogFilter.fechaduraDaPorta.test.ts`, `net/fechaduraNoHost.test.ts`, `lib/fechaduras/roboDeGente.test.ts`, `fechaduras/registro.test.ts` e a jornada só de cliques `client/e2e/fechadura-nucleo-tentar-abrir.spec.ts` (tipo De mentira).
- A jornada usa o tipo De mentira de propósito: continua valendo quando as telas de verdade entrarem.
