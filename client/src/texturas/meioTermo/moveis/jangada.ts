/**
 * JANGADA DE TORAS COM VELA de cima (22/12/2026, item 16 do goal; Porto e navio): a balsa que atravessa rio largo e mar
 * calmo. O convés é aberto, e cabe uma luta inteira em cima dele.
 *
 * COMO LÊ A 25%: um tapete de listras pardas de pontas desiguais, com a água entre uma e outra, cortado por três fitas de
 * corda e por uma barra creme atravessada. As duas toras grossas dos lados seguram o desenho.
 *
 * O QUE FAZ DELA UMA JANGADA e não um piso de tábuas: cada tora é roliça (três degraus de luz no lombo), nenhuma acaba no
 * mesmo lugar que a vizinha, e a ponta mostra o corte claro. As frestas são furos de verdade: quem aparece nelas é a água do
 * mapa, na sombra da balsa.
 *
 * ESTICA EM NÚMERO DE TORAS (de 2 x 3 a 8 x 11 casas): a mais larga ganha toras e a mais comprida, amarras. Só o mastro e a
 * vela crescem um pouco com ela.
 *
 * As versões (`versoes/jangadaVersoes.ts`) usam as mesmas toras (`apoioDoBarcoAVela.ts`), amarras e cabeços.
 */
import { hash, passoSuave } from '../../ruido'
import { caixa, type Forma, type Ponto } from './formas'
import { SOMBRA_X, SOMBRA_Y, type Cena } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { curvaPor, degrauDoPlano, deitadoNaPegada, dentro, emGrade, ESCURO_DO_MAR, levarPonto, limitar, liso, paraSombra, pintarNoLugar, porCorda, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { porTiraDeCorda } from './mastroDeCima'
import { degrauDoLombo, madeiraDeBarco, novoFeixe, porFeixe, porRoloDeCorda, porTopoDeTora, porVara, porVelaEnrolada, sombraNoQueEstaEmbaixo, type Amarra, type Feixe, type Tronco } from './apoioDoBarcoAVela'

/** A altura do convés até a água e a da verga, em casas. */
export const ALTURA_DA_JANGADA = 0.25
const ALTURA_DA_VERGA = 1.8

// ---------- a balsa ----------

/** O raio das toras dos lados e os px que cada tora fina ocupa, com a fresta. */
const RAIO_DA_GROSSA = 11.6
const PASSO_DAS_FINAS = 14.5
const FRESTA = 2
/** A tora grossa engrossa e entorta um pouco no caminho: a folga guarda ela dentro da pegada (px). */
const FOLGA_DA_GROSSA = 2
/** Quanto o remo de governo passa das toras, atrás, e quanto a ponta de uma tora fina recua ao acaso. */
const REMO_PARA_FORA = 33
const DESIGUAL = 15

export interface Balsa extends Lugar {
  readonly hw: number
  readonly hh: number
  /** Quanto o mastro e a vela crescem com a pegada: 1 na de partida. */
  readonly k: number
  readonly tons: TonsDaMadeira
  readonly feixe: Feixe
  /** Onde as toras começam e acabam, em média (px). */
  readonly re: number
  readonly vante: number
}

export interface FeitioDaBalsa {
  /** Quantos px sobram atrás das toras. */
  readonly atras?: number
  /** Tira toras do lado de baixo: quantas, e o lugar que elas deixam fica vazio (px). */
  readonly faltam?: number
  readonly sem: number
}

/** As toras que enchem a pegada: duas grossas nos lados e quantas finas couberem no meio. */
export function novaBalsa(c: ContextoDoMovel, { atras = REMO_PARA_FORA, faltam = 0, sem }: FeitioDaBalsa): Balsa {
  const l = deitadoNaPegada(c)
  const grossa = Math.min(RAIO_DA_GROSSA, l.hh * 0.24)
  const miolo = 2 * l.hh - 4 * grossa - 2 * FOLGA_DA_GROSSA - 2
  const finas = Math.max(1, Math.round(miolo / PASSO_DAS_FINAS))
  const passo = miolo / finas
  const [re, vante] = [-l.hw + Math.min(atras, l.hw * 0.3), l.hw - 1]
  const desigual = Math.min(DESIGUAL, l.hw * 0.12)
  const lateral = (lado: number): Tronco => ({ y: lado * (l.hh - grossa - FOLGA_DA_GROSSA), raio: grossa, de: re + 3 * hash(lado + 5, sem, 2441), ate: vante - 5 * hash(lado + 5, sem, 2442), sem: sem + 3 + lado, tom: 2.85, casca: 0.36, flanco: lado })
  const toras: Tronco[] = [lateral(-1)]
  // Nenhuma tora tem a grossura da vizinha: as beiras entre elas andam, e as frestas vão de estreitas a largas.
  const beiras = Array.from({ length: finas + 1 }, (_, i) => -miolo / 2 + passo * (i + (i > 0 && i < finas ? 0.26 * (hash(i, sem, 2443) - 0.5) : 0)))
  for (let i = 0; i < finas; i += 1) {
    const larga = beiras[i + 1] - beiras[i]
    toras.push({
      y: (beiras[i] + beiras[i + 1]) / 2,
      raio: larga / 2 - (FRESTA / 2) * (0.7 + 0.6 * hash(i, sem, 2448)),
      de: re + 5 + desigual * hash(i, sem, 2444),
      ate: vante - 5 - desigual * hash(i, sem, 2445),
      sem: sem + 11 + i * 7,
      tom: 3.15 + 1.5 * (hash(i, sem, 2446) - 0.5),
      casca: hash(i, sem, 2447) < 0.3 ? 0.62 : hash(i, sem, 2447) < 0.6 ? 0.2 : 0,
    })
  }
  toras.push(lateral(1))
  const ficam = faltam > 0 ? toras.slice(0, toras.length - faltam) : toras
  return { ...l, k: limitar(Math.min(l.hw / (3 * G), l.hh / (2 * G)), 0.6, 1.4), tons: madeiraDeBarco(c.m.madeira), feixe: novoFeixe(ficam), re, vante }
}

/** Quanto a água escurece debaixo da balsa, nas frestas e em volta dela, e os px da beira macia. */
const SOMBRA_NA_AGUA = 0.33
const BEIRA_DA_SOMBRA = 2.3

/**
 * A sombra do que boia: a de contato e a que cai de `z` px, com a das frestas (`mais`), numa mancha só. As três têm a mesma
 * força, e o motor passava três vezes pela água da balsa inteira: juntas, uma.
 */
export function porSombraNaAgua(c: ContextoDoMovel, cena: Cena, forma: Forma, z: number, mais: readonly Forma[] = []): void {
  // A sombra cai sempre para o mesmo lado da tela, e a cena ainda vai girar com a peça.
  const [ox, oy] = levarPonto({ x: 0, y: 0, ang: -Math.round(c.giro / 90) * QUARTO }, SOMBRA_X * z, SOMBRA_Y * z)
  const formas = [...mais, forma, levada(forma, { x: ox, y: oy, ang: 0 })]
  const juntas: Forma = {
    b: [Math.min(...formas.map((f) => f.b[0])), Math.min(...formas.map((f) => f.b[1])), Math.max(...formas.map((f) => f.b[2])), Math.max(...formas.map((f) => f.b[3]))],
    d(x, y) {
      let d = Infinity
      for (const f of formas) {
        d = Math.min(d, f.d(x, y))
        // Já no escuro inteiro: as outras não mudam nada.
        if (d < -BEIRA_DA_SOMBRA) return d
      }
      return d
    },
  }
  cena.sombras.push({ forma: juntas, z: 0, suave: BEIRA_DA_SOMBRA, forca: SOMBRA_NA_AGUA })
  // Não escurece nada: diz a altura para a vista 3/4.
  cena.sombras.push({ forma, z, forca: 0 })
}

/** Põe as toras na água: a sombra delas, a água escura nas frestas e o feixe com as amarras. */
export function porBalsa(c: ContextoDoMovel, cena: Cena, b: Balsa, amarras: readonly Amarra[]): void {
  const { feixe } = b
  const [x0, cima, x1, baixo] = feixe.forma.b
  porSombraNaAgua(c, cena, levada(feixe.forma, b), ALTURA_DA_JANGADA * G, [levada(caixa(x0 + DESIGUAL, cima + 5, x1 - DESIGUAL, baixo - 5), b)])
  porFeixe(c, cena, b.tons, feixe, b, { amarras })
}

// ---------- as amarras ----------

/** Uma amarra a cada tantos px de tora. */
const PASSO_DAS_AMARRAS = 1.85 * G

/** As amarras da balsa: a primeira e a última perto das pontas, e nenhuma bem no passo. */
export function amarrasDaBalsa({ re, vante }: Pick<Balsa, 're' | 'vante'>, sem: number): Amarra[] {
  const comprida = vante - re
  const n = Math.max(2, Math.round(comprida / PASSO_DAS_AMARRAS))
  const ponta = limitar(comprida * 0.14, 20, 44)
  return Array.from({ length: n }, (_, i) => ({ x: re + ponta + ((comprida - 2 * ponta) * i) / (n - 1) + (i > 0 && i < n - 1 ? 9 * (hash(i, sem, 2452) - 0.5) : 0), sem: sem * 7 + i }))
}

// ---------- os cabeços e o remo ----------

const RAIO_DO_CABECO = 5.2

/** Um cabeço de amarrar na beira: o toco curto e a volta de cabo que ficou nele. */
export function porCabeco(c: ContextoDoMovel, cena: Cena, b: Lugar, tons: TonsDaMadeira, [x, y]: Ponto, sem: number, comCorda: boolean): void {
  const meio = levarPonto(b, x, y)
  if (comCorda) porRoloDeCorda(c, cena, { x: meio[0], y: meio[1], ang: sem, raio: RAIO_DO_CABECO + 3.9, vao: 0, fio: 3.3, sem, alto: 0, projeta: { dist: 2, forca: 0.38, suave: 1 } })
  porTopoDeTora(c, cena, tons, meio, RAIO_DO_CABECO, sem, { dist: 4.6, forca: 0.44, suave: 1.3 })
}

/** Os seis cabeços: três em cada tora grossa. Na jangada curta, dois. */
export function porCabecos(c: ContextoDoMovel, cena: Cena, b: Balsa, sem: number): void {
  const { feixe, re, vante } = b
  const { toras } = feixe
  const lugares = vante - re > 3.4 * G ? [0.07, 0.47, 0.9] : [0.1, 0.88]
  for (const j of [0, toras.length - 1]) {
    if (toras[j].flanco === undefined) continue
    lugares.forEach((t, i) => {
      const x = re + (vante - re) * (t + 0.03 * (hash(i, sem + j, 2461) - 0.5))
      porCabeco(c, cena, b, b.tons, [x, feixe.eixo(j, x)], sem + j * 5 + i, (i + j) % 2 === 0)
    })
  }
}

/** A pá do remo de governo (px): bem mais larga que a do remo de bote. */
const PA = { comprida: 46, meia: 8.6 } as const
const RAIO_DO_CABO = 2.9

/** O remo de governo, comprido, apoiado na forquilha da popa com a pá na água. */
export function porRemoDeGoverno(c: ContextoDoMovel, cena: Cena, b: Balsa, y: number, ang: number, sem: number): void {
  const comprido = Math.min(2.7 * G, b.hw * 0.96)
  const naPopa = b.re + 7
  const meio = comprido / 2
  // O punho em -x e a pá em +x, para trás da jangada.
  const lugar = dentro(b, -b.hw + 2 + meio * Math.cos(ang), y - meio * Math.sin(ang), Math.PI - ang)
  const meia = (x: number): number => {
    const t = limitar((x - (meio - PA.comprida)) / PA.comprida, 0, 1)
    if (t === 0) return RAIO_DO_CABO - 0.5 * passoSuave(0, -meio, x)
    const abre = RAIO_DO_CABO + (PA.meia - RAIO_DO_CABO) * passoSuave(0, 0.42, t)
    return t > 0.88 ? abre * Math.sqrt(0.35 + 0.65 * Math.max(0, 1 - ((t - 0.88) / 0.12) ** 2)) : abre
  }
  const forma = levada(emGrade([-meio, -PA.meia, meio, PA.meia], 0.6, (px, py) => Math.max(Math.abs(py) - meia(px), Math.abs(px) - meio)), lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  cena.sombras.push({ forma: paraSombra([forma]), z: 12, forca: 0.24 })
  cena.partes.push(
    c.peca(forma, liso(b.tons.escada[4]), {
      bisel: 1.2,
      contorno: 0.2,
      semente: 1 + sem,
      projeta: { dist: 5, forca: 0.42, suave: 1.4 },
      textura: pintarNoLugar(lugar, (px, py, s) => {
        const naPa = passoSuave(meio - PA.comprida, meio - PA.comprida * 0.72, px)
        // A pá é um telhado baixo, com a quina no meio; o cabo é roliço.
        const plano = naPa > 0.5 ? degrauDoPlano(luz, 0, py < 0 ? 0.34 : -0.34) : degrauDoLombo(luz, limitar(py / meia(px), -0.95, 0.95))
        porTom(s, b.tons.escada, 3.95 + plano + 0.8 * veio(px, py, sem) + 0.5 * naPa * passoSuave(1.3, 0.5, Math.abs(py)))
        // A pá passa o dia na água.
        tingir(s, b.tons.escada[1], 0.3 * passoSuave(meio - PA.comprida * 0.6, meio, px))
      }),
    }),
  )
  // A forquilha: dois tocos, um de cada lado do cabo, com a corda que o segura neles.
  const noCabo = y - (naPopa - (-b.hw + 2)) * Math.sin(ang)
  for (const lado of [-1, 1]) porTopoDeTora(c, cena, b.tons, levarPonto(b, naPopa, noCabo + lado * 5.4), 2.9, sem + 3 + lado, { dist: 3, forca: 0.4, suave: 1 })
  porCorda(c, cena, curvaPor([[-1.5, -7], [1, -2.5], [1.5, 2.5], [-1, 7]].map(([dx, dy]) => levarPonto(b, naPopa + dx, noCabo + dy)), 3), 1.5, { sem: sem + 9, projeta: { dist: 1.2, forca: 0.38, suave: 0.7 } })
}

// ---------- o mastro ----------

const RAIO_DO_MASTRO = 10.5
const RAIO_DO_ROLO = 10

/** O pano: do fundo da dobra ao alto dela. */
export const panoDaJangada = (c: ContextoDoMovel) => {
  const [r, g, b] = c.m.pano.rgb
  return [0.52, 0.67, 0.82, 0.95, 1.03, 1.07].map((q) => [r * q, g * q, b * q] as const)
}

/** O pé do mastro: dois calços compridos, um de cada lado dele, amarrados nas toras. */
export function porPeDoMastro(c: ContextoDoMovel, cena: Cena, b: Balsa, x: number): void {
  const { k, tons } = b
  for (const lado of [-1, 1]) {
    porVara(c, cena, tons, { ...dentro(b, x, lado * 16 * k, 0.04 * lado), a: 24 * k, raio: () => 4.4 * k, sem: 91 + lado, tom: 3.5, projeta: { dist: 3, forca: 0.4, suave: 1.2 } })
    for (const ponta of [-1, 1]) porTiraDeCorda(c, cena, b, 0.95 * k, x + ponta * 17 * k, [lado * 16 * k - 5.4 * k, lado * 16 * k + 5.4 * k], 0, 95 + ponta * 3 + lado)
  }
}

/**
 * A verga atravessada com a vela enrolada, e o mastro por cima. A sombra dos dois cai só nas toras: a da água não se via,
 * porque nas frestas ela já está na sombra da balsa.
 */
function porMastroComVela(c: ContextoDoMovel, cena: Cena, b: Balsa, x: number): void {
  const { k, tons } = b
  const pano = panoDaJangada(c)
  const a = Math.min(b.hh * 0.74, 1.55 * G * k)
  const verga = dentro(b, x + 12 * k, 0, -QUARTO)
  const rolo = dentro(verga, 0, 7.6 * k)
  const raio = (t: number): number => (5.2 - 1.9 * Math.abs(t) ** 1.6) * k
  const juntas = paraSombra([levada({ b: [-a, -5.2 * k, a, 18 * k], d: (px, py) => Math.min(Math.max(Math.abs(py) - raio(limitar(px / a, -1, 1)), Math.abs(px) - a), Math.max(Math.abs(py - 7.6 * k) - RAIO_DO_ROLO * k * Math.sqrt(Math.max(0, 1 - (px / a) ** 2)), Math.abs(px) - a * 0.95)) }, verga)])
  sombraNoQueEstaEmbaixo(c, cena, juntas, ALTURA_DA_VERGA * k, 0.3, 3.6)
  porPeDoMastro(c, cena, b, x)
  porVara(c, cena, tons, { ...verga, a, raio, sem: 11, tom: 3.2, projeta: { dist: 3 * k, forca: 0.3, suave: 1.4 } })
  const tiras = [-0.8, -0.44, -0.06, 0.34, 0.76].map((t) => t * a)
  porVelaEnrolada(c, cena, pano, { ...rolo, a: a - 6 * k, larga: RAIO_DO_ROLO * k, tiras, sem: 23, projeta: { dist: 3 * k, forca: 0.34, suave: 1.5 } })
  tiras.forEach((t, i) => porTiraDeCorda(c, cena, verga, k * 0.9, t, [-raio(t / a) - 0.8, (7.6 + RAIO_DO_ROLO * (0.78 - 0.3 * Math.abs(t / a) ** 2.2)) * k], i % 2 === 0 ? 9 * k : 0, 41 + i * 7))
  const meio = levarPonto(b, x, 0)
  const r = RAIO_DO_MASTRO * k
  porRoloDeCorda(c, cena, { x: meio[0], y: meio[1], ang: 1, raio: r + 3.4 * k, vao: 0, fio: 3.4 * k, sem: 27, alto: 0, projeta: { dist: 5 * k, forca: 0.42, suave: 2 } })
  porTopoDeTora(c, cena, tons, meio, r, 29, { dist: 1.6 * k, forca: 0.4, suave: 0.9 })
}

// ---------- a peça de partida ----------

/** Onde o mastro fica, em fração da meia pegada: um pouco à frente do meio. */
export const LUGAR_DO_MASTRO = 0.16
/** Onde o remo de governo cruza a popa, em fração da meia largura. */
export const LUGAR_DO_REMO = 0.3

export const montarJangada: MontarMovel = (c, cena) => {
  const b = novaBalsa(c, { sem: 5 })
  cena.corDoPiso = ESCURO_DO_MAR
  porBalsa(c, cena, b, amarrasDaBalsa(b, 5))
  porCabecos(c, cena, b, 71)
  porRemoDeGoverno(c, cena, b, LUGAR_DO_REMO * b.hh, 0.09, 81)
  porMastroComVela(c, cena, b, LUGAR_DO_MASTRO * b.hw)
}
