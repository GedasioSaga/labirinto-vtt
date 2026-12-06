# Transformações: protótipo (06/12/2026)

Pedidos do dono:
- 06/12, 00:42: "não só existe esse tipo de transformação [a Overload], faça um protótipo para mim para trabalhar transformações".
- 06/12 (rodada 2): "vai ter transformações que liberam outro conjunto de habilidades, ou mudança de status temporarios, ou é necessario certas condições para ativar, você pode checar todas as transformações dos jogadores para ter uma leve base."

Abrir: `prototipo.html` (página só, sem internet). Provas a 1280 px em `provas/`.

**Conclusão:** o app já faz 7 dos 8 tipos. Só 3 deles aparecem no editor da forma; os outros 4 moram em outro cartão (uma Passiva, os Requisitos) e a aba Transformações não mostra isso. Só o Descontrole é novo. Das 10 formas dos jogadores, **nenhuma está montada**: são texto, e o app só lê alguns campos soltos delas (o "Gasta N SP por turno" do Requisito, o Grupo, os modificadores). A única forma montada da campanha é o Pistoleiro do Hector (NPC).

## O que a página tem

1. **Tipos**: 8 cartões; o clique monta um exemplo no editor.
2. **Formas da mesa** (nova): as 10 formas dos jogadores mais o Pistoleiro, em paráfrase curta. O clique monta a forma no editor, no cartão e na batalha.
3. **Editor**: os 3 eixos do dono viraram as 3 primeiras partes (Condições para ativar, Status temporário, Libera habilidades), depois Como acaba e Depois. Cada linha tem o selo do que o código faz hoje (passe o mouse no selo para ver a prova).
4. **Cartão**: técnica e forma lado a lado, antes e depois.
5. **Batalha**: token de teste. Liga, avança as vezes, desliga, toma dano (o botão aparece quando a forma tem Escudo ou acaba ao tomar dano). Em níveis agora **desce para a Parte de baixo e segue** quando falta SP, cobrando o custo dela; só desliga quando não há Parte abaixo.

## Os tipos e o selo de cada um

| Tipo | Selo | Por quê (onde o código prova) |
|---|---|---|
| Overload | já existe | Cartão "Overload" na linha Ação: `client/src/components/batalha/editor/linhas/LinhaDaAcao.tsx:26` e `:160-168`; regra em `client/src/lib/batalha/mecanica/modelo.ts:137-142`; o "não erra" da forma em `client/src/components/batalha/editor/pecas/PecaTransformacao.tsx:183-186`. |
| Ligar e manter | já existe | "Ligar e manter" em `LinhaDaAcao.tsx:33` e `:145-146`; é o que o "+ Transformação" cria (`client/src/components/habilidades/listaDaFicha.ts:209-233`); "até desligar" = `dura: 0` (`client/src/lib/batalha/mecanica/pecas.ts:397-398`). |
| Por gatilho | existe mas escondido | Efeito "Liga uma forma" da peça Gatilho (`client/src/components/batalha/editor/pecas/PecaGatilho.tsx:32`), gatilhos em `pecas.ts:256`, ligar antes do dano em `pecas.ts:283-288`, a forma ligada fora da vez em `client/src/stores/batalha/formaPeloGatilho.ts:1-7`. Mora numa **Passiva separada**. |
| Troca no grupo | já existe | Campo Grupo da peça (`pecas.ts:407-408`); ligar desliga as do grupo em `client/src/lib/batalha/transformacao.ts:30-35` e `:446-458`. |
| Em níveis | existe mas escondido | "Uma Parte por vez" e "sobe uma Parte" nos Requisitos (`client/src/lib/batalha/requisitos/modelo.ts:213-221`; `transformacao.ts:544-603`); sem SP desce uma Parte (`client/src/lib/batalha/custoPorTurno.ts:12-17`, `:196`, `:220`; `transformacao.ts:514-531`). O Dragon Ball Tales tem estágios próprios com Ki 3 x N (`client/src/lib/dbt/regras/transformacoes.ts:1-20`). |
| Carregada | existe mas escondido | Requisito A5 "Concentração: N cargas" (`requisitos/modelo.ts:91`, `:129`); o "Para ligar" da forma passa pelo portão (`client/src/stores/batalha/formas.ts:296-297`); Concentrar e teto de 3 em `client/src/lib/batalha/combate.ts:624`, `:1648`. |
| Despertar | existe mas escondido | Passiva com "vida abaixo de N%" 1 por batalha (`pecas.ts:256`, `:313`) ligando uma forma "até desligar". **Falta** travar o Desligar: hoje o Desfazer é ação livre (`transformacao.ts:22`; `client/src/components/batalha/ListaDeFormas.tsx:22`). |
| Descontrole | novo (proposta) | Nenhuma forma tira o controle de quem tem a ficha. |

## Os 3 eixos, item por item

| Eixo | Item | Selo | Prova |
|---|---|---|---|
| Condições para ativar | Custo para ligar | já existe | Custo "ao usar": `mecanica/modelo.ts:113-117`; a forma "Ligar e manter" cobra ao ligar (`formas.ts:325`). |
| | Custo por turno | já existe | Custo "por turno": `mecanica/modelo.ts:113-117`. No app ele é um lembrete "Aplicar / pular" no começo de cada vez (`custoPorTurno.ts:12-17`). **O lugar certo é a linha Custo**; as fichas escrevem "Gasta N SP por turno" no Requisito, e o app lê esse texto como custo (`custoPorTurno.ts:35`), sem quem preenche ver que é custo. |
| | Usos por batalha | já existe | `PecaTransformacao.tsx:24-32`; `mecanica/modelo.ts:138-141`. |
| | Concentração | existe mas escondido | Requisitos da forma (A5), ver Carregada. |
| | Vida abaixo de X | existe mas escondido | Requisito A2 vida no "Para ligar" (`requisitos/modelo.ts:86-163`); ou gatilho de Passiva. |
| | Estar no nível anterior | existe mas escondido | `requisitos/modelo.ts:213-221` (`partesEmOrdem`), `transformacao.ts:544-603`. |
| | Acaba quando o recurso acaba | já existe | Sem SP para o custo por turno, desliga ou desce uma Parte (`custoPorTurno.ts:12-17`). Para a Resiliente, "só dura enquanto tiver resistência" vira o Escudo da forma (`pecas.ts:427`) com "acaba quando o Escudo zerar" (`pecas.ts:382`, `:429`). O "acaba quando" também aceita um "enquanto" de estados de quem usa: vida, escudo, contador, ligada, selo, numa forma (`client/src/lib/batalha/requisitos/soSe.ts:18`). |
| Status temporário | Atributos (somar) | já existe | `ModDaForma` soma número fixo: `pecas.ts:351-354`, `:401`. |
| | Atributos (multiplicar, "1,2x") | novo | Nada multiplica atributo na forma. |
| | Dano recebido | já existe | `pecas.ts:402-403`. |
| | Deslocamento e teto | já existe | `pecas.ts:404-406` (`deslocamentoMax`, 0 = sem teto). |
| | Escudo | já existe | `pecas.ts:426-427`. |
| | Ações a mais | já existe | `pecas.ts:399-400`. |
| Libera habilidades | Técnicas da forma | já existe | O editor da forma lista as técnicas e grava "Numa forma" nos Requisitos de cada uma (`PecaTransformacao.tsx:75-81`; `client/src/components/batalha/editor/pecas/ligacoes.ts:102-107`). |
| | Técnica compartilhada entre os níveis | existe mas escondido | Dá com o requisito "Um destes" (`requisitos/modelo.ts:194-198`) com um "Numa forma" por Parte. O editor da forma não faz isso: grava em "Todos estes" (`ligacoes.ts:105-106`), então marcar a mesma técnica em duas Partes pediria as duas ligadas ao mesmo tempo (lido no código, não testado no app). Hoje a Ryoko tem as 3 técnicas copiadas em cada Parte. |
| | Trancar habilidade enquanto ligada | existe mas escondido | Na técnica trancada: requisito "Numa forma" com "não" (`requisitos/modelo.ts:78`, `:134`, `:268`). A forma não mostra o que tranca. |
| | Invocação presa à forma | novo | Ver abaixo. |

### Invocação presa à forma (os lobos do Alexei)

`PecaInvocacao` com `dura: 'ligada'` **não cobre forma nenhuma, nem a Overload nem a "Ligar e manter"**:
- a leitura recusa "dura enquanto ligada" fora da técnica "Ligar e manter" (`pecas.ts:1810-1811`), então a Overload fica de fora;
- o invocado some quando o cartão sai da lista das técnicas mantidas (`client/src/lib/batalha/invocacao.ts:819`), e só o uso de técnica põe nessa lista (`client/src/lib/batalha/golpe.ts:815-816`). Ligar uma forma passa por `formas.ts`, que não põe a forma lá.

Hoje o mais perto é "dura N vezes do dono" no invocado (`pecas.ts:574`), que não some se a forma acabar antes. E "cada tiro chama um lobo" pede uma Passiva com gatilho "ao acertar" à parte. Selo: **novo**.

## As formas da mesa

| Forma (personagem) | Tipo | O que falta no app |
|---|---|---|
| A Caçada Começa (Alexei) | Overload | Invocado que some quando a forma acaba; chamar a cada tiro pede Passiva à parte. |
| Neko: Híbrido (Jimboy) | Troca no grupo | Só montar. O custo por turno está escrito no Requisito. |
| Neko: Full (Jimboy) | Troca no grupo | Só montar. Mesmo caso do custo. |
| Forma Híbrida Parte 1 (Ryoko) | Em níveis | Montar; técnica compartilhada entre as Partes. |
| Forma Híbrida Parte 2 (Ryoko) | Em níveis | Montar; técnica compartilhada; o custo está no Requisito. |
| Forma Híbrida Parte 3 (Ryoko) | Em níveis | Montar; técnica compartilhada; o custo está no Requisito. |
| Ignição (Siegfried e Vagn) | Ligar e manter | Multiplicar ("1,2x de velocidade"). Trancar o Controle do Fogo já dá, nos Requisitos da técnica. |
| Resiliente (Siegfried e Vagn) | Ligar e manter | Só montar, se a "resistência" for o Escudo da forma. |
| Pistoleiro (Hector, NPC) | Overload | Nada: é a única montada. |

Guilherme e May não têm forma: só uma técnica Overload cada (não é transformação).

## Perguntas para o dono

1. **Gatilho dentro da forma?** Recomendo pôr "Liga sozinha, por gatilho" no editor da forma e o app criar a Passiva por baixo. A outra saída é manter a Passiva separada e só mostrar na forma "liga sozinha por: [Passiva X]".
2. **Descontrole:** quem decide as ações, o mestre, o robô, ou as duas opções? E o que o descontrolado pode fazer (atacar o mais perto, qualquer um, aliado também)?
3. **Em níveis:** cada Parte com o custo escrito à mão (como a Ryoko, 0/10/20) ou o custo subindo sozinho por nível (como o Dragon Ball Tales, 3 x N)? E a técnica compartilhada: uma cópia só que vale em todas as Partes (recomendo), ou cada Parte com as suas?
4. **Aura da forma:** aprova a forma escolher uma aura que acende ao ligar e apaga ao acabar? A aura que o token tinha antes volta depois?
5. **Cartão único:** aprova o esqueleto da seção 4 (rótulos fixos, MECÂNICA na forma, sem quadrado de inicial quando não há imagem) para a lista Habilidades e para a aba Transformações?
6. **Custo por turno no Requisito:** posso mover o "Gasta N SP por turno" das fichas para a linha Custo (com backup da ficha), para o custo aparecer onde se espera?
7. **"1,2x de velocidade" da Ignição:** multiplica qual número, a Agilidade ou o deslocamento? Se for o deslocamento, "+N casas" já resolve sem nada novo.
8. **"Resistência" da Resiliente:** é um Escudo próprio da forma (quanto?), a Resistência do personagem, ou o SP? O protótipo usou um Escudo de 60 que, ao zerar, acaba com a forma.
9. **Lobos do Alexei:** os lobos que nascem dos tiros são os mesmos 40 HP do "Chamado do Lobo"? Têm teto? Somem todos quando a Overload acaba?
10. **Montar as fichas:** quer que, depois do sim no protótipo, as 10 formas dos jogadores sejam montadas de verdade (peça Transformação, técnicas ligadas, custo no lugar certo)?
