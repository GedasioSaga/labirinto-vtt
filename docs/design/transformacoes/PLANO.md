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
| M2 | MOTOR | D3 (`escudoDe`), D5 (cópia única + `desceECobra`), D6 (`ligaSozinha` + Passiva por baixo) | Aberta |
| M3 | MOTOR | D4 (invocação presa à forma), D7 (quem controla) | Aberta |
| M4 | MOTOR | D8 (aura da forma) + jornada LAN | Aberta |
| T1 | TELA | D9 cartão único (aba Transformações, ficha do jogador, site, lista Habilidades) | Feita (292c082bc, b169db656, f51ee6dd1). Ver "T1: o que entrou" |
| T2 | TELA (+ editor depois do M4) | Editor da forma em 3 eixos; chip "da forma X" na Passiva gerada | Aberta |
| D | dados | D11: as 10 formas montadas, "Gasta N SP por turno" sai do Requisito | Aberta |
| Fechamento | todas | Auditoria item a item contra os 4 pedidos literais; hashes; pendências | Aberta |

## Decisões do Claude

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

## Pendências (com dono)

1. **D1, "também o máximo de HP e SP"** (dono: M2). O `ModDoSelo` não alcança o máximo do recurso: o máximo vem só da ficha (`maximoComposto`), e os selos não entram nele. Falta o alvo do máximo na leitura da batalha (e conferir a barra de vida no recorte do jogador), o corte do atual acima do novo máximo, e então a caixa no editor. A leitura e a gravação do campo já estão na 15, então o M2 não precisa de versão nova.
2. **Jornada só de cliques da UI do M1** (dono: M2, antes do código dele). Os controles novos do editor da forma (Soma | Multiplica, "Perde uma parte de todos os atributos" + %, "Não deixa desligar antes do fim da batalha") e o Desfazer apagado com o motivo no painel da forma não têm jornada `e2e/lab-*` ainda: o M1 acabou o orçamento de passos depois dos testes, do tsc e dos commits. A jornada: montar uma forma pelo editor só com cliques, marcar o "Não deixa desligar", ligar na batalha e ver o Desfazer apagado com "X só desliga no fim da batalha"; vista vermelha antes (com a caixa desligada no código à mão), até 4 prints de layout.
3. **Desfazer apagado no menu do jogador na LAN** (dono: M2, junto da jornada). O motivo vem de `motivoDaFormaTravada` no `PainelDaForma`, que o jogador também usa, e o host recusa por `podeAgir`; falta ver na jornada que o jogador recebe o motivo e não só o "Não desfez".
4. **Coluna de rótulo fixa sem medida automática** (dono: Fechamento). A jornada da T1 prova o texto da técnica e da forma começando no mesmo x e o quadro MECÂNICA; a coluna fixa só aparece no print, porque nenhuma ficha do laboratório tem dois cartões com linhas "Rótulo: valor" (as técnicas montadas trocam o texto pelo quadro). Quando a etapa D montar as formas da mesa, conferir numa ficha real com técnica de texto e forma lado a lado.
5. **Ficha do jogador na LAN e do site do Lobby não abertas no navegador** (dono: Fechamento). É o mesmo `CartaoLido` da ficha do mestre (vista na jornada), mas a T1 não abriu as duas telas.
