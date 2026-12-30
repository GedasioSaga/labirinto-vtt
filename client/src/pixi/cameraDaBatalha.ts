import { useMiraNoMapa, type MiraNoMapa } from '../stores/batalha/miraNoMapa'
import { caixaDasCasas, casasDaMiraInteira, enquadrarAMira, mesmaCamera, pontosDaAmostra } from './cameraDaMira'
import type { Camera } from './world'

/**
 * D7 (decisão 6 do plano de unificação do combate, 10/11/2026): a CÂMERA DA
 * BATALHA. Na troca de vez, a ficha da vez só é trazida para a vista quando
 * está fora da tela ou encostada na borda; no miolo da tela a câmera fica onde
 * está. Nunca muda o zoom. O mestre desliga (`ligarCameraDaBatalha`), e a
 * escolha fica neste computador.
 *
 * Cada tela do mapa (o editor do mestre em `PixiCanvas.tsx`, o jogador em
 * `PlayerView.tsx`) registra como achar a ficha na tela e como deslizar a
 * câmera dela; os efeitos da batalha (`EfeitosDaBatalha.tsx`) dizem
 * `aVezTrocou(tokenId)` na hora e pedem `trazerFichaDaVez(tokenId)` quando a
 * faixa da vez passa.
 */

export interface TelaDaCamera {
  /** Onde a ficha está agora, em px da tela do mapa (o canvas); `null` = não está desenhada. */
  pontoDaFicha: (tokenId: string) => { x: number; y: number } | null
  /** A câmera de agora e o tamanho da tela do mapa (px). */
  camera: () => Camera
  tela: () => { width: number; height: number }
  /** Leva a câmera até `alvo` (deslizando; com menos movimento, de uma vez). Quem registra decide como. */
  irPara: (alvo: Camera) => void
  /**
   * T4 (10/11): o elemento do mapa (o canvas). Com ele, "à vista" quer dizer que nada da interface (os painéis, a
   * faixa da ordem, o menu da vez) está por cima da ficha. Sem ele, vale só a borda da tela.
   */
  elemento?: () => HTMLElement | null
  /** Para onde o deslize em curso leva a câmera; `null` = parada. A câmera da mira sabe se o usuário mexeu nela. */
  destino?: () => Camera | null
}

/** O mapa aparece neste ponto (px da tela do mapa)? */
export type PontoLivre = (x: number, y: number) => boolean

/** A amostra da tela para achar onde o mapa aparece: colunas x linhas. */
const AMOSTRA_COLUNAS = 16
const AMOSTRA_LINHAS = 10
/** Quanto a amostra da mira pode segurar cada quadro (ms): o resto do quadro é do mapa e da interface. */
const FATIA_DA_AMOSTRA_MS = 8
/** A mira que abre até este tempo depois de a vez trocar (ms) é a da vez; mais tarde, quem a abriu foi um clique. */
const JUNTO_COM_A_VEZ_MS = 1000
/** Entre as casas quase tão abertas quanto a mais aberta (esta fração da folga dela), vence a mais perto da ficha. */
const QUASE_TAO_ABERTA = 0.8

/**
 * T4 (10/11): medido no mapa do mestre em 1366x768, a câmera punha a ficha da vez no meio da tela, que é onde ficam
 * a faixa da ordem e o menu do centro: o golpe, o recuo e o tombo aconteciam embaixo deles. Aqui o mapa "aparece"
 * num ponto quando o elemento no topo ali é o próprio canvas (ou quem o contém).
 * Cada pergunta à tela custa caro com a batalha cheia (0,15 ms com 20 fichas, B33): quem pergunta muito pergunta aos poucos.
 */
export function livreNaTela(canvas: HTMLElement): PontoLivre {
  const caixa = canvas.getBoundingClientRect()
  return (x, y) => {
    const topo = document.elementFromPoint(caixa.left + x, caixa.top + y)
    return topo !== null && (topo === canvas || topo.contains(canvas))
  }
}

/** Os 8 pontos da volta da ficha, em raios dela. */
const VOLTA_DA_FICHA = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const)

/**
 * Para onde levar a ficha (px da tela do mapa) para ela ficar à vista de verdade: longe da borda e sem interface
 * por cima. `null` = já está. Amostra a tela numa grade; o alvo é a casa livre mais aberta (a mais longe de
 * interface e da beira) e, entre as quase tão abertas, a mais perto da ficha: o menor deslize. Nada livre (a
 * interface cobre tudo): o meio da tela, como antes. `raio`: a ficha só conta como à vista com a volta dela livre também.
 */
export function pontoAVista(ponto: { x: number; y: number }, tela: { width: number; height: number }, livre: PontoLivre, raio = 0): { x: number; y: number } | null {
  const margemX = tela.width * BORDA
  const margemY = tela.height * BORDA
  const longeDaBorda = ponto.x >= margemX && ponto.x <= tela.width - margemX && ponto.y >= margemY && ponto.y <= tela.height - margemY
  const voltaLivre = (meio: { x: number; y: number }): boolean => raio === 0 || VOLTA_DA_FICHA.every(([x, y]) => livre(meio.x + x * raio, meio.y + y * raio))
  if (longeDaBorda && livre(ponto.x, ponto.y) && voltaLivre(ponto)) return null
  const passoX = tela.width / AMOSTRA_COLUNAS
  const passoY = tela.height / AMOSTRA_LINHAS
  const casas: { x: number; y: number; livre: boolean }[] = []
  for (let linha = 0; linha < AMOSTRA_LINHAS; linha += 1)
    for (let coluna = 0; coluna < AMOSTRA_COLUNAS; coluna += 1) {
      const x = (coluna + 0.5) * passoX
      const y = (linha + 0.5) * passoY
      casas.push({ x, y, livre: livre(x, y) })
    }
  const cobertas = casas.filter((casa) => !casa.livre)
  const abertas = casas
    .filter((casa) => casa.livre)
    .map((casa) => {
      let folga = Math.min(casa.x, tela.width - casa.x, casa.y, tela.height - casa.y)
      for (const outra of cobertas) folga = Math.min(folga, Math.hypot(outra.x - casa.x, outra.y - casa.y))
      return { ...casa, folga }
    })
  if (abertas.length === 0) return { x: tela.width / 2, y: tela.height / 2 }
  // Onde a ficha cabe inteira; sem lugar assim, o mais aberto que houver.
  const inteiras = abertas.filter(voltaLivre)
  const lugares = inteiras.length > 0 ? inteiras : abertas
  const maior = Math.max(...lugares.map((casa) => casa.folga))
  const distancia = (casa: { x: number; y: number }) => Math.hypot(casa.x - ponto.x, casa.y - ponto.y)
  const escolhida = lugares.filter((casa) => casa.folga >= maior * QUASE_TAO_ABERTA).sort((a, b) => distancia(a) - distancia(b))[0]
  return escolhida === undefined ? null : { x: escolhida.x, y: escolhida.y }
}

const telas = new Set<TelaDaCamera>()
const CHAVE = 'labirinto:batalha:cameraSegue'
/** "Na borda": a ficha a menos de 12% da largura (ou da altura) da tela da beira. */
const BORDA = 0.12
/** Desligada nesta sessão (vale mesmo sem armazenamento). */
let sessaoDesligada = false

/**
 * T3 (10/11): os ponteiros apertados agora. Com um apertado, alguém arrasta (o mapa, uma ficha, uma régua): a
 * câmera da batalha não puxa a tela dele no meio do gesto. Contados na janela, em captura, enquanto houver tela.
 */
const apertados = new Set<number>()
/**
 * T4 (10/11): a ficha da vez que trocou no meio de um arrasto. Medido no mapa: o Urso fora da vista ficava fora
 * depois de soltar. A câmera espera o arrasto acabar e então a traz (a vez seguinte troca a ficha esperada).
 */
let esperando: string | null = null
const apertar = (evento: PointerEvent) => apertados.add(evento.pointerId)
const soltar = (evento: PointerEvent) => {
  apertados.delete(evento.pointerId)
  if (apertados.size > 0 || esperando === null) return
  const tokenId = esperando
  esperando = null
  trazerFichaDaVez(tokenId)
}
const OUVIR_PONTEIRO: AddEventListenerOptions = { capture: true, passive: true }

function vigiarPonteiros(ligar: boolean) {
  const acao = ligar ? window.addEventListener.bind(window) : window.removeEventListener.bind(window)
  acao('pointerdown', apertar, OUVIR_PONTEIRO)
  acao('pointerup', soltar, OUVIR_PONTEIRO)
  acao('pointercancel', soltar, OUVIR_PONTEIRO)
  if (ligar) return
  apertados.clear()
  esperando = null
}

/** Alguém está arrastando agora (um ponteiro apertado)? */
export function arrastandoAgora(): boolean {
  return apertados.size > 0
}

/**
 * B37 (28/12/2026): A MÃO DO USUÁRIO VALE MAIS QUE A CÂMERA DA BATALHA. Medido na tela: rodinha logo depois de passar a vez a um
 * NPC, e 0,67 s depois do gesto a câmera andava 131 px sozinha, porque a mira abre depois da vez e olha a tela aos poucos.
 * Quem mexeu se descobre comparando as câmeras, e não ouvindo eventos: assim valem a rodinha, o arrasto, as teclas, a pinça
 * e os botões de zoom. A câmera que este módulo pôs (`nossa`) não conta como gesto.
 */
type CamerasDasTelas = ReadonlyMap<TelaDaCamera, Camera>
const nossa = new Map<TelaDaCamera, Camera>()
/** A última troca de vez, com a câmera de cada tela naquela hora. */
let troca: { tokenId: string; em: number; cameras: CamerasDasTelas } | null = null

const ondePara = (tela: TelaDaCamera): Camera => tela.destino?.() ?? tela.camera()
const fotoDasCameras = (): CamerasDasTelas => new Map([...telas].map((tela) => [tela, ondePara(tela)]))

function levar(tela: TelaDaCamera, alvo: Camera): void {
  nossa.set(tela, alvo)
  tela.irPara(alvo)
}

/** Alguém mexeu na câmera desta tela desde a `foto`? A tela que nem estava nela não tem o que comparar. */
function mexeram(tela: TelaDaCamera, foto: CamerasDasTelas): boolean {
  const antes = foto.get(tela)
  if (antes === undefined) return false
  const agora = ondePara(tela)
  return !mesmaCamera(agora, antes) && !mesmaCamera(agora, nossa.get(tela) ?? null)
}

/** A vez trocou: a câmera de cada tela nesta hora é a régua de quem mexeu antes de a ficha e a mira da vez chegarem. */
export function aVezTrocou(tokenId: string): void {
  troca = { tokenId, em: performance.now(), cameras: fotoDasCameras() }
}

export function registrarCameraDaBatalha(tela: TelaDaCamera): () => void {
  if (telas.size === 0 && typeof window !== 'undefined') {
    vigiarPonteiros(true)
    pararDeVigiarAMira = vigiarAMira()
  }
  telas.add(tela)
  return () => {
    telas.delete(tela)
    enquadradas.delete(tela)
    nossa.delete(tela)
    if (telas.size === 0) troca = null
    if (telas.size === 0 && typeof window !== 'undefined') {
      vigiarPonteiros(false)
      pararDeVigiarAMira?.()
      pararDeVigiarAMira = null
    }
  }
}

/**
 * A CÂMERA DA MIRA (29/11/2026, `cameraDaMira.ts`): ao abrir a mira, cada tela registrada põe o alcance inteiro no
 * pedaço do mapa que o menu da mira (e os painéis) deixam à vista, mexendo o mínimo; ao fechar, a câmera volta para
 * onde estava, se ninguém mexeu nela no meio. Guarda, por tela, a câmera de antes e a que a mira pôs.
 */
const enquadradas = new Map<TelaDaCamera, { antes: Camera; alvo: Camera }>()
let pararDeVigiarAMira: (() => void) | null = null

/** A câmera desta tela ainda é a que a mira pôs (parada nela, ou deslizando até ela)? */
function aindaNaDaMira(tela: TelaDaCamera, alvo: Camera): boolean {
  return mesmaCamera(tela.camera(), alvo) || mesmaCamera(tela.destino?.() ?? null, alvo)
}

/**
 * B33 (28/12/2026): em passos, um por ponto da tela, para quem chama parar entre eles. Medido na versão de produção: a amostra
 * inteira num quadro só segurava o app de 120 a 446 ms a cada vez de NPC (a mesa abre a mira junto com a vez).
 * `desde` = as câmeras de quando o caminho começou: a tela em que alguém mexeu de lá para cá fica como está (B37).
 */
function* enquadrarEmCadaTela(mira: MiraNoMapa, desde: CamerasDasTelas): Generator<void, void> {
  if (sessaoDesligada || !cameraDaBatalhaLigada() || arrastandoAgora()) return
  const caixa = caixaDasCasas(casasDaMiraInteira(mira), mira.mapa.grade)
  if (caixa === null) return
  for (const tela of [...telas]) {
    const elemento = tela.elemento?.() ?? null
    if (elemento === null) continue
    const tamanho = tela.tela()
    const livre = livreNaTela(elemento)
    const vistos = new Map<string, boolean>()
    for (const { x, y } of pontosDaAmostra(tamanho)) {
      vistos.set(`${x},${y}`, livre(x, y))
      yield
    }
    // Entre um quadro e outro alguém pode ter pegado o mapa, girado a rodinha, ou a tela saiu: a câmera não puxa.
    if (arrastandoAgora() || !telas.has(tela) || mexeram(tela, desde)) continue
    const camera = tela.camera()
    const alvo = enquadrarAMira({ camera, tela: tamanho, caixa, livre: (x, y) => vistos.get(`${x},${y}`) ?? livre(x, y) })
    if (alvo === null) continue
    // Outra mira abriu sem a câmera sair da anterior: a volta continua sendo para a de antes da primeira.
    const anterior = enquadradas.get(tela)
    const antes = anterior !== undefined && aindaNaDaMira(tela, anterior.alvo) ? anterior.antes : camera
    enquadradas.set(tela, { antes, alvo })
    levar(tela, alvo)
  }
}

function voltarDeCadaTela(): void {
  for (const [tela, { antes, alvo }] of enquadradas) if (aindaNaDaMira(tela, alvo)) levar(tela, antes)
  enquadradas.clear()
}

/**
 * Ouve a mira desta tela (`useMiraNoMapa.local`). Abrir (ou trocar de quem mira) enquadra dois quadros depois: o
 * menu da mira já está no lugar dele quando a tela é amostrada. Fechar volta. A amostra sai em fatias, um pouco por
 * quadro; fechar no meio (ou abrir a de outra ficha) a larga onde estiver.
 */
function vigiarAMira(): () => void {
  let quadro: number | null = null
  const cancelarQuadro = () => {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
  }
  const emFatias = (passos: Iterator<void, void>) => {
    quadro = null
    const ate = performance.now() + FATIA_DA_AMOSTRA_MS
    while (passos.next().done !== true) {
      if (performance.now() < ate) continue
      quadro = requestAnimationFrame(() => emFatias(passos))
      return
    }
  }
  const parar = useMiraNoMapa.subscribe((agora, antes) => {
    const aberta = agora.local
    if (aberta === antes.local) return
    if (aberta === null) {
      // Um quadro depois: fechar e abrir outra no mesmo instante (trocar de técnica) não vai e volta, e a volta segue
      // sendo para a câmera de antes da primeira.
      cancelarQuadro()
      quadro = requestAnimationFrame(() => {
        quadro = null
        voltarDeCadaTela()
      })
      return
    }
    if (antes.local !== null && antes.local.tokenId === aberta.tokenId) return
    cancelarQuadro()
    // A mira da vez conta desde a troca, e não desde agora: o gesto que coube entre as duas também vale.
    const desde = troca !== null && troca.tokenId === aberta.tokenId && performance.now() - troca.em < JUNTO_COM_A_VEZ_MS ? troca.cameras : fotoDasCameras()
    quadro = requestAnimationFrame(() => {
      quadro = requestAnimationFrame(() => {
        quadro = null
        const mira = useMiraNoMapa.getState().local
        if (mira !== null && mira.tokenId === aberta.tokenId) emFatias(enquadrarEmCadaTela(mira, desde))
      })
    })
  })
  return () => {
    cancelarQuadro()
    parar()
    enquadradas.clear()
  }
}

/** Ligada por padrão; desligada fica guardada neste computador. */
export function cameraDaBatalhaLigada(): boolean {
  try {
    return window.localStorage.getItem(CHAVE) !== 'nao'
  } catch {
    return true
  }
}

/** Quem mostra a chave (o painel da batalha, a mesa da batalha) e precisa saber que ela mudou em outro lugar. */
const ouvintesDaChave = new Set<() => void>()

export function ligarCameraDaBatalha(ligada: boolean) {
  try {
    if (ligada) window.localStorage.removeItem(CHAVE)
    else window.localStorage.setItem(CHAVE, 'nao')
  } catch {
    // Sem armazenamento (janela privada): vale só nesta sessão do app.
  }
  sessaoDesligada = !ligada
  for (const ouvinte of ouvintesDaChave) ouvinte()
}

/** Avisa quando a chave da câmera muda; devolve o parar. */
export function ouvirCameraDaBatalha(ouvinte: () => void): () => void {
  ouvintesDaChave.add(ouvinte)
  return () => {
    ouvintesDaChave.delete(ouvinte)
  }
}

/**
 * Para onde a câmera vai para a ficha (em `ponto`, px da tela) ficar à vista:
 * `null` = já está à vista, longe da borda. Só translada: a escala é a de agora.
 */
export function alvoParaAFicha(camera: Camera, ponto: { x: number; y: number }, tela: { width: number; height: number }): Camera | null {
  const margemX = tela.width * BORDA
  const margemY = tela.height * BORDA
  const aVista = ponto.x >= margemX && ponto.x <= tela.width - margemX && ponto.y >= margemY && ponto.y <= tela.height - margemY
  if (aVista) return null
  return { ...camera, x: camera.x + (tela.width / 2 - ponto.x), y: camera.y + (tela.height / 2 - ponto.y) }
}

/**
 * A vez trocou: traz a ficha da vez para a vista em toda tela registrada (se a câmera da batalha está ligada). Fica de fora a
 * tela que alguém moveu depois da troca: a faixa da vez pode ter esperado um golpe passar, ou o arrasto do mapa acabar (B37).
 * A faixa atrasada de quem já nem tem a vez não puxa tela nenhuma.
 */
export function trazerFichaDaVez(tokenId: string) {
  if (sessaoDesligada || !cameraDaBatalhaLigada()) {
    esperando = null
    return
  }
  if (troca !== null && troca.tokenId !== tokenId) return
  // Quem arrasta o mapa ou uma ficha agora não tem a câmera roubada no meio do gesto: ela espera soltar.
  if (arrastandoAgora()) {
    esperando = tokenId
    return
  }
  esperando = null
  porAVista(tokenId, (tela) => troca !== null && mexeram(tela, troca.cameras))
}

/**
 * B44 (29/12/2026): a caixa "Você caiu" cobre quem caiu no pé e no alto (a tela de 768, com duas técnicas). A ficha vem para
 * onde o mapa aparece, seja de quem for a vez: a pergunta é dela. A chave da câmera e o arrasto em curso valem como sempre.
 * `raio` (px da tela): a caixa que cobre só a beira da ficha também a traz.
 */
export function trazerQuemCaiu(tokenId: string, raio = 0) {
  if (sessaoDesligada || !cameraDaBatalhaLigada() || arrastandoAgora()) return
  porAVista(tokenId, () => false, raio)
}

/** Desliza cada tela registrada até a ficha ficar onde o mapa aparece; `fica` = a tela que não se mexe. */
function porAVista(tokenId: string, fica: (tela: TelaDaCamera) => boolean, raio = 0) {
  for (const tela of telas) {
    if (fica(tela)) continue
    const ponto = tela.pontoDaFicha(tokenId)
    if (ponto === null) continue
    const elemento = tela.elemento?.() ?? null
    if (elemento === null) {
      const alvo = alvoParaAFicha(tela.camera(), ponto, tela.tela())
      if (alvo !== null) levar(tela, alvo)
      continue
    }
    const destino = pontoAVista(ponto, tela.tela(), livreNaTela(elemento), raio)
    if (destino === null) continue
    const camera = tela.camera()
    levar(tela, { ...camera, x: camera.x + (destino.x - ponto.x), y: camera.y + (destino.y - ponto.y) })
  }
}
