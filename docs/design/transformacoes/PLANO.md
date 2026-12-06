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
| M3b | MOTOR | O que sobrou do M3 (pendências 7 a 12) | Aberta |
| M4 | MOTOR | D8 (aura da forma) + jornada LAN | Aberta |
| T1 | TELA | D9 cartão único (aba Transformações, ficha do jogador, site, lista Habilidades) | Feita (292c082bc, b169db656, f51ee6dd1). Ver "T1: o que entrou" |
| T2 | TELA (+ editor depois do M4) | Editor da forma em 3 eixos; chip "da forma X" na Passiva gerada | Aberta |
| D | dados | D11: as 10 formas montadas, "Gasta N SP por turno" sai do Requisito | Aberta |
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

## Pendências (com dono)

1. **D1, "também o máximo de HP e SP"** (dono: M2b; era do M2). O `ModDoSelo` não alcança o máximo do recurso: o máximo vem só da ficha (`maximoComposto`), e os selos não entram nele. Falta o alvo do máximo na leitura da batalha (e conferir a barra de vida no recorte do jogador), o corte do atual acima do novo máximo, e então a caixa no editor. A leitura e a gravação do campo já estão na 15, então o M2 não precisa de versão nova.
2. **Jornada só de cliques da UI do M1**: metade feita no M2 (`e2e/lab-transformacoes-m2-forma-em-niveis.spec.ts`: "Não deixa desligar" e o Desfazer apagado com o motivo, vistos vermelhos e verdes). Falta (dono: M2b) a parte da Fadiga e do atributo: "Soma | Multiplica" e "Perde uma parte de todos os atributos" + o %, por cliques, com a Fadiga vista na batalha quando a forma acaba; o mesmo spec ou um irmão, vermelho antes, até 2 prints.
3. **Desfazer apagado e técnica trancada no menu do jogador na LAN** (dono: M4, que já tem a jornada LAN da aura). O motivo do Desfazer vem de `motivoDaFormaTravada` no `PainelDaForma` e o da técnica trancada dos requisitos (`motivoDosRequisitosNoMenu`), os dois na tela do jogador também; o host recusa por `podeAgir` e pelo portão dos requisitos. Falta ver, por cliques na tela do jogador, o "só desliga no fim da batalha" e o "fora da forma X".
4. ~~**D3, `escudoDe`**~~ feito no M3 (`eb9014635`).
5. ~~**D6, `ligaSozinha` + a Passiva por baixo**~~ feito no M3 (`3700bad7e`), menos o vínculo da técnica trazida de outra ficha (pendência 11).
7. **D4, 1º dano do invocado** (dono: M3b): `primeiroDano` (o Lobo: 1º golpe = Percepção, depois 20) e `InvocadoNaBatalha.jaBateu`. O golpe do invocado é a técnica "Golpe" da ficha temporária (`fichaDoInvocado`); falta trocar o dano dela depois do 1º golpe, com o Desfazer. Robô e teste vermelhos antes.
8. **Carregada** (dono: M3b): conferir que o Requisito A5 "Concentração: N cargas" no "Para ligar" da forma recusa com menos cargas e GASTA ao ligar (portão em formas.ts); se não gasta, ligar o gasto como o A4; e a linha "Para ligar, precisa: Nada | Nível anterior | Concentração N | Vida abaixo de N%" no editor. 2 testes vermelhos antes.
9. **D7, quem controla** (dono: M3b): dono | mestre | robô, "pode atacar aliados"; o host recusa com o motivo; na luta de teste o mestre joga como robô.
10. **Jornada só de cliques dos lobos** (dono: M3b): `e2e/lab-transformacao-lobos.spec.ts` (ligar a forma no menu, atacar, ver 2 lobos, desfazer, os lobos somem), vista vermelha, até 4 prints; e os cliques do "Liga sozinha", do Despertar e do "Escudo igual a" no editor.
11. **Técnica trazida de outra ficha com `daForma`** (dono: M3b; risco 4): a Passiva copiada para outra ficha mantém o id da forma de lá; perde o vínculo ao entrar (sem a forma do mesmo id, vira Passiva comum).
12. **Robô do Despertar pela vida** (dono: M3b): o caso (g) prova o "Ao ser atingido"; o "vida abaixo de N%" dispara o "Age fora da vez, só a técnica", que o robô só usa com a opção `formas` (e com ela ele liga a forma pelo menu antes). Falta o caso próprio.
13. **Nota no HTML do diagrama `batalha-turnos`** (dono: Fechamento): a linha do INDEX ganhou a nota do M3; o HTML não.
6. **Cópia única com Parte nova** (dono: M2b): quando entra uma Parte nova no grupo, o "Um destes" das técnicas do grupo não é refeito sozinho no Salvar (`listaDaFicha.ts`). Hoje a caixa "valem em todos os níveis" aparece desmarcada (`valeNoGrupo` pede todas as Partes) e marcar de novo refaz; falta o Salvar refazer sem o dono lembrar.
4. **Coluna de rótulo fixa sem medida automática** (dono: Fechamento). A jornada da T1 prova o texto da técnica e da forma começando no mesmo x e o quadro MECÂNICA; a coluna fixa só aparece no print, porque nenhuma ficha do laboratório tem dois cartões com linhas "Rótulo: valor" (as técnicas montadas trocam o texto pelo quadro). Quando a etapa D montar as formas da mesa, conferir numa ficha real com técnica de texto e forma lado a lado.
5. **Ficha do jogador na LAN e do site do Lobby não abertas no navegador** (dono: Fechamento). É o mesmo `CartaoLido` da ficha do mestre (vista na jornada), mas a T1 não abriu as duas telas.
