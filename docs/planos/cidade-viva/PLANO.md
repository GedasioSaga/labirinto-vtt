# Cidade viva: o plano geral

Escrito em 17/12/2026; volta 2, depois do FALTA do conselho. Quando uma parte disser outra coisa, vale este arquivo.
Partes: [1, prédio e assento](PARTE-1-PREDIO-E-ASSENTO.md) · [2, zonas, População e continente](PARTE-2-ZONAS-POPULACAO-CONTINENTE.md) · [3, catálogo, época e modernos](PARTE-3-CATALOGO-EPOCA-MODERNOS.md) · [4, interiores prontos](PARTE-4-INTERIORES-PRONTOS.md).
Parte 5, de 18/12/2026 (a queixa do dono às 07:58 sobre a Casa inteira): [a planta da casa](PARTE-5-PLANTA.md), com paredes internas de verdade, portas e de 4 a 6 plantas para escolher; vem antes da V4 e vale por cima da Casa inteira da parte 4.

## Seus 7 pedidos (17/12, 22:31 e 22:43, literais no PEDIDOS.md)
O prazo conta dias de trabalho desde o começo e é **estimativa**, não medida. Depois de cada versão você joga e pode reordenar ou cortar as ondas seguintes; o que for cortado vai ao PEDIDOS, nunca some.

| # | Suas palavras | Versão | O que você joga | Prazo |
|---|---|---|---|---|
| 1 | "interiores pre prontos ... clicar e escolher um modelo e eu ir mudando" | V1 | Você abre a Vila Tasmaturi, clica numa das duas casas vazias, depois em Mobiliar, e escolhe Quarto: a cama encosta na parede, longe da porta vermelha; Outro troca o arranjo; Ctrl+Z esvazia | ~3 dias |
| 2 | "os npcs interagissem com a cadeira e mesa tipo na loja eles se sentam na cadeira" | V2 | Você abre a taverna que mobiliou, liga Senta no cartão da gente e, em até 30 s, vê gente sentada virada para a mesa | ~6 dias |
| 3 | "da para melhorar essas categorias" | V2 | Você abre o painel Objeto e vê Mesas e assentos, Quarto e Rua e calçada no lugar de Sala e quarto e Cidade e vila; nenhum objeto sumiu | ~6 dias |
| 4 | "coisa modernas de cidades pois quero fazer um de investigação no ano atual" | V3 (1ª cena); os outros objetos modernos chegam aos poucos até a V6 (~22 dias) | Você marca a cena como Moderna, o painel esconde o Castelo, você põe a fita de isolamento e o contorno de giz e mobilia a delegacia com o modelo Delegacia | ~9 dias |
| 5 | "casas de dois andares e apartamentos" | V4 | Você clica numa sala com teto, liga Prédio e escolhe Sobrado: a fachada ganha o 2º andar | ~14 dias |
| 6 | "cidades que são de moradia, ... comercio, porto, lugar de construção, parque" | V4 (zonas); V5 (gente de nome) | Você pinta 3 salas de Porto pobre e a roupa e o que a gente faz mudam; na V5, você escolhe um morador qualquer ("Falo com aquele ali"), ele ganha nome e lembra de você na sessão seguinte | ~14 e ~18 dias |
| 7 | "o mapa mais grande que eu faria seria 1000x1000 que seria um continente" | V6 | Você cria um continente de 1000x1000, pinta floresta e montanha, aperta "Criar cidade aqui", entra e volta pelo pino | ~22 dias |

**Total: cerca de 22 dias de trabalho (estimativa), mais 2 se a onda de otimização entrar.**
Suas respostas de 17/12 (entre 22:31 e 22:43): fazer tudo, nada cortado; o continente é leve e vem com as cidades (sem viagem simulada); a época é filtro misturável, nunca categoria; zona = uso + padrão (rico, médio, pobre).
Legenda: **I** interiores prontos (parte 4) · **C** a gente que senta e **A** o prédio com andares (parte 1) · **E** o contrato, **B** zonas e População, **D** continente (parte 2) · **M** lote de objetos modernos (parte 3) · **W** um escritor da onda (W1 a W3) · **O** onda de otimização.

## Ficou de fora, e o que o Claude decidiu
Ideias para depois. O Claude anota cada uma no PEDIDOS como ideia, para você confirmar:
- Cena do crime pronta, com "Bagunça" de 0 a 100% e pista oculta.
- "Mobiliar salas vazias da cena" e "Mobiliar por zona": entram na V4 (a das zonas) só se a cidade não ficar lenta com tudo ligado; senão ficam no PEDIDOS.
- Os modelos Taverna e Loja levando direto a "Marcar estabelecimento" e "Pôr a equipe": só depois que a População estiver estável (V5 ou depois).
- Também fora: peça que tapa janela; levar um modelo de uma campanha a outra; viagem simulada pelo continente (tempo de estrada e encontro no caminho); a jogadora mandar a ficha dela sentar; o figurante subir a escada para sentar no andar de cima; época própria por prédio ou por grupo de gente.

Decidido pelo Claude (você pode desfazer qualquer um):
- O interior põe só móveis, nunca gente. A gente vem do "Senta" (V2) e do "Pôr a equipe" (V5).
- "Trocar os móveis" nunca apaga o que outra coisa usa (a cadeira do dia de um NPC, o objeto de um desafio, a mesa com partida aberta, o assento ocupado): fica no lugar, e um aviso diz quem usa. Desfazer em 1 clique.
- Sem época na cena, o interior escolhe Medieval e o painel mostra Tudo. Sem zona, o padrão é Médio.
- O círculo do personagem não muda ao sentar. O figurante senta só no piso dele.
- Prédio liga o teto; os andares de fora não se ajustam aos pisos de dentro (só um aviso para você); a placa só vai à jogadora depois de ela ver o prédio.
- A cidade mora na campanha; a cidade começa com 5.000 moradores por padrão; uma cena por cidade; os usos campo e serviço foram acrescentados.

## O que a V1 leva e do que precisa
- Leva: I1 a I3 (parte 4), com o Trocar seguro, "Mobiliar a casa" (as sub-salas) e "Mobiliar todos os pisos do prédio".
- "Mobiliar todos os pisos" não espera a fachada: roda o mobiliar em cada piso de `lib/pisos.ts` (a sala clicada e as salas de outro piso que ficam sobre ela, lidas por `mapaDoPiso`). Da parte 1 não precisa de nada: basta a sala existir em mais de um piso, o que já existe hoje. Na V4 o mesmo botão também aparece na seção Prédio.
- Da tabela de uso, a V1 precisa só de quem é assento (e quantos lugares), mesa ou balcão, e da frente deles: é com isso que a regra monta a mesa com cadeiras e põe o balcão. Vem junto: a C1, limitada a 28 tipos (lista na parte 1), entra na Onda 0. Cama, armário e estante encostam na parede pela própria peça do modelo, sem a tabela.
- Não leva: sentar (V2), época da cena e Meus modelos (V3), sugestão pela função (V5).

## O contrato da V1 (Onda 0, um escritor só)
| Arquivo | Campo | Tipo | Quando |
|---|---|---|---|
| `client/src/lib/mobilia/usoDoObjeto.ts` (novo) | `USO_DO_OBJETO` e `usoDoObjeto(tipo)` | registro parcial por `TipoMobilia`: papel (assento, mesa ou balcão), `lugares` (assento com mais de 1 = banco) e `frente` | fica na V1 |
| `client/src/types/mapa/epoca.ts` (novo) | `Epoca` e `PadraoDaZona` | `medieval` ou `moderno`; `rico`, `medio` ou `pobre` (só tipo; o arranjo recebe, o mapa não guarda) | fica na V1 |
| `client/src/regras/interior/modelos.ts` (novo) | `ModeloDeInterior` e `PecaDoModelo` | dado da regra; não vai ao arquivo nem à rede | fica na V1 |
| `types/map.ts`, `lib/mapFile.ts`, `pacoteDoRecorte.ts`, `lib/adventure.ts` | nenhum | a V1 não muda o arquivo do mapa nem a aventura | fica na V1 |
Cada versão traz os seus campos na 1ª onda dela, pelo escritor único daquela onda: V2 `AreaDeGente.senta`, `Figurante.sentadoEm`, `vida.sentados`; V3 `MapData.epoca`, `Adventure.interiores`; V4 `RoomMeta.predio`, `MapData.predios`, `Adventure.populacao`, `AreaDeGente.zona`, `Token.censo`; V5 `MapData.estabelecimentos`; V6 `MapData.gradeDoContinente` (nunca o `continente?: true` de hoje, veja a parte 2), `manchasDeGente`, `Pin.cidade`. Campo novo nasce opcional e `fica` no recorte até a etapa que o libera com teste de segredo.
Os 3 testes de todo contrato, em `client/src/lib/`: `mapFile.legacy.test.ts` (mapa antigo abre igual), `mapFile.persistencia.test.ts` (vai e volta) e `campanhaInteira.idaEVolta.test.ts` (campanha inteira). Mais `tsc` e a guarda.

## A cidade cheia (o termômetro de toda versão)
- Arquivo novo `client/desempenho/rotina-no-app/cidadeCheia.ts`, ao lado de `semear.ts` e `medir.ts`. O `janela.ts` não é tocado (outro agente o edita agora). O `medir.ts` (limpo no git em 17/12 23:10) ganha a medida do trabalho do quadro ao lado do rAF de `:95-104`; quem o edita é o W1, na Onda 0, e mais ninguém. O W1 também é o dono do ponto do ticker (a sonda) no mestre e na aba da jogadora. Ele monta a cena e semeia a cópia no molde do `semear.ts`; a medida é a do `medir.ts --modo peso`: o mestre no app de prova, as jogadoras Ana e Bia no Chromium, pela LAN de verdade.
- Mede no mestre o p95 do quadro e as tarefas longas; na aba da jogadora, o p95 do quadro, os bytes gzip da `vida` por segundo e o maior envio. Grava em `docs/desempenho/cidade-viva/<versão>.json`.
- Cresce a cada onda, pela opção `--casas 0|10`: a Onda 0 grava a base com a rotina de hoje (80 figurantes, 30 fichas, 5 jogadoras) e `--casas 0`; a Onda 1 soma 10 casas mobiliadas (`--casas 10`, cerca de 240 móveis). As 10 casas saem de uma lista fixa por `criarMovel` (não pelo arranjo, que é do W2) e ficam fora do caminho dos robôs (o `medir.ts:601` anda pelo `mapaA` original). V2 soma os 80 sentando; V4, 30 prédios e 3 zonas; V5, a equipe, os eventos e a Feira.
- **O que se mede (conserto da volta 2):** o "16,8 de 17 ms" de antes não era folga. O `medir.ts:95-104` mede o intervalo entre quadros do `requestAnimationFrame`, que fica preso aos 60 Hz da tela (16,7 ms); a base 0.6.39 deu 16,8 na mediana, no p95, no mínimo e no máximo. A medida que conta é o **trabalho do quadro** (script mais render do Pixi, por `performance.measure` em volta do ticker do Pixi, ligado pela `VITE_LAB_SONDA`; o `long-animation-frame` não serve, porque só registra quadro acima de 50 ms), no mestre e na aba da jogadora. O intervalo vira só piso: p95 até 17 ms e nenhum quadro perdido. Onde as partes dizem "16,8 de 17 ms", vale esta seção.
- **Trava:** a versão só publica com a cidade cheia dentro da cota. A Onda 0 mede a base de hoje (B0, trabalho do quadro p95). Cota: B0 mais as fatias I 0,5 · C 1,0 · A 1,0 · B 0,5 ms, com teto de 12 ms de trabalho (o resto do quadro fica para o navegador). O continente é outra cena e mede à parte (pan p95 até 20 ms). Jogadora: o mesmo teto de trabalho; bytes da `vida` até a base mais 10% (C) mais 10% (B); o prédio vai uma vez, não por segundo. Nenhuma tarefa de 200 ms ou mais em ninguém.
- **Onda O:** só se B0 mais 3,0 ms (a soma das fatias) passar de 12 ms. Entra logo depois da Onda 0, antes do fecho da V1, com até 3 otimizadores em caminhos disjuntos. Saída: se em 2 dias a meta não for batida, o conselho reabre a cota com a medida na mão (corta fatia ou peça); a onda nunca segura as versões para sempre.

## As ondas
Até 3 escritores (W1 a W3) em caminhos que não se cruzam, mais até 2 leitores (`testador`, `verificador-realidade`). Tudo direto na main, commit só dos próprios caminhos. Rust: nenhum previsto; se surgir, 1 escritor por vez. Piso de 8 GB no C: antes de cada onda. Antes da Onda 0, o conselho lê este plano (no máximo 3 voltas).
- **Onda 0:** W1 o contrato da V1, a C1 e a cidade cheia com a medida base; W2 I1 (começa pela grade e pela faixa livre; o arranjo entra depois do commit da C1), depois I2; W3 a etapa 1 da parte 3 (partir `gruposDoObjeto.ts`; a tela não muda) e, no fim, a `LISTA.md` do M7 (`PARTE-3:108`). Leitor: a folha da I2.
- **Onda 1, fecha a V1:** W1 I3 (a tela, o Trocar seguro, Mobiliar a casa, Mobiliar todos os pisos); W2 C2 (a regra de sentar em `regras/vida/`, sem tela); W3 desenhos do M7 (1 desenhista, só arquivo novo, nada registrado no catálogo). Leitores: a jornada da I3 e a cidade cheia.
- **Onda O (só se B0 mais 3,0 ms passar de 12 ms):** até 3 otimizadores em caminhos disjuntos; logo depois da Onda 0, antes do fecho da V1.
- **Onda 2, fecha a V2:** W1 o contrato da V2, depois C3 a C6; W2 as etapas 2 e 3 da parte 3 (categorias e `epocaDoObjeto.ts`); W3 desenhos do M1. Leitor: o robô da C3.
- **Onda 3, fecha a V3:** W1 o contrato da V3, depois a etapa 4 da parte 3 (época da cena e filtro); W3 a integração M7 + M1 (o integrador); W2 I4 (Meus modelos), depois a I5 do escritório e da delegacia, que espera o W3.
- **Onda 4:** W1 o contrato da V4 (A0 e os campos de B), depois A1 a A3; W2 B1 a B3; W3 a pintura das fachadas no estúdio (arte da A2), depois M8 + M9.
- **Onda 5, fecha a V4:** W1 A4 a A6; W2 B4; W3 M2 + M3.
- **Onda 6, fecha a V5:** W1 B6 a B8; W2 D1 (só a medida, nada na tela); W3 M4 + M5, o resto da I5 e a I6.
- **Onda 7, fecha a V6:** W1 o contrato da V6, depois D2 a D5; W2 B5 (pincel livre); W3 M6 + M10. A suíte uma vez e a auditoria contra os pedidos literais.

## As versões
Cada uma: os 3 testes do contrato, a cidade cheia na cota, a guarda, 1 jornada só de cliques, a auditoria item por item contra o pedido literal e `publicar-versao.cjs`. Os números supõem que nenhuma outra versão saia antes (a última é a 0.6.48).
- **V1 (0.6.49), interiores prontos:** 12 modelos medievais e "ambas", Outro, Ctrl+Z, Trocar seguro, Mobiliar a casa e Mobiliar todos os pisos. Aceite: as duas casas vazias da Vila Tasmaturi (salas retangulares de piso de madeira, porta vermelha na borda) mobiliadas só por cliques, com a porta livre. Depois, você joga e pode reordenar ou cortar as ondas seguintes; o cortado vai ao PEDIDOS.
- **V2 (0.6.50), a gente senta e as categorias novas:** C2 a C6 e as etapas 2 e 3 da parte 3. Depois, você joga e pode reordenar ou cortar; o cortado vai ao PEDIDOS.
- **V3 (0.6.51), a investigação:** época da cena e filtro Medieval, Moderno e Tudo com "De outra época"; M7 e M1; Meus modelos; escritório e delegacia modernos. Depois, você joga e pode reordenar ou cortar; o cortado vai ao PEDIDOS.
- **V4 (0.6.52), prédios e zonas:** prédio com andares, fachada, corte e véu; a aba População e o pincel de zona; M8, M9, M2 e M3. Depois, você joga e pode reordenar ou cortar; o cortado vai ao PEDIDOS.
- **V5 (0.6.53), a cidade com gente de nome:** estabelecimento, "Pôr a equipe", "Falo com aquele ali", orçamento e eventos; a sugestão do interior pela função; M4 e M5. Depois, você joga e pode reordenar ou cortar; o cortado vai ao PEDIDOS.
- **V6 (0.6.54), o continente:** a grade de 1000x1000 com cidades; o pincel livre na rua (se o robô da B5 passar; senão, pendência no PEDIDOS); M6 e M10.

## Pontos de contenção (um dono por vez)
| Ponto | Dono, na ordem |
|---|---|
| Contrato: `types/map.ts`, `types/mapa/*`, `types/populacao.ts`, `lib/adventure.ts`, `lib/mapFile.ts`, `pacoteDoRecorte.ts` | o W1 da 1ª onda de cada versão (Ondas 0, 2, 3, 4, 7) |
| `lib/mobilia/tipos.ts`, `pecasNovas.ts`, `components/icons.tsx`, `doGrupoDoObjeto/`, `epocaDoObjeto.ts`, linhas novas de `usoDoObjeto.ts` | o integrador da parte 3, um por vez |
| `genteDeFundo.ts`, `GenteDaSala.tsx` | C (Onda 2), depois B (Ondas 4 e 5) |
| `stores/vidaStore.ts` | C3 (Onda 2), B8 (Onda 6), D4 (Onda 7) |
| `stores/aventura/estado.ts`, `persistenciaDaAventura.ts` | I4 (Onda 3), depois B2 (Onda 4) |
| `RoomControls.tsx` (896 linhas, recebe só linhas) | I3 (Onda 1), depois A4 (Onda 5) |
| `lib/vida/sala.ts` | B5 (Onda 7), com a C já fechada |

## Conflitos técnicos entre as partes, resolvidos aqui
1. `usoDoObjeto.ts`: a C1 (parte 1) cria e preenche os 28 tipos (assento, mesa, balcão); o `lugares` da parte 3 fica (banco = assento com mais de 1 lugar). A etapa 3 da parte 3 cria só `epocaDoObjeto.ts`; peça nova ganha a linha pelo integrador. Os papéis `atende`, `trabalha` e `deita` ficam em `lib/vida/jeitos/moveis.ts` até alguém precisar deles na tabela.
2. Época: um tipo só, `Epoca` = `medieval` ou `moderno` (`types/mapa/epoca.ts`, V1). Roupa e fachada leem `MapData.epoca` (a jogadora recebe o mapa, nunca a aventura); `Cidade.epoca` serve só ao censo.
3. Época por prédio ou por grupo de gente: não entra agora; a fachada lê a época do material.
4. A placa da fachada é `predio.placa` (o estabelecimento nunca vai à jogadora); a função só a sugere.
5. `FAZERES_DA_GENTE`, `genteDeFundo.ts` e `GenteDaSala.tsx`: o `senta` entra no contrato da V2; a trilha C é dona até a C6, depois a B (a B4 começa com a C6 na main).
6. Um contrato por versão, sempre com o escritor único da onda; a A0 entra no contrato da V4.
7. Teto de escritores: vale `docs/REGRAS-DE-TRABALHO.md` (5 em voo, até 3 escritores, o desenhista conta).
8. A B6 lê `usoDoObjeto.ts`, não `moveis.ts`.
9. `regras/predio.ts` e `regras/vistaDoPredio.ts` ficam separados, com um teto só de andares: `MAX_ANDARES_DO_RETRATO`.
10. `MapData.continente` da parte 2 virou `gradeDoContinente`, porque `continente?: true` já existe e é o tipo de mapa de hoje.
