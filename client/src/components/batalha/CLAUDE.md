# client/src/components/batalha: as telas da batalha One Piece

## O que mora aqui
As telas React da batalha, do mestre e do jogador. São 185 arquivos de código, fora os testes.
- Telas do mestre: `BatalhaDoMestre.tsx` (822), `PainelDoMestre.tsx`, `FaixaDoMestre.tsx`, `IncluirNaBatalha.tsx`, `RetomarBatalhaDialog.tsx`, `menuDaCartaDoMestre.ts`, `passarVezDoMestre.ts`. A `FaixaDoMestre` também avisa quem saiu da ordem por ir para dentro de um veículo (`lib/veiculo/foraDaOrdem.ts`, 26/12/2026).
- `BatalhaDoMestre.tsx` (822): as telas da batalha do mestre (aba, menu do centro, reação no centro, efeitos, diálogos). As leituras moram em `daBatalhaDoMestre/` e ele reexporta o que exportava (`mesaAgora`, `ehDoMestre`, `MesaDaCena`, `golpesDaVezDoNpc`, `golpesDoContraDoNpc`, `sugestaoNaTela`):
  - `mesa.ts`: a `Mesa` (cena, fichas, personagens, sistema), lida no React (`useMesa`) ou fora dele (`mesaAgora`, para `batalhaJanela/espelhoOP.ts`), e `ehDoMestre`;
  - `menuDoNpc.ts`: o que o menu do NPC lê (os golpes da vez e do contra, com a trava e o bônus, o Invocar, o retrato dos requisitos, a ajuda, o Evoluir, os medidores, a sugestão na tela);
  - `caracterizacao.test.ts`: os exports e as leituras puras. Rode-o antes e depois de mexer, com `contraComAsPassivas.test.ts` e `lib/batalha/vistaDoJogador.lc3cg.test.ts`.
- O registro fixo na lateral (28/12/2026): `RegistroFixo.tsx` (o painel recolhível de `FaixaDaOrdem` e `FaixaDaOrdemDBT`: mapa, Arena, jogador e site), `registroAberto.ts` (aberto ou recolhido, uma escolha só no aparelho, dividida com o pé da `MesaDaBatalha`) e `VidasDaLinha.tsx` (a etiqueta do HP antes e depois; a conta e o que a jogadora pode ler moram em `regras/batalha/vidasNoRegistro.ts`). O aviso do Desfazer do mestre é a linha do pé dele (`aviso`, o texto vem de `avisoNoRegistro` da `toastStore`); com ele aberto a torrada não sai (`Toast.css`), a não ser que algo passe por cima desse pé (o menu do NPC em 1280): o painel mede e marca `data-aviso-coberto`, e aí quem diz o aviso é a torrada, no canto de baixo.
- Tela do jogador: `BatalhaDoJogador.tsx` (832). Ela lê só o recorte do host (`batalhaEstado`, `batalhaEfeitos`) e manda pedidos. A caixa REAÇÃO sai de `reacoesDaCaixa`, com as técnicas de `tecnicasDaReacao` (`regras/batalha/reacao.ts`, a mesma leitura do portão do host).
- Peças que a janela da batalha ou o site também importam: `MiraDoGolpe.tsx` (979), `PassivasDaBatalha.tsx` (328), `EfeitosDaBatalha.tsx`, `MenuDaCarta`, `regraDaMira`, `ladosDaMira`.
- `PassivasDaBatalha.tsx` (328): a fachada das passivas. Ficaram nela de onde a tela tira as passivas (`passivasNaCena`, `passivasNoRecorte`, `alvosDaOrdemParaPassiva`), a lista do menu (`ListaDePassivasDoMenu`) e as linhas da ficha (`PassivasDaFicha`). O resto mora em `daPassivasDaBatalha/` e a fachada reexporta tudo:
  - `tipos.ts` (`AlvoDaPassiva`, `PedirPassiva`) e `textosDaPassiva.ts` (o estado, o que ela faz, quando dispara, o custo, o nome curto, se o Ativar pergunta): contas puras;
  - `PainelDaPassiva.tsx`: o papel de uma passiva (a leitura, Ativar com alvo, custo e selo ajustável, Desligar, a carta por cima);
  - `lembretesNaTela.ts` (contas puras: `lembretesNaTela`, `lembreteDaRegraNaTela`, `recursosParaSair` e os tipos `Lembrete*NaTela`) e `LembretesDaPassiva.tsx` (a faixa: passiva, custo da forma, Sangramento, Preparação, Tentar sair);
  - `caracterizacao.test.tsx`: os exports, a digital do HTML das quatro telas e os pedidos. Rode-o antes e depois de mexer, com `stores/batalhaFabrica.sairPagandoOuTeste.test.ts`.
- `dadosDoMenu.ts` (971): a fachada que monta os dados do menu da carta. Ficaram nela os golpes (`golpesDeHabilidade` `:461`, `golpesDeAtaque` `:726`, os de item), as armas, as recargas, a conta do golpe e a leitura do cartão (`leituraDoCartao` `:140`). O resto mora em `doMenu/` e a fachada reexporta tudo, então quem está fora da pasta importa de `dadosDoMenu`, como sempre:
  - `doMenu/tipos.ts`: os tipos que o menu entrega às telas (`GolpeNaTela`, `DanoNaTela`, `BalaNaTela`, `OpcaoNaTela`, `CuraNaMira`).
  - `doMenu/tiposDaMira.ts`: os tipos da mira (`AlvoNaMira`, `GradeDaMira`, `MiraDoRecorte`, `AberturaDaMira`).
  - `doMenu/alvosDaMira.ts`: os alvos da mira (`alvoDaMira`, `alvosDoRecorte`, `curaNoAlvoDaMira` `:29`), quem vem marcado ao abrir, quem a área pega e o alcance na mira.
  - `doMenu/cortesNaMira.ts` (28/12/2026, B27 e B33): o que mexe no dano em cada alvo (a marca, a guarda, a condição, a forma, a raça, a passiva), na conta do golpe (`regras/batalha/cortesDoDano.ts`): "chega 30 − 20% Resiliente = 24", "Intangível: chega 0". Fora da fachada: importe do arquivo. A frase, com a divisão entre os marcados ("71 ÷ 3 = 23"), mora em `doMenu/contaDoGolpe.ts`, que a Mesa da batalha também usa. Na tela da jogadora, só o que ela já vê: a ficha do NPC não entra, e a regra que ela não pode ler (`regraDaFicha`) vira "pode mudar o dano", sem número.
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
- A PERGUNTA DA QUEDA (28/12/2026, a peça "De pé"): `PerguntaDaQueda.tsx` é a caixa "Você caiu. Ativar X?" (a mesma no jogador, no mestre e no site), `dadosDaQueda.ts` monta as linhas dela (preço, o que ganha, a cada turno, depois) da mesa ou do recorte, e `QuedasDoMestre.tsx` a põe no centro para o NPC e, na aba Batalha, para o jogador que saiu. No editor, a peça é `editor/pecas/PecaDePe.tsx` e o atalho "Só abre quando" é `editor/linhas/SoAbreQuando.tsx`, que escreve os requisitos de sempre (nenhum campo novo no cartão). Os modelos ficam no grupo "Só abre numa hora", com e sem Overload; o "Cansa como todo Overload" só aparece na peça quando a técnica é Overload e não tem Transformação. Sem Transformação, o corte de tela diz "De pé" (`dePe` no efeito `transformacao`). Quem caiu de verdade não age mais (`travaDaQueda`, em `lib/batalha/queda.ts`): vale no host, no menu do NPC e no do jogador. O lugar da caixa sai de `lugarDaQueda.ts` (o pé ou o alto, o que não cobre quem caiu); cobrindo nos dois, mesmo só a beira, a câmera traz a ficha inteira para fora dela (B44, B48).
- FRASES SEM MAPA (30/12/2026): no treino e no duelo do site não há mapa atrás da mira (`naGrade.mapa` ausente), e as frases da mira e da `EscolhaDoPonto` só dizem o que aquela tela ouve. Frase nova que cite o mapa passa por `ouveOMapa`.
- O PALCO E O CLIQUE (28/12/2026): em `EfeitosDaBatalha.tsx`, apertar pula a animação que passa, e a seguinte da fila só esconde o menu e as caixas (`onPalco`) depois que o dedo solta e o clique chega. Sem isso o "Não reagir" se perdia. Prova: `EfeitosDaBatalha.clique.test.tsx`.
- Subpastas: `editor/` (as peças do construtor de mecânicas, como `editor/pecas/PecaTransformacao.tsx`; `aplicarModelo.ts`: o modelo troca tudo o que ele preenche, sem resto do anterior (a técnica só de texto recém-aberta entra com o que a pessoa escreveu, e a arma guarda o alcance dela), e o aviso sai da comparação do antes com o depois), `alcance/`, `acumulador/`, `blocos/`, `doMenu/`, `daMiraDoGolpe/`, `daPassivasDaBatalha/` e `daBatalhaDoMestre/` (acima).
- `contratoDoCombate.testkit.ts` + `contratoDoCombate.test.ts`: o contrato do combate. Ele monta host (`criarBatalhaNoHost`) e jogador de verdade.

## O que NÃO mora aqui
- Conta de regra: alcance, mira, esquiva, reação, dano. Isso é de `lib/batalha/` e de `regras/` (a parte da batalha em `regras/batalha/`). Tela que calcula a própria conta faz o site e o app divergirem.
- Estado vivo: fica em `stores/batalhaFabrica.ts` e `stores/batalha/`.
- Rede: fica em `net/batalhaNoHost.ts` e `net/protocoloDaBatalha.ts` (as partes em `net/batalha/`). Aqui só entram os tipos do protocolo (`MiraNaMesaNoFio`, `BatalhaMiraMessage`), por `tipos/rede.ts`.
- A segunda janela do mestre: fica em `batalhaJanela/`, que importa daqui e só mostra o espelho. A tela dela, `MesaDaBatalha.tsx` (571), guarda o estado e os pedidos; as partes moram em `batalhaJanela/daMesaDaBatalha/` (`pecas.tsx`, `EscolhaDoGolpe.tsx`, `TrocasDaVez.tsx`, `OutrasAcoesDaVez.tsx`, `MenuMais.tsx`, `ordemDaMesa.tsx`), com o `caracterizacao.test.tsx` da mesa (a digital de cada momento da batalha e os pedidos de cada clique). O Ctrl+Z do editor com a batalha ligada mora lá também (`batalhaJanela/ctrlZDaBatalha.ts`: a última coisa do mestre, no mapa ou na batalha), e as faixas do mestre leem a frase dele.

## Imports
- Pode importar `lib/` (é o grosso, cerca de 370 imports), `stores/` (os do mestre), os tipos da rede por `tipos/rede.ts` e os módulos de câmera e efeito de `pixi/` (`cameraDaBatalha`, `impactoNasFichas`).
- `net/` direto, nunca (muro `tela-sem-rede` da guarda). Rede com valor, nunca. A única exceção é `contratoDoCombate.testkit.ts`, que é teste e passa pela fachada `servicos/batalha.ts`.
- **Quem importa daqui:**
  - o editor do mestre;
  - a página do jogador (`player/pagina/`, como `batalhaNoMapa.tsx` e `faixasECantos.tsx`, mais `player/main.tsx`, `PlayerFicha.tsx` e `TableScreen.tsx`);
  - a janela da batalha (`batalhaJanela/`);
  - **o site do Lobby** (`lobby-site/telas/treino/ArenaDaLuta.tsx`, `hudDaLuta.ts`, `grade/GradeDaArena.tsx`, `telas/luta/PainelDoArbitro.tsx`).
- `BatalhaDoJogador.tsx` importa `stores/batalha/miraNaMesa`, e essa store vai junto para o site. Não ponha store só do mestre em arquivo que o jogador ou o site usam.

## Plano de corte (Fase 3, item 5)
- Nenhum arquivo da pasta passa de 1.000 linhas. `dadosDoMenu.ts` desceu para 971 (Fase 3, faixa C, rodada 1), `MiraDoGolpe.tsx` para 979 (rodada 2), `PassivasDaBatalha.tsx` de 1.447 para 328 e `BatalhaDoMestre.tsx` de 1.027 para 822 (rodada 3, junto com `batalhaJanela/MesaDaBatalha.tsx`, de 1.584 para 571).
- Antes de partir, as contas que estão em `dadosDoMenu.ts` e `MiraDoGolpe.tsx` vão para `lib/batalha/` ou `regras/` (Fase 2). Depois a tela se divide por parte visível: menu, mira, faixa, reação.
- O passo a passo de cada pedaço:
  1. Teste de caracterização.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- 50 arquivos de teste. Um arquivo: `cd client; npx vitest run src/components/batalha/MiraDoGolpe.travada.test.tsx`.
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
