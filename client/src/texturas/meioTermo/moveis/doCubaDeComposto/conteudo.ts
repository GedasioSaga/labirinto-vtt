/**
 * O QUE SE VÊ DENTRO DA CUBA (14/12/2026): o líquido roxo fosco com as quatro ilhas de espuma, a espiral lenta da mistura
 * e seis bolhas (cheia e transbordando), ou o fundo seco com a crosta de cristais e o ralo (vazia). Na 3/4 também a parede
 * de dentro, do lado de trás, entre a borda e o que está no fundo. A luz vem de cima à esquerda: a borda, o braço e a
 * caixa do meio fazem sombra no que está embaixo deles.
 */
import { hash, type Rgb } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import { ruido } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { limitar } from '../doCorpoEmPe/chapaEmPe'
import {
  ALTURA,
  ALTURA_DO_BRACO,
  aoSegmento,
  CROSTA,
  ESPUMA,
  ESPUMA_FUNDA,
  MEIA_PA,
  NIVEL,
  noObjeto,
  PAS,
  RAIO_DE_DENTRO,
  RAIO_DO_BRACO,
  RALO,
  ROXO_FUNDO,
  ROXO_MEIO,
  rumoDoBraco,
  TRANSBORDOS,
  type Cuba,
} from './obra'

const ESPIRAL: Rgb = [0x72, 0x55, 0x8a]
/** O fio claro da espiral da mistura e o rastro escuro que ele puxa por dentro. */
const FIO_DA_ESPIRAL: Rgb = [0x8e, 0x7b, 0x9e]
/** A película parada por cima do líquido: é ela que tira o brilho de tinta e deixa o roxo fosco. */
const PELICULA: Rgb = [0x4c, 0x42, 0x55]
const BRILHO: Rgb = [0xc4, 0xb2, 0xcc]
const CRISTAL_ESCURO: Rgb = [0x58, 0x40, 0x70]
const CRISTAL: Rgb = [0x84, 0x6a, 0x9c]
const CRISTAL_CLARO: Rgb = [0xa4, 0x90, 0xb8]
const FURO: Rgb = [0x34, 0x2e, 0x3a]
/** O pé e o alto da caixa do meio, que também faz sombra. */
const BAIXO_DO_CUBO = 61
const ALTO_DO_CUBO = 83

/**
 * Uma ilha de espuma, em px do objeto. Rodada 4 (15/12): as ilhas eram ovais iguais, só de tamanho diferente, com a mesma
 * beira serrilhada de carimbo, e na mesa liam como adesivos. Agora cada uma tem o seu feitio: o comprimento e a largura,
 * quanto curva (a alongada segue a volta da espiral), quanto afina para uma ponta e os seus lóbulos; e a beira se desfaz
 * no líquido em vez de ser recortada.
 */
interface Ilha {
  readonly x: number
  readonly y: number
  /** O rumo do comprimento (radianos, na planta do objeto). */
  readonly rumo: number
  /** O meio comprimento e a meia largura (px). */
  readonly a: number
  readonly b: number
  /** Quanto o comprimento curva para o lado da largura (1 / (2 x raio da curva)): positivo curva para o meio da cuba. */
  readonly curva: number
  /** Quanto ela afina para a ponta da frente do comprimento e engorda na de trás (0 = igual). */
  readonly afina: number
  /** O tamanho dos lóbulos (fração do raio, de ponta a ponta) e a semente do feitio deles. */
  readonly lobos: number
  readonly semente: number
}

/** A ilha encostada na parede no ângulo do transbordo (o mesmo de `noLugar` da ferragem), deitada ao longo da parede. */
function naParede(ang: number, longe: number, feitio: Pick<Ilha, 'a' | 'b' | 'afina' | 'lobos' | 'semente'>): Ilha {
  return { x: Math.sin(ang) * longe, y: Math.cos(ang) * longe, rumo: Math.PI - ang, curva: 1 / (2 * longe), ...feitio }
}

/** A alongada: rente à ponta de fora da espiral, curvando com ela (raio ~44 px) e afinando no rabo. Igual nas duas versões. */
const ALONGADA: Ilha = { x: 5.7, y: 43.6, rumo: 3.01, a: 21, b: 6.4, curva: 0.0114, afina: 0.45, lobos: 0.16, semente: 2 }

/**
 * As quatro ilhas da cuba cheia, fora do caminho do braço e das pás: a grande (~0,9 casa) atrás à esquerda, deitada ao
 * longo da volta; a alongada; e duas menores, uma em feijão (curva forte) e outra em caroço de pontas.
 */
const ILHAS_DA_CHEIA: readonly Ilha[] = [
  { x: -16, y: -60, rumo: -0.26, a: 26.5, b: 16.5, curva: 0.007, afina: 0.1, lobos: 0.34, semente: 1 },
  ALONGADA,
  { x: -60, y: 20, rumo: -1.89, a: 8.6, b: 6.4, curva: 0.03, afina: 0, lobos: 0.36, semente: 3 },
  { x: 60, y: -22, rumo: 1.22, a: 6.6, b: 5.2, curva: 0, afina: 0.2, lobos: 0.42, semente: 4 },
]

/**
 * Na que transborda, três das quatro ilhas foram empurradas até a parede, cada uma no ângulo de um transbordo
 * (`TRANSBORDOS`): é a espuma delas que passa da borda (`linguasDeEspuma`). As duas menores cresceram para ter a largura do
 * lençol que sai delas.
 */
const [GRANDE, DIREITA, ESQUERDA] = TRANSBORDOS
const ILHAS_QUE_TRANSBORDAM: readonly Ilha[] = [
  naParede(GRANDE.ang, 75, { a: 26.5, b: 16.5, afina: 0.1, lobos: 0.34, semente: 1 }),
  ALONGADA,
  naParede(ESQUERDA.ang, 79, { a: 13, b: 10, afina: 0, lobos: 0.36, semente: 3 }),
  naParede(DIREITA.ang, 79, { a: 12, b: 10, afina: 0.2, lobos: 0.4, semente: 4 }),
]

/** O tom de sombra da espuma, embaixo à direita de cada ilha (#7d6a8c). */
const SOMBRA_DA_ESPUMA: Rgb = [0x7d, 0x6a, 0x8c]
/** A espiral da mistura em volta do eixo: volta e meia, de 12 a 37 px do eixo (cerca de 1,3 casa de largura). */
const ESPIRAL_DE = 12
const ESPIRAL_ATE = 37
const VOLTAS_DA_ESPIRAL = 1.5
const BOLHAS = [
  { x: -6, y: -30, r: 4.4 },
  { x: 14, y: 24, r: 2.6 },
  { x: -62, y: -8, r: 3.4 },
  { x: 46, y: -6, r: 5.2 },
  { x: -30, y: 64, r: 2.2 },
  { x: 22, y: -66, r: 3 },
] as const

interface Roda {
  readonly x: number
  readonly y: number
  readonly r: number
}

/** A ilha já girada para a planta da tela, com o rumo em cosseno e seno e a caixa (no rumo dela) fora da qual não há espuma. */
interface IlhaNaTela extends Ilha {
  readonly cos: number
  readonly sen: number
  /** Meia caixa ao longo e de través (px), já com os lóbulos, a beira mole e a folga das amostras vizinhas. */
  readonly caixaAo: number
  readonly caixaDeTraves: number
  /** A fase dos lóbulos de três pontas, em cosseno e seno (da semente). */
  readonly faseCos: number
  readonly faseSen: number
}

/** O que mora na superfície, já girado para a planta da tela (px do protótipo). */
interface Mapa {
  readonly ilhas: readonly IlhaNaTela[]
  readonly bolhas: readonly Roda[]
  readonly pas: readonly (readonly [Ponto, Ponto])[]
  readonly braco: readonly [Ponto, Ponto]
  readonly ralo: Ponto
}

function mapaNaTela(q: Cuba): Mapa {
  const girar = (r: Roda, cresce: number): Roda => {
    const [x, y] = naTela(q.quartos, r.x, r.y)
    return { x, y, r: r.r * cresce }
  }
  const { u, w } = rumoDoBraco(q.quartos)
  const ponta = 101
  const ilhaNaTela = (i: Ilha): IlhaNaTela => {
    const [x, y] = naTela(q.quartos, i.x, i.y)
    const rumo = i.rumo + (q.quartos * Math.PI) / 2
    const folga = BEIRA_MOLE.fora + DESFAZ / 2 + FOLGA_DAS_AMOSTRAS + 0.5
    const cresce = 1 + i.lobos / 2
    return {
      ...i,
      x,
      y,
      cos: Math.cos(rumo),
      sen: Math.sin(rumo),
      faseCos: Math.cos(i.semente * 1.7),
      faseSen: Math.sin(i.semente * 1.7),
      caixaAo: i.a * cresce + folga,
      // De través a caixa é medida depois de desentortar a curva, como em `beiraDaIlha`.
      caixaDeTraves: i.b * (1 + i.afina) * cresce + folga,
    }
  }
  return {
    ilhas: (q.versao === 'transbordando' ? ILHAS_QUE_TRANSBORDAM : ILHAS_DA_CHEIA).map(ilhaNaTela),
    bolhas: BOLHAS.map((b) => girar(b, 1)),
    // As pás ficam no plano do braço, embaixo dele: a gola de espuma corre ao longo dele.
    pas: PAS.map((t): readonly [Ponto, Ponto] => [
      [u[0] * (t - MEIA_PA) + w[0] * 2, u[1] * (t - MEIA_PA) + w[1] * 2],
      [u[0] * (t + MEIA_PA) + w[0] * 2, u[1] * (t + MEIA_PA) + w[1] * 2],
    ]),
    braco: [
      [-u[0] * ponta, -u[1] * ponta],
      [u[0] * ponta, u[1] * ponta],
    ],
    ralo: naTela(q.quartos, RALO.x, RALO.y),
  }
}

function misturar(s: Float32Array, a: Rgb, b: Rgb, t: number): void {
  for (let c = 0; c < 3; c += 1) s[c] = a[c] + (b[c] - a[c]) * t
}

/**
 * A beira da ilha se desfaz no líquido: a espuma vai sumindo de `BEIRA_MOLE.dentro` até `BEIRA_MOLE.fora` (px da beira),
 * e um ruído de manchas (`DESFAZ`, de ponta a ponta) come essa faixa aos pedaços, para ela não ler como recorte.
 */
const BEIRA_MOLE = { dentro: -5, fora: 2 } as const
const DESFAZ = 2.4

/**
 * A distância (px, negativa dentro) da beira da ilha: o ponto vai para o rumo da ilha, a curva é desentortada, a largura
 * afina para a ponta da frente, e a distância é medida no raio da elipse naquela direção (assim as pontas finas não
 * esticam a beira mole). Os lóbulos são um ruído no ângulo, cada ilha com a sua semente.
 */
function beiraDaIlha(ilha: IlhaNaTela, x: number, y: number, desfeita: boolean): number {
  const [dx, dy] = [x - ilha.x, y - ilha.y]
  const ao = dx * ilha.cos + dy * ilha.sen
  if (ao > ilha.caixaAo || ao < -ilha.caixaAo) return 1e3
  const traves = -dx * ilha.sen + dy * ilha.cos - ilha.curva * ao * ao
  if (traves > ilha.caixaDeTraves || traves < -ilha.caixaDeTraves) return 1e3
  const b = ilha.b * (1 - (ilha.afina * limitar(ao / ilha.a, -1, 1)))
  const [na, nb] = [ao / ilha.a, traves / b]
  const n = Math.hypot(na, nb)
  const raio = n > 1e-4 ? Math.hypot(ao, traves) / n : b
  // O ângulo sai da própria divisão (sem atan2, cosseno e seno): o lóbulo largo é ruído, o de três pontas é a conta do
  // seno triplo, com a fase da semente. Uma conta de ruído a menos por ponto, para a espuma não pesar mais que a de antes.
  const [ca, sa, sm] = n > 1e-4 ? [na / n, nb / n, ilha.semente] : [1, 0, ilha.semente]
  const tres = (3 * sa - 4 * sa * sa * sa) * ilha.faseCos + (4 * ca * ca * ca - 3 * ca) * ilha.faseSen
  const lobo = ilha.lobos * (0.7 * ruido(ca * 1.3 + sm * 5.1, sa * 1.3 - sm * 2.7) + 0.15 * tres)
  // As amostras vizinhas (as sombras) dispensam o ruído que desfaz a beira: mudaria pouco nelas e custaria uma conta.
  const desfaz = desfeita ? DESFAZ * ruido(x * 0.36 + sm * 3.3, y * 0.36 - sm * 1.7) : 0
  return (n - 1 - lobo) * raio + desfaz
}

/**
 * Quanta espuma há num ponto da superfície (0 a 1): a ilha mais cheia ali, com a beira mole e desfeita (só no próprio
 * ponto; nas amostras das sombras, `desfeita` falso). Nada de floco solto: os flocos liam como bolinhas.
 */
function espumaEm(m: Mapa, x: number, y: number, desfeita = true): number {
  let e = 0
  for (let i = 0; i < m.ilhas.length; i += 1) {
    const beira = beiraDaIlha(m.ilhas[i], x, y, desfeita)
    if (beira < BEIRA_MOLE.fora) e = Math.max(e, degrau(BEIRA_MOLE.fora, BEIRA_MOLE.dentro, beira))
  }
  for (const [a, b] of m.pas) {
    const d = aoSegmento(x, y, a, b)
    if (d > 8) continue
    e = Math.max(e, degrau(4.2, 3.2, d + 1.6 * ruido(x * 0.2 + 3, y * 0.2 - 8)) * 0.9)
  }
  return e
}

/**
 * Quanto as amostras vizinhas da espuma saem do ponto: a sombra que ela joga (2,2 e 1,8 px) e a dela mesma (o mesmo, para
 * o outro lado), com folga. Longe de todas as ilhas e das pás por mais que isto, as contas de `espumaEm` dão 0.
 */
const FOLGA_DAS_AMOSTRAS = 2.9

/** O ponto está longe de toda espuma, a ponto de nenhuma das amostras dele achar espuma? (A conta do miolo, 15/12/2026.) */
function longeDaEspuma(m: Mapa, x: number, y: number): boolean {
  for (let i = 0; i < m.ilhas.length; i += 1) {
    const ilha = m.ilhas[i]
    const [dx, dy] = [x - ilha.x, y - ilha.y]
    const ao = dx * ilha.cos + dy * ilha.sen
    if (ao > ilha.caixaAo || ao < -ilha.caixaAo) continue
    const traves = -dx * ilha.sen + dy * ilha.cos - ilha.curva * ao * ao
    if (traves <= ilha.caixaDeTraves && traves >= -ilha.caixaDeTraves) return false
  }
  for (const [a, b] of m.pas) if (aoSegmento(x, y, a, b) <= 8 + FOLGA_DAS_AMOSTRAS) return false
  return true
}

/**
 * O ponto está tão no fundo de uma ilha que ele e as amostras vizinhas (até 2,84 px) dão espuma cheia? Conta com o pior
 * lóbulo (meio `lobos` para dentro), o pior pedaço desfeito (meio `DESFAZ`) e uma folga para a amostra andar (a curva e o
 * afinar mexem pouco nela). Aí a conta inteira dá 1 e a beira não pinta.
 */
function noFundoDaEspuma(m: Mapa, x: number, y: number): boolean {
  for (let i = 0; i < m.ilhas.length; i += 1) {
    const ilha = m.ilhas[i]
    const [dx, dy] = [x - ilha.x, y - ilha.y]
    const ao = dx * ilha.cos + dy * ilha.sen
    if (ao > ilha.a || ao < -ilha.a) continue
    const traves = -dx * ilha.sen + dy * ilha.cos - ilha.curva * ao * ao
    const b = ilha.b * (1 - ilha.afina * (ao / ilha.a))
    const n = Math.hypot(ao / ilha.a, traves / b)
    if (n >= 1) continue
    const raio = n > 1e-4 ? Math.hypot(ao, traves) / n : b
    if ((n - 1 + ilha.lobos / 2) * raio + DESFAZ / 2 + 2.84 * 1.5 + 1 <= BEIRA_MOLE.dentro) return true
  }
  return false
}

/** A espuma fosca: clara em cima à esquerda, um degrau mais funda embaixo à direita, com um grão miúdo (não é tinta lisa). */
export function pintarEspuma(s: Float32Array, x: number, y: number, quanto: number): void {
  const veio = ruido(x * 0.045 + 2, y * 0.045) * 0.5
  const grao = ruido(x * 0.55 + 9, y * 0.55 - 4) * 0.13
  const t = limitar(0.78 + veio * 0.3 + grao - 0.004 * (x + y), 0.4, 1)
  for (let c = 0; c < 3; c += 1) {
    const cor = ESPUMA_FUNDA[c] + (ESPUMA[c] - ESPUMA_FUNDA[c]) * t
    s[c] += (cor - s[c]) * quanto
  }
}

/**
 * A espuma de uma ilha (ou do transbordo que sai dela, `linguasDeEspuma`), com `e` (0 a 1) = quanto dela há no ponto e
 * `falta` (0 a 1) = quanto falta espuma logo adiante, embaixo à direita (a sombra dela mesma). O miolo é a placa fosca
 * (#9b86a8); a beira escurece até o roxo do meio (#5b3a72) e assim se desfaz no líquido, sem fio recortado em volta.
 */
export function pintarIlha(s: Float32Array, x: number, y: number, e: number, falta: number): void {
  if (e >= 1 && falta <= 0) {
    pintarEspuma(s, x, y, 1)
    return
  }
  // Na metade de fora da beira mole fica o roxo do meio; a placa só sobe na metade de dentro.
  puxar(s, ROXO_MEIO, Math.min(1, e * 2) * 0.9)
  pintarEspuma(s, x, y, degrau(0.45, 1, e))
  puxar(s, SOMBRA_DA_ESPUMA, 0.7 * e * falta)
}

/** O lado da grade das bolhinhas da beira, em px: uma bolha no máximo por quadrado, nem todo quadrado tem. */
const LADO_DAS_BOLHINHAS = 3.4

/**
 * As bolhinhas da beira da espuma: só na faixa em que a espuma some no líquido, cada uma do seu tamanho (0,5 a 1,2 px),
 * torta no quadrado, com o aro claro e o miolo fundo. É o que faz a beira ler como espuma, e não como recorte.
 */
function bolhinhasDaBeira(s: Float32Array, x: number, y: number, e: number): void {
  const faixa = degrau(0.03, 0.22, e) * degrau(0.97, 0.62, e)
  if (faixa <= 0) return
  const gx = Math.floor(x / LADO_DAS_BOLHINHAS)
  const gy = Math.floor(y / LADO_DAS_BOLHINHAS)
  // Rodada 4: com a beira mole mais larga, menos quadrados têm bolha (0,45 em vez de 0,62), para não virar um pontilhado em volta.
  if (hash(gx, gy, 7201) > 0.45) return
  const r = 0.5 + 0.7 * hash(gx, gy, 7202)
  const solta = LADO_DAS_BOLHINHAS / 2 - r
  const cx = (gx + 0.5) * LADO_DAS_BOLHINHAS + (hash(gx, gy, 7203) - 0.5) * 2 * solta
  const cy = (gy + 0.5) * LADO_DAS_BOLHINHAS + (hash(gx, gy, 7204) - 0.5) * 2 * solta
  const d = Math.hypot(x - cx, y - cy) / r
  if (d >= 1.15) return
  puxar(s, ESPUMA, 0.7 * faixa * degrau(0.45, 0.85, d) * degrau(1.15, 0.95, d))
  puxar(s, ROXO_FUNDO, 0.3 * faixa * degrau(0.6, 0.2, d))
}

/** O fio da espiral num ponto (0 a 1): a distância ao braço mais perto, afinando nas duas pontas. */
function naEspiral(x: number, y: number, giro: number): number {
  // Fora do anel da espiral sem a raiz: a mesma resposta (0), com folga na beira.
  const r2 = x * x + y * y
  if (r2 > (ESPIRAL_ATE + 4.01) ** 2 || r2 < (ESPIRAL_DE - 4.01) ** 2) return 0
  const rho = Math.hypot(x, y)
  if (rho < ESPIRAL_DE - 4 || rho > ESPIRAL_ATE + 4) return 0
  const passo = (ESPIRAL_ATE - ESPIRAL_DE) / (VOLTAS_DA_ESPIRAL * 2 * Math.PI)
  const fim = VOLTAS_DA_ESPIRAL * 2 * Math.PI
  let a = Math.atan2(y, x) - giro
  a -= Math.floor(a / (2 * Math.PI)) * 2 * Math.PI
  let fio = 0
  for (let volta = 0; volta < 2; volta += 1) {
    const ang = a + volta * 2 * Math.PI
    if (ang > fim) break
    const r = ESPIRAL_DE + passo * ang
    // Grosso no meio da volta, fino nas pontas: a tinta que a pá arrasta e solta.
    // Fina e apagada perto do eixo, grossa e clara na ponta de fora, que acaba em bico: lê como redemoinho, não como anel.
    const anda = ang / fim
    const grosso = 0.7 + 2.6 * anda * (1 - 0.75 * degrau(0.86, 1, anda))
    fio = Math.max(fio, degrau(grosso + 0.8, grosso - 0.8, Math.abs(rho - r)) * (0.35 + 0.65 * anda))
  }
  return fio
}

/** O líquido fosco num ponto (x, y) da superfície, na planta da tela. */
function superficie(s: Float32Array, q: Cuba, m: Mapa, x: number, y: number): void {
  const rho = Math.hypot(x, y)
  // O corpo é o fundo; o meio sobe só em manchas largas e moles.
  misturar(s, ROXO_FUNDO, ROXO_MEIO, limitar(0.55 + 0.3 * ruido(x * 0.016 + 3.1, y * 0.016 - 1.7) - 0.0022 * (x + y), 0.2, 0.85))
  puxar(s, PELICULA, 0.14)
  // A espiral da mistura em volta do eixo: o fio claro e, logo por dentro, o rastro mais fundo que ele puxa.
  const giro = q.quartos * (Math.PI / 2)
  puxar(s, ROXO_FUNDO, 0.5 * naEspiral(x * 1.08, y * 1.08, giro))
  puxar(s, FIO_DA_ESPIRAL, 0.62 * naEspiral(x, y, giro))
  // Encostado na parede o líquido escurece.
  puxar(s, ROXO_FUNDO, 0.6 * degrau(RAIO_DE_DENTRO - 10, RAIO_DE_DENTRO - 1, rho))
  // A espuma: a sombra que ela joga no líquido, embaixo à direita, e a placa, que escurece e se desfaz na beira. São três
  // contas de `espumaEm` na beira (antes cinco: o fio recortado em volta pedia mais duas).
  const semEspuma = longeDaEspuma(m, x, y)
  const cheia = !semEspuma && noFundoDaEspuma(m, x, y)
  const e = semEspuma ? 0 : cheia ? 1 : espumaEm(m, x, y)
  if (e < 0.98 && !semEspuma) puxar(s, ROXO_FUNDO, 0.45 * espumaEm(m, x - 2.2, y - 1.8, false) * (1 - e))
  if (cheia) pintarEspuma(s, x, y, 1)
  else if (e > 0) {
    // A sombra da própria espuma, embaixo à direita: onde logo adiante (para baixo e à direita) já não há espuma.
    pintarIlha(s, x, y, e, 1 - espumaEm(m, x + 2.2, y + 1.8, false))
    bolhinhasDaBeira(s, x, y, e)
  }
  // As bolhas: a covinha escura em volta, a cúpula um pouco mais clara, a beira fina e um ponto de luz. Por cima da
  // espuma não há bolha (uma cúpula roxa no meio da placa lia como furo).
  for (let i = 0; i < m.bolhas.length && e < 0.5; i += 1) {
    const b = m.bolhas[i]
    const [bx, by] = [x - b.x, y - b.y]
    if (bx * bx + by * by > (1.31 * b.r) ** 2) continue
    const d = Math.hypot(bx, by) / b.r
    if (d > 1.3) continue
    puxar(s, ROXO_FUNDO, 0.5 * degrau(1.3, 1.02, d) * degrau(0.96, 1.04, d))
    if (d >= 1) continue
    puxar(s, ESPIRAL, 0.45)
    puxar(s, BRILHO, 0.5 * Math.max(0, 1 - Math.abs(d - 0.86) / 0.14))
    const ponto = Math.hypot((x - b.x) / b.r + 0.36, (y - b.y) / b.r + 0.36)
    puxar(s, BRILHO, 0.85 * Math.max(0, 1 - ponto / 0.3))
  }
}

/** Cristais roxos de crosta: facetas claras do lado da luz, cada cristal no seu tom; `quanto` = a mancha que os junta. */
function cristais(s: Float32Array, x: number, y: number, quanto: number): void {
  const LADO = 8.5
  const gx = Math.floor(x / LADO)
  const gy = Math.floor(y / LADO)
  let d1 = 1e9
  let d2 = 1e9
  let cx = 0
  let cy = 0
  let id = 0
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const px = (gx + i + 0.12 + 0.76 * hash(gx + i, gy + j, 7101)) * LADO
      const py = (gy + j + 0.12 + 0.76 * hash(gx + i, gy + j, 7102)) * LADO
      const d = (x - px) ** 2 + (y - py) ** 2
      if (d < d1) {
        d2 = d1
        d1 = d
        cx = px
        cy = py
        id = hash(gx + i, gy + j, 7103)
      } else if (d < d2) d2 = d
    }
  }
  // Nem todo cristal da mancha nasceu: a beira dela fica dentada, cristal por cristal.
  if (id > quanto * 1.15) return
  const r = Math.sqrt(d1) + 1e-3
  const face = -(0.62 * (x - cx) + 0.48 * (y - cy)) / r
  const tom = limitar(0.42 + 0.42 * face + 0.32 * (id - 0.5), 0, 1)
  if (tom < 0.5) misturar(s, CRISTAL_ESCURO, CRISTAL, tom * 2)
  else misturar(s, CRISTAL, CRISTAL_CLARO, (tom - 0.5) * 2)
  puxar(s, CRISTAL_ESCURO, 0.35 * degrau(1.2, 0.2, Math.sqrt(d2) - Math.sqrt(d1)))
}

/** O ralo: um buraco quase preto com a grade em cruz e um aro de metal claro. (x, y) na planta da tela. */
function ralo(s: Float32Array, q: Cuba, m: Mapa, x: number, y: number): void {
  const dx = x - m.ralo[0]
  const dy = y - m.ralo[1]
  const d = Math.hypot(dx, dy)
  if (d > RALO.r + 2) return
  const deLado = -(dx * 0.62 + dy * 0.48) / Math.max(d, 1e-3)
  if (d > RALO.r - 3.2) {
    pintarTom(q.ferro, 0.62 + 0.3 * deLado, s)
    puxar(s, CRISTAL_ESCURO, 0.4 * degrau(RALO.r, RALO.r + 2, d))
    return
  }
  for (let c = 0; c < 3; c += 1) s[c] = FURO[c]
  if (Math.min(Math.abs(dx), Math.abs(dy)) < 1.5 || Math.abs(d - 5.6) < 1.2) pintarTom(q.ferro, 0.3 + 0.25 * deLado, s)
}

/** O fundo seco da cuba vazia, num ponto (x, y) da planta da tela. */
function fundoSeco(s: Float32Array, q: Cuba, m: Mapa, x: number, y: number): void {
  const [ox, oy] = noObjeto(q.quartos, x, y)
  const rho = Math.hypot(x, y)
  pintarTom(q.ferro, 0.12 + 0.2 * ruido(ox * 0.04, oy * 0.04), s)
  // A película seca que o líquido deixou, em manchas.
  puxar(s, CROSTA, 0.3 * degrau(-0.2, 0.3, ruido(ox * 0.026 + 4, oy * 0.026)))
  // A crosta de cristais: na volta da parede e em ilhas pelo fundo.
  const naParede = degrau(RAIO_DE_DENTRO - 24, RAIO_DE_DENTRO - 9, rho) * degrau(-0.2, 0.15, ruido(ox * 0.03, oy * 0.03 + 11))
  const quanto = Math.max(naParede, degrau(0.12, 0.3, ruido(ox * 0.032 + 6, oy * 0.032 - 2)))
  if (quanto > 0.02) cristais(s, ox, oy, quanto)
  ralo(s, q, m, x, y)
  clarear(s, 1 - 0.45 * degrau(RAIO_DE_DENTRO - 12, RAIO_DE_DENTRO, rho))
  assentar(s)
}

/** A parede de dentro, do lado de trás (só na 3/4): `x` na planta da tela e a altura `z`. */
function paredeDeDentro(s: Float32Array, q: Cuba, x: number, z: number, nivel: number): void {
  const lado = limitar(x / RAIO_DE_DENTRO, -1, 1)
  const fundo = Math.sqrt(1 - lado * lado)
  // A pele de dentro olha para o meio: a da direita pega o sol que entra por cima à esquerda.
  const direta = 0.62 * lado - 0.48 * fundo + 0.3
  pintarTom(q.ferro, direta, s)
  clarear(s, (0.62 + (0.38 * z) / ALTURA) * (1 - 0.35 * degrau(ALTURA - 6, ALTURA - 1, z)))
  const ang = Math.asin(lado) * RAIO_DE_DENTRO
  enferrujar(s, 0.35 * degrau(0.05, 0.3, ruido(ang * 0.21, 3.3)) * degrau(-0.3, 0.2, ruido(ang * 0.05, z * 0.045)), 0.3, direta)
  if (q.versao === 'vazia') {
    // A marca de até onde o líquido chegava, em crosta, e os cristais grudados no pé da parede.
    const marca = NIVEL.cheia - 3 + 2.2 * ruido(ang * 0.08, 1.7)
    puxar(s, CROSTA, 0.6 * degrau(4.5, 1.5, Math.abs(z - marca)) * degrau(-0.35, 0.1, ruido(ang * 0.11, 6)))
    const pe = 15 + 7 * ruido(ang * 0.06, 2.2)
    if (z < pe) cristais(s, ang, z * 1.4, degrau(pe, pe - 4, z) * degrau(-0.15, 0.2, ruido(ang * 0.05, 3)))
  } else {
    puxar(s, ROXO_FUNDO, 0.55 * degrau(5, 0.5, z - nivel))
  }
  assentar(s)
}

/** Quanto um ponto da superfície (ou do fundo) está na sombra da borda, do braço e da caixa do meio. */
function sombraNoFundo(m: Mapa, x: number, y: number, nivel: number): number {
  // Quanto mais funda a superfície, mais longe a sombra cai e mais ela se espalha.
  const h = ALTURA - nivel + 1.5
  const espalha = 2 + h * 0.06
  const borda = degrau(RAIO_DE_DENTRO - espalha, RAIO_DE_DENTRO + espalha, Math.hypot(x - h, y - h * 0.774))
  const hb = ALTURA_DO_BRACO - nivel
  const braco = degrau(RAIO_DO_BRACO + espalha, RAIO_DO_BRACO - 1, aoSegmento(x - hb, y - hb * 0.774, m.braco[0], m.braco[1]))
  const [h0, h1] = [Math.max(0, BAIXO_DO_CUBO - nivel), Math.max(0, ALTO_DO_CUBO - nivel)]
  let cubo = degrau(12.6 + espalha, 11, aoSegmento(x, y, [h0, h0 * 0.774], [h1, h1 * 0.774]))
  // Com a cuba vazia, o eixo que desce da caixa também risca o fundo.
  if (h0 > 20) cubo = Math.max(cubo, degrau(3.2 + espalha, 2.6, aoSegmento(x, y, [18, 18 * 0.774], [h0, h0 * 0.774])))
  return Math.max(borda, braco * 0.8, cubo * 0.8)
}

/** O miolo da cuba, dentro da borda: o líquido (ou o fundo seco) e, na 3/4, a parede de dentro. */
export function interior(q: Cuba, olhar: Olhar): PecaNaVista {
  const { k, versao } = q
  const nivel = NIVEL[versao]
  const m = mapaNaTela(q)
  const R = RAIO_DE_DENTRO
  return {
    forma: elipse(0, -olhar * ALTURA * k, R * k, R * k),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.24,
      metal: 0,
      semente: 67100,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = X / k
        let y = Y / k
        if (olhar === 1) {
          const meia = Math.sqrt(Math.max(0, R * R - x * x))
          const z = -y - meia
          if (z > nivel) {
            paredeDeDentro(s, q, x, z, nivel)
            s[3] = 0
            return
          }
          y += nivel
        }
        if (versao === 'vazia') fundoSeco(s, q, m, x, y)
        else superficie(s, q, m, x, y)
        const sombra = sombraNoFundo(m, x, y, nivel)
        if (versao === 'vazia') clarear(s, 1 - 0.42 * sombra)
        else puxar(s, ROXO_FUNDO, 0.7 * sombra)
        // A cor já sai pronta: a luz do material não clareia o líquido.
        s[3] = 0
      },
    },
  }
}
