import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { sorteio } from './_beiraMole'

/**
 * Faísca elétrica: a descarga de um fio partido ou de um contato estragado no
 * piso. Dois ou três raios curtos saem de um ponto, cada um em zigue-zague de
 * quinas vivas, com 1 ou 2 esporões curtos e finos (nunca forquilha: a
 * forquilha do tamanho do raio lia como graveto ou rachadura); o núcleo é
 * quase branco, só no meio do traço, e afina da saída (~0,05 casa) até uma
 * ponta aguda, dentro de um halo azul-lavanda macio, sem contorno, de ~0,08
 * casa de cada lado, que acompanha a ponta (terceira crítica de 15/12: o raio
 * de largura igual, ponta quadrada e beira cinza lia como graveto ou clipe). No
 * ponto de onde saem, o clarão lavanda, o mais forte do halo (~0,25 casa);
 * embaixo, centrado nele, o piso queimado: uma mancha marrom-escura (#2b2326)
 * de ~0,4 casa, a 0,45 no miolo e sumindo na beira, com a cor de calor do metal
 * em volta (o roxo e o bronze do aço que esquentou).
 *
 * O corpo traz o chamusco e o raio inteiro (o painel e o "menos movimento"
 * mostram assim); o `brilho` soma por cima mais halo e mais núcleo, e o palco o
 * faz pulsar (`pixi/brilhoDosCarimbos.ts`): a faísca pisca. O brilho é somado
 * (blend 'add'), então ele é recortado em cima do núcleo: somado ao núcleo, o
 * raio estourava em branco puro e virava fissura. A luz em volta é da
 * tabela de luz dos carimbos. Fica rente ao chão: sem sombra. O giro gira os
 * raios; a luz não gira.
 */

/** O núcleo do raio: quase branco, um nada azulado. */
const NUCLEO: Rgb = [230, 236, 245]
/** O halo: azul-lavanda (#8f9cc8). */
const HALO: Rgb = [143, 156, 200]
/**
 * O piso queimado: #2b2326 a 0,45 no miolo, sumindo até a beira; nunca preto. O de antes (#3b3236) era um borrão
 * cinza de ~0,1 casa, que só se via na grama.
 */
const CHAMUSCO: Rgb = [43, 35, 38]
const CHAMUSCO_ALFA = 0.45
/**
 * O halo em volta de cada raio, em unidades (1 unidade = 1,93 casa no tamanho natural): cinco faixas de lavanda, uma
 * dentro da outra, todas com o mesmo alfa ralo, de 0,012 a 0,056 unidade de meia largura. Somadas, dão 0,35 colado no
 * núcleo e caem por igual até zero a ~0,1 casa de cada lado: luz macia, sem beira (quarta crítica de 16/12: a faixa
 * de 0,25 no meio de duas ralas lia como fita dura cinza). Sem contorno. Ele corre o raio inteiro, é mais largo na
 * saída (`origem`: até 1,6 vez, caindo até o meio do raio) e se fecha junto com a ponta, no último `fecha` do comprido.
 */
const HALO_LARGO = {
  faixas: [0.056, 0.045, 0.034, 0.023, 0.012].map((meia) => ({ meia, alfa: 1 - 0.65 ** (1 / 5) })),
  origem: 0.6,
  fecha: 0.3,
  colado: { saida: 0.03 },
  alfa: 0.35,
} as const
/** O núcleo: ~0,05 casa na saída (0,026 unidade), afinando até zero, em ponta aguda (`curva` < 1 segura o meio). */
const NUCLEO_LARGO = { curva: 0.85 } as const
/** Os galhos: 1 ou 2 por raio, de 0,1 a 0,15 casa (0,052 a 0,078 unidade), finos e em duas quinas: esporão, não forquilha. */
const GALHO = { menor: 0.052, sobra: 0.026, abre: 0.7, abreSobra: 0.35, largo: 0.55, halo: 0.7 } as const
/**
 * O clarão da saída: o ponto mais forte do halo, lavanda forte em volta do miolo quase branco, com uns 0,25 casa de
 * largo (0,065 unidade de raio); no brilho, um nada menor, para não lavar o queimado em volta.
 */
const CLARAO = { corpo: 0.065, brilho: 0.058 } as const
/** O filamento fantasma: a largura na saída (afina até a ponta). */
const FANTASMA = 0.007
/** A cor de calor do metal em volta: o roxo e o bronze do aço que esquentou. */
const CALOR_ROXO: Rgb = [84, 72, 110]
const CALOR_BRONZE: Rgb = [104, 74, 52]

/** O ponto de onde os raios saem, na tela: o meio do quadro. */
const FONTE = { x: 0, y: -0.42 } as const
/** O piso visto de cima e um pouco de frente: o chamusco achata nele. */
const ACHATA = 0.62
/** Os raios correm rente ao piso: o que vai para cima ou para baixo na tela encolhe um pouco. */
const RENTE = 0.78
/**
 * O comprido de cada raio, andado em zigue-zague, em unidades (1 unidade = o tamanho do carimbo: 1,93 casa no
 * tamanho natural da folha, 0,8 a 1,07 casa no mapa). Da saída à ponta, em reta, cada um fica entre 0,5 e 0,9
 * casa no tamanho natural.
 */
const MENOR = 0.36
const MAIOR = 0.6
/** O quanto cada trecho quebra para um lado do rumo (radianos): quina viva, sem curva. */
const QUEBRA = { menor: 0.5, sobra: 0.5 } as const
/** A esquadria mais comprida de uma quina (em meias larguras): a quina fechada não vira espinho. */
const ESQUADRIA_MAXIMA = 2.6
/** A caixa em que os raios têm de caber (o quadro, com folga). */
const CAIXA = { x0: -0.6, y0: -1.02, x1: 0.6, y1: 0.18 } as const

type Ponto2 = readonly [number, number]

interface Galho {
  readonly pontos: readonly Ponto2[]
  /** A grossura do núcleo onde o galho nasce (afina até quase nada na ponta). */
  readonly grosso: number
}

interface Raio {
  readonly pontos: readonly Ponto2[]
  /** A grossura do núcleo na saída (afina até a ponta). */
  readonly grosso: number
  /** O filamento fantasma: um segundo fio, mais fraco, que corre torto ao lado do principal. */
  readonly fantasma: readonly Ponto2[] | null
  readonly galhos: readonly Galho[]
}

/** A largura do núcleo a `t` (0 na saída, 1 na ponta): afina da saída até zero, em ponta aguda. */
function larguraDoNucleo(grosso: number, t: number): number {
  return grosso * Math.max(0, 1 - t) ** NUCLEO_LARGO.curva
}

/**
 * A largura total de uma faixa do halo a `t`: o núcleo mais a meia largura de cada lado, que se fecha junto com a
 * ponta; no raio (não no galho, que nasce no meio dele), mais larga perto da saída.
 */
function larguraDoHalo(nucleo: number, meia: number, t: number, daSaida = true): number {
  const saida = daSaida ? 1 + HALO_LARGO.origem * Math.max(0, 1 - 2 * t) ** 2 : 1
  return nucleo + 2 * meia * saida * Math.min(1, Math.max(0, 1 - t) / HALO_LARGO.fecha)
}

/** O quanto do comprido do raio já foi andado em cada ponto (0 na saída, 1 na ponta). */
function andados(pontos: readonly Ponto2[]): number[] {
  const trechos = pontos.slice(1).map((p, k) => Math.hypot(p[0] - pontos[k][0], p[1] - pontos[k][1]))
  const total = trechos.reduce((soma, d) => soma + d, 0) || 1
  let andado = 0
  return pontos.map((_, k) => {
    if (k > 0) andado += trechos[k - 1]
    return andado / total
  })
}

/**
 * Os galhos de um raio: 1 ou 2 esporões curtos que saem de uma quina do meio,
 * abrindo para fora do rumo e quebrando uma vez (zigue-zague, nunca forquilha:
 * nascem finos e são um quinto do raio ou menos).
 */
function montarGalhos(pontos: readonly Ponto2[], grosso: number, s: number, i: number): Galho[] {
  const quantos = sorteio(s, i) < 0.5 ? 1 : 2
  const t = andados(pontos)
  const galhos: Galho[] = []
  const quinas = pontos.length - 2
  for (let k = 0; k < quantos && quinas > 0; k += 1) {
    // As quinas do meio, uma diferente para cada galho (a primeira já longe do clarão).
    const q = 1 + ((Math.floor(sorteio(s, i + 1) * quinas) + k * 2) % quinas)
    const [x, y] = pontos[q]
    const adiante = Math.atan2((pontos[q + 1][1] - y) / RENTE, pontos[q + 1][0] - x)
    const lado = (k === 0) === sorteio(s, i + 2) < 0.5 ? 1 : -1
    const rumo = adiante + lado * (GALHO.abre + GALHO.abreSobra * sorteio(s, i + 3 + k))
    const comprido = GALHO.menor + GALHO.sobra * sorteio(s, i + 5 + k)
    const meio: Ponto2 = [x + Math.cos(rumo) * comprido * 0.55, y + Math.sin(rumo) * comprido * 0.55 * RENTE]
    const volta = rumo - lado * (0.45 + 0.3 * sorteio(s, i + 7 + k))
    const ponta: Ponto2 = [meio[0] + Math.cos(volta) * comprido * 0.45, meio[1] + Math.sin(volta) * comprido * 0.45 * RENTE]
    galhos.push({ pontos: caber([[x, y], meio, ponta]), grosso: larguraDoNucleo(grosso, t[q]) * GALHO.largo })
  }
  return galhos
}

/** Um raio quebrado: `trechos` retas que quebram ora para um lado, ora para o outro do rumo, somando `comprido`. */
function zigueZague(de: Ponto2, rumo: number, comprido: number, trechos: number, s: number, i: number): Ponto2[] {
  const pontos: Ponto2[] = [de]
  let lado = sorteio(s, i) < 0.5 ? -1 : 1
  for (let k = 0; k < trechos; k += 1) {
    const r = rumo + lado * (QUEBRA.menor + QUEBRA.sobra * sorteio(s, i + k * 3 + 1))
    // Quase sempre troca de lado (o zigue-zague); uma vez ou outra repete, para não ficar serrote.
    if (sorteio(s, i + k * 3 + 2) > 0.18) lado = -lado
    const passo = (comprido / trechos) * (0.7 + 0.6 * sorteio(s, i + k * 3 + 3))
    const [x, y] = pontos[pontos.length - 1]
    pontos.push([x + Math.cos(r) * passo, y + Math.sin(r) * passo * RENTE])
  }
  return pontos
}

/** Encolhe o raio para dentro da caixa, a partir do ponto de saída (o raio comprido no canto não sai cortado). */
function caber(pontos: readonly Ponto2[]): Ponto2[] {
  const [ox, oy] = pontos[0]
  let k = 1
  for (const [x, y] of pontos) {
    if (x > CAIXA.x1) k = Math.min(k, (CAIXA.x1 - ox) / (x - ox))
    if (x < CAIXA.x0) k = Math.min(k, (CAIXA.x0 - ox) / (x - ox))
    if (y > CAIXA.y1) k = Math.min(k, (CAIXA.y1 - oy) / (y - oy))
    if (y < CAIXA.y0) k = Math.min(k, (CAIXA.y0 - oy) / (y - oy))
  }
  return pontos.map(([x, y]) => [ox + (x - ox) * k, oy + (y - oy) * k])
}

function montarRaios(giro: number, s: number): Raio[] {
  const quantos = sorteio(s, 1) < 0.45 ? 2 : 3
  const raios: Raio[] = []
  const de: Ponto2 = [FONTE.x, FONTE.y]
  for (let k = 0; k < quantos; k += 1) {
    // Espalhados em volta da saída, nunca dois no mesmo rumo.
    const rumo = giro + sorteio(s, 2) * 6.28 + (k * Math.PI * 2) / quantos + (sorteio(s, 3 + k) - 0.5) * 0.9
    const comprido = MENOR + (MAIOR - MENOR) * sorteio(s, 6 + k)
    const trechos = 4 + Math.floor(sorteio(s, 9 + k) * 2.99)
    const pontos = caber(zigueZague(de, rumo, comprido, trechos, s, 20 + k * 40))
    // O fantasma sai junto e se separa no meio, como os fios de um arco de verdade.
    const fantasma = sorteio(s, 25 + k) < 0.6 ? pontos.map(([x, y], i): Ponto2 => {
      const longe = Math.sin((i / (pontos.length - 1)) * Math.PI) * 0.022 * (sorteio(s, 300 + k * 20 + i) - 0.3)
      return [x + longe, y - longe * 0.8]
    }) : null
    const grosso = 0.026 - k * 0.003
    raios.push({ pontos, grosso, fantasma, galhos: montarGalhos(pontos, grosso, s, 500 + k * 20) })
  }
  return raios
}

/** A normal (à esquerda) do trecho de `a` a `b`. */
function normal(a: Ponto2, b: Ponto2): Ponto2 {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const n = Math.hypot(dx, dy) || 1
  return [-dy / n, dx / n]
}

/**
 * O raio como polígono: a fita tem a largura `largura(t)` (t de 0 na saída a 1
 * na ponta), e cada quina sai em esquadria (viva), não arredondada como um
 * traço de pincel.
 */
function fitaDoRaio(pontos: readonly Ponto2[], largura: (t: number) => number): Ponto2[] {
  const n = pontos.length
  const t = andados(pontos)
  const esquerda: Ponto2[] = []
  const direita: Ponto2[] = []
  for (let k = 0; k < n; k += 1) {
    const meia = largura(t[k]) / 2
    const antes = k === 0 ? normal(pontos[0], pontos[1]) : normal(pontos[k - 1], pontos[k])
    const depois = k === n - 1 ? antes : normal(pontos[k], pontos[k + 1])
    const nx0 = antes[0] + depois[0]
    const ny0 = antes[1] + depois[1]
    const m = Math.hypot(nx0, ny0) || 1
    const [nx, ny] = [nx0 / m, ny0 / m]
    const esquadria = Math.min(ESQUADRIA_MAXIMA, 1 / Math.max(0.1, nx * antes[0] + ny * antes[1]))
    const [x, y] = pontos[k]
    esquerda.push([x + nx * meia * esquadria, y + ny * meia * esquadria])
    direita.push([x - nx * meia * esquadria, y - ny * meia * esquadria])
  }
  return [...esquerda, ...direita.reverse()]
}

function encher(g: CanvasRenderingContext2D, fitas: readonly (readonly Ponto2[])[], cor: string): void {
  g.fillStyle = cor
  g.beginPath()
  for (const f of fitas) {
    g.moveTo(f[0][0], f[0][1])
    for (let k = 1; k < f.length; k += 1) g.lineTo(f[k][0], f[k][1])
    g.closePath()
  }
  g.fill()
}

/**
 * O halo e o clarão da saída (o que o corpo e o brilho dividem) e, só no corpo,
 * o núcleo: opaco, afinando da saída até a ponta.
 */
function pintarDescarga(g: CanvasRenderingContext2D, raios: readonly Raio[], forca: number, s: number, nucleo: boolean): void {
  // Cada camada é um polígono só para todos os raios e galhos: o transparente não dobra onde eles se cruzam.
  // As três faixas do halo, da de fora para a de dentro, no raio e (mais estreitas) no galho; no brilho, que é somado
  // por cima e pulsa, só o colado e o clarão: as faixas largas somadas lavariam o piso de branco.
  if (nucleo) {
    for (const faixa of HALO_LARGO.faixas) {
      const fitas = [
        ...raios.map((r) => fitaDoRaio(r.pontos, (t) => larguraDoHalo(larguraDoNucleo(r.grosso, t), faixa.meia, t))),
        ...raios.flatMap((r) => r.galhos.map((gl) => fitaDoRaio(gl.pontos, (t) => larguraDoHalo(gl.grosso * (1 - t), faixa.meia * GALHO.halo, t, false)))),
      ]
      encher(g, fitas, css(HALO, faixa.alfa))
    }
  }
  // O halo colado fica só perto da saída e afina até a ponta, no corpo e no brilho: é o que faz a luz mais forte no
  // ponto de onde os raios saem.
  const colado = raios.map((r) => fitaDoRaio(r.pontos, (t) => HALO_LARGO.colado.saida * (1 - t) ** 2 + larguraDoNucleo(r.grosso, t)))
  encher(g, colado, css(HALO, nucleo ? HALO_LARGO.alfa : HALO_LARGO.alfa * forca))
  // O clarão: o halo da saída, a parte mais forte dele (lavanda forte em volta do ponto quase branco). Pequeno: largo,
  // ele cobria o queimado com um borrão claro.
  const raio = nucleo ? CLARAO.corpo : CLARAO.brilho
  const clarao = g.createRadialGradient(FONTE.x, FONTE.y, 0, FONTE.x, FONTE.y, raio)
  clarao.addColorStop(0, css(NUCLEO, 0.95 * forca))
  clarao.addColorStop(0.18, css(NUCLEO, 0.6 * forca))
  clarao.addColorStop(0.36, css(HALO, 0.72 * forca))
  clarao.addColorStop(0.7, css(HALO, 0.36 * forca))
  clarao.addColorStop(1, css(HALO, 0))
  g.fillStyle = clarao
  g.beginPath()
  g.arc(FONTE.x, FONTE.y, raio, 0, Math.PI * 2)
  g.fill()
  // O fantasma também afina até a ponta: de largura igual, ele voltava a fazer o raio ler como arame.
  const fantasmas = raios.flatMap((r) => (r.fantasma === null ? [] : [fitaDoRaio(r.fantasma, (t) => FANTASMA * (1 - t))]))
  encher(g, fantasmas, css(NUCLEO, 0.32 * forca))
  // O núcleo: no corpo, pintado; no brilho, recortado (o brilho somado por cima o estouraria em branco).
  if (!nucleo) g.globalCompositeOperation = 'destination-out'
  const nucleos = [
    ...raios.map((r) => fitaDoRaio(r.pontos, (t) => larguraDoNucleo(r.grosso, t))),
    ...raios.flatMap((r) => r.galhos.map((gl) => fitaDoRaio(gl.pontos, (t) => gl.grosso * (1 - t)))),
  ]
  encher(g, nucleos, css(NUCLEO))
  g.globalCompositeOperation = 'source-over'
  // As fagulhas da saída: riscos curtos, soltos, em rumos sorteados.
  g.strokeStyle = css(NUCLEO, 0.85 * forca)
  g.lineWidth = 0.005
  g.lineCap = 'butt'
  g.beginPath()
  const fagulhas = 3 + Math.floor(sorteio(s, 400) * 2.99)
  for (let k = 0; k < fagulhas; k += 1) {
    const rumo = sorteio(s, 401 + k) * 6.28
    const de = 0.035 + sorteio(s, 410 + k) * 0.035
    const ate = de + 0.018 + sorteio(s, 420 + k) * 0.022
    g.moveTo(FONTE.x + Math.cos(rumo) * de, FONTE.y + Math.sin(rumo) * de * RENTE)
    g.lineTo(FONTE.x + Math.cos(rumo) * ate, FONTE.y + Math.sin(rumo) * ate * RENTE)
  }
  g.stroke()
}

/**
 * O meio que a mancha passa aos caminhos antes de achatar. A conta do quadro
 * do teste lê os números crus, sem a translação: em volta de (0, 0), a mancha
 * mais larga passaria do pé do quadro (0,3) sem passar de verdade.
 */
const MEIO_CRU = -0.45

/** Uma mancha redonda e macia no piso (achatada), do miolo à beira, com o meio em (x, y). */
function mancha(g: CanvasRenderingContext2D, x: number, y: number, r: number, paradas: readonly (readonly [number, string])[]): void {
  g.save()
  g.translate(x, y - MEIO_CRU * ACHATA)
  g.scale(1, ACHATA)
  const gr = g.createRadialGradient(0, MEIO_CRU, 0, 0, MEIO_CRU, r)
  for (const [t, cor] of paradas) gr.addColorStop(t, cor)
  g.fillStyle = gr
  g.beginPath()
  g.arc(0, MEIO_CRU, r, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

/**
 * O raio da queimada debaixo da saída, em unidades: 0,138 a 0,148 unidade de raio (0,53 a 0,57 casa de largo no
 * tamanho natural), cheia até 0,75 dele, para a parte escura que se vê, fora do clarão, ter os ~0,4 casa pedidos
 * (quarta crítica de 16/12: com 0,112 e cheia até 0,7, o que se via escuro tinha ~0,15 casa).
 */
const QUEIMADA = { raio: 0.138, sobra: 0.01, cheia: 0.75 } as const

function pintarChamusco(g: CanvasRenderingContext2D, s: number): void {
  const { x, y } = FONTE
  // A cor de calor: um bafo de bronze e roxo em volta, sem anel marcado, no mesmo meio dos raios.
  mancha(g, x, y, 0.2, [[0, css(CALOR_ROXO, 0.16)], [0.45, css(CALOR_BRONZE, 0.1)], [1, css(CALOR_BRONZE, 0)]])
  // A queimada (#2b2326): debaixo da saída, cheia no miolo (0,45) e se apagando até a beira; dois lóbulos tortos a
  // tiram do redondo. Sem fundo duplo no miolo: os lóbulos ficam para fora, onde a principal já está rala.
  const r = QUEIMADA.raio + sorteio(s, 30) * QUEIMADA.sobra
  const paradas = [[0, css(CHAMUSCO, CHAMUSCO_ALFA)], [QUEIMADA.cheia, css(CHAMUSCO, CHAMUSCO_ALFA * 0.95)], [0.9, css(CHAMUSCO, CHAMUSCO_ALFA * 0.45)], [1, css(CHAMUSCO, 0)]] as const
  mancha(g, x, y, r, paradas)
  for (const k of [0, 1]) {
    const lobulo = sorteio(s, 31 + k) * 6.28
    const rl = r * (0.42 + 0.14 * sorteio(s, 33 + k))
    mancha(g, x + Math.cos(lobulo) * r * 0.62, y + Math.sin(lobulo) * r * 0.62 * ACHATA, rl, [[0, css(CHAMUSCO, CHAMUSCO_ALFA * 0.45)], [1, css(CHAMUSCO, 0)]])
  }
  // Sem chamusco na ponta dos raios: na mesa ele lia como um ponto escuro solto (quarta crítica de 16/12).
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const raios = montarRaios(giro, semente)
  pintarChamusco(g, semente)
  pintarDescarga(g, raios, 0.8, semente, true)
}

/** A parte que acende: mais halo e mais núcleo por cima do corpo, somados e pulsando no palco. */
export function brilho(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  pintarDescarga(g, montarRaios(giro, semente), 0.55, semente, false)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'faisca-eletrica',
  nome: 'Faísca elétrica',
  tamanho: 12,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [NUCLEO, HALO, CHAMUSCO, CALOR_ROXO, CALOR_BRONZE]
