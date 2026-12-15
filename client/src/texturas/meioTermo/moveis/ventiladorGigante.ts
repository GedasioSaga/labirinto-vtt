/**
 * VENTILADOR GIGANTE (14/12/2026, as máquinas pesadas da oficina). O exaustor de um duto de ar do tamanho de uma sala,
 * visto de frente: o ANEL de 5,8 casas pintado, com 32 rebites e a ferrugem escorrida debaixo de alguns; a MOLDURA
 * quadrada que só aparece nos quatro cantos (cantoneiras de 1 casa, com a aba dobrada, encostadas por baixo da borda do
 * anel e com três parafusos cada); por
 * dentro do anel o fundo do duto, quase preto, com um brilho azulado no meio e a parede do duto pegando a luz embaixo à
 * direita; as SEIS PÁS largas e torcidas (a metade da frente clara, a de trás escura, a divisa correndo para a beira na
 * ponta), cada uma com dois parafusos na raiz; o CUBO de 1,2 casa com seis parafusos e o PARAFUSO DE ORELHAS no meio;
 * e, por cima de tudo, a GRADE de três barras finas presas no anel por grampos.
 *
 * VERSÕES: `girando` (a primeira, aqui): as pás limpas; é a que gira (as pás e o cubo, `montarVentiladorGiganteQueMexe`,
 * sobre a parte fixa, `montarVentiladorGiganteFixo`, com a grade parada por cima, `montarVentiladorGiganteGrade`);
 * `parado` (`versoes/ventiladorGiganteVersoes.ts`): as pás noutro ângulo, com ferrugem em manchas e escorrida dos
 * parafusos, poeira nas beiras de cima das pás e das barras, e uma ave morta amortalhada pela poeira na cantoneira de
 * baixo à esquerda. As duas saem de `ventiladorGiganteNo`. MATERIAIS: `pas` (o metal das pás, do cubo e das orelhas) e
 * `anel` (a tinta do anel e das cantoneiras; lista de tecidos, como cor de tinta, puxada para o cinza dela); a grade, os
 * grampos e os parafusos da moldura são sempre de ferro.
 *
 * A LUZ DO CUBO: o cubo gira com as pás, por isso a luz dele não é pintada nele (ela rodaria junto). O cubo é pintado
 * por anéis, igual em toda volta, e a luz de cima à esquerda vem numa VELADURA parada, na camada da grade.
 *
 * ESCALA: o desenho é feito em 336 x 336 (6 x 6 casas) e acompanha o lado mais apertado, centrado: o meio do anel é o
 * meio da pegada, o pivô do giro. Perfil `EM_PE`: a 3/4 é a mesma imagem com a sombra de baixo.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { hash, limitar01, passoSuave, type Rgb } from '../../ruido'
import { escorrido, FERRUGEM, modulo, naEscala, pincelada, por, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { disco } from './domoBlindado'
import { caixa, capsula, elipseGirada, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido } from './motor'
import { tonsDoMetal } from './torneadoEmDuasVistas'

type Peca = Parameters<Pintura>[3]
export type EstadoDoVentilador = 'girando' | 'parado'
/** O ventilador inteiro, só a parte fixa, só o que gira (pás e cubo) ou só a grade parada de cima. */
type Parte = 'inteira' | 'fixa' | 'gira' | 'grade'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LADO = 336
const GRAUS = Math.PI / 180
const VOLTA = 2 * Math.PI

/** O anel: o raio de fora (5,8 casas de diâmetro), o de dentro e o dos rebites. */
const ANEL = { fora: 162.4, dentro: 138, rebites: 150.6 } as const
const REBITES = 32
const RAIO_DO_REBITE = 3.4
/** O rebite que caiu (fica o furo) e a meia volta do primeiro rebite. */
const REBITE_QUE_FALTA = 27
const FASE_DOS_REBITES = 0.5 * (VOLTA / REBITES)

/**
 * As cantoneiras: a quina de fora (a beira da pegada), o braço de 1 casa, a aba dobrada e os parafusos (dobrados). O
 * encosto: a chapa continua para dentro até abraçar o anel (até `encosto` px dos eixos e `abraca` px do meio, por baixo
 * da borda dele) e leva um parafuso na beira; soltas no canto, as quatro chapas pareciam boiar fora do anel.
 */
const CANTO = { fora: 168, chapa: 68, braco: 56, aba: 10.5, encosto: 70, abraca: 172 } as const
const PARAFUSOS_DO_CANTO: readonly Ponto[] = [[124, 150], [150, 124], [118.8, 118.8]]

/**
 * As pás: quantas, a raiz e a ponta (raio), a meia abertura na raiz e na parte larga, de onde a ponta arredonda e o
 * quanto a ponta corre à frente da raiz, no sentido do giro.
 */
const PAS = { quantas: 6, raiz: 27, ponta: 131, abreNaRaiz: 14 * GRAUS, abreNaLarga: 26 * GRAUS, redonda: 0.58, corre: 24 * GRAUS } as const
const SETOR = VOLTA / PAS.quantas
/** Os dois parafusos da raiz de cada pá (o raio de cada um). */
const PARAFUSOS_DA_PA: readonly number[] = [41, 54]
/** O cubo: o raio (1,2 casa de diâmetro), o dos seis parafusos e o do domo. */
const CUBO = { raio: 33.6, parafusos: 25.6, domo: 18.5 } as const
/** O ângulo das orelhas do parafuso no repouso (atravessadas à barra do meio da grade). */
const ORELHAS = -58 * GRAUS

/** A grade: a altura de cada barra, o raio da barra, onde ela pousa no anel e o grampo. */
const BARRAS: readonly number[] = [-71, 0, 71]
const RAIO_DA_BARRA = 2.6
const POUSO_DA_BARRA = 151
const GRAMPO = { meioX: 4.6, meioY: 6.2 } as const

/**
 * A sombra na parede atrás: a do casco inteiro (anel e cantoneiras), solta a esta distância da parede (px do desenho),
 * com a borda e a força. Vai no passe de sombras do motor: pintada como peça, custava um quinto da pintura.
 */
const SOMBRA_NA_PAREDE = { distancia: 32, borda: 4, forca: 0.42 } as const

/** O giro das pás no repouso de cada versão e o tempo de uma volta. */
const GIRO_DAS_PAS: Readonly<Record<EstadoDoVentilador, number>> = { girando: 13 * GRAUS, parado: 39 * GRAUS }
const VOLTA_MS = 2400

/** A ave morta deitada na aba de baixo da cantoneira da esquerda: o meio do corpo. Mede uns 0,65 casa, do bico à cauda. */
const AVE: Ponto = [-136, 150]

// ---------- as cores ----------

/**
 * O fundo do duto: o escuro, o brilho azulado do meio e a parede do duto que pega a luz. O escuro fica em cima do piso de
 * luz do motor (0,045), azulado: abaixo dele o pixel voltava como o escuro da forja e o fundo lia como roxo chapado. É
 * também o piso desta peça, para a sombra das pás no fundo continuar azulada.
 */
const FUNDO_DO_DUTO: Rgb = [0x34, 0x3c, 0x4b]
const BRILHO_AZULADO: Rgb = [0x45, 0x55, 0x70]
const PAREDE_DO_DUTO: Rgb = [0x5a, 0x59, 0x6b]
/** O ferro que aparece onde a tinta gastou. */
const FERRO_GASTO: Rgb = [0x5e, 0x55, 0x5b]
const POEIRA: Rgb = [0x8c, 0x84, 0x83]
const PENA: Rgb = [0x6e, 0x5e, 0x52]
/** A veladura do cubo: o claro rosado do alto e o escuro de baixo. */
const LUZ_DA_VELADURA: Rgb = [0xea, 0xdc, 0xd6]
const ESCURO_DA_VELADURA: Rgb = [0x22, 0x1c, 0x24]

interface Tintas {
  readonly anel: EscalaDeTons
  readonly pas: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly pena: EscalaDeTons
}

/**
 * A tinta velha do anel: a cor da ficha puxada para o cinza dela e um nada mais escura, como tinta de máquina que passou
 * anos no escuro (a mesma conta do dínamo: o azul vira ardósia azulada).
 */
function tintaVelha(cor: Rgb): EscalaDeTons {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const velha = (i: 0 | 1 | 2): number => (cor[i] + (cinza - cor[i]) * 0.42) * 0.88
  return tonsDe([velha(0), velha(1), velha(2)], [0.96, 0.97, 1], 0.45)
}

/** A pincelada barata da chapa grande (duas manchas, a larga e a miúda): a `batida` custava o dobro no anel inteiro. */
function chapada(x: number, y: number, p: Peca): number {
  return ruido(x * 0.021 + p.su, y * 0.026 + p.sv) * 0.17 + ruido(x * 0.33 + p.sv, y * 0.31 + p.su) * 0.045
}

/** Quanto o ponto olha para a luz de cima à esquerda (1) ou para longe dela (-1), pelo rumo a partir do meio. */
function paraALuz(x: number, y: number, r: number): number {
  return -(x + y) / (Math.SQRT2 * (r > 1e-3 ? r : 1e-3))
}

// ---------- as formas (uma raiz por pixel: são as maiores da cena) ----------

/** O aro entre os raios `dentro` e `fora`, com o meio em (0, 0). */
function aro(dentro: number, fora: number): Forma {
  const meio = (dentro + fora) / 2
  const meia = (fora - dentro) / 2
  return { b: [-fora, -fora, fora, fora], d: (x, y) => Math.abs(modulo(x, y) - meio) - meia }
}

/** Os rebites do anel: o mais perto pela volta, sem o que caiu. */
function formaDosRebites(): Forma {
  const R = ANEL.rebites + RAIO_DO_REBITE + 1
  const passo = VOLTA / REBITES
  return {
    b: [-R, -R, R, R],
    d: (x, y) => {
      const fora = Math.abs(modulo(x, y) - ANEL.rebites) - RAIO_DO_REBITE
      if (fora > 1.5) return fora
      const i = Math.round((Math.atan2(y, x) - FASE_DOS_REBITES) / passo)
      if ((i + REBITES) % REBITES === REBITE_QUE_FALTA) return 2
      const a = FASE_DOS_REBITES + i * passo
      return modulo(x - Math.cos(a) * ANEL.rebites, y - Math.sin(a) * ANEL.rebites) - RAIO_DO_REBITE
    },
  }
}

/** A distância (com sinal) ao retângulo de meias medidas (mx, my) centrado em (cx, cy). */
function noRetangulo(x: number, y: number, cx: number, cy: number, mx: number, my: number): number {
  const qx = Math.abs(x - cx) - mx
  const qy = Math.abs(y - cy) - my
  const fx = qx > 0 ? qx : 0
  const fy = qy > 0 ? qy : 0
  return Math.sqrt(fx * fx + fy * fy) + Math.min(Math.max(qx, qy), 0)
}

/** A distância ao sextavado de apótema `h` com as quinas no eixo x (a conta direta, sem polígono). */
function noSextavado(px: number, py: number, h: number): number {
  let x = Math.abs(px)
  let y = Math.abs(py)
  const dobra = 2 * Math.min(-0.866025404 * x + 0.5 * y, 0)
  x += dobra * 0.866025404
  y -= dobra * 0.5
  const lim = 0.577350269 * h
  x -= x < -lim ? -lim : x > lim ? lim : x
  y -= h
  return Math.sqrt(x * x + y * y) * (y < 0 ? -1 : 1)
}

/**
 * Várias cabeças sextavadas de raio `raio` (até a quina) numa forma só: a conta acha a cabeça mais perto e só ela é
 * medida. A união de polígonos media todas em cada pixel da caixa inteira e era o que mais pesava na peça.
 */
function cabecasSextavadas(centros: readonly (readonly [number, number, number])[], raio: number): Forma {
  const xs = centros.map((c) => c[0])
  const ys = centros.map((c) => c[1])
  const cos = centros.map((c) => Math.cos(c[2]))
  const sen = centros.map((c) => Math.sin(c[2]))
  const h = (raio * Math.sqrt(3)) / 2
  const m = raio + 1
  return {
    b: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m],
    d: (x, y) => {
      let melhor = 0
      let d2 = Infinity
      for (let i = 0; i < xs.length; i += 1) {
        const dx = x - xs[i]
        const dy = y - ys[i]
        const q = dx * dx + dy * dy
        if (q < d2) {
          d2 = q
          melhor = i
        }
      }
      const dist = Math.sqrt(d2)
      if (dist > raio + 2) return dist - raio
      const dx = x - xs[melhor]
      const dy = y - ys[melhor]
      // Gira o ponto para o sextavado ficar com as quinas no eixo x (as quinas de `sextavado` no ângulo `giro`).
      return noSextavado(dx * cos[melhor] + dy * sen[melhor], -dx * sen[melhor] + dy * cos[melhor], h)
    },
  }
}

/** A caixa justa da quina (sx, sy): as formas de canto são dobradas, e cada quina vira uma peça com a janela pequena. */
function caixaDaQuina(sx: 1 | -1, sy: 1 | -1, folga: number): Forma['b'] {
  const de = CANTO.encosto - folga
  const ate = CANTO.fora + folga
  return [sx > 0 ? de : -ate, sy > 0 ? de : -ate, sx > 0 ? ate : -de, sy > 0 ? ate : -de]
}

function naQuina(f: Forma, sx: 1 | -1, sy: 1 | -1): Forma {
  return { b: caixaDaQuina(sx, sy, 1.5), d: f.d }
}

/** As quatro chapas de canto (dobradas pelos dois eixos): o quadrado de 1 casa em cada quina e o encosto no anel. */
function formaDasChapas(): Forma {
  const { fora, chapa } = CANTO
  const meio = fora - chapa / 2
  return {
    b: [-fora, -fora, fora, fora],
    d: (x, y) => {
      const [ax, ay] = [Math.abs(x), Math.abs(y)]
      const quadrado = noRetangulo(ax, ay, meio, meio, chapa / 2, chapa / 2)
      const encosto = Math.max(CANTO.encosto - ax, CANTO.encosto - ay, modulo(x, y) - CANTO.abraca)
      return (quadrado < encosto ? quadrado : encosto) - 0.6
    },
  }
}

/** As abas dobradas das cantoneiras: o L de cada quina, nas duas beiras de fora. */
function formaDasAbas(): Forma {
  const { fora, braco, aba } = CANTO
  return {
    b: [-fora, -fora, fora, fora],
    d: (x, y) => {
      const ax = Math.abs(x)
      const ay = Math.abs(y)
      const deitada = noRetangulo(ax, ay, fora - braco / 2, fora - aba / 2, braco / 2, aba / 2)
      const empe = noRetangulo(ax, ay, fora - aba / 2, fora - braco / 2, aba / 2, braco / 2)
      return (deitada < empe ? deitada : empe) - 0.5
    },
  }
}

/** Os parafusos das cantoneiras (cabeça sextavada, a mesma em cada quina, dobrada). */
function formaDosParafusosDoCanto(): Forma {
  const cabecas = cabecasSextavadas(PARAFUSOS_DO_CANTO.map(([px, py]) => [px, py, 0.3] as const), 4.3)
  const { fora } = CANTO
  return { b: [-fora, -fora, fora, fora], d: (x, y) => cabecas.d(Math.abs(x), Math.abs(y)) }
}

/** Onde o ponto cai na pá mais perto: o raio, a fração ao comprido, o ângulo a partir do meio da pá e a pá. */
const NA_PA = { r: 0, t: 0, a: 0, w: 0, i: 0, rumo: 0 }

/** A meia abertura da pá (radianos) a uma fração `t` do comprido: estreita na raiz, larga no meio, redonda na ponta. */
function meiaAbertura(t: number): number {
  if (t <= 0) return PAS.abreNaRaiz
  if (t >= 1) return 0
  const larga = PAS.abreNaRaiz + (PAS.abreNaLarga - PAS.abreNaRaiz) * passoSuave(0, 0.62, t)
  const q = (t - PAS.redonda) / (1 - PAS.redonda)
  return q <= 0 ? larga : larga * Math.sqrt(1 - q * q)
}

function acharNaPa(x: number, y: number, giro: number): void {
  const r = modulo(x, y)
  const t = (r - PAS.raiz) / (PAS.ponta - PAS.raiz)
  const rumo = Math.atan2(y, x)
  const tc = t < 0 ? 0 : t > 1 ? 1 : t
  let a = rumo - giro - PAS.corre * tc * tc
  const i = Math.round(a / SETOR)
  a -= i * SETOR
  NA_PA.r = r
  NA_PA.t = t
  NA_PA.a = a
  NA_PA.w = meiaAbertura(t)
  NA_PA.i = ((i % PAS.quantas) + PAS.quantas) % PAS.quantas
  NA_PA.rumo = rumo
}

/** As seis pás numa forma só, giradas de `giro`. */
function formaDasPas(giro: number): Forma {
  const R = PAS.ponta + 1
  return {
    b: [-R, -R, R, R],
    d: (x, y) => {
      const raio = modulo(x, y)
      if (raio > PAS.ponta + 2) return raio - PAS.ponta
      acharNaPa(x, y, giro)
      const { r, a, w } = NA_PA
      return Math.max((Math.abs(a) - w) * (r > 4 ? r : 4), PAS.raiz - r, r - PAS.ponta)
    },
  }
}

/** O meio da pá `i` ao raio `r` (no desenho), com o giro. */
function noMeioDaPa(i: number, r: number, giro: number): Ponto {
  const t = limitar01((r - PAS.raiz) / (PAS.ponta - PAS.raiz))
  const a = giro + i * SETOR + PAS.corre * t * t
  return [Math.cos(a) * r, Math.sin(a) * r]
}

/** A barra da grade na altura `yb`, de pouso a pouso no anel (cada barra é uma peça: a janela fica justa). */
function formaDaBarra(yb: number): Forma {
  const ponta = Math.sqrt(POUSO_DA_BARRA * POUSO_DA_BARRA - yb * yb)
  return capsula(-ponta, yb, ponta, yb, RAIO_DA_BARRA)
}

/** Os seis grampos (as pontas das barras no anel). */
function pousos(): Ponto[] {
  return BARRAS.flatMap((yb): Ponto[] => {
    const x = Math.sqrt(POUSO_DA_BARRA * POUSO_DA_BARRA - yb * yb)
    return [[-x, yb], [x, yb]]
  })
}


// ---------- as pinturas ----------

/** O fundo do duto: o escuro, o brilho azulado do meio e a parede do duto que pega a luz embaixo à direita. */
const pinturaDoFundo: Pintura = (x, y, s) => {
  const r = modulo(x, y)
  const q = r / ANEL.dentro
  const luz = paraALuz(x, y, r)
  const brilho = (1 - passoSuave(0.1, 0.97, q)) * 0.85
  const parede = passoSuave(0.8, 0.985, q) * passoSuave(-0.05, -0.85, luz)
  for (let i = 0; i < 3; i += 1) {
    const base = FUNDO_DO_DUTO[i] + (BRILHO_AZULADO[i] - FUNDO_DO_DUTO[i]) * limitar01(brilho)
    s[i] = base + (PAREDE_DO_DUTO[i] - base) * parede * 0.85
  }
}

/** A tinta do anel: a face meio boleada, a faixa clara comprida em cima à esquerda, a beira gasta e a ferrugem. */
function pinturaDoAnel(t: Tintas, estado: EstadoDoVentilador): Pintura {
  const largura = ANEL.fora - ANEL.dentro
  const passo = VOLTA / REBITES
  const centros: Ponto[] = Array.from({ length: REBITES }, (_, i): Ponto => [Math.cos(FASE_DOS_REBITES + i * passo) * ANEL.rebites, Math.sin(FASE_DOS_REBITES + i * passo) * ANEL.rebites])
  // Quanto cada rebite enferruja: os de baixo mais (a água desce), uns poucos de cima também; nunca todos iguais.
  const ferrugem = centros.map(([, cy], i) => {
    const sorte = hash(i, 3, 7713)
    const baixo = passoSuave(-40, 120, cy)
    return sorte < 0.18 + 0.5 * baixo ? 0.45 + 0.55 * hash(i, 5, 7714) : 0
  })
  const maisFerrugem = estado === 'parado' ? 1.25 : 1
  return (x, y, s, p) => {
    const r = modulo(x, y)
    const q = (r - ANEL.dentro) / largura
    const luz = paraALuz(x, y, r)
    const boleado = (q - 0.45) * 2
    const faixa = Math.exp(-((q - 0.64) * (q - 0.64)) / 0.032) * passoSuave(0.05, 0.95, luz)
    tingir(s, t.anel, 0.27 + 0.12 * luz * boleado + 0.05 * luz + 0.2 * faixa + chapada(x, y, p))
    // A beira gasta: o ferro aparece por baixo da tinta nas duas quinas, mais na de fora e embaixo (onde se esbarra).
    const naBeira = Math.max(passoSuave(0.86, 0.99, q), passoSuave(0.12, 0.01, q) * 0.7)
    const gasto = naBeira * passoSuave(0.02, 0.2, ruido(x * 0.09 + p.su, y * 0.09 + p.sv) + 0.12 * passoSuave(0, 150, y))
    sujar(s, FERRO_GASTO, gasto * 0.8)
    // A ferrugem escorrida: a língua desce de cada rebite enferrujado.
    const i = Math.round((Math.atan2(y, x) - FASE_DOS_REBITES) / passo)
    const j = (i + REBITES) % REBITES
    const forca = ferrugem[j] * maisFerrugem
    if (forca > 0) {
      const [cx, cy] = centros[j]
      const dx = x - cx
      const dy = y - cy
      if (dy > -2) {
        const fonte = Math.exp(-(dx * dx) / 14) * Math.exp(-(dy > 0 ? dy : 0) / 15) * forca
        sujar(s, FERRUGEM, 0.78 * escorrido(x * 1.3, y, fonte * 1.6, p))
      }
    }
    // O furo do rebite que caiu: escuro, com a ferrugem em volta.
    const [fx, fy] = centros[REBITE_QUE_FALTA]
    const df = modulo(x - fx, y - fy)
    if (df < 6) {
      sujar(s, FERRUGEM, 0.5 * passoSuave(6, 2.6, df))
      if (df < 1.9) tingir(s, t.anel, 0.02)
    }
  }
}

/** Os rebites: a cabeça redonda pintada junto com o anel, uns enferrujados. */
function pinturaDosRebites(t: Tintas): Pintura {
  const passo = VOLTA / REBITES
  return (x, y, s, p) => {
    const i = Math.round((Math.atan2(y, x) - FASE_DOS_REBITES) / passo)
    const sorte = hash(i, 11, 7715)
    tingir(s, t.anel, 0.4 + (sorte - 0.5) * 0.1 + ruido(x * 0.5 + p.su, y * 0.5 + p.sv) * 0.06)
    if (sorte < 0.3) sujar(s, FERRUGEM, 0.35 + sorte)
  }
}

/** As chapas de canto: a tinta mais escura e gasta, com a ferrugem juntando nas de baixo. */
function pinturaDasChapas(t: Tintas): Pintura {
  return (x, y, s, p) => {
    const luz = paraALuz(x, y, modulo(x, y))
    tingir(s, t.anel, 0.17 + 0.04 * luz + chapada(x * 1.2, y * 1.2, p))
    sujar(s, FERRO_GASTO, 0.32)
    const baixo = passoSuave(100, 168, y)
    const mancha = ruido(x * 0.06 + p.su, y * 0.06 + p.sv) + 0.4 * ruido(x * 0.19 + p.sv, y * 0.19 + p.su)
    sujar(s, FERRUGEM, 0.55 * passoSuave(0.05, 0.3, mancha + 0.28 * baixo - 0.1))
  }
}

/** As abas dobradas: a quina pega luz, a tinta gasta na beira. */
function pinturaDasAbas(t: Tintas): Pintura {
  return (x, y, s, p) => {
    tingir(s, t.anel, 0.3 + 0.05 * paraALuz(x, y, modulo(x, y)) + chapada(x * 1.5, y * 1.5, p))
    sujar(s, FERRO_GASTO, 0.5 * passoSuave(0.1, 0.3, ruido(x * 0.12 + p.sv, y * 0.12 + p.su)))
  }
}

/** O ferro de um tom só, com um nada de pincelada (parafusos, grampos). */
function ferroDeTom(tons: EscalaDeTons, tom: number, ferrugem: number): Pintura {
  return (x, y, s, p) => {
    tingir(s, tons, tom + ruido(x * 0.35 + p.su, y * 0.35 + p.sv) * 0.07)
    if (ferrugem > 0) sujar(s, FERRUGEM, ferrugem * passoSuave(-0.05, 0.25, ruido(x * 0.4 + p.sv, y * 0.4 + p.su)))
  }
}

/**
 * As pás: a metade da frente (no sentido do giro) clara, a de trás escura, e a divisa corre para a beira da frente na
 * ponta (a torção). A beira da frente é polida pelo ar; no parado, a ferrugem em manchas e escorrida dos parafusos e a
 * poeira nas beiras que olham para cima.
 */
function pinturaDasPas(t: Tintas, estado: EstadoDoVentilador, giro: number): Pintura {
  const parado = estado === 'parado'
  const fontes: Ponto[] = []
  for (let i = 0; i < PAS.quantas; i += 1) for (const r of PARAFUSOS_DA_PA) fontes.push(noMeioDaPa(i, r, giro))
  const tomDaPa = Array.from({ length: PAS.quantas }, (_, i) => (hash(i, 7, 7721) - 0.5) * 0.06)
  const ferrugemDaPa = Array.from({ length: PAS.quantas }, (_, i) => 0.55 + 0.45 * hash(i, 9, 7722))
  return (x, y, s, p) => {
    acharNaPa(x, y, giro)
    const { r, t: ao, a, w, i, rumo } = NA_PA
    const q = a / (w > 1e-3 ? w : 1e-3)
    const longo = limitar01(ao)
    // A torção: a divisa sai rente à beira de trás na raiz e corre até quase a da frente na ponta.
    const divisa = -0.42 + 0.95 * longo * longo
    const frente = passoSuave(divisa - 0.06, divisa + 0.06, q)
    let tom = 0.03 + 0.03 * longo + 0.05 * passoSuave(divisa - 0.5, divisa, q) + frente * (0.34 + 0.1 * Math.sin(longo * Math.PI))
    tom += 0.14 * passoSuave(0.84, 0.97, q) * (0.4 + 0.6 * frente)
    tom += 0.04 * passoSuave(-0.8, -0.96, q)
    tom += pincelada(r * 1.1, a * r * 1.2, p) * 0.5 + tomDaPa[i]
    tingir(s, t.pas, tom)
    if (!parado) return
    // A ferrugem: manchas mais na ponta e na metade de trás, e a língua que desce de cada parafuso da raiz.
    const mancha = ruido(x * 0.045 + p.su, y * 0.045 + p.sv) + 0.5 * ruido(x * 0.14 + p.sv, y * 0.14 + p.su)
    const naBeira = passoSuave(0.55, 0.95, Math.abs(q)) * 0.18 + 0.2 * passoSuave(0.45, 1, longo)
    let ferr = passoSuave(0.08, 0.34, mancha + naBeira + 0.1 * (1 - frente) - 0.12) * 0.62
    for (let j = i * PARAFUSOS_DA_PA.length; j < (i + 1) * PARAFUSOS_DA_PA.length; j += 1) {
      const dx = x - fontes[j][0]
      const dy = y - fontes[j][1]
      if (dy > -2 && dy < 60 && dx > -8 && dx < 8) ferr = Math.max(ferr, 0.8 * escorrido(x * 1.2, y, Math.exp(-(dx * dx) / 10) * Math.exp(-(dy > 0 ? dy : 0) / 22) * 1.7, p))
    }
    sujar(s, FERRUGEM, ferr * ferrugemDaPa[i])
    // A poeira assenta nas beiras que olham para cima.
    const beira = passoSuave(0.62, 0.97, Math.abs(q))
    const normalY = q > 0 ? Math.cos(rumo) : -Math.cos(rumo)
    sujar(s, POEIRA, 0.5 * beira * passoSuave(0.05, -0.7, normalY))
  }
}

/** O cubo, igual em toda a volta (a luz dele vem da veladura parada): a aba, o degrau e o domo. */
function pinturaDoCubo(t: Tintas): Pintura {
  return (x, y, s, p) => {
    const q = modulo(x, y) / CUBO.raio
    const tom = 0.27 + 0.1 * passoSuave(0.62, 0.8, q) - 0.12 * passoSuave(0.9, 1, q) - 0.06 * passoSuave(0.6, 0.5, q) * passoSuave(0.45, 0.55, q)
    tingir(s, t.pas, tom + ruido(x * 0.25 + p.su, y * 0.25 + p.sv) * 0.05)
  }
}

function pinturaDoDomo(t: Tintas): Pintura {
  return (x, y, s, p) => {
    const q = modulo(x, y) / CUBO.domo
    tingir(s, t.pas, 0.42 - 0.16 * q * q + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.05)
  }
}

/** A veladura do cubo: o claro em cima à esquerda e o escuro embaixo à direita, parados enquanto o cubo gira. */
const pinturaDaVeladura: Pintura = (x, y, s) => {
  const r = modulo(x, y)
  const q = r / (CUBO.raio + 0.6)
  const luz = paraALuz(x, y, r)
  const claro = (luz > 0 ? luz : 0) * passoSuave(0.12, 0.55, q) * passoSuave(1, 0.82, q)
  const escuro = (luz < 0 ? -luz : 0) * passoSuave(0.3, 0.95, q)
  const cor = claro >= escuro ? LUZ_DA_VELADURA : ESCURO_DA_VELADURA
  s[0] = cor[0]
  s[1] = cor[1]
  s[2] = cor[2]
  s[5] = claro >= escuro ? 0.26 * claro : 0.42 * escuro
}

/** As barras da grade: o ferro escuro com o fio de luz; no parado, a poeira em cima. */
function pinturaDasBarras(t: Tintas, estado: EstadoDoVentilador): Pintura {
  return (x, y, s, p) => {
    let perto = BARRAS[0]
    for (const yb of BARRAS) if (Math.abs(y - yb) < Math.abs(y - perto)) perto = yb
    tingir(s, t.ferro, 0.34 + pincelada(x * 1.4, (y - perto) * 3, p) * 0.6)
    if (estado === 'parado') sujar(s, POEIRA, 0.45 * passoSuave(0.4, -1.8, y - perto))
  }
}

/** As penas da ave: o pardo escuro, a asa mais escura, e a poeira por cima de tudo. */
function pinturaDaPena(t: Tintas, tom: number): Pintura {
  return (x, y, s, p) => {
    tingir(s, t.pena, tom + ruido(x * 0.6 + p.su, y * 0.9 + p.sv) * 0.12)
    sujar(s, POEIRA, 0.16 + 0.14 * passoSuave(-0.1, 0.25, ruido(x * 0.3 + p.sv, y * 0.3 + p.su)))
  }
}

/** A mortalha de poeira: o cinza fino sobre a ave e o montinho na aba, translúcido e macio. */
const pinturaDaMortalha: Pintura = (x, y, s, p) => {
  s[0] = POEIRA[0]
  s[1] = POEIRA[1]
  s[2] = POEIRA[2]
  s[5] = 0.3 * passoSuave(-0.1, 0.3, ruido(x * 0.22 + p.su, y * 0.22 + p.sv))
}

// ---------- as partes ----------

/** As quatro quinas, cada uma com a sua janela justa. */
const QUINAS: readonly (readonly [1 | -1, 1 | -1])[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]]

/** A parte fixa: a sombra na parede, as cantoneiras, o fundo do duto, o anel com os rebites e, no parado, a ave. */
function porAParteFixa(q: Prancheta, t: Tintas, estado: EstadoDoVentilador): void {
  const { cena, k } = q
  const casco = uniao(disco(0, 0, ANEL.fora), formaDasChapas())
  cena.sombras.push({ forma: naEscala(casco, k), z: SOMBRA_NA_PAREDE.distancia * k, solta: true, suave: SOMBRA_NA_PAREDE.borda * k, forca: SOMBRA_NA_PAREDE.forca })
  const [chapas, abas, parafusos] = [formaDasChapas(), formaDasAbas(), formaDosParafusosDoCanto()]
  const [pChapa, pAba, pParafuso] = [pinturaDasChapas(t), pinturaDasAbas(t), ferroDeTom(t.ferro, 0.42, estado === 'parado' ? 0.5 : 0.3)]
  QUINAS.forEach(([sx, sy], i) => {
    por(q, naQuina(chapas, sx, sy), pChapa, { bisel: 1.6, contorno: 0.26, semente: 77001 + i * 4 })
    por(q, naQuina(abas, sx, sy), pAba, { bisel: 2.2, contorno: 0.26, semente: 77002 + i * 4, projeta: { dist: 2, forca: 0.32 } })
    por(q, naQuina(parafusos, sx, sy), pParafuso, { bisel: 1.6, contorno: 0.24, metal: 0.3, semente: 77003 + i * 4, projeta: { dist: 1.2, forca: 0.3 } })
  })
  por(q, disco(0, 0, ANEL.dentro + 1.5), pinturaDoFundo, { bisel: 0, contorno: 0, semente: 77020 })
  por(q, aro(ANEL.dentro, ANEL.fora), pinturaDoAnel(t, estado), { bisel: 3.2, contorno: 0.26, metal: 0.18, semente: 77021, projeta: { dist: 7, forca: 0.5, suave: 2.5 } })
  por(q, formaDosRebites(), pinturaDosRebites(t), { bisel: RAIO_DO_REBITE * 0.85, contorno: 0.22, metal: 0.25, semente: 77022 })
  if (estado === 'parado') porAAve(q, t)
}

/**
 * A ave morta deitada de costas na aba de baixo da cantoneira da esquerda: o corpo, a cabeça com o bico, a cauda em
 * leque e a asa aberta para o alto, com as penas da ponta separadas (a silhueta que diz ave de longe); os pés para cima
 * e um véu de poeira só em manchas. Do tamanho de uma pomba: com 0,3 casa e a poeira por cima, virava borrão.
 */
function porAAve(q: Prancheta, t: Tintas): void {
  const [ax, ay] = AVE
  const em = (pontos: readonly (readonly [number, number])[]): Forma => poligono(pontos.map(([u, v]): Ponto => [ax + u, ay + v]))
  const corpo = elipseGirada(ax, ay, 10, 6, -0.35)
  const cabeca = disco(ax - 10.5, ay + 4.2, 4.4)
  const bico = em([[-14.2, 3.6], [-19.2, 6.4], [-14, 6.6]])
  const cauda = em([[6.5, -2.5], [17.5, -5.5], [19.5, -1.2], [18.2, 3.6], [7.5, 3.4]])
  const asa = em([[-3, -3.5], [4, -11], [12, -18], [21, -24.5], [20, -19.5], [23, -18.2], [18.5, -14.2], [21, -12.4], [15.5, -9.6], [17, -7.2], [9.5, -4.6], [4, -0.8]])
  const pes = uniao(capsula(ax - 3, ay - 4, ax - 6.5, ay - 10.5, 0.8), capsula(ax + 0.5, ay - 4.5, ax - 1.5, ay - 11, 0.8))
  por(q, uniao(uniao(corpo, cauda), uniao(cabeca, bico)), pinturaDaPena(t, 0.42), { bisel: 3, contorno: 0.26, semente: 77100, projeta: { dist: 1.8, forca: 0.38, suave: 1 } })
  por(q, asa, pinturaDaAsa(t), { bisel: 1.8, contorno: 0.26, semente: 77101, projeta: { dist: 1.4, forca: 0.34, suave: 1 } })
  por(q, pes, pinturaDaPena(t, 0.28), { bisel: 0.5, contorno: 0.2, semente: 77102 })
  // O véu de poeira em manchas por cima e o montinho que juntou na chapa, rente ao corpo.
  por(q, uniao(elipseGirada(ax + 2, ay - 3, 18, 9, -0.5), elipseGirada(ax + 1, ay + 9, 20, 2.4, 0)), pinturaDaMortalha, { bisel: 0, contorno: 0, suave: 2.2, semente: 77103 })
}

/** A asa aberta: a pena escura, o encontro mais claro junto do corpo e a ponta de cada pena clareando. */
function pinturaDaAsa(t: Tintas): Pintura {
  const [ax, ay] = AVE
  return (x, y, s, p) => {
    const [u, v] = [x - ax, y - ay]
    // Ao comprido da asa (do corpo para a ponta) e as penas da ponta, separadas, cada uma com a beira clara.
    const ao = (u * 0.68 - v * 0.73) / 30
    const pena = Math.abs(Math.sin((u * 0.73 + v * 0.68) * 0.62))
    tingir(s, t.pena, 0.2 + 0.14 * passoSuave(0.25, 0, ao) + 0.12 * passoSuave(0.55, 0.95, ao) * passoSuave(0.55, 0.95, pena) + ruido(x * 0.7 + p.su, y * 0.7 + p.sv) * 0.08)
    sujar(s, POEIRA, 0.12)
  }
}

/** O que gira: as seis pás, os parafusos da raiz, o cubo com os seus parafusos, o domo e o parafuso de orelhas. */
function porORotor(q: Prancheta, t: Tintas, estado: EstadoDoVentilador, giro: number): void {
  const parado = estado === 'parado'
  por(q, formaDasPas(giro), pinturaDasPas(t, estado, giro), { bisel: 2.2, contorno: 0.26, metal: 0.32, semente: 77200, projeta: { dist: 8, forca: 0.5, suave: 3 } })
  const naRaiz: (readonly [number, number, number])[] = []
  for (let i = 0; i < PAS.quantas; i += 1) for (const r of PARAFUSOS_DA_PA) naRaiz.push([...noMeioDaPa(i, r, giro), giro + i * SETOR])
  por(q, cabecasSextavadas(naRaiz, 3.1), ferroDeTom(t.pas, 0.5, parado ? 0.55 : 0.15), { bisel: 1.2, contorno: 0.24, metal: 0.35, semente: 77201, projeta: { dist: 1, forca: 0.3 } })
  // O cubo: sem chanfro (a luz dele é a veladura); a sombra dele cai nas pás e anda com elas.
  por(q, disco(0, 0, CUBO.raio), pinturaDoCubo(t), { bisel: 0, contorno: 0.3, semente: 77202, projeta: { dist: 5, forca: 0.45, suave: 2 } })
  const noCubo = Array.from({ length: 6 }, (_, i): readonly [number, number, number] => {
    const a = giro + (i + 0.5) * SETOR
    return [Math.cos(a) * CUBO.parafusos, Math.sin(a) * CUBO.parafusos, a]
  })
  por(q, cabecasSextavadas(noCubo, 3.3), ferroDeTom(t.pas, 0.52, parado ? 0.4 : 0.1), { bisel: 1.3, contorno: 0.24, metal: 0.35, semente: 77203, projeta: { dist: 1, forca: 0.3 } })
  por(q, disco(0, 0, CUBO.domo), pinturaDoDomo(t), { bisel: 0, contorno: 0.26, semente: 77204, projeta: { dist: 2.5, forca: 0.35, suave: 1.5 } })
  // O parafuso de orelhas: as duas orelhas largas na ponta e o miolo redondo com a ponta da rosca.
  const ang = ORELHAS + giro
  const [ux, uy] = [Math.cos(ang), Math.sin(ang)]
  const orelha = (lado: 1 | -1): Forma => {
    const pontos: readonly Ponto[] = [[3.2, -1.9], [8.2, -2.5], [13.4, -6.1], [16.9, -5.6], [18.4, -1.8], [18.4, 1.4], [17, 5.4], [13.6, 5.9], [8.2, 2.5], [3.2, 1.9]]
    return poligono(pontos.map(([a, b]): Ponto => [lado * (a * ux - b * uy), lado * (a * uy + b * ux)]))
  }
  por(q, uniao(orelha(1), orelha(-1)), ferroDeTom(t.pas, 0.5, parado ? 0.4 : 0), { bisel: 1.1, contorno: 0.26, metal: 0.4, semente: 77205, projeta: { dist: 2.2, forca: 0.4, suave: 1 } })
  por(q, disco(0, 0, 6.4), ferroDeTom(t.pas, 0.46, 0), { bisel: 2.6, contorno: 0.26, metal: 0.4, semente: 77206, projeta: { dist: 1.5, forca: 0.35 } })
  por(q, disco(0, 0, 2.6), ferroDeTom(t.pas, 0.2, parado ? 0.5 : 0), { bisel: 0.8, contorno: 0.2, semente: 77207 })
}

/** A grade parada por cima: a veladura do cubo, as três barras e os grampos aparafusados no anel. */
function porAGrade(q: Prancheta, t: Tintas, estado: EstadoDoVentilador): void {
  por(q, disco(0, 0, CUBO.raio + 0.6), pinturaDaVeladura, { bisel: 0, contorno: 0, semente: 77300 })
  const pBarra = pinturaDasBarras(t, estado)
  BARRAS.forEach((yb, i) => por(q, formaDaBarra(yb), pBarra, { bisel: RAIO_DA_BARRA * 0.9, contorno: 0.26, metal: 0.4, semente: 77301 + i, projeta: { dist: 6, forca: 0.42, suave: 1.5 } }))
  const pGrampo = ferroDeTom(t.ferro, 0.38, estado === 'parado' ? 0.45 : 0.25)
  const pCabeca = ferroDeTom(t.ferro, 0.5, 0)
  pousos().forEach(([gx, gy], i) => {
    por(q, caixa(gx - GRAMPO.meioX, gy - GRAMPO.meioY, gx + GRAMPO.meioX, gy + GRAMPO.meioY, 1.2), pGrampo, { bisel: 1.5, contorno: 0.26, metal: 0.3, semente: 77310 + i * 2, projeta: { dist: 1.6, forca: 0.34 } })
    por(q, cabecasSextavadas([[gx, gy, 0.2 + gy * 0.01]], 2.6), pCabeca, { bisel: 1, contorno: 0.22, metal: 0.4, semente: 77311 + i * 2 })
  })
}

// ---------- a peça ----------

/** O ventilador (ou só uma das partes do que gira) no estado pedido. */
function ventiladorNo(estado: EstadoDoVentilador, parte: Parte): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const q: Prancheta = { c, cena, k }
    const t: Tintas = {
      anel: tintaVelha(c.m.anel.rgb),
      pas: tonsDoMetal(c.m.pas.rgb),
      ferro: tonsDoMetal(materialDaPeca('ferro').rgb),
      pena: tonsDe(PENA, [1, 1, 1], 0.35),
    }
    cena.corDoPiso = FUNDO_DO_DUTO
    const giro = GIRO_DAS_PAS[estado]
    if (parte === 'inteira' || parte === 'fixa') porAParteFixa(q, t, estado)
    if (parte === 'inteira' || parte === 'gira') porORotor(q, t, estado, giro)
    if (parte === 'inteira' || parte === 'grade') porAGrade(q, t, estado)
  }
}

/** O ventilador inteiro em cada versão (a das versões usa esta). */
export function ventiladorGiganteNo(estado: EstadoDoVentilador): MontarMovel {
  return ventiladorNo(estado, 'inteira')
}

export const montarVentiladorGigante: MontarMovel = ventiladorNo('girando', 'inteira')
/** Na `girando`: a parte fixa (a moldura, o fundo do duto, o anel), o rotor que gira por cima e a grade parada no alto. */
export const montarVentiladorGiganteFixo: MontarMovel = ventiladorNo('girando', 'fixa')
export const montarVentiladorGiganteQueMexe: MontarMovel = ventiladorNo('girando', 'gira')
export const montarVentiladorGiganteGrade: MontarMovel = ventiladorNo('girando', 'grade')
/** As pás e o cubo dão uma volta a cada 2,4 s em volta do meio da pegada. */
export const ANIMACAO_DO_VENTILADOR_GIGANTE: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5, y: 0.5 }, periodoMs: VOLTA_MS }
/** A grade fica parada POR CIMA das pás: o `oscilar` de abertura zero (nada de animador novo). */
export const ANIMACAO_DA_GRADE_DO_VENTILADOR: AnimacaoDoMovel = { animador: 'oscilar', pivo: { x: 0.5, y: 0.5 }, periodoMs: VOLTA_MS, amplitudeGraus: 0 }
