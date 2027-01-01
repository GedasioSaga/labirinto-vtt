/**
 * Protocolo mestre <-> jogador. Toda mensagem é um objeto discriminado por
 * `type`. O que chega do jogador é hostil: passa por `parsePlayerMessage`
 * antes de qualquer uso.
 *
 * Versão 1: `delta` carrega o snapshot completo já filtrado para o jogador,
 * só com `rev` maior que o anterior. O cliente trata `delta` igual a
 * `snapshot` e descarta qualquer `rev` menor ou igual ao último aplicado.
 * Delta incremental de verdade fica para uma versão futura do protocolo.
 *
 * `explored` (bitset do que o jogador já viu) e `ownTokens` (ids dos tokens
 * dele) entraram depois como campos aditivos: a versão continua 1. Idem
 * `concealed` (polígonos das zonas ocultas ativas, pintados de preto) e a
 * mensagem `signal` nos dois sentidos (sinal de mapa do jogador) e a `laser`
 * do mestre para o jogador.
 *
 * `door.toggle` (jogador -> mestre) e `door.toggle.rejected` (volta) são
 * aditivas pelo mesmo motivo: mestre antigo responde `error invalid_message`
 * (o jogador só não abre a porta) e jogador antigo ignora a recusa.
 *
 * `welcome.name` é aditivo pelo mesmo critério: o host já renomeia nome
 * repetido para "Ana (2)" (`uniqueName`) e sem este campo o jogador nunca
 * descobre com que nome entrou. Cliente antigo ignora o campo; mestre antigo
 * não o envia e o jogador cai no nome que digitou.
 *
 * `room.closed` (mestre -> jogador) também é aditiva: o mestre avisa que
 * encerrou a sala antes de derrubar a conexão, e o jogador mostra "O mestre
 * encerrou a sala" em vez de "A conexão caiu". Cliente antigo cai no
 * `default` do switch e ignora; mestre antigo não envia e o jogador novo
 * continua tratando a queda como hoje.
 *
 * O PEDIDO DE PASSAGEM do pino de viagem é aditivo pelo mesmo critério:
 * `pin.travel.request` (jogador -> mestre) e, na volta, `pin.travel.rejected`
 * (o host recusou antes de perguntar ao mestre), `pin.travel.denied` (o mestre
 * disse "Não") e `scene.changed` (o mestre deixou ir; o snapshot da cena nova
 * vem logo depois). Nenhuma delas carrega nome nem id de cena: o jogador só
 * descobre para onde foi pelo mapa que chega depois da aprovação. Mestre
 * antigo responde `error invalid_message`; jogador antigo ignora as três.
 * O `text` opcional do `pin.travel.denied` é o motivo que o MESTRE escreveu
 * para quem pediu ("Não, porque…"): vai só a ele e não é do mapa.
 * `pin.travel.cancel` (jogador desiste) e `pin.travel.cancelled` (o pedido
 * saiu da espera: ele desistiu ou a ficha se afastou do pino) seguem a mesma
 * regra, e a volta leva só o motivo.
 * `tokenIds` no pedido (quais fichas dele passam) segue a mesma regra: mestre
 * antigo descarta o campo e leva o grupo de sempre.
 *
 * `scene.note` (mestre -> jogador) é o RECADO POR CENA, aditivo pelo mesmo
 * critério: jogador antigo cai no `default` e ignora. Leva só o texto e um id,
 * nunca o id nem o nome da cena — quem recebe já está lá.
 *
 * O LASER DO JOGADOR também é aditivo: `laser` (jogador -> mestre, mesma forma
 * do laser do mestre) e, na volta a quem está na mesma cena, `laser` com
 * `from` + `color`. Mestre antigo responde `error invalid_message`, que o
 * jogador ignora durante o jogo.
 *
 * `room.text` (mestre -> jogador) é o TEXTO DA SALA, aditivo pelo mesmo
 * critério: na primeira vez que a ficha do jogador entra numa Sala com texto,
 * só ele recebe o id da Sala, o nome como ele pode ver ('' quando oculto) e o
 * texto. A nota do mestre nunca viaja.
 *
 * O CADERNO DE RECADOS é aditivo pelo mesmo critério: `scene.note.at` (a hora
 * do mestre, em ms) e `notes.book` (mestre -> jogador), a lista dos recados
 * que AQUELE jogador já recebeu, mandada quando ele entra ou volta. Jogador
 * antigo ignora os dois; mestre antigo não manda `at` e o jogador anota a hora
 * da chegada.
 *
 * RECADO PARA QUEM ESTÁ FORA é aditivo pelo mesmo critério: `notes.away`
 * (mestre -> jogador), na volta, os recados mandados à cena dele enquanto ele
 * estava fora do ar, na ordem em que saíram. Mesma forma do caderno (id,
 * texto, hora), nunca a cena. Jogador antigo ignora; o caderno ainda os traz.
 *
 * MINHAS PISTAS é aditivo pelo mesmo critério. Do jogador: `clue.read` (abriu o
 * cartão de um pino), `clue.peers` (quem está na cena comigo?) e `clue.show`
 * (mostrar uma pista a um colega pelo nome). Do mestre: `clue.added`,
 * `clues.book` (o caderno inteiro, na entrada), `clue.shown` (um colega
 * mostrou), `clue.peers` (os nomes) e `clue.show.result`. A pista leva título,
 * texto, foto `data:image/` e hora, com um id que o HOST inventa: nunca a
 * posição, o id do pino ou o nome/id da cena. Mestre antigo responde
 * `error invalid_message` (que o jogador ignora durante o jogo); jogador
 * antigo ignora as cinco.
 *
 * `scene.alarm` e `scene.alarm.end` (mestre -> jogador) são o ALARME PARA
 * VÁRIAS CENAS, aditivos pelo mesmo critério: jogador antigo ignora os dois.
 * Levam o texto e um id; nunca as cenas escolhidas.
 *
 * `turn` no snapshot (INICIATIVA) é aditivo pelo mesmo critério: o id da ficha
 * da vez, e só quando ela está no recorte do jogador. Jogador antigo ignora o
 * campo; mestre antigo não o envia e ninguém fica na vez.
 *
 * `scene.paused` (mestre -> jogador) é a PAUSA POR CENA, aditiva pelo mesmo
 * critério: só `paused`, sem nome da cena. Com a cena pausada, o host recusa o
 * `token.move` com o motivo `paused` — jogador antigo ignora o motivo e desfaz
 * o movimento como em qualquer recusa.
 *
 * `party.update` (mestre -> jogador) é a lista de COMPANHEIROS, aditiva pelo
 * mesmo critério. É calculada por destinatário: diz só se cada outro jogador
 * está na mesma cena que ele ('aqui'), em outra ('longe') ou desconectado
 * ('fora') — nunca o id nem o nome da cena de ninguém.
 *
 * `scene.note.onlyYou` é o RECADO PARA UM JOGADOR SÓ (linha dele no Grupo):
 * a mesma mensagem, que o host manda a uma conexão só, com a marca para a
 * tela dizer "Só para você". Aditivo: jogador antigo mostra como recado comum.
 *
 * O PEDIDO DA PORTA TRANCADA também é aditivo: `door.request` (jogador ->
 * mestre) e, na volta, `door.request.rejected` e `door.request.answer`. Mestre
 * antigo responde `error invalid_message`; jogador antigo ignora as duas.
 *
 * A CASA DA CIDADE, aditiva pelo mesmo critério: `casa.bater` (jogador ->
 * mestre), sem volta. Mestre antigo responde `error invalid_message`, que a
 * tela ignora: ela já disse "Trancada" sozinha.
 *
 * CHAVE ABRE PORTA, aditiva pelo mesmo critério: `door.useKey` (jogador ->
 * mestre) e o `key` opcional do `door.toggle.rejected`. Mestre antigo responde
 * `error invalid_message`; jogador antigo ignora o campo.
 *
 * ITEM PEGÁVEL, aditivo pelo mesmo critério: `pin.take` e `item.give`
 * (jogador -> mestre) e, na volta, `pin.take.rejected`, `pin.take.answer` e
 * `item.give.rejected`. A mochila viaja no token do PRÓPRIO jogador, no
 * snapshot (`Token.mochila`); a de outro nunca sai (`lib/fogFilter.ts`).
 * `snapshot.partyTokens` também é aditivo: quais das fichas que o jogador já
 * recebeu são de colegas. Jogador antigo ignora; host antigo não manda, e o
 * "Dar a…" fica sem colega (em vez de oferecer quem o host recusaria).
 *
 * ZONA DE PERIGO, aditiva pelo mesmo critério: `snapshot.hazards` (tipo e
 * polígono de cada sala tomada que o jogador enxerga) e `hazard.entered`
 * (mestre -> jogador: a ficha dele entrou no perigo). Jogador antigo ignora os
 * dois; mestre antigo não manda, e a tela fica sem perigo desenhado.
 *
 * CHAMAR O MESTRE é aditivo pelo mesmo critério: `call.raise` / `call.lower`
 * (jogador -> mestre) e, na volta, `call.state` (esperando, visto, cedo
 * demais) e `call.reply` (a resposta, só para quem chamou). Mestre antigo
 * responde `error invalid_message` (a mão não acende); jogador antigo ignora.
 *
 * `point.action` (jogador -> mestre) e, na volta, `point.action.answer` e
 * `point.action.rejected` são as AÇÕES NO PONTO, aditivas pelo mesmo critério.
 * A volta vai só a quem pediu e nunca leva sala, cena nem ponto.
 * O CORREIO DE BILHETES é aditivo pelo mesmo critério. Do jogador:
 * `letter.peers` (a quem posso escrever?) e `letter.send` (o bilhete, para um
 * colega pelo nome na sala). Do mestre: `letter.peers` (os nomes) e
 * `letter.send.result` (saiu para o mestre ou não). O bilhete ENTREGUE chega
 * como `scene.note` com `from` e `via` a mais, e fica no caderno de recados:
 * jogador antigo lê o texto como recado do mestre. Entregue com ele fora do
 * ar ou aguardando sem ficha, chega pelo `notes.book` com o id em `unread`,
 * que o jogador antigo ignora. Nenhuma delas leva cena,
 * posição ou o destino do bilhete que ainda espera o mestre.
 *
 * O CHAT DOS JOGADORES é aditivo pelo mesmo critério. Do jogador: `chat.send`
 * (a mensagem, no canal `cena` ou `global`, com os nomes que ela menciona).
 * Do mestre: `chat.history` (as últimas mensagens de um canal, a quem entra ou
 * troca de cena), `chat.msg` (uma mensagem nova) e `chat.send.result` (saiu ou
 * não). Nenhuma delas leva cena, chave de cena nem id de jogador: o canal
 * `cena` é sempre "a cena onde está a sua ficha". Chat é de quem joga com
 * ficha: quem aguarda o mestre não recebe nenhum dos dois canais, e o
 * `chat.send` dele volta `not_seated`. Mestre antigo responde
 * `error invalid_message` ao `chat.send`; jogador antigo ignora as três.
 *
 * `snapshot.sceneName` (e `delta.sceneName`) é o "ONDE ESTOU", aditivo pelo
 * mesmo critério: o NOME PARA OS JOGADORES da cena onde o jogador está, só
 * quando o mestre escreveu um. Nunca o nome interno da cena, nunca o de outra
 * cena. Jogador antigo ignora o campo; mestre antigo não o manda e o selo não
 * aparece.
 *
 * A MARCA "VAMOS PARA CÁ" é aditiva pelo mesmo critério: `destination`
 * (jogador -> mestre, um ponto ou `clear`) e `destinations` (mestre ->
 * jogador), a lista INTEIRA de marcas que aquele jogador pode ver agora — só
 * da cena dele, só em ponto que ele já conhece e fora de zona oculta. Nunca a
 * cena, nunca marca de quem está em outra cena. Mestre antigo responde
 * `error invalid_message`; jogador antigo ignora a lista.
 *
 * O DADO ROLADO NA SALA é aditivo pelo mesmo critério: `dice.roll` (jogador ->
 * mestre) só PEDE quantidade, dado e modificador — quem rola é o host — e
 * `dice.rolled` (mestre -> jogador) leva a rolagem pronta a toda a mesa. A
 * rolagem escondida do mestre nunca vira `dice.rolled` (`diceRollForPlayer`,
 * em `lib/fogFilter.ts`). Mestre antigo responde `error invalid_message`;
 * jogador antigo ignora a rolagem.
 *
 * LUGARES é aditivo pelo mesmo critério: `snapshot.place` (e `delta.place`) é
 * um id que o HOST inventa para a memória DESTE jogador na cena onde ele está
 * — nunca o id nem o nome da cena: é um contador de cada jogador, então o mesmo
 * id em dois jogadores não diz que eles estiveram no mesmo lugar —, e
 * `places` são os ids das memórias que o host ainda guarda dele, da visitada
 * há mais tempo à de agora. Com isso a tela dele guarda o desenho de cada
 * lugar por onde passou (só o que já recebeu) e solta o que o mestre mandou
 * esquecer ("Esconder planta"). Jogador antigo ignora os dois; mestre antigo
 * não os manda e a aba Lugares fica só com os pontos da cena.
 *
 * GATILHO DE ÁREA, aditivo pelo mesmo critério: `snapshot.gatilhos` (tipo e
 * polígono de cada gatilho que o mestre REVELOU, na área que o jogador
 * conhece). Entrar num gatilho NÃO manda nada ao jogador: o aviso é do mestre.
 *
 * MAPA POR ANDARES, aditivo pelo mesmo critério: `snapshot.andares` (o rótulo
 * do andar dele e, de cada OUTRO andar do mesmo prédio onde ele já esteve, o
 * rótulo, a planta recortada pela memória dele e o explorado). Nunca nome de
 * cena nem de prédio. Jogador antigo ignora; mestre antigo não manda.
 *
 * QUEM CHEGA ESCOLHE A FICHA é aditivo pelo mesmo critério: `seat.options`
 * (mestre -> jogador sem personagem: as fichas que ele pode pedir, só id e
 * nome), `seat.claim` (jogador -> mestre) e, na volta, `seat.claim.state`.
 * Mestre antigo responde `error invalid_message` ao pedido e nunca manda a
 * lista (o jogador fica na espera de sempre); jogador antigo ignora as duas.
 *
 * `pin.read` (jogador -> mestre) é a LEITURA DA PISTA, aditiva pelo mesmo
 * critério: o jogador abriu o cartão do pino e o texto estava lá. Acende
 * "leu" no painel Pistas do mestre. Não tem volta: nada sai para o jogador.
 * Mestre antigo responde `error invalid_message`, que o jogador ignora.
 *
 * `noise` (mestre -> jogador) é o RUÍDO NO MAPA, aditivo pelo mesmo critério:
 * jogador antigo cai no `default` e ignora. Leva só um id e a DIREÇÃO já
 * arredondada (`lib/noise.ts`), nunca a posição do ruído nem o que o fez.
 *
 * O TESTE SECRETO é aditivo pelo mesmo critério: `secret.check` (mestre ->
 * jogador escolhido) leva só um id e o nome do teste — nunca quem mais foi
 * escolhido; `secret.check.closed` (o mestre encerrou) leva só o id; e
 * `secret.check.answer` (jogador -> mestre) leva o id e o resultado, que o
 * host guarda para o mestre e não repassa a ninguém. Jogador antigo ignora as
 * duas primeiras; mestre antigo responde `error invalid_message` à terceira.
 *
 * SÓ O QUE MUDOU (`patch`, mestre -> jogador) é aditivo e COMBINADO: o jogador
 * que sabe aplicar diz logo depois do `join`, em mensagem própria
 * (`view.patches`) — o `join` fica com a forma de sempre —, e só ele recebe,
 * e só quando a tela inteira dele é grande (`PATCH_MIN_SNAPSHOT_LENGTH`, em
 * `net/hostSession.ts`). O `patch` leva só o que mudou desde a última tela
 * que AQUELA conexão recebeu (`net/viewPatch.ts`), com `base` = o `rev` dela.
 * O jogador cuja tela não é a `base` (mensagem perdida na fila) descarta o
 * patch e pede a tela inteira com `view.resync` (jogador -> mestre), no
 * máximo um por `VIEW_RESYNC_MIN_INTERVAL_MS`. Jogador antigo não manda
 * `view.patches` e segue recebendo `snapshot`; mestre antigo responde
 * `error invalid_message` ao `view.patches` e ao `view.resync`, que o jogador
 * ignora durante o jogo.
 * O GRUPO NO `patch` (`partyTokens`, a lista inteira das fichas de colega com
 * rosto) é combinado à parte: só vai a quem avisou `view.patches` com
 * `grupo: true`. Jogador antigo avisa sem o campo e recebe a tela inteira
 * quando o grupo muda, como antes; mestre antigo ignora o campo a mais e
 * manda a tela inteira.
 * A GENTE DE FUNDO (`vida`, R0.2a, `net/protocoloDaVida.ts`) é combinada do
 * mesmo jeito: só vai a quem avisou `view.patches` com `vida: true`, na tela
 * inteira e no `patch` (a lista inteira à vista, com número sorteado por
 * aparição). Jogador antigo avisa sem o campo e não recebe figurante nenhum,
 * nem tela por causa deles; mestre antigo ignora o campo a mais.
 * A MEMÓRIA EM BLOCOS (01/01/2027, `lib/daExploracao/`): o `explored` da
 * tela, do piso de baixo e dos outros andares vai em blocos, e no `patch` só
 * os que mudaram, a quem avisou `view.patches` com `blocos: true` (jogadora
 * ou TV). Quem não avisou recebe o formato de antes (`net/exploradoDeAntes.ts`),
 * como a primeira tela de todo `join`, que sai antes do aviso; mestre antigo
 * ignora o campo e segue no formato de antes, que a página nova também lê.
 *
 * MINHAS FICHAS EM OUTRAS CENAS é aditivo pelo mesmo critério: `snapshot.elsewhere`
 * (mestre -> jogador) lista as fichas DELE que estão em outra cena — id, nome
 * e a Sala onde está, nunca a cena nem a posição; ausente = nenhuma. Do jogador,
 * `view.switch` pede para olhar por uma delas: o host confere a posse e manda o
 * snapshot da cena daquela ficha. Mestre antigo responde `error
 * invalid_message`, que o jogador ignora durante o jogo; jogador antigo ignora
 * o campo.
 *
 * PASSAR O MAPA é aditivo pelo mesmo critério. Do jogador: `map.share` (o nome
 * do colega da mesma cena; a lista vem do mesmo `clue.peers`). Do mestre:
 * `map.shared` (quem passou) e `map.share.result`. O trecho explorado em si
 * nunca viaja nestas mensagens: vai no `explored` do snapshot de quem recebeu.
 * O MAPA DE PAPEL do mestre soma `map.given`, só com o tipo; jogador antigo o
 * ignora no `default`.
 *
 * O ABALO POR DISTÂNCIA é aditivo pelo mesmo critério: `abalo` (mestre ->
 * jogador) leva o texto da FAIXA daquele jogador, um id, a hora, `forte` (está
 * na cena da origem: o aparelho vibra) e, só nesse caso, `seta` — o rumo de 8
 * pontas visto da ficha dele. Nunca o ponto de origem, o id ou o nome de cena,
 * nem o texto de outra faixa. Jogador antigo cai no `default` e ignora.
 *
 * A FECHADURA COM SEGREDO é aditiva pelo mesmo critério: `pin.answer` (jogador
 * -> mestre, o id do pino e a tentativa) e `pin.answer.result` (só abriu ou
 * não). A resposta certa nunca viaja: o recorte leva `Pin.fechadura` (forma e,
 * nos volantes, casas), nunca `Pin.segredo`. Mestre antigo responde `error invalid_message`;
 * jogador antigo ignora o resultado.
 *
 * O BILHETE NO LUGAR é aditivo pelo mesmo critério: `mark.place` (jogador ->
 * mestre, o ponto e o bilhete ou a seta) e `mark.place.result` (ficou ou não).
 * A marca em si viaja no `map.marcas` do snapshot, já recortada pela névoa e
 * sem autor nem hora. Mestre antigo responde `error invalid_message`; jogador
 * antigo ignora o resultado e o campo novo do mapa.
 *
 * AGIR SOBRE UMA FICHA é aditivo pelo mesmo critério: `token.action` (jogador
 * -> mestre) e, na volta e só a quem pediu, `token.action.rejected` (o host
 * recusou antes de perguntar ao mestre) e `token.action.answer` (o mestre
 * aceitou ou recusou, com o texto opcional que ele escreveu só para aquele
 * jogador em `reply`). A volta leva só o `reqId` do jogador e esse texto:
 * nunca nome de ficha, de cena ou posição. Mestre antigo responde
 * `error invalid_message`; jogador antigo ignora as duas (e o `reply`).
 *
 * ENCONTRO MARCADO é aditivo pelo mesmo critério. Do jogador: `wait.set`
 * (quantos minutos, e o colega e o lugar que ele digitou) e `wait.clear`. Do
 * mestre, SÓ a quem espera: `wait.state` (a espera dele, ou `null`) e
 * `wait.ended` (o colega apareceu no recorte dele, o prazo venceu, ou ele saiu
 * da cena — nunca o nome da cena nem onde o colega estava). E `waiting` no
 * snapshot: ids das fichas DO RECORTE cujo dono espera — a marca, sem o "quem"
 * nem o "onde". Mestre antigo responde `error invalid_message`; jogador antigo
 * ignora as três.
 *
 * VOLTO JÁ é aditivo pelo mesmo critério: `away` nos dois sentidos. Do jogador,
 * `away: true` (saí da mesa por um instante) ou `false` (voltei); do mestre, a
 * confirmação — e, na retomada de quem saiu, o aviso que vem ANTES do mapa.
 * `travelPending` diz só que o pedido de passagem DELE ainda espera o mestre:
 * nada de pino, cena ou nome. Mestre antigo responde `error invalid_message`
 * (o jogador só não fica fora); jogador antigo ignora a confirmação.
 * A COLEÇÃO DE PISTAS é aditiva pelo mesmo critério: `colecoes` (mestre ->
 * jogador) leva, por coleção, o nome, o total e as peças que AQUELE jogador
 * tem (o número e o id da pista do caderno). Nunca a cena, o pino ou a posição
 * de peça nenhuma, e `inteira` (a frase) só com todas juntas. O recorte nunca
 * leva `Pin.colecao`. Jogador antigo cai no `default` e ignora.
 *
 * O CAMINHO DA RÉGUA é aditivo pelo mesmo critério: `route.show` (jogador ->
 * mestre: o traço medido e o nome do colega), e na volta `route.shown` (ao
 * colega, com `from` + `color`, sem os pontos de zona oculta e sala secreta) e
 * `route.show.result` (a quem mediu). A lista de colegas é a mesma
 * `clue.peers`. Mestre antigo responde `error invalid_message`; jogador antigo
 * ignora as duas.
 *
 * A LOJA COM PREÇOS é aditiva pelo mesmo critério: `pin.buy` (jogador ->
 * mestre, o id do pino e o da mercadoria) e, na volta, `pin.buy.rejected` e
 * `pin.buy.answer` (vendido, com o nome; ou não). A mercadoria viaja no
 * `Pin.loja` do snapshot, já recortada pela névoa. Nem o pedido nem a
 * resposta levam nome ou id de cena. Mestre antigo responde `error
 * invalid_message`; jogador antigo ignora a resposta e o campo novo.
 * 27/12/2026 (o balcão da loja, `protocoloDoBalcao.ts`), tudo aditivo: `pin.buy.pedido` (o id do toque) e `Pin.balcao` (só se há quem
 * atenda); jogador -> mestre `balcao.falar` e `balcao.vender`; na volta `balcao.conversa`, só a quem falou.
 *
 * TRANCAR PORTA OU PASSAGEM é aditivo pelo mesmo critério: `door.bar` e
 * `pin.bar` (jogador -> mestre). Na volta, a recusa da porta é o
 * `door.toggle.rejected` de sempre, e o resultado chega no recorte
 * (`DoorState.ferrolhoDoMeuLado`, `Pin.barradaDaqui`), só a quem está do lado
 * de quem trancou. A única mensagem nova de volta é `pin.travel.pending`: a
 * passagem livre barrada do outro lado virou pedido ao mestre, e quem tentou
 * passar lê "Aguardando o mestre…" (sem nome nem motivo). Jogador antigo a
 * ignora. Mestre antigo responde `error invalid_message`.
 *
 * `pin.show` (mestre -> jogador) é o "MOSTRAR AGORA A…", aditivo pelo mesmo
 * critério: jogador antigo ignora. Leva só o cartão (`PinCard`), nunca a
 * posição do pino nem o destino, e só para o jogador escolhido.
 *
 * ESPIAR PELA PASSAGEM é aditivo pelo mesmo critério: `pin.peek` (jogador ->
 * mestre, só o id do pino) e, na volta e só a quem pediu, `pin.peek.view` (o
 * recorte do outro lado, relativo ao pino par, e quanto tempo mostrar) ou
 * `pin.peek.rejected` (motivo genérico). Nenhuma delas leva nome ou id de cena,
 * de mapa, do pino par ou de ficha de lá (`lib/espiar.ts`). Mestre antigo
 * responde `error invalid_message`; jogador antigo ignora as duas.
 *
 * MOEDAS E TROCA ENTRE FICHAS, aditivas pelo mesmo critério: `coins.give`,
 * `trade.answer` e `trade.counter` (jogador -> mestre) e, na volta,
 * `coins.give.rejected`, `trade.offer` e `trade.closed`, sempre só à conexão
 * do jogador envolvido. A bolsa viaja no token do PRÓPRIO jogador
 * (`Token.moedas`); a de outro nunca sai (`lib/fogFilter.ts`). A oferta leva
 * o nome que o mestre escreveu e o que ESTE jogador carrega — nunca cena.
 *
 * O MINIGAME DE DANÇA é aditivo pelo mesmo critério (`protocoloDaDanca.ts`):
 * o convite só aos escolhidos, os toques de cada um só aos OUTROS que dançam,
 * e a consequência e a porta ligada nunca saem do mestre.
 *
 * O MINIGAME DE PESCA também (`protocoloDaPesca.ts`): o convite só a quem
 * entra (o chamado pelo mestre, ou quem pediu de perto do pino), e o que cada
 * um faz na água vai só ao mestre. O MINIGAME DE TIRO segue o mesmo caminho
 * (`protocoloDoTiro.ts`), com as tentativas contadas no host.
 *
 * O CRONÔMETRO (contagem regressiva, plano das mecânicas novas, seção 5) é
 * aditivo pelo mesmo critério (`protocoloDoCronometro.ts`): `cronometro`
 * (mestre -> jogador) leva a lista inteira do que ESTE jogador vê (até 3, só
 * a cena dele ou os marcados para todas), a cada mudança e a cada 10 s. A
 * página conta sozinha a partir do recebimento. Nunca viajam a cena, as ações
 * ao zerar, o estado do mundo nem o "Segurar": no zero, só a frase (se o mestre
 * ligou), e o tremor pelo `abalo` de sempre. Jogador antigo ignora o tipo.
 * 15/12/2026 (conselho, volta 4): com a frase, o tremor vem no próprio item
 * (`treme: true`, só depois do zero e junto da frase) e a página treme o mapa,
 * sem o recado "Tudo treme!"; sem frase, segue pelo `abalo`. Campo opcional e
 * tolerante: a página antiga o ignora e vê só a frase.
 * 15/12/2026 (CANHÃO QUE ATIRA, ideia 18): `canhao.tiro` (`protocoloDoCanhao.ts`), um por tiro e por
 * jogadora, já cortado pela luz dela: a boca só se ela vê o canhão, a faixa só nos pedaços à vista, a queda
 * fora da luz não viaja e o tremor vai sem ponto. Jogador antigo ignora o tipo.
 *
 * 16/12/2026 (O MUNDO QUE MUDA, ideia 8): `objeto.acionar` (`protocoloDoObjeto.ts`), o jogador puxa a alavanca de
 * parede, gira a roda de válvula ou o disjuntor encostado. A resposta é a da alavanca (`pin.lever.answer` ou
 * `pin.lever.rejected`), igual para todo objeto desses, ligado ou não. Mestre antigo responde `error invalid_message`.
 *
 * 16/12/2026 (O MUNDO QUE MUDA, volta 2): `notes.recolher` (mestre -> jogador, `ids`), o Desfazer do mestre tira da
 * tela e do caderno o recado da mudança (o `scene.note` de quem viu ou ouviu). Página antiga ignora: o recado fica.
 *
 * 19/12/2026 (A AUTOMAÇÃO DOS ACIONÁVEIS, fatia e): `pin.lever.rejected` ganha `frase` opcional, só na `stuck` do
 * acionável emperrado com a frase ligada pelo mestre ("A válvula não gira: falta a engrenagem."), só a quem tocou.
 * O resto do toque usa as mensagens de sempre (`objeto.acionar`, `pin.lever`): o resultado chega pelo recorte e pelo
 * recado. Página antiga ignora o campo e lê "A alavanca não se move".
 *
 * 22/12/2026 (goal "passar o Foundry", passo 2; o mapa inteiro em `docs/planos/goal-2026-12-22/CONTRATO.md`, seção 3),
 * tudo aditivo: página antiga ignora o tipo que não conhece, mestre antigo recusa o pedido (`error invalid_message`).
 * Mestre -> jogador: `fundo.pedacos` (`protocoloDoFundo.ts`, os pedaços da imagem importada que ela já conhece, nunca o
 * endereço dela, com `forca` opcional: sem casa nenhuma e com `forca`, só ela mudou; sem as duas, apagar), `tela.puxar` (`protocoloDaPuxada.ts`, só o ponto e quantas casas), `sussurro.msg|historia|resultado`
 * (`protocoloDoSussurro.ts`, só às duas pontas) e `campanha.pagina|pagina.recolhida|cartas|cartas.recusa|data`
 * (`campanha/protocoloDaCampanha.ts`, já recortadas para ela).
 * Jogador -> mestre: `token.jeito` (`protocoloDoJeito.ts`, a dona troca o jeito de andar da própria ficha), `dice.rolar`
 * (`protocoloDosDados.ts`, vários dados juntos ou só para o mestre; o `dice.roll` segue para o pedido simples),
 * `sussurro.enviar` e `campanha.cartas.pedir` (este fora da `PlayerMessage`: a ponte o pega pelo prefixo `campanha.`).
 * Campos novos: `ping.n`, `ping.ms` e `pong.n` (a ida e volta, só para a tela do mestre); `mais` e `soMestre` na rolagem;
 * `npc` na linha do chat, só com `fromMaster`; `visual` no efeito `golpe`; `poupadas` na mira e nos pedidos de habilidade e
 * de item; `aDedo` dentro das formas de área; `luz.passagem` e `luz.horaSolar` na vista. O resto (sombras, bordas, copas,
 * áreas presas, molduras) vai dentro do mapa, pelo recorte.
 *
 * 22/12/2026 (o convite dos minijogos numa regra só, `regras/convite/`), tudo aditivo. Jogador -> mestre: `danca.desistir` e
 * `tiro.desistir` (só a `sessao`; o "Agora não" e a tela fechada no meio); mestre antigo recusa (`error invalid_message`)
 * e segue achando que ela está lá. Campos do convite: `pronto` (dança, fogo, bolha e alavanca), só no repetido da volta e só
 * se o mestre a tem pronta; `chamada` (pesca e tiro), da segunda chamada em diante na mesma sessão. Página antiga ignora os dois.
 *
 * 23/12/2026 (a mesa de alquimia, `protocoloDaAlquimia.ts`), tudo aditivo. Mestre -> jogador: `alquimia.mesa`, `alquimia.preparo`,
 * `alquimia.frasco` e `alquimia.recusado`, só a quem abriu a mesa. Jogador -> mestre: `alquimia.pedir`, `alquimia.preparar`,
 * `alquimia.fim` e `alquimia.sair`. Página antiga ignora; mestre antigo recusa (`error invalid_message`) e nada se gasta.
 *
 * 23/12/2026 (imagem no chat, `protocoloDaImagemDoChat.ts`), tudo aditivo. Campo novo na linha do chat e do sussurro: `imagem`
 * (duas referências da mídia e as medidas); a página antiga o ignora e lê o `text`, que nunca vem vazio. Mestre -> jogador:
 * `chat.imagem.chave|falta|resultado` e `sussurro.apagado`. Jogador -> mestre, fora da `PlayerMessage` (a ponte os pega pelo
 * prefixo `chat.imagem.`): `chat.imagem.comeco|pedaco|desistir`. A página só oferece a imagem depois de receber a `chave`.
 *
 * 23/12/2026 (a pedra e a lanterna da Furtividade, `protocoloDaFurtividade.ts`), tudo aditivo. Campos novos em `vida.fu`, só
 * da ficha dela: `pd` (até onde joga e a espera), `la` (a lanterna apagada ou acesa) e `t` (qual ficha); ausente = o botão
 * não aparece. Jogador -> mestre: `furtiva.pedra` e `furtiva.lanterna`. Mestre -> jogador, só a quem jogou:
 * `furtiva.pedraFoi` e `furtiva.pedraNao`. Página antiga ignora; o mestre antigo não manda os campos, e a nova não pede.
 *
 * 25/12/2026 (a mistura livre, `protocoloDaAlquimia.ts` e `protocoloDaMisturaLivre.ts`), tudo aditivo. A `alquimia.mesa` com
 * `caderno` é a mesa Livre; `alquimia.preparar` e `alquimia.preparo` levam `mistura` no lugar de `receita`, e o `alquimia.frasco`,
 * `livre`. Mensagem nova, mestre -> jogador: `alquimia.caderno`. Página antiga mostra as receitas prontas, que a mesa Livre aceita.
 * No `alquimia.caderno` sem `sessao`, o caderno de quem está longe da mesa: a página que não o conhece assim o ignora.
 *
 * 26/12/2026 (o cassino, `protocoloDoCassino.ts`), tudo aditivo. Mestre -> jogador: `cassino.maquina`, `cassino.giro`,
 * `cassino.conta` e `cassino.recusado`, só a quem abriu a peça, e `cassino.festa` a quem vê o objeto. Jogador -> mestre:
 * `cassino.pedir`, `cassino.girar`, `cassino.comprar`, `cassino.vender`, `cassino.pilha`, `cassino.voltar` e `cassino.sair`. Página antiga
 * ignora; mestre antigo recusa (`error invalid_message`) e nenhuma ficha se gasta.
 *
 * 27/12/2026 (o keno, `protocoloDoKeno.ts`), tudo aditivo. O painel abre pela `cassino.maquina`, com `peca` 'keno' e o campo novo
 * `dourada`. Mestre -> jogador, só a quem o abriu: `keno.mesa` e `keno.sorteio`. Jogador -> mestre: `keno.apostar`, `keno.tirar` e
 * `keno.vi`. A página antiga não conhece a peça e não a abre; o mestre antigo nunca a manda.
 *
 * 28/12/2026 (o bingo, `protocoloDoBingo.ts`), tudo aditivo. O globo abre pela `cassino.maquina`, com `peca` 'bingo' e o campo novo
 * `deGraca`. Mestre -> jogador, só a quem o abriu: `bingo.mesa`, a foto inteira da rodada. Jogador -> mestre: `bingo.cartelas` e
 * `bingo.gritar`. Recusa nova em `cassino.recusado`: `rodada`. A página antiga não conhece a peça e não a abre.
 *
 * 28/12/2026 (o pachinko, `protocoloDoPachinko.ts`), tudo aditivo. A máquina abre pela `cassino.maquina`, com `peca` 'pachinko'.
 * Mestre -> jogador, só a quem a abriu: `pachinko.mesa` (a foto), `pachinko.trecho` (a semente, a soma e `festaEspera`) e
 * `pachinko.pago`. Jogador -> mestre: `pachinko.andar` (a força) e `pachinko.ver`. A página antiga não conhece a peça e não a abre.
 *
 * 25/12/2026 (a jogadora no canhão, `protocoloDoCanhao.ts`), tudo aditivo. Campo novo na peça do recorte:
 * `canhaoNaTela` (só o canhão do grupo ligado); ausente = um objeto comum. Jogador -> mestre: `canhao.pegar`,
 * `canhao.atirar` e `canhao.largar`. Mestre -> jogador, só a quem usa: `canhao.naMao`, `canhao.nao`, `canhao.foi` e
 * `canhao.largou`; e, depois da decisão do mestre, `canhao.resultado` com os nomes que ela viu serem pegos. Página
 * antiga ignora; o mestre antigo não manda a marca, e a nova não oferece o canhão. No `canhao.nao`, três recusas da
 * batalha (`foraDaBatalha`, `semAcao` e `semAgir`), que a página antiga ignora; no `canhao.tiro`, a `boca` (a ponta do cano no
 * desenho), só junto da `origem`; ausente = a `origem`. No `canhao.naMao`, `esperaS` (quanto falta da recarga, que é da peça;
 * ausente = 0) e `municao` (o item que cada tiro gasta e quantos a ficha DELA tem; ausente = não gasta). Recusa nova:
 * `municao`. A página antiga ignora os três, e o mestre continua conferindo. A força do som, do aviso e da fumaça vai em
 * `efeitos` (no `canhao.tiro`) e em `som` (no `canhao.naMao`), só a que não é 1; ausente = 1. Mensagem nova, `canhao.tremor`
 * (só a força): quem não vê nada do tiro deixa de receber o `canhao.tiro` e a recebe na queda; a página antiga não treme.
 *
 * 26/12/2026 (a narração na tela, `protocoloDaNarracao.ts`), tudo aditivo. Campo novo na linha do chat e do sussurro:
 * `narrador`, só na do mestre; a página antiga a mostra como do Mestre. Campo novo no envelope de `chat.msg` e `sussurro.msg`:
 * `tela` (letra, tempo e som, em %), que faz a frase subir; nunca vai em `chat.history` nem em `sussurro.historia`. Jogador ->
 * mestre: `narracao.subiu` (só o `id`), quando ela aparece. Página antiga não sobe nem responde; o mestre antigo não manda `tela`.
 *
 * 26/12/2026 (o que se colhe do objeto, `protocoloDaColheita.ts`), tudo aditivo. Campo novo na peça do recorte: `colheNaTela`
 * (o mestre pôs algo na lista); ausente = um objeto comum. Jogador -> mestre: `colheita.abrir` e `colheita.colher` (com
 * `linha`, um item só). Mestre -> jogador, só a quem está encostada e pediu: `colheita.vista` (a lista, sem o nome do que é
 * desconhecido; com `levou`, o que entrou na mochila) e `colheita.recusado`. Página antiga ignora; o mestre antigo não manda
 * a marca, e a nova não pede.
 *
 * 26/12/2026 (a grade, a jaula e o portão, `protocoloDaPassagem.ts`), tudo aditivo. Campo novo na peça do recorte: `passagemNaTela`
 * (a peça abre e fecha; `toca` = com a mão dela; o tempo e o som), sem a tranca nem a chave. Jogador -> mestre: `passagem.mover`
 * (com `abrir`). Mestre -> jogador, só a quem tentou: `passagem.recusado`. Página antiga vê a peça trocar de desenho, sem o
 * movimento; o mestre antigo não manda a marca, e a nova não pede.
 *
 * 29/12/2026 (o quadro de investigação, o extintor e o pórtico com metal, `protocoloDasPecasDeUso.ts`), tudo aditivo. Campos novos
 * na peça do recorte: `quadroNaTela` e `extintorNaTela`, só "dá para usar". Jogador -> mestre: `quadro.olhar`, `quadro.fechar`,
 * `quadro.prender` (com `texto`), `quadro.tirar` (com `itemId`) e `extintor.usar`. Mestre -> jogador: `quadro.vista` (montada para
 * quem olha), `quadro.recusado`, `quadro.novidade` (sem dizer quantas nem o quê), `extintor.resposta` e `detector.apitou`. No mesmo
 * dia, `objeto.jogo` ganhou as telas `gaveta` e `armario`. Página antiga ignora; o mestre antigo não manda as marcas, e a nova não pede.
 *
 * 26/12/2026 (o volante dos veículos, `protocoloDoVolante.ts`), tudo aditivo. Jogador -> mestre: `volante.dirigir`,
 * `volante.pedir`, `volante.passar` (com `para`), `volante.responder` (com `pedidoId` e `aceita`) e `volante.largar`. Mestre ->
 * jogador, só a quem está a bordo ou dentro do veículo: `volante.estado` (quem dirige e o que ela pode fazer; `null` = saiu
 * dele) e `volante.nao` (por que não). Página antiga ignora e continua subindo e descendo; o mestre antigo não manda o
 * estado, e a nova não oferece o volante.
 *
 * 30/12/2026 (a loja, `protocoloDaLoja.ts`), tudo aditivo. O recorte ganha `Pin.vitrineNaTela`. Jogador -> mestre: `loja.entrar`, `loja.sair` e
 * `loja.fazer` (com `pedido` e a `acao`). Mestre -> jogador, só a quem está na loja: `loja.vitrine`, `loja.mesa`, `loja.selo`, `loja.fechou` e
 * `loja.nao`. Página antiga ignora e compra pelo cartão; o mestre antigo não manda a marca, e a nova mostra o cartão de antes.
 *
 * 31/12/2026 (as regras da casa), tudo aditivo. Jogador -> mestre, dentro de `loja.fazer`: `pagar` pode levar `fiado`, e nascem `pagarFiado`,
 * `presentear`, `encomendar`, `sinal`, `desistir`, `retirar`, `testar`, `disputar` e `lance` (com o `leilao` que ela via). Mestre -> jogador: `loja.leilao` (a peça no martelo, a
 * quem vê a loja no mapa; `null` = não há mais) e, em `loja.mesa`, `amizade`, `fiado`, `encomendas`, `disputada`, `porLance` e `completa`, cada um só
 * com a regra ligada e só sobre quem lê; a coisa que a loja só aceita de presente leva `presente`. Página antiga ignora; o mestre antigo não manda, e a nova não mostra os botões.
 *
 * 26/12/2026 (o arrasto de quem dirige), tudo aditivo. `token.move` leva `trilha` (por onde o carro andou na mão dela, até
 * `POSES_DA_TRILHA_MAX` poses `[x, y, giro]`), `token.move.accepted` leva `rumo` (para onde ele ficou olhando) e a ficha de
 * quem dirige, `aBordo.soNaAgua`. O mestre antigo ignora a trilha e anda em linha reta; a página antiga não a manda.
 *
 * 27/12/2026 (o veículo de disco na mão), aditivo. A ficha de quem dirige um veículo de disco leva `aBordo.leva`: os ids das
 * fichas que andam com ela, só entre as que já estão no recorte dela. Sem o campo (mestre antigo), o veículo vem depois de
 * soltar, como era; a página antiga o ignora.
 *
 * 27/12/2026 (o veículo que para antes), aditivo. `token.move.accepted` leva `parou`, um motivo de `TokenMoveRejection`, quando
 * o arrasto de quem dirige parou antes de onde ela soltou. O que ela não vê responde `wall`. Página antiga ignora.
 *
 * 27/12/2026 (a mesa reaberta), aditivo. `welcome` leva `mesa`, outra a cada vez que o mestre abre a sala: a página larga os
 * minijogos da mesa de antes. Página antiga ignora; sem o campo (mestre antigo), a tela fica como era.
 *
 * 27/12/2026 (o caminho do veículo de disco), aditivo. `token.move.trilha` vai também no arrasto dele, com o giro em 0: o mestre
 * só a desenha, e o passo continua reto. O mestre antigo a ignora; sem ela, ele desliza em linha reta.
 *
 * 27/12/2026 (o eco do mecanismo, `protocoloDoEco.ts`), tudo aditivo. Mestre -> jogador: `eco.lugar` (os vãos do que ela viu se
 * mexer e a força do efeito). Campos novos: `noise` leva `oQue` (a frase no lugar de "Um ruído") e `som`; `pin.lever.answer`
 * leva `frase`, só a quem puxou. A página antiga ignora o tipo e os campos: lê "Um ruído a leste" e "Você puxou a alavanca".
 *
 * 27/12/2026 (os marcados da mira), aditivo. `batalha.mira` leva `alvos`, as fichas que a jogadora marcou, até `ALVOS_MAX`: o
 * mestre pinta de vermelho a casa delas no mapa dele. Não vão em `batalha.miraNaMesa`: os outros jogadores seguem sem saber
 * quem ela mira. O mestre antigo os ignora; a página antiga não os manda, e o mestre vê só as casas, como era.
 *
 * 27/12/2026 (o fundo que corre, `protocoloDaViagem.ts`), aditivo. Mestre -> jogador: `fundo.viagem`, só a quem está dentro de
 * um veículo que anda (vazia = parou). `vista.predio` leva `fora.vida`, a força do fundo que se mexe. A página antiga ignora os
 * dois e vê o fundo parado.
 *
 * 27/12/2026 (o prédio por fora), aditivo. No mapa recortado, a sala com o telhado leva `room.predio` e o mapa leva `predios`
 * (`lib/nevoa/predioParaJogador.ts`). A página antiga ignora os dois e desenha só o telhado, como era.
 *
 * 28/12/2026 (o trem de carga, `protocoloDoTrem.ts`), tudo aditivo. Mestre -> jogador: `trem.vista` (só os vagões que ela vê),
 * `trem.apito` e `trem.recusa`. Jogador -> mestre: `trem.subir` e `trem.descer`. `token.move.rejected` ganha o motivo `no_trem`: a
 * página antiga desfaz o passo sem frase. Ela ignora os tipos novos e segue sem ver o trem.
 *
 * 28/12/2026 (o avistamento, `protocoloDoAvistamento.ts`), aditivo. Mestre -> jogador: `ficha.semMarca`, antes da tela, com as
 * fichas que saem dela sem deixar o contorno "há 2 s". A página antiga o ignora e desenha o contorno, como era.
 *
 * 28/12/2026 (mostrar uma imagem, `regras/imagemDoChat.ts`), aditivo. `chat.msg` e `sussurro.msg` levam `abrir`, só na linha do
 * mestre com imagem e só ao vivo: a página a abre grande na hora. A antiga ignora o campo, e a imagem fica na conversa.
 *
 * 28/12/2026 (o aviso do trem), aditivo. Mestre -> jogador: `trem.aviso`, só a quem está no trilho com o trem chegando (de que lado,
 * a força do tremor e a do apito). `trem.vista` vai também à tela da mesa. A página antiga ignora o aviso; a TV antiga, os vagões.
 *
 * 28/12/2026 (o metrô e as estações), aditivo. No mapa recortado, `estacoesVistas` traz os pedaços de plataforma e as placas que ela
 * conhece. O vagão do metrô de portas abertas leva um oitavo número em `trem.vista`. `trem.recusa` ganha `portas` e
 * `token.move.rejected`, `trem_portas`. A página antiga vê os vagões sem portas nem plataforma, não desenha os carros do metrô, que não
 * conhece, e desfaz o passo sem frase. O mapa de dentro do metrô: mestre -> jogador, `trem.dentro`, só a quem está lá; `trem.recusa`
 * ganha `a_bordo`. A página antiga entra e vê os vagões como uma cena qualquer, sem o botão de sair: o mestre a tira.
 *
 * 29/12/2026 (o trem visto do alto), aditivo. Mestre -> jogador: `trem.abaixo`, na forma de `trem.vista`, com os vagões que ela vê passar
 * no piso de baixo (`snapshot.alto`). A página antiga ignora o tipo e segue vendo só os trilhos.
 *
 * 29/12/2026 (a ficha recusada pelo Lobby, `protocolo/fichaRecusada.ts`), aditivo. Mestre -> jogador: `pin.take.rejected`,
 * `pin.buy.rejected`, `item.give.rejected`, `coins.give.rejected`, `trade.closed`, `balcao.conversa`, `colheita.recusado`,
 * `alquimia.recusado` e `documento.conteudo` levam `fichaRecusada`. A página antiga ignora o campo e lê o motivo de sempre; no papel,
 * só não lê que ficou guardado. `canhao.nao` e o `seu` de `danca.desfecho` levam o mesmo campo; o `danca.fim` repetido de quem espera
 * o prêmio o tenta de novo. Na dança, a página antiga lê o resultado sem o prêmio e sem o botão.
 *
 * 29/12/2026 (a abertura lembrada, `protocoloDaVista.ts`), aditivo. Em `vista.predio`, a abertura leva `lembrada` quando a jogadora a vê
 * de longe da beira: é a última vista que ela teve dali. A página antiga a desenha sem escurecer.
 *
 * 30/12/2026 (o jeito do veículo na mão), aditivo. A ficha de quem dirige leva `aBordo.movimento` (`jeito` e `altura` do veículo):
 * a tela dela sabe que o bote nada, e a água debaixo da ponte não o prende. Sem o campo (mestre antigo), fica como era; a
 * página antiga o ignora.
 *
 * 31/12/2026 (os pinos novos, `protocoloDosPinos.ts`), aditivo. No mapa recortado, o pino novo leva `estilo` e `naMesa` (como ELA está com
 * ele), e `fiosVistos` traz os caminhos que ela já percorreu. Jogador -> mestre: `pino.tocar`, `pino.notar`, `pino.resolver` e `pino.guardar`;
 * mestre -> jogador: `pino.acontece`, só a quem a frase alcança. A página antiga desenha o pino pelo tipo de sempre, e o `clue.read` dela conta
 * como toque.
 *
 * 31/12/2026 (os nomes da cidade), aditivo. Campo novo no mapa do recorte: `nomesVistos`, o nome de bairro, rua e praça que o mestre contou, no
 * pedaço que ela conhece. A página antiga o ignora e fica sem o nome.
 *
 * 31/12/2026 (a atmosfera), tudo aditivo. Mestre -> jogador: `raio` (`protocoloDoRaio.ts`), com o lugar só a quem o vê. Campo novo no mapa do
 * recorte: `atmosferaNaTela`, só os números que a tela desenha, e `atmosferaSeca`, onde ela não entra por ser sala só de paredes, nas casas que a
 * jogadora conhece. A página antiga ignora os três: a cena fica como era sem atmosfera.
 *
 * 31/12/2026 (o elevador na mão da jogadora, `protocoloDasPecasDeUso.ts`), aditivo. Em `plataformasVistas`, a que ela pode usar leva `chama`,
 * as paradas, só com a ficha encostada. Jogador -> mestre: `plataforma.ir`. O pedido que não vale morre calado, como o da escada. A página
 * antiga ignora o campo e segue sem o botão.
 *
 * 31/12/2026 (as animações de lugar), aditivo. O `cenario` do pino pode levar `lugar`, com a animação já escolhida pelo nome; em `pino.acontece`, o
 * cartão do pino que ela não tem na tela leva o mesmo `cenario`, e a tela da mesa recebe a cena sem o texto. A página antiga ignora `lugar` e toca a
 * moldura no "!"; nos outros pinos, abre o cartão como sempre.
 *
 * 31/12/2026 (o mapa do mundo, `protocoloDoMundo.ts`), aditivo. Mestre -> jogador: `mundo.folha`, a folha já cortada no que o grupo conhece. O
 * recorte daquela cena vai como papel vazio, só com as fichas: é o que a página antiga mostra.
 *
 * 01/01/2027 (consultar o mapa do mundo de outra cena), aditivo. Mestre -> jogador: `mundo.consulta`, a mesma folha para quem joga em outra cena, só
 * com a chave do mestre ligada. A página antiga ignora o tipo e fica sem o botão.
 * Nas duas, `veiculo` (opcional) é o desenho de quem leva o grupo, sem nome nem id. A página antiga o ignora e mostra a bandeira.
 */
export const PROTOCOL_VERSION = 1
