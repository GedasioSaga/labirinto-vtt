/**
 * BARCO COMPRIDO COM VELA de cima (22/12/2026, item 16 do goal; Porto e navio, variante do bote): o barco de um mastro que
 * leva o grupo de uma ilha à outra. Serve em mar, rio e lago, e encostado no cais.
 *
 * COMO LÊ A 25%: um casco em ponta de borda clara, cortado no meio por uma barra creme em gomos que passa da borda dos dois
 * lados, com o disco do mastro encostado nela. A barra é a vela enrolada na verga: sem ela a peça é o bote, maior.
 *
 * O CASCO é o do bote, mais fino: popa estreita, boca antes do meio, proa de ombro cheio. Por dentro ele tem três planos, e
 * é o degrau de tom entre eles que faz a casca parecer funda: a borda clara, o costado (escuro no lado da luz, claro no
 * outro) e o assoalho deitado, com a sombra da borda por cima. As cavernas aparecem só no costado: de través no fundo, elas
 * liam como escada.
 *
 * A VERGA fica alta: a sombra dela cai solta, dentro do barco e na água, na mesma medida (`sombraNoQueEstaEmbaixo`).
 * Colada nela, a verga lia como uma tábua atravessada na borda.
 *
 * As versões (`versoes/barcoComVelaVersoes.ts`) usam o mesmo casco, com outro aparelho ou com carga.
 */
import { hash, passoSuave } from '../../ruido'
import { capsula, elipse, type Forma, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixoteFechado, levada, madeiraCrua, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import { curvaPor, degrauDoPlano, deitadoNaPegada, dentro, ESCURO_DO_MAR, levarPonto, limitar, liso, paraSombra, pintarNoLugar, porCorda, porSombraDoCorpo, porTabua, porTom, veio } from './apoioDoBarcoENavio'
import { materiaisDoMastro, porCinta, porTiraDeCorda, porTopoDoMastro, sombraDoAlto, sombraDoMastro, type MateriaisDoMastro } from './mastroDeCima'
import { porRoloDeCorda, porVara, porVelaEnrolada, sombraNoQueEstaEmbaixo } from './apoioDoBarcoAVela'

/** A altura da borda até a água, em casas. */
export const ALTURA_DO_BARCO = 0.6
/** A altura da verga, em casas: é ela que joga a sombra da vela longe. */
export const ALTURA_DA_VERGA = 1.7

// ---------- o casco ----------

const PARTIDA = { hw: 2.5 * G, hh: 1.25 * G } as const
/** O que sobra da pegada para o leme, atrás, e para o gurupés, na frente (px na pegada de partida). */
const PARA_O_LEME = 9
const PARA_O_GURUPES = 47
/** A meia largura do casco em fração da meia pegada (1,5 casa em 2,5), e o máximo dela em fração do comprimento. */
const BOCA = 0.6
const BOCA_MAXIMA = 0.24

/** O perfil visto de cima: a popa estreita, a boca antes do meio e a proa em ponta. */
const LARGURA_DA_POPA = 0.52
const LUGAR_DA_BOCA = 0.44
const OMBRO_DA_PROA = 2.2
/** Quanto o painel de popa se curva para fora no meio dele. */
const CURVA_DA_POPA = 0.011

function perfil(t: number): number {
  if (t <= LUGAR_DA_BOCA) return LARGURA_DA_POPA + (1 - LARGURA_DA_POPA) * Math.sin((Math.PI / 2) * Math.max(0, t / LUGAR_DA_BOCA)) ** 0.85
  return Math.max(0, 1 - ((t - LUGAR_DA_BOCA) / (1 - LUGAR_DA_BOCA)) ** OMBRO_DA_PROA)
}

export interface Barco extends Lugar {
  /** A pegada deitada (px) e quanto as partes engrossam com ela: 1 na de partida. */
  readonly hw: number
  readonly hh: number
  readonly k: number
  /** Onde ficam o painel de popa e a ponta da proa (px, no referencial do barco). */
  readonly popa: number
  readonly proa: number
  /** De px em px desde a popa: a meia largura por fora, quanto ela abre por px e os px até a caverna mais perto. */
  readonly meias: Float32Array
  readonly abre: Float32Array
  readonly cavernas: Float32Array
  readonly luz: Ponto
  readonly m: MateriaisDoMastro
  readonly sem: number
}

const PASSO_DAS_CAVERNAS = 17

export interface FeitioDoBarco {
  readonly sem: number
  readonly m?: MateriaisDoMastro
  /** Sem o pau da proa, o casco ocupa a pegada de ponta a ponta. */
  readonly semGurupes?: boolean
}

export function novoBarco(c: ContextoDoMovel, { sem, m = materiaisDoMastro(c), semGurupes = false }: FeitioDoBarco): Barco {
  const l = deitadoNaPegada(c)
  const k = limitar(Math.min(l.hw / PARTIDA.hw, l.hh / PARTIDA.hh), 0.5, 2)
  const [popa, proa] = [-l.hw + PARA_O_LEME * k, l.hw - (semGurupes ? 2.5 : PARA_O_GURUPES) * k]
  const boca = Math.min(l.hh * BOCA, (proa - popa) * BOCA_MAXIMA)
  const n = Math.ceil(proa - popa) + 3
  const meias = Float32Array.from({ length: n }, (_, i) => boca * perfil(i / (proa - popa)))
  const quantas = Math.floor((proa - popa) / (PASSO_DAS_CAVERNAS * k))
  const lugares = Array.from({ length: quantas }, (_, i) => (i + 0.6 + 0.24 * (hash(i, sem, 2431) - 0.5)) * PASSO_DAS_CAVERNAS * k)
  return {
    ...l,
    k,
    popa,
    proa,
    meias,
    abre: Float32Array.from({ length: n }, (_, i) => (meias[Math.min(n - 1, i + 1)] - meias[Math.max(0, i - 1)]) / 2),
    cavernas: Float32Array.from({ length: n }, (_, i) => lugares.reduce((perto, x) => (Math.abs(i - x) < Math.abs(perto) ? i - x : perto), Infinity)),
    luz: luzNaCoisa(c.giro, l.ang),
    m,
    sem,
  }
}

/** A meia largura por fora em x. */
export function meiaEm(b: Barco, x: number): number {
  const f = limitar(x - b.popa, 0, b.meias.length - 1.001)
  const i = f | 0
  return b.meias[i] + (b.meias[i + 1] - b.meias[i]) * (f - i)
}

/** Px para fora da borda (negativo dentro do casco). */
function foraDoCasco(b: Barco, x: number, y: number): number {
  const v = y < 0 ? -y : y
  const abre = b.abre[limitar(Math.round(x - b.popa), 0, b.abre.length - 1)]
  const aoLado = (v - meiaEm(b, x)) / Math.sqrt(1 + abre * abre)
  const daPopa = b.popa + (v * v * CURVA_DA_POPA) / b.k - x
  return aoLado > daPopa ? Math.max(aoLado, x - b.proa) : Math.max(daPopa, x - b.proa)
}

/** O casco recuado `recuo` px para dentro da borda, ou alargado, se negativo. */
function cascoRecuado(b: Barco, recuo: number): Forma {
  const boca = Math.max(...b.meias)
  const sobra = Math.max(0, -recuo)
  return { b: [b.popa - sobra, -boca - sobra, b.proa + sobra, boca + sobra], d: (x, y) => foraDoCasco(b, x, y) + recuo }
}

// ---------- por dentro ----------

/** A largura da borda, a do costado que se vê por dentro e a de uma tábua do assoalho (px na pegada de partida). */
export const BORDA = 5
const COSTADO = 11.5
const LARGURA_DA_TABUA = 8.8
/** Quanto o costado sobe por px, e quanto a luz dele vale no lado escuro: por inteiro, ele virava um risco preto. */
const SOBE_O_COSTADO = 1.15
const NO_LADO_ESCURO = 0.56
const MEIA_CAVERNA = 2
const EMENDA_DA_TABUA = 74

/** O costado e o assoalho, numa peça só. */
function porFundo(c: ContextoDoMovel, cena: Cena, b: Barco): void {
  const { luz, k, sem } = b
  const { escada } = b.m.madeira
  const larga = LARGURA_DA_TABUA * k
  const deLa = luz[0] < 0 ? 1 : -1
  cena.partes.push(
    c.peca(levada(cascoRecuado(b, BORDA * 0.6 * k), b), liso(escada[3]), {
      bisel: 0,
      contorno: 0,
      semente: 1 + sem,
      textura: pintarNoLugar(b, (x, y, s) => {
        const v = y < 0 ? -y : y
        const lado = y < 0 ? -1 : 1
        const i = limitar(Math.round(x - b.popa), 0, b.abre.length - 1)
        const naBorda = meiaEm(b, x) - BORDA * k
        const costado = Math.min(COSTADO * k, naBorda * 0.5)
        const piso = naBorda - costado
        // A luz do costado: ele sobe para fora, contra o casco.
        const abre = b.abre[i]
        const sobe = SOBE_O_COSTADO / Math.sqrt(1 + abre * abre)
        const deu = degrauDoPlano(luz, -sobe * abre, lado * sobe)
        const daLuz = deu < 0 ? deu * NO_LADO_ESCURO : deu
        const daCaverna = b.cavernas[i] * deLa
        if (v > piso - 3.5 * k && Math.abs(daCaverna) < MEIA_CAVERNA * k) {
          porTom(s, escada, 3.7 + 0.6 * daLuz + 0.55 * veio(v, daCaverna, sem + Math.round(i / 9)) - 0.5 * passoSuave(0.6, 1, Math.abs(daCaverna) / (MEIA_CAVERNA * k)) - 0.8 * passoSuave(1.6 * k, 0, v - piso + 3.5 * k))
          return
        }
        const naSombraDela = daCaverna > 0 && v > piso - 2 * k ? passoSuave(6.5 * k, 2.4 * k, daCaverna) : 0
        if (v >= piso) {
          const w = (v - piso) / costado
          const daJunta = Math.abs(w - 0.52) * costado
          porTom(s, escada, 2.75 + daLuz + (w > 0.52 ? 0.2 : -0.15) + 0.7 * veio(x, v, sem + (w > 0.52 ? 7 : 3) + lado) - 1.1 * passoSuave(1, 0.3, daJunta) - 0.6 * naSombraDela)
          return
        }
        const naTabua = y / larga + 0.5
        const qual = Math.floor(naTabua)
        const daFresta = Math.min(naTabua - qual, 1 - naTabua + qual) * larga
        const emenda = (x + EMENDA_DA_TABUA * k * hash(qual, sem, 2432)) / (EMENDA_DA_TABUA * k)
        const doTopo = Math.abs(emenda - Math.round(emenda)) * EMENDA_DA_TABUA * k
        porTom(s, escada, 3.3 + 0.75 * (hash(qual, sem, 2433) - 0.5) + 0.85 * veio(x, y, sem + qual * 3) - 1.7 * passoSuave(1, 0.35, daFresta) - 1.2 * passoSuave(0.9, 0.3, doTopo) - 1 * passoSuave(5.5 * k, 0, piso - v) - 0.4 * naSombraDela)
      }),
    }),
  )
}

/** Um tabuado preso no casco: o paneiro da popa, com as tábuas de través, e o convés da proa, com elas ao comprido. */
function porTabuado(c: ContextoDoMovel, cena: Cena, b: Barco, de: number, ate: number, deTraves: boolean, sem: number): void {
  const { k, luz } = b
  const { escada } = b.m.madeira
  const casco = cascoRecuado(b, BORDA * 0.6 * k)
  // A beira de dentro cede para o meio do casco: reta, lia como remendo.
  const beira = (x: number, y: number): number => (deTraves ? x - ate + 0.006 * y * y : de + 0.012 * y * y - x)
  const alta = Math.max(-casco.b[1], casco.b[3])
  const larga = (deTraves ? 9.4 : 8.2) * k
  cena.partes.push(
    c.peca(levada({ b: [de - 1, -alta, ate + 1, alta], d: (x, y) => Math.max(casco.d(x, y), beira(x, y), de - x - (deTraves ? 1 : 0), x - ate - (deTraves ? 0 : 1)) }, b), liso(escada[4]), {
      bisel: 1.2,
      contorno: 0.2,
      semente: 2 + sem,
      projeta: { dist: 6 * k, forca: 0.38, suave: 1.4 },
      textura: pintarNoLugar(b, (x, y, s) => {
        const daBeira = -beira(x, y)
        const [ao, atraves] = deTraves ? [y, x - ate] : [x, y]
        const f = atraves / larga + (deTraves ? 0 : 0.5)
        const qual = Math.floor(f)
        const daFresta = Math.min(f - qual, 1 - f + qual) * larga
        // A travessa que arremata a beira do convés, por cima das tábuas.
        const naTravessa = !deTraves && daBeira < 6.5 * k
        let t = 3.75 + 0.6 * (hash(qual, sem, 2434) - 0.5) + 0.8 * veio(ao, atraves, sem + qual * 3) - 1.6 * passoSuave(0.95, 0.3, daFresta)
        if (naTravessa) t = 4.25 + 0.7 * veio(y, x, sem + 40) - 1.5 * passoSuave(1.1, 0.4, 6.5 * k - daBeira)
        else t -= 0.7 * passoSuave(5, 0.5, -casco.d(x, y)) * (y * luz[1] > 0 ? 1 : 0.3)
        porTom(s, escada, t)
      }),
    }),
  )
}

/** As travessas de sentar, de borda a borda. */
function porTravessas(c: ContextoDoMovel, cena: Cena, b: Barco, xs: readonly number[]): void {
  xs.forEach((x, i) => {
    const a = meiaEm(b, x) - BORDA * 0.7 * b.k
    porTabua(c, cena, b.m.madeira, { ...dentro(b, x, 0, QUARTO), a, b: 6.6 * b.k, sem: b.sem + 61 + i * 9, tom: 4.05, alto: 0, projeta: { dist: 7 * b.k, forca: 0.4, suave: 1.5 }, pregos: [[-a + 7 * b.k, -2.6 * b.k], [-a + 7 * b.k, 2.6 * b.k], [a - 7 * b.k, -2.6 * b.k], [a - 7 * b.k, 2.6 * b.k]] })
  })
}

const EMENDA_DA_BORDA = 66

/** A borda: a tábua clara que corre por cima do casco, de emendas em bisel, e o verdugo escuro por fora dela. */
export function porBorda(c: ContextoDoMovel, cena: Cena, b: Barco): void {
  const { k, sem } = b
  const { escada } = b.m.madeira
  const larga = BORDA * k
  const casco = cascoRecuado(b, 0)
  cena.partes.push(
    c.peca(levada({ b: casco.b, d: (x, y) => { const f = casco.d(x, y); return f > -larga / 2 ? f : -f - larga } }, b), liso(escada[4]), {
      bisel: 1.5,
      contorno: 0.16,
      semente: 3 + sem,
      projeta: { dist: 7.5 * k, forca: 0.38, suave: 1.7 },
      textura: pintarNoLugar(b, (x, y, s) => {
        const f = -casco.d(x, y) / larga
        const ao = (x + (y < 0 ? 17 : 0) * k + (f - 0.5) * 5 * k) / (EMENDA_DA_BORDA * k)
        const daEmenda = Math.abs(ao - Math.round(ao)) * EMENDA_DA_BORDA * k
        porTom(s, escada, 4.3 + 0.75 * veio(x, y * 0.6, sem + 21 + (y < 0 ? 5 : 0)) - 1.5 * passoSuave(1, 0.35, daEmenda) - 0.5 * passoSuave(0.3, 0.02, f))
      }),
    }),
  )
}

const VERDUGO = 1.8

/** O casco inteiro por dentro e por fora, sem nada dentro ainda. */
export function porCasco(c: ContextoDoMovel, cena: Cena, b: Barco): void {
  const { escada } = b.m.madeira
  const verdugo = cascoRecuado(b, -VERDUGO * b.k)
  cena.partes.push(
    c.peca(levada({ b: verdugo.b, d: (x, y) => { const f = verdugo.d(x, y); return f > -3 ? f : -f - 6 } }, b), liso(escada[1]), {
      bisel: 1.6,
      contorno: 0.2,
      textura: pintarNoLugar(b, (x, y, s) => porTom(s, escada, 1.55 + 0.7 * veio(x, y, b.sem + 31))),
    }),
  )
  porFundo(c, cena, b)
}

/** O leme na popa e a cana dele, que entra no barco até a mão de quem governa. */
export function porLeme(c: ContextoDoMovel, cena: Cena, b: Barco, ang: number): void {
  const { k, m } = b
  const eixo = dentro(b, b.popa + 0.5 * k, 0, ang)
  porTabua(c, cena, m.madeira, { ...dentro(eixo, -4.4 * k, 0), a: 4.6 * k, b: 2 * k, sem: b.sem + 71, tom: 2.6, alto: 10 * k })
  porVara(c, cena, m.madeira, { ...dentro(eixo, 13 * k, 0), a: 15.5 * k, raio: (t) => (2.3 - 0.5 * t) * k, sem: b.sem + 73, tom: 3.5, projeta: { dist: 6 * k, forca: 0.36, suave: 1.3 } })
  porCinta(c, cena, m.ferro, eixo, 0, 2.6 * k, 1.5 * k)
}

/** O gurupés: o pau fino que sai uma casa para fora da proa, amarrado nela. */
export function porGurupes(c: ContextoDoMovel, cena: Cena, b: Barco): void {
  const { k, m, proa, hw } = b
  const de = proa - 31 * k
  const a = (hw - 1 - de) / 2
  const vara = dentro(b, de + a, 0)
  porVara(c, cena, m.madeira, { ...vara, a, raio: (t) => (3.5 - 1.1 * t) * k, sem: b.sem + 75, tom: 3.55, projeta: { dist: 3.4 * k, forca: 0.38, suave: 1.2 } })
  porTiraDeCorda(c, cena, b, k, proa - 11 * k, [-5.6 * k, 5.6 * k], 0, b.sem + 77)
  porCinta(c, cena, m.ferro, b, hw - 7 * k, 2.7 * k, 1.5 * k)
  cena.sombras.push({ forma: paraSombra([levada(capsula(proa, 0, hw - 2, 0, 2.6 * k), b)]), z: 0.75 * G * k, solta: true, suave: 2, forca: 0.24 })
}

/** A sombra do casco na água. */
export function porSombraDoCasco(cena: Cena, b: Barco): void {
  const forma = paraSombra([levada(cascoRecuado(b, 0), b)])
  cena.sombras.push(contato(forma, 0.32))
  porSombraDoCorpo(cena, forma, ALTURA_DO_BARCO * G * b.k)
}

// ---------- o aparelho ----------

/** O mastro fica um nada atrás do meio da pegada, em px na de partida. */
export const LUGAR_DO_MASTRO = -5
export const RAIO_DO_MASTRO = 8.6
const RAIO_DA_VERGA = 4.6
const RAIO_DO_ROLO = 9.4

/** A sombra do mastro no barco, do pé até a altura da verga. */
export function porSombraDoMastro(c: ContextoDoMovel, cena: Cena, b: Barco, x: number): void {
  const [mx, my] = levarPonto(b, x, 0)
  const longe = ALTURA_DA_VERGA * G * b.k
  // Desgirada: a sombra corre para baixo à direita na tela, em qualquer quarto de volta.
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const passo = (0.342 * longe) / Math.hypot(lx, ly)
  cena.partes.push(c.peca(capsula(mx, my, mx - lx * passo, my - ly * passo, RAIO_DO_MASTRO * 0.7 * b.k), liso([0, 0, 0]), { alfa: 0, bisel: 0, contorno: 0, projeta: { dist: 0, forca: 0.24, suave: 2.4 } }))
}

/** O topo do mastro, com o aro de ferro. */
export function porMastro(c: ContextoDoMovel, cena: Cena, b: Barco, x: number): void {
  const meio = levarPonto(b, x, 0)
  porTopoDoMastro(c, cena, b.m, meio, RAIO_DO_MASTRO * b.k, 9 + b.sem, { dist: 5 * b.k, forca: 0.42, suave: 2 })
  sombraDoMastro(cena, meio, RAIO_DO_MASTRO * 0.8 * b.k, 2.1 * b.k)
}

/** Os ovéns: um cabo de cada lado, do alto do mastro até a borda, um pouco atrás dele. */
export function porOvens(c: ContextoDoMovel, cena: Cena, b: Barco, x: number): void {
  for (const lado of [-1, 1]) for (const recua of [15, 27]) {
    const xb = x - recua * b.k
    porCorda(c, cena, [levarPonto(b, x - 2 * b.k, lado * 5 * b.k), levarPonto(b, xb, lado * (meiaEm(b, xb) - BORDA * 0.4 * b.k))], 0.95 * b.k, { sem: 81 + recua + lado, projeta: { dist: 4.5 * b.k, forca: 0.24, suave: 1.1 } })
  }
}

/** A verga atravessada, com a vela enrolada e presa por cinco tiras. */
function porVergaComVela(c: ContextoDoMovel, cena: Cena, b: Barco): void {
  const { k, m, hh } = b
  const x = LUGAR_DO_MASTRO * k
  // No referencial da verga, +y é a proa: a vela fica na frente do mastro.
  const verga = dentro(b, x + 10.5 * k, 0, -QUARTO)
  const a = hh - 1.5
  const rolo = dentro(verga, 0, 7.4 * k)
  const tiras = [-0.78, -0.42, -0.07, 0.36, 0.75].map((t, i) => (t + 0.03 * (hash(i, b.sem, 2435) - 0.5)) * a)
  const raio = (t: number): number => (RAIO_DA_VERGA - 1.9 * Math.abs(t) ** 1.6) * k
  const vara = levada({ b: [-a, -RAIO_DA_VERGA * k, a, RAIO_DA_VERGA * k], d: (px, py) => Math.max(Math.abs(py) - raio(limitar(px / a, -1, 1)), Math.abs(px) - a) }, verga)
  const doRolo = levada(elipse(0, 0, a * 0.95, RAIO_DO_ROLO * k), rolo)
  // A sombra na borda e no assoalho vem antes de quem a faz, e na mesma medida da que cai na água.
  const juntas = paraSombra([vara, doRolo])
  sombraNoQueEstaEmbaixo(c, cena, juntas, ALTURA_DA_VERGA * k, 0.3, 3.4)
  porSombraDoMastro(c, cena, b, x)
  porOvens(c, cena, b, x)
  porVara(c, cena, m.madeira, { ...verga, a, raio, sem: b.sem + 11, tom: 3.2, projeta: { dist: 3 * k, forca: 0.3, suave: 1.4 } })
  for (const t of [-0.955, 0.955]) porCinta(c, cena, m.ferro, verga, t * a, raio(t), 1.7 * k)
  porVelaEnrolada(c, cena, m.pano, { ...rolo, a: a - 7 * k, larga: RAIO_DO_ROLO * k, tiras, sem: b.sem, projeta: { dist: 3 * k, forca: 0.34, suave: 1.4 } })
  tiras.forEach((t, i) => porTiraDeCorda(c, cena, verga, k * 0.86, t, [-raio(t / a) - 0.8, (7.4 + RAIO_DO_ROLO * (0.78 - 0.3 * Math.abs(t / a) ** 2.2)) * k], i % 2 === 0 ? 8 * k : 0, 31 + i * 7))
  sombraDoAlto(cena, [juntas], ALTURA_DA_VERGA * k, 0.26)
}

// ---------- a peça de partida ----------

/** Onde ficam as travessas, o paneiro da popa e o convés da proa (px na pegada de partida, a partir do meio dela). */
export const LUGARES = { travessaDeRe: -72, travessaDeVante: 39, paneiro: 25, conves: 36 } as const

/** O casco pronto por dentro: o tabuado das pontas e as travessas. Quem vai dentro dele já foi posto. */
export function porMadeirame(c: ContextoDoMovel, cena: Cena, b: Barco, travessas: readonly number[]): void {
  porTabuado(c, cena, b, b.popa, b.popa + LUGARES.paneiro * b.k, true, b.sem + 41)
  porTabuado(c, cena, b, b.proa - LUGARES.conves * b.k, b.proa, false, b.sem + 43)
  porTravessas(c, cena, b, travessas.map((x) => x * b.k))
}

export const montarBarcoComVela: MontarMovel = (c, cena) => {
  const b = novoBarco(c, { sem: 5 })
  const { k } = b
  cena.corDoPiso = ESCURO_DO_MAR
  porCasco(c, cena, b)
  const doRolo: Ponto = [-41 * k, -13.5 * k]
  porRoloDeCorda(c, cena, { ...dentro(b, doRolo[0], doRolo[1], 0.6), raio: 11 * k, vao: 2.4 * k, fio: 3.6 * k, sem: 7, alto: 0, projeta: { dist: 2.6 * k, forca: 0.4, suave: 1 } })
  porCorda(c, cena, curvaPor([[-51, -11], [-55, -3], [-50, 6], [-56, 14]].map(([x, y]) => levarPonto(b, x * k, y * k)), 5), 1.7 * k, { sem: 8, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
  caixoteFechado(c, cena, { ...dentro(b, -34 * k, 13.5 * k, 0.12), a: 13.5 * k, b: 11.5 * k, topo: 22 * k, degrau: 16 * k, mad: madeiraCrua(c.m.madeira), tom: 0.97, sem: 17, semSombraNoChao: true })
  porMadeirame(c, cena, b, [LUGARES.travessaDeRe, LUGARES.travessaDeVante])
  porBorda(c, cena, b)
  porLeme(c, cena, b, 0.13)
  porGurupes(c, cena, b)
  porVergaComVela(c, cena, b)
  porMastro(c, cena, b, LUGAR_DO_MASTRO * k)
  porSombraDoCasco(cena, b)
}
