import { css, misturar, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { ateAElipse, fundir, lerCampo, ondular, pintarFaixas, pintarLuas, segurarForca, sorteio, tracar, type Campo, type Ponto } from './_beiraMole'

/**
 * Mancha de ferrugem: a nódoa que come a chapa e quebra a repetição do piso. No
 * meio o metal já virou vinho-escuro; em volta há um halo alaranjado sujo, que
 * não acompanha a beira: ele escorre mais para um lado.
 *
 * O QUE A SEPARA DE SANGUE: a beira é esfarelada, não lisa; a cor entra aos
 * poucos, do halo para o miolo; o miolo é manchado, com casca clara que ainda
 * não caiu; e de 3 a 6 furos desiguais já vararam a chapa.
 *
 * O giro é o comprimento da nódoa. Os 8 desenhos têm feitios bem diferentes,
 * porque ela se repete muito na mesma sala. Rente ao chão: sem sombra.
 */

const FURO: Rgb = [31, 17, 19]
const FUNDO: Rgb = [53, 26, 28]
const BEIRA: Rgb = [100, 64, 67]
const HALO: Rgb = [116, 89, 70]
const QUEIMADO: Rgb = [132, 82, 60]
const CASCA: Rgb = [139, 98, 80]
const LABIO: Rgb = [164, 128, 108]

/** A nódoa nunca tapa a chapa de todo. */
const TETO_DA_FORCA = 0.55
const MEIO_Y = -0.1
const PASSO_DA_GRADE = 0.026
/** De onde o sorteio começa: escolhido olhando os 8 desenhos. Outros começos dão nódoa com cara de gente. */
const SORTE = 20
const CAIXA = [-0.73, -0.72, 0.73, 0.29] as const

interface Nodoa {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly giro: number
}

/** Uma nódoa grande e de 2 a 4 menores encostadas nela, ao longo do giro e para os lados. */
function montarNodoas(giro: number, s: number): Nodoa[] {
  const c = Math.cos(giro)
  const sn = Math.sin(giro)
  const por = (ao: number, lado: number): Ponto => ({ x: c * ao - sn * lado, y: MEIO_Y + (sn * ao + c * lado) * 0.72 })
  const grande = { ...por((sorteio(s, 1) - 0.5) * 0.2, 0), rx: 0.2 + sorteio(s, 2) * 0.1, ry: 0.13 + sorteio(s, 3) * 0.06, giro: giro + (sorteio(s, 4) - 0.5) * 0.9 }
  const menores = Array.from({ length: 2 + Math.floor(sorteio(s, 5) * 2.99) }, (_, k) => {
    const ponta = k % 2 === 0 ? 1 : -1
    const r = 0.06 + sorteio(s, 10 + k) * 0.09
    return { ...por(ponta * (0.2 + sorteio(s, 20 + k) * 0.2), (sorteio(s, 30 + k) - 0.5) * 0.36), rx: r * (1 + sorteio(s, 40 + k) * 0.6), ry: r, giro: giro + (sorteio(s, 50 + k) - 0.5) * 2 }
  })
  return [grande, ...menores]
}

/** A distância até a beira da nódoa, esfarelada em três tamanhos. */
function beiraDaNodoa(nodoas: readonly Nodoa[], s: number): Campo {
  return (x0, y0) => {
    const x = x0 + ondular(x0 * 4, y0 * 4, s + 3) * 0.07
    const y = y0 + ondular(x0 * 4 + 9, y0 * 4, s + 4) * 0.06
    let d = Infinity
    for (const n of nodoas) d = fundir(d, ateAElipse(x, y, n.x, n.y, n.rx, n.ry, n.giro), 0.05)
    const cerca = Math.max(0, Math.abs(x0) - 0.56) * 1.4 + Math.max(0, y0 - 0.13) * 1.6
    return d + ondular(x * 7, y * 7, s + 5) * 0.05 + ondular(x * 16, y * 16, s + 6) * 0.03 + ondular(x * 33, y * 33, s + 7) * 0.016 + cerca
  }
}

/** O halo, de fora para dentro: pardo e ralo na beira, queimado perto da nódoa. Segue a nódoa de longe, com um vento próprio. */
const FAIXAS_DO_HALO: readonly (readonly [nivel: number, cor: Rgb, alfa: number])[] = [
  [0.1, HALO, 0.06],
  [0.084, HALO, 0.08],
  [0.068, misturar(HALO, QUEIMADO, 0.4), 0.1],
  [0.052, misturar(HALO, QUEIMADO, 0.8), 0.12],
  [0.036, QUEIMADO, 0.14],
  [0.02, QUEIMADO, 0.15],
]

const FAIXAS_DA_NODOA: readonly (readonly [nivel: number, cor: Rgb, alfa: number])[] = [
  [0.012, misturar(HALO, BEIRA, 0.6), 0.22],
  [0, BEIRA, 0.3],
  [-0.014, misturar(BEIRA, FUNDO, 0.25), 0.34],
  [-0.032, misturar(BEIRA, FUNDO, 0.55), 0.4],
  [-0.055, misturar(BEIRA, FUNDO, 0.8), 0.46],
  [-0.085, FUNDO, 0.5],
]

/** Um furo na chapa: um buraco torto, com o fio de metal claro do lado de lá da luz. */
function furar(g: CanvasRenderingContext2D, p: Ponto, r: number, s: number, k: number): void {
  const giro = sorteio(s, 300 + k) * 3.14
  const beira: Ponto[] = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2
    const longe = r * (0.72 + sorteio(s, 310 + k * 9 + i) * 0.56)
    const [u, v] = [Math.cos(a) * longe * 1.35, Math.sin(a) * longe * 0.8]
    return { x: p.x + u * Math.cos(giro) - v * Math.sin(giro), y: p.y + u * Math.sin(giro) + v * Math.cos(giro) }
  })
  g.fillStyle = css(LABIO, 0.34)
  tracar(g, [beira], 0.005, 0.007)
  g.fill()
  g.fillStyle = css(FURO, 0.68)
  tracar(g, [beira])
  g.fill()
  pintarLuas(g, [beira], [{ dx: -0.005, dy: -0.006, cor: css(FUNDO, 0.34) }])
}

/** Onde a chapa já varou: pontos fundos da nódoa, desencontrados, sem nunca encostar um no outro. */
function acharFuros(campo: Campo, nodoas: readonly Nodoa[], s: number): { p: Ponto; r: number }[] {
  const quantos = 3 + Math.floor(sorteio(s, 200) * 3.99)
  const furos: { p: Ponto; r: number }[] = []
  for (let i = 0; i < 60 && furos.length < quantos; i += 1) {
    const n = nodoas[Math.floor(sorteio(s, 210 + i) ** 1.5 * nodoas.length)]
    const a = sorteio(s, 270 + i) * 6.28
    const longe = sorteio(s, 330 + i) * 0.8
    const p = { x: n.x + Math.cos(a) * n.rx * longe, y: n.y + Math.sin(a) * n.rx * longe * 0.8 }
    const r = 0.009 + sorteio(s, 390 + i) ** 2 * 0.02
    if (campo(p.x, p.y) < -r - 0.008 && furos.every((f) => Math.hypot(f.p.x - p.x, f.p.y - p.y) > (f.r + r) * 2.2)) furos.push({ p, r })
  }
  return furos
}

function desenhar(g: CanvasRenderingContext2D, giro: number, desenho: number): void {
  const semente = desenho + SORTE
  const nodoas = montarNodoas(giro, semente)
  const campo = beiraDaNodoa(nodoas, semente)
  const nodoa = lerCampo(campo, ...CAIXA, PASSO_DA_GRADE)
  const puxa = { x: (sorteio(semente, 6) - 0.5) * 0.09, y: sorteio(semente, 7) * 0.05 }
  const halo = lerCampo((x, y) => campo(x - puxa.x, y - puxa.y) * 0.7 + ondular(x * 5, y * 5, semente + 11) * 0.04 + ondular(x * 25, y * 25, semente + 12) * 0.018, ...CAIXA, 0.032)
  for (const [nivel, cor, alfa] of FAIXAS_DO_HALO) pintarFaixas(g, halo, (a) => css(cor, a), [[nivel, alfa]])
  for (const [nivel, cor, alfa] of FAIXAS_DA_NODOA) pintarFaixas(g, nodoa, (a) => css(cor, a), [[nivel, alfa]])
  // A casca que ainda não caiu, e o fundo que já apodreceu: manchas miúdas, só dentro da nódoa.
  g.globalCompositeOperation = 'source-atop'
  const grao = (x: number, y: number): number => ondular(x * 9, y * 9, semente + 20) + ondular(x * 21, y * 21, semente + 21) * 0.6
  const dentro = (x: number, y: number): number => campo(x, y) * 12 - 0.1
  const casca = lerCampo((x, y) => Math.max(0.42 - grao(x, y), dentro(x, y)), ...CAIXA, 0.03)
  pintarFaixas(g, casca, (alfa) => css(CASCA, alfa), [
    [0, 0.14],
    [-0.14, 0.18],
    [-0.3, 0.2],
  ])
  const podre = lerCampo((x, y) => Math.max(0.4 + grao(x, y), dentro(x, y)), ...CAIXA, 0.03)
  pintarFaixas(g, podre, (alfa) => css(FUNDO, alfa), [
    [0, 0.2],
    [-0.16, 0.24],
  ])
  segurarForca(g, TETO_DA_FORCA)
  acharFuros(campo, nodoas, semente).forEach((f, k) => furar(g, f.p, f.r, semente, k))
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'mancha-de-ferrugem',
  nome: 'Mancha de ferrugem',
  tamanho: 20,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [FURO, FUNDO, BEIRA, HALO, QUEIMADO, CASCA, LABIO]
