Tudo por leitura: nenhum teste, tsc, build ou servidor rodado, nenhum arquivo alterado. Caminhos sem prefixo partem de C:\dev\labirinto\client\src.

## Mapa

### Defeito 1: campo torto na batalha
**Metade já está feita.** O commit 70714b135 (11/12, publicado na 0.6.37) tornou tolerantes os opcionais do estado One Piece (net/batalha/estadoDaBatalhaNoFio.ts:697-711 e 731-767). PEDIDOS.md:93 está vencido em parte; a sobra está em PEDIDOS.md:23. Como funciona: `leitorTolerante(rota)` (lib/fio/leitorTolerante.ts) devolve `undefined` e avisa no console o nome do campo torto; o resto do pacote vale.

**Ainda derruba o estado inteiro** (`lerEstadoParaJogador`, 714-769): `rodada`, `turno`, `vez`, `proxima`, `minhaVez`, `vezForaDaVista` (717-725); uma carta torta ou uma linha do registro torta (721-723); `regras` não nula e torta (727-730).
**Opcional que derruba a lista `meus` inteira** (`comPassivasLidas`, 381-440):
- `lembretes`, `lembradas`, `passivasAtivas`, `evoluidas`, `invocacoes`, `formasEsperando` (390); `acumuladores` (402-404); `semReacao` (419); `marcas` (424); `ajudas` (430, com `motivo` 539 e `paga` 543-548); `itens` (436, com `alcance`, `tetoDeAlvos`, `area`, `reviver`, `cura`, `semAlvo`, `salta`, `dano`, 489-517).
- Efeito: components/batalha/BatalhaDoJogador.tsx:355 fica sem o combate, e player/conexao/pedidosDaBatalha.ts:127 e 140 não mandam o pedido.
**Outras listas que caem por um opcional:** `ataqueExtra` (319-324) tira `acoes` e `comando`; `vida` e `donoTokenId` (237-239, 222) tiram o `bando` da carta; `mods` e `natureza` (251-254) tiram os selos da carta; `vantagem`, `d20DaEsquiva`, `critaAte`, `critico` (578-599) tiram a `rolagem`; `atacante` vazio (616) tira `reacoes` inteira. `lerOndeDaMira` (net/batalha/efeitosEMiraDaBatalha.ts:221-238) derruba `batalha.miraNaMesa`.
**Agravante:** player/conexao/despachoDaBatalha.ts:101-113 ignora o pacote recusado, e o host só reenvia quando o texto muda (net/batalhaNoHost.ts:299). A tela fica velha, ou sem batalha se era o primeiro.

**Dragon Ball** (net/protocoloDaBatalhaDBT.ts): não usa o leitor tolerante em lugar nenhum.
- Opcionais que derrubam o recorte inteiro (`lerVistaDBT`, 540-562): `turno.basicosUsados` (527-530), `turno.ateMinhaVez` (531-535), `fotoDaForma` (425-429), `mesmoLado` (430-433), `personagemId` (434-438), `judge` (556-560).
- `critico`, `erroCritico` ou `alvoId` torto derruba o lote de efeitos (588-601).
- `motivo` torto devolve `null` (575-576): despachoDaBatalha.ts:162-165 não responde, e o pedido do jogador fica no ar.

**Site do Lobby:** usa o mesmo `lerEstadoParaJogador` (C:\dev\labirinto\lobby-site\dados\fioDaLuta.ts:353 e fioDoDuelo.ts:219). Vista torta vira `null`, e telas\treino\ArenaDaLuta.tsx:351 mostra "Este duelo chegou sem a vista da Arena (servidor antigo)". O conserto vale lá sem tocar no site, mas site e app precisam ser publicados. Dragon Ball não existe no site.

**Conserto mínimo:** em `comPassivasLidas`, `lerItemParaJogador`, `lerAjudaParaJogador`, `lerAcoes`, `lerBando`, `lerSeloVisto` e `lerRolagem`, trocar cada `return null` de opcional pelo leitor tolerante, com rota própria (ex.: `jogador:batalha.estado.meus`). No DBT, o mesmo nos opcionais acima e no `motivo`. Sugestão minha, a decidir: `regras` torta vira `null` e linha torta do registro sai sozinha.
**Seguem obrigatórios:** One Piece: `rodada`, `turno`, vez e próxima (cartas da lista), `minhaVez`, `vezForaDaVista`, e `id`/`tokenId`/`nome`/`lado` da carta. DBT: `fase`, `rodada`, `modo`, `vez`, `minhaVez`, `turno.n/m`, `aguardando`, miolo das cartas, `meus`, `declaracoes`, `pendencias`, `janela`, `registro`, e a recusa de `pv`/`pk` em carta alheia (421, segredo do NPC). Os `parse*` de pedido do jogador seguem tudo ou nada: `lerOndeDaMira` é dividida com `parseBatalhaMira`, então a tolerância entra só do lado do mestre.

**Teste vermelho:** net/protocoloDaBatalha.leitorTolerante.test.ts (o `estado()` de lá não tem `meus` nem `reacoes`, por isso passou verde) e net/protocoloDaBatalhaDBT.test.ts:71-77 (hoje exige `null` para foto forjada; passa a exigir "carta chega sem a foto"; 64-69, vida de NPC, fica).
**Navegador:** nenhum vermelho da lista vem deste defeito.
**Toca:** estadoDaBatalhaNoFio.ts (851 linhas), protocoloDaBatalhaDBT.ts (634), efeitosEMiraDaBatalha.ts, comentários de despachoDaBatalha.ts:102 e 147, net/CLAUDE.md, player/CLAUDE.md:104. C:\dev\labirinto\docs\diagrams\INDEX.md:28 cita o protocolo DBT como fonte.

### Defeito 2: aviso do "viajar junto"
**Ordem de hoje** (`answerTravelTogether`, net/ponte/passagensNaPonte.ts:165-188):
1. :171 a sessão aprova e já anota que Bruno foi avisado da cena B (net/sessao/passagensDoMestreNaSessao.ts:206-208), com a ficha dele ainda em A.
2. :182 `completeTransfer(Ana)` move Ana (275), despacha (297) e faz um broadcast (298).
3. Nesse broadcast, net/sessao/difusaoNaSessao.ts:141-149 vê Bruno "avisado de B, mas em A" e manda `scene.changed by:'master'` com a tela de A.
4. :184 `completeTransfer(Bruno)` move e manda o aviso certo, sem `by`; o broadcast seguinte vê "avisado de A, está em B" e manda outro `by:'master'`, que cobre o certo.
**Quem decide o texto:** player/conexao/despachoDaEntrada.ts:270-279, conexao/prazos.ts:157-162, player/travelNoticeText.ts:23-27. Sem `by` = "Você chegou". O cliente está certo; o defeito é do host. Efeito colateral: o primeiro aviso errado apaga a transição especial do acompanhante que também tinha pedido (despachoDaEntrada.ts:277-278).

**Conserto mínimo:** mover todos (`moveAndLog`, Ana primeiro), depois despachar todos os `scene.changed`, depois um só `broadcastNow`. Fazer de `completeTransfer` uma função de lista, chamada com `[um]` por quem viaja sozinho (esse não sofre o defeito: é movido antes do broadcast). Modelo pronto: `disembark`, net/ponte/caravanasEVigiasNaPonte.ts:94-113. A sessão já aguenta essa ordem: net/hostSession.viajarJunto.test.ts:163-189 move todos e faz um broadcast.
**Armadilha:** só adiantar os movimentos, com um broadcast por pessoa, manda a tela de B a Bruno antes do aviso dele (quebra 295-296).
**Manter:** recusa de quem não moveu (280-291), cabine antes do broadcast (294), chave usada (304), `pruneTravelToasts`.

**Teste vermelho:** net/hostBridge.viajarJunto.test.ts:93-112. Hoje usa `toContainEqual`, que passa com avisos a mais. Exigir que os `scene.changed` de `c2` sejam exatamente `[{ type: 'scene.changed' }]` (hoje, por leitura, 3) e que venham antes da tela.
**Navegador:** e2e/task-jornada-viajar-junto.spec.ts, teste 3 (vermelhas-conhecidas.json:14; E2E-VERMELHOS.md:37).
**Toca:** passagensNaPonte.ts (439 linhas), o teste, a lista (linha 14 e `quantos: 25`, que nenhum teste confere), E2E-VERMELHOS.md, PEDIDOS.md:54.

### Defeito 3: aviso da casa fechada
**Causa:** components/labels.ts:328-329 promete "clique em cima do trecho realçado", e o comentário 314-318 diz que a store realça a parede. Não realça: stores/mapa/moverFicha.ts:117-120 só mostra o texto, e o comentário 61-73 explica por quê.
**Já existe realce?** Existe desenho, não pronto para isto:
- pixi/drawHover.ts:147-151 e 266-271 desenha o halo de uma parede só, mas numa camada limpa ao apertar (pixi/canvas/ponteiro/apertar.ts:51) e refeita a cada movimento (mover.ts:67-75). Usar aqui pede estado, prazo e camada próprios, 5 ou 6 arquivos: recurso novo.
- O contorno de seleção (pixi/drawWalls.ts:444) exige selecionar a parede: acende a Sala inteira e tira a seleção da ficha.
**Menor conserto honesto: corrigir o texto.** Proposta: "Caminho bloqueado: não tem passagem por aqui. Para abrir a entrada, escolha a ferramenta Porta e clique na borda que segurou a ficha." É o que a tela mostra: a ficha para encostada.
**Limites do texto:** não dizer "parede" (labels.ts:320-325) nem nome de outra ferramenta: o teste 2 do mesmo spec (461-547, verde) clica no primeiro botão citado. Manter "bloqueado", "passagem" e "Porta".
**Teste vermelho:** components/labels.test.ts (hoje não importa `BLOCKED_MOVE_TEXT`): `BLOCKED_MOVE_TEXT.wall` não casa com `/realçad/i` nem `/parede/i`.
**Navegador:** e2e/task-jornada-entrar-na-casa.spec.ts, teste 1 (vermelhas-conhecidas.json:11; E2E-VERMELHOS.md:38, que aceita as duas saídas). **O texto sozinho não o deixa verde:** a parte 3 (432-439) cobra mudança de pixel na parede. É preciso tirar essa parte e as linhas 15-16 do cabeçalho, o que muda o critério do teste: dizer ao dono.
**Toca:** labels.ts (589 linhas), comentário de moverFicha.ts, labels.test.ts, o spec, a lista, E2E-VERMELHOS.md, PEDIDOS.md:55.

**Limite de 1.000:** nenhum arquivo dos três consertos está a menos de 40 linhas. O maior é estadoDaBatalhaNoFio.ts, 851.

## Como se conecta
Os três são independentes, com arquivos de código disjuntos. O 2 e o 3 se cruzam só nos registros (vermelhas-conhecidas.json, E2E-VERMELHOS.md, PEDIDOS.md). O 1 é o único que também muda o site.

## Pontas soltas (não conferido)
- A contagem "3 avisos hoje" do defeito 2 e todos os vermelhos previstos: só por leitura.
- Se algum teste de navegador de Dragon Ball depende da recusa atual.
- lib/batalha/vistaDoJogador.atacanteSemNome.test.ts (corpo) e a linha 3343 de docs/arquivo/PEDIDOS-2026.md: não lidos.
- Suspeita: net/ponte/passagensNaPonte.ts:280-291  ficha que não moveu não desfaz o "já avisado"; o broadcast seguinte diria "O mestre levou você".
- Suspeita: lobby-site/dados/fioDoDuelo.ts:127-181  uma ficha, vaga ou linha torta ainda recusa o duelo inteiro.
