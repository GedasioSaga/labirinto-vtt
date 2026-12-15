import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { LUZ_X, LUZ_Y, sorteio } from './_beiraMole'

/**
 * Cabos no chão: três cabos de borracha lado a lado, largados no piso numa
 * curva em S de duas casas, como a fiação que corre pelas passarelas de uma
 * casa de máquinas. Os dois de fora são pretos de borracha gasta, o do meio é
 * de capa cor de vinho desbotada; um dos de fora está descascado, com a capa
 * rasgada e o cobre trançado à vista. Dois grampos de ferro chumbados no piso
 * prendem o feixe, cada um com dois parafusos e a ferrugem em volta.
 *
 * É um MÓDULO: as pontas saem retas, no mesmo lugar e no rumo do eixo, para
 * emendar no vizinho. Pintado em linha (o traço, com o giro no rumo), vira um
 * cabo comprido. O giro é o rumo do cabo; a luz não gira. O cabo do meio é o
 * de cor, então o giro de 180 graus também emenda.
 *
 * Fica rente ao chão, na camada do chão: a sombra curta de contato é pintada
 * aqui (a sombra do programa sairia torta num desenho que corre deitado).
 */

/** A borracha dos dois de fora: preto gasto, puxado para o roxo, nunca preto puro. */
const BORRACHA_ESCURA: Rgb = [45, 41, 53]
const BORRACHA: Rgb = [62, 57, 71]
const BORRACHA_CLARA: Rgb = [103, 97, 113]
/** A capa do cabo do meio: vinho desbotado. */
const VINHO_ESCURO: Rgb = [70, 35, 41]
const VINHO: Rgb = [96, 46, 54]
const VINHO_CLARO: Rgb = [136, 84, 90]
/** O cobre velho do trecho descascado. */
const COBRE_ESCURO: Rgb = [88, 50, 32]
const COBRE: Rgb = [140, 85, 53]
const COBRE_CLARO: Rgb = [170, 116, 78]
/** O ferro dos grampos e a ferrugem que ele solta no piso. */
const FERRO_ESCURO: Rgb = [49, 44, 56]
const FERRO: Rgb = [76, 69, 84]
const FERRO_CLARO: Rgb = [118, 110, 126]
const FERRUGEM: Rgb = [100, 56, 40]
/** A sombra de contato no piso. */
const SOMBRA: Rgb = [15, 12, 22]

/** O piso visto de cima e um pouco de frente (o da poça e das pegadas). */
const ACHATA = 0.62
/** O comprido do módulo, no chão, em unidades (1 unidade = o tamanho do carimbo; o quadro tem 1,5): 2 casas no tamanho 1,47 que o mapa mais usa. */
const COMPRIDO = 1.36
/** O meio do módulo na tela. Não gira: todos os módulos de um traço andam o mesmo, e as pontas continuam se tocando. */
const MEIO_Y = -0.2
/** A grossura de cada cabo (0,09 casa no tamanho 1,47) e a distância entre os eixos de dois vizinhos, nas pontas. */
const GROSSURA = 0.062
const VAO = 0.075
/** O quanto cada ponta passa do fim do módulo, por baixo do vizinho: a emenda não deixa fio claro. */
const SOBRA = 0.008
const PONTOS = 36

type Ponto2 = readonly [number, number]

interface Cabo {
  readonly escura: Rgb
  readonly meia: Rgb
  readonly clara: Rgb
  readonly linha: readonly Ponto2[]
}

/**
 * O S de pontas retas: zero e sem inclinação nas duas pontas, uma barriga para
 * cada lado. `torto` engorda uma barriga e emagrece a outra: o cabo largado
 * não faz senoide, e o traço comprido não vira onda certinha.
 */
function curvaS(u: number, torto: number): number {
  const s = Math.sin(Math.PI * u)
  return s * s * (Math.cos(Math.PI * u) / 0.385 + torto)
}

/** A janela que some nas pontas sem quina: o tremido de cada cabo não mexe na emenda. */
function janela(u: number): number {
  const s = Math.sin(Math.PI * u)
  return s * s
}

/** O ponto do módulo: `u` de 0 a 1 ao longo do eixo e `lado` em unidades do chão para o lado; já na tela. */
function noChao(giro: number, u: number, lado: number): Ponto2 {
  const ao = (u - 0.5) * (COMPRIDO + 2 * SOBRA)
  const x = Math.cos(giro) * ao - Math.sin(giro) * lado
  const y = Math.sin(giro) * ao + Math.cos(giro) * lado
  return [x, MEIO_Y + y * ACHATA]
}

function montarCabos(giro: number, s: number): Cabo[] {
  const barriga = (sorteio(s, 1) < 0.5 ? -1 : 1) * (0.12 + sorteio(s, 2) * 0.06)
  const torto = (sorteio(s, 5) - 0.5) * 0.9
  const tons: readonly (readonly [Rgb, Rgb, Rgb])[] = [
    [BORRACHA_ESCURA, BORRACHA, BORRACHA_CLARA],
    [VINHO_ESCURO, VINHO, VINHO_CLARO],
    [BORRACHA_ESCURA, BORRACHA, BORRACHA_CLARA],
  ]
  return tons.map(([escura, meia, clara], k) => {
    // Na curva o feixe afrouxa: o de fora da barriga abre um pouco mais, e cada um treme do seu jeito.
    const abre = 1 + (k - 1) * Math.sign(barriga) * (0.18 + sorteio(s, 3 + k) * 0.12)
    const tremido = (sorteio(s, 6 + k) - 0.5) * 0.05
    const fase = sorteio(s, 9 + k) * 6.28
    const linha = Array.from({ length: PONTOS + 1 }, (_, i): Ponto2 => {
      const u = i / PONTOS
      const lado = (k - 1) * VAO + barriga * abre * curvaS(u, torto) + tremido * Math.sin(u * 9.4 + fase) * janela(u)
      return noChao(giro, u, lado)
    })
    return { escura, meia, clara, linha }
  })
}

function tracarLinha(g: CanvasRenderingContext2D, linha: readonly Ponto2[], de: number, ate: number, dx: number, dy: number): void {
  const i0 = Math.max(0, Math.round(de * PONTOS))
  const i1 = Math.min(PONTOS, Math.round(ate * PONTOS))
  g.beginPath()
  g.moveTo(linha[i0][0] + dx, linha[i0][1] + dy)
  for (let i = i0 + 1; i <= i1; i += 1) g.lineTo(linha[i][0] + dx, linha[i][1] + dy)
}

/** A capa de borracha de `de` a `ate` (frações do módulo): o corpo escuro, o meio do lado da luz e o brilho gasto. */
function pintarCapa(g: CanvasRenderingContext2D, c: Cabo, de: number, ate: number, gasto: readonly (readonly [number, number])[]): void {
  g.lineCap = 'butt'
  g.lineJoin = 'round'
  g.strokeStyle = css(c.escura)
  g.lineWidth = GROSSURA
  tracarLinha(g, c.linha, de, ate, 0, 0)
  g.stroke()
  g.strokeStyle = css(c.meia)
  g.lineWidth = GROSSURA * 0.7
  tracarLinha(g, c.linha, de, ate, -LUZ_X * GROSSURA * 0.08, -LUZ_Y * GROSSURA * 0.08)
  g.stroke()
  // O brilho da borracha, só onde ela não gastou: uns trechos, nunca o cabo inteiro.
  g.strokeStyle = css(c.clara, 0.55)
  g.lineWidth = GROSSURA * 0.2
  g.lineCap = 'round'
  for (const [a, b] of gasto) {
    const [x, y] = [Math.max(de, a), Math.min(ate, b)]
    if (y - x < 0.03) continue
    tracarLinha(g, c.linha, x, y, -LUZ_X * GROSSURA * 0.24, -LUZ_Y * GROSSURA * 0.24)
    g.stroke()
  }
  g.lineCap = 'butt'
}

/** O trecho descascado: o cobre trançado à vista entre as duas bocas rasgadas da capa. */
function pintarCobre(g: CanvasRenderingContext2D, c: Cabo, de: number, ate: number, s: number): void {
  g.lineCap = 'round'
  for (const [cor, largura, desvio] of [
    [COBRE_ESCURO, 0.5, 0],
    [COBRE, 0.36, 0.05],
    [COBRE_CLARO, 0.12, 0.13],
  ] as const) {
    g.strokeStyle = css(cor)
    g.lineWidth = GROSSURA * largura
    tracarLinha(g, c.linha, de - 0.01, ate + 0.01, -LUZ_X * GROSSURA * desvio, -LUZ_Y * GROSSURA * desvio)
    g.stroke()
  }
  // A trança dos fios: uns riscos tortos atravessando o cobre, sem passo certo.
  g.strokeStyle = css(COBRE_ESCURO, 0.7)
  g.lineWidth = 0.005
  g.beginPath()
  const riscos = 4 + Math.floor(sorteio(s, 40) * 2.99)
  for (let k = 0; k < riscos; k += 1) {
    const u = de + ((k + 0.3 + sorteio(s, 41 + k) * 0.4) / riscos) * (ate - de)
    const i = Math.min(PONTOS - 1, Math.round(u * PONTOS))
    const [a, b] = [c.linha[i], c.linha[i + 1]]
    const [tx, ty] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(tx, ty) || 1
    const [nx, ny] = [-ty / l, tx / l]
    const meia = GROSSURA * 0.2
    g.moveTo(a[0] + nx * meia - (tx / l) * 0.008, a[1] + ny * meia - (ty / l) * 0.008)
    g.lineTo(a[0] - nx * meia + (tx / l) * 0.008, a[1] - ny * meia + (ty / l) * 0.008)
  }
  g.stroke()
  // As bocas rasgadas: a capa termina num aro mais escuro, e uma tira solta enrola para fora.
  g.lineCap = 'butt'
  for (const [u, rumo] of [[de, -1], [ate, 1]] as const) {
    const i = Math.min(PONTOS - 1, Math.max(0, Math.round(u * PONTOS)))
    const [a, b] = [c.linha[Math.max(0, i - 1)], c.linha[Math.min(PONTOS, i + 1)]]
    const [tx, ty] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(tx, ty) || 1
    const [ux, uy] = [tx / l, ty / l]
    const [x, y] = c.linha[i]
    g.strokeStyle = css(c.escura)
    g.lineWidth = GROSSURA * 1.08
    g.beginPath()
    g.moveTo(x - ux * 0.006 * rumo, y - uy * 0.006 * rumo)
    g.lineTo(x + ux * 0.006 * rumo, y + uy * 0.006 * rumo)
    g.stroke()
    if (rumo === 1 && sorteio(s, 50) < 0.6) continue
    const lado = sorteio(s, 51) < 0.5 ? -1 : 1
    const [nx, ny] = [-uy * lado, ux * lado]
    g.fillStyle = css(c.meia)
    g.beginPath()
    g.moveTo(x + nx * GROSSURA * 0.4, y + ny * GROSSURA * 0.4)
    g.quadraticCurveTo(x + nx * GROSSURA * 1.3 + ux * 0.03 * rumo, y + ny * GROSSURA * 1.3 + uy * 0.03 * rumo, x + nx * GROSSURA * 0.9 + ux * 0.055 * rumo, y + ny * GROSSURA * 0.9 + uy * 0.055 * rumo)
    g.quadraticCurveTo(x + nx * GROSSURA * 0.8 + ux * 0.02 * rumo, y + ny * GROSSURA * 0.8 + uy * 0.02 * rumo, x + nx * GROSSURA * 0.2 + ux * 0.012 * rumo, y + ny * GROSSURA * 0.2 + uy * 0.012 * rumo)
    g.closePath()
    g.fill()
    g.strokeStyle = css(c.escura, 0.8)
    g.lineWidth = 0.005
    g.stroke()
  }
}

/**
 * Um grampo: a fita de ferro por cima do feixe, os dois pés chumbados e os
 * parafusos, com a ferrugem em volta. Em duas vezes: `'no-piso'` antes dos
 * cabos (a ferrugem e a sombra no piso) e `'por-cima'` depois (os pés, a fita e
 * os parafusos). Nada escuro e meio transparente passa por cima dos cabos.
 */
function pintarGrampo(g: CanvasRenderingContext2D, cabos: readonly Cabo[], u: number, s: number, i: number, vez: 'no-piso' | 'por-cima'): void {
  const k = Math.round(u * PONTOS)
  const [a, b] = [cabos[1].linha[Math.max(0, k - 1)], cabos[1].linha[Math.min(PONTOS, k + 1)]]
  // O rumo do feixe ali, desfeito do achatado (no chão), e o lado.
  const tx0 = b[0] - a[0]
  const ty0 = (b[1] - a[1]) / ACHATA
  const lt = Math.hypot(tx0, ty0) || 1
  const [tx, ty] = [tx0 / lt, ty0 / lt]
  const [nx, ny] = [-ty, tx]
  const meio = cabos[1].linha[k]
  const ponto = (ao: number, lado: number): Ponto2 => [meio[0] + tx * ao + nx * lado, meio[1] + (ty * ao + ny * lado) * ACHATA]
  const abre = Math.max(...cabos.map((c) => Math.abs((c.linha[k][0] - meio[0]) * nx + ((c.linha[k][1] - meio[1]) / ACHATA) * ny))) + GROSSURA * 0.62
  const quad = (a0: number, a1: number, l0: number, l1: number): Ponto2[] => [ponto(a0, l0), ponto(a1, l0), ponto(a1, l1), ponto(a0, l1)]
  const encher = (pontos: readonly Ponto2[], cor: string): void => {
    g.fillStyle = cor
    g.beginPath()
    g.moveTo(pontos[0][0], pontos[0][1])
    for (const p of pontos.slice(1)) g.lineTo(p[0], p[1])
    g.closePath()
    g.fill()
  }
  const pe = 0.066
  if (vez === 'por-cima') {
    pintarFitaEPes(g, encher, quad, ponto, abre, pe)
    return
  }
  for (const lado of [-1, 1]) {
    // A ferrugem que escorreu do parafuso para o piso, mais para um lado que para o outro.
    const [fx, fy] = ponto(0.006, lado * (abre + pe * 0.5))
    g.fillStyle = css(FERRUGEM, 0.3 + sorteio(s, 60 + i * 2 + lado) * 0.15)
    g.beginPath()
    g.ellipse(fx + 0.008, fy + 0.012, 0.042, 0.03, 0, 0, Math.PI * 2)
    g.fill()
  }
  // A sombra curta do grampo no piso.
  g.save()
  g.translate(0.01, 0.013)
  encher(quad(-0.036, 0.036, -abre - pe, abre + pe), css(SOMBRA, 0.42))
  g.restore()
}

type Quadra = (a0: number, a1: number, l0: number, l1: number) => Ponto2[]

function pintarFitaEPes(
  g: CanvasRenderingContext2D,
  encher: (pontos: readonly Ponto2[], cor: string) => void,
  quad: Quadra,
  ponto: (ao: number, lado: number) => Ponto2,
  abre: number,
  pe: number,
): void {
  // Sem sombra da fita por cima dos cabos: ela escureceria a beira de cada
  // cabo no vão entre eles, e a folha cobra o contorno a partir de 0,15.
  // Os pés: chapas chatas no piso.
  for (const lado of [-1, 1]) {
    encher(quad(-0.036, 0.036, lado * abre, lado * (abre + pe)), css(FERRO_ESCURO))
    encher(quad(-0.029, 0.026, lado * (abre + 0.004), lado * (abre + pe - 0.007)), css(FERRO))
  }
  // A fita que passa por cima do feixe: a beira escura, o corpo e a luz no alto da curva.
  encher(quad(-0.031, 0.031, -abre - 0.004, abre + 0.004), css(FERRO_ESCURO))
  encher(quad(-0.023, 0.02, -abre + 0.004, abre - 0.004), css(FERRO))
  encher(quad(-0.023, -0.006, -abre * 0.72, abre * 0.72), css(FERRO_CLARO, 0.6))
  // Os parafusos: a cabeça escura com a luz em cima à esquerda.
  for (const lado of [-1, 1]) {
    const [px, py] = ponto(0, lado * (abre + pe * 0.52))
    g.fillStyle = css(FERRO_ESCURO)
    g.beginPath()
    g.ellipse(px, py, 0.018, 0.018 * ACHATA * 1.1, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = css(FERRO_CLARO, 0.85)
    g.beginPath()
    g.ellipse(px - 0.005, py - 0.004, 0.008, 0.008 * ACHATA * 1.1, 0, 0, Math.PI * 2)
    g.fill()
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const cabos = montarCabos(giro, semente)
  // A sombra de contato dos três, numa passada (não se somam onde se encostam).
  g.lineCap = 'butt'
  g.lineJoin = 'round'
  g.strokeStyle = css(SOMBRA, 0.42)
  g.lineWidth = GROSSURA * 1.05
  g.beginPath()
  for (const c of cabos) {
    g.moveTo(c.linha[0][0] + 0.011, c.linha[0][1] + 0.015)
    for (const p of c.linha.slice(1)) g.lineTo(p[0] + 0.011, p[1] + 0.015)
  }
  g.stroke()
  // Os dois grampos: um perto de uma ponta, o outro no meio do S ou perto da outra ponta.
  const primeiro = 0.12 + sorteio(semente, 23) * 0.08
  const segundoNoMeio = sorteio(semente, 24) < 0.5
  const segundo = segundoNoMeio ? 0.5 + sorteio(semente, 25) * 0.06 : 0.82 + sorteio(semente, 25) * 0.06
  const grampos = [primeiro, segundo]
  for (const [i, u] of grampos.entries()) pintarGrampo(g, cabos, u, semente, i, 'no-piso')
  // O descascado: um dos dois de fora, no vão entre os grampos.
  const qual = sorteio(semente, 20) < 0.5 ? 0 : 2
  const inicio = segundoNoMeio ? 0.63 + sorteio(semente, 21) * 0.05 : 0.3 + sorteio(semente, 21) * 0.3
  const fim = inicio + 0.09 + sorteio(semente, 22) * 0.05
  cabos.forEach((c, k) => {
    const gasto: [number, number][] = [
      [0, 0.18 + sorteio(semente, 30 + k) * 0.2],
      [0.42 + sorteio(semente, 33 + k) * 0.15, 0.7 + sorteio(semente, 36 + k) * 0.12],
      [0.86 + sorteio(semente, 39 + k) * 0.06, 1],
    ]
    if (k === qual) {
      pintarCapa(g, c, 0, inicio, gasto)
      pintarCapa(g, c, fim, 1, gasto)
      pintarCobre(g, c, inicio, fim, semente)
    } else {
      pintarCapa(g, c, 0, 1, gasto)
    }
  })
  for (const [i, u] of grampos.entries()) pintarGrampo(g, cabos, u, semente, i, 'por-cima')
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'cabos-no-chao',
  nome: 'Cabos no chão',
  tamanho: 22,
  sombra: 'nenhuma',
  desenhar,
  // No TRAÇO, o giro segue o rumo e um módulo começa onde o outro acaba (o comprido do módulo, medido no chão
  // achatado): o cabo sai comprido e emendado.
  traco: { espaco: COMPRIDO, rumo: true, achata: ACHATA },
}

export const paleta: readonly Rgb[] = [
  BORRACHA_ESCURA,
  BORRACHA,
  BORRACHA_CLARA,
  VINHO_ESCURO,
  VINHO,
  VINHO_CLARO,
  COBRE_ESCURO,
  COBRE,
  COBRE_CLARO,
  FERRO_ESCURO,
  FERRO,
  FERRO_CLARO,
  FERRUGEM,
  SOMBRA,
]
