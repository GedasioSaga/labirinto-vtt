/**
 * GUARDIÃO DE CABEÇA DE CHACAL (22/12/2026, família "Estátuas vistas de cima" do item 16 do goal): o guardião de templo do
 * deserto, em pedra escura e ouro gasto. Três desenhos: com o cajado à direita (o desenho base), à esquerda (para o par
 * espelhado que guarda a passagem) e quebrado, sem o cajado.
 *
 * COMO LÊ A 25% DE ZOOM: um corpo escuro num pedestal, com a meia-lua de ouro do colar no meio, o focinho fino entre as duas
 * orelhas e a barra comprida do cajado ao lado. O ouro é o que se acha primeiro; o focinho diz para onde ele olha.
 *
 * POR QUE É FEITO ASSIM: a figura é um relevo só (`apoioDasEstatuasDeCima`), e o ouro é a mesma figura noutra cor: a luz do
 * colar é a do peito em que ele deita. Os dois lados são o mesmo desenho espelhado, mas a luz não espelha: no par, as duas
 * sombras caem para o mesmo lado. O colosso de 3 por 6 casas cresce por igual, e o pedestal é que acompanha a pegada.
 */
import type { Rgb } from '../../ruido'
import { menos, type Forma, type Ponto } from './formas'
import { ruido, type Cena } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { luzNaCoisa, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { porPedraCaida, porPedrisco, racha } from './apoioDaRuinaDePedra'
import type { TonsDaPedra } from './pedraPartida'
import {
  curvo,
  doOutroLado,
  esculpir,
  fios,
  ganhar,
  juntar,
  juntas,
  maiorDe,
  membro,
  musgoEm,
  naBeira,
  noMeio,
  pano,
  PI,
  porEstatua,
  porPedestal,
  porSombraDaEstatua,
  roda,
  sombraDaFigura,
  volume,
  type Altura,
  type Escada,
  type No,
  type Talhar,
} from './apoioDasEstatuasDeCima'

const [LARGO, COMPRIDO] = [89.6, 100.8]
const ALTURA = 1.4
/** O meio da figura: ela dá lugar ao cajado, que passa inteiro do lado dela. */
const MEIO = 8
/** A pedra dele, do fundo ao realce, e o ouro gasto. A cor que o mestre escolher puxa as duas na mesma proporção. */
const PEDRA_ESCURA: Escada = [[0x35, 0x2c, 0x26], [0x4a, 0x3d, 0x33], [0x6f, 0x5a, 0x45], [0x8f, 0x76, 0x58], [0xa8, 0x8d, 0x6b]]
const OURO: Escada = [[0x5a, 0x44, 0x24], [0x8c, 0x69, 0x2e], [0xb6, 0x8a, 0x3a], [0xc9, 0xa2, 0x54], [0xde, 0xc2, 0x82]]
const OLHO: Rgb = [0x3f, 0x93, 0xa8]
const ESCURO: Rgb = [0x2c, 0x25, 0x21]

/** 1 = o cajado à direita. */
type Lado = 1 | -1

const par = (nos: readonly No[], rolico?: number): Altura => maiorDe([membro(nos, rolico), membro(doOutroLado(nos), rolico)])

/** A escada puxada pela cor do material: a da tabela não muda nada; a que o mestre tingiu leva todos os tons junto. */
function puxada(escada: Escada, cor: Rgb, daTabela: Rgb, k = 1): Escada {
  const puxa = [0, 1, 2].map((i) => Math.min(1.35, Math.max(0.5, cor[i] / daTabela[i])) * k)
  const tom = (n: 0 | 1 | 2 | 3 | 4): Rgb => {
    const [r, g, b] = escada[n]
    return [Math.min(236, r * puxa[0]), Math.min(236, g * puxa[1]), Math.min(236, b * puxa[2])]
  }
  return [tom(0), tom(1), tom(2), tom(3), tom(4)]
}
const emPedra = (c: ContextoDoMovel, k: number): Escada => puxada(PEDRA_ESCURA, c.m.pedra.rgb, materialDaPeca('granito').rgb, k)
const emOuro = (c: ContextoDoMovel): Escada => puxada(OURO, c.m.ouro.rgb, materialDaPeca('latao').rgb)

// ---------- o corpo ----------

const ombros = volume(0, -5, 32, 14.5, 20, 15, 1.9)
const peito = volume(0, 6, 20, 16, 17, 15, 1.9)
const RODA_DO_SAIOTE = 45
const saioteDePregas = pano({ cx: 0, cy: -6, meio: PI / 2, valas: [-0.8, -0.56, -0.34, -0.12, 0.12, 0.34, 0.56, 0.8], comeca: 18, raio: (f) => RODA_DO_SAIOTE - 6 * f * f, perfil: (s) => 10 + 11 * (1 - s), fundo: 2.2, onda: 1.2 })
const pes = par([[9.6, 33, 6, 6], [10.4, 40.4, 5.8, 5]], 0.9)
const bracoLivre = membro(curvo([[-26, -4, 9.8, 21], [-28.4, 9, 8, 18], [-27.4, 23, 6.8, 15]]), 0.9)
const punhoLivre = volume(-26.8, 28, 7.2, 6.8, 13, 8, 1.8)
const bracoDoCajado = membro(curvo([[28, -4, 9.4, 21], [33, 5, 8, 21], [35, 11, 6.8, 21]]), 0.9)
const punhoDoCajado = volume(38.5, 13, 7, 6.2, 21, 8, 1.8)

// ---------- a cabeça ----------

/** A peruca de pedra riscada, curta e larga atrás da cabeça: comprida nas costas lia como colmeia, e com abas na frente, como orelha de elefante. */
const peruca = maiorDe([volume(0, -7, 16.5, 13, 29, 10, 1.8), membro([[0, -9, 14.6, 27], [0, -16.5, 13.4, 21]], 0.6)])
/** A cabeça é uma cunha: larga nas bochechas e fina no nariz. */
const cranioDoChacal = maiorDe([volume(0, -1, 11.6, 11.4, 41, 11, 1.5), membro(curvo([[0, 5, 8.4, 42], [0, 11, 5.6, 42], [0, 18, 3.7, 41], [0, 24, 2.8, 40]]), 0.9)])
const nariz = volume(0, 25.8, 3.5, 2.9, 40, 6)
/**
 * As orelhas em pé, duas lâminas agudas que se abrem dos cantos de trás da cabeça. Deitadas para a frente, ao lado do focinho,
 * o bicho lia como elefante; em pé, é o chacal que todo mundo conhece.
 */
const orelhas = par([[6.8, -5, 5.6, 43], [12, -14, 5, 48], [17, -23.5, 2.8, 51], [20.4, -32, 0.4, 52]], 0.7)
const dentroDaOrelha = par([[9.6, -10, 1.6, 0], [12.6, -15.4, 2.3, 0], [17.6, -25.6, 0.3, 0]], 1)

/** Quanto o valor está dentro da faixa de `a` a `b` (px). */
const faixa = (v: number, a: number, b: number): number => Math.min(v - a, b - v)
function talharGuardiao(lado: Lado, inteiro: boolean): Talhar {
  return (tx, y, p) => {
    const x = tx * lado + MEIO
    // Os dedos do pé: dois riscos na ponta.
    ganhar(p, pes(x, y) - (y > 41 ? 1.6 * Math.exp(-((Math.abs(Math.abs(x) - 10.4) - 1.8) ** 2) / 0.4) : 0), 0.14)
    const s = saioteDePregas(x, y)
    // O pano da frente do saiote, liso, com a barra de ouro.
    const tira = Math.abs(x) < 5.4 && y > 10
    const daBarra = Math.atan2(x, y + 6)
    const barra = faixa(Math.sqrt(x * x + (y + 6) * (y + 6)) + 6 * daBarra * daBarra, RODA_DO_SAIOTE - 6.4, RODA_DO_SAIOTE - 2.2)
    ganhar(p, tira ? s + 2.4 : s, 0.06, tira ? Math.max(faixa(Math.abs(x), 3.4, 5.4), barra) : barra)
    // O cinto dá a volta na cintura, logo acima do saiote.
    ganhar(p, juntar(ombros(x, y), peito(x, y), 6), 0, faixa(Math.hypot(x, (y + 6) * 0.94), 24, 28.4))
    // O colar: três fiadas largas em meia-lua, com um risco escuro entre elas. É o ouro atrás do focinho que o recorta.
    const doColar = Math.hypot(x * 0.94, y + 3)
    if (doColar < 28.4 && y > -4 - 0.1 * Math.abs(x)) {
      const f = (doColar - 14) / 4.8
      const vao = Math.abs(f - Math.round(f)) < 0.11 && doColar > 12
      p.z += 2.4
      p.outro = Math.max(p.outro, vao ? -1 : 28.4 - doColar)
      p.tom = vao ? -0.4 : 0.04
    }
    ganhar(p, bracoLivre(x, y), 0, faixa(y + 0.25 * (x + 31), 6, 10.6))
    ganhar(p, punhoLivre(x, y), 0.04)
    ganhar(p, bracoDoCajado(x, y), 0, faixa(y - 0.35 * (x - 32), 1.4, 6))
    if (inteiro) ganhar(p, punhoDoCajado(x, y), 0.04)
    ganhar(p, peruca(x, y) + fios(x * (1 - 0.012 * (y + 9)) + 41, 4.2, 1.3), -0.1)
    const lascada = !inteiro && x > 0 && y < -17 + 2.4 * ruido(x * 0.6, 5)
    const funda = dentroDaOrelha(x, y) > 0
    if (!lascada) ganhar(p, orelhas(x, y) - (funda ? 2.4 : 0), funda ? -0.6 : -0.12)
    ganhar(p, cranioDoChacal(x, y) + (y > 8 ? 1.1 * Math.exp(-(x * x) / 2) : 0), -0.24, faixa(y + 0.05 * x * x, 2.8, 7.6))
    ganhar(p, nariz(x, y), -0.85)
  }
}

// ---------- o cajado ----------

const NO_CAJADO = 38.5
/** A ponta em meia-lua, com os chifres para a frente. */
const meiaLua: Forma = menos(roda(NO_CAJADO, 34, 13.6), roda(NO_CAJADO, 40.6, 10.8))
const cabo = membro([[NO_CAJADO, -44, 3.4, 9], [NO_CAJADO, 24, 3.4, 9]], 1)
/** Os anéis de ouro do cabo: onde e com que meia altura. */
const ANEIS = [[-43, 2.8], [-12, 1.9], [24, 3.6]] as const

/** O cajado inteiro, do pé à meia-lua, passa por fora do corpo: escultura à parte, com a mesma luz e o mesmo ouro. */
function porCajado(c: ContextoDoMovel, cena: Cena, lado: Lado, tapa: (x: number, y: number) => number): void {
  const talhar: Talhar = (tx, y, p) => {
    const x = tx * lado + MEIO
    ganhar(p, cabo(x, y), 0)
    for (const [ry, meia] of ANEIS) {
      const d = Math.max(Math.abs(x - NO_CAJADO) - 4.4, Math.abs(y - ry) - meia)
      naBeira(d)
      const q = (x - NO_CAJADO) / 4.4
      if (d < 0) ganhar(p, 11 + 4 * (1 - q * q), 0.06, 2)
    }
    const d = meiaLua.d(x, y)
    naBeira(d)
    if (d < 0) ganhar(p, 13 + 1.3 * Math.min(2.6, -d), 0.2, 2)
  }
  const [x0, x1] = [(NO_CAJADO - 15 - MEIO) * lado, (NO_CAJADO + 15 - MEIO) * lado]
  const e = esculpir(talhar, [Math.min(x0, x1), -48.5, Math.max(x0, x1), 49], luzNaCoisa(c.giro, 0), { passo: 0.6, alto: 18, clareia: 0.08 })
  cena.sombras.push({ forma: e.forma, z: 22, forca: 0.32, suave: 1.2 })
  porEstatua(c, cena, e, c.m.pedra, { escada: emPedra(c, 1), outra: emOuro(c), sem: 17, riscos: [sombraDaFigura(tapa, 0.3)] }, { projeta: { dist: 7, forca: 0.5, suave: 1.2 } })
}

// ---------- a cena ----------

const olhos =
  (lado: Lado): Risco =>
  (tx, y, s, escala) => {
    const x = tx * lado + MEIO
    if (y < 0 || y > 9 || x > 11 || x < -11) return
    const d = Math.hypot((Math.abs(x) - 5.6) * 0.62, y - 4.4)
    tingir(s, ESCURO, 0.85 * traco(d, 1.7, escala))
    tingir(s, OLHO, traco(d, 1.1, escala))
  }

function desenhar(lado: Lado, inteiro: boolean): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO
    const k = Math.min(c.w / LARGO, c.h / COMPRIDO)
    // O que sobra de comprido (o colosso de 3 por 6) é pedestal.
    const sobra = Math.max(0, c.h / k - COMPRIDO) / 2
    noTamanho(c, cena, [LARGO, COMPRIDO], (nova) => porGuardiao(c, nova, lado, inteiro, sobra))
  }
}

function porGuardiao(c: ContextoDoMovel, cena: Cena, lado: Lado, inteiro: boolean, sobra: number): void {
  const { pedra } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const escura = emPedra(c, 1.16)
  const tons: TonsDaPedra = [escura[1], escura[2], escura[4]]
  const e = esculpir(talharGuardiao(lado, inteiro), lado === 1 ? [-46, -40, 40, 48] : [-40, -40, 46, 48], luz, { passo: 0.6, alto: 50 })
  const cx = -MEIO * lado
  const base = noMeio(cx, 1, 34.5, 47 + sobra, 2.5)
  porPedestal(c, cena, {
    forma: base,
    degraus: [6],
    alto: 5,
    frisos: [3.4],
    m: pedra,
    escada: emPedra(c, 1.04),
    sem: lado === 1 ? 5 : 9,
    riscos: [
      ...juntas([[[cx - 34, -8], [cx - 28, -8]], [[cx + 34, 12], [cx + 28, 12]]], luz, tons),
      racha([[cx - 34, 32], [cx - 26, 29], [cx - 21, 34], [cx - 13, 32]], luz, tons, 0.5),
      sombraDaFigura(e.tapa(6), 0.36),
      ...(inteiro ? [] : [musgoEm([[cx + 28 * lado, -38, 10], [cx - 26 * lado, 40, 8]], 4, 0.5)]),
    ],
  })
  if (inteiro) porCajado(c, cena, lado, e.tapa(-10))
  porEstatua(c, cena, e, pedra, {
    escada: escura,
    outra: emOuro(c),
    sem: 13,
    riscos: [
      olhos(lado),
      racha([[cx - 27 * lado, -13], [cx - 20 * lado, -9], [cx - 22 * lado, -2]], luz, tons, 0.45),
      ...(inteiro ? [] : [racha([[cx + 30 * lado, -9], [cx + 21 * lado, -6], [cx + 19 * lado, 1], [cx + 12 * lado, 5]], luz, tons, 0.55)]),
    ],
  })
  if (!inteiro) {
    // O cajado que caiu: dois pedaços do cabo no chão, ao lado.
    const caco: readonly Ponto[] = [[-6.4, -3.2], [5, -3.4], [6.8, 0.6], [4.6, 3], [-6, 3.4]]
    porPedraCaida(c, cena, { x: cx + 40 * lado, y: 26, ang: 1.2, pontos: caco, tons, mat: pedra, sem: 21, alto: 5, chanfro: 1.6 })
    porPedraCaida(c, cena, { x: cx + 41 * lado, y: 6, ang: 0.3, pontos: caco.map(([x, y]): Ponto => [x * 0.62, y * 0.8]), tons, mat: pedra, sem: 25, alto: 4, chanfro: 1.4 })
    porPedrisco(c, cena, [[cx + 40 * lado, 15, 6, 6]], tons, 23)
  }
  porSombraDaEstatua(c, cena, base, 12, [[cx - 30, -12], [cx - 12, -30], [cx + 12, -30], [cx + 30, -12], [cx + 32, 24], [cx, 36], [cx - 32, 24]], ALTURA * c.g, 0.24)
}

export const montarGuardiaoDeChacal: MontarMovel = desenhar(1, true)
export const montarGuardiaoCanhoto: MontarMovel = desenhar(-1, true)
export const montarGuardiaoQuebrado: MontarMovel = desenhar(1, false)
