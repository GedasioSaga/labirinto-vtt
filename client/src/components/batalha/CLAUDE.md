# client/src/components/batalha: as telas da batalha One Piece

## O que mora aqui
As telas React da batalha, do mestre e do jogador. São 162 arquivos de código.
- Telas do mestre: `BatalhaDoMestre.tsx` (1.027), `PainelDoMestre.tsx`, `FaixaDoMestre.tsx`, `IncluirNaBatalha.tsx`, `RetomarBatalhaDialog.tsx`, `menuDaCartaDoMestre.ts`, `passarVezDoMestre.ts`.
- Tela do jogador: `BatalhaDoJogador.tsx` (832). Ela lê só o recorte do host (`batalhaEstado`, `batalhaEfeitos`) e manda pedidos. A caixa REAÇÃO sai de `reacoesDaCaixa`, com as técnicas de `tecnicasDaReacao` (`regras/batalha/reacao.ts`, a mesma leitura do portão do host).
- Peças que a janela da batalha ou o site também importam: `MiraDoGolpe.tsx` (979), `PassivasDaBatalha.tsx` ⚠ (1.447), `EfeitosDaBatalha.tsx`, `MenuDaCarta`, `regraDaMira`, `ladosDaMira`.
- `dadosDoMenu.ts` (971): a fachada que monta os dados do menu da carta. Ficaram nela os golpes (`golpesDeHabilidade` `:461`, `golpesDeAtaque` `:726`, os de item), as armas, as recargas, a conta do golpe e a leitura do cartão (`leituraDoCartao` `:140`). O resto mora em `doMenu/` e a fachada reexporta tudo, então quem está fora da pasta importa de `dadosDoMenu`, como sempre:
  - `doMenu/tipos.ts`: os tipos que o menu entrega às telas (`GolpeNaTela`, `DanoNaTela`, `BalaNaTela`, `OpcaoNaTela`, `CuraNaMira`).
  - `doMenu/tiposDaMira.ts`: os tipos da mira (`AlvoNaMira`, `GradeDaMira`, `MiraDoRecorte`, `AberturaDaMira`).
  - `doMenu/alvosDaMira.ts`: os alvos da mira (`alvoDaMira`, `alvosDoRecorte`, `curaNoAlvoDaMira` `:29`), quem vem marcado ao abrir, quem a área pega e o alcance na mira.
  - `doMenu/ordemDaMira.ts`: a ordem da mira, as posições da tela e o "só se" na tela.
  - `doMenu/daVez.ts`: os pips da vez e `combateDoJogador`.
  - `doMenu/textos.ts`: `formatarNumero`, a ação, o custo, o tempo e `danoNaTela`.
  - `doMenu/reacaoEEfeitos.ts`: as saídas da reação, os efeitos tocáveis e o texto dos testes.
  - `doMenu/caracterizacao.test.ts`: prende a lista de exports da fachada e os textos puros. Rode-o antes e depois de mexer na pasta.
- `MiraDoGolpe.tsx` (979): o componente da mira e o estado dela. As partes moram em `daMiraDoGolpe/` e a mira reexporta o que exportava (`pedidoDoGolpe`, `corDoGolpe`, `ChipsDaOpcao`, `MarcasDaMira`):
  - `pedidoDaMira.ts` (`EscolhaDaMira`, `pedidoDoGolpe`), `textosDaMira.ts` (as notas, o lado, a cor do golpe), `OpcaoDeBala.tsx` e `pecasDaMira.tsx` (chips, pergunta, miniatura, marcas no mapa);
  - `LinhaDoAlvo.tsx` (uma linha da lista de alvos), `ChavesDosAjustes.tsx` (Surpresa e Perfurante) e `SeloDaMira.tsx`: só desenham; o estado fica na mira, que passa os valores e ouve as mudanças;
  - `alturaDaMira.ts` (`useAlturaDaMira`): mede o `max-height` da mira ao abrir e a cada `resize` (o teto do menu que a cerca, a caixa fixa, o mínimo de 260 px);
  - `miraNoChao.ts` (`miraParaOChao`): monta a `MiraNoMapa` que vai ao chão e o `fio` da mesa; mostrar e apagar continuam no efeito da mira;
  - `caracterizacao.test.tsx`: a digital do HTML, os pedidos e as recusas da mira, a altura medida e a mira no chão (linha virada, centro na casa e na ficha, sem grade, ao fechar). Rode-o antes e depois de mexer na mira.
- Subpastas: `editor/` (as peças do construtor de mecânicas, como `editor/pecas/PecaTransformacao.tsx`), `alcance/`, `acumulador/`, `blocos/`, `doMenu/` e `daMiraDoGolpe/` (acima).
- `contratoDoCombate.testkit.ts` + `contratoDoCombate.test.ts`: o contrato do combate. Ele monta host (`criarBatalhaNoHost`) e jogador de verdade.

## O que NÃO mora aqui
- Conta de regra: alcance, mira, esquiva, reação, dano. Isso é de `lib/batalha/` (e de `regras/` depois da Fase 2). Tela que calcula a própria conta faz o site e o app divergirem.
- Estado vivo: fica em `stores/batalhaFabrica.ts` e `stores/batalha/`.
- Rede: fica em `net/batalhaNoHost.ts` e `net/protocoloDaBatalha.ts`. Aqui só entram os tipos do protocolo (`MiraNaMesaNoFio`, `BatalhaMiraMessage`).
- A segunda janela do mestre: fica em `batalhaJanela/`, que importa daqui e só mostra o espelho.

## Imports
- Pode importar `lib/` (é o grosso, cerca de 370 imports), `stores/` (os do mestre), os tipos de `net/protocoloDaBatalha` e os módulos de câmera e efeito de `pixi/` (`cameraDaBatalha`, `impactoNasFichas`).
- Rede com valor, nunca. A única exceção é `contratoDoCombate.testkit.ts`, que é teste.
- **Quem importa daqui:**
  - o editor do mestre;
  - a página do jogador (`player/main.tsx`, `PlayerFicha.tsx`, `TableScreen.tsx`);
  - a janela da batalha (`batalhaJanela/`);
  - **o site do Lobby** (`lobby-site/telas/treino/ArenaDaLuta.tsx`, `hudDaLuta.ts`, `grade/GradeDaArena.tsx`, `telas/luta/PainelDoArbitro.tsx`).
- `BatalhaDoJogador.tsx` importa `stores/batalha/miraNaMesa`, e essa store vai junto para o site. Não ponha store só do mestre em arquivo que o jogador ou o site usam.

## Plano de corte (Fase 3, item 5)
- Os acima de 1.000 linhas: `PassivasDaBatalha.tsx` (1.447) e `BatalhaDoMestre.tsx` (1.027). A guarda os mantém na catraca: só podem diminuir. `dadosDoMenu.ts` já desceu para 971 (Fase 3, faixa C, rodada 1) e `MiraDoGolpe.tsx` para 979 (rodada 2).
- Antes de partir, as contas que estão em `dadosDoMenu.ts` e `MiraDoGolpe.tsx` vão para `lib/batalha/` ou `regras/` (Fase 2). Depois a tela se divide por parte visível: menu, mira, faixa, reação.
- O passo a passo de cada pedaço:
  1. Teste de caracterização.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- 46 arquivos de teste. Um arquivo: `cd client; npx vitest run src/components/batalha/MiraDoGolpe.travada.test.tsx`.
- Os mais largos:
  - `contratoDoCombate.test.ts` (host e jogador juntos);
  - `enquantoLigadaNosLeitores.test.ts`;
  - os `*NaMira.test.ts`.
- e2e:
  - `mesa-trava-da-mira-em-janela.spec.ts`;
  - `task-jornada-alvos-do-golpe.spec.ts`;
  - os `lab-*.spec.ts` (por exemplo `lab-l7-mira-travada.spec.ts`, `lab-l6f-mira-provocada-pela-lan.spec.ts`);
  - os `*-jogadora.spec.ts`.
- Mudou algo que o site usa? `cd client; npm run build:lobby` compila o site, mas não mostra a tela. Se você não abriu o treino do site no navegador, diga isso ao dono.

## Pegadinhas reais
- **Três telas usam o mesmo arquivo:** o app do mestre, a página do jogador e o site do Lobby. Confira as três.
- **A janela da batalha não aplica nada.** Botão em `batalhaJanela/` só manda pedido à `main` (`janela_batalha.rs`, `batalhaJanela/protocolo.ts`).
- **Toda mecânica nova entra no balanceador** (`lib/treino/balanceador.ts`). Efeito novo vira opção liga/desliga com valor, editável no `editor/`.
- **Uma coisa, um lugar.** O editor não pode ter o mesmo campo duas vezes (texto e peça). A carta é gerada das peças.
