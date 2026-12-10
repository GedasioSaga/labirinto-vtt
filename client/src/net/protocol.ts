import type { CarriedItem, CondicaoPropria, HazardKind, MapData, MarcaRumo, PinCard, RegionPoint } from '../types/map'
import { cleanItemName } from '../lib/items'
import { lerCatalogoDeCondicoes } from '../lib/condicoesProprias'
import { condicaoParaOJogador } from '../lib/condicoes/paraOJogador'
import { isCoinAmount, TRADE_FROM_MAX_LENGTH, TRADE_ITEMS_MAX } from '../lib/troca'
import type { PlayerHazard } from '../lib/hazards'
import type { CaminhosDaBatalha } from '../lib/batalha/caminhoAndado'
import type { PlayerAreaTrigger } from '../lib/areaTriggers'
import type { LuzDoJogador } from '../lib/periodo'
import { isMarcaRumo, MARCA_TEXTO_MAX, normalizarTextoDaMarca } from '../lib/marcas'
import type { ExploredWire } from '../lib/exploration'
import type { TokenMoveLanding, TokenMoveRejection } from '../lib/moveValidation'
import type { MotivoDaCaminhada } from '../lib/cliqueParaAndar'
import { LASER_MAX_POINTS_PER_MESSAGE } from '../lib/laser'
import { isPinIcon, isPlayerSafePinImage } from '../lib/pins'
import { isTokenPhotoData } from '../lib/tokenPhoto'
import { ehIdDeAudio } from '../lib/midia'
import { ehVideoDoYoutube, type VideoDoYoutube } from '../lib/sons/biblioteca'
import { ROOM_TEXT_MAX_LENGTH } from '../lib/roomText'
import { CLUEBOOK_MAX_CLUES, CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH } from '../lib/clues'
import { isPointActionKind, isPointActionRejection, type PointActionAnswer, type PointActionKind, type PointActionRejection } from '../lib/pointActions'
import { isLetterVia, LETTER_TEXT_MAX_LENGTH, type LetterVia } from '../lib/correio'
import { CHAT_HISTORY_MAX, CHAT_TEXT_MAX_LENGTH, cleanChatText, cleanPlayerName, isChatChannel, type ChatChannel } from '../lib/chat'
import { APARELHO_TOKEN_PADRAO, pinValido, rotuloDoAparelho } from '../lib/contasDosJogadores'
import { MAX_DESTINATION_MARKS, SIGNAL_COLOR_PATTERN, type DestinationMark } from '../lib/signals'
import { MASTER_ROLLER_NAME, parseDiceRequest, type DiceRequest, type DiceRollEntry } from '../lib/dice'
import { isNoiseDirection, type NoiseDirection } from '../lib/noise'
import type { ViewPatch } from './viewPatch'
import { parsePersonalNoteList, type PersonalNote } from '../lib/minhasNotas'
import type { OlharDaVisao, OwnTokenElsewhere, RoofPeek } from '../lib/fogFilter'
import type { TerrenoAlto } from '../lib/terrenoAlto'
import { ABALO_SETAS, type AbaloSeta } from '../lib/abalo'
import { LOCK_ANSWER_MAX_LENGTH } from '../lib/pinLock'
import { COLECAO_MAX_PARTES, COLECAO_NOME_MAX_LENGTH, COLECOES_MAX, type ColecaoPeca, type ColecaoProgresso } from '../lib/colecao'

import { isTokenAction, isTokenActionRejection, TOKEN_ACTION_REPLY_MAX_LENGTH, TOKEN_ACTION_TEXT_MAX_LENGTH, type TokenAction, type TokenActionRejection } from '../lib/tokenActions'
import { ESPERA_ONDE_MAX_LENGTH, isFimDaEsperaMotivo, isWaitMinutes, type FimDaEspera, type MinhaEspera } from '../lib/encontroMarcado'
import { ESPIAR_DURACAO_MAX_MS, parseEspiada, type Espiada } from '../lib/espiar'
import {
  parsePersonagemCriar,
  parsePersonagemAjustar,
  parsePersonagemEditar,
  parsePersonagemImagem,
  type PersonagemHostMessage,
  type PersonagemPlayerMessage,
} from './protocoloDoPersonagem'
import { parseLivroPedir, type LivroHostMessage, type LivroPlayerMessage } from './protocoloDoLivro'
import { parseDancaPlayerMessage, type DancaHostMessage, type DancaPlayerMessage } from './protocoloDaDanca'
import { parsePescaPlayerMessage, type PescaHostMessage, type PescaPlayerMessage } from './protocoloDaPesca'
import { parseObjetoPlayerMessage, type ObjetoHostMessage, type ObjetoPlayerMessage } from './protocoloDoObjeto'
import { parsePuzzlePlayerMessage, type PuzzleHostMessage, type PuzzlePlayerMessage } from './protocoloDoPuzzle'
import { parseDocumentoPlayerMessage, type DocumentoHostMessage, type DocumentoPlayerMessage } from './protocoloDoDocumento'
import { parseFogoPlayerMessage, type FogoHostMessage, type FogoPlayerMessage } from './protocoloDoFogo'
import { parseBolhaPlayerMessage, type BolhaHostMessage, type BolhaPlayerMessage } from './protocoloDaBolha'
import { parseAlavancaPlayerMessage, type AlavancaHostMessage, type AlavancaPlayerMessage } from './protocoloDaAlavanca'
import { parseTiroPlayerMessage, type TiroHostMessage, type TiroPlayerMessage } from './protocoloDoTiro'
import { parseJogoDeMesaPlayerMessage, type JogoDeMesaHostMessage, type JogoDeMesaPlayerMessage } from './protocoloDoJogoDeMesa'
import { parseMedidaCompartilhar, type MedidaCompartilharMessage } from './protocoloDaMedida'
import {
  parseBatalhaAgir,
  parseBatalhaArmas,
  parseBatalhaDano,
  parseBatalhaDesfazer,
  parseBatalhaEvoluir,
  parseBatalhaAjustar,
  parseBatalhaContador,
  parseBatalhaCompanions,
  parseBatalhaAjuda,
  parseBatalhaMira,
  parseBatalhaInvocar,
  parseBatalhaMarcar,
  parseBatalhaPassar,
  parseBatalhaPassiva,
  parseBatalhaReagir,
  parseBatalhaRecarregar,
  parseBatalhaZerarCarga,
  type BatalhaAcaoPlayerMessage,
  type BatalhaHostMessage,
  type BatalhaMiraMessage,
  type BatalhaPlayerMessage,
} from './protocoloDaBatalha'
import { parseBatalhaDBTPlayerMessage, type BatalhaDBTHostMessage, type BatalhaDBTPlayerMessage } from './protocoloDaBatalhaDBT'

export type { OwnTokenElsewhere }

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
 */
export const PROTOCOL_VERSION = 1

/** MAPA POR ANDARES: um andar onde o jogador não está agora, como ele o lembra. */
export interface FloorMemoryWire {
  /** Rótulo da aba (1F, B1): sempre um `cleanFloorLabel`. */
  rotulo: string
  /** Recorte sem visão nenhuma (`filterFloorMemory`): planta conhecida, nenhuma ficha. */
  map: MapData
  explored: ExploredWire
  concealed: RegionPoint[][]
}

/** MAPA POR ANDARES: o andar onde o jogador está e os outros que ele conhece. */
export interface FloorsWire {
  atual: string
  outros: FloorMemoryWire[]
}

export const JOIN_CODE_LENGTH = 6
export const NAME_MIN_LENGTH = 1
export const NAME_MAX_LENGTH = 32
export const REQ_ID_MAX_LENGTH = 64
export const RESUME_TOKEN_MAX_LENGTH = 128
/** Teto da chave da tela da mesa no `join` (a gerada pelo mestre é um UUID, 36). */
export const TABLE_KEY_MAX_LENGTH = 128
/** Teto do recado por cena, em unidades UTF-16 (o `maxLength` do campo do mestre conta igual). */
export const NOTE_MAX_LENGTH = 500
/**
 * Maior mensagem, em BYTES, que o servidor da mesa aceita de um jogador —
 * espelho de `MAX_MESSAGE_BYTES` em desktop/src-tauri/src/net/server.rs. Acima
 * disso o servidor fecha o socket: o jogador cai da mesa. O cliente do jogador
 * nunca envia nada maior (player/playerConnection.ts).
 */
export const PLAYER_MESSAGE_MAX_BYTES = 64 * 1024
/** Quantos recados o caderno de cada jogador guarda (no host e na tela dele). Passou, sai o mais antigo. */
export const NOTEBOOK_MAX_NOTES = 50
/**
 * Um pedido de passagem pelo MESMO pino, do mesmo jogador, nesta janela. O
 * mestre recusou e o jogador insiste no toque: sem o intervalo, cada toque
 * seria um aviso novo empilhado na tela do mestre. Por jogador e por pino, e
 * não por pino só: o grupo inteiro pedindo a mesma escada é jogo normal. O
 * host recusa (`too_soon`); o cliente do jogador espera sozinho o que falta.
 */
export const TRAVEL_REQUEST_MIN_INTERVAL_MS = 3000
/**
 * Um pedido de passagem por jogador nesta janela, de QUALQUER pino. É o
 * limite que vem antes de tudo: barato, de tamanho fixo por jogador, e segura
 * quem troca de pino (ou de conexão) a cada toque.
 */
export const TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS = 1500
/** Teto do alarme, na mesma conta: é uma faixa urgente no alto da tela, não uma carta. */
export const ALARM_MAX_LENGTH = 140

/** Por que o jogador chama o mestre. Ordem = ordem na tela do jogador. */
export const CALL_REASONS = ['ajuda', 'agir', 'pergunta', 'sair', 'urgente'] as const
export type CallReason = (typeof CALL_REASONS)[number]
/** Como cada motivo aparece, para o jogador e para o mestre. */
export const CALL_REASON_LABELS: Record<CallReason, string> = {
  ajuda: 'Ajuda',
  agir: 'Quero agir',
  pergunta: 'Pergunta',
  sair: 'Vou sair',
  urgente: 'Urgente',
}
/** Teto do texto curto do chamado, em unidades UTF-16 (o `maxLength` do campo conta igual). */
export const CALL_TEXT_MAX_LENGTH = 140
/** Teto do motivo do "Não, porque…" do pedido de passagem, em unidades UTF-16 (o `maxLength` do campo conta igual). */
export const TRAVEL_DENY_TEXT_MAX_LENGTH = 80
/** Teto do nome do teste secreto ("Percepção"), em unidades UTF-16, como o recado. */
export const SECRET_CHECK_LABEL_MAX_LENGTH = 40
/**
 * Faixa do resultado que o jogador manda: inteiro, com folga para modificador
 * negativo e para sistema de dado percentual. Fora disso a mensagem cai.
 */
export const SECRET_CHECK_RESULT_MIN = -99
export const SECRET_CHECK_RESULT_MAX = 999

/**
 * Um `view.resync` por jogador nesta janela. O host responde com a tela
 * inteira, que é o recorte mais caro que ele faz: sem o limite, um jogador
 * pedindo em laço ocuparia o host.
 */
export const VIEW_RESYNC_MIN_INTERVAL_MS = 1000
/**
 * TELA RECUSADA (análise 18/11/2026, 2.2): o snapshot com um campo torto é
 * descartado inteiro pelo jogador, e a tela dele fica parada na última que
 * abriu. Ele diz ao host QUAL campo (nome da lista, nunca o conteúdo), e o
 * mestre fica sabendo. Um aviso por jogador nesta janela, dos dois lados.
 */
export const VIEW_REJECTED_MIN_INTERVAL_MS = 30_000
/** Os campos do snapshot que o jogador confere; o host recusa outro nome. */
export const CAMPOS_DA_TELA = [
  'rev',
  'map',
  'vision',
  'explored',
  'ownTokens',
  'concealed',
  'glimpses',
  'batalha',
  'caminhos',
  'partyTokens',
  'hazards',
  'sceneName',
  'places',
  'gatilhos',
  'andares',
  'luz',
  'peek',
  'elsewhere',
  'waiting',
  'porAtravessar',
  'alto',
] as const
export type CampoDaTela = (typeof CAMPOS_DA_TELA)[number]
/** Quantos recados a fila de quem está fora do ar guarda por jogador. Passou, sai o mais antigo. */
export const AWAY_NOTES_MAX = 20
/** Traço do caminho da régua: menos de 2 pontos não é caminho. */
export const ROUTE_MIN_POINTS = 2
/** Teto de pontos do traço: sobra para uma régua com dobras, pouco para desenhar a planta ponto a ponto. */
export const ROUTE_MAX_POINTS = 20

const JOIN_CODE_PATTERN = /^[A-Z0-9]{6}$/

// Jogador -> mestre
export interface JoinMessage {
  type: 'join'
  code: string
  name: string
  resume?: string
  /**
   * TELA DA MESA: a página de espectador (TV, projetor) entra pelo MESMO
   * `join` — o servidor do app só aceita `join` como primeira mensagem — com
   * `role: 'table'`. Ela não é jogador: não tem ficha, não retoma sessão
   * (`resume` junto recusa a mensagem) e só recebe a cena que o mestre escolhe.
   * Aditivo: mestre antigo ignora o campo e a trata como jogador sem ficha.
   */
  role?: 'table'
  /**
   * TELA DA MESA: a chave que o mestre gera por sala e põe SÓ no link da TV
   * (aba Jogo). O código da sala todo jogador tem; sem esta chave, ninguém vira
   * tela e recebe a cena que o mestre escolheu (que pode ser outra que a dele).
   */
  tableKey?: string
  /**
   * PACOTE COMPRIMIDO: o que este cliente sabe abrir. Com `'gzip'`, o mestre
   * manda a mensagem grande (o mapa) no envelope `{"gz":...}`
   * (`net/pacoteComprimido.ts`). Ausente = texto, como sempre; mestre antigo
   * ignora o campo.
   */
  accept?: JoinAccept[]
  /**
   * CONTAS DOS JOGADORES: entrar com a conta que o mestre criou — `name` é o
   * nome da conta e `pin` o PIN dela. Só na primeira vez no aparelho: o
   * mestre responde com `account.device`, e daí em diante vai `device`. Nunca
   * junto de `resume`, `role`, `tableKey` nem do `device`. Mestre antigo
   * ignora o campo e trata a entrada como a de sempre, só pelo nome.
   */
  pin?: string
  /** CONTAS: o segredo do aparelho lembrado (o `account.device` de antes), no lugar do PIN. */
  device?: string
  /** CONTAS: como o mestre lê este aparelho na lista ("Chrome no Android"). Só junto de `pin`. */
  deviceLabel?: string
  /**
   * ENTRAR PELO LOBBY ("Entrar na mesa agora", 06/11/2026): o bilhete que o
   * site do Lobby assinou para a conta (`lib/nuvem/bilhete.ts`), lido do
   * `#entrar=` da página. Vai com `code` e `name` tirados dele; quem decide é
   * o host (`entrarComBilhete`), e o nome que vale é o da conta no app. Nunca
   * junto de `pin`, `device`, `deviceLabel`, `resume`, `role` nem `tableKey`.
   * Não gera segredo de aparelho (`account.device`). Toda recusa do bilhete
   * vem como `account.refused` `invalid` (`unavailable` = a sala não está no
   * Lobby): a tela diz que o convite venceu.
   */
  ticket?: string
}

/** Compressões que o jogador pode declarar no `join`. */
export type JoinAccept = 'gzip'

/** O jogador sabe aplicar `patch` (ver o topo do arquivo). Sem ela, só `snapshot`. */
export interface ViewPatchesMessage {
  type: 'view.patches'
}

/** A tela do jogador não é a `base` do `patch` que chegou: ele pede a inteira. */
export interface ViewResyncMessage {
  type: 'view.resync'
}

/** O snapshot chegou com `campo` torto e foi descartado: a tela do jogador ficou na de antes (`VIEW_REJECTED_MIN_INTERVAL_MS`). */
export interface ViewRejectedMessage {
  type: 'view.rejected'
  campo: CampoDaTela
}

export interface TokenMoveMessage {
  type: 'token.move'
  reqId: string
  tokenId: string
  x: number
  y: number
  /**
   * CLICAR PARA ANDAR (CAMINHOS F2): trecho de caminhada (clique no chão ou
   * "Andar até aqui"), não arrasto. Só ACRESCENTA recusas no host
   * (`caminhada_desligada`, `nevoa`); nunca afrouxa passo, parede, trava nem
   * vez. Leitura tolerante: só `true` vale, e host antigo ignora o campo.
   */
  caminhada?: true
}

export interface PingMessage {
  type: 'ping'
  /**
   * A aba do jogador está em segundo plano. Com a aba oculta há mais de 5 min
   * o Chrome e o Edge só deixam o timer rodar 1 vez por minuto, então o ping
   * chega de minuto em minuto: o host usa um prazo de silêncio mais longo
   * (`HOST_AWAY_STALE_AFTER_MS`) até um ping sem a marca chegar.
   */
  away?: true
}

/**
 * Quem vê o sinal além de quem sinalizou. `master`: só o mestre — é o sinal
 * que sai com o toque longo, antes de o jogador escolher no menu (Chamar o
 * mestre aqui fica discreto para os colegas). Sem o campo: também os colegas
 * da cena que conhecem o ponto (o sinal de sempre, e o "Sinalizar" do menu).
 */
export type SignalAudience = 'master'

/** Sinal (ping de mapa) do jogador. Não confundir com `ping`, que é o heartbeat. */
export interface SignalMessage {
  type: 'signal'
  x: number
  y: number
  audience?: SignalAudience
}

/**
 * Jogador pede para abrir/fechar uma porta encostada no token dele. O host
 * valida (porta existe, visível para ele agora, destrancada, token perto) e
 * aplica no mapa do mestre; recusa volta em `door.toggle.rejected`.
 */
export interface DoorToggleMessage {
  type: 'door.toggle'
  wallId: string
}

/**
 * "Espiar": jogador olha pela porta FECHADA encostada no token dele. O host
 * valida como o `door.toggle` (porta visível para ele, token perto) e, se
 * valer, a visão DELE atravessa a porta por `PEEK_DURATION_MS`; a porta segue
 * fechada para todos e o mestre recebe o aviso. Recusa volta no mesmo
 * `door.toggle.rejected`. Aditiva: mestre antigo responde `error
 * invalid_message`, que o jogador ignora.
 */
export interface DoorPeekMessage {
  type: 'door.peek'
  wallId: string
}

/**
 * Jogador troca o NOME e a FOTO do PRÓPRIO token, da tela dele. Campo ausente
 * = não mexe naquele dado; `image: null` remove a foto.
 *
 * `image` é sempre uma referência AUTO-CONTIDA (`data:image/...;base64,...`),
 * validada por `isTokenPhotoData`: o jogador não tem, e nunca terá, caminho
 * nenhum no disco do mestre, e o host não aceita outra forma.
 *
 * Aditiva pelo mesmo critério de `door.toggle`: mestre antigo responde
 * `error invalid_message` (o jogador só não troca nada) e jogador antigo nunca
 * a envia.
 */
export interface TokenEditMessage {
  type: 'token.edit'
  tokenId: string
  name?: string
  image?: string | null
}

/**
 * AURA DA FICHA: o jogador liga (`ligada: true`) ou desliga a aura da PRÓPRIA
 * ficha. Qual aura é, só o mestre escolhe: a mensagem leva só o interruptor,
 * e o host recusa ficha sem aura, de outro, emprestada ou NPC (como o
 * `token.edit`). Não tem resposta: a aura volta no recorte seguinte.
 *
 * Aditiva pelo mesmo critério de `token.edit`: mestre antigo responde `error
 * invalid_message` (o jogador só não troca nada) e jogador antigo nunca a envia.
 */
export interface TokenAuraMessage {
  type: 'token.aura'
  tokenId: string
  ligada: boolean
}

/**
 * ITEM QUE ILUMINA (18/11/2026): o jogador acende (`acesa: true`) ou apaga o
 * item `itemId` (a vaga) da mochila da PRÓPRIA ficha `tokenId`. Só o
 * interruptor: a luz (cor, alcance, força) é do item, que o mestre fez. O
 * host recusa ficha de outro, emprestada, NPC, vaga que não está lá e item
 * que não ilumina (como o `token.aura`). Sem resposta: a mochila volta no
 * recorte seguinte, e a luz junto.
 *
 * Aditiva pelo mesmo critério de `token.aura`: mestre antigo responde `error
 * invalid_message` (o jogador só não acende nada) e jogador antigo nunca a envia.
 */
export interface ItemAcenderMessage {
  type: 'item.acender'
  tokenId: string
  itemId: string
  acesa: boolean
}

/**
 * "USAR" FORA DA BATALHA (Fase 8, SISTEMA.md §5.2): o jogador usa o item da
 * vaga `vagaId` da mochila da PRÓPRIA ficha `tokenId` na ficha `alvoTokenId`
 * (a dele mesma, ou a de um colega na cena). Só os ids: o host confere que a
 * ficha é dele e a vaga está na mochila dela, lê o efeito da cópia DELE e
 * responde `item.usar.result` (o motivo, se recusou). Aditiva: mestre antigo
 * responde `error invalid_message`, e a tela do jogador espera o teto.
 */
export interface ItemUsarMessage {
  type: 'item.usar'
  reqId: string
  tokenId: string
  vagaId: string
  alvoTokenId: string
}

/** Teto do motivo da recusa do `item.usar.result`. */
export const ITEM_USAR_MOTIVO_MAX = 240

/**
 * Jogador pede ao mestre para passar pelo pino de viagem `pinId` da cena em que
 * está. Só o id do pino: o destino o jogador nem conhece (`lib/fogFilter.ts`).
 * O host valida e, se valer, pergunta ao mestre.
 */
export interface PinTravelRequestMessage {
  type: 'pin.travel.request'
  pinId: string
  /**
   * ENCRUZILHADA: qual saída do pino (o id que veio em `Pin.escolhas`).
   * Aditivo: ausente vale a saída principal, e é o que o cliente antigo manda.
   */
  exitId?: string
  /**
   * ESCOLHER FICHAS NO PINO: quais fichas DELE passam (1 a
   * `PIN_TRAVEL_MAX_TOKENS` ids, sem repetir). O host confere cada uma: dele,
   * no recorte dele e no grupo do pino (`lib/pinTravelers.ts`). Aditivo:
   * ausente vale o grupo de sempre (a mais perto do pino e as dele a até 2
   * casas dela), e é o que o cliente antigo manda.
   */
  tokenIds?: string[]
}

/** Teto da lista `tokenIds` do pedido de passagem: fichas de um jogador que passam juntas. */
export const PIN_TRAVEL_MAX_TOKENS = 8

/**
 * CABINE DE TRANSPORTE: "Chamar a cabine" pela parada `pinId` da cena em que
 * o jogador está, que diz "a cabine não está aqui". Só o id do pino: qual
 * cabine é, o jogador nem sabe. O host valida e, se valer, a chamada entra na
 * fila e o mestre é avisado. Não tem resposta: a parada passa a dizer
 * "chamada" no próximo recorte.
 */
export interface CabineCallMessage {
  type: 'cabine.call'
  pinId: string
}

/**
 * DESISTIR DO PEDIDO: o jogador retira o pedido de passagem que espera o
 * mestre. Só o tipo — cada jogador tem no máximo um pedido, e o host sabe
 * quem é pela conexão. Aditiva: mestre antigo responde `error
 * invalid_message`, que o jogador ignora durante o jogo.
 */
export interface PinTravelCancelMessage {
  type: 'pin.travel.cancel'
}

/**
 * ESPIAR PELA PASSAGEM: o jogador pede para olhar pelo pino `pinId` da cena em
 * que está. Só o id: o host confere o resto (pino que dá vista, ficha encostada).
 */
export interface PinPeekRequestMessage {
  type: 'pin.peek'
  pinId: string
}

/**
 * LASER DO JOGADOR: a mesma forma do laser do mestre (lote de pontos em px de
 * mundo, ou `off` ao soltar). Nada de nome nem cor: quem é o host sabe pela
 * conexão, e a cor é a da ficha — o jogador não pode se passar por outro.
 */
export type PlayerLaserMessage = LaserMessage

/**
 * O jogador abriu o cartão do pino `pinId`: guarde a pista no caderno dele. O
 * host só aceita pino que saiu no último recorte da cena onde ele está, e
 * monta a pista a partir DESSE recorte — nunca do texto que o jogador mandasse.
 */
export interface ClueReadMessage {
  type: 'clue.read'
  pinId: string
}

/** "Mostrar para…": quem joga na mesma cena agora? A resposta é `clue.peers` com os nomes. */
export interface CluePeersRequestMessage {
  type: 'clue.peers'
}

/** Mostrar a pista `clueId` (do caderno de quem pede) ao colega de nome `to`. */
export interface ClueShowMessage {
  type: 'clue.show'
  clueId: string
  to: string
}

/**
 * Como o jogador tenta passar pela porta trancada. `ask` é o "Pedir ao
 * mestre" (decisão 1 do mestre, 12/11): o jogador diz o que faz no `texto`
 * (opcional). `knock`, `force` e `key` são os três botões de antes (Bater,
 * Forçar, Usar chave): a tela de hoje não os manda mais, e o host continua
 * aceitando, para a página de jogador de versão antiga.
 */
export type DoorRequestHow = 'ask' | 'knock' | 'force' | 'key'

const DOOR_REQUEST_HOWS: readonly DoorRequestHow[] = ['ask', 'knock', 'force', 'key']

/** Teto do "o que você faz?" do pedido da porta: o mesmo do Falar e do Ação da ficha. */
export const DOOR_REQUEST_TEXT_MAX_LENGTH = 120

/**
 * PORTA TRANCADA VIRA PEDIDO: o jogador tocou a porta, leu "Trancada" e pede
 * ao mestre. O host valida (porta visível, trancada, token perto) e leva ao
 * mestre; a resposta volta em `door.request.answer`. `texto`: o "o que você
 * faz?", aparado; ausente = vazio (o mestre lê "<ficha> quer abrir a porta").
 * Aditiva pelo mesmo critério de `door.toggle`.
 */
export interface DoorRequestMessage {
  type: 'door.request'
  wallId: string
  how: DoorRequestHow
  texto?: string
}

/**
 * ITEM PEGÁVEL: o jogador pede para pegar o item do pino `pinId`. O host
 * valida (pino visível, pegável, ficha encostada) e leva ao mestre — ou, no
 * pino livre, entrega direto. A resposta volta em `pin.take.answer`.
 * ITEM NO MAPA (entrega 5): `pinId` também pode ser o id da imagem de item no
 * chão (um objeto); a mensagem e as respostas são as mesmas, e o host confere
 * no mapa dele qual dos dois é (`acharItemNoMapa`).
 */
export interface PinTakeMessage {
  type: 'pin.take'
  pinId: string
}

/**
 * LOJA COM PREÇOS: "Quero" a mercadoria `itemId` da banca `pinId`, na cena
 * onde o jogador está. Só os ids: o nome e o preço que o mestre lê saem do
 * mapa DELE, nunca do que o jogador mandasse. A volta é `pin.buy.rejected`
 * (o host recusou antes de perguntar) ou `pin.buy.answer` (o mestre decidiu).
 */
export interface PinBuyMessage {
  type: 'pin.buy'
  pinId: string
  itemId: string
}

/**
 * CHAVE ABRE PORTA: o jogador usa a chave que carrega na porta trancada
 * `wallId`. Só a porta: o host acha a chave na mochila das fichas dele
 * encostadas nela — o jogador não escolhe item nem diz nome.
 */
export interface DoorUseKeyMessage {
  type: 'door.useKey'
  wallId: string
}

/**
 * ALAVANCA: o jogador puxa a alavanca `pinId`. Só o id do pino — qual porta
 * ela move o jogador nem conhece (`lib/fogFilter.ts`). O host valida (pino
 * visível, é alavanca, ficha encostada, porta ligada destrancada) e aplica.
 * Aditiva pelo mesmo critério de `door.toggle`.
 */
export interface PinLeverMessage {
  type: 'pin.lever'
  pinId: string
}

/** O jogador dá o item `itemId` da própria mochila à ficha `toTokenId`, de um colega encostado. */
export interface ItemGiveMessage {
  type: 'item.give'
  itemId: string
  toTokenId: string
}

/**
 * DAR ITEM (decisão 8 do mestre, 12/11): o item ou as moedas mudaram de mão,
 * e os dois lados ficam sabendo. Só a quem deu (`papel: 'deu'`, `quem` = o
 * nome da ficha que recebeu, como ELE a vê) e a quem recebeu (`papel:
 * 'recebeu'`, `quem` = o nome de quem deu, na sala). `oQue`: "Faca" ou "3
 * moedas"; `verbo`: "deu" (item) ou "pagou" (moedas). Aditiva: jogador
 * antigo ignora e não lê aviso.
 */
export interface ItemGivenMessage {
  type: 'item.given'
  papel: 'deu' | 'recebeu'
  verbo: 'deu' | 'pagou'
  oQue: string
  quem: string
}

/** Teto do `oQue` e do `quem` do `item.given`: nome de item ou de ficha com folga. */
const ITEM_GIVEN_TEXT_MAX_LENGTH = 120

/** Valida o `item.given` que o jogador recebe; fora de forma, `null` (sem aviso). Os textos saem aparados. */
export function parseItemGivenMessage(value: unknown): ItemGivenMessage | null {
  if (!isRecord(value) || value.type !== 'item.given') return null
  const { papel, verbo, oQue, quem } = value
  if (papel !== 'deu' && papel !== 'recebeu') return null
  if (verbo !== 'deu' && verbo !== 'pagou') return null
  if (!isBoundedString(oQue, 1, ITEM_GIVEN_TEXT_MAX_LENGTH) || !isBoundedString(quem, 1, ITEM_GIVEN_TEXT_MAX_LENGTH)) return null
  const oQueLimpo = oQue.trim()
  const quemLimpo = quem.trim()
  if (oQueLimpo === '' || quemLimpo === '') return null
  return { type: 'item.given', papel, verbo, oQue: oQueLimpo, quem: quemLimpo }
}

/**
 * MOEDAS E TROCA — "Pagar a…": `moedas` da bolsa de uma ficha dele à ficha
 * `toTokenId`, de um colega encostado. Qual ficha dele paga o host escolhe
 * (a encostada que tem o bastante): o jogador só diz a quem e quanto.
 */
export interface CoinsGiveMessage {
  type: 'coins.give'
  toTokenId: string
  moedas: number
}

/** A resposta à oferta `offerId` do mestre: aceita ou recusa. */
export interface TradeAnswerMessage {
  type: 'trade.answer'
  offerId: string
  answer: 'accept' | 'refuse'
}

/**
 * A contraproposta à oferta `offerId`: em vez do que o mestre pediu, o
 * jogador dá os itens `itemIds` da mochila da ficha da oferta e `moedas`.
 * Quem decide é o mestre.
 */
export interface TradeCounterMessage {
  type: 'trade.counter'
  offerId: string
  itemIds: string[]
  moedas: number
}

/**
 * A OFERTA do mestre, só à conexão de quem é a ficha. `de` é o texto que o
 * mestre escreveu (quem oferece); `dou` são nomes de itens novos e moedas;
 * `peco` são itens que ESTE jogador já carrega (id e nome) e moedas.
 * `tokenId` é a ficha DELE que a oferta cobra (a que paga a contraproposta).
 * Nunca leva cena, ficha de outro nem id de NPC.
 */
export interface TradeOfferMessage {
  type: 'trade.offer'
  offerId: string
  tokenId: string
  de: string
  dou: { itens: string[]; moedas: number }
  peco: { itens: CarriedItem[]; moedas: number }
}

/** A troca `offerId` acabou, e como. Só a quem ela foi oferecida. */
export interface TradeClosedMessage {
  type: 'trade.closed'
  offerId: string
  result: TradeClosedResult
}

/** O jogador levanta a mão. `text` ausente = só o motivo. */
export interface CallRaiseMessage {
  type: 'call.raise'
  reason: CallReason
  text?: string
}

/** O jogador baixa a mão antes de o mestre ver. */
export interface CallLowerMessage {
  type: 'call.lower'
}

/**
 * AÇÃO NO PONTO: depois do toque longo, o jogador pede ao mestre para
 * chamar o mestre em (`x`, `y`), px de mundo da cena DELE ("Chamar o mestre aqui").
 * Aditiva pelo critério de sempre: mestre antigo responde `error
 * invalid_message` (o pedido só não chega) e jogador antigo nunca a envia.
 */
export interface PointActionMessage {
  type: 'point.action'
  action: PointActionKind
  x: number
  y: number
}

/** CORREIO: a quem posso escrever? A resposta é `letter.peers` com os nomes na sala. */
export interface LetterPeersRequestMessage {
  type: 'letter.peers'
}

/** CORREIO: o bilhete para o colega de nome `to`, pelo meio `via`. Vai ao mestre, não direto ao colega. */
export interface LetterSendMessage {
  type: 'letter.send'
  to: string
  via: LetterVia
  text: string
}

/**
 * CHAT: a mensagem no canal `channel`. `mentions` são os nomes que o jogador
 * marcou com `@`; o host confere cada um contra o texto e contra quem pode
 * ouvir no canal, e descarta o resto. `reqId` volta no `chat.send.result`.
 */
export interface ChatSendMessage {
  type: 'chat.send'
  reqId: string
  channel: ChatChannel
  text: string
  mentions: string[]
}

/**
 * MARCA "VAMOS PARA CÁ": põe (ou move) a marca do jogador no ponto, em px de
 * mundo da cena dele; `clear` tira. Sem nome nem cor: quem é e de que cor o
 * host sabe pela conexão e pela ficha.
 */
export type DestinationMessage = { type: 'destination'; x: number; y: number } | { type: 'destination'; clear: true }

/** As marcas que ESTE jogador pode ver agora, a lista inteira (vazia = nenhuma). */
export interface DestinationsMessage {
  type: 'destinations'
  marks: DestinationMark[]
}

/** DADO ROLADO NA SALA: o pedido. Resultado e total quem põe é o host. */
export interface DiceRollMessage extends DiceRequest {
  type: 'dice.roll'
}

/** A rolagem pronta, para toda a mesa. Nunca a escondida do mestre. */
export interface DiceRolledMessage {
  type: 'dice.rolled'
  roll: DiceRollEntry
}

/** Quem está sem personagem pede a ficha `tokenId` da lista `seat.options`. O mestre confirma. */
export interface SeatClaimMessage {
  type: 'seat.claim'
  tokenId: string
}

/** Olhar por outra ficha minha: a cena vista passa a ser a da ficha `tokenId`. Só o id: a cena quem acha é o host. */
export interface ViewSwitchMessage {
  type: 'view.switch'
  tokenId: string
}

/**
 * PASSAR O MAPA: "Mostrar meu mapa a…" o colega de nome `to`, que tem de estar
 * na mesma cena agora. Só o nome viaja: o host passa o que ELE guarda da
 * memória de quem pede, nunca um mapa que o jogador mandasse.
 */
export interface MapShareMessage {
  type: 'map.share'
  to: string
}

/**
 * FECHADURA COM SEGREDO: a tentativa do jogador no pino `pinId`. Só o texto
 * que ele digitou ou girou; quem confere é o host, contra a resposta que o
 * jogador nunca recebe. A volta é `pin.answer.result`.
 */
export interface PinAnswerMessage {
  type: 'pin.answer'
  pinId: string
  tentativa: string
}

/**
 * BILHETE NO LUGAR: o jogador crava um bilhete (`texto`) ou risca uma seta
 * (`rumo`) no ponto (`x`, `y`) em px de mundo da cena onde está. Nada de autor
 * nem de hora: quem é o host sabe pela conexão, e a hora é a do mestre. A
 * volta é `mark.place.result`.
 */
export type MarkPlaceMessage =
  | { type: 'mark.place'; x: number; y: number; tipo: 'bilhete'; texto: string }
  | { type: 'mark.place'; x: number; y: number; tipo: 'seta'; rumo: MarcaRumo }

/**
 * AGIR SOBRE UMA FICHA: o jogador pede ao mestre `action` sobre a ficha
 * `tokenId` (que ele vê agora e não é dele). `reqId` é do jogador, como no
 * movimento: é por ele que a resposta volta. `text`: o que ele diz ou faz,
 * aparado, de 1 a `TOKEN_ACTION_TEXT_MAX_LENGTH` — sem ele não há pedido.
 */
export interface TokenActionRequestMessage {
  type: 'token.action'
  reqId: string
  tokenId: string
  action: TokenAction
  text: string
}

/**
 * ENCONTRO MARCADO: "espero aqui". `minutes` é o prazo a partir de AGORA no
 * relógio do host (nunca uma hora absoluta: o relógio do celular não manda);
 * `who` é o colega pelo nome, como o jogador digitou; `where` é o lugar em
 * texto livre. Os dois opcionais, já aparados.
 */
export interface WaitSetMessage {
  type: 'wait.set'
  minutes: number
  who?: string
  where?: string
}

/** "Parar de esperar". */
export interface WaitClearMessage {
  type: 'wait.clear'
}

/** VOLTO JÁ: o jogador sai da mesa por um instante (`true`) ou volta (`false`). */
export interface AwayMessage {
  type: 'away'
  away: boolean
}

/**
 * CAMINHO DA RÉGUA: mostrar o traço medido (px de mundo) ao colega de nome
 * `to`. Nada de nome nem cor de quem manda: o host põe os dois pela conexão.
 */
export interface RouteShowMessage {
  type: 'route.show'
  to: string
  points: RegionPoint[]
}

/**
 * PISOS NA MESMA CENA — o jogador toca "Subir"/"Descer" com a ficha `tokenId`
 * encostada na escada `stairId`. Só os dois ids: o piso de destino quem diz é
 * a escada no mapa do mestre (`net/hostSession.ts`), nunca o jogador. Aditiva
 * pelo critério de `door.toggle`: mestre antigo responde `invalid_message`.
 */
export interface TokenPisoMessage {
  type: 'token.piso'
  tokenId: string
  stairId: string
}

/**
 * ESCONDER-SE: o jogador pede ao mestre para a PRÓPRIA ficha sumir dos outros
 * jogadores. Só o id: quem decide é o mestre ("Deixar"/"Não"), e aceito o
 * mestre liga "Oculto para jogadores" na ficha. Recusa volta em
 * `token.hide.rejected`; aceito não tem resposta — a ficha chega com `secret`
 * no snapshot do dono. Aditiva pelo critério de sempre: mestre antigo
 * responde `error invalid_message`, que o jogador ignora.
 */
export interface TokenHideRequestMessage {
  type: 'token.hide.request'
  tokenId: string
}

/**
 * VEÍCULO — o jogador toca "Subir" com a ficha `tokenId` encostada no veículo
 * `vehicleId` (o que ele vê com `embarcavel`). Sobe na hora, sem o mestre: o
 * host confere (ficha dele, veículo no recorte dele, perto, com lugar, cena
 * sem pausa, sem trava) e aplica. Recusa com motivo volta em
 * `vehicle.rejected`; aceito não tem resposta — a ficha chega com `aBordo` no
 * snapshot. Pedido que não vale (ficha de outro, veículo que ele não vê)
 * morre em silêncio: responder ensinaria quais ids existem. Aditiva: mestre
 * antigo responde `error invalid_message`, que o jogador ignora.
 */
export interface VehicleBoardMessage {
  type: 'vehicle.board'
  tokenId: string
  vehicleId: string
}

/**
 * VEÍCULO — "Descer": a ficha `tokenId` do jogador sai do veículo em que está.
 * Fica onde está; em cima do veículo, vai para a casa livre ao lado. Mesmas
 * recusas de `vehicle.board` (menos lugar e distância).
 */
export interface VehicleLeaveMessage {
  type: 'vehicle.leave'
  tokenId: string
}

/**
 * Por que o host não deixou subir/descer: `cheio` (sem lugar), `longe` (a ficha
 * saiu de perto antes do pedido chegar), `paused` (mesa pausada) e as travas
 * do passo (`travaDaFichaDoJogador`). Nunca quem está a bordo nem quantos lugares há.
 */
export type VehicleRejection = 'cheio' | 'longe' | 'paused' | 'locked' | 'congelado'

/** Teto do id da transição de batalha e do texto dela, em caracteres. */
export const BATALHA_TRANSICAO_MAX = 64
export const BATALHA_TEXTO_MAX = 40

/**
 * MODO BATALHA (B4): a abertura da batalha que o jogador e a tela da mesa tocam (ver `HostMessage`).
 * `texto` ausente = abertura sem nome (a cena do pacote não põe mais "Royals" no lugar, desde
 * 28/10/2026). Vazio nunca vai no fio: `textoCurto` o recusa e derrubaria o aviso inteiro no
 * jogador, inclusive no de versão antiga.
 */
export interface BatalhaIniciadaMessage {
  type: 'batalha.iniciada'
  transicao?: string
  texto?: string
  /** LARGADA COMBINADA: o número deste preparo (ver `CutsceneTocarMessage`). Ausente = toca ao ficar pronta. */
  preparo?: number
  /**
   * LARGADA COMBINADA: de quanto em quanto tempo (ms) a tela que ainda carrega manda
   * `cutscene.carregando`. Ausente = mestre que não ouve a batida (versão anterior): a tela não manda.
   */
  batidaMs?: number
}

/** A batida `cutscene.carregando` que o mestre pode pedir: nem rajada, nem tão rara que pareça tela muda. */
export const BATIDA_DE_CUTSCENE_MIN_MS = 250
export const BATIDA_DE_CUTSCENE_MAX_MS = 2000

/**
 * LARGADA COMBINADA da abertura (09/11/2026, "deixe tudo carregado primeiro para aí sim tocar"):
 * com `preparo` no `batalha.iniciada`, quem recebe prepara a cena, responde `cutscene.pronta` e só
 * toca no `cutscene.tocar` do mesmo número (ou no teto dele, se a ordem não chegar). A conta mora
 * em `transicoes/largada.ts`. Aditivo: jogador antigo ignora o campo e a ordem, e toca ao receber;
 * mestre antigo não manda `preparo`, e o jogador novo toca assim que estiver pronto.
 */
export interface CutsceneTocarMessage {
  type: 'cutscene.tocar'
  preparo: number
}

/**
 * Do jogador (ou da TV) ao mestre: a cena do `preparo` está carregada aqui. FORA da união
 * `PlayerMessage`, como o `som.falhou`: a ponte do mestre lê antes (`lerCutscenePronta`) e a
 * sessão nunca a vê.
 */
export interface CutsceneProntaMessage {
  type: 'cutscene.pronta'
  preparo: number
}

function ehPreparoDeCutscene(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/** Valida a ordem de tocar que o jogador (ou a TV) recebe. */
export function lerCutsceneTocar(value: unknown): CutsceneTocarMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.tocar' || !ehPreparoDeCutscene(value.preparo)) return null
  return { type: 'cutscene.tocar', preparo: value.preparo }
}

/** Valida o "pronta" que chega ao mestre (e o que o jogador manda, antes de sair). */
export function lerCutscenePronta(value: unknown): CutsceneProntaMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.pronta' || !ehPreparoDeCutscene(value.preparo)) return null
  return { type: 'cutscene.pronta', preparo: value.preparo }
}

/**
 * Do jogador (ou da TV) ao mestre, a cada `batidaMs` enquanto a cena do `preparo` carrega: "estou
 * viva, ainda não pronta". A mesa espera a tela viva até um teto maior que o da tela muda
 * (`transicoes/largada.ts`). FORA da união `PlayerMessage`, como o `cutscene.pronta`. Só sai para
 * o mestre que pediu a batida (`batidaMs` no `batalha.iniciada`).
 */
export interface CutsceneCarregandoMessage {
  type: 'cutscene.carregando'
  preparo: number
}

/** Valida o "carregando" que chega ao mestre (e o que o jogador manda, antes de sair). */
export function lerCutsceneCarregando(value: unknown): CutsceneCarregandoMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.carregando' || !ehPreparoDeCutscene(value.preparo)) return null
  return { type: 'cutscene.carregando', preparo: value.preparo }
}

/**
 * AQUECER PELA INTENÇÃO (09/11/2026): o mestre escolheu a abertura e ainda não confirmou. Quem
 * recebe baixa e pré-compila a cena com a página ociosa (`transicoes/aquecimento.ts`), para o
 * preparo de verdade caber folgado no prazo da largada. Não toca nada. Jogador antigo ignora.
 */
export interface CutsceneAquecerMessage {
  type: 'cutscene.aquecer'
  /** Id da abertura de batalha, como o `transicao` do `batalha.iniciada`. */
  abertura: string
}

/** Valida o pedido de aquecer (mestre e jogador usam o mesmo). */
export function lerCutsceneAquecer(value: unknown): CutsceneAquecerMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.aquecer' || !textoCurto(value.abertura, BATALHA_TRANSICAO_MAX)) return null
  return { type: 'cutscene.aquecer', abertura: value.abertura }
}

/**
 * CUTSCENE EM VÍDEO (14/11/2026). O mestre dispara um vídeo (mp4/webm da mídia da mesa, servido
 * por `/media/<id>` com `Range`); cada tela (jogador e TV) baixa o arquivo INTEIRO, avisa o
 * andamento (`cutscene.video.progresso`) e, no fim, `cutscene.video.pronta`. O vídeo só toca no
 * `cutscene.video.tocar`, quando todas ficaram prontas ou o mestre largou ("Tocar agora"); sem
 * prazo (`transicoes/largada.ts`, `combinarLargadaSemPrazo`). Quem entra com o vídeo já tocando
 * recebe o `preparar` com `jaLargou` e assiste do início assim que baixar. O jogador não pula; o
 * mestre para para todos (`cutscene.video.parar`). Jogador antigo ignora as três.
 */
export interface CutsceneVideoPrepararMessage {
  type: 'cutscene.video.preparar'
  /** O número desta exibição: as respostas e as ordens só valem para ele. */
  exibicao: number
  /** `<sha256>.<mp4|webm>`, o id da mídia da mesa. */
  video: string
  titulo: string
  /** A mesa já largou: baixar e tocar do início, sem esperar ordem. */
  jaLargou?: boolean
}

export interface CutsceneVideoTocarMessage {
  type: 'cutscene.video.tocar'
  exibicao: number
}

export interface CutsceneVideoPararMessage {
  type: 'cutscene.video.parar'
  exibicao: number
}

/** Do jogador (e da TV) ao mestre: quanto do vídeo já chegou (0 a 100) ou que a baixa falhou de vez. FORA da `PlayerMessage`. */
export interface CutsceneVideoProgressoMessage {
  type: 'cutscene.video.progresso'
  exibicao: number
  pct: number
  falhou?: boolean
}

/** O vídeo inteiro chegou a esta tela. FORA da `PlayerMessage`. */
export interface CutsceneVideoProntaMessage {
  type: 'cutscene.video.pronta'
  exibicao: number
}

/** O vídeo terminou nesta tela (chegou ao fim). FORA da `PlayerMessage`. */
export interface CutsceneVideoFimMessage {
  type: 'cutscene.video.fim'
  exibicao: number
}

export type CutsceneVideoDoJogador = CutsceneVideoProgressoMessage | CutsceneVideoProntaMessage | CutsceneVideoFimMessage

/** Título do vídeo na mesa e na Galeria, em caracteres. */
export const CUTSCENE_TITULO_MAX = 80
const FORMA_DO_ID_DE_VIDEO = /^[0-9a-f]{64}\.(mp4|webm)$/

export function ehIdDeVideo(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DO_ID_DE_VIDEO.test(value)
}

/** Valida o `preparar` que o jogador recebe (e que o mestre monta antes de mandar). */
export function lerCutsceneVideoPreparar(value: unknown): CutsceneVideoPrepararMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.video.preparar' || !ehPreparoDeCutscene(value.exibicao)) return null
  if (!ehIdDeVideo(value.video) || !textoCurto(value.titulo, CUTSCENE_TITULO_MAX)) return null
  if (value.jaLargou !== undefined && typeof value.jaLargou !== 'boolean') return null
  return { type: 'cutscene.video.preparar', exibicao: value.exibicao, video: value.video, titulo: value.titulo, ...(value.jaLargou === true ? { jaLargou: true } : {}) }
}

/** Valida a ordem de tocar ou de parar o vídeo (as duas só levam o número da exibição). */
export function lerCutsceneVideoOrdem(value: unknown): CutsceneVideoTocarMessage | CutsceneVideoPararMessage | null {
  if (!isRecord(value) || !ehPreparoDeCutscene(value.exibicao)) return null
  if (value.type === 'cutscene.video.tocar') return { type: 'cutscene.video.tocar', exibicao: value.exibicao }
  if (value.type === 'cutscene.video.parar') return { type: 'cutscene.video.parar', exibicao: value.exibicao }
  return null
}

/** Valida o que a tela manda ao mestre sobre o vídeo (andamento, pronta, fim). */
export function lerCutsceneVideoDoJogador(value: unknown): CutsceneVideoDoJogador | null {
  if (!isRecord(value) || !ehPreparoDeCutscene(value.exibicao)) return null
  const exibicao = value.exibicao
  if (value.type === 'cutscene.video.pronta') return { type: 'cutscene.video.pronta', exibicao }
  if (value.type === 'cutscene.video.fim') return { type: 'cutscene.video.fim', exibicao }
  if (value.type !== 'cutscene.video.progresso') return null
  const pct = value.pct
  if (typeof pct !== 'number' || !Number.isInteger(pct) || pct < 0 || pct > 100) return null
  if (value.falhou !== undefined && typeof value.falhou !== 'boolean') return null
  return { type: 'cutscene.video.progresso', exibicao, pct, ...(value.falhou === true ? { falhou: true } : {}) }
}

/** Texto curto não vazio, sem quebra de linha, até `max` caracteres. */
function textoCurto(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\r\n]/.test(value)
}

/** Valida o aviso de batalha iniciada (mestre e jogador usam o mesmo). Campo torto derruba a mensagem. */
export function lerBatalhaIniciada(value: unknown): BatalhaIniciadaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.iniciada') return null
  if (value.transicao !== undefined && !textoCurto(value.transicao, BATALHA_TRANSICAO_MAX)) return null
  if (value.texto !== undefined && !textoCurto(value.texto, BATALHA_TEXTO_MAX)) return null
  const msg: BatalhaIniciadaMessage = { type: 'batalha.iniciada' }
  if (typeof value.transicao === 'string') msg.transicao = value.transicao
  if (typeof value.texto === 'string') msg.texto = value.texto.trim()
  // O `preparo` só combina a largada, nunca decide se a abertura toca: torto ou sem animação, cai só ele.
  if (msg.transicao !== undefined && ehPreparoDeCutscene(value.preparo)) msg.preparo = value.preparo
  // A batida só existe com o preparo; fora da faixa, cai só ela (a tela fica sem avisar "carregando").
  const batida = value.batidaMs
  if (msg.preparo !== undefined && typeof batida === 'number' && Number.isFinite(batida) && batida >= BATIDA_DE_CUTSCENE_MIN_MS && batida <= BATIDA_DE_CUTSCENE_MAX_MS) msg.batidaMs = batida
  return msg
}

/**
 * JOGADOR TRANCA PORTA: `on: true` corre o ferrolho da porta `wallId` do lado
 * da ficha dele (o host fecha a porta se estiver aberta); `on: false` tira.
 * O host valida como no `door.toggle`, e a recusa volta no mesmo
 * `door.toggle.rejected` — o jogador lê "Trancada" ou "Longe demais".
 *
 * Aditiva pelo mesmo critério de `door.toggle`: mestre antigo responde
 * `error invalid_message` (o jogador só não tranca nada).
 */
export interface DoorBarMessage {
  type: 'door.bar'
  wallId: string
  on: boolean
}

/**
 * JOGADOR BARRA A PASSAGEM: `on: true` barra o pino de viagem `pinId` da cena
 * dele (a ficha encostada nele); `on: false` tira a barra. Quem vier do outro
 * lado vira pedido ao mestre. Recusa é silenciosa: o cartão só oferece o botão
 * com a ficha encostada, e a barra aparece (ou não) no próximo recorte.
 */
export interface PinBarMessage {
  type: 'pin.bar'
  pinId: string
  on: boolean
}

export type PlayerMessage =
  | MarkPlaceMessage
  | PinAnswerMessage
  | MapShareMessage
  | JoinMessage
  | SeatClaimMessage
  | TokenMoveMessage
  | PingMessage
  | SignalMessage
  | DestinationMessage
  | DoorToggleMessage
  | DoorRequestMessage
  | DoorUseKeyMessage
  | DoorBarMessage
  | PinBarMessage
  | TokenEditMessage
  | TokenAuraMessage
  | ItemAcenderMessage
  | ItemUsarMessage
  | PinTravelRequestMessage
  | PinTakeMessage
  | PinBuyMessage
  | ItemGiveMessage
  | PinTravelCancelMessage
  | CoinsGiveMessage
  | TradeAnswerMessage
  | TradeCounterMessage
  | CabineCallMessage
  | PinPeekRequestMessage
  | PlayerLaserMessage
  | ClueReadMessage
  | CluePeersRequestMessage
  | ClueShowMessage
  | TokenPisoMessage
  | CallRaiseMessage
  | CallLowerMessage
  | PointActionMessage
  | LetterPeersRequestMessage
  | LetterSendMessage
  | ChatSendMessage
  | DiceRollMessage
  | PinLeverMessage
  | DoorPeekMessage
  | PinReadMessage
  | CenarioLidoMessage
  | SecretCheckAnswerMessage
  | ViewResyncMessage
  | ViewRejectedMessage
  | ViewPatchesMessage
  | ViewSwitchMessage
  | TokenActionRequestMessage
  | WaitSetMessage
  | WaitClearMessage
  | AwayMessage
  | RouteShowMessage
  | TokenHideRequestMessage
  | VehicleBoardMessage
  | VehicleLeaveMessage
  // FICHA DE PERSONAGEM: criar, editar e trocar imagem da própria (`protocoloDoPersonagem.ts`).
  | PersonagemPlayerMessage
  // LIVRO DE REGRAS: o pedido do livro do sistema, sob demanda (`protocoloDoLivro.ts`).
  | LivroPlayerMessage
  // MINIGAME DE DANÇA: pronto, lote de toques e placar final (`protocoloDaDanca.ts`).
  | DancaPlayerMessage
  // MINIGAME DE PESCA: pedir, pronto, vivo, lance e cesto (`protocoloDaPesca.ts`).
  | PescaPlayerMessage
  // BAÚ, CAIXA E BARRIL: abrir e venceu (`protocoloDoObjeto.ts`).
  | ObjetoPlayerMessage
  // PUZZLES: entrar, agir e sair (`protocoloDoPuzzle.ts`).
  | PuzzlePlayerMessage
  // DOCUMENTOS: ler (do papel no chão ou da lista) e lido (`protocoloDoDocumento.ts`).
  | DocumentoPlayerMessage
  // MINIGAME FOGO NA FLORESTA: pronto, entradas por tique, hash e placar (`protocoloDoFogo.ts`).
  | FogoPlayerMessage
  // MINIGAME BOLHA D'ÁGUA: pedir, pronto, placar e desistir (`protocoloDaBolha.ts`).
  | BolhaPlayerMessage
  // MINIGAME ALAVANCA DA PONTE: pedir, pronto, giro, pausa e desistir (`protocoloDaAlavanca.ts`).
  | AlavancaPlayerMessage
  // MINIGAME DE TIRO: pedir, pronto, vivo e resultado (`protocoloDoTiro.ts`).
  | TiroPlayerMessage
  // JOGOS DE MESA: abrir a mesa, desafiar, responder, lance por índice, desistir e assistir (`protocoloDoJogoDeMesa.ts`).
  | JogoDeMesaPlayerMessage
  | MyNotesSetMessage
  // COMPARTILHAR COM O MESTRE (B6): a medida ao vivo do jogador, só ao mestre (`protocoloDaMedida.ts`).
  | MedidaCompartilharMessage
  // BATALHA F1: "Passar a vez" e Desfazer uma linha do registro (`protocoloDaBatalha.ts`).
  | BatalhaPlayerMessage
  // BATALHA F2: agir, reagir, dano livre e armas levadas (`protocoloDaBatalha.ts`).
  | BatalhaAcaoPlayerMessage
  // Fase D do alcance: a mira aberta, leve como o laser (`protocoloDaBatalha.ts`); host antigo descarta o tipo.
  | BatalhaMiraMessage
  // BATALHA DRAGON BALL TALES: declarar, agir, responder, passar e desfazer (`protocoloDaBatalhaDBT.ts`).
  | BatalhaDBTPlayerMessage

/**
 * MINHAS NOTAS: a lista INTEIRA das anotações pessoais do jogador, de todos os
 * mapas (`lib/minhasNotas.ts`). O host guarda por jogador e devolve só a ele
 * (`mynotes.book`). Lista, e não "uma a mais": a volta de uma queda nunca
 * deixa o host com metade do caderno.
 */
export interface MyNotesSetMessage {
  type: 'mynotes.set'
  notes: PersonalNote[]
}

/**
 * MINHAS NOTAS, na volta e só ao próprio jogador: `mynotes.book` é a lista
 * guardada (na entrada e na volta, só quando há nota — como `clues.book`);
 * `mynotes.rejected` diz que a lista chegou antes do intervalo mínimo e não
 * foi guardada — a tela manda de novo.
 */
export type MyNotesHostMessage = { type: 'mynotes.book'; notes: PersonalNote[] } | { type: 'mynotes.rejected'; reason: 'too_soon' }

/** Valida o que o jogador recebe de MINHAS NOTAS. Lista torta recusa a mensagem inteira. */
export function parseMyNotesHostMessage(value: unknown): MyNotesHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'mynotes.rejected') return value.reason === 'too_soon' ? { type: 'mynotes.rejected', reason: 'too_soon' } : null
  if (value.type !== 'mynotes.book') return null
  const notes = parsePersonalNoteList(value.notes)
  return notes === null ? null : { type: 'mynotes.book', notes }
}

/**
 * Por que o pedido de esconder-se não virou ficha escondida. `denied`: o
 * mestre disse "Não". Os outros são do host, antes de perguntar: `pending`
 * (já há um esperando), `too_soon` (insistiu antes do intervalo) e
 * `unavailable` — genérico de propósito, para ficha que não é dele, que não
 * existe, que já está escondida ou cena pausada: um motivo por caso ensinaria ids.
 */
export type TokenHideRejection = 'denied' | 'pending' | 'too_soon' | 'unavailable'

export const TOKEN_HIDE_REJECTIONS: readonly TokenHideRejection[] = ['denied', 'pending', 'too_soon', 'unavailable']

/**
 * Por que a alavanca não moveu nada. `unavailable` junta pino inexistente, no
 * escuro, oculto e que não é alavanca. `stuck` junta porta ligada trancada,
 * alavanca solta e porta apagada: um motivo por caso diria ao jogador o
 * estado de uma porta que ele talvez nem veja.
 */
export type PinLeverRejection = 'unavailable' | 'far' | 'stuck'

export const PIN_LEVER_REJECTIONS: readonly PinLeverRejection[] = ['unavailable', 'far', 'stuck']

/**
 * Por que o host não levou o "Pegar" ao mestre. `unavailable` junta pino
 * inexistente, no escuro, oculto e que não é item — um motivo por caso diria
 * o que existe no escuro. `pending`: um pedido de item dele já espera.
 */
export type PinTakeRejection = 'unavailable' | 'far' | 'pending'

export const PIN_TAKE_REJECTIONS: readonly PinTakeRejection[] = ['unavailable', 'far', 'pending']

/**
 * Por que o host não levou o "Quero" ao mestre. `unavailable` junta banca
 * inexistente, no escuro, oculta, em outra cena, mercadoria inventada e que
 * acabou — um motivo por caso diria o que existe no escuro. `far`: nenhuma
 * ficha dele na banca. `pending`: um pedido de compra dele já espera.
 * `too_soon`: pediu de novo antes do intervalo mínimo. `no_coins` (Fase 5):
 * a mercadoria do Acervo custa mais que a bolsa da ficha dele.
 */
export type PinBuyRejection = 'unavailable' | 'far' | 'pending' | 'too_soon' | 'no_coins'

export const PIN_BUY_REJECTIONS: readonly PinBuyRejection[] = ['unavailable', 'far', 'pending', 'too_soon', 'no_coins']

/** Por que o "Dar a…" não valeu: colega longe, ou item/ficha que não servem. */
export type ItemGiveRejection = 'unavailable' | 'far'

export const ITEM_GIVE_REJECTIONS: readonly ItemGiveRejection[] = ['unavailable', 'far']

/**
 * Jogador leu o cartão do pino `pinId` (abriu, com o texto já chegado). Só o
 * id: o host confere que o pino saiu mesmo para ele antes de contar.
 */
export interface PinReadMessage {
  type: 'pin.read'
  pinId: string
}

/**
 * Resposta do jogador ao teste secreto `id`. Só o número: o host confere que
 * o pedido foi mesmo para ele antes de contar.
 */
export interface SecretCheckAnswerMessage {
  type: 'secret.check.answer'
  id: string
  result: number
}

/**
 * Por que o host recusou o pedido de porta do jogador. `wrong_side` (porta de
 * um lado, `DoorState.opensFrom`) é aditivo: jogador antigo descarta o motivo
 * desconhecido e só não vê o aviso; a porta não abre do mesmo jeito. `blocked`:
 * fechar com uma ficha que ele VÊ no vão (nunca diz qual). Também aditivo.
 * `no_peek`: o "Espiar pela porta" numa porta que o mestre marcou sem espiar
 * (`DoorState.semEspiar`) — só "não dá para espiar aqui", nada do outro lado.
 * Aditivo como os outros. `ja_trancada`: o "Trancar deste lado" numa porta
 * que já está trancada (pelo mestre ou pelo ferrolho de um colega, a mesma
 * resposta para os dois): só "Já está trancada", sem os botões do pedido de
 * quem quer entrar. Aditivo: jogador antigo descarta e não vê aviso.
 */
export type DoorToggleRejection = 'locked' | 'far' | 'not_visible' | 'wrong_side' | 'blocked' | 'no_peek' | 'ja_trancada'

/** Os motivos que esta versão conhece: o jogador descarta o resto (`isDoorToggleRejection`). */
export const DOOR_TOGGLE_REJECTIONS: readonly DoorToggleRejection[] = ['locked', 'far', 'not_visible', 'wrong_side', 'blocked', 'no_peek', 'ja_trancada']

export function isDoorToggleRejection(value: unknown): value is DoorToggleRejection {
  return DOOR_TOGGLE_REJECTIONS.some((reason) => reason === value)
}

/**
 * Por que o "Pagar a…" não valeu: `short` = a bolsa das fichas dele encostadas
 * não tem o bastante; `far` = colega longe; `unavailable` = ficha que não é de
 * colega, que ele não vê ou a própria — o mesmo motivo para os três.
 */
export type CoinsGiveRejection = 'unavailable' | 'far' | 'short'

export const COINS_GIVE_REJECTIONS: readonly CoinsGiveRejection[] = ['unavailable', 'far', 'short']

/**
 * Como a troca acabou, para quem a recebeu: `done` (itens e moedas já
 * trocaram de lado), `refused` (ele recusou, ou o mestre recusou a
 * contraproposta), `cancelled` (o mestre desistiu) e `unavailable` (ele não
 * tem mais o que pagar, ou a ficha mudou).
 */
export type TradeClosedResult = 'done' | 'refused' | 'cancelled' | 'unavailable'

export const TRADE_CLOSED_RESULTS: readonly TradeClosedResult[] = ['done', 'refused', 'cancelled', 'unavailable']

/**
 * Por que o host não levou o pedido da porta trancada ao mestre. `pending`: um
 * pedido de porta dele já espera; `not_locked`: a porta abre com o toque.
 * Porta inexistente ou no escuro respondem o mesmo `not_visible` do toque.
 */
export type DoorRequestRejection = 'pending' | 'far' | 'not_visible' | 'not_locked'

export const DOOR_REQUEST_REJECTIONS: readonly DoorRequestRejection[] = ['pending', 'far', 'not_visible', 'not_locked']

/** A resposta do mestre ao pedido da porta. Sem id de porta nem de cena: quem pediu já sabe qual foi. */
export type DoorRequestAnswer = 'opened' | 'denied'

/**
 * Por que o host recusou o pedido de passagem SEM levar ao mestre. Genérico de
 * propósito: pino inexistente, no escuro, sem destino ou cena sem token do
 * jogador respondem todos `unavailable` — um motivo por caso diria ao jogador
 * o que existe do outro lado. `pending`: ele já tem um pedido esperando;
 * `too_soon`: pediu de novo pelo mesmo pino antes do intervalo mínimo.
 * `far`: o pino está no recorte dele, mas nenhuma ficha dele encosta no pino
 * (`lib/doorReach.ts`, `tokenReachesPin`). Só sai para pino que ele já vê, e
 * antes de olhar o outro lado: não diz se o pino leva a algum lugar.
 * `congelado`: CONGELAR FICHA — só fichas DELE congeladas encostam no pino, ou
 * ele escolheu uma, ou uma congelada iria presa a quem passa (a bordo,
 * levada). Sai no lugar do `far` (mesma altura, antes do outro lado) ou no fim,
 * com a viagem já válida; também no "Deixar ir" de pedido feito antes de congelar.
 * `a_bordo`: VEÍCULO — a ficha dele que passaria vai a bordo sem dirigir (só
 * a motorista leva o veículo pelo pino); também no "Deixar ir" de pedido feito
 * antes de subir. Aditivo: jogador antigo ignora o motivo que não conhece.
 */
export type PinTravelRejection = 'unavailable' | 'pending' | 'too_soon' | 'far' | 'congelado' | 'a_bordo'

/**
 * Por que o pedido de passagem saiu da espera sem resposta do mestre:
 * `player` = o jogador desistiu; `far` = a ficha dele se afastou do pino.
 * Só o motivo: nem o pino nem o destino voltam ao jogador.
 */
export type PinTravelCancelReason = 'player' | 'far'

/**
 * A resposta do host à tentativa na fechadura: `ok` abriu. Recusa sem motivo é
 * "não abre" — a mesma para combinação errada, pino que não existe, no escuro
 * ou já aberto, para não dizer ao jogador o que existe. `too_soon`: tentou de
 * novo antes do intervalo mínimo, e a tentativa nem foi conferida.
 */
export interface PinAnswerResultMessage {
  type: 'pin.answer.result'
  pinId: string
  ok: boolean
  reason?: 'too_soon'
}

/**
 * Por que a marca não ficou. Genérico de propósito: longe da ficha, fora do
 * mapa, num ponto que o jogador não conhece ou numa zona oculta respondem
 * todos `unavailable` — um motivo por caso diria o que existe ali. `full`: ele
 * já deixou o teto de marcas nesta cena; `too_soon`: deixou outra há pouco.
 */
export type MarkPlaceRefusal = 'unavailable' | 'full' | 'too_soon'

/** A resposta do host a `mark.place`: ficou (`ok`) ou não, com o motivo. */
export type MarkPlaceResultMessage = { type: 'mark.place.result'; ok: true } | { type: 'mark.place.result'; ok: false; reason: MarkPlaceRefusal }

/**
 * Por que o host não deixou espiar. Genérico pelo mesmo motivo da passagem:
 * pino sem vista, longe, no escuro ou sem par respondem todos `unavailable`.
 * `too_soon`: espiou há pouco.
 */
export type PinPeekRejection = 'unavailable' | 'too_soon'

/** ESPIAR, na volta e só a quem pediu: o recorte do outro lado, ou a recusa. */
export type PeekHostMessage =
  | { type: 'pin.peek.view'; pinId: string; durationMs: number; view: Espiada }
  | { type: 'pin.peek.rejected'; pinId: string; reason: PinPeekRejection }

// Mestre -> jogador
/** Laser do mestre: lote de pontos (px de mundo) desde o último envio, ou `off` ao soltar. */
export type LaserMessage = { type: 'laser'; points: RegionPoint[] } | { type: 'laser'; off: true }

/**
 * Laser de um JOGADOR repassado pelo host a quem está na mesma cena. Como o
 * sinal, a mesa lê a FICHA, nunca a jogadora (o nome de entrada e a cor fixa
 * dela denunciavam o disfarce): `from` é o nome da ficha como os outros a veem
 * ('' = ficha sem nome para eles) e `color` a cor dela (sem cor, o cinza
 * neutro). `key` separa um rastro do outro: opaca, nova a cada gesto, nem nome
 * nem id de jogador — duas fichas de mesmo nome não se misturam. Sem `key`
 * (host antigo), o rastro se separa por `from`, que aí não pode vir vazio.
 */
export type RelayedLaserMessage = LaserMessage & { from: string; color: string; key?: string }

/** Recado do mestre a quem está numa cena. `id` novo = recado novo (substitui o que estiver aberto). */
export interface SceneNoteMessage {
  type: 'scene.note'
  id: string
  text: string
  /** Hora em que o mestre mandou (ms desde 1970, relógio do mestre). Ausente em mestre antigo. */
  at?: number
  /** Recado só para este jogador (ninguém mais na sala recebeu). Ausente = recado da cena. */
  onlyYou?: true
  /** CORREIO: bilhete de um colega (nome na sala). Vem sempre junto de `via`; os dois ausentes = recado do mestre. */
  from?: string
  via?: LetterVia
}

/**
 * ABALO: o texto da faixa DESTE jogador. `forte` = ele está na cena da origem
 * (vibra); `seta` só vem junto de `forte`, e só quando o mestre marcou um ponto
 * e a ficha dele está no mapa. Entra no caderno como um recado.
 */
export interface AbaloMessage {
  type: 'abalo'
  id: string
  text: string
  at: number
  forte: boolean
  seta?: AbaloSeta
}

/** "Mostrar agora a…": o cartão de um ponto de interesse, aberto sozinho na tela de quem recebe. */
export interface PinShowMessage {
  type: 'pin.show'
  pin: PinCard
}

/** Um recado guardado no caderno do jogador. Nada da cena: só o que ele leu e quando. */
export interface NoteEntry {
  id: string
  text: string
  at: number
  /** CORREIO: quem escreveu o bilhete e por onde veio. Ausentes = recado do mestre. */
  from?: string
  via?: LetterVia
}

/** O caderno inteiro do jogador, do mais antigo ao mais novo, mandado quando ele entra ou volta. */
export interface NotebookMessage {
  type: 'notes.book'
  notes: NoteEntry[]
  /**
   * CORREIO: ids (entre os de `notes`) do que chegou sem o jogador ver —
   * bilhete entregue com ele fora do ar ou aguardando sem ficha. O cliente
   * acende o não lido deles. Ausente = o caderno é só história.
   */
  unread?: string[]
}

/** Recados que chegaram à cena do jogador enquanto ele estava fora do ar, do mais antigo ao mais novo. */
export interface NotesAwayMessage {
  type: 'notes.away'
  notes: NoteEntry[]
}

/** Texto da Sala na primeira entrada: `id` é o da `Region` (já vai no snapshot), `title` o nome que o jogador pode ver. */
export interface RoomTextMessage {
  type: 'room.text'
  id: string
  title: string
  text: string
}

/**
 * Uma pista no caderno do jogador. `id` é do HOST (não é o do pino nem o da
 * Sala). `from`: o colega que mostrou; ausente = o próprio jogador leu.
 */
export interface ClueEntry {
  id: string
  title: string
  /** Pode vir vazio: cartão só com foto. */
  text: string
  /** Só `data:image/...`; `null` = sem foto. */
  image: string | null
  at: number
  from?: string
  /**
   * LUGARES: o lugar (o `snapshot.place` DESTE jogador) onde a pista entrou
   * no caderno — é por ele que a aba Lugares agrupa as pistas por mapa. Nunca
   * o id nem o nome da cena. Ausente = mestre antigo, ou lugar desconhecido.
   */
  place?: string
  /**
   * "!" CENÁRIO (P4): a pista é o texto de um lugar lido ("Ler de novo" abre
   * a revelação outra vez). "?" FALAS (P5): `fala` = uma entrada que o mestre
   * disse ou que o jogador leu livre, com o texto COMO FOI DITO (mudar depois
   * no Prelúdio não reescreve o caderno). Ausente = a pista de sempre.
   */
  tipo?: 'cenario' | 'fala'
  /** Só na `fala`: quem disse ("Bento"). */
  quem?: string
}

/**
 * "LER AGORA" (P4): o mestre lê o cenário do pino `pinId` para este jogador.
 * A tela dele abre a revelação datilografada com o nome e o texto, já tirados
 * do recorte (`pinCardForPlayer`). Nada da cena além disso.
 */
export interface CenarioLerMessage {
  type: 'cenario.ler'
  pinId: string
  nome: string
  texto: string
}

/** O jogador fechou a revelação do cenário `pinId` (leu ou pulou até o fim). Só o id: o host confere. */
export interface CenarioLidoMessage {
  type: 'cenario.lido'
  pinId: string
}

/** Valida o `cenario.ler` que o jogador recebe: forma errada recusa a mensagem inteira. */
export function parseCenarioLer(value: unknown): CenarioLerMessage | null {
  if (!isRecord(value) || value.type !== 'cenario.ler') return null
  const { pinId, nome, texto } = value
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH) || !isBoundedString(nome, 0, CLUE_TITLE_MAX_LENGTH) || !isBoundedString(texto, 0, CLUE_TEXT_MAX_LENGTH)) return null
  return { type: 'cenario.ler', pinId, nome, texto }
}

/** A pista que o host acabou de guardar para este jogador (nova, ou lida de novo). */
export interface ClueAddedMessage {
  type: 'clue.added'
  clue: ClueEntry
}

/** O caderno de pistas inteiro, da mais antiga à mais nova, mandado quando o jogador entra ou volta. */
export interface CluebookMessage {
  type: 'clues.book'
  clues: ClueEntry[]
}

/** Um colega da mesma cena mostrou uma pista. Ela já está no caderno de quem recebe. */
export interface ClueShownMessage {
  type: 'clue.shown'
  from: string
  clue: ClueEntry
}

/**
 * Por que o host recusou o movimento: as recusas da validação do mapa, mais
 * `paused` — a cena do jogador está pausada (o mestre está com outro grupo) —
 * e as do trecho de caminhada (`MotivoDaCaminhada`: chave da cena desligada,
 * trecho fora do que ele conhece). Jogador antigo desfaz sem frase.
 */
export type TokenMoveRejectionReason = TokenMoveRejection | 'paused' | MotivoDaCaminhada

/** A cena do jogador está (ou deixou de estar) pausada pelo mestre. */
export interface ScenePausedMessage {
  type: 'scene.paused'
  paused: boolean
}

/** Onde um companheiro está, visto por quem recebe: mesma cena, outra cena, ou desconectado. */
export type PartyWhere = 'aqui' | 'longe' | 'fora'

export interface PartyMember {
  playerId: string
  name: string
  where: PartyWhere
  /**
   * As fichas DESTE colega que quem recebe já vê no recorte dele agora (as
   * mesmas do `partyTokens` do snapshot). É por elas que o chat mostra a foto
   * de quem falou sem levar imagem na mensagem. Ausente = nenhuma à vista.
   * Nunca leva ficha que ele não vê: a lista não conta quem está no escuro.
   */
  tokenIds?: string[]
}

/** Teto de fichas de um colega na lista: acima disto é lixo, não mesa. */
export const PARTY_TOKEN_IDS_MAX = 16

/** Os OUTROS jogadores da mesa, na ordem de chegada. Quem recebe nunca está na lista. */
export interface PartyUpdateMessage {
  type: 'party.update'
  members: PartyMember[]
}

/** Teto da lista: a mesa tem de 4 a 7 jogadores; acima disto a mensagem é lixo, não mesa. */
export const PARTY_MAX_MEMBERS = 32
/** Folga para o " (n)" que o `uniqueName` do host soma a nome repetido. */
const PARTY_NAME_SUFFIX_MAX = 8

/**
 * Onde está a mão do jogador, do lado do mestre: `waiting` (na fila, com o
 * motivo que vale), `seen` (o mestre marcou Visto) ou `too_soon` (baixou e
 * levantou antes do intervalo: nada entrou na fila).
 */
export type CallStateMessage = { type: 'call.state'; state: 'waiting'; reason: CallReason } | { type: 'call.state'; state: 'seen' } | { type: 'call.state'; state: 'too_soon' }

/** Resposta do mestre ao chamado: um recado SÓ para quem chamou. */
export interface CallReplyMessage {
  type: 'call.reply'
  id: string
  text: string
}

/** Os colegas que jogam na mesma cena agora, pelo nome na sala. */
export interface CluePeersMessage {
  type: 'clue.peers'
  names: string[]
}

/**
 * Por que a pista não saiu, quando o motivo não conta nada sobre onde o colega
 * está: `too_soon` = outra pista saiu há menos de 1 s (o colega está na cena;
 * é só tocar de novo). Ausente = "não chegou", sem dizer por quê.
 */
export type ClueShowRefusal = 'too_soon'

/** A pista chegou (`ok`) ou não ao colega `to` — ele saiu da cena, da sala, ou a pista não era de quem pediu. */
export interface ClueShowResultMessage {
  type: 'clue.show.result'
  to: string
  ok: boolean
  /** Só em `ok: false`, e só com motivo que não revela a cena. Mestre antigo não manda. */
  reason?: ClueShowRefusal
}

export type ClueHostMessage = ClueAddedMessage | CluebookMessage | ClueShownMessage | CluePeersMessage | ClueShowResultMessage

/**
 * ALARME PARA VÁRIAS CENAS: aviso urgente que fica na tela até o mestre
 * encerrar. `id` novo = alarme novo (substitui o aberto). Nunca leva as cenas
 * escolhidas: quem recebe já está numa delas, e a lista diria que as outras existem.
 */
export interface SceneAlarmMessage {
  type: 'scene.alarm'
  id: string
  text: string
}

/**
 * Um colega da mesma cena mostrou um caminho: pode passar pelo que quem recebe
 * ainda não viu (a névoa dele cobre a planta), mas nunca por zona oculta ativa
 * nem sala secreta. `from`/`color` como no laser.
 */
export interface RouteShownMessage {
  type: 'route.shown'
  from: string
  color: string
  points: RegionPoint[]
}

/** O caminho chegou (`ok`) ou não ao colega `to`. Mesma regra de `clue.show.result`: motivo só quando não revela a cena. */
export interface RouteShowResultMessage {
  type: 'route.show.result'
  to: string
  ok: boolean
  reason?: ClueShowRefusal
}

export type RouteHostMessage = RouteShownMessage | RouteShowResultMessage

/** Fim do alarme `id`: o jogador tira o aviso SÓ se ainda for este (um fim atrasado não apaga o novo). */
export interface SceneAlarmEndMessage {
  type: 'scene.alarm.end'
  id: string
}

/** Uma ficha que quem está sem personagem pode pedir: só o id e o nome — nem cena, nem posição. */
export interface SeatOption {
  tokenId: string
  name: string
}

/** As fichas livres, para quem está sem personagem. Lista vazia = nenhuma a escolher. */
export interface SeatOptionsMessage {
  type: 'seat.options'
  tokens: SeatOption[]
}

/** Teto da lista de fichas livres: acima disto a mensagem é lixo, não mesa. */
export const SEAT_OPTIONS_MAX = 64
/** Teto do nome de ficha na lista, em unidades UTF-16 (o host corta antes de mandar). */
export const SEAT_OPTION_NAME_MAX_LENGTH = 64

/**
 * Onde está o pedido de ficha: `pending` (o mestre vai responder), `denied`
 * (o mestre disse não), `unavailable` (a ficha já não está livre, ou quem
 * pediu já joga) e `too_soon` (pediu de novo logo depois de um não).
 */
export type SeatClaimState = 'pending' | 'denied' | 'unavailable' | 'too_soon'

const SEAT_CLAIM_STATES: readonly SeatClaimState[] = ['pending', 'denied', 'unavailable', 'too_soon']

export function isSeatClaimState(value: unknown): value is SeatClaimState {
  return SEAT_CLAIM_STATES.some((state) => state === value)
}

/** O nome da ficha cortado no teto da lista, pela mesma regra do recado. */
export function clampSeatOptionName(name: string): string {
  return clampTextTo(name, SEAT_OPTION_NAME_MAX_LENGTH)
}

/**
 * Ruído que o jogador ouviu: de que lado veio, visto da ficha dele. Sem
 * posição, distância nem fonte — o host já decidiu tudo isso (`fogFilter.ts`).
 */
export interface NoiseMessage {
  type: 'noise'
  id: string
  dir: NoiseDirection
}

/** Pedido de teste secreto a este jogador. `label` é o nome que o mestre deu ("Percepção"). */
export interface SecretCheckMessage {
  type: 'secret.check'
  id: string
  label: string
}

/** O mestre encerrou o teste `id`: o cartão de quem não respondeu fecha. */
export interface SecretCheckClosedMessage {
  type: 'secret.check.closed'
  id: string
}

/**
 * `table_full`: já há `MAX_TABLE_SCREENS` telas da mesa na sala (`hostSession.ts`).
 * `bad_table_key`: tela da mesa sem a chave do link da TV, ou com outra.
 */
/** CORREIO: os colegas da sala, pelo nome. Nada de cena nem de status: só o nome. */
export interface LetterPeersMessage {
  type: 'letter.peers'
  names: string[]
}

/**
 * Por que o bilhete não saiu, quando o motivo não conta nada de ninguém:
 * `too_soon` = outro bilhete saiu há pouco; `full` = o mestre ainda não
 * respondeu aos bilhetes que esperam. Ausente = "não saiu", sem dizer por quê.
 */
export type LetterSendRefusal = 'too_soon' | 'full'

/** O bilhete chegou ao MESTRE (`ok`) ou não. Se ele entrega ou intercepta, o remetente não fica sabendo. */
export interface LetterSendResultMessage {
  type: 'letter.send.result'
  to: string
  ok: boolean
  reason?: LetterSendRefusal
}

export type LetterHostMessage = LetterPeersMessage | LetterSendResultMessage

/**
 * CHAT: uma mensagem como todos a leem. `from` é o nome do jogador na sala;
 * `mentions` são os nomes (ou `mestre`) que o host confirmou, e a cópia que
 * vai a cada jogador leva só o nome dele, se foi marcado. Nunca leva a cena
 * nem o id de quem falou. `fromMaster` = quem falou foi o mestre (só no
 * Global): a marca vem do host, nunca do nome, para um jogador chamado
 * "Mestre" não se passar por ele.
 */
export interface ChatEntry {
  id: string
  at: number
  from: string
  text: string
  mentions: string[]
  fromMaster?: true
}

/** CHAT: as últimas mensagens do canal, a quem entra na sala ou troca de cena. Troca a lista inteira. */
export interface ChatHistoryMessage {
  type: 'chat.history'
  channel: ChatChannel
  messages: ChatEntry[]
}

/** CHAT: uma mensagem nova no canal, para todos que o ouvem (quem falou inclusive). */
export interface ChatMsgMessage {
  type: 'chat.msg'
  channel: ChatChannel
  msg: ChatEntry
}

/**
 * Por que a mensagem não saiu: `too_soon` = rápido demais; `no_scene` = a
 * ficha não está em cena nenhuma (só o Global vale); `not_seated` = sem
 * ficha: quem aguarda o mestre não tem chat. Ausente = "não saiu" (é o que
 * volta ao `chat.send` torto de quem entrou, se o `reqId` dá para ler).
 */
export type ChatSendRefusal = 'too_soon' | 'no_scene' | 'not_seated'

/** A mensagem de `reqId` saiu (`ok`) ou não. */
export interface ChatSendResultMessage {
  type: 'chat.send.result'
  reqId: string
  ok: boolean
  reason?: ChatSendRefusal
}

/** CHAT: o mestre apagou a linha `id` do canal: ela some da tela. */
export interface ChatDeleteMessage {
  type: 'chat.delete'
  channel: ChatChannel
  id: string
}

export type ChatHostMessage = ChatHistoryMessage | ChatMsgMessage | ChatSendResultMessage | ChatDeleteMessage

/**
 * `table_full`: já há `MAX_TABLE_SCREENS` telas da mesa na sala (`hostSession.ts`).
 * `bad_table_key`: tela da mesa sem a chave do link da TV, ou com outra.
 */
export type HostErrorReason = 'bad_code' | 'invalid_message' | 'not_joined' | 'already_joined' | 'table_full' | 'bad_table_key' | 'account_required'

/**
 * CONTAS DOS JOGADORES: por que a entrada com conta foi recusada. Nome que não
 * tem conta e PIN errado são o MESMO `invalid` — um motivo por caso ensinaria
 * quais nomes têm conta. `locked`: tentativas demais (`retryInS` diz quanto
 * esperar). `device`: o aparelho não está mais lembrado (o mestre o esqueceu).
 * `unavailable`: esta sala não confere conta (a Visão de jogador do mestre).
 */
export type AccountRefusedReason = 'invalid' | 'locked' | 'device' | 'unavailable'

export type AccountHostMessage =
  // Vai UMA vez, logo depois do `welcome` da entrada com PIN: o mestre só guarda o hash.
  | { type: 'account.device'; token: string }
  | { type: 'account.refused'; reason: AccountRefusedReason; retryInS?: number }

const ACCOUNT_REFUSED_REASONS: readonly AccountRefusedReason[] = ['invalid', 'locked', 'device', 'unavailable']
/** Teto do `retryInS`: o bloqueio mais longo é de minutos (`net/entradaComConta.ts`). */
const ACCOUNT_RETRY_MAX_S = 24 * 60 * 60

/** O lado do jogador: `account.device` e `account.refused`, ou `null` se torto. */
export function parseAccountHostMessage(value: unknown): AccountHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'account.device') {
    return typeof value.token === 'string' && APARELHO_TOKEN_PADRAO.test(value.token) ? { type: 'account.device', token: value.token } : null
  }
  if (value.type !== 'account.refused') return null
  const reason = ACCOUNT_REFUSED_REASONS.find((known) => known === value.reason)
  if (reason === undefined) return null
  const { retryInS } = value
  const retry = typeof retryInS === 'number' && Number.isInteger(retryInS) && retryInS > 0 && retryInS <= ACCOUNT_RETRY_MAX_S ? { retryInS } : {}
  return { type: 'account.refused', reason, ...retry }
}

/**
 * COLEÇÃO DE PISTAS: todas as coleções deste jogador, mandadas na entrada e a
 * cada peça nova. Substitui a lista inteira (é pequena e idempotente).
 */
export interface ColecoesMessage {
  type: 'colecoes'
  colecoes: ColecaoProgresso[]
}

/**
 * LINHA 6 DA FILA DO LABORATÓRIO (a (g) da LC-3c fora da batalha, bloco 19):
 * as condições criadas pelo mestre que as fichas DELE nomeiam (o pente, a
 * mochila, os cartões; `lib/condicoes/criadasNasFichas.ts`), no recorte do
 * jogador: sem o "Confira" e sem a origem. A da ficha de outro jogador e a do
 * NPC não vão. Mandada na entrada (se houver), quando a lista do mestre muda e
 * quando a ficha dele muda; substitui a lista inteira. A mochila lê daqui o que
 * a criada faz ("perde 7 de vida"), não "o mestre narra".
 */
export interface CondicoesCriadasMessage {
  type: 'condicoes.criadas'
  condicoes: CondicaoPropria[]
}

/**
 * Um colega (ou o mestre por ele) passou o mapa: o trecho que `from` explorou
 * já está na memória de quem recebe e vem no snapshot seguinte. Só o nome de
 * quem passou — nem cena, nem posição.
 */
export interface MapSharedMessage {
  type: 'map.shared'
  from: string
}

/** O mapa chegou (`ok`) ou não ao colega `to`. `too_soon`: outro mapa saiu há pouco; o colega segue na cena. */
export interface MapShareResultMessage {
  type: 'map.share.result'
  to: string
  ok: boolean
  reason?: 'too_soon'
}

/**
 * MAPA DE PAPEL: o mestre gravou Salas na memória deste jogador. Só o tipo —
 * nem cena, nem Sala, nem título: as Salas chegam no `explored` do snapshot
 * quando ele estiver na cena delas.
 */
export interface MapGivenMessage {
  type: 'map.given'
}

export type MapShareHostMessage = MapSharedMessage | MapShareResultMessage | MapGivenMessage

/**
 * AGIR SOBRE UMA FICHA, na volta. Só `reqId`, o veredito e, no `answer`, o
 * texto que o mestre escreveu para ESTE jogador (`reply`, até
 * `TOKEN_ACTION_REPLY_MAX_LENGTH`; ausente = sem texto): nem o nome da ficha
 * (o jogador já sabe qual tocou, pelo nome que ELE vê), nem a cena, nem o que o
 * mestre chama aquela ficha. Vai só a quem pediu.
 */
export type TokenActionHostMessage =
  | { type: 'token.action.rejected'; reqId: string; reason: TokenActionRejection }
  | { type: 'token.action.answer'; reqId: string; accepted: boolean; reply?: string }
  | TokenActionNoticeMessage

/**
 * AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou ("Deixar") o pedido de
 * um colega sobre a ficha DESTE jogador. Vai só ao dono da ficha-alvo, e só
 * depois do "Deixar" — pedido recusado não aconteceu. `from` é o nome do
 * colega na sala (o mesmo do chat); `tokenId` é a ficha DELE que foi o alvo;
 * `text` é o que o colega escreveu. Nunca a resposta do mestre, a cena ou a
 * distância.
 */
export interface TokenActionNoticeMessage {
  type: 'token.action.notice'
  from: string
  action: TokenAction
  tokenId: string
  text: string
}

/** ENCONTRO MARCADO: a espera de quem recebe (`null` = não espera). Só vai ao próprio jogador. */
export interface WaitStateMessage {
  type: 'wait.state'
  wait: MinhaEspera | null
}

/** ENCONTRO MARCADO: a espera acabou, e por quê. Só vai a quem esperava. */
export type WaitEndedMessage = { type: 'wait.ended' } & FimDaEspera

export type WaitHostMessage = WaitStateMessage | WaitEndedMessage

/**
 * `waiting` (ENCONTRO MARCADO): ids das fichas DESTE recorte cujo dono espera
 * alguém. Aditivo e só quando há alguma: ausente = nenhuma ficha esperando.
 */
export type HostMessage =
  // `name`: nome EFETIVO na sala, que pode não ser o que o jogador digitou.
  | { type: 'welcome'; playerId: string; resumeToken: string; name: string }
  | { type: 'lobby.waiting' }
  // `batalha` (MODO BATALHA, B4): a cena DELE está em batalha. Fora do `patch`. Ausente = fora da batalha.
  // `caminhos` (MODO BATALHA, B6): o caminho andado que ele pode ver (`lib/batalha/caminhoAndado.ts`). Só em batalha; fora do `patch`.
  // `partyTokens` (ITEM PEGÁVEL): das fichas que ele recebeu, as de OUTROS jogadores — o "Dar a…" não oferece NPC.
  // `hazards` (ZONA DE PERIGO): só o que o jogador enxerga agora, e só quando há algum (`PlayerMapView.hazards`).
  // `sceneName`: o NOME PARA OS JOGADORES da cena onde ele está ("Onde estou").
  // Ausente = a cena não tem nome público (ou mapa solto, ou mestre antigo).
  // `place`/`places`: LUGARES, ids do host para as memórias dele (ver o topo).
  // `gatilhos` (GATILHO DE ÁREA): só o revelado pelo mestre, e só quando há algum (`PlayerMapView.gatilhos`).
  // `andares` (MAPA POR ANDARES): só quando a cena dele é andar de um prédio e ele já esteve em outro andar dele.
  // `luz` (DIA/TARDE/NOITE): o período da cena DELE e a tinta desse período (cor e força), nada mais
  // (`luzParaJogador`). Ausente = dia (ou mestre sem período): o snapshot fica igual ao de antes.
  // Nunca a hora: o relógio de campanha saiu (Luz L1); o `relogio` de mestre antigo é ignorado.
  // `glimpses`: cone pelo vão de prédio com teto (`PlayerMapView.glimpses`).
  // Aditivo: ausente = telhado inteiro, que é o que o mestre antigo manda.
  // `elsewhere` (MINHAS FICHAS EM OUTRAS CENAS): as fichas dele em outra cena.
  // `peek`: aditivo — só sai com uma ficha do jogador no vão de porta aberta de prédio de teto fechado.
  // `waiting` (ENCONTRO MARCADO): ver o comentário acima de `HostMessage`.
  // `porAtravessar` (PORTAS POR ATRAVESSAR): ids de portas que JÁ vão em `map.walls` com um lado ainda na névoa
  // para ele (`PlayerMapView.portasPorAtravessar`), só quando há alguma. Jogador antigo ignora; mestre antigo não manda.
  // `olhares` (QUEDA DO ALCANCE, peça D das sombras): o centro e o alcance de cada olhar das fichas DELE e quais anéis
  // de `vision` são do olho (`PlayerMapView.olhares`), só quando há algum; viaja no `patch`. Jogador antigo ignora.
  // `alto` (TERRENO ALTO, `lib/terrenoAlto.ts`): o piso de baixo visto de cima e as fichas do piso de cima, só quando
  // há algo; no `patch` vai só o que mudou (`PatchDoAlto`, `net/viewPatch.ts`). Jogador antigo ignora.
  // `ondas` (CEGUEIRA): o centro de quem um olho cego dele sente e não vê (`PlayerMapView.ondas`): só x/y, nunca
  // id nem nome; só quando há alguma; viaja no `patch`. Jogador antigo ignora.
  | { type: 'snapshot'; rev: number; map: MapData; vision: RegionPoint[][]; explored: ExploredWire; ownTokens: string[]; concealed: RegionPoint[][]; batalha?: true; caminhos?: CaminhosDaBatalha; partyTokens?: string[]; hazards?: PlayerHazard[]; sceneName?: string; place?: string; places?: string[]; gatilhos?: PlayerAreaTrigger[]; andares?: FloorsWire; luz?: LuzDoJogador; glimpses?: RegionPoint[][]; elsewhere?: OwnTokenElsewhere[]; peek?: RoofPeek; waiting?: string[]; porAtravessar?: string[]; olhares?: OlharDaVisao[]; ondas?: RegionPoint[]; alto?: TerrenoAlto }
  | { type: 'delta'; rev: number; map: MapData; vision: RegionPoint[][]; explored: ExploredWire; ownTokens: string[]; concealed: RegionPoint[][]; partyTokens?: string[]; hazards?: PlayerHazard[]; sceneName?: string; place?: string; places?: string[]; gatilhos?: PlayerAreaTrigger[]; andares?: FloorsWire; luz?: LuzDoJogador; glimpses?: RegionPoint[][]; elsewhere?: OwnTokenElsewhere[]; peek?: RoofPeek; waiting?: string[]; porAtravessar?: string[]; olhares?: OlharDaVisao[]; ondas?: RegionPoint[]; alto?: TerrenoAlto }
  // Só o que mudou desde a tela `base` desta conexão (ver o topo do arquivo).
  | ({ type: 'patch'; rev: number; base: number } & ViewPatch)
  // ZONA DE PERIGO: a ficha DESTE jogador entrou num perigo. Só o tipo — nem a sala, nem a zona.
  | { type: 'hazard.entered'; kind: HazardKind }
  // `landing`: a ficha parou em outro lugar que não o pedido, e por quê (ficha sem chão => chão mais próximo).
  // `blocos` (MODO BATALHA, B4): os blocos que o host contou neste movimento; o cliente só mostra.
  // Em batalha (x, y) é o centro da casa e pode ficar antes do pedido: a ficha parou na última
  // casa legal, sem motivo (`lib/batalha/movimentoEmBatalha.ts`). Ausente = fora da batalha.
  | { type: 'token.move.accepted'; reqId: string; x: number; y: number; landing?: TokenMoveLanding; blocos?: number }
  // MODO BATALHA (B4): o mestre ligou a batalha na cena; vai aos jogadores da cena e à tela da
  // mesa que a mostra, uma vez. `transicao`: id da animação de abertura escolhida; `texto`: o
  // nome que aparece nela (ex.: "Royals"). Os dois opcionais: ausente = sem animação ou sem texto.
  | BatalhaIniciadaMessage
  // LARGADA COMBINADA: a ordem de tocar a abertura do `preparo` (ver `CutsceneTocarMessage`). Jogador antigo ignora.
  | CutsceneTocarMessage
  // AQUECER PELA INTENÇÃO: baixar e pré-compilar a abertura que o mestre escolheu (ver `CutsceneAquecerMessage`). Jogador antigo ignora.
  | CutsceneAquecerMessage
  // CUTSCENE EM VÍDEO: baixar, tocar junto e parar o vídeo do mestre (ver `CutsceneVideoPrepararMessage`). Jogador antigo ignora.
  | CutsceneVideoPrepararMessage
  | CutsceneVideoTocarMessage
  | CutsceneVideoPararMessage
  | { type: 'token.move.rejected'; reqId: string; reason: TokenMoveRejectionReason }
  // VEÍCULO: o "Subir"/"Descer" não valeu, e por quê (`VehicleRejection`). Aceito não tem resposta: vem no snapshot.
  | { type: 'vehicle.rejected'; reason: VehicleRejection }
  // `unheard`: só no eco de quem sinalizou (sai tracejado). Quer dizer "nenhum colega que você vê AGORA
  // está vendo este ponto" (ou o ponto está fora da sua visão atual, ou numa zona oculta/teto seu).
  // NÃO quer dizer "ninguém recebeu": colega fora de vista que já explorou o ponto recebe e o eco
  // sai tracejado; dentro de sala secreta ninguém recebe e o eco sai cheio. Não troque por
  // "ninguém recebeu" (`toOthers.length === 0`): vaza sala secreta, planta e presença (`echoHeard`).
  | { type: 'signal'; x: number; y: number; from: string; color: string; unheard?: true }
  | DestinationsMessage
  // `key` (CHAVE ABRE PORTA): só no `locked`, só para quem encosta na porta
  // com o item que a abre — o nome do item, que ele já carrega. Aditivo:
  // jogador antigo ignora e lê "Trancada".
  | { type: 'door.toggle.rejected'; wallId: string; reason: DoorToggleRejection; key?: string }
  | { type: 'door.request.rejected'; wallId: string; reason: DoorRequestRejection }
  // `reply` (caça J3): a "Resposta só para <jogador>" do mestre, só a quem pediu. Aditivo: jogador antigo ignora.
  | DoorRequestAnswerMessage
  // ESCONDER-SE: só a quem pediu. Aceito não tem mensagem: a ficha chega com `secret` no snapshot dele.
  | { type: 'token.hide.rejected'; reason: TokenHideRejection }
  | { type: 'pin.travel.rejected'; reason: PinTravelRejection }
  // ITEM PEGÁVEL. `nome` só no `taken`: o jogador lê o que agora carrega.
  | { type: 'pin.take.rejected'; reason: PinTakeRejection }
  // `imagem` (21/11/2026): a referência de mídia do item pego, para a miniatura
  // do aviso; só no `taken`, quando o item já é dele (a estrelinha não a manda antes).
  | { type: 'pin.take.answer'; answer: 'taken'; nome: string; imagem?: string }
  | { type: 'pin.take.answer'; answer: 'denied' }
  // LOJA COM PREÇOS, só a quem pediu. `nome` só no `sold`: o que agora está na mochila dele.
  | { type: 'pin.buy.rejected'; reason: PinBuyRejection }
  | { type: 'pin.buy.answer'; answer: 'sold'; nome: string }
  | { type: 'pin.buy.answer'; answer: 'denied' }
  | { type: 'item.give.rejected'; reason: ItemGiveRejection }
  // Fase 8: a resposta ao `item.usar`, só a quem pediu; `motivo` só na recusa.
  | { type: 'item.usar.result'; reqId: string; ok: boolean; motivo?: string }
  // DAR ITEM (decisão 8): o aviso de quem deu e de quem recebeu. Aditivo.
  | ItemGivenMessage
  // MOEDAS E TROCA, só a quem pagou ou a quem a oferta foi feita.
  | { type: 'coins.give.rejected'; reason: CoinsGiveRejection }
  | TradeOfferMessage
  | TradeClosedMessage
  // ALAVANCA. `pulled` não diz qual porta nem se abriu ou fechou: a porta
  // ligada pode estar fora da vista, e o jogador só vê o que o recorte mostra.
  | { type: 'pin.lever.answer'; answer: 'pulled' }
  | { type: 'pin.lever.rejected'; reason: PinLeverRejection }
  // `text`: o motivo curto do "Não, porque…" (até `TRAVEL_DENY_TEXT_MAX_LENGTH`).
  // Aditivo: jogador antigo ignora o campo e lê o "não deixou" de sempre.
  | { type: 'pin.travel.denied'; text?: string }
  | { type: 'pin.travel.cancelled'; reason: PinTravelCancelReason }
  | PinAnswerResultMessage
  | MarkPlaceResultMessage
  // A passagem livre caiu em pedido ao mestre (barrada do outro lado): o
  // jogador troca "Passando…" por "Aguardando o mestre…". Não diz por quê nem
  // quem barrou. Aditivo: jogador antigo ignora e continua lendo "Passando…".
  | { type: 'pin.travel.pending' }
  // `by: 'master'`: o mestre levou o jogador sem pedido ("Mandar para…" do
  // painel Grupo). Aditivo: jogador antigo ignora o campo e lê "Você chegou".
  // `by: 'gather'`: também sem pedido, mas pelo "Reunir o grupo aqui" de um
  // pino — o aviso diz que o GRUPO foi reunido, e continua sem dizer onde.
  // `chegada` (TEXTO DE CHEGADA DA CENA): o texto que o mestre escreveu na cena
  // de destino, só quando há. Vai SÓ a quem chega, uma vez — o snapshot nunca
  // o leva (`lib/fogFilter.ts`). Aditivo: jogador antigo ignora o campo.
  // `tokenId`: só no ATALHO NA MESMA CENA, a ficha DELE que atravessou — o
  // mapa não muda, e a tela precisa saber qual ficha centrar. Aditivo.
  // `by: 'veiculo'`: VEÍCULO — a ficha dele foi a bordo do veículo que OUTRO
  // jogador dirigiu pelo pino; não diz quem dirigiu nem qual veículo. Jogador
  // antigo não conhece o valor e lê "Você chegou".
  | { type: 'scene.changed'; by?: 'master' | 'gather' | 'veiculo'; chegada?: string; tokenId?: string }
  | LaserMessage
  | RelayedLaserMessage
  | SceneNoteMessage
  | AbaloMessage
  | RoomTextMessage
  | NotebookMessage
  | NotesAwayMessage
  | ClueHostMessage
  | SceneAlarmMessage
  | SceneAlarmEndMessage
  | ScenePausedMessage
  | PartyUpdateMessage
  | CallStateMessage
  | CallReplyMessage
  // Resposta do mestre à AÇÃO NO PONTO, só para quem pediu. Leva só a ação e
  // a resposta: nem o ponto, nem a sala, nem a cena que o mestre leu.
  | { type: 'point.action.answer'; action: PointActionKind; answer: PointActionAnswer }
  | { type: 'point.action.rejected'; reason: PointActionRejection }
  | LetterHostMessage
  | ChatHostMessage
  | DiceRolledMessage
  | SeatOptionsMessage
  // Só a quem pediu a ficha; a aceitação chega como o mapa, com a ficha dele.
  | { type: 'seat.claim.state'; state: SeatClaimState }
  | NoiseMessage
  | SecretCheckMessage
  | SecretCheckClosedMessage
  | ColecoesMessage
  | CondicoesCriadasMessage
  | MapShareHostMessage
  | TokenActionHostMessage
  | MyNotesHostMessage
  | WaitHostMessage
  // VOLTO JÁ: o estado que o host guarda. `travelPending`: o pedido dele ainda espera o mestre.
  | { type: 'away'; away: boolean; travelPending?: true }
  | RouteHostMessage
  | PinShowMessage
  | CenarioLerMessage
  | PeekHostMessage
  // FICHA DE PERSONAGEM: o sistema, os personagens DESTE jogador e a resposta aos pedidos dele.
  | PersonagemHostMessage
  // LIVRO DE REGRAS: as partes do livro pedido, ou a recusa.
  | LivroHostMessage
  // MINIGAME DE DANÇA: convite, estado, começar, pausa, colegas e desfecho (`protocoloDaDanca.ts`).
  | DancaHostMessage
  // MINIGAME DE PESCA: convite, estado, pausa e encerramento (`protocoloDaPesca.ts`).
  | PescaHostMessage
  // BAÚ, CAIXA E BARRIL: o jogo, o desfecho e a recusa (`protocoloDoObjeto.ts`).
  | ObjetoHostMessage
  // PUZZLES: a vista, a recusa, o castigo, o desfecho e o fechado (`protocoloDoPuzzle.ts`).
  | PuzzleHostMessage
  // DOCUMENTOS: o documento como ele lê, e a recusa (`protocoloDoDocumento.ts`).
  | DocumentoHostMessage
  // MINIGAME FOGO NA FLORESTA: convite, começar, entradas dos colegas, sair, pausa e desfecho (`protocoloDoFogo.ts`).
  | FogoHostMessage
  // MINIGAME BOLHA D'ÁGUA: convite, estado, começar, pausa, desfecho e recusa (`protocoloDaBolha.ts`).
  | BolhaHostMessage
  // MINIGAME ALAVANCA DA PONTE: convite, estado, começar, a ponte ao vivo, fim e recusa (`protocoloDaAlavanca.ts`).
  | AlavancaHostMessage
  // MINIGAME DE TIRO: convite, estado, início, pausa, encerramento e recusa (`protocoloDoTiro.ts`).
  | TiroHostMessage
  // JOGOS DE MESA: o que a mesa oferece, recusa, convite, estado por lugar e fim (`protocoloDoJogoDeMesa.ts`).
  | JogoDeMesaHostMessage
  // BATALHA F1: o recorte da ordem dos turnos, os aliados e a resposta aos pedidos (`protocoloDaBatalha.ts`).
  | BatalhaHostMessage
  // BATALHA DRAGON BALL TALES: o recorte, a resposta aos pedidos e os efeitos (`protocoloDaBatalhaDBT.ts`).
  | BatalhaDBTHostMessage
  // SONS AO VIVO: tocar, parar, parar tudo, volume e pré-carga (`parseSomHostMessage`).
  | SomHostMessage
  | { type: 'kicked' }
  | { type: 'room.closed' }
  // A mesma pessoa entrou por outra aba (ou aparelho) com o resume desta
  // conexão: esta aba para, sem voltar sozinha e sem apagar o resume, que é o
  // da aba nova também. Sem nada dentro: nem quem, nem de onde.
  | { type: 'session.replaced' }
  | { type: 'error'; reason: HostErrorReason }
  // CONTAS DOS JOGADORES: o segredo do aparelho, ou a recusa da entrada com conta.
  | AccountHostMessage
  // Resposta ao `ping` de quem está na sala: só "estou aqui", sem nada dentro.
  // É o que deixa o jogador notar a conexão morta que nunca fecha.
  | { type: 'pong' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBoundedString(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/**
 * PACOTE COMPRIMIDO: do `accept` do `join`, só o que o mestre sabe mandar.
 * Malformado ou sem nada conhecido = ausente: o `accept` nunca derruba a entrada.
 */
function parseJoinAccept(raw: unknown): { accept?: JoinAccept[] } {
  if (!Array.isArray(raw) || !raw.includes('gzip')) return {}
  return { accept: ['gzip'] }
}

/** Teto do rótulo do aparelho como chega (o que fica é cortado em `ROTULO_DO_APARELHO_MAX`). */
const DEVICE_LABEL_MAX_LENGTH = 80

/**
 * CONTAS: o `join` com `pin` (nome da conta + PIN) ou com `device` (o aparelho
 * lembrado). Qualquer mistura — os dois juntos, rótulo sem PIN, segredo fora
 * do formato — derruba a mensagem inteira, como o resto do `join`.
 */
function parseAccountJoin(code: string, name: string, obj: Record<string, unknown>, accept: { accept?: JoinAccept[] }): JoinMessage | null {
  const { pin, device, deviceLabel } = obj
  if (device !== undefined) {
    if (pin !== undefined || deviceLabel !== undefined || typeof device !== 'string' || !APARELHO_TOKEN_PADRAO.test(device)) return null
    return { type: 'join', code, name, device, ...accept }
  }
  if (typeof pin !== 'string' || !pinValido(pin)) return null
  if (deviceLabel === undefined) return { type: 'join', code, name, pin, ...accept }
  if (!isBoundedString(deviceLabel, 1, DEVICE_LABEL_MAX_LENGTH)) return null
  return { type: 'join', code, name, pin, deviceLabel: rotuloDoAparelho(deviceLabel), ...accept }
}

/** O teto de `lib/nuvem/bilhete.ts` (o bilhete tem ~200 caracteres): só barra lixo; a forma quem confere é o host. */
const TICKET_MAX_LENGTH = 1024
/** `v1.<payload>.<assinatura>`, os dois em base64url. */
const TICKET_PATTERN = /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/

/**
 * ENTRAR PELO LOBBY: o `join` com `ticket`. Qualquer outra credencial junto
 * (PIN, aparelho, resume, tela da mesa) derruba a mensagem inteira.
 */
function parseTicketJoin(code: string, name: string, obj: Record<string, unknown>, accept: { accept?: JoinAccept[] }): JoinMessage | null {
  const { ticket } = obj
  if (obj.pin !== undefined || obj.device !== undefined || obj.deviceLabel !== undefined) return null
  if (obj.resume !== undefined || obj.role !== undefined || obj.tableKey !== undefined) return null
  if (!isBoundedString(ticket, 1, TICKET_MAX_LENGTH) || !TICKET_PATTERN.test(ticket)) return null
  return { type: 'join', code, name, ticket, ...accept }
}

function parseJoin(obj: Record<string, unknown>): JoinMessage | null {
  const { code, name, resume, role, tableKey } = obj
  if (typeof code !== 'string' || !JOIN_CODE_PATTERN.test(code)) return null
  if (typeof name !== 'string') return null
  // Controles, bidi e invisíveis saem antes do teto: o nome vai ao chat, ao Grupo e à rolagem dos outros.
  const cleanName = cleanPlayerName(name)
  // `length` conta unidades UTF-16 (emoji = 2): é o limite que o jogador vê no input.
  if (cleanName.length < NAME_MIN_LENGTH || cleanName.length > NAME_MAX_LENGTH) return null
  const accept = parseJoinAccept(obj.accept)
  if (obj.ticket !== undefined) return parseTicketJoin(code, cleanName, obj, accept)
  if (obj.pin !== undefined || obj.device !== undefined || obj.deviceLabel !== undefined) {
    // A conta é a identidade: não se mistura com retomar sessão nem com a tela da mesa.
    if (role !== undefined || resume !== undefined || tableKey !== undefined) return null
    return parseAccountJoin(code, cleanName, obj, accept)
  }
  if (role !== undefined) {
    // Tela da mesa nunca retoma sessão de jogador: com `resume` junto, a mensagem cai inteira.
    if (role !== 'table' || resume !== undefined) return null
    // Sem chave a mensagem passa: quem recusa é a sessão (`bad_table_key`), para a TV dizer o que falta.
    if (tableKey === undefined) return { type: 'join', code, name: cleanName, role, ...accept }
    if (!isBoundedString(tableKey, 1, TABLE_KEY_MAX_LENGTH)) return null
    return { type: 'join', code, name: cleanName, role, tableKey, ...accept }
  }
  if (resume === undefined) return { type: 'join', code, name: cleanName, ...accept }
  if (!isBoundedString(resume, 1, RESUME_TOKEN_MAX_LENGTH)) return null
  return { type: 'join', code, name: cleanName, resume, ...accept }
}

function parseTokenMove(obj: Record<string, unknown>): TokenMoveMessage | null {
  const { reqId, tokenId, x, y } = obj
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  // Marca torta (não `true`) não é marca: o passo segue como arrasto.
  return obj.caminhada === true ? { type: 'token.move', reqId, tokenId, x, y, caminhada: true } : { type: 'token.move', reqId, tokenId, x, y }
}

/**
 * Sinal. `audience` é opcional; presente, só vale `master` — qualquer outra
 * coisa recusa a mensagem, em vez de cair calada no sinal para todos (o
 * jogador pediu discrição e o ponto piscaria para os colegas).
 */
function parseSignal(obj: Record<string, unknown>): SignalMessage | null {
  const { x, y, audience } = obj
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  if (audience === undefined) return { type: 'signal', x, y }
  if (audience !== 'master') return null
  return { type: 'signal', x, y, audience }
}

/**
 * Pedido de passagem. `exitId` é opcional; presente, tem de ser texto curto —
 * qualquer outra coisa recusa a mensagem inteira, em vez de cair calada na
 * saída principal (o jogador escolheu uma porta e iria por outra).
 */
function parseTravelRequest(obj: Record<string, unknown>): PinTravelRequestMessage | null {
  const { pinId, exitId, tokenIds } = obj
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH)) return null
  const message: PinTravelRequestMessage = { type: 'pin.travel.request', pinId }
  if (exitId !== undefined) {
    if (!isBoundedString(exitId, 1, REQ_ID_MAX_LENGTH)) return null
    message.exitId = exitId
  }
  if (tokenIds !== undefined) {
    const ids = parseTravelTokenIds(tokenIds)
    if (ids === null) return null
    message.tokenIds = ids
  }
  return message
}

/**
 * A lista de fichas do pedido: 1 a `PIN_TRAVEL_MAX_TOKENS` ids curtos, sem
 * repetir. Fora disso a mensagem inteira é recusada — cair calado no grupo de
 * sempre levaria justamente quem o jogador NÃO escolheu.
 */
function parseTravelTokenIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > PIN_TRAVEL_MAX_TOKENS) return null
  const ids: string[] = []
  for (const id of value) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || ids.includes(id)) return null
    ids.push(id)
  }
  return ids
}

export function isDoorRequestHow(value: unknown): value is DoorRequestHow {
  return DOOR_REQUEST_HOWS.some((how) => how === value)
}

/**
 * Pedido da porta trancada: id de porta curto, um dos jeitos e, opcional, o
 * texto até `DOOR_REQUEST_TEXT_MAX_LENGTH` depois de aparado; qualquer outra
 * coisa recusa a mensagem. Texto só de espaço vale como sem texto.
 */
function parseDoorRequest(obj: Record<string, unknown>): DoorRequestMessage | null {
  const { wallId, how } = obj
  if (!isBoundedString(wallId, 1, REQ_ID_MAX_LENGTH) || !isDoorRequestHow(how)) return null
  const texto = optionalTrimmed(obj.texto, DOOR_REQUEST_TEXT_MAX_LENGTH)
  if (texto === null) return null
  return texto === '' ? { type: 'door.request', wallId, how } : { type: 'door.request', wallId, how, texto }
}

/** A resposta do mestre ao pedido da porta, como o jogador a recebe. */
export interface DoorRequestAnswerMessage {
  type: 'door.request.answer'
  answer: DoorRequestAnswer
  /** "Resposta só para <jogador>": o que o mestre escreveu, aparado. Ausente = só o veredito. */
  reply?: string
}

/**
 * Valida o `door.request.answer` que o jogador recebe. O `reply` sai aparado;
 * fora de forma, só espaço ou acima do teto, ele cai sozinho e o veredito
 * fica (como no `parseTokenActionHostMessage`). Mestre antigo não manda `reply`.
 */
export function parseDoorRequestAnswer(value: unknown): DoorRequestAnswerMessage | null {
  if (!isRecord(value) || value.type !== 'door.request.answer') return null
  const { answer, reply } = value
  if (answer !== 'opened' && answer !== 'denied') return null
  const said = isBoundedString(reply, 1, TOKEN_ACTION_REPLY_MAX_LENGTH) ? reply.trim() : ''
  return said === '' ? { type: 'door.request.answer', answer } : { type: 'door.request.answer', answer, reply: said }
}

/**
 * Edição do próprio token. Recusa a mensagem inteira quando qualquer campo
 * presente está malformado, e também quando ela não muda NADA — mensagem que
 * não pede nada não vale um broadcast.
 */
function parseTokenEdit(obj: Record<string, unknown>): TokenEditMessage | null {
  const { tokenId, name, image } = obj
  if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  const parsed: TokenEditMessage = { type: 'token.edit', tokenId }
  if (name !== undefined) {
    if (typeof name !== 'string') return null
    const trimmed = name.trim()
    // Mesmo limite do nome do jogador: é texto que o mestre vê na tela dele.
    if (trimmed.length < NAME_MIN_LENGTH || trimmed.length > NAME_MAX_LENGTH) return null
    parsed.name = trimmed
  }
  if (image !== undefined) {
    // Fronteira de segurança: só foto embutida. Caminho de disco, `http://` e
    // `javascript:` não casam com o padrão e a mensagem inteira cai.
    if (image !== null && !isTokenPhotoData(image)) return null
    parsed.image = image
  }
  if (parsed.name === undefined && parsed.image === undefined) return null
  return parsed
}

/**
 * Corta o recado no teto. Não deixa meia letra no fim: um emoji partido ao
 * meio (surrogate alto sozinho) viraria um losango de erro na tela do jogador.
 */
export function clampNoteText(text: string): string {
  return clampTextTo(text, NOTE_MAX_LENGTH)
}

/** O mesmo corte do recado, no teto do alarme (`ALARM_MAX_LENGTH`). */
export function clampAlarmText(text: string): string {
  return clampTextTo(text, ALARM_MAX_LENGTH)
}

/** O motivo do "Não, porque…" cortado no teto dele, pela mesma regra do recado. */
export function clampTravelDenyText(text: string): string {
  return clampTextTo(text, TRAVEL_DENY_TEXT_MAX_LENGTH)
}

function clampTextTo(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}

/**
 * Valida o `scene.alarm` que o jogador recebe, no molde do `scene.note`: forma
 * errada, texto vazio ou acima do teto recusam a mensagem inteira. Devolve
 * cópia só com os campos conhecidos.
 */
export function parseSceneAlarm(value: unknown): SceneAlarmMessage | null {
  if (!isRecord(value) || value.type !== 'scene.alarm') return null
  const { id, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, ALARM_MAX_LENGTH)) return null
  return { type: 'scene.alarm', id, text }
}

/** Valida o `scene.alarm.end`; `null` para qualquer outra forma. */
export function parseSceneAlarmEnd(value: unknown): SceneAlarmEndMessage | null {
  if (!isRecord(value) || value.type !== 'scene.alarm.end') return null
  const { id } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  return { type: 'scene.alarm.end', id }
}

/**
 * O motivo do `pin.travel.denied` que o jogador recebe: texto de 1 a
 * `TRAVEL_DENY_TEXT_MAX_LENGTH`. Qualquer outra coisa vale "sem motivo" — a
 * recusa continua valendo, só a frase não chega: o jogador precisa saber que
 * não passou mesmo que o motivo venha estragado.
 */
export function parseTravelDenyText(value: unknown): string | undefined {
  return isBoundedString(value, 1, TRAVEL_DENY_TEXT_MAX_LENGTH) ? value : undefined
}

/**
 * Valida o `scene.note` que o jogador recebe. O mestre é confiável, mas o
 * texto vai para a tela: forma errada, texto vazio ou acima do teto recusam a
 * mensagem inteira em vez de mostrar um pedaço. Devolve cópia só com os campos
 * conhecidos.
 */
export function parseSceneNote(value: unknown): SceneNoteMessage | null {
  if (!isRecord(value) || value.type !== 'scene.note') return null
  const { id, text, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  const sender = parseLetterSender(value)
  if (sender === null) return null
  const note: SceneNoteMessage = { type: 'scene.note', id, text }
  if (at !== undefined) {
    // Presente e fora da forma recusa inteiro, como o resto: hora torta no caderno é pior que recado nenhum.
    if (!isNoteTime(at)) return null
    note.at = at
  }
  // Só `true` marca: qualquer outro valor é recado comum, sem faixa.
  if (value.onlyYou === true) note.onlyYou = true
  return sender === undefined ? note : { ...note, ...sender }
}

function isNoteTime(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0
}

// ───────────────────────────────────────────────────────────────────────────
// SONS AO VIVO (Sistema 4, fatia F4; `docs/planos/sons-ao-vivo-2026-10-23.md`)
// ───────────────────────────────────────────────────────────────────────────

/** Instância de um toque: id opaco, curto e sem nada que vire caminho ou HTML. */
const FORMA_DA_INSTANCIA_DE_SOM = /^[A-Za-z0-9_-]{1,80}$/
/** Teto do `deslocamentoS` (uma semana): o loop longo continua cabendo, o número absurdo não. */
export const SOM_DESLOCAMENTO_MAX_S = 7 * 24 * 60 * 60
/** Teto do fade do `som.parar`: o padrão do motor é 150 ms. */
export const SOM_FADE_MAX_MS = 10_000
/** Quantos áudios um `som.precarregar` leva no máximo (os favoritos pequenos). */
export const SOM_PRECARGA_MAX = 32

/**
 * A fonte como atravessa a rede: só o id do áudio guardado (`<sha256>.<ext>`,
 * o mesmo nome que `/sons/<id>` serve). Nunca o nome do efeito, a pasta, a
 * `ref` do disco do mestre ou um caminho. YouTube (F6): só o id de 11
 * caracteres do vídeo e o trecho em segundos; nunca o link colado nem o nome.
 * O áudio do YouTube não passa pelo servidor da sala: cada aparelho abre o
 * player dele. Jogador antigo recusa o `som.tocar` com YouTube inteiro (fonte
 * de tipo que ele não conhece) e segue com o resto.
 *
 * Arquivo com trecho (29/10/2026): `inicioS` e `fimS`, de A até B, na mesma
 * forma do YouTube; ausentes = o som inteiro (o `som.tocar` de antes, sem
 * campo novo). O jogador de antes desta versão monta a fonte só com `tipo` e
 * `midia` e ignora o resto (`parseFonteDeSomNaRede` dele): toca o som
 * inteiro, sem quebrar.
 */
export type FonteDeSomNaRede = { tipo: 'arquivo'; midia: string; inicioS?: number; fimS?: number } | { tipo: 'youtube'; video: VideoDoYoutube; inicioS?: number; fimS?: number }

/**
 * Toca `fonte` como `instancia`; a mesma instância tocando antes é trocada por
 * esta. `deslocamentoS`: o loop pego no meio (quem entrou depois), contado de
 * A quando a fonte tem trecho; no loop, o jogador dá a volta pelo tamanho do
 * trecho (o arquivo inteiro, sem trecho). O nome do efeito NÃO vai: não estraga surpresa.
 */
export interface SomTocarMessage {
  type: 'som.tocar'
  instancia: string
  fonte: FonteDeSomNaRede
  volume: number
  loop: boolean
  deslocamentoS?: number
}

export interface SomPararMessage {
  type: 'som.parar'
  instancia: string
  fadeMs?: number
}

export interface SomPararTudoMessage {
  type: 'som.pararTudo'
}

export interface SomVolumeMessage {
  type: 'som.volume'
  instancia: string
  volume: number
}

/** Traz os bytes antes do clique (os favoritos pequenos, ao receber o mapa: F5). */
export interface SomPrecarregarMessage {
  type: 'som.precarregar'
  midias: string[]
}

/** Do mestre ao jogador e à tela da mesa. Nunca no sentido contrário. */
export type SomHostMessage = SomTocarMessage | SomPararMessage | SomPararTudoMessage | SomVolumeMessage | SomPrecarregarMessage

/** Por que o som não tocou no aparelho: lista fechada (a do motor, `lib/sons/aoVivo/motor.ts`). */
export const MOTIVOS_DA_FALHA_DO_SOM = ['sem-gesto', 'atrasado', 'nao-carregou', 'fonte-invalida', 'fonte-sem-suporte', 'limite-de-loops', 'youtube-bloqueado', 'youtube-indisponivel'] as const
export type MotivoDaFalhaDoSom = (typeof MOTIVOS_DA_FALHA_DO_SOM)[number]

/**
 * Do jogador (ou da TV) ao mestre: aquele toque não soou aqui. O "não tocou
 * para N" do botão. FORA da união `PlayerMessage` de propósito: a sessão nunca
 * a vê (a ponte do mestre lê antes, com `parseSomFalhou`), e a `routeMessage`
 * da sessão cobre a união inteira.
 */
export interface SomFalhouMessage {
  type: 'som.falhou'
  instancia: string
  motivo: MotivoDaFalhaDoSom
}

function ehInstanciaDeSom(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DA_INSTANCIA_DE_SOM.test(value)
}

function ehVolumeDeSom(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1
}

function ehMotivoDaFalhaDoSom(value: unknown): value is MotivoDaFalhaDoSom {
  return typeof value === 'string' && MOTIVOS_DA_FALHA_DO_SOM.some((motivo) => motivo === value)
}

/** Segundos de um trecho (YouTube ou arquivo): número finito de 0 até o teto do deslocamento. */
function ehSegundoDoTrecho(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= SOM_DESLOCAMENTO_MAX_S
}

/** O trecho de A até B na fonte; `null` = início ou fim torto (ou o fim no início ou antes), e a fonte é recusada inteira. */
function parseTrechoNaRede(value: Record<string, unknown>): { inicioS?: number; fimS?: number } | null {
  const { inicioS, fimS } = value
  if (inicioS !== undefined && !ehSegundoDoTrecho(inicioS)) return null
  if (fimS !== undefined && (!ehSegundoDoTrecho(fimS) || fimS <= (inicioS ?? 0))) return null
  return { ...(inicioS === undefined ? {} : { inicioS }), ...(fimS === undefined ? {} : { fimS }) }
}

/** O YouTube na rede: id conferido (11 caracteres da forma do YouTube) e trecho em segundos; início ou fim torto recusa inteiro. */
function parseFonteDoYoutubeNaRede(value: Record<string, unknown>): FonteDeSomNaRede | null {
  const { video } = value
  if (!ehVideoDoYoutube(video)) return null
  const trecho = parseTrechoNaRede(value)
  return trecho === null ? null : { tipo: 'youtube', video, ...trecho }
}

/** O arquivo na rede: o id do áudio guardado e o trecho, com a mesma regra do YouTube (torto recusa inteiro). */
function parseFonteDeSomNaRede(value: unknown): FonteDeSomNaRede | null {
  if (!isRecord(value)) return null
  if (value.tipo === 'youtube') return parseFonteDoYoutubeNaRede(value)
  const { midia } = value
  if (value.tipo !== 'arquivo' || !ehIdDeAudio(midia)) return null
  const trecho = parseTrechoNaRede(value)
  return trecho === null ? null : { tipo: 'arquivo', midia, ...trecho }
}

function parseSomTocar(value: Record<string, unknown>): SomTocarMessage | null {
  const { instancia, volume, loop, deslocamentoS } = value
  const fonte = parseFonteDeSomNaRede(value.fonte)
  if (!ehInstanciaDeSom(instancia) || fonte === null || !ehVolumeDeSom(volume) || typeof loop !== 'boolean') return null
  const msg: SomTocarMessage = { type: 'som.tocar', instancia, fonte, volume, loop }
  if (deslocamentoS === undefined) return msg
  // Presente e fora da forma recusa inteiro, como a hora do recado.
  if (!isFiniteNumber(deslocamentoS) || deslocamentoS < 0 || deslocamentoS > SOM_DESLOCAMENTO_MAX_S) return null
  return { ...msg, deslocamentoS }
}

function parseSomParar(value: Record<string, unknown>): SomPararMessage | null {
  const { instancia, fadeMs } = value
  if (!ehInstanciaDeSom(instancia)) return null
  if (fadeMs === undefined) return { type: 'som.parar', instancia }
  if (!isFiniteNumber(fadeMs) || fadeMs < 0 || fadeMs > SOM_FADE_MAX_MS) return null
  return { type: 'som.parar', instancia, fadeMs }
}

function parseSomPrecarregar(value: Record<string, unknown>): SomPrecarregarMessage | null {
  const { midias } = value
  if (!Array.isArray(midias) || midias.length === 0 || midias.length > SOM_PRECARGA_MAX) return null
  const ids: string[] = []
  for (const midia of midias) {
    if (!ehIdDeAudio(midia)) return null
    if (!ids.includes(midia)) ids.push(midia)
  }
  return { type: 'som.precarregar', midias: ids }
}

/**
 * Valida a mensagem de som que o jogador (ou a TV) recebe. O mestre é
 * confiável, mas o que passa daqui vira fetch de `/sons/<id>` e ganho de
 * áudio: forma errada, id torto, volume fora de 0 a 1, NaN, Infinity ou fonte
 * de tipo inesperado recusam a mensagem inteira, sem exceção. Devolve cópia só
 * com os campos conhecidos.
 */
export function parseSomHostMessage(value: unknown): SomHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'som.tocar':
      return parseSomTocar(value)
    case 'som.parar':
      return parseSomParar(value)
    case 'som.pararTudo':
      return { type: 'som.pararTudo' }
    case 'som.volume':
      return ehInstanciaDeSom(value.instancia) && ehVolumeDeSom(value.volume) ? { type: 'som.volume', instancia: value.instancia, volume: value.volume } : null
    case 'som.precarregar':
      return parseSomPrecarregar(value)
    default:
      return null
  }
}

/** Valida o `som.falhou` que chega ao mestre: instância na forma e motivo da lista fechada; o resto cai fora. */
export function parseSomFalhou(value: unknown): SomFalhouMessage | null {
  if (!isRecord(value) || value.type !== 'som.falhou') return null
  const { instancia, motivo } = value
  if (!ehInstanciaDeSom(instancia) || !ehMotivoDaFalhaDoSom(motivo)) return null
  return { type: 'som.falhou', instancia, motivo }
}

function isAbaloSeta(value: unknown): value is AbaloSeta {
  return typeof value === 'string' && ABALO_SETAS.some((seta) => seta === value)
}

/**
 * Valida o `pin.show` que o jogador recebe. Devolve cópia só com os campos do
 * cartão. Pino de viagem, tipo ou símbolo desconhecido e forma errada recusam
 * a mensagem inteira; imagem em texto que não é data URL vira `null` — o
 * `<img>` do jogador nunca recebe caminho do disco do mestre nem outro esquema.
 */
export function parsePinShow(value: unknown): PinShowMessage | null {
  if (!isRecord(value) || value.type !== 'pin.show' || !isRecord(value.pin)) return null
  const { id, kind, icon, description, image } = value.pin
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (kind !== 'exclamacao' && kind !== 'interrogacao') return null
  if (typeof description !== 'string') return null
  if (image !== null && typeof image !== 'string') return null
  if (icon !== undefined && !isPinIcon(icon)) return null
  const pin: PinCard = { id, kind, description, image: isPlayerSafePinImage(image) ? image : null }
  if (icon !== undefined) pin.icon = icon
  return { type: 'pin.show', pin }
}

/**
 * Valida o `abalo` que o jogador recebe. Mesma regra do recado: forma errada,
 * texto vazio ou acima do teto recusam a mensagem inteira. A `seta` que este
 * jogador não conhece (mestre mais novo) cai sozinha — o texto ainda vale.
 * Devolve cópia só com os campos conhecidos.
 */
export function parseAbalo(value: unknown): AbaloMessage | null {
  if (!isRecord(value) || value.type !== 'abalo') return null
  const { id, text, at, forte, seta } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  if (!isNoteTime(at) || typeof forte !== 'boolean') return null
  const parsed: AbaloMessage = { type: 'abalo', id, text, at, forte }
  if (forte && isAbaloSeta(seta)) parsed.seta = seta
  return parsed
}

/**
 * CORREIO: `from` e `via` do bilhete entregue. `undefined` = nenhum dos dois
 * (recado do mestre); `null` = um só, nome fora da forma ou meio desconhecido —
 * recusa o recado inteiro, como a cor do laser: remetente pela metade mentiria.
 */
function parseLetterSender(value: Record<string, unknown>): { from: string; via: LetterVia } | null | undefined {
  const { from, via } = value
  if (from === undefined && via === undefined) return undefined
  if (!isRoomName(from) || !isLetterVia(via)) return null
  return { from, via }
}

function parseNoteEntry(value: unknown): NoteEntry | null {
  if (!isRecord(value)) return null
  const { id, text, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isBoundedString(text, 1, NOTE_MAX_LENGTH) || !isNoteTime(at)) return null
  const sender = parseLetterSender(value)
  if (sender === null) return null
  return sender === undefined ? { id, text, at } : { id, text, at, ...sender }
}

/**
 * Nome do teste secreto como sai para o jogador: aparado e cortado no teto,
 * sem meia letra no fim (mesma regra do recado).
 */
export function clampSecretCheckLabel(label: string): string {
  const trimmed = label.trim()
  if (trimmed.length <= SECRET_CHECK_LABEL_MAX_LENGTH) return trimmed
  const cut = trimmed.slice(0, SECRET_CHECK_LABEL_MAX_LENGTH)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}

/** O resultado do teste secreto vale: inteiro dentro da faixa. */
export function isSecretCheckResult(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= SECRET_CHECK_RESULT_MIN && value <= SECRET_CHECK_RESULT_MAX
}

/**
 * Valida o `secret.check` que o jogador recebe. Devolve cópia só com `id` e
 * `label`: campo a mais (uma lista de quem mais foi escolhido) não chega à tela.
 */
export function parseSecretCheck(value: unknown): SecretCheckMessage | null {
  if (!isRecord(value) || value.type !== 'secret.check') return null
  const { id, label } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(label, 1, SECRET_CHECK_LABEL_MAX_LENGTH)) return null
  return { type: 'secret.check', id, label }
}

/** Valida o `secret.check.closed` que o jogador recebe. */
export function parseSecretCheckClosed(value: unknown): SecretCheckClosedMessage | null {
  if (!isRecord(value) || value.type !== 'secret.check.closed') return null
  return isBoundedString(value.id, 1, REQ_ID_MAX_LENGTH) ? { type: 'secret.check.closed', id: value.id } : null
}

/**
 * Valida o `noise` que o jogador recebe. Devolve cópia só com `id` e `dir`:
 * campo a mais (uma posição, um nome) não chega ao estado da tela.
 */
export function parseNoiseMessage(value: unknown): NoiseMessage | null {
  if (!isRecord(value) || value.type !== 'noise') return null
  const { id, dir } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isNoiseDirection(dir)) return null
  return { type: 'noise', id, dir }
}

/**
 * Valida o `party.update` que o jogador recebe. Os nomes vão para a tela:
 * qualquer membro malformado (nome vazio ou acima do teto, `where` fora dos
 * três) recusa a lista inteira em vez de mostrar metade do grupo. Devolve
 * cópia só com os campos conhecidos: um `sceneId` que viesse junto não passa.
 */
export function parsePartyUpdate(value: unknown): PartyUpdateMessage | null {
  if (!isRecord(value) || value.type !== 'party.update') return null
  const { members } = value
  if (!Array.isArray(members) || members.length > PARTY_MAX_MEMBERS) return null
  const parsed: PartyMember[] = []
  for (const member of members) {
    if (!isRecord(member)) return null
    const { playerId, name, where } = member
    if (!isBoundedString(playerId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(name, NAME_MIN_LENGTH, NAME_MAX_LENGTH + PARTY_NAME_SUFFIX_MAX)) return null
    if (where !== 'aqui' && where !== 'longe' && where !== 'fora') return null
    const { tokenIds } = member
    if (tokenIds === undefined) {
      parsed.push({ playerId, name, where })
      continue
    }
    if (!Array.isArray(tokenIds) || tokenIds.length === 0 || tokenIds.length > PARTY_TOKEN_IDS_MAX) return null
    if (!tokenIds.every((id: unknown): id is string => isBoundedString(id, 1, REQ_ID_MAX_LENGTH))) return null
    parsed.push({ playerId, name, where, tokenIds: [...tokenIds] })
  }
  return { type: 'party.update', members: parsed }
}

/**
 * Valida o `seat.options` que o jogador recebe. Os nomes vão para a tela: item
 * malformado (id ou nome vazio, nome acima do teto) ou lista acima do teto
 * recusam a lista inteira. Devolve cópia só com id e nome.
 */
export function parseSeatOptions(value: unknown): SeatOptionsMessage | null {
  if (!isRecord(value) || value.type !== 'seat.options') return null
  const { tokens } = value
  if (!Array.isArray(tokens) || tokens.length > SEAT_OPTIONS_MAX) return null
  const parsed: SeatOption[] = []
  for (const item of tokens) {
    if (!isRecord(item)) return null
    const { tokenId, name } = item
    if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(name, 1, SEAT_OPTION_NAME_MAX_LENGTH)) return null
    parsed.push({ tokenId, name })
  }
  return { type: 'seat.options', tokens: parsed }
}

export type PointActionReply = Extract<HostMessage, { type: 'point.action.answer' } | { type: 'point.action.rejected' }>

/**
 * Valida a resposta (ou a recusa) da AÇÃO NO PONTO que o jogador recebe.
 * Qualquer valor fora do conhecido recusa a mensagem inteira: o texto que o
 * jogador lê sai daqui, e um "talvez" não pode virar "O mestre viu".
 */
export function parsePointActionReply(value: unknown): PointActionReply | null {
  if (!isRecord(value)) return null
  if (value.type === 'point.action.answer') {
    const { action, answer } = value
    if (!isPointActionKind(action) || (answer !== 'nothing' && answer !== 'seen')) return null
    return { type: 'point.action.answer', action, answer }
  }
  if (value.type === 'point.action.rejected') {
    const { reason } = value
    if (!isPointActionRejection(reason)) return null
    return { type: 'point.action.rejected', reason }
  }
  return null
}

/**
 * Valida o caderno que o jogador recebe. Até `NOTEBOOK_MAX_NOTES` itens, cada
 * um com id, texto dentro do teto e hora; um item ruim recusa a mensagem
 * inteira (não mostra caderno pela metade). Devolve cópia só com os campos
 * conhecidos.
 */
export function parseNotebook(value: unknown): NotebookMessage | null {
  if (!isRecord(value) || value.type !== 'notes.book') return null
  const { notes } = value
  if (!Array.isArray(notes) || notes.length > NOTEBOOK_MAX_NOTES) return null
  const parsed: NoteEntry[] = []
  for (const item of notes) {
    const entry = parseNoteEntry(item)
    if (entry === null) return null
    parsed.push(entry)
  }
  const { unread } = value
  if (unread === undefined) return { type: 'notes.book', notes: parsed }
  if (!Array.isArray(unread) || unread.length > NOTEBOOK_MAX_NOTES) return null
  // Só vale marcar o que está no caderno: id solto não acende ponto de nada.
  const known = new Set(parsed.map((entry) => entry.id))
  const marked: string[] = []
  for (const id of unread) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
    if (known.has(id)) marked.push(id)
  }
  return { type: 'notes.book', notes: parsed, unread: marked }
}

/**
 * Valida a fila de quem esteve fora. De 1 a `AWAY_NOTES_MAX` itens (fila vazia
 * não abre cartão), cada um com id, texto dentro do teto e hora; um item ruim
 * recusa a mensagem inteira. Devolve cópia só com os campos conhecidos.
 */
export function parseNotesAway(value: unknown): NotesAwayMessage | null {
  if (!isRecord(value) || value.type !== 'notes.away') return null
  const { notes } = value
  if (!Array.isArray(notes) || notes.length === 0 || notes.length > AWAY_NOTES_MAX) return null
  const parsed: NoteEntry[] = []
  for (const item of notes) {
    const entry = parseNoteEntry(item)
    if (entry === null) return null
    parsed.push(entry)
  }
  return { type: 'notes.away', notes: parsed }
}

/** Folga para o sufixo que o host põe em nome repetido ("Ana (2)", ver `uniqueName`). */
const NAME_SUFFIX_ROOM = 8

/** Nome de jogador como o host o manda (com o sufixo de nome repetido). */
export function isRoomName(value: unknown): value is string {
  return isBoundedString(value, NAME_MIN_LENGTH, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)
}

/** Teto de menções numa mensagem do CHAT: o Grupo inteiro mais o mestre. */
export const CHAT_MENTIONS_MAX = PARTY_MAX_MEMBERS + 1

/** Lista de menções do CHAT: até `CHAT_MENTIONS_MAX` nomes na forma da sala. */
export function isChatMentionList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= CHAT_MENTIONS_MAX && value.every(isRoomName)
}

/** Teto da lista de colegas: bem acima de uma mesa real, abaixo de um host hostil inflando a tela. */
const CLUE_PEERS_MAX = 64

function parseClueEntry(value: unknown): ClueEntry | null {
  if (!isRecord(value)) return null
  const { id, title, text, image, at, from } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(title, 1, CLUE_TITLE_MAX_LENGTH)) return null
  if (!isBoundedString(text, 0, CLUE_TEXT_MAX_LENGTH)) return null
  // Fronteira de segurança: só foto embutida. Caminho de disco, `http://` e
  // `file://` recusam a pista inteira — o `<img>` do jogador não abre nada disso.
  let photo: string | null = null
  if (image !== null) {
    if (typeof image !== 'string' || !isPlayerSafePinImage(image)) return null
    photo = image
  }
  if (!isNoteTime(at)) return null
  const entry: ClueEntry = { id, title, text, image: photo, at }
  const { place } = value
  if (place !== undefined) {
    if (!isBoundedString(place, 1, REQ_ID_MAX_LENGTH)) return null
    entry.place = place
  }
  if (value.tipo === 'cenario' || value.tipo === 'fala') entry.tipo = value.tipo
  if (entry.tipo === 'fala' && value.quem !== undefined) {
    if (!isBoundedString(value.quem, 1, CLUE_TITLE_MAX_LENGTH)) return null
    entry.quem = value.quem
  }
  if (from === undefined) return entry
  if (!isRoomName(from)) return null
  return { ...entry, from }
}

/**
 * Valida as mensagens de MINHAS PISTAS que o jogador recebe. Mesma regra do
 * caderno de recados: forma errada, pista ruim ou lista acima do teto recusam
 * a mensagem inteira. Devolve cópia só com os campos conhecidos — posição, id
 * de pino ou de cena que viessem juntos ficam para trás.
 */
export function parseClueMessage(value: unknown): ClueHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'clue.added': {
      const clue = parseClueEntry(value.clue)
      return clue === null ? null : { type: 'clue.added', clue }
    }
    case 'clues.book': {
      const { clues } = value
      if (!Array.isArray(clues) || clues.length > CLUEBOOK_MAX_CLUES) return null
      const parsed: ClueEntry[] = []
      for (const item of clues) {
        const clue = parseClueEntry(item)
        if (clue === null) return null
        parsed.push(clue)
      }
      return { type: 'clues.book', clues: parsed }
    }
    case 'clue.shown': {
      const { from } = value
      const clue = parseClueEntry(value.clue)
      if (clue === null || !isRoomName(from)) return null
      return { type: 'clue.shown', from, clue }
    }
    case 'clue.peers': {
      const { names } = value
      if (!Array.isArray(names) || names.length > CLUE_PEERS_MAX) return null
      const parsed: string[] = []
      for (const name of names) {
        if (!isRoomName(name)) return null
        parsed.push(name)
      }
      return { type: 'clue.peers', names: parsed }
    }
    case 'clue.show.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'clue.show.result', to, ok, reason } : { type: 'clue.show.result', to, ok }
    }
    default:
      return null
  }
}

function isWholeNumberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function parseColecaoProgresso(value: unknown): ColecaoProgresso | null {
  if (!isRecord(value)) return null
  const { nome, total, partes, completa, inteira } = value
  if (!isBoundedString(nome, 1, COLECAO_NOME_MAX_LENGTH)) return null
  if (!isWholeNumberIn(total, 1, COLECAO_MAX_PARTES) || typeof completa !== 'boolean') return null
  if (!Array.isArray(partes) || partes.length > total) return null
  const pecas: ColecaoPeca[] = []
  for (const item of partes) {
    if (!isRecord(item)) return null
    const { parte, clueId } = item
    if (!isWholeNumberIn(parte, 1, total) || !isBoundedString(clueId, 1, REQ_ID_MAX_LENGTH)) return null
    pecas.push({ parte, clueId })
  }
  const progresso: ColecaoProgresso = { nome, total, partes: pecas, completa }
  // A frase só vale na coleção completa: numa incompleta ela nem entra no estado da tela.
  if (!completa || inteira === undefined) return progresso
  if (!isBoundedString(inteira, 1, CLUE_TEXT_MAX_LENGTH)) return null
  return { ...progresso, inteira }
}

/**
 * Valida `colecoes` que o jogador recebe. Forma errada, peça fora do total ou
 * lista acima do teto recusam a mensagem inteira; campo a mais (cena, pino,
 * posição) fica para trás.
 */
export function parseColecoesMessage(value: unknown): ColecoesMessage | null {
  if (!isRecord(value) || value.type !== 'colecoes') return null
  const { colecoes } = value
  if (!Array.isArray(colecoes) || colecoes.length > COLECOES_MAX) return null
  const parsed: ColecaoProgresso[] = []
  for (const item of colecoes) {
    const colecao = parseColecaoProgresso(item)
    if (colecao === null) return null
    parsed.push(colecao)
  }
  return { type: 'colecoes', colecoes: parsed }
}

/**
 * Valida `condicoes.criadas` que o jogador recebe: tolerante como a lista da
 * batalha (a criada torta sai calada, o teto é o do catálogo) e de novo no
 * recorte do jogador (`condicaoParaOJogador`), nunca do fio. Sem lista, recusa.
 */
export function parseCondicoesCriadasMessage(value: unknown): CondicoesCriadasMessage | null {
  if (!isRecord(value) || value.type !== 'condicoes.criadas' || !Array.isArray(value.condicoes)) return null
  return { type: 'condicoes.criadas', condicoes: lerCatalogoDeCondicoes(value.condicoes).map(condicaoParaOJogador) }
}

/** PASSAR O MAPA: valida `map.shared`, `map.share.result` e `map.given` que o jogador recebe. Campo a mais sai. */
export function parseMapShareMessage(value: unknown): MapShareHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'map.given':
      return { type: 'map.given' }
    case 'map.shared':
      return isRoomName(value.from) ? { type: 'map.shared', from: value.from } : null
    case 'map.share.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Mesma regra da pista: motivo que este jogador não conhece vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'map.share.result', to, ok, reason } : { type: 'map.share.result', to, ok }
    }
    default:
      return null
  }
}

/** Lista de nomes na sala, até `CLUE_PEERS_MAX`; um nome ruim recusa a lista inteira. */
function parseRoomNames(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > CLUE_PEERS_MAX) return null
  const parsed: string[] = []
  for (const name of value) {
    if (!isRoomName(name)) return null
    parsed.push(name)
  }
  return parsed
}

/**
 * Valida as mensagens do CORREIO que o jogador recebe (a entrega vem por
 * `parseSceneNote`). Mesma regra de MINHAS PISTAS: forma errada recusa a
 * mensagem inteira, e sai só com os campos conhecidos.
 */
export function parseLetterMessage(value: unknown): LetterHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'letter.peers': {
      const names = parseRoomNames(value.names)
      return names === null ? null : { type: 'letter.peers', names }
    }
    case 'letter.send.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      if (ok || (reason !== 'too_soon' && reason !== 'full')) return { type: 'letter.send.result', to, ok }
      return { type: 'letter.send.result', to, ok, reason }
    }
    default:
      return null
  }
}

/**
 * Uma linha do CHAT, da rede ou do disco do mestre (`lib/chatStore.ts`):
 * forma errada vira `null`; sai só com os campos conhecidos.
 */
export function parseChatEntry(value: unknown): ChatEntry | null {
  if (!isRecord(value)) return null
  const { id, at, from, text, mentions, fromMaster } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isFiniteNumber(at) || !isRoomName(from)) return null
  if (!isBoundedString(text, 1, CHAT_TEXT_MAX_LENGTH) || !isChatMentionList(mentions)) return null
  // Só o `true` marca: qualquer outro valor é linha de jogador.
  return fromMaster === true ? { id, at, from, text, mentions: [...mentions], fromMaster } : { id, at, from, text, mentions: [...mentions] }
}

/**
 * Valida as mensagens do CHAT que o jogador recebe. `chat.msg` torta recusa a
 * mensagem inteira; no `chat.history`, a linha torta cai sozinha e o resto
 * fica (no máximo `CHAT_HISTORY_MAX`, as mais novas). Sai só com os campos
 * conhecidos: uma cena que viesse junto fica para trás. Motivo de recusa
 * desconhecido vira a recusa comum.
 */
export function parseChatMessage(value: unknown): ChatHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'chat.history': {
      const { channel, messages } = value
      if (!isChatChannel(channel) || !Array.isArray(messages)) return null
      const parsed: ChatEntry[] = []
      for (const item of messages.slice(-CHAT_HISTORY_MAX)) {
        const entry = parseChatEntry(item)
        if (entry !== null) parsed.push(entry)
      }
      return { type: 'chat.history', channel, messages: parsed }
    }
    case 'chat.msg': {
      const { channel } = value
      const msg = parseChatEntry(value.msg)
      return isChatChannel(channel) && msg !== null ? { type: 'chat.msg', channel, msg } : null
    }
    case 'chat.delete': {
      const { channel, id } = value
      return isChatChannel(channel) && isBoundedString(id, 1, REQ_ID_MAX_LENGTH) ? { type: 'chat.delete', channel, id } : null
    }
    case 'chat.send.result': {
      const { reqId, ok, reason } = value
      if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH) || typeof ok !== 'boolean') return null
      if (reason !== undefined && typeof reason !== 'string') return null
      if (ok || (reason !== 'too_soon' && reason !== 'no_scene' && reason !== 'not_seated')) return { type: 'chat.send.result', reqId, ok }
      return { type: 'chat.send.result', reqId, ok, reason }
    }
    default:
      return null
  }
}

/**
 * Pedido de ação sobre uma ficha. Ação fora da lista, texto ausente, que não é
 * texto, só de espaço ou acima do teto recusam a mensagem inteira: "Falar" e
 * "Ação" sem dizer o quê não são pedido. O texto sai aparado.
 */
function parseTokenActionRequest(obj: Record<string, unknown>): TokenActionRequestMessage | null {
  const { reqId, tokenId, action, text } = obj
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isTokenAction(action)) return null
  if (!isBoundedString(text, 1, TOKEN_ACTION_TEXT_MAX_LENGTH)) return null
  const trimmed = text.trim()
  return trimmed === '' ? null : { type: 'token.action', reqId, tokenId, action, text: trimmed }
}

/**
 * Valida a volta do pedido de ação que o jogador recebe. Devolve cópia só com
 * os campos conhecidos: nome, cena ou posição que viessem juntos ficam para
 * trás. Motivo de recusa que esta versão não conhece vira `unavailable`.
 * O `reply` sai aparado; fora de forma, só espaço ou acima do teto, ele cai
 * sozinho e o veredito fica: sem o veredito o jogador esperaria para sempre.
 */
export function parseTokenActionHostMessage(value: unknown): TokenActionHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'token.action.notice') {
    const { from, action, tokenId, text } = value
    if (!isRoomName(from) || !isTokenAction(action) || !isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(text, 1, TOKEN_ACTION_TEXT_MAX_LENGTH) || text.trim() === '') return null
    return { type: 'token.action.notice', from, action, tokenId, text: text.trim() }
  }
  const { reqId, reply } = value
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'token.action.answer') {
    if (typeof value.accepted !== 'boolean') return null
    const said = isBoundedString(reply, 1, TOKEN_ACTION_REPLY_MAX_LENGTH) ? reply.trim() : ''
    return said === '' ? { type: 'token.action.answer', reqId, accepted: value.accepted } : { type: 'token.action.answer', reqId, accepted: value.accepted, reply: said }
  }
  if (value.type === 'token.action.rejected') {
    const reason = isTokenActionRejection(value.reason) ? value.reason : 'unavailable'
    return { type: 'token.action.rejected', reqId, reason }
  }
  return null
}

/**
 * Texto opcional do jogador: ausente vale ausente; presente tem de ser texto
 * até `max` DEPOIS de aparado. `''` = sem texto (o campo some); `null` =
 * malformado (a mensagem inteira cai).
 */
function optionalTrimmed(value: unknown, max: number): string | null {
  if (value === undefined) return ''
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : null
}

/**
 * "Espero aqui". Prazo fora da faixa, colega ou lugar que não são texto ou
 * passam do teto recusam a mensagem inteira. Só espaço vale como vazio.
 * Devolve só os campos conhecidos: um "até" em hora absoluta ou um id de cena
 * que viessem juntos ficam para trás.
 */
function parseWaitSet(obj: Record<string, unknown>): WaitSetMessage | null {
  if (!isWaitMinutes(obj.minutes)) return null
  const who = optionalTrimmed(obj.who, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)
  const where = optionalTrimmed(obj.where, ESPERA_ONDE_MAX_LENGTH)
  if (who === null || where === null) return null
  const parsed: WaitSetMessage = { type: 'wait.set', minutes: obj.minutes }
  if (who !== '') parsed.who = who
  if (where !== '') parsed.where = where
  return parsed
}

function parseOwnWait(value: unknown): MinhaEspera | null {
  if (!isRecord(value)) return null
  const { who, where, remainingMs } = value
  if (!isFiniteNumber(remainingMs) || remainingMs < 0) return null
  const wait: MinhaEspera = { remainingMs }
  if (who !== undefined) {
    if (!isRoomName(who)) return null
    wait.who = who
  }
  if (where !== undefined) {
    if (!isBoundedString(where, 1, ESPERA_ONDE_MAX_LENGTH)) return null
    wait.where = where
  }
  return wait
}

/**
 * Valida o que o jogador recebe do ENCONTRO MARCADO. Mesma regra do caderno:
 * forma errada cai inteira; devolve só os campos conhecidos. No "chegou" o
 * nome do colega é obrigatório (é o aviso); nos outros, opcional.
 */
export function parseWaitHostMessage(value: unknown): WaitHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'wait.state') {
    if (value.wait === null) return { type: 'wait.state', wait: null }
    const wait = parseOwnWait(value.wait)
    return wait === null ? null : { type: 'wait.state', wait }
  }
  const reason = value.reason
  if (value.type !== 'wait.ended' || !isFimDaEsperaMotivo(reason)) return null
  const who = value.who
  let colega: string | undefined
  if (who !== undefined) {
    if (!isRoomName(who)) return null
    colega = who
  }
  if (reason === 'met') return colega === undefined ? null : { type: 'wait.ended', reason, who: colega }
  return colega === undefined ? { type: 'wait.ended', reason } : { type: 'wait.ended', reason, who: colega }
}

/**
 * CORREIO: o bilhete do jogador. Texto aparado entre 1 e
 * `LETTER_TEXT_MAX_LENGTH`, meio conhecido e nome na forma da sala; qualquer
 * outra coisa recusa a mensagem inteira.
 */
function parseLetterSend(obj: Record<string, unknown>): LetterSendMessage | null {
  const { to, via, text } = obj
  if (!isRoomName(to) || !isLetterVia(via) || typeof text !== 'string') return null
  const trimmed = text.trim()
  if (trimmed.length < 1 || trimmed.length > LETTER_TEXT_MAX_LENGTH) return null
  return { type: 'letter.send', to, via, text: trimmed }
}

/**
 * CHAT: a mensagem do jogador. Texto de 1 a `CHAT_TEXT_MAX_LENGTH` que não
 * fica vazio depois de limpo (`cleanChatText`), canal conhecido, `reqId` e
 * menções na forma da sala; qualquer outra coisa recusa a mensagem inteira.
 * Sai com o texto já limpo: controles e bidi não passam daqui.
 */
function parseChatSend(obj: Record<string, unknown>): ChatSendMessage | null {
  const { reqId, channel, text, mentions } = obj
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH) || !isChatChannel(channel)) return null
  if (!isBoundedString(text, 1, CHAT_TEXT_MAX_LENGTH) || !isChatMentionList(mentions)) return null
  const clean = cleanChatText(text)
  if (clean === '') return null
  return { type: 'chat.send', reqId, channel, text: clean, mentions: [...mentions] }
}

/**
 * Valida o que o jogador recebe do ESPIAR. Mesma regra do caderno: forma
 * errada, recorte ruim (`parseEspiada`) ou tempo fora de (0, teto] recusam a
 * mensagem inteira; devolve só os campos conhecidos — um nome de cena que
 * viesse junto fica para trás. Motivo de recusa desconhecido vira o genérico.
 */
export function parsePeekHostMessage(value: unknown): PeekHostMessage | null {
  if (!isRecord(value)) return null
  const { pinId } = value
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'pin.peek.rejected') {
    return { type: 'pin.peek.rejected', pinId, reason: value.reason === 'too_soon' ? 'too_soon' : 'unavailable' }
  }
  if (value.type !== 'pin.peek.view') return null
  const { durationMs } = value
  if (!isFiniteNumber(durationMs) || durationMs <= 0 || durationMs > ESPIAR_DURACAO_MAX_MS) return null
  const view = parseEspiada(value.view)
  return view === null ? null : { type: 'pin.peek.view', pinId, durationMs, view }
}

/** Cor do laser repassado: `#rrggbb`, a forma que `Token.color` grava. */
const LASER_COLOR_PATTERN = /^#[0-9a-f]{6}$/i

/**
 * Valida o `room.text` que o jogador recebe. Mesma regra do recado: forma
 * errada, texto vazio ou acima do teto recusam a mensagem inteira. O título
 * pode vir vazio (nome da Sala oculto do jogador).
 */
export function parseRoomText(value: unknown): RoomTextMessage | null {
  if (!isRecord(value) || value.type !== 'room.text') return null
  const { id, title, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(title, 0, ROOM_TEXT_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, ROOM_TEXT_MAX_LENGTH)) return null
  return { type: 'room.text', id, title, text }
}

/**
 * Valida o `snapshot.elsewhere` que o jogador recebe: lista de fichas dele em
 * outra cena, cada uma com id (do tamanho que o `view.switch` aceita de volta),
 * nome e Sala em texto ('' vale). Qualquer item fora da forma recusa a lista
 * inteira. Devolve cópia só com os três campos.
 */
export function parseElsewhere(value: unknown): OwnTokenElsewhere[] | null {
  if (!Array.isArray(value)) return null
  const parsed: OwnTokenElsewhere[] = []
  for (const item of value) {
    if (!isRecord(item)) return null
    const { tokenId, name, room } = item
    if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH) || typeof name !== 'string' || typeof room !== 'string') return null
    parsed.push({ tokenId, name, room })
  }
  return parsed
}

/**
 * O corpo do laser, nos dois sentidos: `off: true` ou 1 a
 * `LASER_MAX_POINTS_PER_MESSAGE` pontos finitos. Devolve cópia só com `x`/`y`.
 */
function parseLaserBody(value: Record<string, unknown>): LaserMessage | null {
  if (value.off === true) return { type: 'laser', off: true }
  const { points } = value
  if (!Array.isArray(points) || points.length === 0 || points.length > LASER_MAX_POINTS_PER_MESSAGE) return null
  const parsed: RegionPoint[] = []
  for (const point of points) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return null
    parsed.push({ x: point.x, y: point.y })
  }
  return { type: 'laser', points: parsed }
}

/**
 * Valida a mensagem `laser` que o jogador recebe (objeto já desserializado).
 * Sem `from` nem `color` é o laser do mestre; com os dois, o de outro jogador
 * (`RelayedLaserMessage`). Um só dos dois, nome fora do teto, cor fora de
 * `#rrggbb` ou `key` torta recusam a mensagem inteira — a cor vai direto para
 * o desenho. Nome vazio só vale com `key`: sem ela, é o nome que separa o rastro.
 */
export function parseLaserMessage(value: unknown): LaserMessage | RelayedLaserMessage | null {
  if (!isRecord(value) || value.type !== 'laser') return null
  const body = parseLaserBody(value)
  if (body === null) return null
  const { from, color, key } = value
  if (from === undefined && color === undefined) return body
  if (key !== undefined && !isBoundedString(key, 1, REQ_ID_MAX_LENGTH)) return null
  const minFrom = key === undefined ? NAME_MIN_LENGTH : 0
  if (!isBoundedString(from, minFrom, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)) return null
  if (typeof color !== 'string' || !LASER_COLOR_PATTERN.test(color)) return null
  return key === undefined ? { ...body, from, color } : { ...body, from, color, key }
}

function parseDestinationMark(value: unknown): DestinationMark | null {
  if (!isRecord(value)) return null
  const { x, y, from, color, mine } = value
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isRoomName(from) || typeof mine !== 'boolean') return null
  // A cor vai direto para o desenho: só `#rrggbb`.
  if (typeof color !== 'string' || !SIGNAL_COLOR_PATTERN.test(color)) return null
  return { x, y, from, color, mine }
}

/**
 * Valida a lista de marcas que o jogador recebe. Mesma regra das outras
 * listas: acima do teto ou com uma marca torta, recusa inteira (não mostra
 * lista pela metade). Devolve cópia só com os campos conhecidos.
 */
export function parseDestinationsMessage(value: unknown): DestinationsMessage | null {
  if (!isRecord(value) || value.type !== 'destinations') return null
  const { marks } = value
  if (!Array.isArray(marks) || marks.length > MAX_DESTINATION_MARKS) return null
  const parsed: DestinationMark[] = []
  for (const item of marks) {
    const mark = parseDestinationMark(item)
    if (mark === null) return null
    parsed.push(mark)
  }
  return { type: 'destinations', marks: parsed }
}

/**
 * Teto da lista `places`: bem acima do que o host guarda por jogador (8), bem
 * abaixo de um host hostil inflando a memória da tela.
 */
export const PLACES_MAX = 32

/** Os campos de LUGARES de um snapshot, já conferidos. */
export interface SnapshotPlaces {
  place?: string
  places?: string[]
}

/**
 * Valida `place` e `places` do snapshot que o jogador recebe. Ausentes valem
 * (mestre antigo); presentes e tortos — id que não é texto curto, lista acima
 * do teto ou com item torto — devolvem `null`, e quem chama descarta a
 * mensagem inteira, como faz com os outros campos aditivos.
 */
export function parseSnapshotPlaces(value: Record<string, unknown>): SnapshotPlaces | null {
  const { place, places } = value
  const parsed: SnapshotPlaces = {}
  if (place !== undefined) {
    if (!isBoundedString(place, 1, REQ_ID_MAX_LENGTH)) return null
    parsed.place = place
  }
  if (places !== undefined) {
    if (!Array.isArray(places) || places.length > PLACES_MAX) return null
    const ids: string[] = []
    for (const id of places) {
      if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
      ids.push(id)
    }
    parsed.places = ids
  }
  return parsed
}

function parseDestination(value: Record<string, unknown>): DestinationMessage | null {
  if (value.clear === true) return { type: 'destination', clear: true }
  if (value.clear !== undefined) return null
  return isFiniteNumber(value.x) && isFiniteNumber(value.y) ? { type: 'destination', x: value.x, y: value.y } : null
}

function parseDiceRollEntry(value: unknown): DiceRollEntry | null {
  if (!isRecord(value)) return null
  const request = parseDiceRequest(value)
  if (request === null) return null
  const { id, from, master, results, total, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isRoomName(from) || !isNoteTime(at)) return null
  if (master !== undefined && (master !== true || from !== MASTER_ROLLER_NAME)) return null
  // Uma face por dado, cada uma de 1 a `sides`, e o total que elas dão: rolagem incoerente não vai à tela.
  if (!Array.isArray(results) || results.length !== request.count) return null
  const faces: number[] = []
  for (const face of results) {
    if (typeof face !== 'number' || !Number.isInteger(face) || face < 1 || face > request.sides) return null
    faces.push(face)
  }
  if (typeof total !== 'number' || total !== faces.reduce((sum, face) => sum + face, request.modifier)) return null
  const entry: DiceRollEntry = { id, from, ...request, results: faces, total, at }
  return master === true ? { ...entry, master } : entry
}

/**
 * Valida a rolagem que o jogador recebe. Forma errada, face fora do dado ou
 * total que não bate recusam a mensagem inteira. Devolve cópia só com os
 * campos conhecidos — marca de escondida, cena ou id de jogador ficam para trás.
 */
export function parseDiceRolled(value: unknown): DiceRolledMessage | null {
  if (!isRecord(value) || value.type !== 'dice.rolled') return null
  const roll = parseDiceRollEntry(value.roll)
  return roll === null ? null : { type: 'dice.rolled', roll }
}

/** Bilhete maior que isto nem é normalizado: o teto é de 80 e ninguém digita 320 espaços. */
const MARCA_TEXTO_BRUTO_MAX = MARCA_TEXTO_MAX * 4

/**
 * BILHETE NO LUGAR. Bilhete: o texto normalizado (`normalizarTextoDaMarca`)
 * tem de ter de 1 a `MARCA_TEXTO_MAX` letras — acima do teto a mensagem cai
 * inteira, em vez de gravar meio recado. Seta: um dos 8 rumos; texto que
 * viesse junto é jogado fora. Autor, hora e o resto ficam para trás.
 */
function parseMarkPlace(obj: Record<string, unknown>): MarkPlaceMessage | null {
  const { x, y, tipo, texto, rumo } = obj
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  if (tipo === 'seta') return isMarcaRumo(rumo) ? { type: 'mark.place', x, y, tipo, rumo } : null
  if (tipo !== 'bilhete' || !isBoundedString(texto, 1, MARCA_TEXTO_BRUTO_MAX)) return null
  const limpo = normalizarTextoDaMarca(texto)
  if (limpo.length === 0 || limpo.length > MARCA_TEXTO_MAX) return null
  return { type: 'mark.place', x, y, tipo, texto: limpo }
}

/**
 * Valida o `mark.place.result` que o jogador recebe. Motivo que este jogador
 * não conhece (mestre mais novo) vira a recusa comum, como na pista.
 */
export function parseMarkPlaceResult(value: unknown): MarkPlaceResultMessage | null {
  if (!isRecord(value) || value.type !== 'mark.place.result' || typeof value.ok !== 'boolean') return null
  if (value.ok) return { type: 'mark.place.result', ok: true }
  const { reason } = value
  const known: MarkPlaceRefusal = reason === 'full' || reason === 'too_soon' ? reason : 'unavailable'
  return { type: 'mark.place.result', ok: false, reason: known }
}

/** O traço do caminho: `ROUTE_MIN_POINTS` a `ROUTE_MAX_POINTS` pontos finitos. Devolve cópia só com `x`/`y`. */
function parseRoutePoints(points: unknown): RegionPoint[] | null {
  if (!Array.isArray(points) || points.length < ROUTE_MIN_POINTS || points.length > ROUTE_MAX_POINTS) return null
  const parsed: RegionPoint[] = []
  for (const point of points) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return null
    parsed.push({ x: point.x, y: point.y })
  }
  return parsed
}

/**
 * Valida as mensagens do CAMINHO DA RÉGUA que o jogador recebe. Nome fora do
 * teto, cor fora de `#rrggbb` (vai direto para o desenho) ou traço malformado
 * recusam a mensagem inteira. Devolve cópia só com os campos conhecidos.
 */
export function parseRouteMessage(value: unknown): RouteHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'route.shown': {
      const { from, color } = value
      const points = parseRoutePoints(value.points)
      if (points === null || !isRoomName(from)) return null
      if (typeof color !== 'string' || !LASER_COLOR_PATTERN.test(color)) return null
      return { type: 'route.shown', from, color, points }
    }
    case 'route.show.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'route.show.result', to, ok, reason } : { type: 'route.show.result', to, ok }
    }
    default:
      return null
  }
}

function parseRouteShow(obj: Record<string, unknown>): RouteShowMessage | null {
  const { to } = obj
  const points = parseRoutePoints(obj.points)
  if (points === null || !isRoomName(to)) return null
  return { type: 'route.show', to, points }
}

/**
 * Valida mensagem vinda do jogador. Aceita o objeto já desserializado ou a
 * string JSON crua do transporte. Devolve um objeto novo só com os campos
 * conhecidos; qualquer campo faltando ou malformado resulta em `null`.
 */
export function parsePlayerMessage(raw: unknown): PlayerMessage | null {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'join':
      return parseJoin(value)
    case 'token.move':
      return parseTokenMove(value)
    case 'ping':
      return value.away === true ? { type: 'ping', away: true } : { type: 'ping' }
    case 'view.resync':
      return { type: 'view.resync' }
    case 'view.rejected': {
      const campo = CAMPOS_DA_TELA.find((c) => c === value.campo)
      return campo === undefined ? null : { type: 'view.rejected', campo }
    }
    case 'view.patches':
      return { type: 'view.patches' }
    case 'signal':
      return parseSignal(value)
    case 'destination':
      return parseDestination(value)
    case 'door.toggle':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) ? { type: 'door.toggle', wallId: value.wallId } : null
    case 'door.request':
      return parseDoorRequest(value)
    case 'door.useKey':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) ? { type: 'door.useKey', wallId: value.wallId } : null
    case 'door.peek':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) ? { type: 'door.peek', wallId: value.wallId } : null
    case 'door.bar':
      return isBoundedString(value.wallId, 1, REQ_ID_MAX_LENGTH) && typeof value.on === 'boolean' ? { type: 'door.bar', wallId: value.wallId, on: value.on } : null
    case 'pin.bar':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) && typeof value.on === 'boolean' ? { type: 'pin.bar', pinId: value.pinId, on: value.on } : null
    case 'token.edit':
      return parseTokenEdit(value)
    case 'token.aura':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && typeof value.ligada === 'boolean' ? { type: 'token.aura', tokenId: value.tokenId, ligada: value.ligada } : null
    case 'personagem.criar':
      return parsePersonagemCriar(value)
    case 'personagem.editar':
      return parsePersonagemEditar(value)
    case 'personagem.imagem':
      return parsePersonagemImagem(value)
    case 'personagem.ajustar':
      return parsePersonagemAjustar(value)
    case 'livro.pedir':
      return parseLivroPedir(value)
    case 'medida.compartilhar':
      return parseMedidaCompartilhar(value)
    case 'batalha.passar':
      return parseBatalhaPassar(value)
    case 'batalha.recarregar':
      return parseBatalhaRecarregar(value)
    case 'batalha.desfazer':
      return parseBatalhaDesfazer(value)
    case 'batalha.agir':
      return parseBatalhaAgir(value)
    case 'batalha.reagir':
      return parseBatalhaReagir(value)
    case 'batalha.dano':
      return parseBatalhaDano(value)
    case 'batalha.armas':
      return parseBatalhaArmas(value)
    case 'batalha.zerarCarga':
      return parseBatalhaZerarCarga(value)
    case 'batalha.passiva':
      return parseBatalhaPassiva(value)
    case 'batalha.evoluir':
      return parseBatalhaEvoluir(value)
    case 'batalha.invocar':
      return parseBatalhaInvocar(value)
    case 'batalha.marcar':
      return parseBatalhaMarcar(value)
    case 'batalha.ajustar':
      return parseBatalhaAjustar(value)
    case 'batalha.contador':
      return parseBatalhaContador(value)
    case 'batalha.ajuda':
      return parseBatalhaAjuda(value)
    case 'batalha.companions':
      return parseBatalhaCompanions(value)
    case 'batalha.mira':
      return parseBatalhaMira(value)
    case 'batalhaDBT.declarar':
    case 'batalhaDBT.agir':
    case 'batalhaDBT.responder':
    case 'batalhaDBT.passar':
    case 'batalhaDBT.desfazer':
      return parseBatalhaDBTPlayerMessage(value)
    case 'danca.pronto':
    case 'danca.toques':
    case 'danca.fim':
      return parseDancaPlayerMessage(value)
    case 'fogo.pedir':
    case 'fogo.pronto':
    case 'fogo.entradas':
    case 'fogo.hash':
    case 'fogo.fim':
    case 'fogo.desistir':
      return parseFogoPlayerMessage(value)
    case 'bolha.pedir':
    case 'bolha.pronto':
    case 'bolha.fim':
    case 'bolha.desistir':
      return parseBolhaPlayerMessage(value)
    case 'alavanca.pedir':
    case 'alavanca.pronto':
    case 'alavanca.giro':
    case 'alavanca.pausa':
    case 'alavanca.continuar':
    case 'alavanca.desistir':
      return parseAlavancaPlayerMessage(value)
    case 'pesca.pedir':
    case 'pesca.pronto':
    case 'pesca.vivo':
    case 'pesca.lance':
    case 'pesca.fim':
      return parsePescaPlayerMessage(value)
    case 'objeto.abrir':
    case 'objeto.venceu':
      return parseObjetoPlayerMessage(value)
    case 'puzzle.entrar':
    case 'puzzle.acao':
    case 'puzzle.sair':
      return parsePuzzlePlayerMessage(value)
    case 'documento.ler':
    case 'documento.lido':
      return parseDocumentoPlayerMessage(value)
    case 'tiro.pedir':
    case 'tiro.pronto':
    case 'tiro.vivo':
    case 'tiro.fim':
      return parseTiroPlayerMessage(value)
    case 'jogoDeMesa.abrir':
    case 'jogoDeMesa.desafiar':
    case 'jogoDeMesa.cancelar':
    case 'jogoDeMesa.responder':
    case 'jogoDeMesa.lance':
    case 'jogoDeMesa.desistir':
    case 'jogoDeMesa.assistir':
    case 'jogoDeMesa.sair':
      return parseJogoDeMesaPlayerMessage(value)
    case 'pin.travel.request':
      return parseTravelRequest(value)
    case 'pin.travel.cancel':
      return { type: 'pin.travel.cancel' }
    case 'cabine.call':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'cabine.call', pinId: value.pinId } : null
    case 'pin.peek':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.peek', pinId: value.pinId } : null
    case 'laser':
      // Só o corpo: `from`/`color` mandados pelo jogador são jogados fora — o
      // nome e a cor quem põe é o host, pela conexão e pela ficha dele.
      return parseLaserBody(value)
    case 'clue.read':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'clue.read', pinId: value.pinId } : null
    case 'clue.peers':
      return { type: 'clue.peers' }
    case 'clue.show':
      return isBoundedString(value.clueId, 1, REQ_ID_MAX_LENGTH) && isRoomName(value.to) ? { type: 'clue.show', clueId: value.clueId, to: value.to } : null
    case 'pin.take':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.take', pinId: value.pinId } : null
    case 'pin.buy':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.itemId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'pin.buy', pinId: value.pinId, itemId: value.itemId }
        : null
    case 'item.acender':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.itemId, 1, REQ_ID_MAX_LENGTH) && typeof value.acesa === 'boolean'
        ? { type: 'item.acender', tokenId: value.tokenId, itemId: value.itemId, acesa: value.acesa }
        : null
    case 'item.usar':
      return isBoundedString(value.reqId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.vagaId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.alvoTokenId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'item.usar', reqId: value.reqId, tokenId: value.tokenId, vagaId: value.vagaId, alvoTokenId: value.alvoTokenId }
        : null
    case 'item.give':
      return isBoundedString(value.itemId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.toTokenId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'item.give', itemId: value.itemId, toTokenId: value.toTokenId }
        : null
    case 'coins.give':
      return isBoundedString(value.toTokenId, 1, REQ_ID_MAX_LENGTH) && isCoinAmount(value.moedas) && value.moedas > 0
        ? { type: 'coins.give', toTokenId: value.toTokenId, moedas: value.moedas }
        : null
    case 'trade.answer':
      return isBoundedString(value.offerId, 1, REQ_ID_MAX_LENGTH) && (value.answer === 'accept' || value.answer === 'refuse')
        ? { type: 'trade.answer', offerId: value.offerId, answer: value.answer }
        : null
    case 'trade.counter':
      return parseTradeCounter(value)
    case 'call.raise':
      return parseCallRaise(value)
    case 'call.lower':
      return { type: 'call.lower' }
    case 'mynotes.set': {
      const notes = parsePersonalNoteList(value.notes)
      return notes === null ? null : { type: 'mynotes.set', notes }
    }
    case 'point.action':
      return isPointActionKind(value.action) && isFiniteNumber(value.x) && isFiniteNumber(value.y)
        ? { type: 'point.action', action: value.action, x: value.x, y: value.y }
        : null
    case 'letter.peers':
      return { type: 'letter.peers' }
    case 'letter.send':
      return parseLetterSend(value)
    case 'chat.send':
      return parseChatSend(value)
    case 'dice.roll': {
      // Só o pedido: resultado, total e nome mandados pelo jogador são jogados fora.
      const request = parseDiceRequest(value)
      return request === null ? null : { type: 'dice.roll', ...request }
    }
    case 'pin.lever':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.lever', pinId: value.pinId } : null
    case 'seat.claim':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'seat.claim', tokenId: value.tokenId } : null
    case 'pin.read':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'pin.read', pinId: value.pinId } : null
    case 'cenario.lido':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) ? { type: 'cenario.lido', pinId: value.pinId } : null
    case 'secret.check.answer':
      return isBoundedString(value.id, 1, REQ_ID_MAX_LENGTH) && isSecretCheckResult(value.result)
        ? { type: 'secret.check.answer', id: value.id, result: value.result }
        : null
    case 'view.switch':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'view.switch', tokenId: value.tokenId } : null
    case 'map.share':
      return isRoomName(value.to) ? { type: 'map.share', to: value.to } : null
    case 'pin.answer':
      return isBoundedString(value.pinId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.tentativa, 1, LOCK_ANSWER_MAX_LENGTH)
        ? { type: 'pin.answer', pinId: value.pinId, tentativa: value.tentativa }
        : null
    case 'mark.place':
      return parseMarkPlace(value)
    case 'token.action':
      return parseTokenActionRequest(value)
    case 'wait.set':
      return parseWaitSet(value)
    case 'wait.clear':
      return { type: 'wait.clear' }
    case 'away':
      return typeof value.away === 'boolean' ? { type: 'away', away: value.away } : null
    case 'route.show':
      return parseRouteShow(value)
    case 'token.piso':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.stairId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'token.piso', tokenId: value.tokenId, stairId: value.stairId }
        : null
    case 'token.hide.request':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'token.hide.request', tokenId: value.tokenId } : null
    case 'vehicle.board':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) && isBoundedString(value.vehicleId, 1, REQ_ID_MAX_LENGTH)
        ? { type: 'vehicle.board', tokenId: value.tokenId, vehicleId: value.vehicleId }
        : null
    case 'vehicle.leave':
      return isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH) ? { type: 'vehicle.leave', tokenId: value.tokenId } : null
    default:
      return null
  }
}

/**
 * O `reqId` de um `chat.send` que o `parsePlayerMessage` recusou, quando dá
 * para lê-lo: o host responde `chat.send.result` recusado a esse pedido, e o
 * chat do jogador sabe que foi AQUELA mensagem. Sem `reqId` legível, `null`:
 * vale o `invalid_message` de sempre.
 */
export function chatSendReqIdOf(raw: unknown): string | null {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(value) || value.type !== 'chat.send') return null
  return isBoundedString(value.reqId, 1, REQ_ID_MAX_LENGTH) ? value.reqId : null
}

/** Lista de ids de item: até `TRADE_ITEMS_MAX`, cada um id válido. `null` = forma torta. */
function parseItemIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > TRADE_ITEMS_MAX) return null
  const ids: string[] = []
  for (const id of value) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
    ids.push(id)
  }
  return ids
}

/** Contraproposta: a oferta, os ids dos itens e as moedas. Quem confere se ele os tem é o host. */
function parseTradeCounter(obj: Record<string, unknown>): TradeCounterMessage | null {
  const itemIds = parseItemIds(obj.itemIds)
  if (!isBoundedString(obj.offerId, 1, REQ_ID_MAX_LENGTH) || itemIds === null || !isCoinAmount(obj.moedas)) return null
  return { type: 'trade.counter', offerId: obj.offerId, itemIds, moedas: obj.moedas }
}

/** Um lado "dou" da oferta, como o jogador o recebe: nomes limpos e moedas. */
function parseTradeGive(value: unknown): TradeOfferMessage['dou'] | null {
  if (!isRecord(value) || !Array.isArray(value.itens) || value.itens.length > TRADE_ITEMS_MAX || !isCoinAmount(value.moedas)) return null
  const itens: string[] = []
  for (const nome of value.itens) {
    if (typeof nome !== 'string' || cleanItemName(nome) === '') return null
    itens.push(cleanItemName(nome))
  }
  return { itens, moedas: value.moedas }
}

/** O lado "peço": itens da mochila dele (id e nome) e moedas. */
function parseTradeAsk(value: unknown): TradeOfferMessage['peco'] | null {
  if (!isRecord(value) || !Array.isArray(value.itens) || value.itens.length > TRADE_ITEMS_MAX || !isCoinAmount(value.moedas)) return null
  const itens: CarriedItem[] = []
  for (const item of value.itens) {
    if (!isRecord(item) || !isBoundedString(item.id, 1, REQ_ID_MAX_LENGTH) || typeof item.nome !== 'string' || cleanItemName(item.nome) === '') return null
    itens.push({ id: item.id, nome: cleanItemName(item.nome) })
  }
  return { itens, moedas: value.moedas }
}

/**
 * MOEDAS E TROCA: valida a oferta e o fim da troca que o jogador recebe.
 * Forma errada recusa a mensagem inteira; a cópia leva só os campos
 * conhecidos — cena, ficha de outro ou id de NPC que viessem juntos ficam para trás.
 */
export function parseHostTradeMessage(value: unknown): TradeOfferMessage | TradeClosedMessage | null {
  if (!isRecord(value) || !isBoundedString(value.offerId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'trade.closed') {
    const result = TRADE_CLOSED_RESULTS.find((known) => known === value.result)
    return result === undefined ? null : { type: 'trade.closed', offerId: value.offerId, result }
  }
  if (value.type !== 'trade.offer' || !isBoundedString(value.de, 1, TRADE_FROM_MAX_LENGTH)) return null
  if (!isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  const dou = parseTradeGive(value.dou)
  const peco = parseTradeAsk(value.peco)
  if (dou === null || peco === null) return null
  return { type: 'trade.offer', offerId: value.offerId, tokenId: value.tokenId, de: value.de, dou, peco }
}

export function isCallReason(value: unknown): value is CallReason {
  return typeof value === 'string' && CALL_REASONS.some((reason) => reason === value)
}

/**
 * Chamado do jogador. O texto é opcional e sai aparado; em branco vale "sem
 * texto". Acima do teto recusa a mensagem inteira: cortar mudaria o que o
 * jogador escreveu sem ele saber.
 */
function parseCallRaise(obj: Record<string, unknown>): CallRaiseMessage | null {
  const { reason, text } = obj
  if (!isCallReason(reason)) return null
  if (text === undefined) return { type: 'call.raise', reason }
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (trimmed.length > CALL_TEXT_MAX_LENGTH) return null
  return trimmed.length === 0 ? { type: 'call.raise', reason } : { type: 'call.raise', reason, text: trimmed }
}

/** Valida o `call.reply` que o jogador recebe: mesma regra do recado por cena. */
export function parseCallReply(value: unknown): CallReplyMessage | null {
  if (!isRecord(value) || value.type !== 'call.reply') return null
  const { id, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  return { type: 'call.reply', id, text }
}
