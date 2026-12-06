# Transformações: plano da construção (06/12/2026)

Fila que transforma o protótipo aprovado (`prototipo.html`, `README.md`) em app. Cada etapa atualiza a própria linha.

## Objetivo (pedidos literais do dono, 06/12)

1. 00:42: cartões da técnica e da transformação com desenhos diferentes: "porque um fica de um jeito e outro fica de outro?"
2. 00:42: "vamos ter que trabalhar em transformações agora pelo que eu vi você coloque que só dá para se transformar se for técnica overload mas não só existe esse tipo de transformação, faça um protótipo para mim para trabalhar transformações."
3. ~00:50: "Ae vai ter transformações que liberam outro conjunto de habilidades, ou mudança de status temporários, ou é necessário certas condições para ativar, você pode checar todas as transformações dos jogadores para ter uma leve base."
4. ~01:30, depois de ver o protótipo: "Perfeito, pode fazer e outra coisa, coloca fadiga para perder temporareamente metade de todos os status, pode ser."

Pronto = as 10 formas dos jogadores montadas e funcionando na batalha (host e jogador na LAN), o cartão único na ficha e no site, a Fadiga de metade dos status personalizável, o balanceador cobrindo toda mecânica nova e nenhum hash antigo de `lib/treino/lutaAutomatica.igual.test.ts` mudado.

## Decisões (as perguntas do README respondidas com "pode fazer" = o recomendado)

- **D1 Fadiga nova.** Na Fadiga da forma, "Perde X% de todos os status": cada atributo do sistema cai X% (padrão 50, de 10 a 90) pelos turnos da Fadiga. HP e SP atuais não mudam. Caixa "também o máximo de HP e SP", desligada por padrão. A Fadiga de antes (-10 de Agilidade) continua igual e é o padrão das formas antigas. Campos `fadigaPorcento` e `fadigaMaximos`. O motor pula `pedidoDaFadiga` nesse ramo (ele trocaria a Fadiga pela de fábrica). A conta usa a ficha depois do desfazer (sem os bônus da forma), truncando como `quedaFixada`.
- **D2 Multiplica.** `ModDaForma.modo 'multiplica'`, valor em % (120 = x1,2). No cartão vira `Modificador.vezes` com delta 0; a conta fica em `atributoComposto`, depois das somas. App de antes e site leem delta 0: a forma fica sem o bônus, nada quebra.
- **D3 Resiliente.** Escudo da forma e "acaba quando o Escudo zerar" já existem. Entra só `escudoDe` (atributo): o Escudo vale a Resistência da ficha no momento em que a forma liga.
- **D4 Invocação presa à forma.** Invocado com dura `'forma'`, `porAtaque` e `primeiroDano`; teto = `max` da peça (o editor põe 3); todos somem em `desligarAForma`; `tempoDoInvocadoAcabou` é a segunda checagem. Liberada também na Overload.
- **D5 Níveis.** Custo de cada Parte escrito à mão. Técnica de cópia única usa o "Um destes" de B3 (só B3, sem "não"). Opção `semRecurso 'desceECobra'` desce e cobra a Parte de baixo, uma de cada vez; sem a opção, como hoje.
- **D6 Gatilho na forma.** Campo `ligaSozinha` na forma; o app cria e mantém a Passiva por baixo (`PecaGatilho.daForma`), só leitura no editor. Referência por id; Salvar e Remover da forma limpam a Passiva; técnica trazida de outra ficha perde o vínculo.
- **D7 Quem controla.** `controle` `'mestre' | 'robo'` (ausente = dono) + `atacaAliados`. O host recusa o pedido do jogador com o motivo. Com robô, a vez começa com um Atacar no alvo mais perto. Na luta de teste, mestre joga como robô.
- **D8 Aura da forma.** Não grava no token: `FormaNaBatalha.aura` copiada ao ligar, a tela mostra a aura derivada; ao acabar volta a de antes (Desfazer da batalha também). O jogador recebe pelo `token.aura` do recorte.
- **D9 Cartão único** em `CartaoLido` (aba Transformações, ficha do jogador, site); a lista Habilidades segue o mesmo esqueleto.
- **D10 Custo por turno de verdade.** A forma montada aceita Custo `'porTurno'` na mecânica; `custoPorTurno` lê: custo porTurno da mecânica montada, depois o "(por turno)" do campo Custo, depois o "Gasta N SP por turno" do Requisito (fica para fichas de texto). O lembrete Aplicar/pular fica igual.
- **D11 Formas da mesa.** As 10 formas montadas por script fora do repo, backup do `rpg.json`, conferência pela mecânica 15. Guilherme e May ficam de fora; o Pistoleiro não muda.
- **D12 Não deixa desligar.** Campo `travada` só bloqueia o Desfazer; Dura, "acaba quando", descida de Parte e Encerrar continuam desligando.

## Fila

| Etapa | Trilha | O que entrega | Estado |
|---|---|---|---|
| M1 | MOTOR | Este PLANO; campos novos da forma; mecânica 15; D1, D2, D10, D12; balanceador | Feita (06/12), menos o "também o máximo de HP e SP" do D1 (pendência 1, dono M2). Ver "M1: o que entrou" |
| M2 | MOTOR | D5 (cópia única + `desceECobra`), a forma que tranca técnicas enquanto dura; jornada só de cliques do M1 e do M2 | Feita (06/12). D3, D6 e a pendência 1 passaram para a M2b (o orçamento de passos da etapa). Ver "M2: o que entrou" |
| M2b | MOTOR | D3 (`escudoDe`), D6 (`ligaSozinha` + Passiva por baixo), D1 "também o máximo de HP e SP", refazer o "Um destes" da cópia única no Salvar quando entra Parte nova | Aberta (pendências 1, 2 e 6; D3 e D6 feitos no M3) |
| M3 | MOTOR | D3, D4, D6 + Despertar, Carregada; D7 (quem controla) | Feita em parte (06/12): D3, D4 (sem o 1º dano), D6 e o atalho Despertar. Ficam para a M3b: o 1º dano do invocado, a Carregada, D7, a jornada dos lobos (pendências 7 a 12). Ver "M3: o que entrou" |
| M3b | MOTOR | O que sobrou do M3 (pendências 7, 8, 10, 11 e 12; a 9, D7, foi feita no M4) | Aberta |
| M4 | MOTOR | D8 (aura da forma) + D7 (quem controla) + jornada LAN | Feita em parte (06/12): D8 e D7 no motor, no host, no mapa do mestre, no robô e no editor. A jornada LAN da aura e o menu do jogador na LAN (pendências 3, 14 e 15) ficaram para a M4b. Ver "M4: o que entrou" |
| M4b | MOTOR | O que sobrou do M4 (pendências 3, 14 e 15) | Aberta |
| T1 | TELA | D9 cartão único (aba Transformações, ficha do jogador, site, lista Habilidades) | Feita (292c082bc, b169db656, f51ee6dd1). Ver "T1: o que entrou" |
| T2 | TELA (+ editor depois do M4) | Editor da forma em 3 eixos; chip "da forma X" na Passiva gerada | Feita (06/12, 4a40293ae), com a Carregada apagada até a M3b (pendência 20). Ver "T2: o que entrou" |
| D | dados | D11: as 10 formas montadas, "Gasta N SP por turno" sai do Requisito | Feita (06/12): as 10 formas gravadas no rpg.json da campanha, com backup, conferidas pela leitura do app. Ficam as pendências 16 a 19. Ver "D: o que entrou" |
| Fechamento | todas | Auditoria item a item contra os 4 pedidos literais; hashes; pendências | Aberta |

## Decisões do Claude

- M3 (D4): o "a cada ataque" chama sempre 1 invocado por golpe (o `porUso` da peça não multiplica), sem gastar ação, custo, usos nem carga: quem paga é a forma. Conta como ataque todo golpe do dono (Atacar e técnica).
- M3 (D4): a linha do golpe não diz "chama 1 Lobo" (a reação reescreve o texto do golpe); quem avisa é a pendência do Colocar, como na invocação de sempre.
- M3 (D4): na luta de teste, as pendências "enquanto a forma" nascem pela opção `formas`; as outras pendências seguem como antes (nenhum hash muda).
- M3 (D6): a Passiva por baixo mora em Técnicas com o nome "<forma>: liga sozinha"; o Desfazer do Remover devolve só a forma (o próximo Salvar dela refaz a Passiva).
- M3 (D6): o editor oferece 5 gatilhos para ligar sozinha (vida abaixo de N%, ao ser atingido, ao receber dano, começo da vez, rodada N); o leitor aceita todos os da peça Gatilho. O Despertar é uma caixa de atalho, sem campo próprio.
- Mecânica 15 para todas as chaves novas de M1 a M4, juntas em `precisaDaVersao15`. Nenhuma versão sai no meio; se sair, a etapa seguinte usa a 16.
- Todo campo novo é opcional; ausente = o comportamento de antes. Nenhum hash de `lutaAutomatica.igual.test.ts` muda; casos de robô novos ficam em `lib/treino/roboDasTransformacoes.test.ts`, sem hash novo.
- Exceções de trilha, dono M1: `lib/ajusteDaFicha.ts`, `lib/personagem.ts` (só `Modificador.vezes`) e `components/batalha/ListaDeFormas.tsx`. Estão fora das duas trilhas.
- Carregada e Despertar não ganham campo próprio: são atalhos do editor (A5 para a Carregada; `ligaSozinha` + dura 0 + `travada` para o Despertar). Os 8 tipos são pontos de partida (`formaDoTipo`), nunca modo escondido.
- O chip "da forma X" da Passiva gerada fica para a T2.
- D1 com `fadigaMaximos`: o atual acima do novo máximo é cortado e não volta.
- D10: o lembrete Aplicar/pular fica (muda o lugar do custo, não o jeito de pagar).
- D12: o campo `travada` só bloqueia o Desfazer.
- M4 (D8): a aura segue a FICHA, como a imagem da forma (`formaNoToken`): a última forma ligada com aura (`cartoesAtivos`, `auraDaFormaLigada`) vence a do token. Não foi copiada em `FormaNaBatalha` como o desenho do plano dizia: assim a forma ligada pela ficha, fora da batalha, também acende, e a descida de Parte, o Desfazer e o fim da forma voltam a aura de antes sem código próprio (eles mexem no `cartoesAtivos`).
- M4 (D8): o recorte do jogador e a TV recebem a aura da forma no `token.aura` (`mapaComAsAurasDasFormas`), o campo que já atravessa; o `ViewInputs` ganhou `auras` para o host refazer o recorte quando só a forma muda. O fio da LAN não mudou (`protocol.ts` intocado).
- M4 (D7): a recusa ao jogador vale para todo pedido de ação que passa no `podeAgir` (Atacar, técnica, Mover, Concentrar, Ativar e Desfazer a forma). A reação (esquiva, bloqueio) e a passiva fora da vez seguem com o dono.
- M4 (D7): no controle do robô, o Atacar do começo da vez sai sem arma, com o dano sugerido e o "fora do alcance" confirmado (ele não anda até o alvo). Sem alvo, ou com o Atacar recusado, nada acontece e o mestre passa a vez. O plano dizia "passa a vez"; passar sozinho podia encadear vezes sem ninguém olhar.
- M4 (D7): no robô da luta de teste, o descontrolado tem um alvo só, o mais perto, e não apoia ninguém (os aliados dele viram só ele). Na luta de teste o "mestre" joga como o "robô" (motivo na cobertura). A 1ª vez da luta de teste nasce dada e não passa pelo `comecarAVez`: ali quem bate é o robô; da 2ª vez em diante, o host bate primeiro.
- M4 (D7): o "pode atacar aliados" só é aceito com o mestre ou o robô no controle (o leitor recusa sozinho). O tipo Descontrole (T2) liga o campo.
- Exceções de trilha do M4, todas com dono M4 e já previstas no desenho, menos a última: `lib/auras.ts`, `net/hostSession.ts`, `pixi/PixiCanvas.tsx` e `net/telaEnviadaNoHost.ts`. A última entrou porque o `ViewInputs.auras` mora ali.

- M1 (D10): o custo "por vez" na forma montada NÃO entra em `precisaDaVersao15`. A validação nunca o recusou (o bloco "Quanto custa" já o oferece em qualquer técnica), então marcá-lo faria a leitura recusar fichas gravadas na 14. Muda só quem lê: `custoPorTurno` olha primeiro a mecânica da forma montada.
- M1 (D2): `comOsModsDaForma` (textoGerado.ts) passou a comparar também o `vezes`; sem isso o Salvar não regravava o multiplica (o delta é sempre 0).
- M1: os campos novos não mudam a estrutura de nenhum diagrama (batalha-turnos, combate-tres-entradas, alcance-da-mira): sem nota nos diagramas.
- M2 (D5): `parteQuePaga` mora em `custoPorTurno.ts`, não em `transformacao.ts`: o custo da Parte vem de `custoPorTurno`, e `custoPorTurno.ts` já importa `transformacao.ts` (o contrário faria import circular). A store e a faixa do lembrete leem dela (um lugar só).
- M2 (D5): o "desce e cobra" é lido da forma que não pagou (a Parte de cima). Cada descida confere o SP com a ficha de DEPOIS dela (a Parte desligada pode levar SP máximo junto). Se a store recusar a cobrança da Parte de baixo, a descida fica e a linha sai sem o "(paga N SP)".
- M2 (D5): `semRecurso` vale também sem grupo (sem Parte abaixo = sai da forma, como antes); o editor só o mostra com grupo, para a forma antiga que perder o grupo não virar "mecânica inválida".
- M2 (D5): a caixa "As mesmas técnicas valem em todos os níveis do grupo" vale para todas as técnicas da forma de uma vez. Desmarcar devolve cada uma ao B3 da forma aberta no editor; o "x" do chip tira a técnica do grupo inteiro (o "Um destes" sai).
- M2 (tranca): a lista "Tranca enquanto dura" não oferece as técnicas da própria forma (seria pedir e proibir a mesma forma).
- M2 (balanceador): não existia tabela de cobertura dos requisitos B3 / "Um destes"; entrou `COBERTURA_DAS_LIGACOES_DA_FORMA` (`copiaUnicaNoGrupo`, `trancaEnquantoDura`) em `TABELAS_DA_COBERTURA`.
- M2: exceção de trilha, dono M2: `lib/laboratorio/personas.testkit.ts` (a persona Kael Dragão, só em `FICHAS_DO_LABORATORIO`, fora das PERSONAS: estresse e balanço iguais), para a jornada `e2e/lab-transformacoes-m2-forma-em-niveis.spec.ts`.
- M2: nenhum diagrama muda de estrutura (a descida e os requisitos seguem pelos mesmos caminhos): sem nota nos diagramas.
- T1 (D9): a forma montada esconde todos os campos de texto que as peças escrevem nela (Ação, Efeito, Custo, Duração, Usos, Ataques extras, Dano recebido, Deslocamento), e não só Ação/Custo/Tempo/Dano: o protótipo aprovado mostra na forma só o Grupo e o quadro MECÂNICA, e o quadro já diz o resto com o número da ficha. Grupo, Descrição e Requisito ficam.
- T1: a forma de texto com "o mestre decide os números" (C6) não mostra o quadro MECÂNICA (não tem peças; o quadro só daria o aviso de mecânica inválida).
- T1: imagem que não carrega também some (nada de quadrado com a inicial), no cartão lido e na lista Habilidades da edição. O campo Imagem do editor continua com as iniciais: é onde se escolhe a imagem.
- T1: a coluna dos rótulos tem 9,5em em todo cartão (cerca de 140 px, perto dos 132 px do protótipo; cabe "Usos por batalha:"). As linhas densas das técnicas dentro da forma ou da arma continuam com a largura do rótulo.
- T1: o tipo embaixo do nome usa o nome que o app já dá à aba ("Habilidade", e não "Técnica" como no protótipo), mais ", Overload" na forma Overload.
- T1: o chip do atributo que a forma multiplica (D2) mostra "×1,2", como no protótipo; antes mostraria "+0".
- T1: nenhuma linha nova no balanceador, porque a T1 só mexe na tela e não cria mecânica. Nada muda na LAN: o jogador e o site do Lobby desenham o mesmo `CartaoLido` (PlayerFicha usa a ficha do sistema, que no One Piece é FichaDePersonagem; o TelaFicha do site usa PlayerFicha). A FichaDBT (sistema DBT) tem cartões próprios e ficou fora.
- T1: nenhum diagrama muda (só a tela do cartão).
- T2: os tipos preenchem só os campos do jeito de ligar, de acabar e de quem controla (Overload, gatilho, trava, `controle`, `atacaAliados`, grupo, `semRecurso`, `dura`, e `naoErra` + Fadiga na Overload). Atributos, dano recebido, deslocamento, Escudo, marca, aura e técnicas ficam como o dono deixou: clicar num tipo numa forma pronta não apaga o trabalho dele. Os campos do tipo de antes saem (`semOTipo`), e o Ctrl+Z do editor devolve.
- T2: o tipo aceso é o que os campos de agora formam (`tipoDaFormaAgora`), nunca um campo gravado. A ordem da leitura: `controle` dá Descontrole; gatilho + até desligar + trava dá Despertar; só o gatilho dá Por gatilho; depois Overload; grupo + "desce e cobra" dá Em níveis; só o grupo dá Troca no grupo; o resto é Ligar e manter.
- T2: "Em níveis" e "Troca no grupo" põem como grupo o que já havia, senão o nome da forma, senão "Níveis". "Por gatilho" começa em "ao ser atingido" (a Pele de Pedra); "Despertar" em vida abaixo de 30%, 1 vez por batalha (o de partida do M3). Overload, Por gatilho e Descontrole põem turnos (5, 3 e 3) só quando a forma estava "até desligar".
- T2: a Carregada fica apagada, com o motivo escrito embaixo dos tipos (pendência 20): sem a linha "Para ligar" (pendência 8, M3b), o tipo não teria campo para preencher, e um botão que não faz nada é defeito.
- T2: o Jeito "Overload" usa o mesmo caminho da linha Ação (`trocarUso` e `mecanicaNaCategoria`); um lugar só, o `limite.overload`. A ação e o custo de ligar e os Requisitos aparecem em "Condições para ativar" só lidos, com o nome da linha onde mudam: dois controles para o mesmo campo seriam campo duplicado.
- T2: o atalho "Despertar" do M3 (a caixa) saiu: virou o tipo Despertar, e a trava ficou só em "Como acaba". A caixa "Liga sozinha" virou o Jeito "Sozinha, por gatilho". Os rótulos que as jornadas usam continuam iguais.
- T2: a frase do topo é a `fraseDaPeca` (a do quadro MECÂNICA), mais "Libera X" e "Enquanto dura, fica sem Y", lidos dos Requisitos das técnicas. O plano pedia `fraseDaForma` em `resumo.ts`, mas lá já existe uma função privada com esse nome (a forma do alvo). Por isso ela mora em `tiposDaForma.ts`, sem mexer no `resumo.ts` do MOTOR. O teste confere "x1,2 de Agilidade", a frase que o cartão já usa, e não "Agilidade x1,2".
- T2: o chip "da forma X" usa o nome gravado na Passiva (`daForma.nome`), que o Salvar da forma atualiza. Foi para a T2 a pedido do plano, em `ListaDeHabilidades.tsx`, que estava limpo no `git diff --stat`.
- T2: nenhuma linha nova no balanceador, porque a T2 não cria campo nem mecânica (só tela dos campos de M1 a M4). Nenhum diagrama muda, porque o INDEX não tem diagrama do editor de habilidades.
- D: a montagem segue o Salvar do editor do mestre, peça por peça: `formaNova` dá a base, depois `cartaoComAMecanica`, `cartaoComTextoGerado` e `comOCartaoGravado`. O texto de antes vai para o extra "Texto de antes", como no Montar, e o Desmontar o devolve. Nenhum JSON foi escrito à mão.
- D: a versão gravada é a que `guardarMecanica` escolhe, ou seja, a menor que a mecânica pede. As formas com chave nova ficam na 15 (multiplica, `escudoDe`, `semRecurso`, invocação presa à forma). As duas do Jimboy não usam chave nova e ficam na 5, então o app de antes também as lê. A conferência aceita versão até 15.
- D: do Requisito sai só o "Gasta N SP por turno" (D10). O resto do texto do dono fica como estava: na Parte 1, a nota de que ela não gasta; na Ignição, os usos e a tranca; na Resiliente, que ela dura enquanto houver resistência. Os números deles já estão nas peças.
- D: os modificadores 0 da Parte 3 da Ryoko (cinco atributos com +0) não viram peça, porque não fazem nada. Os outros números ficaram iguais aos de antes, e a conferência comparou um por um.
- D: nenhuma forma da mesa tem Fadiga, porque nenhum texto fala dela. A Caçada Começa tem Overload, não erra, dura 5 vezes, dá +1 ação e custa 200 SP ao usar, como diz a ficha. O Lobo dela tem 40 de vida, 20 de dano, anda 3, no máximo 3, enquanto a forma durar e um por ataque.
- D: as três Partes da Ryoko levam "desce e cobra". A Parte 1 não custa nada, então nela a opção não tem efeito, mas o grupo fica igual. As do Jimboy ficam sem a opção (o plano não pediu): descem uma Parte sem cobrar, como antes.
- D: o `fichasNoAcervo` deste rpg.json só guarda onde cada ficha mora, não guarda cópia de ficha. Nenhum dos 5 jogadores está nele, então não havia segunda cópia para igualar.

## T2: o que entrou

- **Editor da forma em 5 partes** (`client/src/components/batalha/editor/pecas/PecaTransformacao.tsx`), na ordem do protótipo: 1 Condições para ativar (Jeito: Quando eu quiser | Overload | Sozinha, por gatilho; o gatilho; usos por batalha; a ação e o custo de ligar e os Requisitos, lidos; Ao ligar), 2 Status temporário (atributos soma | multiplica, ações a mais, dano recebido, deslocamento e teto, Escudo, marca, acerto na Overload, aura, quem controla), 3 Libera habilidades (técnicas da forma e cópia única, tranca enquanto dura, a invocação da forma lida), 4 Como acaba (dura, "Não deixa desligar", acaba quando, grupo e sem recurso), 5 Depois (Fadiga e o "perde X%", Ao acabar). Cada controle grava o mesmo campo de antes; só mudou de lugar.
- **No topo**: "O que o app vai fazer" (a frase ao vivo, `aria-live`), os 8 tipos como pontos de partida (`formaDoTipo` em `tiposDaForma.ts`; o aceso sai de `tipoDaFormaAgora`) e a navegação das 5 partes, que leva o foco junto.
- **Chip "da forma X"** na Passiva que a forma mantém por baixo (`formaQueMantem` em `components/habilidades/ListaDeHabilidades.tsx`).
- **Testes**: `tiposDaForma.test.ts`, com 3 testes. Despertar; Em níveis (o leitor aceita os dois resultados); e a frase da Ignição com "x1,2 de Agilidade" e "sem Controle do Fogo". A jornada só de cliques `client/e2e/lab-editor-da-forma.spec.ts`: + Transformação, nome Escamas, tipo Em níveis, a frase e o grupo conferidos, a navegação até "Como acaba", Salvar; na Arena, o Kael liga a Escamas (registro "Kael Dragão ativa Escamas"); de volta à ficha, o Jeito "Sozinha, por gatilho" cria a Passiva com o chip "da forma Escamas". Prints de layout: `provas/T2-01-editor-em-3-eixos-tipo-em-niveis-1280.png`, `T2-02-editor-parte-como-acaba-1280.png`, `T2-03-arena-escamas-ligada-1280.png`.
- **Vermelhos vistos** (06/12, antes do código): os 3 testes com o `tiposDaForma.ts` vazio: `AssertionError: expected [ undefined, undefined, 3, …(4) ] to deeply equal [ 'vidaAbaixo', 'umaPorBatalha', …(5) ]`, `expected [ '', undefined, +0, undefined, …(3) ] to deeply equal [ 'Escamas', 'desceECobra', +0, …(4) ]` e `expected [ false, false ] to deeply equal [ true, true ]`. A jornada: `TimeoutError: locator.click: Timeout 15000ms exceeded` em `getByRole('group', { name: 'Começar de um tipo' }).getByRole('button', { name: 'Em níveis', exact: true })`.
- **Verde**: os 3 testes passaram, e a regressão do editor, das habilidades, da FichaAbas e de `lib/batalha/mecanica` também (27 arquivos, 128 testes, `--maxWorkers=2`). A jornada passou (Edge, `--workers=1`, trace desligado) no Vite de desenvolvimento sem HMR na 1466, que depois foi derrubado, com a pasta `.vite-1466` apagada. `rtk proxy npx tsc --noEmit -p .` e `-p tsconfig.e2e.json` deram EXIT 0, sem nenhuma linha, depois do último conserto. `rtk proxy git diff -- client/src/lib/treino/lutaAutomatica.igual.test.ts` saiu vazio. As duas jornadas de antes que mexem no editor da forma também passaram com o editor novo (`lab-transformacoes-m2-forma-em-niveis.spec.ts` e `lab-l10d-forma-pelo-editor.spec.ts`, 2 de 2), e os prints delas voltaram ao HEAD.
- **De passagem**: a nota da Fadiga de fábrica mostrava "durar.." (ponto duplo); o print T2-02 mostrou, e foi consertado.

## T1: o que entrou

- **Cartão lido** (`components/FichaAbas.tsx`, `CartaoLido`): quadro MECÂNICA também na forma; a forma montada sem os campos que as peças escrevem; imagem só quando há imagem (`components/habilidades/ImagemDoCartao.tsx`, novo); tipo embaixo do nome; chip "×N" do multiplica. Ativar (forma) e Testar (técnica) já usavam o mesmo botão, no mesmo lugar.
- **Coluna dos rótulos fixa** (`components/FichaDePersonagem.css`, `.lb-cartao__linhas`).
- **Lista Habilidades da edição** (`components/habilidades/ListaDeHabilidades.tsx`): imagem só quando há imagem.
- **Testes** (vistos vermelhos antes do conserto): `components/FichaAbas.cartao.test.tsx`: `expected null not to be null` (sem o quadro MECÂNICA na forma), `expected <div class="lb-cartao__imagem">…(1)</div> to be null` (o quadrado "U"), `expected [ 'AGI +0' ] to deeply equal [ 'AGI ×1,2' ]` (o chip). Jornada só de cliques `e2e/ficha-transformacao-cartao.spec.ts`: `expect(locator).toHaveCount(expected) failed … Expected: 0, Received: 1` (o quadrado "P" da Pedra) e, depois, `Expected: "Habilidade" … element(s) not found` (o tipo). Verdes depois; 2 prints em `provas/T1-*.png`.
- **Verificação**: `tsc -p .` e `-p tsconfig.e2e.json` zerados; 69 testes da ficha verdes (FichaAbas, FichaDePersonagemDialog, PlayerFicha, LivroDeRegras, EditorDeSistemaDialog).

## M1: o que entrou

- **Mecânica 15**: `VERSAO_DA_MECANICA` 15, `precisaDaVersao15` (Fadiga em %, `fadigaMaximos`, `travada`, `modo` no atributo), leitura e gravação (`guardarMecanica`). A 0.6.25 lê a 15 como "atualize o app".
- **D1**: `fadigaPorcento` (10 a 90, o editor nasce com 50) e `fadigaMaximos` (só lido e gravado; ver pendência 1). Motor em `stores/batalha/formas.ts` (`desligarAForma`): pula `pedidoDaFadiga`, conta com a ficha sem a forma (`modsDaFadigaEmPorcento`, transformacao.ts), selos "Fadiga" em grupos de 4 mods. Frase: "Quando acaba: Fadiga por N turnos, perde X% de todos os atributos".
- **D2**: `ModDaForma.modo 'multiplica'` (101 a 300 %), `Modificador.vezes` (personagem.ts), conta em `atributoComposto` (ajusteDaFicha.ts) depois das somas, em inteiros.
- **D10**: `custoPorTurno` lê o custo "por vez" da mecânica da forma montada antes do campo Custo e do Requisito.
- **D12**: `travada`: `podeAgir` (golpe.ts) recusa o Desfazer com "X só desliga no fim da batalha"; o painel da forma (ListaDeFormas.tsx) apaga o Desfazer com o motivo; o robô Esperto não a desfaz pelo custo (robo.ts).
- **Editor** (PecaTransformacao.tsx): Soma | Multiplica por atributo; "Não deixa desligar antes do fim da batalha"; "Perde uma parte de todos os atributos" + o %.
- **Balanceador**: `COBERTURA_DA_FORMA_DA_PECA` ganhou `fadigaPorcento`, `fadigaMaximos`, `travada`; tabela nova `COBERTURA_DO_MOD_DA_FORMA` (soma, multiplica) em `TABELAS_DA_COBERTURA`.
- **Hashes**: `rtk proxy git diff -- client/src/lib/treino/lutaAutomatica.igual.test.ts` vazio; o teste do guarda passou.
- **Vermelhos vistos** (cada conserto desligado à mão, teste rodado, conserto de volta):
  - leitura: `expected { …(2) } to deeply equal { …(2) }` (o "pede a 15" falso). O "forma de hoje regrava igual" é guarda: verde antes e depois, por natureza.
  - D1 (store): `expected [ -10, undefined, undefined, 1, 500 ] to deeply equal [ -20, -15, -10, 8, 500 ]`; robô (a): `expected -10 to be -20`.
  - D2: `expected [ [ { …(3) } ], 50 ] to deeply equal [ [ { …(3) } ], 60 ]`; `expected [ Array(1) ] to deeply equal [ { atributo: 'agilidade', …(2) } ]`.
  - D10: `expected null to deeply equal { tipo: 'valor', recurso: 'sp', …(2) }`; `expected [ [], undefined ] to deeply equal [ [ 10 ], 5 ]`.
  - D12 (store): `expected [ true, false, false ] to deeply equal [ false, true, false ]`; robô (b): `expected [ true, …(1) ] to deeply equal [ true, [] ]`.
- Testes: `lib/batalha/transformacao.m1.test.ts`, `stores/batalhaFabrica.m1Formas.test.ts`, `lib/treino/roboDasTransformacoes.test.ts`.

## M4: o que entrou

- **D8, aura da forma**: `PecaTransformacao.aura` (um `TipoDeAura` da lista do menu do token; mecânica 15), levada à `FormaAMao` em `leitura.ts`. `auraDaFormaLigada` e `aurasDasFormasDoMapa` (`lib/batalha/transformacao.ts`) dão, por token, a aura da última forma ligada com aura. `auraNaTela`, `tokensComAsAurasDasFormas` e `mapaComAsAurasDasFormas` (`lib/auras.ts`) põem essa aura no token só na tela, sem gravar. O mestre a vê no mapa (`PixiCanvas.tsx`, junto das pastilhas). O jogador a recebe no `token.aura` do recorte (`hostSession.ts`: `snapshotFor` e a TV; `telaEnviadaNoHost.ts`: `ViewInputs.auras`). Quando a forma acaba, a aura de antes volta sozinha, e o mesmo vale para o Desfazer e para a descida de Parte.
- **D7, quem controla**: `PecaTransformacao.controle` ('mestre' | 'robo'; ausente = o dono) e `atacaAliados` (só com `controle`; mecânica 15). `controleDaForma` e `motivoDoDescontrole` ficam em `transformacao.ts`. O `podeAgir` (`lib/batalha/golpe.ts`) recusa todo pedido do jogador com "X está descontrolado (forma): quem decide é o mestre/o robô"; o mestre age como sempre. No controle do robô, o fim do `comecarAVez` (`stores/batalha/vez.ts`, `golpeDoDescontrolado`) manda um Atacar no mais perto, com a regra pura `alvoDoDescontrolado` (`lib/batalha/descontrole.ts`): o mais perto no mapa, empate pela ordem; sem mapa, o primeiro do outro lado; com "pode atacar aliados", o aliado entra.
- **Editor** (`PecaTransformacao.tsx`, `AuraEControleNaTela`): a caixa "Acende uma aura" com a escolha "Aura da forma", e "Quem decide as ações" (o dono | o mestre | o robô) com a caixa "Pode atacar aliados" quando não é o dono. O resumo diz "acende a aura Fogo" e "quem decide é o robô (ataca o mais perto), e pode atacar aliados".
- **Balanceador**: `COBERTURA_DA_FORMA_DA_PECA.aura` (MOTOR, só aparência), `.controle` (pela opção `formas`; na luta de teste o "mestre" joga como o "robô") e `.atacaAliados` (NO_MAPA). Robô: `lerACarta` (`robo.ts`) dá ao descontrolado um alvo só, o de `alvoDoDescontrolado`. O caso (h) está em `roboDasTransformacoes.test.ts`.
- **Testes** (`lib/batalha/transformacao.m4.test.ts`, 4, mais o robô (h)): a peça com aura lê, regrava igual e pede a 15, e no mapa do mestre a aura da forma ligada vence a do token; o recorte do jogador leva a aura da forma (o host de verdade, `createHostSession`); o `podeAgir` recusa o jogador e deixa o mestre; e a 2ª vez do Kael no controle do robô começa com o golpe dele no mais perto (Lia com "pode atacar aliados", Zumbi sem).
- **Regressão**: `vitest --maxWorkers=2` em lib/treino (com o `lutaAutomatica.igual`), lib/batalha/mecanica, components/batalha/editor, stores/batalha, transformacao*, golpe*, habilidadeOculta*, tokenAura, recorteComCache, pecaDoAcervoDoJogador, mapFile.aura e mudarFicha: 161 arquivos e 721 testes verdes. `rtk proxy git diff -- client/src/lib/treino/lutaAutomatica.igual.test.ts` saiu vazio. tsc `-p .` e `-p ../lobby/nuvem/tsconfig.json` com exit 0 e nenhuma linha.
- **Vermelhos vistos** (06/12, antes do conserto):
  - D8, mestre (por mutação: o `forma.aura` de `leitura.ts` comentado): `AssertionError: expected [ true, true, …(2) ] to deeply equal [ true, true, …(2) ]` com `- "tipo": "fogo"` / `+ "tipo": "trevas"`.
  - D8, recorte: a 1ª rodada deu `Error: esperava welcome`, que era o código de sala curto demais no teste, e não a falta do conserto. Corrigi o código e vi o vermelho de verdade por mutação, com o `snapshotFor` sem o `mapaComAsAurasDasFormas`: `AssertionError: expected [ …(2) ] to deeply equal [ Array(2) ]`.
  - D7, `podeAgir`: `AssertionError: expected [ null, null ] to deeply equal [ …(2) ]` (`- "Kael está descontrolado (Fúria): quem decide é o mestre"`).
  - D7, robô no host (por mutação: a chamada `golpeDoDescontrolado` comentada): `× com a forma no controle do robô, a vez começa com um Atacar no mais perto`.
  - Robô (h): `AssertionError: expected [ false, true ] to deeply equal [ true, true ]`.

## M3: o que entrou

- **D3, Escudo pelo atributo** (`eb9014635`): `PecaTransformacao.escudoDe` (mecânica 15, nunca junto do `escudo`; o "acaba quando o Escudo zerar" aceita os dois). `escudoDaFormaAoLigar` (transformacao.ts) lê o atributo na ficha de quem liga, já com a forma ligada, nos dois caminhos de ligar (stores/batalha/formas.ts e formaPeloGatilho.ts). Editor: "Quanto de Escudo vem de: um número | um atributo" + "Escudo igual a". Frase: "Escudo da forma igual a Resistência de quem liga".
- **D4, invocação presa à forma** (`feb1f0d39`): `PecaInvocacao.dura 'forma'` e `porAtaque` (mecânica 15; só com a peça Transformação na mesma mecânica, Overload incluída: `motivoDasPecasComOUso`). Motor: o golpe do dono com a forma ligada cria a pendência de um invocado (`chamarInvocadoPeloAtaque` em formaPeloGatilho.ts, chamado no fim de `agirComACarta` em stores/batalha/golpe.ts; `pedirInvocadoDoAtaque` em lib/batalha/invocacao.ts, sem gastar ação, custo, usos nem carga; o máximo conta os pendentes). `desligarAForma` tira todos os de `dura: 'forma'` da forma (o Desfazer da linha devolve); `tempoDoInvocadoAcabou` também devolve verdadeiro quando a forma não está ligada (rede de segurança). A linha do golpe não leva nota do invocado: a reação reescreve o texto do golpe; o mestre vê a pendência do Colocar. Robô: a luta de teste põe no mapa só as pendências "enquanto a forma" (opção `formas`; a mesa do treino só cria invocado com `invocacao`). Refator sem mudança: `pendenteDaOpcao` saiu de `pedirInvocacao`.
- **D6, liga sozinha** (`3700bad7e`): `PecaTransformacao.ligaSozinha {quando, n, vezes, pergunta}` e `PecaGatilho.daForma {id, nome}` (mecânica 15). Uma coisa, um lugar: `comOCartaoGravado` (listaDaFicha.ts) chama `comAPassivaDaForma`, que cria, atualiza (mesmo id) ou tira a Passiva "<forma>: liga sozinha" com o "Age fora da vez, só a técnica <forma>"; `semOCartao` da forma leva a Passiva junto. O editor da Passiva com `daForma` só diz "Editada na forma X" (PecaGatilho.tsx). Editor da forma: "Liga sozinha" (quando, N, quantas vezes) e a caixa do atalho **Despertar** (liga sozinha + dura até desligar + não deixa desligar; desmarcar tira o "não deixa desligar").
- **Balanceador**: `COBERTURA_DA_FORMA_DA_PECA.escudoDe` (pelaOpcao formas) e `.ligaSozinha` (SEMPRE); `COBERTURA_DA_INVOCACAO.porAtaque` (pelaOpcao invocacao) e a nota do `dura` "enquanto a forma". Robô: (e) A Caçada, (f) Resiliente, (g) a forma que liga sozinha, em `roboDasTransformacoes.test.ts`.
- **Hashes**: `rtk proxy git diff -- client/src/lib/treino/lutaAutomatica.igual.test.ts` vazio nas três partes; regressão final 81 arquivos e 388 testes verdes (D4: 84 e 394).
- **Vermelhos vistos**:
  - D3, `transformacao.m3.test.ts`: `Error: a Transformação (peça 1) tem "escudoDe", que este app não conhece` e `TypeError: escudoDaFormaAoLigar is not a function`; robô (f): `Error: o editor recusou Resiliente`.
  - D4 (vistos por mutação: o código veio antes do teste; o teste rodou com `pedirInvocadoDoAtaque` devolvendo `null` e o ramo `'forma'` de `tempoDoInvocadoAcabou` devolvendo `false`): `AssertionError: expected [ +0, +0 ] to deeply equal [ 3, +0 ]`, `expected [ false, false ] to deeply equal [ false, true ]`; robô (e): `expected [ true, +0, +0 ] to deeply equal [ true, 3, +0 ]`.
  - D6: `Error: o editor recusou Despertar` (os 2 do Salvar/Remover); robô (g), por mutação (`comAPassivaDaForma` sem efeito): `AssertionError: expected false to be true`.

## M2: o que entrou

- **D5, desce e cobra**: `PecaTransformacao.semRecurso 'desceECobra'` (mecânica 15, em `precisaDaVersao15`; lida em `pecas.ts`, levada à `FormaAMao` em `leitura.ts`). `parteQuePaga` (custoPorTurno.ts) desce uma Parte de cada vez até a que dá para pagar e devolve o custo dela; `custoDaFormaNaVez` (stores/batalha/formas.ts) cobra na mesma vez, marca `gastouSp` e sobe o acumulador "a cada N SP gastos" como o Aplicar. Linha: "Kael sem SP para manter Parte 3: volta para Parte 2 (paga 10 SP)". A faixa do lembrete (`custosDasFormasNaTela`) diz para onde volta pela mesma função. Sem a opção, `parteQuePaga` é a descida de antes (uma Parte, sem cobrar). Frase: "sem recurso para a vez, desce para a Parte de baixo e paga o custo dela".
- **D5, cópia única**: `ligacoes.ts` grava na raiz dos Requisitos um "Um destes" só com B3 de cada Parte (`comATecnicaNoGrupo`, `valeNoGrupo`, `partesDoGrupo`); `pedeAForma` reconhece esse "Um destes" (só B3 sem "não", risco 3). Motor: nenhum, o requisito já era lido.
- **Tranca enquanto dura**: `trancaAForma` / `comATecnicaTrancada` gravam o B3 da forma com "não". O menu do mestre e do jogador apaga a técnica com "Falta: fora da forma X" e o host recusa pelos requisitos de sempre.
- **Editor** (PecaTransformacao.tsx): "Sem recurso para pagar a vez: desce e cobra a Parte de baixo | desce sem cobrar" (só com grupo); a caixa "As mesmas técnicas valem em todos os níveis do grupo" (só com 2+ Partes e técnica na forma); a lista "Tranca enquanto dura".
- **Balanceador**: `COBERTURA_DA_FORMA_DA_PECA.semRecurso` e a tabela nova `COBERTURA_DAS_LIGACOES_DA_FORMA`. Robô (c) e (d) em `roboDasTransformacoes.test.ts`.
- **Jornada só de cliques** (`e2e/lab-transformacoes-m2-forma-em-niveis.spec.ts`, fecha a pendência 2 do M1): no editor do Fogo 1 do Kael Dragão, marca "Não deixa desligar", "desce e cobra", "valem em todos os níveis" e tranca a Patada; na Arena, liga o Fogo 1: o Desfazer fica apagado com "Fogo 1 só desliga no fim da batalha" e a Patada com "fora da forma Fogo 1". Prints de layout: `provas/M2-01-…`, `provas/M2-02-…`.
- **Hashes**: `rtk proxy git diff -- client/src/lib/treino/lutaAutomatica.igual.test.ts` vazio; o teste do guarda passou (32 arquivos, 162 testes verdes).
- **Vermelhos vistos** (testes escritos e rodados antes do conserto):
  - `custoPorTurno.test.ts` (2): `TypeError: parteQuePaga is not a function`.
  - `ligacoes.test.ts` (4): `TypeError: comATecnicaNoGrupo is not a function` (cópia única, 2) e `TypeError: comATecnicaTrancada is not a function` (tranca, 2).
  - robô (c): `AssertionError: expected 'Kael sem SP para manter Parte 3: volt…' to contain 'volta para Parte 2 (paga 10 SP)'`.
  - robô (d): `TypeError: comATecnicaTrancada is not a function` (o motor já lia o B3 com "não"; o caso guarda que o robô o respeita: sem a tranca ele usa o Corte, com a tranca não).
  - jornada: com o `onPor` da lista "Tranca enquanto dura" gravando `false` à mão, `getByRole('button', { name: 'Destrancar Patada' })`: `element(s) not found`.

## D: o que entrou

- **Onde**: só o `rpg.json` da pasta da campanha, em `%APPDATA%/com.labirinto.app/pastas/<pasta>/`. Nenhum arquivo do repo mudou, além deste PLANO.
- **Backup** (o app estava fechado, conferido por processo antes de gravar): `rpg.json.antes-transformacoes-20261206`, ao lado do original, e `tmp/backup-appdata-transformacoes-20261206/rpg.json`. Os dois têm 303.606 bytes e o mesmo SHA-256 do original (`4094A14C2D1726A5...`).
- **Script**, fora do git: `tmp/transformacoes/montar-formas.ts` (montar e conferir) e `tmp/transformacoes/luta-da-mesa.ts` (lutas), empacotados com o esbuild do repo e rodados com o node.
- **O que foi montado**:
  - **Alexei**, A Caçada Começa: Overload com o Lobo preso à forma.
  - **Jimboy**, Híbrido e Full: grupo, custo por vez de 5 e 10 SP, e o Full anda +2. As técnicas de dentro continuam nas formas.
  - **Ryoko**, Partes 1 a 3: grupo, custo por vez de 0, 10 e 20 SP, e "desce e cobra". Sopro do Dragão e Fúria do Dragão viraram uma cópia só na aba Habilidades, com o "Um destes" das 3 Partes. A Grande Fissura ficou nas Partes (pendência 17).
  - **Siegfried e Vagn**, Ignição: Livre, 2 usos, +1 ação, Agilidade ×1,2 e +2 de deslocamento.
  - **Siegfried e Vagn**, Resiliente: Livre, -20% de dano recebido, deslocamento máx 6, Escudo igual à Resistência e acaba quando o Escudo zera.
  - Ficaram iguais: o Pistoleiro (Hector), Guilherme e May.
- **Prova, com o arquivo gravado relido pela leitura do app** (`rpgDoArquivo`):
  - `IDA-E-VOLTA: igual byte a byte`: o app lê e regrava o arquivo novo sem mudar nada.
  - `CONFERIDO: tudo certo` em todas as 10 formas:
    - a mecânica é lida;
    - a versão é no máximo 15;
    - o texto gerado, refeito do zero, dá o mesmo cartão;
    - os modificadores diferentes de 0 são os de antes (na Ignição, `vezes 120`);
    - o Requisito não tem mais o "Gasta";
    - o `custoPorTurno` dá 5, 10, 10 e 20 SP nas formas com custo;
    - as técnicas da Ryoko valem nas 3 Partes (`valeNoGrupo`) e só ganharam o Requisito.
  - As outras 15 fichas são iguais ao backup. Nos 5 donos, nada fora das abas mexidas mudou.
- **Lutas de teste** (lib/treino, opção `formas` e `invocacao`, sem mapa, sementes 7, 11 e 23; nada gravado, nenhum hash):
  - **Ryoko x Alexei**: a Ryoko sobe Parte 1, 2 e 3 e paga 10 e 20 SP por vez. O Alexei nunca liga a Caçada (pendência 16).
  - **Alexei com 250 de SP só na memória x Ryoko**: a Caçada liga e dá "+1 ação". Os Lobos vêm um por ataque, e o total chega a 4 (1 do Chamado do Lobo, que é outra técnica, mais 3 da forma). Ao acabar, "A Caçada Começa acabou · Lobo 1, Lobo 4, Lobo 3 saíram do mapa" (só os 3 da forma). A Ryoko, sem SP na Parte 3, "volta para Forma Hibrida(Parte 1)".
  - **Jimboy x Vagn**: o Vagn liga a Ignição ("+1 ação a mais por vez"). O Jimboy paga 10 SP no Full, desce para o Híbrido sem SP e depois sai da forma.
  - **Siegfried x Ryoko**: o Siegfried liga a Ignição.

## Pendências (com dono)

1. **D1, "também o máximo de HP e SP"** (dono: M2b; era do M2). O `ModDoSelo` não alcança o máximo do recurso: o máximo vem só da ficha (`maximoComposto`), e os selos não entram nele. Falta o alvo do máximo na leitura da batalha (e conferir a barra de vida no recorte do jogador), o corte do atual acima do novo máximo, e então a caixa no editor. A leitura e a gravação do campo já estão na 15, então o M2 não precisa de versão nova.
2. **Jornada só de cliques da UI do M1**: metade feita no M2 (`e2e/lab-transformacoes-m2-forma-em-niveis.spec.ts`: "Não deixa desligar" e o Desfazer apagado com o motivo, vistos vermelhos e verdes). Falta (dono: M2b) a parte da Fadiga e do atributo: "Soma | Multiplica" e "Perde uma parte de todos os atributos" + o %, por cliques, com a Fadiga vista na batalha quando a forma acaba; o mesmo spec ou um irmão, vermelho antes, até 2 prints.
3. **Desfazer apagado e técnica trancada no menu do jogador na LAN** (dono: M4b, era do M4; que já tem a jornada LAN da aura). O motivo do Desfazer vem de `motivoDaFormaTravada` no `PainelDaForma` e o da técnica trancada dos requisitos (`motivoDosRequisitosNoMenu`), os dois na tela do jogador também; o host recusa por `podeAgir` e pelo portão dos requisitos. Falta ver, por cliques na tela do jogador, o "só desliga no fim da batalha" e o "fora da forma X".
4. ~~**D3, `escudoDe`**~~ feito no M3 (`eb9014635`).
5. ~~**D6, `ligaSozinha` + a Passiva por baixo**~~ feito no M3 (`3700bad7e`), menos o vínculo da técnica trazida de outra ficha (pendência 11).
7. **D4, 1º dano do invocado** (dono: M3b): `primeiroDano` (o Lobo: 1º golpe = Percepção, depois 20) e `InvocadoNaBatalha.jaBateu`. O golpe do invocado é a técnica "Golpe" da ficha temporária (`fichaDoInvocado`); falta trocar o dano dela depois do 1º golpe, com o Desfazer. Robô e teste vermelhos antes.
8. **Carregada** (dono: M3b): conferir que o Requisito A5 "Concentração: N cargas" no "Para ligar" da forma recusa com menos cargas e GASTA ao ligar (portão em formas.ts); se não gasta, ligar o gasto como o A4; e a linha "Para ligar, precisa: Nada | Nível anterior | Concentração N | Vida abaixo de N%" no editor. 2 testes vermelhos antes.
9. ~~**D7, quem controla**~~ feito no M4.
10. **Jornada só de cliques dos lobos** (dono: M3b): `e2e/lab-transformacao-lobos.spec.ts` (ligar a forma no menu, atacar, ver 2 lobos, desfazer, os lobos somem), vista vermelha, até 4 prints; e os cliques do "Liga sozinha", do Despertar e do "Escudo igual a" no editor.
11. **Técnica trazida de outra ficha com `daForma`** (dono: M3b; risco 4): a Passiva copiada para outra ficha mantém o id da forma de lá; perde o vínculo ao entrar (sem a forma do mesmo id, vira Passiva comum).
12. **Robô do Despertar pela vida** (dono: M3b): o caso (g) prova o "Ao ser atingido"; o "vida abaixo de N%" dispara o "Age fora da vez, só a técnica", que o robô só usa com a opção `formas` (e com ela ele liga a forma pelo menu antes). Falta o caso próprio.
13. ~~**Nota no HTML do diagrama `batalha-turnos`**~~ feito no M4 (uma nota para o M3 e o M4).
14. **Jornada só de cliques da aura pela LAN** (dono: M4b): `e2e/lab-transformacao-aura.spec.ts`. O mestre liga a forma com aura, a jogadora na segunda janela vê a aura, ele desfaz e volta a de antes. Vista vermelha, até 4 prints. A aura é pintada no Pixi; o sinal que aparece no DOM do jogador é o menu "Aura" da própria ficha (`auraQueOJogadorLiga`), que só aparece quando o token do recorte tem aura. Não rodei: o orçamento de passos do M4 acabou. A aura no recorte está provada pelo teste do host (`transformacao.m4.test.ts`, 2º caso).
15. **Menu "Aura" do jogador com a aura da forma** (dono: M4b, junto da 14). Com a forma ligada, o recorte leva a aura dela, e o menu da ficha do jogador passa a mostrar essa aura. O liga/desliga dele muda só a aura gravada no token, e a da forma continua acesa. Falta decidir pelo recomendado (sugestão: o recorte marca a aura que vem da forma e o menu some enquanto ela vale) e provar por cliques. Também falta ver, por cliques, a tela do jogador descontrolado: os botões dele são recusados pelo host com o motivo do `podeAgir`, mas a faixa "o mestre comanda" do Encantar ainda não aparece.
6. **Cópia única com Parte nova** (dono: M2b): quando entra uma Parte nova no grupo, o "Um destes" das técnicas do grupo não é refeito sozinho no Salvar (`listaDaFicha.ts`). Hoje a caixa "valem em todos os níveis" aparece desmarcada (`valeNoGrupo` pede todas as Partes) e marcar de novo refaz; falta o Salvar refazer sem o dono lembrar.
4. **Coluna de rótulo fixa sem medida automática** (dono: Fechamento). A jornada da T1 prova o texto da técnica e da forma começando no mesmo x e o quadro MECÂNICA; a coluna fixa só aparece no print, porque nenhuma ficha do laboratório tem dois cartões com linhas "Rótulo: valor" (as técnicas montadas trocam o texto pelo quadro). Quando a etapa D montar as formas da mesa, conferir numa ficha real com técnica de texto e forma lado a lado. A D montou (06/12): o Siegfried, por exemplo, tem técnicas de texto e as duas formas montadas.
16. **A Caçada Começa custa mais SP do que o Alexei tem** (dono: Fechamento, que avisa o dono do jogo; é dado da ficha, e o Claude não decide). A forma custa 200 SP ao usar, como diz a ficha, e o SP máximo do Alexei é 120. Assim ela nunca liga: nas lutas de teste com a ficha real, o robô não a usou nenhuma vez. Com 250 de SP só na memória, ela funciona. O dono escolhe se o custo é outro ou se o SP sobe; muda no editor, e o resto da forma fica.
17. **Grande Fissura da Ryoko com 3 cópias diferentes** (dono: o dono do jogo no editor; o Fechamento lembra). A cópia da Parte 1 tem o campo Ação e um extra que as das Partes 2 e 3 não têm. Por isso as três ficaram como estavam, dentro de cada Parte, e funcionam como antes: valem com a Parte ligada. Quando o dono escolher a cópia que vale, essa vai para Habilidades, e a caixa "As mesmas técnicas valem em todos os níveis do grupo" grava o "Um destes".
18. **A Ignição tranca o "Controle do Fogo"** (dono: o dono do jogo no editor; o Fechamento lembra). Nem o Siegfried nem o Vagn têm uma técnica com esse nome, então não há o que pôr em "Tranca enquanto dura". O Requisito continua dizendo isso em texto. Quando a técnica existir, basta marcá-la na lista da forma.
19. **1º dano do Lobo da Caçada igual à Percepção** (dono: M3b, pendência 7, mais uma etapa de dados depois). Hoje o Lobo dá 20 desde o 1º golpe. Quando o `primeiroDano` existir no motor, o rpg.json precisa de mais uma passada, com backup e o app fechado, para pôr o 1º dano no Lobo da Caçada.
5. **Ficha do jogador na LAN e do site do Lobby não abertas no navegador** (dono: Fechamento). É o mesmo `CartaoLido` da ficha do mestre (vista na jornada), mas a T1 não abriu as duas telas.
20. **Tipo Carregada apagado no editor** (dono: M3b, junto da 8). O botão fica apagado com o motivo, porque falta a linha "Para ligar: Concentração N". Quando ela existir: tirar o `motivo` da Carregada em `TIPOS_DA_FORMA` (`components/batalha/editor/pecas/tiposDaForma.ts`), fazer `formaDoTipo('carregada')` pôr o A5 e acender o tipo em `tipoDaFormaAgora`; 1 teste vermelho antes.
21. **Editor da forma pelo jogador e teclado da navegação não vistos** (dono: Fechamento). A jornada da T2 abriu só o editor do mestre, com o mouse. O jogador abre o mesmo componente pela proposta (`mecanicaProposta`), e o foco que a navegação das partes leva ao título não foi conferido com Tab.

## O que a T2 precisa saber dos controles novos (M4)

- **Onde estão**: `AuraEControleNaTela` em `components/batalha/editor/pecas/PecaTransformacao.tsx`, logo depois de "Não deixa desligar antes do fim da batalha". São três controles: a caixa "Acende uma aura" com o select "Aura da forma" (a lista `AURAS` de `lib/auras.ts`, de partida "Fogo"); os segmentos "Quem controla" (o dono | o mestre | o robô; "o dono" apaga o campo); e a caixa "Pode atacar aliados", que só aparece com o mestre ou o robô no controle.
- **Campos na peça**: `aura?: TipoDeAura`, `controle?: 'mestre' | 'robo'` e `atacaAliados?: true`. Os três são opcionais: quando faltam, vale o comportamento de antes, e todos pedem a mecânica 15. O leitor recusa `atacaAliados` sem `controle`. Ao trocar para "o dono", apague os dois campos juntos, como o editor já faz.
- **Eixos**: a aura é do eixo "o que muda na ficha" (aparência). Quem controla e "pode atacar aliados" são do eixo "condições / comportamento". O tipo **Descontrole** do `formaDoTipo` deve preencher `controle: 'robo'` e `atacaAliados: true`; os outros tipos deixam os dois de fora.
- **Fica com a tela**: o menu "Aura" do jogador mostra a aura da forma ligada (pendência 15), e a faixa "o mestre comanda" para o descontrolado ainda não existe na tela do jogador. O host já recusa os pedidos dele com o motivo.
