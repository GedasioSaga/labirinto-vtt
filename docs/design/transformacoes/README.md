# Transformações: protótipo (06/12/2026)

Pedido do dono (06/12, 00:42): "não só existe esse tipo de transformação [a Overload], faça um protótipo para mim para trabalhar transformações".

Abrir: `prototipo.html` (página só, sem internet). Provas a 1280 px em `provas/`.

**Conclusão:** o app já faz 7 dos 8 tipos. Só 3 deles aparecem no editor da forma: os outros 4 moram em outro cartão (uma Passiva, os Requisitos) e a aba Transformações não mostra isso. Só o Descontrole é novo.

## Os tipos e o selo de cada um

| Tipo | Selo | Por quê (onde o código prova) |
|---|---|---|
| Overload | já existe | Cartão "Overload" na linha Ação: `client/src/components/batalha/editor/linhas/LinhaDaAcao.tsx:26` e `:160-168`; regra em `client/src/lib/batalha/mecanica/modelo.ts:137-142`; o "não erra" da forma em `client/src/components/batalha/editor/pecas/PecaTransformacao.tsx:183-186`. |
| Ligar e manter | já existe | "Ligar e manter" em `LinhaDaAcao.tsx:33` e `:145-146`; é o que o "+ Transformação" cria (`client/src/components/habilidades/listaDaFicha.ts:209-233`); "até desligar" = `dura: 0` (`client/src/lib/batalha/mecanica/pecas.ts:397-398`); custo por turno em `modelo.ts:113-117` e `client/src/lib/batalha/custoPorTurno.ts:12-22`; usos por batalha em `PecaTransformacao.tsx:146-158`. |
| Por gatilho | existe mas escondido | Efeito "Liga uma forma" da peça Gatilho (`client/src/components/batalha/editor/pecas/PecaGatilho.tsx:32`), gatilhos em `pecas.ts:256`, ligar antes do dano em `pecas.ts:283-288`, a forma ligada fora da vez em `client/src/stores/batalha/formaPeloGatilho.ts:1-7`. Mora numa **Passiva separada**; a forma não diz que liga sozinha. |
| Troca no grupo | já existe | Campo Grupo da peça (`pecas.ts:407-408`, `PecaTransformacao.tsx:178-182`); ligar desliga as do grupo em `client/src/lib/batalha/transformacao.ts:30-35` e `:446-458`. |
| Em níveis | existe mas escondido | "Uma Parte por vez" e "sobe uma Parte" nos Requisitos (`client/src/lib/batalha/requisitos/modelo.ts:213-221`; `transformacao.ts:544-603`); sem SP desce uma Parte (`custoPorTurno.ts:17`, `transformacao.ts:514-531`). A ficha do Dragon Ball Tales tem estágios próprios com Ki 3 x N (`client/src/lib/dbt/regras/transformacoes.ts:1-20`). Mora no **Grupo + Requisitos**; o custo maior por nível é escrito à mão em cada cartão. |
| Carregada | existe mas escondido | Requisito A5 "Concentração: N cargas", que pode gastar (`requisitos/modelo.ts:91` e `:129`); o "Para ligar" da forma passa pelo mesmo portão (`client/src/stores/batalha/formas.ts:296-297`); ação Concentrar e teto de 3 cargas em `client/src/lib/batalha/combate.ts:624` e `:1648`. Mora nos **Requisitos**. |
| Despertar | existe mas escondido | Passiva com gatilho "vida abaixo de N%" 1 por batalha (`pecas.ts:256`, `:313`) ligando uma forma "até desligar" (`pecas.ts:397-398`); toda forma desliga no fim da batalha (`transformacao.ts:24-25`, `:501`). **Falta** travar o Desligar: hoje o Desfazer é ação livre (`transformacao.ts:22`; `client/src/components/batalha/ListaDeFormas.tsx:22`). |
| Descontrole | novo (proposta) | Nenhuma forma tira o controle de quem tem a ficha. Busca por "descontrol", "quem controla", "controlado pelo" em `client/src/lib` e `client/src/stores`: nada. O "robô" do código é o do balanceador, não da mesa. |

Dois campos do editor também são proposta: **Aura enquanto durar** (hoje a aura é posta à mão no token, `client/src/lib/auras.ts:1-8`) e **Não deixa desligar** (Despertar). A troca da imagem do token e do retrato já existe: o app pergunta ao Ativar (`ListaDeFormas.tsx:20-21`, `formas.ts:382`).

## O cartão na lista Habilidades (seção 3)

Hoje: a imagem aparece em toda forma (quadrado com a inicial quando não há imagem) e nunca na técnica (`client/src/components/FichaAbas.tsx:496-498`); o quadro MECÂNICA só sai em técnica e arma (`FichaAbas.tsx:539`); a coluna dos rótulos é `auto`, medida cartão a cartão (`client/src/components/FichaDePersonagem.css:988-996`). Proposta no protótipo: rótulos de largura fixa, MECÂNICA nos dois, imagem só quando existe, Ativar e Testar no mesmo lugar.

## Perguntas para o dono

1. **Gatilho dentro da forma?** Recomendo pôr "Liga sozinha, por gatilho" no editor da forma e o app criar a Passiva por baixo. A outra saída é manter a Passiva separada e só mostrar na forma "liga sozinha por: [Passiva X]".
2. **Descontrole:** quem decide as ações, o mestre, o robô, ou as duas opções? E o que o descontrolado pode fazer (atacar o mais perto, qualquer um, aliado também)?
3. **Em níveis:** o custo sobe sozinho por nível (como o Dragon Ball Tales, 3 x N) ou cada nível tem o custo escrito à mão, como hoje?
4. **Aura da forma:** aprova a forma escolher uma aura que acende ao ligar e apaga ao acabar? A aura que o token tinha antes volta depois?
5. **Cartão único:** aprova o esqueleto da seção 3 (rótulos fixos, MECÂNICA na forma, sem quadrado de inicial quando não há imagem) para a lista Habilidades e para a aba Transformações?
