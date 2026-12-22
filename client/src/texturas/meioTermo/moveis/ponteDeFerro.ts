/**
 * PONTE DE FERRO EM MÓDULOS (22/12/2026, item 16; `docs/design/fontes-2026-12-22/`): a passarela de fábrica, vista de cima.
 * Como lê a 25% de zoom: uma fila de quadros claros de ferro, com o miolo mais escuro e um risco de vão entre um e outro.
 *
 * Cada MÓDULO tem 1,3 casa de comprimento pela largura da pegada: a moldura de chapa com um fio claro na dobra e cravos em
 * losango, uma travessa ao comprido e a TELA trançada, por onde se vê o fundo, mais polida na trilha de quem passa. Entre dois
 * módulos fica um vão de 0,1 casa, com dois TIRANTES presos em argolas claras. A ponta da ponte é meio vão com meio
 * tirante: duas pontes encostadas emendam.
 *
 * A ponte corre no lado MAIOR da pegada e estica em número de módulos (um a cada 1,4 casa); a largura estica a tela. As
 * grossuras (moldura, cravo, fio) ficam em px do protótipo.
 *
 * Quatro versões no mesmo tipo (`versoes/ponteDeFerroVersoes.ts`):
 * - DE TELA (a 1ª, `montarPonteDeFerro`);
 * - DE CHAPA LISA: o miolo fechado, vincado em X, com a trilha polida de pisar;
 * - ENFERRUJADA: a ferrugem toma quase tudo, a beira está roída, a tela tem rombos e um tirante partiu;
 * - QUEBRADA: o módulo do meio soltou e pende por um tirante só, cada vez mais fundo, e abre o vão depois dele.
 *
 * O módulo é medido no referencial dele (`Posto`), e a conta vale para o que está reto e para o que pende: a moldura, os
 * cravos e a tela do pendurado encurtam para o fundo com o mesmo desenho.
 *
 * Materiais: `metal` (tudo). A ferrugem é fixa. Sem luz.
 */
import { hash, limitar01, passoSuave, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { anel, cadeia, capsula, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import { BRILHO, cravoEmLosango, enferrujar, ferrugemEm, fio, grao, pintarTela, PISO_DO_FERRO, tonsDoFerro, type Tela, type TonsDoFerro } from './apoioDasPontesDeFerroEDeRocha'

/** A altura da ponte, em casas: a sombra dela no chão. */
export const ALTURA_DA_PONTE_DE_FERRO = 0.4

/** O comprimento de um módulo com o vão dele, em casas. */
const MODULO = 1.4
/** O vão entre dois módulos, a largura da moldura e a da travessa do meio, em px. */
const VAO = 5.6
const MOLDURA = 11.2
const TRAVESSA = 5.2
/** O canto gasto da moldura, em px. */
const CANTO = 1.6
/** Meia diagonal do cravo e a distância entre dois, em px. */
const CRAVO = 4.3
const PASSO_DO_CRAVO = 28
/** O furo da tela, em px, e meia grossura do fio. */
const FURO = 8
const MEIO_FIO = 1.15
/** Meia largura da trilha de quem passa, em px, da beira apagada à cheia. */
const TRILHA = { de: 30, ate: 15 } as const
/** Onde os dois tirantes passam, em fração da meia largura: entre dois cravos. */
const LUGAR_DO_TIRANTE = 0.68
const GROSSURA_DO_TIRANTE = 1.8
const ARGOLA = { fora: 4.6, dentro: 2 } as const

export interface FeitioDaPonteDeFerro {
  readonly miolo: 'tela' | 'chapa'
  /** O limiar da ferrugem: 0,47 = raspada só nas quinas; 0 = tomou metade. */
  readonly ferrugem: number
  /** A beira roída, a tela com rombos e um tirante partido. */
  readonly comida: boolean
  /** O módulo do meio pende por um tirante só. */
  readonly pendurado: boolean
}

// ---------- onde o módulo está ----------

/** Os quatro cantos do módulo na tela: (-u, -v), (+u, -v), (+u, +v) e (-u, +v). */
type Cantos = readonly [Ponto, Ponto, Ponto, Ponto]

/** Do ponto do móvel ao do módulo (px, do meio dele: u ao comprido da ponte, v de través) e de volta. */
interface Posto {
  readonly ler: (x: number, y: number, em: Float64Array) => void
  readonly fora: (u: number, v: number) => Ponto
  /** A luz no referencial do módulo. */
  readonly luz: Ponto
  /** Quantos px da tela mede um px do módulo, nos dois rumos: o pendurado encurta. */
  readonly ku: number
  readonly kv: number
  readonly b: Forma['b']
}

const comprimento = ([ax, ay]: Ponto, [bx, by]: Ponto): number => Math.hypot(bx - ax, by - ay)

/** O retângulo de meia medida `hu` x `hv` levado aos quatro cantos, em perspectiva (reta quando eles são retos). */
function postoNosCantos([p0, p1, p2, p3]: Cantos, hu: number, hv: number, [lx, ly]: Ponto): Posto {
  const [d1x, d1y, d2x, d2y] = [p1[0] - p2[0], p1[1] - p2[1], p3[0] - p2[0], p3[1] - p2[1]]
  const [d3x, d3y] = [p0[0] - p1[0] + p2[0] - p3[0], p0[1] - p1[1] + p2[1] - p3[1]]
  const det = d1x * d2y - d2x * d1y
  const g = (d3x * d2y - d2x * d3y) / det
  const h = (d1x * d3y - d3x * d1y) / det
  const [a, b, c] = [p1[0] - p0[0] + g * p1[0], p3[0] - p0[0] + h * p3[0], p0[0]]
  const [d, e, f] = [p1[1] - p0[1] + g * p1[1], p3[1] - p0[1] + h * p3[1], p0[1]]
  // A matriz de volta (a adjunta serve: a escala some na divisão).
  const [A, B, C] = [e - f * h, c * h - b, b * f - c * e]
  const [D, E, F] = [f * g - d, a - c * g, c * d - a * f]
  const [G, H, I] = [d * h - e * g, b * g - a * h, a * e - b * d]
  const para = ([de, ate]: readonly [Ponto, Ponto]): Ponto => {
    const l = comprimento(de, ate)
    return [(ate[0] - de[0]) / l, (ate[1] - de[1]) / l]
  }
  const [ux, uy] = para([p0, p1])
  const [vx, vy] = para([p0, p3])
  const xs = [p0[0], p1[0], p2[0], p3[0]]
  const ys = [p0[1], p1[1], p2[1], p3[1]]
  return {
    ler(x, y, em) {
      const w = G * x + H * y + I
      em[0] = ((2 * (A * x + B * y + C)) / w - 1) * hu
      em[1] = ((2 * (D * x + E * y + F)) / w - 1) * hv
    },
    fora(u, v) {
      const s = (u / hu + 1) / 2
      const t = (v / hv + 1) / 2
      const w = g * s + h * t + 1
      return [(a * s + b * t + c) / w, (d * s + e * t + f) / w]
    },
    luz: [lx * ux + ly * uy, lx * vx + ly * vy],
    ku: (comprimento(p0, p1) + comprimento(p3, p2)) / (4 * hu),
    kv: (comprimento(p0, p3) + comprimento(p1, p2)) / (4 * hv),
    b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  }
}

// ---------- o módulo ----------

interface Modulo {
  readonly posto: Posto
  readonly hu: number
  readonly hv: number
  readonly numero: number
  /** Quanto o módulo escurece de uma ponta à outra: o pendurado some para o fundo. */
  readonly some: readonly [number, number]
}

interface Oficina {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly t: TonsDoFerro
  readonly feitio: FeitioDaPonteDeFerro
}

const metal = (rgb: Rgb): MaterialDaPeca => ({ classe: 'metal', rgb })

/** O ponto do módulo que está sendo pintado: um lugar só, para não criar um par por pixel. */
const AQUI = new Float64Array(2)

/** Quanto a beira roída entra na chapa, em px, no ponto do módulo. */
const mordida = (numero: number, u: number, v: number): number => Math.max(0, ruido(u * 0.12 + numero * 5, v * 0.12) * 11 - 1.8)

/** O quadro do módulo: cheio, só a moldura, ou a moldura com a travessa do meio. Tudo na régua dele, numa conta só. */
function formaDoQuadro({ posto, hu, hv, numero }: Modulo, como: 'cheio' | 'moldura' | 'travessa', roido: boolean): Forma {
  const { ku, kv } = posto
  const [iu, iv] = [hu - MOLDURA, hv - MOLDURA]
  const travessa = como === 'travessa' ? TRAVESSA / 2 : -hv
  return {
    b: posto.b,
    d(x, y) {
      posto.ler(x, y, AQUI)
      const au = Math.abs(AQUI[0])
      const av = Math.abs(AQUI[1])
      const du = (au - hu) * ku
      const dv = (av - hv) * kv
      const [a, b] = [du + CANTO, dv + CANTO]
      let fora = a > 0 && b > 0 ? Math.sqrt(a * a + b * b) - CANTO : Math.max(du, dv)
      if (roido && fora > -8) fora += mordida(numero, AQUI[0], AQUI[1])
      if (como === 'cheio') return fora
      const furo = Math.max((au - iu) * ku, (av - iv) * kv, (travessa - av) * kv)
      return Math.max(fora, -furo)
    },
  }
}

/** A face acesa do cravo em cima do chanfro ia ao branco: a luz da chapa para aqui, e a da ferrugem um tanto antes. */
const LUZ_NO_MAXIMO = 0.42
const MENOS_NA_FERRUGEM = 0.2

/** Quanto falta de luz no ponto do módulo. */
function escuridao({ hu, hv, some: [de, ate] }: Modulo, u: number, v: number): number {
  return de + (ate - de) * limitar01(0.5 + (0.34 * u) / hu + (0.16 * v) / hv)
}

/** A chapa da moldura: o fio claro da dobra, a ferrugem nas quinas e os cravos. */
function texDaMoldura({ t, feitio }: Oficina, m: Modulo): Textura {
  const { posto, hu, hv, numero } = m
  const meioU = hu - MOLDURA / 2
  const meioV = hv - MOLDURA / 2
  const passoU = (2 * meioU) / Math.max(1, Math.round((2 * meioU) / PASSO_DO_CRAVO))
  const passoV = (2 * meioV) / Math.max(1, Math.round((2 * meioV) / PASSO_DO_CRAVO))
  const tom = (hash(numero, 3, 9103) - 0.5) * 0.07
  return (_u, _v, x, y, _p, s, escala) => {
    posto.ler(x, y, AQUI)
    const u = AQUI[0]
    const v = AQUI[1]
    const daPonta = hu - Math.abs(u)
    const doLado = hv - Math.abs(v)
    const daBeira = Math.min(daPonta, doLado)
    grao(s, u, v, numero)
    s[3] += tom
    // A travessa do meio é a mesma chapa, um tom mais funda.
    if (daBeira > MOLDURA) s[3] -= 0.09
    fio(s, daBeira - 2.2, 0.5, t.luz, 0.62, escala)
    // Raspada nas quinas e, de vez em quando, na beira de fora.
    const naQuina = limitar01(1 - Math.sqrt(daPonta * daPonta + doLado * doLado) / 25)
    const k = ferrugemEm(u, v, numero, feitio.ferrugem - 0.44 * naQuina - 0.1 * limitar01(1 - daBeira / 3))
    enferrujar(s, u, v, k, numero)
    // O cravo mais perto: na moldura das pontas ou na dos lados.
    const naPonta = daPonta < MOLDURA
    if (naPonta || doLado < MOLDURA) {
      const cu = naPonta ? Math.sign(u) * meioU : Math.round((u + meioU) / passoU) * passoU - meioU
      const cv = naPonta ? Math.round((v + meioV) / passoV) * passoV - meioV : Math.sign(v) * meioV
      cravoEmLosango(s, u - cu, v - cv, CRAVO, posto.luz, escala)
    }
    s[3] = Math.min(LUZ_NO_MAXIMO - MENOS_NA_FERRUGEM * k, s[3]) - escuridao(m, u, v)
  }
}

/** Os rombos da tela enferrujada, na régua do módulo: onde (fração da meia medida) e o tamanho, em px. */
const ROMBOS: readonly (readonly [number, number, number])[] = [
  [0.22, 0.44, 13],
  [-0.4, -0.5, 8],
  [0.12, -0.38, 15],
]
/** O tanto da sombra do furo que fica dentro do rombo. */
const SOMBRA_NO_ROMBO = 0.2

/** Quanto sobra da tela no ponto (0 a 1): o rombo tem a beira torta. `folga` = quanto ele é maior, em px. */
function sobraDaTela({ hu, hv, numero }: Modulo, u: number, v: number, folga = 0): number {
  const [fu, fv, raio] = ROMBOS[numero % ROMBOS.length]
  const d = Math.hypot((u - fu * hu) * 0.9, v - fv * hv)
  return passoSuave(raio - 1, raio + 1, d - folga + ruido(u * 0.16 + numero * 9, v * 0.16) * 11)
}

const trilha = (v: number): number => passoSuave(TRILHA.de, TRILHA.ate, Math.abs(v))

/** A tela trançada do miolo. */
function texDaTela({ t, feitio }: Oficina, m: Modulo): Textura {
  const { posto, hu, hv, numero } = m
  const tela: Tela = {
    passoA: (2 * (hu - MOLDURA)) / Math.round((2 * (hu - MOLDURA)) / FURO),
    passoB: (2 * (hv - MOLDURA)) / Math.round((2 * (hv - MOLDURA)) / FURO),
    meia: MEIO_FIO,
    trama: 1,
    fio: t.chapa,
    vao: 0.54,
  }
  const encolhe = (posto.ku + posto.kv) / 2
  const [iu, iv] = [hu - MOLDURA, hv - MOLDURA]
  return (_u, _v, x, y, _p, s, escala) => {
    posto.ler(x, y, AQUI)
    const u = AQUI[0]
    const v = AQUI[1]
    const a = u - iu
    const b = v - iv
    let sobra = 1
    let doFuro = 1
    if (feitio.comida) {
      sobra = sobraDaTela(m, u, v)
      // O furo que perdeu um dos fios abre inteiro: só o fio tem a ponta torta.
      const aberto = sobraDaTela(m, Math.round(a / tela.passoA) * tela.passoA + iu, Math.round(b / tela.passoB) * tela.passoB + iv, FURO / 2) < 0.5
      if (aberto) doFuro = SOMBRA_NO_ROMBO
    }
    pintarTela(tela, a, b, posto.luz[0], posto.luz[1], escala * encolhe, s, sobra, doFuro)
    s[3] += 0.13 * trilha(v) - 0.03
    // Só o fio enferruja: o furo fica como está.
    if (s[5] > 0.7) enferrujar(s, u, v, ferrugemEm(u, v, numero, feitio.ferrugem - (1 - sobra) * 0.5), numero)
    s[3] -= escuridao(m, u, v)
  }
}

/** A chapa lisa: vincada em X para não bater, com a trilha polida no rumo de quem passa. */
function texDaChapa({ t, feitio }: Oficina, m: Modulo): Textura {
  const { posto, hu, hv, numero } = m
  const [iu, iv] = [hu - MOLDURA, hv - MOLDURA]
  const [lu, lv] = posto.luz
  return (_u, _v, x, y, _p, s, escala) => {
    posto.ler(x, y, AQUI)
    const u = AQUI[0]
    const v = AQUI[1]
    grao(s, u, v, numero + 5)
    // Quatro abas, cada uma caindo para o seu lado.
    const doVinco = ((Math.abs(u / iu) - Math.abs(v / iv)) * iu * iv) / Math.hypot(iu, iv)
    s[3] += 0.1 * (doVinco > 0 ? Math.sign(u) * lu : Math.sign(v) * lv)
    fio(s, doVinco - 0.7, 0.45, t.luz, 0.36, escala)
    fio(s, doVinco + 0.5, 0.5, t.fundo, 0.34, escala)
    // A trilha: a chapa polida de tanto pisar, riscada ao comprido.
    const pisada = passoSuave(TRILHA.de, TRILHA.ate, Math.abs(v) + ruido(u * 0.06 + numero * 3, v * 0.06) * 14)
    s[3] += pisada * (0.08 + Math.max(0, ruido(u * 0.035 + numero * 11, v * 1.3)) * 0.24)
    const daBeira = Math.min(iu - Math.abs(u), iv - Math.abs(v))
    // Só na junta com a moldura, onde a água para.
    enferrujar(s, u, v, ferrugemEm(u, v, numero + 3, feitio.ferrugem + 0.16 - 0.42 * limitar01(1 - daBeira / 10)), numero)
    s[3] -= escuridao(m, u, v)
  }
}

function porModulo(o: Oficina, m: Modulo, altura: number): void {
  const { c, cena, t, feitio } = o
  const { posto, hu, hv, numero } = m
  const fechada = feitio.miolo === 'chapa'
  const fora = formaDoQuadro(m, 'cheio', feitio.comida)
  const moldura = formaDoQuadro(m, fechada ? 'moldura' : 'travessa', feitio.comida)
  // No ar: a sombra da moldura cai afastada e firme (aparece pelos furos), a da tela é mais fraca.
  if (!fechada) cena.sombras.push({ forma: moldura, z: altura, forca: 0.34, suave: 2.2, solta: true })
  cena.sombras.push({ forma: fora, z: altura, forca: fechada ? 0.32 : 0.15, suave: 3, solta: true })
  // O miolo entra 1 px por baixo da moldura.
  const [iu, iv] = [hu - MOLDURA + 1, hv - MOLDURA + 1]
  const miolo: Forma = {
    b: posto.b,
    d(x, y) {
      posto.ler(x, y, AQUI)
      return Math.max((Math.abs(AQUI[0]) - iu) * posto.ku, (Math.abs(AQUI[1]) - iv) * posto.kv)
    },
  }
  cena.partes.push(
    fechada
      ? c.peca(miolo, metal(t.chapa), { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 0.9, semente: 20 + numero, textura: texDaChapa(o, m) })
      : c.peca(miolo, metal(t.meio), { tabua: 0, bisel: 0, contorno: 0, metal: 0, semente: 20 + numero, textura: texDaTela(o, m) }),
    c.peca(moldura, metal(t.chapa), { tabua: 0, bisel: 1.8, contorno: 0.3, metal: BRILHO, semente: 40 + numero, textura: texDaMoldura(o, m), projeta: { dist: 3.4, forca: 0.38, suave: 1.2 } }),
  )
}

// ---------- os tirantes ----------

/** Uma argola clara soldada na moldura. */
function porArgola({ c, cena, t }: Oficina, [x, y]: Ponto, sem: number, escurece = 0): void {
  cena.partes.push(
    c.peca(anel(x, y, ARGOLA.fora, ARGOLA.fora, ARGOLA.dentro, ARGOLA.dentro), metal(t.luz), { tabua: 0, bisel: 1.2, contorno: 0.32, metal: BRILHO, luz: -escurece, semente: sem, projeta: { dist: 1.8, forca: 0.44, suave: 0.8 } }),
  )
}

/** A haste do tirante pelos pontos dados: reta entre as duas argolas, ou o toco torto do que partiu. */
function porHaste({ c, cena, t, feitio }: Oficina, pontos: readonly Ponto[], altura: number, sem: number): void {
  const [de, ate] = [pontos[0], pontos[pontos.length - 1]]
  const forma = pontos.length === 2 ? capsula(de[0], de[1], ate[0], ate[1], GROSSURA_DO_TIRANTE) : cadeia(pontos, GROSSURA_DO_TIRANTE)
  cena.sombras.push({ forma, z: altura, forca: 0.26, suave: 1.4, solta: true })
  cena.partes.push(
    c.peca(forma, metal(t.chapa), {
      tabua: 0,
      bisel: GROSSURA_DO_TIRANTE,
      contorno: 0.3,
      metal: BRILHO,
      semente: sem,
      projeta: { dist: 1.8, forca: 0.36, suave: 0.8 },
      textura: (_u, _v, x, y, _p, s) => enferrujar(s, x, y, ferrugemEm(x, y, sem, feitio.ferrugem - 0.1), sem),
    }),
  )
}

// ---------- a ponte ----------

/**
 * Os cantos do módulo que pende, em fração da meia medida dele, a partir do lugar em que ele estaria: preso em cima à
 * esquerda, torcido, e mais curto e mais estreito para o fundo.
 */
const PENDURADO: Cantos = [
  [-1.13, -0.95],
  [-0.08, -0.97],
  [0.45, 0.7],
  [-0.48, 0.93],
]
const SOME_PARA_O_FUNDO = [0.04, 0.42] as const

export function ponteDeFerroCom(feitio: FeitioDaPonteDeFerro): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = PISO_DO_FERRO
    const deitada = c.w >= c.h
    const [comprida, larga] = deitada ? [c.w, c.h] : [c.h, c.w]
    const n = Math.max(1, Math.round(comprida / (MODULO * c.g)))
    const passo = comprida / n
    const luz = luzNaCoisa(c.giro, 0)
    const o: Oficina = { c, cena, t: tonsDoFerro(c.m.metal), feitio }
    const altura = ALTURA_DA_PONTE_DE_FERRO * c.g
    const [hu, hv] = [(passo - VAO) / 2, larga / 2]
    /** Da régua da ponte (ao comprido, de través) ao ponto do móvel; a conta de volta é a mesma. */
    const naPegada = ([u, v]: Ponto): Ponto => (deitada ? [u, v] : [v, u])
    const doMeio = feitio.pendurado ? Math.floor(n / 2) : -1
    const modulos = Array.from({ length: n }, (_, i): Modulo => {
      const u = (i + 0.5) * passo - comprida / 2
      // Nenhum módulo assenta igual ao outro: um nada de giro e de través.
      const torto = (hash(i, n, 9101) - 0.5) * 0.012
      const sai = (hash(i, n, 9102) - 0.5) * 1.2
      const canto = (k: 0 | 1 | 2 | 3, su: number, sv: number): Ponto => {
        if (i === doMeio) return naPegada([u + PENDURADO[k][0] * hu, PENDURADO[k][1] * hv])
        return naPegada([u + su * hu - torto * sv * hv, sai + sv * hv + torto * su * hu])
      }
      const cantos: Cantos = [canto(0, -1, -1), canto(1, 1, -1), canto(2, 1, 1), canto(3, -1, 1)]
      return { posto: postoNosCantos(cantos, hu, hv, luz), hu, hv, numero: i, some: i === doMeio ? SOME_PARA_O_FUNDO : [0, 0] }
    })
    // O que pende fica por baixo dos vizinhos.
    if (doMeio >= 0) porModulo(o, modulos[doMeio], altura * 0.45)
    modulos.forEach((m, i) => {
      if (i !== doMeio) porModulo(o, m, altura)
    })
    for (let i = 0; i <= n; i += 1) {
      const antes = i > 0 ? modulos[i - 1] : undefined
      const depois = i < n ? modulos[i] : undefined
      const vao = i * passo - comprida / 2
      for (const lado of [-1, 1] as const) {
        const v = lado * LUGAR_DO_TIRANTE * hv
        const sem = 60 + i * 4 + lado
        const naPonta = hu - MOLDURA / 2
        const de = antes?.posto.fora(naPonta, v) ?? naPegada([vao + 1, v])
        const ate = depois?.posto.fora(-naPonta, v) ?? naPegada([vao - 1, v])
        // Na quebrada, só o tirante de cima do lado de lá segurou; na enferrujada, um dos de baixo partiu.
        const partiu = (doMeio >= 0 && ((i === doMeio && lado > 0) || i === doMeio + 1)) || (feitio.comida && i === 1 && lado > 0)
        if (!partiu) porHaste(o, [de, ate], altura, sem)
        else {
          const toco = (ponta: Ponto, rumo: 1 | -1, abre: number): void => {
            const [pu, pv] = naPegada(ponta)
            porHaste(o, [ponta, naPegada([pu + rumo * 5.5, pv + abre * 0.6]), naPegada([pu + rumo * 9.5, pv + abre * 5])], altura, sem + 40)
          }
          if (i - 1 !== doMeio) toco(de, 1, lado)
          if (i !== doMeio) toco(ate, -1, -lado)
        }
        if (antes !== undefined) porArgola(o, de, sem + 80, i - 1 === doMeio ? 0.36 : 0)
        if (depois !== undefined) porArgola(o, ate, sem + 120, i === doMeio ? 0.12 : 0)
      }
    }
  }
}

/** O feitio de partida: a tela, com a ferrugem raspada só nas quinas. */
export const DE_TELA: FeitioDaPonteDeFerro = { miolo: 'tela', ferrugem: 0.47, comida: false, pendurado: false }

export const montarPonteDeFerro: MontarMovel = ponteDeFerroCom(DE_TELA)
