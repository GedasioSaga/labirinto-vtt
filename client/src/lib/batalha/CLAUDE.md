# client/src/lib/batalha: as regras da batalha One Piece

## O que mora aqui
Lógica pura da batalha do sistema padrão (One Piece). Não tem tela, rede nem store. São 201 arquivos `.ts` fora os testes, contando as subpastas (`rg --files -g '*.ts' -g '!*.test.ts' | wc -l`).
- `combate.ts` (771): os tipos do golpe, da reação, do contra-ataque e do estado de combate de cada personagem. É fachada: reexporta tudo de `doCombate/` (importe de `combate.ts`, como sempre):
  - `pedidos.ts` (a passiva, a evolução, o alvo, `PedidoDeAcao`, `PedidoDeReacao`, o ajuste e o contador);
  - `invocacao.ts` (o pedido, a pendência, `InvocadoNaBatalha` e os tetos da invocação);
  - `pendentes.ts` (`FormaPendente`, `AjudaPendente`, `DecisaoDaForma`);
  - `selos.ts` (`SeloDaBatalha`, `RegrasDoSelo`, `SeloPedido`, `SeloDoGolpe`, `MoverDoGolpe`, `ModDoSelo`, a natureza);
  - `zonas.ts` (`ZonaDoGolpe`, a armadilha, a muralha, `ZonaDaBatalha`).
  - Fica em `combate.ts`: o combate do personagem, o rastro, os lembretes, a reação, o golpe, o contra, os efeitos, o teste, a forma, o bônus, os tetos e as 4 funções.
- `golpe.ts` (696): o portão e o golpe lançado (`portaoDoPedido`, `podeAgir`, `lancarGolpe`, `depoisDaTecnica`, `partesSeguintes`). É fachada: reexporta os públicos de `doGolpe/` (importe de `golpe.ts`, como sempre):
  - `tipos.ts` (`ContextoDoGolpe`, `GolpeLancado`, `ContextoDaMesa`, `SugestaoDoNpc`, `IdsDaParte`, `TecnicaPedida`);
  - `contexto.ts`: o que o golpe lê do contexto (combate, ações da carta, arma e item do pedido, contra-ataque, custo, bônus, requisitos, aliados, nome e vida do alvo, ligadas);
  - `tecnicaPedida.ts`, `pecas.ts` (dano e motivos das peças montadas), `motivos.ts` (as recusas que o botão apagado mostra), `mira.ts` (`alcanceDaMira`; `foraDaAreaNoPedido`: quem o "usar mesmo assim" de área não pega), `dano.ts` (tipos de dano), `saltos.ts`;
  - `partesDoLancar.ts`: os selos, o dano por alvo, os custos e a bala que o `lancarGolpe` monta;
  - `reacao.ts` (`rolarReacao`, `resolverAlvo`, `passarSemDano`, `golpePendente`), `textos.ts` (o texto do registro, nunca HP, SP nem custo; `textosDoGolpe` devolve o inteiro e, quando algum alvo tem `segredos` ou a nota tem `segredosDaNota`, o `publico`: quando alguém bate numa ficha (`AlvoDoGolpe.choques`), também o `semVista`, a mesma linha sem os choques: linha nova de golpe grava todos; linha que não é a do golpe usa `textosComOsTrechos`; o texto da Resiste sai com `trechosDaResistencia`, de `resiste.ts`), `npc.ts` (`sugestaoParaNpc`, `danoSugeridoDoAtaque`).
- Turnos e ordem: `turnos.ts`, `ordemDosAlvos.ts`, `foraDaVez.ts`.
- Reação e esquiva: `reacao.ts`, `reacaoComTecnica.ts`, `disputa.ts`, `disputaNoUso.ts`.
- O dano que uma condição corta (Intangível): `anulacaoNoGolpe.ts` (o golpe e a reação) e `anulaDosSelos.ts` (28/12/2026: a parte que só olha os selos, que a mira da tela chama também; a que anula tudo ganha da que anula em parte, em qualquer ordem). A tela nunca faz essa conta por fora.
- Área, mira e alcance: `area.ts` (`LadoDaMira`), `alcance/` (casas, forma, quem entra; quem fica fora é `todosForaDasCasas`, e a recusa do host, `foraDasCasas`, sai dela), `alcanceDoCartao.ts`, `alcanceNoCampo.ts`, `zona.ts`.
- Recursos e efeitos: `passivas.ts`, `selos.ts`, `condicoes.ts`, `transformacao.ts`, `invocacao.ts`, `agarrao.ts`, `judge.ts`, `equipes.ts`, `recursosDaBatalha.ts`.
  - `selosDaMesmaPilula.ts` (29/12/2026): o efeito com mais números do que cabe num selo (o Cansaço do Overload) nasce em partes; `selosEmPilulas` mostra uma pílula só, `partesDaPilula` diz em quais selos o Editar e o Tirar mexem. Lista nova de selos na tela passa por ela.
  - `regraNovaNoSelo.ts` (29/12/2026): `seloComRegraNova`, a condição criada que o mestre editou com o selo já em campo: troca só o que veio dela; número mudado à mão, turnos e pilhas ficam. Quem chama: `stores/batalha/condicaoEditada.ts`.
  - `passivas.ts` (842) é fachada: reexporta os públicos de `daPassiva/` (importe de `passivas.ts`, como sempre): `gatilho.ts` (o gatilho da passiva de texto, as chaves em `lembradas` e o texto da tira) e `seloEPorTurno.ts` (o alvo, o selo sugerido, o efeito "a cada turno", as opções do Ativar e o que a M2 tira da peça Liga à mão). Fica em `passivas.ts`: a tira, os selos e lembretes na luta, a regra do pedido, o Tempo e a passiva montada com os gatilhos das peças.
  - `invocacao.ts` (806) é fachada: reexporta os públicos de `daInvocacao/` (importe de `invocacao.ts`, como sempre): `emCampo.ts` (quem está em campo, o Ultra, o nome numerado, os temporários) e `bando.ts` (a carta do bando, os erguidos, os bandos vazios, as ações do invocado). Fica em `invocacao.ts`: a leitura das opções, o pedido e o colocar no mapa.
- `registro.ts` (403): as linhas do registro e o que o jogador pode desfazer. É fachada: reexporta os públicos de `doRegistro/` (importe de `registro.ts`, como sempre):
  - `tipos.ts` (`TipoDaLinha`, `ParteDaFicha`, `Reversao`, `MudancasDaVez`, `LinhaDoRegistro`, `LinhaParaJogador`);
  - `semALinha.ts` (cada campo sem a linha desfeita: ordem, selo, reação com técnica, números, combate, lembretes, subidas, rastro);
  - `vez.ts` (`mudancasDaVez`, `semAVez`, o que a foto da vez perde: selos, gasto e recarga; `partesDe`);
  - `reverter.ts` (`reverterTurnos`).
  - Fica em `registro.ts`: o recorte do jogador (lê `publico` quando falta a ele uma das fichas de `segredoDe`, e `semVista` quando a tela dele não tem uma das batidas; a do invocado que o choque tirou do mapa vale pelo dono dele, `leOChoqueCom`), somar no fim de todos os textos (`comNoFim`; as notas do rastro, cada uma com a sua ficha, com `comAsNotas`), escrever e riscar a linha, as consultas (`linhaDesfeita`, `escudoMaisAlto`...) e o ajuste da ficha. Linha de fora do golpe que fala do que uma ficha tem sai por `textosDaFicha` (uma frase) ou `textosJuntos` (várias); a que é só recado para o mestre leva `soDoMestre`.
- A QUEDA QUE SE SEGURA (a peça "De pé", 28/12/2026): `queda.ts` (puro) diz quem pode segurar a queda, o que se paga ao ativar, a cobrança no começo de cada vez, o dado e o fim dos turnos. O estado é `TurnosDaCena.quedas` (`QuedaNaBatalha`: `pergunta`, `dePe`, `caiu`; `inteiro` = a ficha tem a peça e está de pé com vida), que só existe quando alguma ficha da luta tem a peça. **Quem pergunta se alguém caiu usa `tokensCaidos(turnos, ...)`**, nunca a vida sozinha: quem está na pergunta ou de pé pelo selo não caiu. A peça mora em `mecanica/dasPecas/pecaDePe.ts` (mecânica versão 18, gravada só quando ela existe), a frase em `mecanica/doResumo/frasesDoDePe.ts` e os quatro modelos em `mecanica/modelosDaQueda.ts`.
  - NÃO PRECISA SER OVERLOAD (29/12/2026): dois modelos são Overload e dois não ("Segunda chance", "Golpe por derrubados", com 1 uso por batalha). Vale qualquer Ação menos a Passiva (`motivoDasPecasComOUso`, `mecanica/pecas.ts`), e na queda a Ação não é gasta. O cansaço é só do Overload: `cansaNaQueda` e `tiraOCansaco` (a opção `cansa` da peça, ligada de fábrica); com Transformação junto quem cansa é a forma.
  - UMA QUEDA, UMA DECISÃO (29/12/2026): quem mexeu na vida decide com `quedaNaHora`, uma vez, com o mapa, a cena e o combate daquela hora. Os turnos do selo que chegam a 0 não o tiram: `contarSelos` marca `dePe.fim`, e a batalha julga o fim da vez antes de alguém contar como caído. Quem ainda pode responder sai de `perguntasDaQueda` (quem deixou a ordem não prende ninguém).
- `derrubados.ts` (28/12/2026): quantos inimigos cada personagem derrubou nesta batalha (`CombateDoPersonagem.derrubados`), para o requisito "derrubou N". Só conta quem tem o requisito numa habilidade. Dano por turno e zona não contam para ninguém.
- `cartaDeVolta.ts` (22/12/2026): o que sai da luta com a carta e volta com ela. `guardarCarta`/`voltarCarta` no Desfazer de "saiu da luta" (`doRegistro/reverter.ts`); `fichasQueSairam`/`comAFichaDeVolta` na ficha apagada do mapa que o Ctrl+Z devolve (`stores/batalha/ordem.ts`, `normalizarCena`; guardado em `BatalhaDaCena.foraDoMapa`, só na memória). O que o mestre desfaz no Registro com a ficha fora do mapa sai também do que ela guardou: `doRegistro/fichaFora.ts` (`semOQueFoiDesfeito`) corre o mesmo `reverterTurnos` sobre as cartas, extras, selos, golpes e contra-ataques dela. Reversão nova que mexa nisso já vale lá.
- O PRIMEIRO PASSO sai de onde a ficha ESTÁ, não do centro da casa (22/12/2026): `MapaDosBlocos.saida`, montado por `mapaDoPassoDaFicha` (`movimentoEmBatalha.ts`) no passo, na prévia, no alcance e no esbarrão. Vale para parede, objeto, abismo, água e poço. Prova: `lib/moveValidation.foraDoCentro.test.ts`.
- `vistaDoJogador.ts` (188): o recorte que o jogador vê (`CartaParaJogador`...). É o par de `lib/fogFilter.ts` na batalha. É fachada: reexporta os públicos de `daVista/` (importe de `vistaDoJogador.ts`, como sempre):
  - `tipos.ts` (`CartaParaJogador`, `EstadoParaJogador`, `CombateParaJogador`, `ReacaoParaJogador`, `ContextoDoJogador`... e os tetos do fio);
  - `cartas.ts` (o lado, a forma e os selos da carta, as condições criadas, o bando, a vida do NPC do lado dele, o escudo, aparências e retratos);
  - `meusNoCombate.ts` (as ações da vez e o combate das fichas dele: passivas, saídas pagando, formas esperando, invocações);
  - `golpes.ts` (reações, golpes e contras para o jogador);
  - `efeitos.ts` (`efeitosParaJogador`);
  - `nomesDeTrabalho.ts` (os nomes que os textos da batalha usam para cada ficha, o que a troca procura, e `cartasDaLuta`: as da ordem e as de quem já saiu).
  - Fica em `vistaDoJogador.ts`: `vistaParaJogador` e as muralhas.
- `nomesParaOJogador.ts`: o nome que o jogador pode ler. `trocaDeNomes` troca, no texto pronto do registro, o nome de trabalho da ficha pelo que a tela dele mostra, ou por "alguém fora da vista". `ehFichaDisfarcada` diz se a tela dele a mostra como vulto ou com outro nome: a carta dela sai como "outro", sem equipe, forma, retrato nem lado na luta, e o host não manda a ficha, o efeito da forma nem o selo de companion; nas linhas do registro ela segue disfarçada mesmo depois de sair da luta (`cartasDaLuta`). O nome comparado é o de agora no mapa (`nomesNoMapa` da ponte, que `net/ponte/aberturaDaSalaNaPonte.ts` preenche), não o guardado na carta. **Quem luta do lado dele e está só em vulto não é disfarce**: `comOsDoMeuLado` (`daVista/cartas.ts` e, no Dragon Ball, `vista.ts`) lê `nomesDePerto` da ponte (o nome com que os jogadores leem a ficha de perto) e separa a distância do "Nome para os jogadores", que esconde até o aliado. A lista `batalha.aliados` não muda com a visão. Serve às duas batalhas (a Dragon Ball o chama em `lib/dbt/batalha/vista.ts`).
- O construtor de mecânicas:
  - `mecanica/`: a técnica montada por peças, gravada no cartão (`CartaoDaFicha.mecanica`, com `versao`). Arquivos: `pecas.ts`, `modelo.ts`, `resumo.ts`, `leitura.ts`, `conversao/`. Os quatro primeiros são fachadas: reexportam tudo dos módulos das subpastas (importe da fachada, como sempre):
    - `dasPecas/`: `tipos.ts` (tetos e tipos da Pergunta à Marca), `tiposDaInvocacaoEDoDevolve.ts` (do Valor ao Reage como sempre e a união `PecaDaMecanica`), `padroes.ts` (`PECA_DE_PARTIDA`, `pecaNova`), `leitor.ts` (primitivas e a condição), `leituraDaPerguntaEDoGatilho.ts`, `leituraDaForma.ts`, `leituraDaInvocacao.ts`, `leituraDoDevolveEDaLigada.ts`. Fica em `pecas.ts`: `lerPecas`, o uso e o gravar;
    - `doModelo/`: `tipos.ts` (a versão, os tetos e os tipos), `versoes.ts` (`precisaDaVersaoN`), `leitor.ts`, `leituraDoAlvoEDoTeste.ts`, `leituraDoDano.ts`, `leituraDosEfeitos.ts`, `leituraDaReacaoEDoTipo.ts`, `leituraDaVersao17.ts` (22/12/2026: a área feita a dedo e o visual do golpe; a 17 também traz `alvo.poupa` e a zona que `gira` ou para nas `paredes`. O motor ainda não os executa). Fica em `modelo.ts`: `lerMecanica`;
    - `doResumo/`: `numerosNaFrase.ts` (`FichaDaPrevia`, a fórmula na frase), `frasesDaCondicao.ts`, `frasesDaInvocacao.ts`, `frasesDasPecas.ts` (`fraseDaPeca`);
    - `daLeitura/`: `selos.ts` (os selos das peças) e `camposDasPecas.ts` (`comAPeca`: cada peça nova vira campos da linha).
    - **Sem ciclo:** módulo de subpasta nunca importa valor da fachada (só `import type`). Import de valor da fachada de volta faz `const` do topo ler antes da hora. Vale também para `aMao/`, `doGolpe/`, `doCombate/`, `doRegistro/`, `daVista/`, `daPassiva/` e `daInvocacao/`.
  - `mecanicasAMao.ts` (597): as fichas antigas programadas à mão, uma tabela por `cartaoId`. É fachada: reexporta tudo de `aMao/` (importe de `mecanicasAMao.ts`, como sempre): `tipos.ts` (`MecanicaAMao` e as partes da linha), `tabela.ts` (`MECANICAS_A_MAO` e as constantes das linhas), `consulta.ts` (`mecanicaDoCartao`, a cópia do "Trazer", as cópias de ficha, `chavesDoDono`), `raca.ts` (raça e corpo a corpo), `respostas.ts` (as perguntas na hora e o que as respostas mudam) e `pecasNovasNoGolpe.ts` (E3: ligadas, Imbuir, selos das regras, Marca, preço das respostas). Fica na fachada o resto das leituras por cartão;
  - `requisitos/`: os "só se" e os gastos. Os tipos `caiu` e `derrubou` (28/12/2026) são o "Só abre quando" do editor: técnica fechada até a queda ou até N derrubados.
- Salvar: `batalhaSalva.ts` e `batalhaSalvaNoDisco.ts`.
- `ensaio/`: o ensaio de item e técnica.

## O que NÃO mora aqui
- Estado vivo da batalha: fica em `stores/batalhaFabrica.ts` e `stores/batalha/`.
- Mensagens e validação de rede: ficam em `net/protocoloDaBatalha.ts` (fachada; as partes em `net/batalha/`) e `net/batalhaNoHost.ts`.
- Telas: ficam em `components/batalha/` e `batalhaJanela/`.
- A batalha Dragon Ball: fica em `lib/dbt/`, e quem escolhe o sistema é `lib/motores.ts`.
- As lutas automáticas e o balanceador: ficam em `lib/treino/` e `lib/laboratorio/`. Eles **leem** daqui.

## Imports
- Pode importar outros arquivos de `lib/` e `types/`.
- **Exceções de hoje.** Elas quebram o muro quando a regra for para `regras/`:
  - 5 arquivos importam `type Point` de `pixi/world` (`blocos.ts`, `ferramentasDoJogador.ts`, `medicao.ts`, `movimentoEmBatalha.ts`, `previaDoPasso.ts`);
  - `batalhaSalva.ts` e `batalhaSalvaNoDisco.ts` importam tipos de `stores/`.
  - Não crie outras.
- Nunca React, `pixi.js`, `net/` ou store com valor (hoje: zero).
- Quem importa daqui:
  - o mestre (stores, `net/batalhaNoHost.ts`, `components/batalha/`);
  - a página do jogador;
  - **o site do Lobby** (`lobby-site/dados/fioDaLuta.ts`, `telas/luta/`, `telas/treino/`).

## Plano de corte (Fase 2, item 1, e Fase 3, item 3)
- **Fase 2:** alcance, mira, esquiva e reação vão para `client/src/regras/`, para o site do jogador e o app usarem a mesma conta. Cada regra ganha o teste "mestre e jogador dão o mesmo resultado".
  - Feito (item 6): os selos de alcance (`mudancaDoSelo`, `selosDoAlcance`), o corte dos selos da carta e a caixa REAÇÃO moram em `regras/batalha/` (veja o `CLAUDE.md` de lá). `alcance/doGolpe.ts` e `daVista/cartas.ts` (a vista do jogador) importam de lá.
- **Fase 3:** `golpe.ts` é o primeiro, com 40 consertos em 60 dias.
- Depois vêm os outros acima de 1.000 linhas. Hoje nenhum arquivo da pasta passa de 1.000:
  - Feito (11/12): `combate.ts` (1.791 → 771, em `doCombate/`), `registro.ts` (1.398 → 389, em `doRegistro/`) e `vistaDoJogador.ts` (1.400 → 175, em `daVista/`).
  - Feito (11/12): `mecanica/pecas.ts` (2.336 → 237), `mecanica/modelo.ts` (2.335 → 150), `mecanica/resumo.ts` (1.211 → 577) e `mecanica/leitura.ts` (1.043 → 505), nas subpastas acima.
  - Feito (11/12): `golpe.ts` (2.261 → 696, em `doGolpe/`) e `mecanicasAMao.ts` (2.320 → 597, em `aMao/`).
  - Feito (11/12): `passivas.ts` (1.196 → 842, em `daPassiva/`) e `invocacao.ts` (1.041 → 806, em `daInvocacao/`).
- O passo a passo de cada pedaço:
  1. Teste de caracterização.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- 101 arquivos de teste aqui, contando as subpastas. Um arquivo: `cd client; npx vitest run src/lib/batalha/foraDaVez.test.ts`. A pasta: `npx vitest run src/lib/batalha/`.
- **Teste de caracterização pronto:** `src/lib/treino/lutaAutomatica.igual.test.ts` confere o hash de 20 sementes de lutas inteiras (projeto `lento`, de 50 a 100 s). Se mover código daqui mudar o hash, mudou regra.
- **Caracterização da mecânica montada:** `mecanica/doModelo/caracterizacao.test.ts` (cerca de 1 s) prende a digital da leitura, do gravar, das frases e da linha do motor de todos os modelos prontos e de cada família de peça, mais as recusas de milhares de mecânicas tortas. Mudou a digital = mudou regra ou texto.
- **Caracterização dos cortes da Fase 3** (cerca de 2 s cada):
  - `aMao/caracterizacao.test.ts`: o que `mecanicasAMao.ts` exporta e o que cada linha da tabela devolve pelas funções públicas (as chaves saem do fonte da fachada e de `aMao/`);
  - `doGolpe/caracterizacao.test.ts`: o que `golpe.ts` exporta e o que cada técnica e o Atacar das fichas reais dão em `podeAgir`, `lancarGolpe`, mira, reação e texto (o `randomUUID` vira contador para a digital ficar fixa);
  - `daPassiva/caracterizacao.test.ts`: o que `passivas.ts` exporta e o que o gatilho, o selo, o "a cada turno", as opções do Ativar e a tira (`passivasDe`) dão para cartões de texto (com e sem campos) e para a montada que liga à mão;
  - `daInvocacao/caracterizacao.test.ts`: o que `invocacao.ts` exporta e o que "quem está em campo" e a carta do bando dão, com e sem invocados, pendentes e erguidos;
  - `doCombate/caracterizacao.test.ts`, `doRegistro/caracterizacao.test.ts` e `daVista/caracterizacao.test.ts`: o que cada fachada exporta (nome, tipo e valor das constantes) e as funções soltas. O comportamento de verdade fica com os testes que já existiam: `vistaDoJogador.*.test.ts` (a vista), `stores/batalhaFabrica.desfazerDoMestre.test.ts`, `stores/batalhaFabrica.desfazerAVez.test.ts` e `mecanicasAMao.fatiaE.test.ts` (o desfazer).
- Fichas de teste: `fichasDaFatia{B..F}.testkit.ts` e `batalha.fixture.ts`.
- e2e: os specs `lab-*.spec.ts` (laboratório), `b*-*.spec.ts` (balanceador), `mesa-trava-da-mira-em-janela.spec.ts` e `task-jornada-alvos-do-golpe.spec.ts`.

## Pegadinhas reais
- **O passo em batalha gasta o CUSTO, não os blocos** (item 22, 22/12/2026), com `movement.terreno` ligado na cena. `movimentoEmBatalha.ts` devolve `custo` só quando ele difere dos blocos, arredondado para cima; quem desconta usa `custo ?? blocos`. O balanceador ainda não conta o terreno.
- **Mudança aqui chega ao site do Lobby.** Publique o app e o site juntos (`scripts/publicar-versao.cjs` faz os dois).
- **Toda mecânica nova entra no balanceador** (`lib/treino/balanceador.ts`, menu "o que considerar"). Efeito novo vira opção liga/desliga com valor, nunca embutido na peça.
- **Duas fontes de mecânica.** `mecanica/` (montada no editor) e `mecanicasAMao.ts` (fichas antigas) convivem. `mecanicasAMao.ts` só passa parâmetros às funções gerais (`disputa.ts`...). Por isso, mudar uma função geral muda também as fichas antigas: rode os `mecanicasAMao.*.test.ts`.
- **A vista do jogador é recorte, não cópia.** `net/batalhaNoHost.ts` manda ao jogador o que `vistaParaJogador`/`efeitosParaJogador` devolvem, com os tipos de `net/protocoloDaBatalha.ts` (que reexporta `net/batalha/`). Campo novo no estado só chega ao jogador se entrar nos dois.
- **Nome em texto que vai ao jogador.** `carta.nome` e o nome da ficha são os de trabalho ("Capataz traidor"). No recorte, o nome é o de `ctx.tokensNoRecorte`, e o texto pronto passa pela `trocaDeNomes`. Na recusa que volta ao jogador, nenhum nome (`nomeDoAlvo`, "O alvo"). O mestre e o replay leem o texto como foi escrito. A prova: `vistaDoJogador.semSegredo.test.ts`.
