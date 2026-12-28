import { DIRECOES, LADOS_DA_MIRA, type Casa, type LadoDaMira } from '../lib/batalha/area'
import { casasDoAlcance } from '../lib/batalha/alcance/casas'
import { olhaNaDiagonal, usaDirecao } from '../lib/batalha/alcance/forma'
import type { MiraNoMapa } from '../stores/batalha/miraNoMapa'
import type { PontoLivre } from './cameraDaBatalha'
import { MIN_SCALE, type Bounds, type Camera, type Viewport } from './world'

/**
 * A CÂMERA DA MIRA (29/11/2026). Medido na jornada task-jornada-esquecidos-alcance: ao abrir a mira, a janela
 * dela cobre a ficha de quem ataca, e só 17 a 25 das 48 casas azuis do tiro ficavam à vista (a câmera tinha
 * centrado a ficha justo atrás do menu). Aqui está a conta pura: quais casas a mira pode acender, onde a tela
 * mostra o mapa sem nada por cima, e a câmera que põe o alcance inteiro nesse pedaço livre, mexendo o mínimo
 * (primeiro sem mudar o zoom; afasta só se não couber). Quem liga a conta à mira é `cameraDaBatalha.ts`.
 */

/** Px de tela entre os pontos da amostra do que está livre: 1280x800 dá 55x35 pontos (~1,9 mil, uma vez por mira; `cameraDaBatalha.ts` os pergunta em fatias). */
const PASSO_DA_AMOSTRA = 24
/** Folga entre o alcance e a beira do pedaço livre (o menu, a borda da tela), em px de tela. */
const FOLGA = 12
/** A forma que não olha para um lado acende igual em qualquer direção: uma conta basta. */
const UM_LADO_SO: readonly LadoDaMira[] = ['norte']

/**
 * As casas que a mira pode acender enquanto está aberta: a forma que olha para um lado, em TODOS os lados que ela
 * vira (a linha com "Inclui diagonal", nos 8), para virar a forma não tirar o alcance da vista; as outras, como o
 * chão as acende. Mais a ficha de quem usa.
 */
export function casasDaMiraInteira(mira: MiraNoMapa): Casa[] {
  const { forma, quemUsa, mapa, acendeQuemUsa } = mira
  const lados = usaDirecao(forma) ? (olhaNaDiagonal(forma) ? LADOS_DA_MIRA : DIRECOES) : UM_LADO_SO
  const vistas = new Set<string>()
  const casas: Casa[] = []
  const juntar = (casa: Casa) => {
    const chave = `${casa.col},${casa.row}`
    if (vistas.has(chave)) return
    vistas.add(chave)
    casas.push(casa)
  }
  for (const direcao of lados) for (const casa of casasDoAlcance({ forma, quemUsa, direcao, acendeQuemUsa, ...mapa })) juntar(casa)
  for (let row = quemUsa.row; row < quemUsa.row + quemUsa.tamanho; row += 1)
    for (let col = quemUsa.col; col < quemUsa.col + quemUsa.tamanho; col += 1) juntar({ col, row })
  return casas
}

/** A caixa das casas em px de mundo; `null` = nenhuma casa. */
export function caixaDasCasas(casas: readonly Casa[], grade: number): Bounds | null {
  if (casas.length === 0 || grade <= 0) return null
  let minCol = Infinity
  let minRow = Infinity
  let maxCol = -Infinity
  let maxRow = -Infinity
  for (const { col, row } of casas) {
    minCol = Math.min(minCol, col)
    minRow = Math.min(minRow, row)
    maxCol = Math.max(maxCol, col)
    maxRow = Math.max(maxRow, row)
  }
  return { minX: minCol * grade, minY: minRow * grade, maxX: (maxCol + 1) * grade, maxY: (maxRow + 1) * grade }
}

/** Os pontos da amostra num eixo: de 0 até a beira (o último fica 1 px dentro da tela). */
function pontosDoEixo(tamanho: number): number[] {
  const pontos: number[] = []
  for (let p = 0; p < tamanho - 1; p += PASSO_DA_AMOSTRA) pontos.push(p)
  pontos.push(Math.max(0, tamanho - 1))
  return pontos
}

/** Os pontos que `pedacosLivres` pergunta, na mesma ordem: para quem precisa perguntar aos poucos. */
export function pontosDaAmostra(tela: Viewport): { x: number; y: number }[] {
  const xs = pontosDoEixo(tela.width)
  return pontosDoEixo(tela.height).flatMap((y) => xs.map((x) => ({ x, y })))
}

/**
 * Os pedaços retangulares da tela onde o mapa aparece sem nada por cima (px da tela do mapa). Uma faixa da
 * amostra é livre quando os 4 cantos dela são; para cada par de linhas, as corridas de colunas livres viram um
 * retângulo. Todo retângulo livre cabe num destes, então a melhor câmera sai de um deles.
 */
export function pedacosLivres(tela: Viewport, livre: PontoLivre): Bounds[] {
  const xs = pontosDoEixo(tela.width)
  const ys = pontosDoEixo(tela.height)
  const ponto = ys.map((y) => xs.map((x) => livre(x, y)))
  const colunas = xs.length - 1
  const linhas = ys.length - 1
  const faixaLivre = (coluna: number, linha: number) =>
    ponto[linha][coluna] && ponto[linha][coluna + 1] && ponto[linha + 1][coluna] && ponto[linha + 1][coluna + 1]
  const pedacos: Bounds[] = []
  for (let topo = 0; topo < linhas; topo += 1) {
    const aberta = new Array<boolean>(colunas).fill(true)
    for (let fundo = topo; fundo < linhas; fundo += 1) {
      let algumaAberta = false
      for (let coluna = 0; coluna < colunas; coluna += 1) {
        aberta[coluna] = aberta[coluna] && faixaLivre(coluna, fundo)
        algumaAberta ||= aberta[coluna]
      }
      if (!algumaAberta) break
      let inicio = -1
      for (let coluna = 0; coluna <= colunas; coluna += 1) {
        if (coluna < colunas && aberta[coluna]) {
          if (inicio < 0) inicio = coluna
          continue
        }
        if (inicio >= 0) pedacos.push({ minX: xs[inicio], minY: ys[topo], maxX: xs[coluna], maxY: ys[fundo + 1] })
        inicio = -1
      }
    }
  }
  return pedacos
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(Math.max(valor, minimo), maximo)
}

export interface PedidoDoEnquadramento {
  camera: Camera
  tela: Viewport
  /** O alcance inteiro, em px de mundo (`caixaDasCasas`). */
  caixa: Bounds
  livre: PontoLivre
}

/**
 * A câmera que põe `caixa` inteira num pedaço livre da tela, ou `null` = já está (ou não há pedaço livre). Entre os
 * pedaços, vence o que deixa o zoom mais perto do de agora (nunca aproxima; afasta só o que falta para caber, até o
 * zoom mínimo) e, no mesmo zoom, o que anda menos: o alcance que já cabe onde está fica parado.
 */
export function enquadrarAMira({ camera, tela, caixa, livre }: PedidoDoEnquadramento): Camera | null {
  const largura = caixa.maxX - caixa.minX
  const altura = caixa.maxY - caixa.minY
  if (largura <= 0 || altura <= 0) return null
  const meioNoMundo = { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 }
  const meioAgora = { x: meioNoMundo.x * camera.scale + camera.x, y: meioNoMundo.y * camera.scale + camera.y }
  let melhor: { escala: number; anda: number; cabe: boolean; meio: { x: number; y: number } } | null = null
  for (const pedaco of pedacosLivres(tela, livre)) {
    const cabeX = pedaco.maxX - pedaco.minX - 2 * FOLGA
    const cabeY = pedaco.maxY - pedaco.minY - 2 * FOLGA
    if (cabeX <= 0 || cabeY <= 0) continue
    const escala = Math.max(MIN_SCALE, Math.min(camera.scale, cabeX / largura, cabeY / altura))
    const w = largura * escala
    const h = altura * escala
    const cabe = w <= cabeX + 0.5 && h <= cabeY + 0.5
    // O meio do alcance fica onde está e só anda o que falta para a caixa entrar no pedaço; maior que o pedaço, no meio dele.
    const meio = {
      x: w <= cabeX ? limitar(meioAgora.x, pedaco.minX + FOLGA + w / 2, pedaco.maxX - FOLGA - w / 2) : (pedaco.minX + pedaco.maxX) / 2,
      y: h <= cabeY ? limitar(meioAgora.y, pedaco.minY + FOLGA + h / 2, pedaco.maxY - FOLGA - h / 2) : (pedaco.minY + pedaco.maxY) / 2,
    }
    const anda = Math.hypot(meio.x - meioAgora.x, meio.y - meioAgora.y)
    const ganha =
      melhor === null ||
      (cabe && !melhor.cabe) ||
      (cabe === melhor.cabe && (escala > melhor.escala + 1e-6 || (Math.abs(escala - melhor.escala) <= 1e-6 && anda < melhor.anda)))
    if (ganha) melhor = { escala, anda, cabe, meio }
  }
  if (melhor === null) return null
  if (Math.abs(melhor.escala - camera.scale) <= 1e-6 && melhor.anda < 0.5) return null
  return { scale: melhor.escala, x: melhor.meio.x - meioNoMundo.x * melhor.escala, y: melhor.meio.y - meioNoMundo.y * melhor.escala }
}

export interface PedidoDoCentro {
  /** O zoom de agora: centralizar não muda o zoom. */
  escala: number
  /** O ponto a centralizar, em px de mundo. */
  ponto: { x: number; y: number }
  tela: Viewport
  livre: PontoLivre
}

/**
 * "Centralizar em mim" com a mira aberta (29/11/2026): o ponto no meio do pedaço livre mais aberto da tela (o de maior
 * lado menor, o que dá mais espaço para todos os lados; no empate, o de mais área), no zoom de agora. O centro que só
 * conhecia o painel do jogador punha a ficha atrás do menu da mira. `null` = nenhum pedaço livre (fica o de antes).
 */
export function centrarNoLivre({ escala, ponto, tela, livre }: PedidoDoCentro): Camera | null {
  let melhor: { pedaco: Bounds; lado: number; area: number } | null = null
  for (const pedaco of pedacosLivres(tela, livre)) {
    const largura = pedaco.maxX - pedaco.minX
    const altura = pedaco.maxY - pedaco.minY
    const lado = Math.min(largura, altura)
    const area = largura * altura
    if (melhor === null || lado > melhor.lado || (lado === melhor.lado && area > melhor.area)) melhor = { pedaco, lado, area }
  }
  if (melhor === null) return null
  const meio = { x: (melhor.pedaco.minX + melhor.pedaco.maxX) / 2, y: (melhor.pedaco.minY + melhor.pedaco.maxY) / 2 }
  return { scale: escala, x: meio.x - ponto.x * escala, y: meio.y - ponto.y * escala }
}

/**
 * Quantas `casas` a tela mostra inteiras com `camera`: os 4 cantos e o meio de cada uma dentro da tela e com o
 * mapa por cima (sem menu nem painel). É a medida do teste e da jornada.
 */
export function casasAVista(casas: readonly Casa[], grade: number, camera: Camera, tela: Viewport, livre: PontoLivre): number {
  const recuo = 1
  const naTela = (x: number, y: number) => x >= 0 && y >= 0 && x <= tela.width && y <= tela.height && livre(x, y)
  return casas.filter(({ col, row }) => {
    const x0 = col * grade * camera.scale + camera.x
    const y0 = row * grade * camera.scale + camera.y
    const lado = grade * camera.scale
    const pontos: readonly [number, number][] = [
      [x0 + recuo, y0 + recuo],
      [x0 + lado - recuo, y0 + recuo],
      [x0 + recuo, y0 + lado - recuo],
      [x0 + lado - recuo, y0 + lado - recuo],
      [x0 + lado / 2, y0 + lado / 2],
    ]
    return pontos.every(([x, y]) => naTela(x, y))
  }).length
}

/** As duas câmeras são a mesma (meio px, um milésimo de zoom)? */
export function mesmaCamera(a: Camera | null, b: Camera | null): boolean {
  if (a === null || b === null) return false
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.scale - b.scale) < 1e-3
}
