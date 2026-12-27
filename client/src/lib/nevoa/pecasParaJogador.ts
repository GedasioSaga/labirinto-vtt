/**
 * PEÇAS PARA O JOGADOR: a porta, a luz, a região, a parede e o objeto como o jogador os recebe — só a lista do que vai.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { DoorState, Drawing, Light, MapData, Region, Stair, Wall } from '../../types/map'
import { closeIfLocked } from '../doorLock'
import { fechaduraParaOJogador } from '../fechaduras/fechadura'
import { mobiliaParaJogador } from '../mobilia'
import { propPlayerImage, propPlayerLabel } from '../propPlayerLook'
import { itemDoBrilho, itemDoObjeto, itemParaJogador } from '../itemNoMapa'
import { abrivelNoMapa } from '../../regras/puzzleNaTampa'
import { somParaJogador } from '../brilhoESomDoObjeto'
import { withoutAttachment } from '../lightAttachment'
import { lerRitmoDaLuz } from '../ritmoDaLuz'
import { lerFormaDaLuz } from '../luzViva'
import { videoParaJogador } from '../videoDoObjeto'
import { marcaDoCanhao } from '../../regras/canhao'
import { marcaDaPassagem } from '../../regras/abreEFecha/estado'
import { colheitaLigada } from '../../regras/colheita/vista'
import { alturaLida } from '../../regras/sombra/leitura'
import { idOpaco } from './idOpaco'

/**
 * LUZ VISTA DE LONGE: o que o jogador recebe de uma luz fora da visão dele.
 * Montada campo a campo para nada além do ponto atravessar: raio 0 (sem halo,
 * então nada do que a luz ilumina aparece), sem a ficha que a carrega e sem
 * as marcas de editor do mestre.
 */
export function farLightPoint(light: Light): Light {
  return { id: light.id, x: light.x, y: light.y, radius: 0, color: light.color, intensity: light.intensity, vistaDeLonge: true }
}

/**
 * A LUZ SEM O DONO (0.6.39): a tocha presa numa ficha que não vai neste recorte
 * sai sem o vínculo e com OUTRO id. O de sempre, que o jogador já recebeu junto
 * da ficha quando a viu de perto, diria de quem é o ponto de luz lá longe. O
 * novo é o mesmo a cada recorte: a tela não apaga e acende a luz parada.
 */
export function luzSemDono(light: Light): Light {
  return light.attachedTokenId === undefined ? light : { ...withoutAttachment(light), id: idOpaco(light.id) }
}

/**
 * Porta explorada que o jogador nunca viu: aparece fechada e destrancada, já
 * com a cor dela (COR DA PORTA) — a cor é aparência, igual de longe e de perto.
 */
export function unseenDoor(door: DoorState): DoorState {
  const unseen: DoorState = { open: false, locked: false, kind: door.kind }
  if (door.cor !== undefined) unseen.cor = door.cor
  return unseen
}

/**
 * A porta como o jogador a vê: aberta ou fechada, nunca trancada — e sem o
 * "Abre com" (CHAVE ABRE PORTA): o jogador nunca descobre que portas uma chave
 * abre. Quem tem a chave só lê o nome dela na recusa do toque (`hostSession`).
 * Aberta E trancada (mapa ou lembrança de antes da regra) fecha antes de o
 * cadeado sair (`closeIfLocked`): o host já a trata como fechada
 * (`isDoorPassable`), e sem isso o jogador a receberia aberta e destrancada.
 */
export function withoutLock(door: DoorState): DoorState {
  const { abreCom: _chave, fechadura, ...semChave } = closeIfLocked(door)
  // FECHADURA: vai só enquanto a porta está trancada, sem o segredo (é o que dá o "Tentar abrir");
  // destrancada, some. Diz ao jogador que esta porta está trancada: o cadeado, o teclado e o disco se veem.
  if (!door.locked || fechadura === undefined) return { ...semChave, locked: false }
  return { ...semChave, locked: false, fechadura: fechaduraParaOJogador(fechadura) }
}

/**
 * A porta como o jogador pode recebê-la: LISTA DO QUE VAI, como `pinForPlayer`.
 * `porEstado` (ESTADO DO MUNDO) fica de fora: o id do estado e os valores que
 * o mestre escreveu ("Maré", "baixa") diriam o que manda na porta e qual valor
 * a abre. O jogador recebe só o efeito, já gravado em `open`/`locked`.
 * `opensFrom` (PORTA DE UM LADO) também: o lado que abre é regra do mestre — o
 * jogador descobre tentando, e quem decide é o host (`net/hostSession.ts`),
 * com a porta do mapa do mestre. `abreCom` já sai antes, em `withoutLock`.
 * `semEspiar` (o mestre não deixa espiar por esta porta) vai, e só como `true`:
 * a tela do jogador esconde o "Espiar pela porta" em vez de oferecer um botão
 * que o host vai recusar. Quem recusa continua sendo o host. A porta que o
 * jogador nunca viu chega por `unseenDoor`, sem o campo, e a secreta sai como
 * parede antes de chegar aqui.
 * `animacao` (PORTA ANIMADA) vai: é só como a porta se mexe ao abrir, e a tela
 * do jogador toca a mesma animação que a do mestre. Não diz nada do outro lado.
 * `secret` (PORTA SECRETA) fica no mestre: a fechada saiu como parede antes daqui,
 * e a marca na aberta ou na comum só diria o que o mestre escolheu.
 * `cor` (COR DA PORTA) vai pelo mesmo motivo: a tela dele pinta a porta como a
 * do mestre. O cadeado e o contorno vermelho, não: a trancada chega fechada comum.
 */
export function doorForPlayer(door: DoorState): DoorState {
  const forPlayer: DoorState = { open: door.open, locked: door.locked, kind: door.kind }
  if (door.semEspiar === true) forPlayer.semEspiar = true
  if (door.animacao !== undefined) forPlayer.animacao = door.animacao
  if (door.cor !== undefined) forPlayer.cor = door.cor
  // FECHADURA: `withoutLock` já a deixou só na trancada e sem o segredo (`fechaduraParaOJogador`).
  if (door.fechadura !== undefined) forPlayer.fechadura = door.fechadura
  return forPlayer
}

/**
 * A luz como o jogador pode recebê-la: LISTA DO QUE VAI, como `doorForPlayer`.
 * `porEstado` (ESTADO DO MUNDO) fica de fora: diria qual estado apaga a luz e
 * com que valor. `locked`/`hidden` são do editor do mestre.
 */
export function lightForPlayer(light: Light): Light {
  const forPlayer: Light = { id: light.id, x: light.x, y: light.y, radius: light.radius, color: light.color, intensity: light.intensity }
  if (light.attachedTokenId !== undefined) forPlayer.attachedTokenId = light.attachedTokenId
  // CAMADA: só o id, como na ficha (`tokenForPlayer`).
  if (light.camada !== undefined) forPlayer.camada = light.camada
  // ITEM QUE ILUMINA: o "crepita como fogo" treme também na tela dele.
  if (light.crepita === true) forPlayer.crepita = true
  // RITMO DA LUZ: pulsa na tela dele também. Conferido na saída: o jogador não relê o que chega.
  const ritmo = lerRitmoDaLuz(light.ritmo)
  if (ritmo !== undefined) forPlayer.ritmo = ritmo
  // FORMA DA LUZ (22/12/2026, item 11): o cone é o que se vê aceso. Relida na saída, como o ritmo.
  const forma = lerFormaDaLuz(light.forma)
  if (forma !== undefined) forPlayer.forma = forma
  // TINGE O OBJETO: o mesmo núcleo na tela dele. Número torto não sai.
  const tinge = light.tingeDoObjeto
  if (tinge !== undefined && Number.isFinite(tinge.raio) && tinge.raio > 0 && Number.isFinite(tinge.forca)) {
    forPlayer.tingeDoObjeto = { raio: tinge.raio, forca: Math.min(1, Math.max(0, tinge.forca)) }
  }
  return forPlayer
}

const desenhosParaOJogador = new WeakMap<Drawing, Drawing>()

/**
 * O desenho como o jogador pode recebê-lo: LISTA DO QUE VAI, como `lightForPlayer`
 * — a forma, o traço, o piso e a camada. Ficam no mestre `paredes` (contaria que
 * o contorno barra a passagem, até com a parede invisível), `locked`, `secret` e
 * as alças do editor (`pontosChave`). A MESMA referência enquanto o desenho não
 * muda: a tela dele só refaz o que mudou.
 */
export function drawingForPlayer(drawing: Drawing): Drawing {
  const pronto = desenhosParaOJogador.get(drawing)
  if (pronto !== undefined) return pronto
  const novo = formaDoDesenho(drawing)
  desenhosParaOJogador.set(drawing, novo)
  return novo
}

function formaDoDesenho(d: Drawing): Drawing {
  const comum = { id: d.id, color: d.color, ...(d.piso === undefined ? {} : { piso: d.piso }), ...(d.camada === undefined ? {} : { camada: d.camada }) }
  switch (d.kind) {
    case 'freehand':
      return { ...comum, kind: d.kind, points: d.points, width: d.width, ...pontaETracejado(d), ...(d.texture === undefined ? {} : { texture: d.texture }) }
    case 'curve':
      return { ...comum, kind: d.kind, points: d.points, width: d.width, ...pontaETracejado(d) }
    case 'line':
      return { ...comum, kind: d.kind, x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, width: d.width, ...pontaETracejado(d) }
    case 'path':
      return { ...comum, kind: d.kind, points: d.points, width: d.width }
    case 'circle':
      return { ...comum, kind: d.kind, cx: d.cx, cy: d.cy, radius: d.radius, width: d.width, filled: d.filled, fillAlpha: d.fillAlpha }
    case 'ellipse':
      return { ...comum, kind: d.kind, cx: d.cx, cy: d.cy, rx: d.rx, ry: d.ry, width: d.width, filled: d.filled, fillAlpha: d.fillAlpha }
    case 'rect':
      return { ...comum, kind: d.kind, x: d.x, y: d.y, w: d.w, h: d.h, width: d.width, filled: d.filled, fillAlpha: d.fillAlpha }
    case 'polygon':
      return { ...comum, kind: d.kind, points: d.points, width: d.width, filled: d.filled, fillAlpha: d.fillAlpha }
    case 'text':
      return { ...comum, kind: d.kind, x: d.x, y: d.y, text: d.text, fontSize: d.fontSize, ...(d.fontFamily === undefined ? {} : { fontFamily: d.fontFamily }) }
  }
}

function pontaETracejado<C, T>(d: { cap?: C; dash?: T }): { cap?: C; dash?: T } {
  return { ...(d.cap === undefined ? {} : { cap: d.cap }), ...(d.dash === undefined ? {} : { dash: d.dash }) }
}

/**
 * A região como o jogador pode recebê-la: só o que a tela dele desenha.
 * `data` (dado livre do mestre, ex.: o `endereco` de cada cômodo), `tag` (o
 * rótulo que o mestre dá à região, que nomeia a área no aviso de gatilho) e
 * `locked` (trava do editor) ficam no mestre — nada em `player/` nem em
 * `pixi/` os lê. `tag` e `data` são obrigatórios no tipo, então saem vazios.
 * A `room` segue para a regra dela logo em seguida no recorte. O `som` da sala
 * (SOM PELA PORTA, ideia 7) também fica: a jogadora recebe só o que ouviria,
 * pelo `somPelaPorta` (`net/somPelaPortaNoHost.ts`), nunca o arquivo nem o "abafa".
 * A PLANTA DA CASA (`Region.planta`: o tipo, a estratégia e os cômodos) também fica:
 * diria qual cômodo é o quarto antes de ela entrar.
 * O ESTADO DA SALA (`Region.estadoDoInterior`, 22/12/2026) também fica: ele guarda as peças que o mestre tirou.
 */
export function regionForPlayer(region: Region): Region {
  const { data: _data, tag: _tag, locked: _locked, som: _som, planta: _planta, estadoDoInterior: _estado, ...drawn } = region
  return { ...drawn, tag: '', data: {} }
}

/**
 * GRADE DE PRISÃO (`Wall.grade`, Meio-Termo): é desenho da JANELA (vê e não
 * passa) numa parede sem porta. Fora disso a grade não tem o que desenhar e
 * não sai — inclusive no pedaço de porta secreta, que já chega sem `janela`
 * (`secretDoorAsWall`). Só `true` atravessa. Mesma referência quando não há o que tirar.
 */
export function gradeSoNaJanela(wall: Wall): Wall {
  if (!('grade' in wall) || (wall.grade === true && wall.janela === true && wall.door === null)) return wall
  const { grade: _grade, ...semGrade } = wall
  return semGrade
}

const paredesSemEdicao = new WeakMap<Wall, Wall>()

/**
 * A parede sem o que é do editor: de que desenho nasceu (`desenhoId`, que ligaria
 * a parede ao contorno que o jogador vê), o cadeado, o "escondida" e a marca da
 * planta da casa (`planta`: o id da sala e a assinatura; a parede chega como
 * qualquer parede). Mesma referência enquanto a parede não muda, e quando não há
 * o que tirar.
 *
 * A parede que "Deixa passar" sai como a que barra: o campo contaria que ela é
 * falsa, e o clique para andar faria o caminho por dentro dela. Quem decide o
 * passo é o mestre, com a parede de verdade: arrastar a ficha por ela continua
 * passando, e é assim que se descobre.
 */
export function wallForPlayer(wall: Wall): Wall {
  const falsa = wall.door === null && !wall.blocksMove
  if (!falsa && wall.desenhoId === undefined && wall.locked === undefined && wall.hidden === undefined && wall.planta === undefined) return wall
  const pronta = paredesSemEdicao.get(wall)
  if (pronta !== undefined) return pronta
  const { desenhoId: _desenho, locked: _cadeado, hidden: _escondida, planta: _planta, ...resto } = wall
  const nova: Wall = falsa ? { ...resto, blocksMove: true } : resto
  paredesSemEdicao.set(wall, nova)
  return nova
}

const escadasSemEdicao = new WeakMap<Stair, Stair>()

/** A escada sem o que é do editor: o cadeado, o "escondida" e o "secreta". Mesma regra de referência da parede. */
export function stairForPlayer(stair: Stair): Stair {
  if (stair.locked === undefined && stair.hidden === undefined && stair.secret === undefined) return stair
  const pronta = escadasSemEdicao.get(stair)
  if (pronta !== undefined) return pronta
  const { locked: _cadeado, hidden: _escondida, secret: _secreta, ...nova } = stair
  escadasSemEdicao.set(stair, nova)
  return nova
}

export function wallWithPlayerDoor(wall: Wall): Wall {
  return wall.door === null ? wall : { ...wall, door: doorForPlayer(wall.door) }
}

/**
 * O objeto (cama, baú, mesa) como o jogador pode recebê-lo: a SILHUETA e mais
 * nada. A tela dele pinta o retângulo chapado no lugar do móvel, com o tamanho
 * e a rotação que o mestre deu (`pixi/drawPropSilhouettes.ts`).
 *
 * LISTA DO QUE VAI, no molde de `pinForPlayer`: a versão anterior copiava o
 * objeto inteiro e só apagava a imagem, e com isso a trava de edição do mestre
 * (`locked`) e qualquer campo que o arquivo trouxesse sem o app conhecer
 * chegavam ao jogador. Ficam de fora:
 * - `src`: caminho no disco do mestre — o jogador não tem a imagem;
 * - `linkedMapPath`: diria que existe outro mapa ligado ao objeto;
 * - `locked`, `hidden`, `secret`: estado de edição do mestre (o que está
 *   oculto nem chega aqui: o filtro acima já tirou);
 * - `planta`: a marca do móvel que a planta da casa pôs (o id da sala).
 * `layer` vai porque a tela do jogador também filtra por camada (`visibleProps`).
 * `trancados`: os objetos com puzzle por resolver (`trancadosPeloPuzzle`).
 */
export function propForPlayer(prop: MapData['props'][number], andam: ReadonlyMap<string, 'empurrar' | 'puxar'>, trancados: ReadonlySet<string>): MapData['props'][number] {
  const forPlayer: MapData['props'][number] = {
    id: prop.id,
    x: prop.x,
    y: prop.y,
    width: prop.width,
    height: prop.height,
    src: '',
    linkedMapPath: null,
  }
  if (prop.rotation !== undefined) forPlayer.rotation = prop.rotation
  if (prop.layer !== undefined) forPlayer.layer = prop.layer
  // CAMADA: só o id, como na ficha (`tokenForPlayer`).
  if (prop.camada !== undefined) forPlayer.camada = prop.camada
  // MOBÍLIA DESENHADA: o tipo é o desenho que a tela do jogador pinta por cima
  // da silhueta. Só chega aqui o móvel que ele enxerga (o filtro acima tirou o
  // resto), então o tipo não diz nada que a silhueta na tela já não diga. A
  // aparência, a vista, a curva, a forma, o tecido e o desenho (Meio-Termo) vão
  // junto, pela PORTA ÚNICA de `lib/mobilia.ts`: só o que o desenho sabe pintar.
  Object.assign(forPlayer, mobiliaParaJogador(prop))
  // OBJETO COM RÓTULO OU IMAGEM: só chega aqui objeto que o jogador enxerga
  // (oculto, secreto, sob teto fechado e fora da visão já saíram acima), então
  // o nome e a cópia pequena vão junto dele e de mais nenhum. Passam pela regra
  // de `propPlayerLook.ts`: rótulo aparado e curto, imagem só em data URL.
  const label = propPlayerLabel(prop.playerLabel)
  if (label !== undefined) forPlayer.playerLabel = label
  const image = propPlayerImage(prop.playerImage)
  if (image !== undefined) forPlayer.playerImage = image
  // ITEM NO CHÃO (entrega 5): a tela do jogador desenha a imagem do item e o
  // toque abre o cartão dele. Cópia limpa e pela lista do que vai
  // (`itemParaJogador`): imagem só por referência de mídia — o snapshot nunca
  // carrega a imagem embutida —, sem o id do acervo nem o preço.
  // ESTRELA DO ITEM (17/11/2026): só "algo brilha" — a marca e `itemDoBrilho`,
  // sem nome, imagem, descrição, categoria nem quantidade. O nome chega na
  // resposta do "Pegar"; o item inteiro, na mochila.
  const item = itemDoObjeto(prop)
  if (item !== null && prop.marcaDoItem === 'estrela') {
    forPlayer.marcaDoItem = 'estrela'
    forPlayer.item = itemDoBrilho(item)
  } else if (item !== null) forPlayer.item = itemParaJogador(item)
  // BARRA A PASSAGEM (`lib/obstaculosDeObjeto.ts`): a tela dele planeja o
  // caminho com a mesma escolha do mestre. Só booleano (a travessia não confia
  // no mapa do mestre); do objeto que ele já vê, não conta nada além disso.
  if (typeof prop.barraPassagem === 'boolean') forPlayer.barraPassagem = prop.barraPassagem
  // TAPA A VISÃO (construções, 12/11/2026): a luz e a "Visão" da batalha na tela dele são contadas com o recorte,
  // com a mesma escolha do mestre. Só booleano; da construção que ele já recebe, não conta nada além disso.
  if (typeof prop.tapaVisao === 'boolean') forPlayer.tapaVisao = prop.tapaVisao
  // BAÚ, CAIXA E BARRIL (15/11/2026): só se abre com minigame ("fechado") ou já foi aberto. O conteúdo
  // (itens, moedas, armadilha) nunca vai: o jogador só descobre ao vencer, pelo desfecho do host.
  // Com um puzzle por resolver em cima, o cofre e o baú ainda não se abrem (`regras/puzzleNaTampa.ts`).
  const abrivel = abrivelNoMapa(prop, trancados)
  if (abrivel !== undefined) forPlayer.abrivel = abrivel
  // CANHÃO (25/12): só se ela o pega. A especialidade e o alcance vão a quem pegou; o lado, o dano e o inimigo, a ninguém.
  const canhao = marcaDoCanhao(prop, trancados)
  if (canhao !== undefined) forPlayer.canhaoNaTela = canhao
  // O QUE SE COLHE AQUI (25/12): só "aqui se colhe". A lista, as regras e o que já saiu ficam no mestre; quem encosta pede.
  if (colheitaLigada(prop) !== null) forPlayer.colheNaTela = true
  // ABRE E FECHA (26/12): o que muda a tela dela. A tranca, a chave, o dano e a alavanca ficam no mestre.
  const passagem = marcaDaPassagem(prop)
  if (passagem !== undefined) forPlayer.passagemNaTela = passagem
  // ESTÁTUAS NO MAPA (01/12): só "esta anda" (e se puxa), da estátua que ele já vê; nada das marcas nem da porta.
  const anda = andam.get(prop.id)
  if (anda !== undefined) forPlayer.empurravel = anda
  // FAZ SOM (0.6.41): de onde tocar, quanto e até onde, sem o nome do arquivo. O brilho não vai: a luz dele já sai
  // com as outras luzes, com a visão conferida (`luzesDosItens`).
  const som = somParaJogador(prop)
  if (som !== undefined) forPlayer.som = som
  // ALTURA DA SOMBRA e VÍDEO (22/12/2026, itens 1 e 29): aparência da peça que ele já vê. Torto não sai.
  Object.assign(forPlayer, alturaLida(prop.alturaDaSombra))
  const video = videoParaJogador(prop)
  if (video !== undefined) forPlayer.video = video
  return forPlayer
}
