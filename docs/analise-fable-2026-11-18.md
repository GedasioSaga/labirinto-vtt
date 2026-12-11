# Análise do app com Fable 5.2: bugs, melhorias e conexões que faltam (18/11/2026)

Pedido do usuário (18/11, ~21h): "Quero que dê uma analisada usando o Fable 5.2 procurando alguns bugs, melhorias e falta de conexão entre ferramentas." Entrega escolhida: relatório com melhorias e opiniões, sem mexer no código.

Como foi feito: 5 revisores Fable 5.2 em paralelo, só leitura, um por área (editor de mapa, rede mestre-jogador, fichas e batalha, acervo/itens/mídia, costuras e salvamento). Cada achado foi lido no código pelo revisor. Ninguém rodou o app nem testes. O Claude principal conferiu 12 achados no código (marcados **[conferido]**); o resto tem a confiança que o revisor declarou. Nenhum achado aparece em PEDIDOS.md, HANDOFF.md ou docs/planos/dbt-contradicoes.md.

Legenda: BUG = comportamento errado · CONEXÃO = uma ferramenta não enxerga o que outra faz · MELHORIA = ganho de fluxo, robustez ou desempenho.

---

## 1. Os 10 que eu faria primeiro

Critério: perda de dado do mestre e sessão travada vêm antes de qualquer outra coisa.

| # | Tipo | Onde | O que acontece | Conserto |
|---|---|---|---|---|
| 1 | BUG | `client/src/stores/recoveryAutosave.ts:60-78`, `client/src/lib/recoveryCopy.ts:23` **[conferido]** | O "Recuperar" guarda só os mapas. Fichas, HP, mochila, agenda, cabines e lista de cenas (adventure.json e rpg.json da pasta) não entram. O app cai no meio da sessão e as fichas voltam ao último Salvar. | Gravar aventura e RPG da pasta na cópia e repor no `restoreRecoveryCopy`. |
| 2 | BUG | `client/src/stores/recoveryAutosave.ts:104-121` | Cena criada depois do último Salvar quebra o Recuperar: se era a aberta, vira mapa solto fora da aventura; se era de fundo, `updateBackgroundScene` descarta calado. O próximo Salvar apaga a cópia. | Levar a lista de cenas na cópia e nunca descartar `copy.scenes` em silêncio. |
| 3 | BUG | `client/src/lib/mapFileIO.ts:561-599` **[conferido]** | "Duplicar" de aventura com map.json na raiz copia o adventure.json com o mesmo `adventure.id`. A mesa guardada (donos, névoa explorada, notas) usa esse id: a cópia para outro grupo herda a névoa da original e, ao jogar, sobrescreve a dela. | Regravar o adventure.json com id e nome novos, como `duplicateAdventure` já faz (linha 637). |
| 4 | BUG | `client/src/stores/cutscenesStore.ts:116-136` **[conferido]** | Se o cutscenes.json não abre (OneDrive/antivírus segurando, arquivo cortado por disco cheio), a lista volta vazia, e o próximo "Adicionar vídeo" grava 1 linha por cima de tudo. A gravação usa `writeTextFile` puro e engole o erro. | Copiar o padrão de `client/src/lib/acervoDeItens.ts:279-334` (leitura falha barra a gravação, cópia `.invalido`, `writeTextFileSafely`, erro vira aviso). |
| 5 | BUG | `client/src/App.tsx:2044-2048`, `recoveryAutosave.ts:154-164` | A oferta "Recuperar" some ao entrar no editor por qualquer caminho, e a cópia (arquivo único) é sobrescrita 10 s depois da primeira edição. Clicou "Carregar Mapa" em vez de "Recuperar": o trabalho da queda some sem pergunta. | Perguntar antes de abrir/criar com cópia pendente, ou guardar a cópia antiga num segundo arquivo. |
| 6 | BUG | `client/src/transicoes/CutsceneDeVideoOverlay.tsx:87` **[conferido]** | O vídeo do jogador só tem `onEnded`. Vídeo que não decodifica no navegador (ex.: H.265 de iPhone) deixa a tela preta em tela cheia, nunca avisa "terminou", e o próximo "Tocar" responde "já há uma cutscene" até o mestre clicar "Parar para todos". O "Assistir" do mestre já trata erro. | `onError` que avisa o host e solta a tela. |
| 7 | CONEXÃO | `client/src/App.tsx:2018`, `client/src/stores/batalhaSalvaNaMesa.ts:126` **[conferido]** | Só a batalha One Piece é guardada em disco. A batalha Dragon Ball vive só na memória: F5 ou queda na rodada 4 perde ordem, condições, formas, Ki e registro, sem "Retomar". | `iniciarBatalhaSalva` aceitar a store DBT (o núcleo já é JSON puro). |
| 8 | BUG | `client/src/net/pacoteComprimido.ts:218`, `desktop/src-tauri/src/net/commands.rs:467` **[conferido em parte]** | Na rede local, sem gzip, cada mensagem sai num `net_send` solto, fora da fila por jogador (a fila só existe para o link público). Mapa grande e recados pequenos do mesmo tique podem chegar fora de ordem; a tela ainda "esperando" descarta os pequenos e o host os dá como entregues. Confiança média: o revisor não reproduziu. | Encadear sempre por cliente em `criarSaidaEmOrdem`. |
| 9 | MELHORIA | `client/src/net/hostSession.ts:5275` | Em batalha, cada passo de token troca o patch pela tela inteira (o campo `caminhos` está nos "extras"), com todas as fotos, para cada jogador. É o mesmo defeito que a caça de 12/11 tirou de `porAtravessar`. | Levar `caminhos` para o conteúdo do patch, como foi feito com `porAtravessar`. |
| 10 | BUG | `client/src/lib/fogFilter.ts:4880` **[conferido]** | O título da moldura do mapa (`map.frame.title`) vai inteiro ao jogador, que nem desenha moldura. Nome secreto de cena vaza pelo DevTools. O teste `fogFilter.test.ts:86` hoje exige que passe: pode ter sido decisão antiga, vale confirmar. | `frame: null` no recorte do jogador. |

---

## 2. Achados por área

### 2.1 Editor de mapa (10)

- **CONEXÃO** `client/src/stores/mapStore.ts:2650-2664`: Ctrl+V ignora o cadeado e o olho da camada. O objeto colado nasce na camada travada, fica selecionado, e a seta ou o Delete mexem nele.
- **CONEXÃO** `client/src/lib/entityClone.ts:102-104` **[conferido]**: Ctrl+D em ficha com tocha presa: a tocha copiada continua presa à ficha original (que passa a levar duas luzes), e a cópia fica sem luz. Colada em outra cena, aponta para id que não existe.
- **CONEXÃO** `client/src/stores/mapStore.ts:554, 2122-2132`: carimbo importado colado em outra cena não leva a imagem; viram objetos invisíveis que ainda barram passagem. Com o teto de 5000 itens, a cópia para calada e o id que não entrou vai para a seleção.
- **CONEXÃO** `client/src/lib/selectionModel.ts:276-351`: a peça de chão entra na seleção pelo Shift+clique, mas não existe em `AreaSelection`. No arrasto do conjunto, a mesa anda e o chão fica.
- **CONEXÃO** `client/src/lib/alignDistribute.ts:55-78` **[conferido]**: Alinhar/Distribuir só conhece sala, parede, luz, ficha, objeto, escada e desenho. 5 árvores (carimbos) selecionadas = 0 blocos.
- **CONEXÃO** `client/src/lib/pisos.ts:284-319`: "Levar ao piso" ignora carimbo, pino, zona, água, risco e abismo; `nascemNoPiso` (231-252) não cobre água, abismo nem risco. Lago colado no 1º piso nasce no térreo, invisível.
- **BUG** `client/src/pixi/PixiCanvas.tsx:6971-6978`: o traçado ponto a ponto só é limpo na troca de ferramenta. Sala livre com 3 cantos, troca de cena ou piso, Enter: a sala nasce no lugar errado. Confiança média.
- **BUG** `client/src/App.tsx:1909-1943`: Ctrl+Z no meio de um arrasto desfaz a ação anterior; ao soltar, o histórico empilha o mapa de antes e zera o refazer. Delete, Ctrl+D e setas também não sabem do arrasto.
- **BUG** `client/src/lib/mapFactory.ts:2205-2207`: Ctrl+X e Ctrl+V numa escada ligada perde a ligação dos dois lados; o aviso só diz "Escada recortada".
- **MELHORIA** `client/src/stores/mapStore.ts:898-904`: o grupo (Ctrl+G) não é salvo e não acompanha Ctrl+D nem Ctrl+V.

### 2.2 Rede mestre-jogador (9)

- **BUG** ordem das mensagens na LAN: item 8 do topo.
- **MELHORIA** `caminhos` na batalha manda tela inteira: item 9 do topo.
- **MELHORIA** `client/src/lib/fogFilter.ts:1983`, `client/src/net/viewPatch.ts:12`: a foto da ficha viaja embutida em todo snapshot, serializado 3 vezes por jogador. O snapshot de entrada não grava `sentViews`, então a primeira mudança depois de cada entrada manda outra tela inteira. Sugestão: foto por `/media/<hash>` (a rota já existe em `server.rs:986`).
- **BUG** título da moldura vaza: item 10 do topo.
- **MELHORIA** `client/src/net/hostSession.ts:10679`: o `pong` nasce na interface do mestre, não no Rust. Se o app do mestre travar 5 s, todo jogador cai e volta, e os pedidos pendentes (porta, item, compra, troca, dança, pesca) somem. Não medido se isso acontece hoje.
- **CONEXÃO** `client/src/net/visaoDeTeste/transporteLocal.ts:87`: a janela de teste entrega tudo em ordem e sem limite; o servidor Rust tem teto de 64 KB, descarte acima de 30 msg/s e fila cheia. O que funciona na janela de teste pode falhar na sala real.
- **BUG** `client/src/net/hostSession.ts:8204, 8241, 8269`: a recusa de editar token, aura ou acender item promete reenviar a tela, mas não reenvia. A edição otimista fica na tela do jogador até outra mudança.
- **MELHORIA** `client/src/player/playerConnection.ts:5578-5628`: snapshot com um campo torto é descartado em silêncio; a tela do jogador congela e o mestre não fica sabendo.
- **MELHORIA** `client/src/lib/fogFilter.ts:4879`: o recorte do jogador é lista negra (copia tudo e apaga campo a campo). Campo novo atravessa sozinho; a moldura é desse tipo. Sugestão: teste com lista explícita de chaves permitidas.

### 2.3 Fichas, sistemas e batalha (10)

- **CONEXÃO** batalha DBT não é salva: item 7 do topo.
- **BUG** `client/src/lib/batalha/turnos.ts:629` **[conferido]**: tirar da ordem quem está com a vez passa a vez sem o "começo de vez" (sem recarga, sem +10 SP, sem veneno do prazo). Se era a última carta, a rodada não vira. O DBT já faz certo (`motor.ts:321`).
- **CONEXÃO** `client/src/stores/batalhaDBTStore.ts:304`: no DBT, ajustar PV à mão não muda a situação. Inconsciente curado continua pulado; PV zerado à mão deixa o combatente de pé.
- **CONEXÃO** `client/src/lib/dbt/batalha/contas.ts:26`: forma ligada na ficha fora da batalha (ex.: Super Saiyajin) é ignorada ao iniciar a batalha; transformar na batalha não troca a imagem do token.
- **BUG** `client/src/stores/batalhaSalvaNaMesa.ts:258`: nenhuma store de batalha é zerada ao trocar de mesa. Descartar e reabrir a aventura na mesma sessão mistura a batalha da memória com as fichas do disco. Confiança média.
- **CONEXÃO** `client/src/components/dbt/batalha/FaixaDoMestreDBT.tsx:47`: falta o equivalente ao `normalizarCena` do One Piece. Token apagado do mapa continua na ordem DBT, recebe a vez e segue como alvo.
- **BUG** `client/src/lib/dbt/batalha/morte.ts:94`: NPC inconsciente que leva dano vai para salvaguarda mesmo com a opção `salvaguardaDeNpc` desligada.
- **CONEXÃO** `client/src/stores/batalhaFabrica.ts:1493`: o prazo das condições só anda para quem está na ordem. Refém envenenado fora da ordem fica com o prazo congelado a batalha inteira.
- **MELHORIA** `client/src/lib/dbt/batalha/leitura.ts:395`: o DBT não tem "Usar item" (o One Piece tem cura por item e munição).
- **MELHORIA** `client/src/components/dbt/batalha/dadosDaFaixaDBT.ts:87`: a faixa aponta um inconsciente como "próximo", e a vez cai em outro.

### 2.4 Acervo, itens, tokens e mídia (10)

- **BUG** cutscenes.json sobrescrito por lista vazia: item 4 do topo.
- **BUG** vídeo do jogador sem tratamento de erro: item 6 do topo.
- **CONEXÃO** `client/src/lib/loja.ts:45-54` **[conferido]**: a mercadoria da loja perde a `luz` do item ao reabrir o mapa. Antes de reabrir funciona, o que esconde o defeito. Sugestão: ler com `dadosDoItemLidos` (`client/src/lib/items.ts:91`), como chão e baú já fazem.
- **BUG** `client/src/components/livro/PaginaCutscenes.tsx:423`: "Remover da lista" não pede confirmação, não tem Desfazer e deixa o vídeo (até 500 MB) no disco para sempre. Se estava na Galeria, some o botão de tirar de lá.
- **CONEXÃO** `client/src/lib/items.ts:51-58`: arma que passa pelo chão, baú ou loja chega à mochila sem a lista de munições; a mira do jogador não mostra a munição especial. Confiança média.
- **BUG** `client/src/components/AcervoDeItensPanel.tsx:175-191`: o Desfazer das pastas restaura a árvore inteira de antes e apaga pasta criada depois por outro caminho.
- **CONEXÃO** `client/src/pixi/PixiCanvas.tsx:3327`: a prévia "como jogador" mostra a luz de item "Oculto para jogadores"; o jogador real não recebe.
- **CONEXÃO** `client/src/net/hostSession.ts:7904`: "Dar a…" entre jogadores leva a tocha acesa, contra o contrato em `client/src/types/map.ts:845` ("dar ou trocar não leva o aceso"). Decidir a regra.
- **MELHORIA** `client/src/components/BuscaDoAcervoDeItens.tsx:26`: o mesmo acervo tem 4 buscas com regras diferentes (painel, mochila, livro, loja). Buscar "arma" no painel não acha o que está na pasta Armas; a loja é um `<select>` sem busca.
- **MELHORIA** `client/src/net/redeDaCutscene.ts:54`: o mestre não vê o tempo da cutscene que está tocando; com a Visão de jogador aberta, "Tocar para todos" vai só ao teste com o mesmo rótulo. A estante de tokens não guarda ficha, mochila nem luz.

### 2.5 Costuras entre ferramentas e salvamento (10)

- **BUG** Recuperar sem fichas, Recuperar com cena nova, oferta que some: itens 1, 2 e 5 do topo.
- **BUG** Duplicar com o mesmo id: item 3 do topo.
- **CONEXÃO** `client/src/lib/mapFileIO.ts:481-503`, `client/src/stores/adventureStore.ts:1724-1731`: três nomes sem sincronia (card do Carregar Mapa, lista de Cenas, catálogo do Prelúdio). Renomear num lugar não muda os outros.
- **CONEXÃO** `client/src/stores/patrulhaAndandoStore.ts:109-132`: a patrulha só anda no mapa aberto e desliga na troca de cena; a rotina continua na cena de fundo. Guarda patrulhando congela para os jogadores quando o mestre olha outra cena.
- **CONEXÃO** `client/src/lib/mapObjects.ts:30`, `client/src/lib/buscaNaAventura.ts:30`: o Ctrl+K só acha sala, porta, pino, token e texto. Desafios, baús, escadas, gatilhos e zonas de perigo ficam de fora.
- **CONEXÃO** `client/src/stores/adventureStore.ts:1759-1816`: apagar uma cena não limpa as paradas do elevador (`adventure.cabines`). A cabine fica presa numa parada que não existe.
- **BUG** `client/src/App.tsx:3352-3361`: "Novo mapa" não pergunta antes de trocar o mapa (o Abrir pergunta). Confiança média.
- **MELHORIA** `client/src/stores/virarAventura.ts:6, 35`: a ficha tem três donos (mapa solto, adventure.json, rpg.json da pasta) e o mapa solto faz duas perguntas diferentes de "virar aventura". Sugestão: todo mapa já nascer aventura de 1 cena.

---

## 3. Os padrões por trás (minha opinião)

Os 49 achados se agrupam em 5 causas. Consertar as causas fecha vários de uma vez e evita que o próximo recurso novo caia no mesmo buraco.

1. **Lista de tipos repetida à mão.** O editor tem 14 tipos de objeto copiados em 9 lugares (clonar, apagar, camada, seleção, caixa, mover, alinhar, levar ao piso, nascer no piso). Todo tipo novo das Fases 2 e 4 escapou de algum lugar: são 5 dos 10 achados do editor. Remédio: uma tabela única por tipo com tipagem exaustiva (o TypeScript reclama se faltar um) e um teste "cada tipo × cada operação de conjunto".
2. **Cada porta do item lê o item do seu jeito.** Chão, baú, loja e mochila têm leitor próprio com lista de campos própria. Foi assim que a `luz` caiu na loja e as `municoes` caíram no chão. Remédio: um leitor de item só, usado pelas quatro portas.
3. **A casca da batalha foi duplicada à mão.** Os dois motores fazem sentido (as regras são diferentes de verdade), mas tudo que entrou depois de 02/11 (salvar em disco, tirar token apagado, caído lido da ficha, forma no token) existe só no One Piece. Remédio: um teste de contrato da casca que roda nas duas stores.
4. **O "salvo" tem quatro bandeiras e a cópia de recuperação enxerga duas** (`isDirty`, `dirty`, `structureDirty`, `pastaSuja`). O Recuperar promete mais do que guarda. Remédio: a cópia vira um retrato completo (aventura + pasta + cenas) com teste de ida e volta.
5. **O recorte do jogador é lista negra.** Campo novo no mapa vai para o jogador por padrão. Hoje vaza só o título da moldura, mas o próximo campo secreto vai pelo mesmo caminho. Remédio: lista explícita do que pode passar.

O que está bom (os revisores concordaram): regra pura em `lib/`, gravação em disco por arquivo temporário com troca de nome, leitura tolerante campo a campo, posse conferida em todo pedido do jogador, limites no Rust, listeners do Pixi e do App limpos. Os revisores não acharam vazamento de memória, som preso após troca de cena nem jogador mexendo em ficha alheia.

Tamanho dos arquivos: `hostSession.ts` tem uma função só de ~9.400 linhas, `batalhaFabrica.ts` ~4.100 linhas num closure, `PixiCanvas.tsx` 579 KB, `adventureStore.ts` ~3.200 linhas. Não é urgente dividir; o risco real é cada recurso novo precisar mexer em 3 arquivos gigantes e esquecer um. Se for dividir, comece pelo estado por jogador da rede (um registro único com um `esquecer()` só) e pela persistência do adventureStore.

---

## 4. Ordem sugerida

1. **Perda de dado** (itens 1-5 do topo): Recuperar completo, id novo no Duplicar, gravação segura das cutscenes, pergunta antes de sobrescrever a cópia.
2. **Sessão travada** (itens 6 e 8): `onError` no vídeo do jogador, fila por cliente na rede local.
3. **Causas 1 e 2** (tabela por tipo, leitor de item único): fecham ~10 conexões do editor e do acervo de uma vez.
4. **Dragon Ball igual ao One Piece**: salvar em disco, tirar token apagado, PV à mão, forma da ficha.
5. **Desempenho da rede**: `caminhos` no patch, fotos por `/media`, semear `sentViews` na entrada.
6. **O resto**: busca única no acervo, Ctrl+K com mais tipos, nomes sincronizados, patrulha em cena de fundo.

Nada disso foi testado no app. Antes de consertar, cada bug deve ser reproduzido (teste que falha → conserto → passa).
