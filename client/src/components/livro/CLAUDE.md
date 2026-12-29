# components/livro: as páginas e fichas do Livro do mestre

Guia parcial, aberto em 18/12/2026 com o painel Objeto. Quem mexer noutra ficha desta pasta acrescenta a linha dela.

## Os marcadores do livro (`LivroDoMestre.tsx`)
- Ordem: Ficha, Cena, Aventura, Acervo (os quatro de sempre), depois os extras do App (Jogos, o Roteiro do Prelúdio),
  com DOCS logo depois de Jogos (`comDocumentos`) e População logo depois de DOCS (`comDocumentosEPopulacao`). As páginas
  DOCS e População são do próprio livro e montadas no corpo dele; a População mora em `components/populacao/` (ver o
  `CLAUDE.md` de lá).

## O cartão "Anda e vigia" da ficha (`components/andaSozinho/`, 27/12/2026)
- Um cartão só para a Patrulha, a Rotina, O dia dele e a vigia (eram quatro em `FichaDoToken.tsx`). As três linhas do alto só mostram
  qual vale (`oQueVale.ts`, puro: "Vale agora", "Andando agora", "Parada", "Guardada"); escolher uma não liga nem apaga nada. Com O dia
  dele, as outras duas ficam travadas com o motivo e o "Tirar do dia dele". "Fazer correr atrás" dá o jeito Guarda e não liga a Furtividade.
- Uma ficha não segue a patrulha e a rotina ao mesmo tempo: vale a última ordem, também a do apito (`stores/patrulhaAndandoStore.ts`). A rotina com posto vence a rota parada.

## Frase que manda a um lugar ganha o botão (`irPara.ts`, 27/12/2026)
- `irParaOMestre`, `irParaAMesa` e `abrirNoAcervo` são o `onClick` do "Ir para…" (na `Nota`, pelo `ir`; fora dela, `LinkDoLivro.tsx`): a página anima só pelo ponteiro, e pelo teclado o foco
  vai ao marcador dela. As Configurações do mapa abrem na seção por `configuracoesDoMapaStore.abrir(secao)`. Onde um clique já resolve, o
  botão resolve em vez de levar (`ControleParado`).

## A aba Puzzles do Acervo (`PaginaAcervo.tsx`, 26/12/2026)
- As partes do Acervo: Tokens, Itens, Puzzles e Jeitos (com quatro, os ícones saem para os nomes caberem). A aba Puzzles
  mora em `components/acervoDePuzzles/`: um cartão por puzzle, com a arte pronta, quantas peças e em que mapa está; aberto,
  as peças na ordem de encaixe e onde está cada uma. Só é montada quando escolhida.
- Que peça é de que puzzle, onde ela está e a ordem dos cartões são de `puzzles/acervo/` (puro). Nada disso se grava: sai do
  id do item, que diz a arte de onde a peça foi cortada. Arte nova que cria peças no acervo entra em `puzzles/acervo/origem.ts`.
- Os outros mapas da campanha são lidos por `lib/mapasComPuzzle.ts` (só leitura). O que o mestre deixou na aba (busca, ordem,
  puzzle aberto) mora em `stores/acervoDePuzzlesStore.ts`, e `irParaPuzzles` leva a ela de qualquer lugar.
- Mesas de luz com a mesma figura são um cartão só, com os jogos de peças dentro (`JogosDaFigura.tsx`). "Limpar os que não uso" lê todo
  arquivo que o programa guarda (`lib/textosDoPrograma.ts`, só leitura) e nunca tira peça que algum deles cite
  (`puzzles/acervo/limpar.ts`). Peça feita só para o mapa não conta como apagada: usa o nome e a imagem de lá.
- A pasta "Peça de puzzle" não aparece na aba Itens: no lugar dela há a linha que leva à aba Puzzles. O editor de puzzles usa
  os mesmos grupos (`gruposParaEscolher`).

## O painel Objeto (`EscolhaDoObjeto.tsx` + `escolhaDoObjeto.css`)
- A escolha do objeto (e da construção: o mesmo componente, pelo `rotulo`) na ficha da ferramenta, chamada por
  `FichaDaFerramenta.tsx`. De cima para baixo: o rótulo com o escolhido, a busca ("/" leva a ela), o filtro de época,
  "Usados há pouco" e os grupos recolhíveis (aberto/fechado lembrado pelo id do grupo, `lb-section:objeto-<id>`).
- Os grupos e a busca moram em `lib/mobilia/gruposDoObjeto.ts` (fachada de `doGrupoDoObjeto/`); a época, em
  `lib/mobilia/epocaDoObjeto.ts`. A tela não decide grupo nem época: só lê.
- O filtro de época (18/12/2026): Medieval, Moderno e Tudo, logo abaixo da busca. Só esconde da lista dos grupos (e o
  grupo que fica vazio); a busca acha todas as épocas e põe as de fora no bloco "De outra época (pode usar)" (o
  "(pode usar)" desde a volta 1 do conselho da V2, 18/12: o título sozinho parecia trava). Com Medieval ou Moderno,
  uma dica embaixo do filtro diz "Só esconde desta lista. Não muda o mapa nem proíbe nada: a busca acha todos."
  (volta 2, 18/12: "Medieval" parecia mudar a cena ou proibir o moderno); o Enter escolhe o
  primeiro da época e, sem nenhum, o primeiro de outra época; "Usados há pouco" não filtra; o escolhido segue no
  rótulo mesmo escondido. A troca fica guardada fora do componente (como a busca) até o mestre mudar de cena
  (`map.id`) ou a época da cena (`chaveDaEpoca`). Padrão: a época da cena (`MapData.epoca`); a cena sem época abre em Tudo.
- Trocar o filtro não anima (é coisa de toda hora). Prints: `docs/design/cidade-viva/painel-objeto-*.png`.
- `EpocaDaCena.tsx` (28/12/2026), na página Cena: Medieval ou Moderno, com um passo do Ctrl+Z. Com cidade na campanha, diz o que é de cada uma: a
  cena manda no que se vê (fachada, roupa, por onde o painel começa) e a cidade, nos nomes e ofícios. Sem escolha, tudo segue como antes.

## "Ao acionar" (`AoAcionarFicha.tsx`, automação dos acionáveis, fatia d1, 19/12/2026)
- A seção da ficha dos 7 objetos de `OBJETOS_QUE_MUDAM_O_MUNDO` (em `FichaDoObjeto.tsx`, aberta por padrão) e do pino
  Alavanca (em `FichaDoPino.tsx`). No alto das duas desde 27/12/2026: no objeto é a primeira ficha, com o "Muda o mundo" embaixo; no
  pino vem logo depois da descrição. De cima para baixo: a frase pronta (`fraseDaLista` de
  `regras/automacao/frases.ts`), a lista dos eventos, "Ligar a um evento", "Quem aciona" à vista e "Mais opções" fechado.
- As peças moram em `components/aoAcionar/`: `LinhaDoEfeito.tsx` (o verbo que alterna, o número com − e +, o "⋯"),
  `OpcoesDoAcionavel.tsx`, `ligarAoEvento.ts` (o clique armado acha o alvo pelo teste de clique do editor) e
  `LigarAoEventoNoMapa.tsx` (o aviso e o menu de frases junto do alvo, num portal no `body`; montado em
  `doApp/telaDoEditor.tsx`). Os textos ficam em `rotulosDoAoAcionar.ts`.
- Só edita (`stores/mapa/fatiaDaAutomacao.ts`, um passo do Ctrl+Z por mudança). Nada aplica efeito no mapa: o
  "Acionar agora" e o toque do jogador são da fatia (e). Jornada: `e2e/task-jornada-ligar-alavanca.spec.ts` (4 cliques).
- AVISAR QUE DÁ PARA USAR (23/12/2026): a última parte da seção, `components/aoAcionar/AvisoDeUsoDaPeca.tsx` (nada, contorno, seta, os dois ou seguir a cena; cor, "só de perto", "some depois de usado", "Mostrar de novo"; sem evento, só o motivo por escrito). O da cena inteira é `AvisosDeUsoDaCena.tsx`, na `PaginaCena.tsx`. Os dois usam `AvisoDeUsoCampos.tsx`. Regra: `regras/avisoDeUso.ts`.
- ECO (27/12/2026): entre as opções e o aviso, `components/aoAcionar/EcoDoAcionavel.tsx` (no lugar, por perto, a frase de quem puxou; em "Mais opções do eco", os NPCs, até onde se ouve, a frase de quem só ouve, poeira, tremor e som). O que uma escolha desliga some da ficha. Regra: `regras/ecoDoMecanismo.ts`.
- "Passar para a lista" (`MudaOMundoFicha.tsx`, 20/12/2026): com estado escolhido, o botão tira a ligação de "Muda o
  mundo" e põe o mesmo estado como 1º passo de "Ao acionar", num passo só do Ctrl+Z (`passarParaALista`; a regra é
  `regras/automacao/daAlavancaAntiga.ts`). A dica fica à vista (`lb-field__hint--fixa`); depois do clique a seção diz
  "Passou para a lista. Veja em Ao acionar." (`role="status"`, o foco vai a ela). Jornada:
  `e2e/task-jornada-passar-para-a-lista.spec.ts` (2 cliques e o Ctrl+Z).

## O sol e o corpo na tela trocaram de página (dois pedidos do dono, 24/12/2026)
- SOL E SOMBRA: os ajustes do sol da cena aberta saíram da página Cena. A linha com o resumo e o "Expandir" fica em Grupo › Período
  (`components/sol/LinhaDoSol.tsx`, chamada por `PeriodoDaSessaoSection.tsx`) e abre a janela solta (`sol/JanelaDoSol.tsx`,
  montada em `doApp/pilhaDeAvisosDoApp.tsx`; o miolo é `sol/AjustesDoSol.tsx`). Na página Cena, `SombrasDaCena.tsx` ficou
  com a chave, a sombra no pé e a linha "Abrir o sol". Ajuste novo do sol entra no miolo da janela, nunca nos dois lugares.
  - Cena sem sombra, interior ou presa num período: a janela diz por que nada muda e traz a chave ao lado da frase.
  - `components/janela/JanelaArrastavel.tsx` é a janela que anda (a mesma dos jogos de mesa): arrasto só no `transform`, alça
    com `data-alca` que anda com as setas. Ela fica sempre inteira na tela, também quando cresce. Janela nova usa esta.
  - Esc com o foco fora dela só a fecha se o mapa não o espera (seleção, ferramenta, campo de texto, outra janela).
- CENA PRESA NUM PERÍODO (`periodoFixo`): prender é no botão Luz da barra (`LuzDaCenaRapida.tsx`), e o "Período fixo" saiu do
  Ambiente da cena. Soltar é "Seguir o Período", no botão Luz, em Grupo › Período e na janela do sol
  (`controleParado/CenaPresaNoPeriodo.tsx`).
- CONTROLE PARADO (regra do dono, 24/12/2026): o que não vale agora diz ali o motivo e traz o botão que resolve, com
  `components/controleParado/ControleParado.tsx`; valendo, não diz nada. À vista, nunca só no `title`. Quem segue isto:
  - Porta (`FichaDaPorta.tsx`): trancada, "Abre por" diz quem abre de verdade (`quemAbreAPorta.ts`) com "Destrancar"; aberta,
    "Jogador pode espiar" fica parado com "Fechar a porta".
  - Grade (`components/GridControls.tsx`): "Mostrar grade" mora só no alto de Configurações do mapa; escondida, cor,
    opacidade, espessura e estilo ficam parados. O formato não: ele vale mesmo sem desenho. Na tela da jogadora, a caixa
    Grade para com "O mestre desligou a grade neste mapa." (`player/painel/CaixaDaGrade.tsx`).
- ENVIAR PARA CENA (24/12/2026): um nome só para o ato, no botão direito, na Ficha e no Grupo (`ENVIAR_PARA_CENA` de
  `components/TokenSceneCarryControls.tsx`), e um caminho só (`stores/enviarParaCena.ts`), que leva o token de jogador e o
  avisa. `levarFichaPara` ficou só para a viagem imposta. "Levar junto" é outra coisa.
- BARRA A PASSAGEM (24/12/2026): a primeira linha da ficha de todo objeto, no botão direito e em vários de uma vez
  (`components/barraAPassagem/`, um componente por lugar; o que barra é `lib/obstaculosDeObjeto.ts`). Móvel novo nasce sem
  barrar; construção, e as peças de `PAREDES_ENTRE_OS_MOVEIS` (`lib/doMobilia/catalogo.ts`), nascem barrando. O objeto já
  posto, sem a escolha gravada, segue `ehMovelQueBarra` como antes: não mude essa lista.
- VER COMO É (24/12/2026): a demonstração jogada pela tela e pelo motor de verdade, até 15 s, sem gastar tentativa. As
  fechaduras em `fechaduras/demonstracao/`; os jogos em `minigames/demonstracao/` (registro, janela e um `Palco` por jogo;
  a mão que joga é o `mao.ts` do jogo). Sempre com exemplo inventado, nunca a senha nem as regras do mestre. Jogo novo com
  a dele: `mao.ts` + `Palco` + uma linha no registro + 100 sementes no teste. "Testar sozinho" fica ao lado
  (`components/controlesDoMinigame/VerETestar.tsx`) e abre a Visão de jogador já no jogo (`net/visaoDeTeste/testarSozinho.ts`).
- O CORPO NA TELA: `CorpoNaTelaDaCena.tsx` (ficha recolhida, `lazy`, com o que está ligado no resumo) sobre a
  `CorpoNaTelaSection.tsx`. Vale para a aventura toda. "Ligar por padrão" guarda as escolhas neste computador
  (`stores/corpoNaTelaPadraoStore.ts`); a página Grupo ficou só com a frase que leva até aqui (`OndeFicouOCorpoNaTela`).
- Jornada dos dois: `e2e/task-jornada-sol-no-periodo.spec.ts`.

## A seção Ralo (`FichaDoObjeto.tsx`, O RALO QUE SUGA O GÁS, 21/12/2026)
- Só no ralo de masmorra (`ehRalo`), depois do Canhão, lembrada como as outras (`FichaDoObjetoLembrada id="ralo"`, ícone
  `nevoa`, resumo "Sugando, 5 casas" de `resumoDoRalo`). O corpo é `components/ralo/RaloDoObjetoFicha.tsx` (textos em
  `components/ralo/rotulosDoRalo.ts`): "Movida por", "Suga gás" (liga a opção), "Sugar agora"/"Parar" (`aria-pressed`),
  o alcance de 1 a 20 casas, "Qual gás" (Todos perto ou um dos gases da cena, com a cor; o gás apagado aparece
  desativado) e "Para na parede da sala". Grava por `stores/mapa/fatiaDoRalo.ts`. Nada anima na ficha (controle de toda
  hora). A jogadora não liga o ralo tocando nele. Jornada: `e2e/task-jornada-ralo.spec.ts` (a ficha e a válvula, só
  cliques).

## Fatia d2 da automação (20/12/2026): a lista, o "Movida por", copiar e colar, os modelos e o "Acionar agora"
- "Prédios nesta cena" (`PaginaCena.tsx`) é `components/predio/PrediosDaCena.tsx`: só aparece com um prédio na cena. O prédio de cada sala é a ficha "Prédio" (`components/predio/PredioDaSala.tsx`, em `RoomControls.tsx`).
- `AlavancasDoMapa.tsx`: a ficha "Alavancas do mapa" do Livro › Cena (`PaginaCena.tsx`, fechada de fábrica, `lazy`;
  resumo "3 · 1 sem ligação" por `useResumoDasAlavancas`). Uma linha por acionável da cena (`acionaveisDaCena` de
  `regras/automacao/alavancasDoMapa.ts`) com a frase ou "sem ligação", e o filtro Todas, Sem ligação, Alvo apagado
  (`temAlvoApagado`; o rótulo que não cabe nos ~260 px quebra em 2 linhas, `.lb-alavancas .gr-seg__op`). O clique leva o mapa até ela e passa o Livro à página Ficha (`components/aoAcionar/irAoAcionavel.ts`,
  que usa `goToProp` de `stores/mapObjectNavigation.ts`: a lista Objetos do mapa só tem os objetos que guardam coisas).
- `components/aoAcionar/MovidaPor.tsx` ("Movida por: Alavanca da roda", `quemMove`) mora no topo de
  `ComportaDoObjetoFicha.tsx` (aqui), da água escolhida (`AguaControls.tsx`), da porta e da luz (`PropertiesPanel.tsx`) e
  da sala (`painelDePropriedades/regiao.tsx`). Sem ninguém ligado, não aparece. O gás ainda não tem.
- A seção "Abre e fecha" (`components/abreEFecha/AbreEFechaDoObjeto.tsx`, 26/12/2026) aparece nos objetos de `regras/abreEFecha/tabela.ts`; ligada, o seletor de Versão some (`MobiliaControls.tsx`), porque a versão é o aberto e o fechado.
- A seção "Placa de pressão" (`components/placa/PlacaDoObjeto.tsx`, 29/12/2026) vem antes do "Ao acionar": feitio, quando funciona, quem pesa, esconder e som; a frase do alto diz se ela está solta ou afundada e quem está em cima. Desligada, o mestre escolhe o desenho (solta ou afundada). Com ela ligada o "Ao acionar" perde "Puxar de novo" e "só de perto" (`naPlaca` em `components/aoAcionar/OpcoesDoAcionavel.tsx`), porque as duas perguntas já estão respondidas na placa.
- Na seção "Ao acionar" (`AoAcionarFicha.tsx`): "Acionar agora" (`AcionarAgora.tsx`, pela fachada `servicos/automacao.ts`;
  a frase do que fez sai de `regras/automacao/fraseDoFeito.ts`), "Outros eventos" e "Modelos" (`MenuDaFicha.tsx`, menu de
  ações com setas, Esc e o item indisponível esmaecido com o motivo; a caixa fica no fluxo da seção, logo embaixo do
  botão, porque solta por cima a borda da seção a cortava), "Copiar ligação" e "Colar ligação"
  (`AcoesDaLista.tsx`, a cópia em `stores/ligacaoCopiadaStore.ts`, só da sessão). Os campos do estado, do relógio (pelo
  nome do Cronômetro) e do aviso ficam embaixo da linha do evento (`CamposDeFora.tsx`); o som do aviso é a escolha
  da biblioteca de sons com "Ouvir" (`SomDoAviso.tsx`, 20/12/2026: "Sem som" no vazio; o som que saiu da biblioteca
  aparece com o porquê; o YouTube entra na lista desde 23/12/2026). O modelo pede os alvos pelo aviso sobre o mapa (`modeloNoMapa.ts`,
  `AvisoDoModelo.tsx`, montado em `LigarAoEventoNoMapa.tsx`; Enter = Pronto, Esc = Cancelar) e grava num passo só
  (`somarModelo`); colar também é um passo só (`colarAutomacao`).
- Jornada: `e2e/task-jornada-lista-de-alavancas.spec.ts` (a lista, copiar e colar com um Ctrl+Z, "Acionar agora" e o
  Ctrl+Z, "Movida por").
- A linha do evento (`.lb-ao-acionar__efeito` em `aoAcionar.css`, 20/12/2026) é flex que quebra, não grade: na página
  estreita o número com − e + e o "⋯" descem à direita, e os campos de fora ocupam a linha toda (na grade antiga caíam
  na coluna do interruptor e a frase descia letra por letra). Prova nas larguras 262, 300, 360 e 460 px: o 2º teste de
  `e2e/task-jornada-som-do-aviso.spec.ts`; prints `docs/design/mecanicas/automacao-dos-acionaveis/ao-acionar-*px.png`.

## O que sai do livro para a barra de atalhos (item 45, 22/12/2026)
- Arrastam até o pé do mapa: o som (`paginaDosSons/LinhaDoSom.tsx`) e a linha de "Alavancas do mapa"
  (`AlavancasDoMapa.tsx`), por `levarNoArrasto`; a cena e o personagem, por `useSoltarNaBarra`
  (`components/barraDoMestre/levar.ts`). O clique de cada um segue o de sempre.
- O QUE NÃO VALE AGORA SE DIZ ALI (24/12/2026, `paginaDosSons/AvisosDosSons.tsx`): sala fechada, "Sala fechada: só você
  ouve." com "Abrir mesa online"; na linha do som, "Não tocou para 1." com quem e por quê, e "Repetir ligado: vale no
  próximo toque." com o som já tocando. Valendo, nenhum aparece. Jornada: `e2e/task-jornada-controles-que-se-explicam.spec.ts`.
- `PaginaSons.tsx` registra o `tocador` e o que está soando em `stores/barraDoMestreStore.ts`: a página fica sempre
  montada, e sem ela a casa de som não toca. A janela de sons separada não registra (`doApp` nulo).
- A ficha "Barra de atalhos" da página Mesa é `components/barraDoMestre/PreferenciaDaBarra.tsx` (mostrar e travar).

## Telhado e copa (item 20, 22/12/2026)
- `CoberturasDaCena.tsx` + `coberturasDaCena.css` (Livro › Esta cena, "Telhado e copa"): uma chave para o telhado e uma
  para a copa; com a chave ligada, a força (e, na copa, a clareira de 1 a 8 casas). Desligar guarda os números. Grava por
  `mudarCoberturas` (`stores/mapa/fatiaDasCoberturas.ts`); o arrasto de um deslizante é um passo só do Ctrl+Z.
- `FichaDoCarimbo.tsx`: o Tipo é agrupado (`components/carimbos/OpcoesDoTipoDeCarimbo.tsx`): Vistos de lado, Vistos de cima
  por grupo e Importados.
- `CopaDoCarimbo.tsx` ("É copa", na ficha do carimbo): a escolha do mestre vence a espécie; voltar ao que a espécie diz
  apaga o campo. A regra é de `regras/copas.ts`: a tela não decide que árvore é copa.
- "Copas transparentes" é do editor, só do mestre e só até fechar: mora na linha Telhados das Camadas
  (`TransparenteDosTelhados`, em `components/GridControls.tsx`). Jornada: `e2e/task-jornada-telhado-por-visao.spec.ts`.

## O cofre com conteúdo e senha (23/12/2026)
- O cofre guarda coisas como o baú (`ehMobiliaComConteudo`, `lib/conteudoDoObjeto.ts`): a mesma ficha Conteúdo. No cofre e no baú, a seção Senha (`conteudo/SenhaDoObjetoFicha.tsx`) fica entre o que tem dentro e o "Ao abrir": Sem senha, Teclado ou Disco. A caixa e o barril não a têm: eles se quebram.
- As opções (senha, dica, trava, erros e "Destravar") são as da porta, em `components/fechaduras/OpcoesDaSenha.tsx`; opção nova entra lá e vale para os dois.
- ABRE COM (29/12/2026, `conteudo/ChaveDoObjetoFicha.tsx`): o que se abre aceita uma chave, o nome de um item, como na porta. O gaveteiro, o armário de evidências e a mesa de escritório usam esta mesma ficha, depois de ligado o "Guarda itens" (`conteudo/GuardaItens.tsx`).
- As seções Quadro (`components/quadroDeInvestigacao/QuadroNaFicha.tsx`; o editor é uma janela que baixa na primeira abertura) e Extintor (`components/extintor/ExtintorNaFicha.tsx`) moram na mesma ficha do objeto.
- Sem minigame (`abreSemJogo`: o cofre, e o baú com senha), o interruptor de "Ao abrir" vira "O jogador pode abrir".
- Com um puzzle preso ao cofre ou ao baú, o puzzle é a tranca (`regras/puzzleNaTampa.ts`): a seção diz "Abre quando o puzzle for resolvido" e não oferece a senha. Resolvido, o objeto se abre como sempre; "Zerar progresso", na ficha do puzzle, tranca de novo.
- "Fechar e repor" tranca de novo com a mesma senha. A cópia nasce fechada, sem os erros nem a trava (`objetoDeCopia`), e não leva o puzzle.
- A digitação é um Ctrl+Z só: `updateProp(id, patch, chave)`. Teste: `conteudo/SenhaDoObjetoFicha.test.tsx`.

## Fechar as frestas deste mapa (`FrestasDoMapa.tsx`, 28/12/2026)
- No fim da ficha da ferramenta Parede, e só lá. O primeiro clique só procura, em todos os andares, e marca no mapa; a lista passa por elas, liga ou desliga cada uma, e fechar é um Ctrl+Z só.
- A procura é `lib/frestasDoMapa.ts` (pura), a revisão é `stores/revisaoDasFrestas.ts` e quem grava é `fecharFrestas` da `mapStore`. Parede de Sala, de desenho, da planta da casa, com porta ou travada não se mexe: a solta é que vai até ela. O que não dá para fechar, até o vão entre dois cantos já emendados, aparece em cinza com o motivo. Teste: `stores/frestasDoMapa.test.ts`.

## A seção Alquimia (`AlquimiaDoObjetoFicha.tsx`, 23/12/2026)
- Só na mesa de alquimia, antes dos Jogos de mesa: a chave "Preparar poções nesta mesa" cria ou tira o desafio `alquimia` preso ao objeto (o mesmo da página Jogos, com o mesmo Ctrl+Z), e ligada mostra o `PainelDaAlquimia` (Livre ou Só receitas, dificuldade, jogar o preparo). Livre tem o botão do caderno do mestre (`components/alquimia/CadernoDoMestre.tsx`); as receitas só aparecem em Só receitas.
