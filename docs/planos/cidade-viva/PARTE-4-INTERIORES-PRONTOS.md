# Cidade viva, parte 4: interiores prontos

Pedido do dono em 17/12/2026, às 22:43 (PEDIDOS.md, literal): "Seria legal tambem, interior de casa ter tipo alguns interiores pre prontos para eu não ter que ficar montando um a um tipo aqui na vila tasmaturi tem duas casa não tem nada, seria legal poder clicar e escolher um modelo e eu ir mudando." O print: a vila com várias salas mobiliadas e duas salas retangulares vazias, de piso de madeira e porta vermelha na borda.
Plano escrito em 17/12. As partes 1 (prédio e assento), 2 (zonas e População) e 3 (catálogo e época) têm plano próprio; aqui só aparece onde esta encosta nelas. O índice e as ondas estão em `PLANO.md`.

## O que o mestre faz
1. Clica na sala, vazia ou não. No painel da sala aparece a seção "Interior"; no menu da seleção, "Mobiliar".
2. Vê os modelos em cartões, cada um com a miniatura do arranjo já calculado para ESTA sala. O primeiro é o sugerido. Acima dos cartões: Época (Medieval/Moderno) e Padrão (Rico/Médio/Pobre), já com o da cena e o da zona.
3. Clica num modelo e a sala se enche. "Outro" sorteia outro arranjo do mesmo modelo. Ctrl+Z volta à sala de antes, num passo só.
4. Fecha a escolha: os móveis são objetos normais do mapa. Move, gira, troca e apaga um a um, com desfazer.
5. Sala com sub-salas: "Mobiliar a casa" mostra uma linha por cômodo, cada uma com o modelo sugerido e trocável, e aplica todos num passo só. "Mobiliar todos os pisos do prédio" faz o mesmo em cada piso de `lib/pisos.ts`: a sala clicada e as salas de outro piso que ficam sobre ela (lidas por `mapaDoPiso`), uma linha por piso e cômodo. Não espera a parte 1: basta a sala existir em mais de um piso.
6. "Salvar como modelo": a sala que ele montou vira um modelo dele.

## Decisões (cada uma com o porquê)
1. **Nenhum campo novo no mapa.** Os móveis viram `Prop` com `mobilia`, iguais aos postos à mão. Por quê: o mapa antigo abre igual sem nada a fazer e nada novo vai à jogadora (o recorte de objeto já cuida da sala secreta, da névoa e do piso). O "Outro" lembra o último arranjo só enquanto a escolha está aberta (estado da tela).
2. **Um passo de desfazer.** Aplicar e cada "Outro" passam por `withHistory` com a mesma `typingKey` (`interior:<sala>:<vez>`), o molde de `setRoomLabelStyle` em `stores/mapa/fatiaDasSalasEPinos.ts`. Ctrl+Z depois de três "Outro" volta à sala de antes do modelo, não ao segundo arranjo.
3. **Sala já mobiliada: a tela pergunta "Trocar os móveis" ou "Somar aos que estão".** Trocar (e aplicar por cima de sala mobiliada) tira só os móveis soltos: `Prop` com `mobilia`, sem `conteudo`, `alarme`, `mudaOMundo`, `canhao`, `locked`, fora de grupo salvo e **não citado por id**. O resto fica no mesmo lugar e entra como obstáculo. Por quê: o baú com tesouro e a alavanca do puzzle não podem sumir por um clique.
   **Citado por id** (`regras/interior/citados.ts`, pura): a linha do dia de uma ficha com `{ t: 'movel', id }` (`types/mapa/diaDaFicha.ts:50`, lida em `lib/vida/dia.ts:35`); o `LugarDoDesafio` `{ tipo: 'objeto', propId }`, no `lugar` ou em `outrosLugares` (`types/mapa/desafios.ts:14`); a mesa do jogo de mesa com convite ou partida aberta (`propId`, `components/jogosDeMesa/JogoDeMesaDoMestre.tsx:59`; a lista chega pela fachada de `servicos/`, porque a tela não importa rede: quem a lê é a tela, que a passa à fatia); as estátuas e as marcas do puzzle de estátuas (`desafios[]`, em `estatuas.noMapa.estatuas[].propId` e `.marcas[].propId`; tipos em `puzzles/doTipos/estatuas.ts:49` e `:56`, leitor em `puzzles/estatuas/estatuas.ts:105-113`); e o assento ocupado (a ocupação do `vidaStore`, a partir da V2). O citado sempre fica, e um aviso lista quem o cita ("Ficaram 3: a cadeira, no dia de Bruna; a alavanca, no desafio Cofre; a mesa, na partida de Xadrez aberta"), com o botão "Desfazer", que volta a sala inteira em 1 clique (o mesmo passo do Ctrl+Z).
4. **O modelo é dado; a colocação é regra.** Um modelo é uma lista de peças. Cada peça tem papel (cama, armário, mesa com cadeiras, balcão, bancada, altar), onde fica (na parede, no canto, no meio, longe da porta, perto da porta, junto de outra peça), quantas por área, se é obrigatória e os candidatos (`TipoMobilia`) por época e padrão. A regra põe as peças com uma semente.
5. **Época e padrão escolhem o candidato.** Falta o da época: vale o candidato `ambas` (etiqueta da parte 3). Falta tudo: a peça sai e entra em `faltou`, como no palpite da Rotina. O padrão muda a peça e a densidade: rico = cama de casal, tapete e enfeite; pobre = catre ou cama de trapos, menos peças. Sem época na cena: Medieval (o RPG dele é medieval). Sem zona: Médio.
6. **As cadeiras já sentam.** A regra põe a cadeira a até 1 casa da mesa, girada para ela e com a chegada livre ao lado, que é o que `regras/vida/assentos.ts` (parte 1, C2, na V2) reconhece como assento. Nenhuma marca extra no objeto. Da tabela `lib/mobilia/usoDoObjeto.ts` (C1, Onda 0) a V1 lê só quem é assento, mesa ou balcão e a frente deles. A cama, o armário e a estante encostam as costas na parede pela própria peça do modelo ("na parede"), sem a tabela.
7. **O mestre pode salvar a sala como modelo dele.** Mora na campanha, em `Adventure.interiores` (molde de `Adventure.jeitos`), e nunca vai pela rede. Cada peça guarda a âncora: a parede mais perto (lado, fração ao longo dela, distância) ou o meio (fração), o giro em relação à parede e o "junto de" (a cadeira e a mesa dela). Noutra sala, a peça segue a âncora e o que não cabe entra em `faltou`; a quantidade não escala. Mapa solto, sem campanha: o botão fica apagado, com a dica.
8. **A sugestão sai da função, depois do nome, depois do tamanho.** Função do estabelecimento (parte 2, B6): taverna e estalagem dão taverna (a estalagem põe quarto nas sub-salas); ferraria dá ferraria; templo dá templo; loja e peixaria dão loja; quartel dá posto da guarda. Sem função, o nome da sala ("quarto", "cozinha", "cela") e, sem nome, o tamanho (até 9 casas, quarto; maior, sala de estar).
9. **Os móveis não nascem em grupo.** Agrupado, o clique pega o grupo inteiro e a edição um a um some. Quem quiser mover tudo junto faz Ctrl+G depois.

## Os modelos da primeira leva (12)
| Modelo | Época | Peças principais (a lista exata sai do catálogo na I2) |
|---|---|---|
| Quarto | ambas | cama encostada (`catre`, `camaDeCasal`, `camaDeTrapos`), `criadoMudo`, `guardaRoupa`, baú |
| Sala de estar | ambas | `sofa` ou banco, `poltrona`, mesa no meio, estante na parede |
| Cozinha | ambas | fogão ou fornalha na parede, bancada, mesa com 2 a 4 cadeiras, barril |
| Banheiro | ambas | peças da categoria Banheiro (20), por época |
| Taverna (bar no moderno) | ambas | balcão no fundo, longe da porta; barris atrás; mesas com cadeiras; lareira |
| Loja | ambas | balcão perto da porta; prateleiras nas paredes; baús e caixotes |
| Ferraria | medieval | `bigorna`, `fornalha`, `bancadaDeFerramentas`, barril d'água |
| Escritório | ambas | mesa de trabalho com cadeira (`mesaComComputador` e `cadeiraGiratoria` no moderno), estante, arquivo |
| Delegacia (posto da guarda no medieval) | ambas | `mesaDoCarcereiro`, banco de espera, cela na sub-sala |
| Cela | ambas | `catreDeFerro`, `baldeDeDejetos`, `corrente` |
| Templo (capela no moderno) | ambas | altar no fundo, oposto à porta; bancos em fileira com o corredor do meio livre |
| Depósito | ambas | caixotes, barris e prateleiras nas paredes, corredor livre |

Os modernos completos chegam com os lotes M1 (escritório e delegacia), M2 (loja e lanchonete) e M4 (casa moderna) da parte 3: cada lote soma os candidatos dele, uma linha por peça. Antes disso, o moderno usa o que já existe (sofá, mesa com computador, cadeira giratória, máquina de escrever, banheiro moderno).

## Onde a regra mora: `client/src/regras/interior/` (pura, muro `regras-puras`)
- `modelos.ts`: os tipos do modelo e o registro. Os dados em `modelos/casa.ts`, `modelos/comercio.ts`, `modelos/trabalho.ts` e `modelos/misterio.ts`, cada um com menos de 400 linhas.
- `gradeDaSala.ts`: a sala vira casas inteiras dentro do polígono (a sala em L e a redonda também); a sala girada é arranjada no quadro da parede mais longa e volta girada. Dá a parede de cada casa da borda, as portas (inclusive a secreta), as sub-salas tiradas e os objetos que ficam como obstáculo.
- `faixaLivre.ts`: a frente de cada porta (1 casa, de 1 a 3) e o caminho mais curto entre cada par de portas, reservados. A porta secreta reserva só a casa da frente: um corredor vazio dando numa parede lisa entregaria a passagem à jogadora.
- `arranjo.ts`: `arranjar(sala, modelo, { epoca, padrao, semente, quantidade })` devolve `{ pecas: { tipo, x, y, giro, largura, altura }[], faltou }`. Ordem: as obrigatórias, das maiores para as menores. As posições de cada "onde" são embaralhadas pela semente. A peça entra se cabe, não pisa a faixa livre nem outra peça e se a busca em largura nas casas ainda liga todas as portas e toda chegada (cama, cadeira, balcão, bancada). Tamanho pelo `tamanhoPadrao` do catálogo; o que barra o passo é a mesma regra de `lib/vida/sala.ts`. Teto de tentativas por peça.
- `conjunto.ts`: a mesa com 2 a 6 cadeiras em volta, pelo tamanho da mesa e pelo espaço, cada uma girada para a mesa.
- `sugestao.ts` (função, nome, tamanho) e `meuModelo.ts` (a sala montada vira modelo; leitor tolerante com tetos, no molde de `lib/gruposSalvos.ts`).
- `citados.ts`: recebe o mapa e as listas de fora (mesas com jogo aberto, assentos ocupados) e devolve, por id, quem cita cada objeto. O Trocar usa; nada aqui lê store.
- Importa só `types/`, `lib/mobilia/` (uso e época) e `lib/doMobilia/catalogo.ts`. O `regras/CLAUDE.md` ganha a seção na mesma tarefa.

## O que já existe e é reaproveitado
- `lib/doMobilia/catalogo.ts`: `criarMovel(tipo, centro, grade, id)` e `tamanhoPadrao` montam o objeto pronto para `addProp`.
- `stores/mapa/fatiaDosObjetos.ts` e o `withHistory` com `typingKey` (`stores/mapa/contexto.ts`): o desfazer de um passo.
- `Region.parentId` e a subárvore de `lib/fabricaDoMapa/salas.ts`: a lista de cômodos de "Mobiliar a casa".
- `lib/gruposSalvos.ts`: o molde do leitor tolerante e dos tetos para "Meus modelos".
- `lib/vida/jeitos/palpite.ts`: o palpite já acha cama, balcão e bancada pelo tipo. A sala mobiliada serve à Rotina e ao "Pôr a equipe" (parte 2) sem mudar nada.
- `lib/mobilia/usoDoObjeto.ts` (C1) e `regras/vida/assentos.ts` (C2), da parte 1; `lib/mobilia/epocaDoObjeto.ts` e as categorias (parte 3), a partir da V2.

## Efeitos e opções (cada um liga e desliga e tem valor; ficam na escolha, lembrados na sessão)
| Opção | Padrão |
|---|---|
| Faixa livre nas portas | ligada, 1 casa (1 a 3) |
| Quantidade | Média (Pouca, Média, Cheia) |
| Enfeites (tapete, quadro, vaso) | ligado |
| Teto de peças por cômodo | 24 (8 a 40) |

## Etapas (cada uma em até um dia; no máximo 2 testes por situação)
**I1. A regra pura (Onda 0).** `regras/interior/` sem os modelos modernos, mais `arranjo.test.ts`. Agente: `programador-frontend`. Começa pela `gradeDaSala.ts` e pela `faixaLivre.ts`; o `arranjo.ts` e o `conjunto.ts` entram depois do commit da C1 (parte 1), na mesma onda.
- Pronto quando, teste 1, "nunca bloqueia porta": 200 sementes, 3 modelos de teste (quarto, taverna, templo; a rodada com os 12 fica na I2), salas de 3x3 a 20x20 e em L, com 1 a 4 portas: toda porta alcança toda outra e toda chegada; 0 peça fora da sala, 0 sobreposta, 0 na faixa livre.
- Pronto quando, teste 2, "cabe de 3x3 a 20x20": cada modelo dá a peça principal (cama, balcão, bigorna, altar) ou a nomeia em `faltou`; a mesma semente dá o mesmo arranjo; a sala de 20x20 sai em até 50 ms. `tsc` e guarda passam.
**I2. Os modelos de hoje e a folha (Onda 0).** Os 12 modelos com o catálogo atual. Uma folha de contato com 12 modelos por 3 tamanhos (6x5, 4x3 e uma em L) em `docs/design/cidade-viva/interiores.png`, olhada pelo `designer-opus` (print só para layout).
- Pronto quando: os testes 1 e 2 da I1 passam com os 12 modelos; a folha mostra os 36 quadros mais as salas girada, redonda, 2x2 e com porta secreta; o `designer-opus` conta 0 porta tapada.
- Na I3, antes do Trocar, procurar no código outros campos que guardem id de objeto (rg por 'propId' e por 'p.id ==='; um caso entrou por `minijogosNaSessao.ts:319`) e pôr cada um no `citados.ts`.
**I3. A tela e a ação (Onda 1, fecha a V1).** `stores/mapa/fatiaDoInterior.ts` (aplicar, outro, trocar ou somar, mobiliar a casa, mobiliar todos os pisos); `components/interior/` (`EscolhaDoInterior.tsx`, `MiniaturaDoArranjo.tsx` com retângulos e glifo, sem Pixi, `AvisoDosCitados.tsx`, `rotulosDoInterior.ts`, `interior.css`); uma linha em `RoomControls.tsx` (896 linhas) e uma em `MenuDaSelecao.tsx`.
- Pronto quando: a jornada só de cliques (vista vermelha antes), numa cópia da Vila Tasmaturi, abre uma das duas casas vazias (sala retangular de piso de madeira, porta vermelha na borda), escolhe Quarto, vê a cama encostada e a porta livre, clica Outro e o arranjo muda, Ctrl+Z deixa a sala vazia, mobilia as duas casas e arrasta a cama.
- Pronto quando, Trocar seguro (no máximo 2 testes): (1) na regra, uma sala com 6 móveis soltos, 4 deles citados (o dia de uma ficha, um desafio, uma mesa com partida aberta e uma estátua de puzzle): Trocar tira os 2 e deixa os 4 no mesmo x, y e giro, e o aviso lista os 4 com quem cita; (2) na fatia, Trocar e depois "Desfazer" devolvem o mapa igual ao de antes.
**I4. Meus modelos.** `stores/aventura/fatiaDosInteriores.ts`, o leitor em `stores/persistenciaDaAventura.ts` e a seção "Meus modelos" na escolha.
- Pronto quando: o teste da campanha inteira grava um modelo dele, fecha, reabre, aplica noutra sala e confere.
**I5. Os modernos.** Escritório e delegacia com o M1; loja e lanchonete com o M2; a casa moderna com o M4. Pronto quando: a I2 roda de novo com os modernos e a folha é aceita.
**I6. A sugestão pela função**, depois da B6. Pronto quando: a taverna marcada abre a escolha com Taverna em primeiro.
**Fim.** O diagrama `docs/diagrams/interiores-prontos.html` com a linha no INDEX; guarda; auditoria item por item contra o pedido literal.

## Rede, segredo e desempenho
- Vai à jogadora: nada novo. Os móveis postos são objetos como os outros e seguem o recorte de sempre.
- Nunca vai: os modelos, "Meus modelos", a sugestão e a função que a deu.
- O arranjo roda só no clique: até 50 ms por cômodo, "Mobiliar a casa" de 6 cômodos em até 150 ms, nenhuma tarefa de 200 ms ou mais. As miniaturas saem uma por quadro ocioso.
- Os móveis a mais pesam no trabalho do quadro do mestre (a medida é a do `PLANO.md`, seção "A cidade cheia"). Na I3, a cidade cheia (`client/desempenho/rotina-no-app/cidadeCheia.ts --casas 10`) roda com 80, 30 e 5 mais 10 casas mobiliadas (cerca de 240 móveis): a fatia dos interiores é 0,5 ms de trabalho do quadro sobre a base B0, e a aba da jogadora fica dentro do mesmo teto. Se passar, o teto padrão cai para 16 peças.

## Riscos e como aparecem cedo
- **Sala girada, redonda ou minúscula.** A folha da I2 tem uma de cada. Na de 2x2 sai só a peça principal ou o aviso "Sala pequena: só coube a cama".
- **Porta secreta entregue pelo arranjo.** Resolvida na `faixaLivre.ts`; a folha da I2 tem uma sala com porta secreta.
- **Peça que tapa janela.** Fica fora desta entrega; vai ao PEDIDOS como ideia.
- **Piso e camada.** O móvel nasce no piso e na camada da sala; a jornada da I3 confere numa sala do 2º piso.
- **Catraca de 1.000 linhas.** `RoomControls.tsx` recebe só a linha; todo o resto em `components/interior/`.

## Perguntas abertas, já com a decisão
1. Ctrl+Z depois de vários "Outro" volta aonde? **Decisão do Claude:** à sala de antes do modelo.
2. Os móveis nascem em grupo? **Decisão do Claude:** não; Ctrl+G fica com ele.
3. O mestre salva a sala como modelo? **Decisão do Claude:** sim, na campanha (`Adventure.interiores`).
4. Época quando a cena não tem? **Decisão do Claude:** Medieval, trocável na escolha.
5. Trocar ou somar na sala mobiliada? **Decisão do Claude:** a tela pergunta; Trocar tira só os móveis soltos e nunca o citado por id, que fica com o aviso de quem o cita.
6. O interior põe gente? **Decisão do Claude:** não; o "Pôr a equipe" é da parte 2 e aparece como atalho na seção quando a sala tem estabelecimento.
7. Levar um modelo de uma campanha a outra? **Decisão do Claude:** fica fora; vai ao PEDIDOS como ideia.
