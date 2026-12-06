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
| M1 | MOTOR | Este PLANO; campos novos da forma; mecânica 15; D1, D2, D10, D12; balanceador | Aberta |
| M2 | MOTOR | D3 (`escudoDe`), D5 (cópia única + `desceECobra`), D6 (`ligaSozinha` + Passiva por baixo) | Aberta |
| M3 | MOTOR | D4 (invocação presa à forma), D7 (quem controla) | Aberta |
| M4 | MOTOR | D8 (aura da forma) + jornada LAN | Aberta |
| T1 | TELA | D9 cartão único (aba Transformações, ficha do jogador, site, lista Habilidades) | Aberta |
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

## Pendências (com dono)

- (nenhuma ainda)
