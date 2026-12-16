# client/src/lib/agua: a água do mapa (rio, lago, mar, lava)

## O que mora aqui
A lógica da água, igual no mestre e no jogador: a forma, a regra do passo, o corte do jogador e a comporta. O desenho (Pixi) mora em `pixi/aguaDoMapa.ts`, `pixi/agua/`, `pixi/cachoeiraDoMapa.ts` e `pixi/aguaNoEditor.ts`; na tela do jogador, a montagem dele está em `player/vista/aguaNaCena.ts`.

## A regra de pureza
- Pasta pura: entra dado, sai resposta. Sem React, Pixi, Tauri, rede, store nem tela. Pode importar `types/` e `lib/`.
- A comporta lê `pisoDe` de `../pisoDaEntidade`, não de `../pisos`: o catálogo da mobília importa esta regra, e `../pisos` puxaria uma store (`lib/nuvem/pureza.test.ts`).
- Conta que já existe em outro lugar se importa, não se copia: o raio da ficha vem de `lib/caminhamento/daFicha.ts` (`raioDaFicha`, com o tamanho conferido).

## Os módulos e quem chama
- `forma.ts`: a curva de cada água em px (`curvaDaAgua`, `curvaGuardada`), a geometria da polilinha (`pontoMaisPerto`, `distanciaAoTraco`, `dentroDoContorno`) e o ponto na água (`pontoNaAgua`, `aguaNoPonto`, `caixaDaAgua`).
  - Quem chama: quase toda a pasta, `pixi/world.ts`, `pixi/aguaNoEditor.ts`, `pixi/muroDeFogoNoEditor.ts`, `lib/batalha/alcance/`, `lib/nevoa/escondidoDosJogadores.ts`, `lib/miniaturaDaCena.ts` e `lib/terrenoNaSelecao.ts`.
- `regra.ts`: a água que barra o passo (`aguaQueBarra` no mestre, `aguaDoRecorteQueBarra` no jogador, `pontoNoRecorte`), a ponte por cima (`naPonteDoPiso`, `ehCaminhoSobreAAgua`). Pula o trecho seco pela comporta.
  - `pontoNoLeitoDoRecorte` (15/12/2026) é o recorte com o trecho seco junto, como o `pontoNaAgua` do mestre: a cachoeira da jogadora lê este, e a cortina do rio seco some no tempo da água (`secoNoRio`), não quando o recorte seco chega.
  - Quem chama: `lib/moveValidation.ts` (mestre), `player/conexao/movimento.ts` (jogador), `pixi/aguaDoMapa.ts`, `cachoeira.ts` e `empurraoDaComporta.ts`.
- `recorte.ts`: o que o jogador recebe de cada água (`aguasParaJogador`, `aguaParaJogador`, `moraEm`, `chaveDoEscondido`), com o `seco` do rio cortado pela comporta.
  - Quem chama: `lib/nevoa/faseDoPacote.ts`, `faseDosComodos.ts`, `escondidoDosJogadores.ts` e `documentos/noMapa.ts`.
- `comporta.ts` (COMPORTA, 14/12/2026): a comporta fechada com "Corta a água" seca o rio dela até a foz. `corteDoRio`, `noTrechoSeco` (mestre), `noTrechoSecoDoRecorte` (jogador), `secosDasAguas` (o seco para o desenho), `sNoRio`, a leitura do disco (`lerCortaAguaDoArquivo`) e as trocas no mapa (`comCorteDaComporta`, `comComportaTrocada`).
  - Quem chama: `regra.ts`, `recorte.ts`, `empurraoDaComporta.ts`, `stores/mapa/fatiaDaCena.ts`, `lib/mapFile.ts`, `lib/doMobilia/catalogo.ts`, `components/MenuDaSelecao.tsx`, `components/livro/FichaDoObjeto.tsx` e `ComportaDoObjetoFicha.tsx`, `pixi/aguaDoMapa.ts`, `pixi/cachoeiraDoMapa.ts`, `pixi/canvas/desenho/renderersDoMapa.ts` e `player/vista/redesenho.ts`.
  - O pré-pintar a outra versão da comporta não cita a comporta: é a opção `trocaEmJogo` do catálogo de versões (`lib/mobilia/versoes.ts`), lida por `pixi/drawPropSilhouettes.ts`.
- `secaDoRio.ts`: o rio secando e enchendo por tempo (`criarSecasDosRios`, as curvas `curvaDeAbrir`/`curvaDeFechar`, `faixaSeca`, `frenteDaAgua`). O shader só lê o pedaço seco de agora. `msAte` diz quanto falta para a frente chegar a um ponto: a ficha empurrada espera a água na tela do jogador.
  - Quem chama: `pixi/aguaDoMapa.ts` (`esperaDaFrente` leva o `msAte` a `player/vista/aguaNaCena.ts`).
- `empurraoDaComporta.ts` (volta 4, decisão do dono de 14/12 23:03): ao abrir, a ficha que estava no leito seco vai para a margem livre mais perto (`comFichasEmpurradas(antes, depois)`), no mesmo passo do desfazer.
  - Quem chama: `stores/mapa/fatiaDaCena.ts` (`trocarComporta`, `setPropCortaAgua`).
- `enchente.ts` (A SALA QUE INUNDA, 6a, 15/12/2026): o lago no contorno da sala que enche no tempo (`Agua.enchente`). O nível no instante (`nivelNoInstante`, a mesma conta no mestre, `subidaDaEnchente` pelo relógio de parede, e no jogador, `subidaDoRecorte`, contado do instante do pacote, `RecorteDaEnchente.em`, e não da chegada), a pausa e o esvaziar (`comEnchenteComecada`, `comEnchentePausada`, `comEnchenteEsvaziando`), a frente que anda da origem (`raioDaFrente`: espalha até o nível 40, `NIVEL_QUE_COBRE`, depois cobre tudo; o raio da sala é `raioMaximo` no mestre e `raioDoRecorte` na jogadora, pela beira e pelas casas que ela conhece, sem a casa da beira, e dá o mesmo raio com a sala inteira à vista), a água que barra acima do `limiarBarra` (`aguaNoInstante`: vira `barra` com nível `'alta'`, a regra de hoje) e o recorte (`enchenteParaJogador`: o nível, o alvo, quanto anda por segundo e, correndo, o instante `em`; a origem só se ele conhece a casa; a água seca e parada não sai). A trava do nível é uma só (`nivelValido`, de 0 a `NIVEL_MAXIMO`), usada pela store e pela leitura do arquivo.
  - O lago preso à sala (volta 2 do conselho, 15/12/2026): `comLagosPresosAsSalas(antes, depois)` faz o lago seguir a sala dele (mover, girar, mudar a forma; o ralo anda com o meio). Quem chama é `stores/mapStore.ts`, no mesmo lugar das paredes presas (o `set` e o `withHistory`): todo caminho que muda a sala leva o lago junto, e o Ctrl+Z devolve os dois.
  - Volta 2 do conselho: a jogadora ficava seca por ~2 s e depois corria na frente. Causas: a sala dela era medida até o canto da casa de FORA da parede de baixo e da direita (28% a mais de raio) e a conta começava na chegada do pacote. Prova: `enchente.sincronia.test.ts`. A primeira água dela também esperava o shader compilar: a página do jogador compila cedo (`aquecerCedo`, `pixi/aguaDoMapa.ts`).
  - Quem chama: `regra.ts` (`aguaQueBarra` lê `aguasNoInstante`, com `agora` no último parâmetro), `recorte.ts`, `lib/doMapFile/enchenteDoArquivo.ts` (a leitura e a gravação: a água que anda vai parada no nível de agora, `comEnchentesParaGravar` no `serializeMap`), `stores/mapa/fatiaDaEnchente.ts`, `components/EnchenteDaSalaControls.tsx` (o bloco "Água sobe" do painel da Sala) e `pixi/agua/enchenteNoDesenho.ts` (o `uEnchentes` do shader).
  - O dado novo sobe o formato do mapa para 3 (`lib/versaoDoFormato.ts`). Teste: `enchente.test.ts` (o nível no tempo com pausa, o limiar, o gráfico a cada 0,1 s), `enchente.sincronia.test.ts` (o mesmo nível e a mesma frente no mestre e na jogadora a cada 0,1 s) e `recorte.enchente.test.ts` (o vazamento).
- O resto: `dados.ts` (a água gravada, nível, largura), `campo.ts` (o campo do desenho), `cachoeira.ts`, `corpos.ts`, `entorno.ts`, `bolinhas.ts`, `pincel.ts`, `formasRapidas.ts`, `comoChao.ts`, `trocaDeNivel.ts` e `virarAgua.ts`.

## Como testar
- Um módulo: `cd client; npx vitest run src/lib/agua/comporta.test.ts`.
- A pasta toda: `npx vitest run src/lib/agua/`.
- A sala que inunda: `enchente.test.ts`, `recorte.enchente.test.ts` e a jornada só por gesto `e2e/task-jornada-inundacao.spec.ts` (com `PROVA_INUNDACAO=1`; também mede o p95 com a rotina).
- A comporta inteira: mais `src/stores/mapStore.comporta.test.ts` e a jornada só por gesto `e2e/prova-comporta-jornada.spec.ts` (com `PROVA_COMPORTA=1`).
