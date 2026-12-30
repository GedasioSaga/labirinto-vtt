/** A vista de cada ficha no mapa do jogador: disco, foto, nome, anel do dono, frente, selos e o levantar ao agarrar (saíram do `PlayerView.tsx`, Fase 3). */
import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js'
import type { FederatedPointerEvent } from 'pixi.js'
import type { MapData, Token, TokenCompanion } from '../../types/map'
import { drawOwnerRing } from '../ownerMarker'
import { companionLabelText, drawCompanionRing } from '../companionMarker'
import { screenLabelSizing } from '../../pixi/screenLabel'
import { descidaDosNomes, type NomeNoMapa } from '../../lib/nomesEncostados'
import { faseDoMarcador } from '../../pixi/drawMarcadorDeContinente'
import {
  criarVistaDoMarcador,
  escalarVistaDoMarcador,
  pintarVistaDoMarcador,
  posarVistaDoMarcador,
  type VistaDoMarcador,
} from '../../pixi/vistaDoMarcador'
import { TOKEN_FRAME_COLOR, TOKEN_FRAME_WIDTH, TOKEN_NAME_FILL_COLOR, TOKEN_NAME_OUTLINE_COLOR } from '../../pixi/constants'
import { raioDaFoto } from '../../pixi/fichas/moldura/medidas'
import { encaixarDentro, sincronizarMoldura, soltarMoldura, type VistaDaMoldura } from '../../pixi/fichas/moldura/vistaDaMoldura'
import { lerMolduraNaTela } from '../../lib/molduras'
import { parseHexColor } from '../../lib/tokenColor'
import { readTokenHealth } from '../../lib/tokenHealth'
import { drawTokenHealthBar, HEALTH_BAR_LABEL, tokenLabelTop } from '../../pixi/drawTokenHealth'
import {
  criarTextoDosSelos,
  escalarTextoDosSelos,
  pintarTextoDosSelos,
  texturaDaForma,
  textureFromDataUrl,
} from '../../pixi/tokenPhotoSprite'
import { isTokenPhotoData, tokenPhotoRef } from '../../lib/tokenPhoto'
import { tokenConditionsOf } from '../../lib/tokenConditions'
import { condicoesPropriasOf } from '../../lib/condicoesProprias'
import { CONDITION_MARKS_LABEL, drawTokenConditions } from '../../pixi/drawTokenConditions'
import { watchAlertOf } from '../../lib/npcWatch'
import { WATCH_ALERT_LABEL, drawWatchAlert } from '../../pixi/drawNpcWatch'
import { TOKEN_LOCK_LABEL, drawTokenLock } from '../../pixi/drawTokenLock'
import { TOKEN_FROST_LABEL, drawTokenFrozen } from '../../pixi/drawTokenFrozen'
import { tokenLabelObstacles, type LabelObstacle } from '../../pixi/drawRoomNames'
import { applyTokenTouch, syncTokenTouch } from '../tokenTouch'
import { peDosSelos, topoDaFicha } from '../../pixi/fichas/altoDaFicha'
import { encostarBalao, posarBalao, type BalaoDaFala } from '../../pixi/fichas/balaoDaFala'
import { escreverAFala, livrarAsMarcas } from '../../pixi/fichas/falasNaCena'
import { drawFacingNib, facingLabelOffset, tokenFacing } from '../facingMarker'
import { syncTurn, type TokenTurns } from '../tokenTurn'
import { reescalarCorpo, type CorpoNaTela } from '../../pixi/fichas/corpoDoVeiculo'
import { altoDoCorpoNoMeio, temCorpo } from '../../regras/veiculo/corpo'
import { lastSeenLabel, type LastSeenGhost } from '../lastSeen'
import { rotuloDaFicha } from '../../lib/encontroMarcado'
import { estaCongelada } from '../../regras/congelado'
import type { AvisosDaVidaNaTela } from '../../net/protocoloDaVida'
import { prefersReducedMotion } from './constantes'

export const OWN_TOKEN_COLOR = 0x3b82f6
export const OWN_TOKEN_CSS = `#${OWN_TOKEN_COLOR.toString(16).padStart(6, '0')}`
export const OTHER_TOKEN_COLOR = 0x9ca3af
export const TOKEN_OUTLINE = 0xffffff
export const LABEL_FONT_SIZE = 12
/** O veículo com corpo fica por baixo de toda ficha: quem vai a bordo aparece em cima dele e pega o dedo primeiro. */
export const Z_DO_CORPO = -1
/** No ar passa por cima de toda ficha do chão, a própria também; o mais alto por cima, e quem vai nele logo acima dele (`ordemNoAr`, 30/12/2026). */
export const Z_NO_AR = 1.5
/** Acima da própria (o `redesenho.ts` repõe a ordem a cada tela): o balão nunca fica por baixo de outra ficha. */
const Z_DE_QUEM_FALA = 2

export interface TokenView {
  wrapper: Container
  body: Graphics
  /** Foto do token, recortada no círculo por `photoMask`; invisível quando o token não tem foto. */
  photo: Sprite
  photoMask: Graphics
  /** VEÍCULO COM CORPO (V3, 26/12/2026): a arte do objeto, no lugar do disco, posta pelo `redesenho.ts`. `null` = ficha de sempre. */
  corpo: CorpoNaTela | null
  /** MOLDURA (22/12/2026, item 33): o aro desenhado e o personagem que sai dele, os mesmos do mestre. `null` = o aro liso, em `body`. */
  moldura: VistaDaMoldura | null
  /** CAMPO DE BATALHA: o lado da ficha toma o lugar da moldura (`campoNoJogador.ts` a tira e devolve por `semMoldura`). */
  semMoldura: boolean
  /** Refaz o disco ou a foto, com o aro dela, pelas medidas da última pintura: a textura chega depois, e a batalha troca o aro. */
  refazerOVisual: () => void
  /** Aro de dono (ownerMarker.ts): só na ficha do próprio jogador, com espessura de TELA. */
  ring: Graphics
  /** Raio do disco em px de mundo e se a ficha é do jogador: o aro se refaz no zoom sem o token à mão. */
  radius: number
  own: boolean
  /** Raio e zoom do aro desenhado por último; `null` = sem aro. */
  ringKey: string | null
  /** Cor do aro de COMPANHEIRO (ficha de outro jogador, `companionMarker.ts`); `null` = NPC ou a própria ficha. */
  companionColor: number | null
  /** "Caio (jogador)" embaixo do nome do personagem; vazio e escondido fora da ficha de companheiro. */
  companionLabel: Text
  /** Bico da frente (facingMarker.ts), acima do aro e abaixo do nome; vazio e escondido na ficha sem frente. */
  facingNib: Graphics
  /** Para onde a ficha olha, em radianos (`tokenFacing`); `null` = sem frente. O ângulo DESENHADO é `facingNib.rotation`. */
  facing: number | null
  /** Raio, dono e zoom do bico desenhado por último; `null` = sem bico. */
  facingKey: string | null
  /** Barra de vida sob o disco, o mesmo desenho do mestre (`pixi/drawTokenHealth.ts`).
   *  Só chega vida que o mestre deixou os jogadores verem (`lib/fogFilter.ts`). */
  bar: Graphics
  /** Há barra de vida: o nome desce para baixo dela (`tokenLabelTop`), com ou sem bico. */
  hasHealth: boolean
  label: Text
  /** Marcas de condição que o mestre pôs na ficha (mesmo desenho do editor, `pixi/drawTokenConditions.ts`). */
  marks: Graphics
  /** Balão do guarda (?, !) — só chega a marca, nunca o cone (`lib/fogFilter.ts`). */
  alert: Graphics
  /** Cadeado da ficha que o mestre segura (`pixi/drawTokenLock.ts`) — só na PRÓPRIA ficha. */
  lock: Graphics
  /** Floco da ficha que o mestre congelou (`pixi/drawTokenFrozen.ts`) — só na PRÓPRIA ficha, no canto do cadeado. */
  frost: Graphics
  key: string
  /**
   * MAPA DE CONTINENTE: a cor do pino (`Token.pino`, que só o recorte escreve);
   * `null` = ficha de sempre. Com pino, o disco, a foto, o aro, o bico, a vida,
   * as marcas e o nome da ficha somem: só o pino, com o nome dele embaixo.
   */
  pino: string | null
  /** O pino (`pixi/vistaDoMarcador.ts`): nasce na primeira vez que a ficha vira pino e só se esconde depois. */
  marcador: VistaDoMarcador | null
  /** BATALHA F3: os selos ("ATORDOADO 2") acima do disco. Nasce na primeira vez que a ficha ganha selo e depois só se esvazia. */
  selos: Text | null
  /** O balão do que a ficha está dizendo (`pixi/fichas/balaoDaFala.ts`), o mesmo do mestre. Nasce na primeira fala e depois só se esvazia. */
  fala: BalaoDaFala | null
  /** Referência já carregada em `photo` (a foto ou a imagem da forma): sem isto, todo snapshot recarregaria a mesma foto. */
  loadedPhoto: string | null
  /** Contador do carregamento em curso — o mesmo guard de pixi/tokensRenderer.ts, para a foto antiga não vencer a nova. */
  loadSeq: number
}

export function tokenRadius(token: Pick<Token, 'size'>, grid: number): number {
  return Math.max((grid / 2) * token.size, 4)
}

/** Altura da linha do nome da ficha, em múltiplos da fonte: as letras e o contorno escuro em volta delas. */
export const TOKEN_LABEL_LINE_PER_FONT = 1.5

/**
 * O que cada ficha à vista ocupa no mapa — o disco e a faixa do nome embaixo
 * dele —, para o nome da sala sair de baixo dela (`pixi/drawRoomNames.ts`). A
 * faixa do nome vai de onde ele começa sem frente até onde termina com frente
 * (o bico empurra o nome para baixo), medida no zoom 1: é a régua sem
 * compensação de zoom que escolhe o lugar do nome, que assim não anda enquanto
 * o jogador dá zoom. Desenho e toque usam esta mesma lista.
 * `contornos`: os últimos avistamentos ("Ana · há 12 s") também ocupam o lugar deles.
 */
export function roomLabelObstacles(map: MapData, contornos: Iterable<LastSeenGhost> = []): LabelObstacle[] {
  const doContorno = [...contornos].flatMap((ghost) => {
    const radius = tokenRadius(ghost, map.grid)
    const nameTop = tokenLabelTop(radius, false)
    const name = lastSeenLabel(ghost, ghost.lostAt, true)
    return tokenLabelObstacles({ x: ghost.x, y: ghost.y, radius, name, nameFontSize: LABEL_FONT_SIZE, nameTop, nameBottom: nameTop + LABEL_FONT_SIZE * TOKEN_LABEL_LINE_PER_FONT })
  })
  const dasFichas = map.tokens.flatMap((token) => {
    const radius = tokenRadius(token, map.grid)
    // O mesmo topo do nome que `syncFacingNib` usa: abaixo da barra de vida quando ela existe.
    const nameTop = tokenLabelTop(radius, readTokenHealth(token.health) !== null)
    return tokenLabelObstacles({
      x: token.x,
      y: token.y,
      radius,
      name: token.name,
      nameFontSize: LABEL_FONT_SIZE,
      nameTop,
      nameBottom: Math.max(facingLabelOffset(radius, 1, true), nameTop) + LABEL_FONT_SIZE * TOKEN_LABEL_LINE_PER_FONT,
    })
  })
  return doContorno.length === 0 ? dasFichas : [...dasFichas, ...doContorno]
}

/**
 * Atualiza no lugar: nunca destrói `Text`, que em Pixi 8.20 quebra em
 * TexturePool.returnTexture. Só a GEOMETRIA (círculo chapado ou moldura +
 * máscara da foto, e as marcas de condição); a textura chega depois e é
 * assunto de `syncTokenPhoto`. Exportada para o teste da condição na ficha.
 * `forma`: BATALHA F3 — a imagem da forma que vence a foto (e o disco); `null` = a de sempre.
 */
export function paintTokenView(view: TokenView, token: Token, grid: number, own: boolean, waiting = false, forma: string | null = null): void {
  const radius = temCorpo(token) ? Math.max(altoDoCorpoNoMeio(token, grid), 4) : tokenRadius(token, grid)
  // MAPA DE CONTINENTE: o recorte só põe `pino` em ficha de jogador numa cena Continente.
  const pino = typeof token.pino === 'string' ? token.pino : null
  view.pino = pino
  if (pino !== null) {
    paintMarcadorView(view, token, pino, own, radius)
    return
  }
  if (view.marcador !== null) view.marcador.raiz.visible = false
  // A cor que o MESTRE deu à ficha vale aqui também: a separação entre aliado
  // e inimigo não serve de nada se só o mestre a enxerga. Sem cor escolhida,
  // o azul do dono e o cinza dos outros de sempre — tela idêntica à de antes.
  const chosen = parseHexColor(token.color)
  const color = chosen ?? (own ? OWN_TOKEN_COLOR : OTHER_TOKEN_COLOR)
  // "Este é o seu" é o aro BRANCO de fora (`syncOwnerRing`), em qualquer cor
  // de ficha e nos dois ramos (disco e foto): o aro azul de antes sumia numa
  // ficha azul. A ficha dos outros segue com o contorno branco fino.
  view.radius = radius
  view.own = own
  const temFoto = forma !== null || tokenPhotoRef(token) !== null
  // Já resolvida pelo mestre: a escolha da ficha e a da cena não chegam aqui.
  const daFicha = lerMolduraNaTela(token.molduraNaTela)
  const vestir = () => {
    if (temCorpo(token)) {
      view.body.clear()
      view.photo.visible = false
      view.moldura = soltarMoldura(view.moldura)
      return
    }
    const moldura = view.semMoldura ? null : daFicha
    const dentro = raioDaFoto(radius, moldura)
    view.body.clear()
    view.photo.visible = temFoto
    view.moldura = sincronizarMoldura(view.moldura, moldura === null ? null : {
      wrapper: view.wrapper,
      moldura,
      raio: radius,
      foto: temFoto ? view.photo : null,
      corDoDisco: color,
      cor: chosen,
      aneis: view.ring,
      cabecaSobre: view.ring,
      alfa: 1,
    })
    if (!temFoto) {
      view.body.circle(0, 0, moldura === null ? radius : dentro).fill({ color })
      if (!own && moldura === null) view.body.stroke({ width: 2, color: TOKEN_OUTLINE })
      return
    }
    // Só referência auto-contida chega aqui: lib/fogFilter.ts apaga o caminho
    // do disco do mestre antes de o mapa sair da máquina dele.
    view.photoMask.clear().circle(0, 0, dentro).fill({ color: 0xffffff })
    if (moldura !== null) return
    encaixarDentro(view.photo, dentro)
    // Aro da cor do dono: com a foto ocupando o disco, é ele que continua
    // dizendo qual token é o seu sem depender do nome estar ligado.
    view.body
      .circle(0, 0, radius - TOKEN_FRAME_WIDTH / 2)
      .stroke({ width: TOKEN_FRAME_WIDTH, color: chosen ?? (own ? TOKEN_FRAME_COLOR : OTHER_TOKEN_COLOR) })
  }
  view.refazerOVisual = () => {
    vestir()
    // A condição que o mestre marcou chega junto com a ficha (o recorte de
    // lib/fogFilter.ts só deixa passar ficha que este jogador pode ver). O
    // personagem que sai da moldura a leva para cima da cabeça dele.
    drawTokenConditions(view.marks, tokenConditionsOf(token), radius, grid, condicoesPropriasOf(token), view.moldura?.cabeca ?? null)
    porNoAlto(view)
  }
  view.refazerOVisual()
  // Barra de vida: a mesma do mestre, e o nome desce para baixo dela.
  const health = readTokenHealth(token.health)
  drawTokenHealthBar(view.bar, radius, health)
  // OLHOS DO GUARDA: a marca que o recorte pôs no guarda que este jogador vê.
  drawWatchAlert(view.alert, watchAlertOf(token), radius)
  // O que ela está dizendo: só chega a fala da ficha que este jogador vê. O lugar e o tamanho são do zoom (`sizeTokenView`).
  escreverAFala(view, token.fala ?? '')
  // FICHA SEGURADA PELO MESTRE: o cadeado diz por que ela não anda antes do arrasto.
  drawTokenLock(view.lock, ownLocked(token, own), radius)
  // CONGELAR FICHA: o floco diz o mesmo da ficha congelada (o cadeado, que segura mais, vence o canto).
  drawTokenFrozen(view.frost, ownFrozen(token, own), radius)
  view.hasHealth = health !== null
  // Só o texto: onde o nome fica depende do bico, da barra e do zoom (`syncFacingNib`).
  // ENCONTRO MARCADO: a marca "esperando" vai no próprio nome — o mapa fica o
  // minimapa limpo de sempre, sem ícone novo por cima da ficha.
  view.label.text = rotuloDaFicha(token.name, waiting)
  paintCompanion(view, own ? undefined : token.companion)
}

/**
 * MAPA DE CONTINENTE: a ficha vira o pino. Os desenhos da ficha de sempre se
 * esvaziam (nunca se destroem: `Text` destruído derruba o Pixi 8.20); o aro, o
 * bico e o nome somem pelas funções de zoom, que leem `view.pino`.
 */
export function paintMarcadorView(view: TokenView, token: Token, cor: string, own: boolean, radius: number): void {
  view.radius = radius
  view.own = own
  view.body.clear()
  view.photo.visible = false
  view.moldura = soltarMoldura(view.moldura)
  view.refazerOVisual = () => undefined
  drawTokenHealthBar(view.bar, radius, null)
  view.hasHealth = false
  drawTokenConditions(view.marks, [], radius, 0)
  drawWatchAlert(view.alert, null, radius)
  drawTokenLock(view.lock, false, radius)
  drawTokenFrozen(view.frost, false, radius)
  paintCompanion(view, undefined)
  // BATALHA F3: o pino não leva selo, como não leva vida.
  if (view.selos !== null) pintarTextoDosSelos(view.selos, '', radius, 1)
  escreverAFala(view, '')
  view.label.text = token.name
  let marcador = view.marcador
  if (marcador === null) {
    marcador = criarVistaDoMarcador(faseDoMarcador(token.id))
    view.wrapper.addChild(marcador.raiz)
    view.marcador = marcador
  }
  marcador.raiz.visible = true
  pintarVistaDoMarcador(marcador, cor, token.name)
  // Já na pose parada: o quadro seguinte (`girarMarcadores`) a põe para girar.
  posarVistaDoMarcador(marcador, performance.now(), true)
}

/**
 * Um quadro do pino girando na tela do jogador. Sem pino à vista (cena Normal)
 * sai na primeira linha: nada de custo por quadro. Com "Reduzir movimento", a
 * pirâmide fica parada na pose que a pintura já desenhou. Só a pirâmide é
 * refeita (`posarVistaDoMarcador`). A ficha que sumiu ou ficou escondida sai do
 * conjunto aqui também: o laço de fichas já a tira, e isto garante que um
 * conjunto esquecido nunca anime o que não está na tela.
 */
export function girarMarcadores(
  views: ReadonlyMap<string, Pick<TokenView, 'wrapper' | 'marcador'>>,
  marcadores: Set<string>,
  now: number,
  reduzido: boolean,
): void {
  if (marcadores.size === 0 || reduzido) return
  for (const id of marcadores) {
    const view = views.get(id)
    if (view === undefined || view.marcador === null || !view.wrapper.visible) {
      marcadores.delete(id)
      continue
    }
    posarVistaDoMarcador(view.marcador, now, false)
  }
}

/**
 * MARCA DE COMPANHEIRO: a ficha de outro jogador ganha o aro na cor dele e o
 * nome dele embaixo do nome do personagem. Cor fora de `#rrggbb` fica sem aro
 * (a etiqueta continua dizendo de quem é); `Text` nunca é destruído, só esvazia.
 */
export function paintCompanion(view: TokenView, companion: TokenCompanion | undefined): void {
  view.companionColor = companion === undefined ? null : parseHexColor(companion.color)
  view.companionLabel.text = companion === undefined ? '' : companionLabelText(companion)
  view.companionLabel.style.fill = view.companionColor ?? TOKEN_NAME_FILL_COLOR
}

/** Aro de dono (ou de companheiro) no zoom atual; só refaz quando raio, dono, cor ou zoom mudam. */
export function syncOwnerRing(view: TokenView, cameraScale: number): void {
  // O pino não leva aro: a cor dele já diz de quem é.
  const key =
    view.pino !== null || view.corpo !== null
      ? null
      : view.own
        ? `${view.radius}@${cameraScale}`
        : view.companionColor !== null
          ? `${view.radius}@${cameraScale}@${view.companionColor}`
          : null
  if (key === view.ringKey) return
  view.ringKey = key
  if (key === null) view.ring.clear()
  else if (view.own) drawOwnerRing(view.ring, view.radius, cameraScale)
  else if (view.companionColor !== null) drawCompanionRing(view.ring, view.radius, cameraScale, view.companionColor)
}

/** A etiqueta do companheiro segue o nome: mesmo tamanho, mesma visibilidade, logo abaixo dele. */
export function placeCompanionLabel(view: TokenView): void {
  const { label, companionLabel } = view
  companionLabel.visible = label.visible && companionLabel.text !== ''
  companionLabel.scale.copyFrom(label.scale)
  companionLabel.position.set(label.position.x, label.position.y + (label.text === '' ? 0 : label.height))
}

/**
 * NOMES ENCOSTADOS (caça 12/11, P32): a mesma regra do editor (`lib/nomesEncostados.ts`), para o nome de uma
 * ficha não cair em cima do da vizinha. Roda depois de `syncFacingNib` pôr cada nome no lugar dele (o ponto de
 * partida, refeito a cada chamada) e leva junto o nome do companheiro. Pela posição final da ficha: o deslize em
 * curso não conta, como no editor.
 */
export function separarNomesDasFichas(tokenViews: ReadonlyMap<string, TokenView>, tokens: readonly Token[]): void {
  const vistas: TokenView[] = []
  const nomes: NomeNoMapa[] = []
  for (const token of tokens) {
    const view = tokenViews.get(token.id)
    if (view === undefined || !view.wrapper.visible || view.pino !== null || !view.label.visible || view.label.text === '') continue
    const comCompanheiro = view.companionLabel.visible
    const texto = comCompanheiro && view.companionLabel.text.length > view.label.text.length ? view.companionLabel.text : view.label.text
    vistas.push(view)
    // O nome do veículo com corpo cede a vez: fica embaixo dos de quem vai a bordo, e cada um deles junto da própria ficha.
    nomes.push({ x: token.x, topo: token.y + view.label.position.y, texto, fonte: LABEL_FONT_SIZE * view.label.scale.y, linhas: comCompanheiro ? 2 : 1, tamanho: temCorpo(token) ? 0 : token.size })
  }
  descidaDosNomes(nomes).forEach((descida, i) => {
    if (descida === 0) return
    vistas[i].label.position.y += descida
    placeCompanionLabel(vistas[i])
  })
}

/**
 * Bico da frente e posição do nome no zoom atual. O bico só se redesenha
 * quando raio, dono ou zoom mudam: virar a ficha mexe só em `rotation`.
 */
export function syncFacingNib(view: TokenView, cameraScale: number): void {
  // O pino não tem frente: o bico some com o disco.
  const faced = view.facing !== null && view.pino === null
  view.facingNib.visible = faced
  // Com frente, o nome desce para fora do alcance do bico, em qualquer direção:
  // assim o bico virado para baixo nunca entra nas letras, e o nome não pula
  // quando o mestre vira a ficha.
  // Com barra de vida, o nome fica abaixo dela também (`tokenLabelTop`).
  const belowBar = tokenLabelTop(view.radius, view.hasHealth)
  view.label.position.set(0, faced ? Math.max(facingLabelOffset(view.radius, cameraScale, view.own), belowBar) : belowBar)
  const key = faced ? `${view.radius}@${cameraScale}@${view.own}` : null
  if (key === view.facingKey) return
  view.facingKey = key
  if (key === null) view.facingNib.clear()
  else drawFacingNib(view.facingNib, view.radius, cameraScale, view.own)
}

export interface FacingSync {
  /** Ângulo que o bico tinha na tela antes deste snapshot; `null` = não estava na tela. */
  shown: number | null
  now: number
  /** `false` = vai direto à frente nova (troca de cena, movimento reduzido). */
  animate: boolean
  cameraScale: number
}

/**
 * Frente da ficha vinda do mapa: o bico gira até ela (`tokenTurn.ts`), ou
 * some quando a ficha não tem frente. O recorte do mestre já tirou do pacote
 * toda ficha que este jogador não enxerga, então todo bico desenhado aqui é de
 * ficha que ele pode ver.
 */
export function syncFacing(view: TokenView, token: Token, turns: TokenTurns, sync: FacingSync): void {
  // O veículo com corpo não tem bico: é a arte inteira que vira, no mesmo mapa de giros (`sincronizarCorpo`).
  const facing = view.corpo === null ? tokenFacing(token.rotation) : null
  view.facing = facing
  if (view.corpo !== null) view.facingNib.visible = false
  else if (facing === null) turns.delete(token.id)
  else view.facingNib.rotation = syncTurn(turns, token.id, { shown: sync.shown, target: facing, now: sync.now, animate: sync.animate })
  syncFacingNib(view, sync.cameraScale)
}

/**
 * Carrega a foto nova, se mudou, e reencaixa no círculo quando a textura chega.
 * BATALHA F3: `forma` (a imagem da forma, já pronta) vence a foto; a da mídia
 * vem por URL da sala e vai ao `Assets.load` (`texturaDaForma`).
 */
export function syncTokenPhoto(view: TokenView, token: Token, forma: string | null = null): void {
  const ref = forma ?? tokenPhotoRef(token)
  if (ref === null || (forma === null && !isTokenPhotoData(ref))) {
    view.loadedPhoto = null
    return
  }
  if (view.loadedPhoto === ref) return
  view.loadedPhoto = ref
  view.loadSeq += 1
  const seq = view.loadSeq
  void (forma === null ? textureFromDataUrl(ref) : texturaDaForma(ref))
    .then((texture) => {
      // Trocou de foto de novo (ou a cena morreu) durante o carregamento: a antiga não vence.
      if (view.loadSeq !== seq || view.photo.destroyed) return
      view.photo.texture = texture
      // A proporção (e o fundo transparente) só se sabe com a textura na mão.
      view.refazerOVisual()
    })
    .catch(() => {
      // Foto que não decodifica deixa o token com a moldura e o disco vazio —
      // a mesa não cai por causa de uma imagem ruim. Solta o guard para uma
      // tentativa nova no próximo snapshot.
      if (view.loadSeq === seq) view.loadedPhoto = null
    })
}

/**
 * BATALHA F3: os selos da ficha acima do disco. O texto nasce na primeira vez
 * que a ficha ganha selo (por cima de tudo dela) e depois só se esvazia.
 */
export function syncSelosDaVista(view: TokenView, conteudo: string, cameraScale: number): void {
  let texto = view.selos
  if (texto === null) {
    if (conteudo === '') return
    texto = criarTextoDosSelos()
    view.wrapper.addChild(texto)
    view.selos = texto
  }
  pintarTextoDosSelos(texto, conteudo, view.radius, cameraScale)
  porNoAlto(view)
}

function altoSemFala(view: TokenView): number {
  return topoDaFicha(view.radius, [view.marks, view.alert, view.selos], view.moldura?.cabeca ?? null)
}

/** Os selos e o balão da fala acima da cabeça e das marcas (`pixi/fichas/altoDaFicha.ts`): na pintura, no texto novo e quando a foto chega. */
function porNoAlto(view: TokenView): void {
  if (view.selos !== null) view.selos.position.y = peDosSelos(view.radius, view.marks, view.moldura?.cabeca ?? null, view.corpo !== null)
  if (view.fala !== null) encostarBalao(view.fala, altoSemFala(view))
}

/** Os balões das `fichas` fora de cima das marcas "?" e "!" que chegaram a ela (`marcas`, de `avisosDaVida`). */
export function livrarAsMarcasDaTela(views: ReadonlyMap<string, TokenView>, fichas: readonly Token[], casa: number, marcas: AvisosDaVidaNaTela['marcas'] | undefined): void {
  livrarAsMarcas({ fichas, vistaDe: (id) => views.get(id), alto: altoSemFala, marcadas: new Set(marcas?.map((m) => m.tokenId)), casa })
}

/** A chave da pintura com a imagem da forma: ligar ou desligar a forma troca o disco pela foto (e de volta). */
export function chaveDaVista(token: Token, grid: number, own: boolean, waiting: boolean, forma: string | null): string {
  const chave = tokenViewKey(token, grid, own, waiting)
  return forma === null ? chave : `${chave}|forma`
}

/** Exportada para o teste da condição na ficha (`PlayerView.condicoes.test.ts`). */
export function createTokenView(token: Token, grid: number, own: boolean, waiting = false, forma: string | null = null): TokenView {
  const wrapper = new Container()
  const body = new Graphics()
  const photo = new Sprite(Texture.EMPTY)
  photo.anchor.set(0.5)
  // A máscara precisa estar na árvore de exibição para o Pixi recortá-la; ela não aparece por si.
  const photoMask = new Graphics()
  photo.mask = photoMask
  const ring = new Graphics()
  // Acima do aro, para o branco do bico emendar no branco dele; abaixo do nome, que nunca some sob o bico.
  const facingNib = new Graphics()
  facingNib.visible = false
  const label = new Text({ text: token.name, style: { fontSize: LABEL_FONT_SIZE, fill: TOKEN_NAME_FILL_COLOR, stroke: { color: TOKEN_NAME_OUTLINE_COLOR, width: 3 } } })
  label.anchor.set(0.5, 0)
  const bar = new Graphics()
  bar.label = HEALTH_BAR_LABEL
  // Depois do nome, de propósito: o primeiro `Text` da ficha continua sendo o nome do personagem.
  const companionLabel = new Text({ text: '', style: { fontSize: LABEL_FONT_SIZE, fill: TOKEN_NAME_FILL_COLOR, stroke: { color: TOKEN_NAME_OUTLINE_COLOR, width: 3 } } })
  companionLabel.anchor.set(0.5, 0)
  companionLabel.visible = false
  // Por último: a marca de condição fica por cima do disco e da foto.
  const marks = new Graphics()
  marks.label = CONDITION_MARKS_LABEL
  const alert = new Graphics()
  alert.label = WATCH_ALERT_LABEL
  const lock = new Graphics()
  lock.label = TOKEN_LOCK_LABEL
  const frost = new Graphics()
  frost.label = TOKEN_FROST_LABEL
  wrapper.addChild(photoMask, photo, body, ring, bar, facingNib, label, companionLabel, marks, alert, frost, lock)
  applyTokenTouch(wrapper, own)
  const view: TokenView = {
    wrapper,
    body,
    photo,
    photoMask,
    corpo: null,
    moldura: null,
    semMoldura: false,
    refazerOVisual: () => undefined,
    ring,
    radius: tokenRadius(token, grid),
    own,
    ringKey: null,
    companionColor: null,
    companionLabel,
    facingNib,
    facing: null,
    facingKey: null,
    bar,
    hasHealth: false,
    label,
    marks,
    alert,
    lock,
    frost,
    key: chaveDaVista(token, grid, own, waiting, forma),
    pino: null,
    marcador: null,
    selos: null,
    fala: null,
    loadedPhoto: null,
    loadSeq: 0,
  }
  paintTokenView(view, token, grid, own, waiting, forma)
  return view
}

/**
 * Nome e tamanho da ficha no zoom atual. A que é pino esconde o nome dela e
 * mostra o do pino, de tamanho fixo na tela (com "Mostrar nomes" desligado,
 * nenhum dos dois); o pino em si continua do mesmo tamanho em qualquer zoom.
 */
export function sizeTokenView(view: TokenView, cameraScale: number, showNames: boolean): void {
  if (view.marcador !== null) escalarVistaDoMarcador(view.marcador, cameraScale)
  reescalarCorpo(view.corpo, cameraScale)
  // BATALHA F3: os selos são da batalha, não do nome: "Mostrar nomes" não os esconde.
  if (view.selos !== null) escalarTextoDosSelos(view.selos, cameraScale)
  // O balão da fala também não segue "Mostrar nomes". Quem fala vem para a frente: a ficha vizinha não o cobre.
  if (view.fala !== null) {
    posarBalao(view.fala, altoSemFala(view), cameraScale)
    if (view.fala.raiz.visible) view.wrapper.zIndex = Z_DE_QUEM_FALA
  }
  if (view.pino === null) {
    sizeTokenLabel(view.label, cameraScale, showNames)
    return
  }
  view.label.visible = false
  if (view.marcador !== null) view.marcador.rotulo.visible = showNames
}

/** Nome do token: nunca abaixo de 11 px na tela e escondido abaixo de 30% de zoom (screenLabel.ts). */
export function sizeTokenLabel(label: Text, cameraScale: number, showNames: boolean): void {
  const sizing = screenLabelSizing(LABEL_FONT_SIZE, cameraScale)
  label.scale.set(sizing.scale)
  label.visible = showNames && sizing.visible
}

/**
 * O que exige repintar a view: posição muda sem repintar. A FOTO entra como
 * "tem ou não tem", não pelo conteúdo: a referência tem dezenas de milhares de
 * caracteres e entraria nesta chave a cada quadro — a troca de uma foto por
 * outra é tratada em `syncTokenPhoto`, que compara a referência uma vez só.
 */
export function tokenViewKey(token: Token, grid: number, own: boolean, waiting = false): string {
  // `token.color` entra na chave: sem isto, o mestre troca a cor e a tela do
  // jogador continua com a tinta velha até o token mudar de nome ou tamanho.
  // A vida também: a barra do jogador acompanha cada golpe que o mestre anota.
  const health = readTokenHealth(token.health)
  const healthKey = health === null ? null : [health.current, health.max]
  // As condições entram pelo mesmo motivo — já limpas, para lixo no campo não
  // mandar repintar nada.
  // A marca do guarda também: sem ela o "!" ficaria na tela depois de ele perder o jogador de vista.
  // `waiting` idem: a marca "esperando" (ENCONTRO MARCADO) entra e sai sem o nome mudar.
  // A marca de companheiro também: a ficha que deixa de ser de jogador (ou passa a ser) repinta na hora.
  // A trava da própria ficha também: sem ela o cadeado ficaria depois de o mestre soltar.
  // O congelado idem: sem ele o floco ficaria depois de o mestre descongelar.
  return JSON.stringify([
    token.name,
    token.size,
    grid,
    own,
    tokenPhotoRef(token) !== null,
    token.color ?? null,
    healthKey,
    tokenConditionsOf(token),
    // As condições criadas pelo mestre também: marcar, editar (nome, cor, desenho) ou tirar repinta na hora.
    condicoesPropriasOf(token),
    watchAlertOf(token),
    // A fala idem: sem ela o balão ficaria na tela depois de a ficha voltar a andar.
    token.fala ?? null,
    waiting,
    token.companion ?? null,
    ownLocked(token, own),
    ownFrozen(token, own),
    // MAPA DE CONTINENTE: virar pino (ou deixar de ser, ou trocar de cor) repinta na hora.
    token.pino ?? null,
    // A MOLDURA e a SEGUNDA BARRA (22/12/2026, itens 33 e 34): já resolvidas no recorte; trocar repinta na hora.
    token.molduraNaTela ?? null,
    token.segundaBarra ?? null,
    // VEÍCULO COM CORPO: o nome e a barra ficam abaixo da caixa dele, que muda com o giro. A arte tem a chave dela (`corpoDoVeiculo.ts`).
    token.corpo === undefined ? null : [token.rotation ?? 0, token.corpo.objeto.width, token.corpo.objeto.height],
  ])
}

/**
 * A ficha do próprio jogador está segura pelo mestre. Na de outro a trava não
 * conta: o recorte (`lib/fogFilter.ts`) já não a manda, e se escapasse não
 * viraria cadeado.
 */
export function ownLocked(token: Token, own: boolean): boolean {
  return own && token.locked === true
}

/**
 * A ficha do próprio jogador está CONGELADA pelo mestre, e não travada — as
 * duas no mesmo canto, e o cadeado segura mais. Na de outro, como a trava, não conta.
 */
export function ownFrozen(token: Token, own: boolean): boolean {
  return own && estaCongelada(token) && !ownLocked(token, own)
}

/** Quanto a própria ficha cresce ao ser agarrada: no celular o dedo a cobre, e o sinal de "peguei" aparece em volta dele. */
export const TOKEN_LIFT_SCALE = 1.08
/** O cursor da ficha agarrada, do aperto ao soltar: a mão fechada. */
export const TOKEN_HELD_CURSOR = 'grabbing'

/**
 * PEGAR A PRÓPRIA FICHA: agarrada (`lifted`), ela cresce um pouco e o cursor
 * vira a mão fechada, na hora — é resposta ao toque, sem tween. Solta, volta
 * ao tamanho e ao toque de `syncTokenTouch` (a mão aberta). Com movimento
 * reduzido, só o cursor muda. A ordem dela é do `redesenho.ts`: quem vai na nave no ar segue por cima do casco.
 */
export function syncTokenLift(wrapper: Container, own: boolean, lifted: boolean): void {
  syncTokenTouch(wrapper, own)
  wrapper.scale.set(lifted && !prefersReducedMotion() ? TOKEN_LIFT_SCALE : 1)
  if (lifted) wrapper.cursor = TOKEN_HELD_CURSOR
}

/**
 * CURSOR NA HORA. A tela mostra o cursor do EventBoundary que despacha o
 * evento (`event.manager`): o Pixi o põe no canvas no fim de cada evento de
 * ponteiro, mas só o recalcula, pelo objeto sob o mouse, quando o mouse anda.
 * O `cursor` que a ficha ganha no aperto ou no soltar não aparecia com o mouse
 * parado: a mão aberta ficava até o primeiro movimento. Escrito no boundary
 * durante o evento, o cursor novo vale no fim dele mesmo.
 */
export function showCursorNow(event: FederatedPointerEvent, cursor: string | undefined): void {
  // Sem cursor pedido (nada sob o ponteiro, ou um objeto que não pede nenhum), a seta: a mesma regra do Pixi.
  event.manager.cursor = cursor ?? 'default'
}
