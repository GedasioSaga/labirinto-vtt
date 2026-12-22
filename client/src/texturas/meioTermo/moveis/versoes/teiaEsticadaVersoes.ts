/**
 * As VERSÕES dos fios de teia esticados (22/12/2026, item 16 do goal): a 1ª, inteira, é o desenho de
 * `../teiaEsticada.ts`. As três ocupam a mesma pegada e se esticam do mesmo jeito.
 *
 * - PARTIDA: alguém passou por aqui. Metade dos fios rompeu, com a ponta enrolada de cada lado; a roda perdeu voltas e a
 *   amarra de cima, e um fio comprido caiu no chão.
 * - VÉU: o feixe velho que arriou e cobriu o chão. Um lençol de seda preso nas duas paredes e em pontos do piso, com a
 *   beira em arcos para dentro, as pregas saindo de cada ponto e uns rasgos. O chão continua aparecendo.
 */
import { hash } from '../../../ruido'
import { emGrade, fioFrouxo, naTelaDoGiro, pingo, pontaSolta, type FioDeTeia } from '../apoioDasTeias'
import { G, type MontarMovel } from '../contexto'
import type { Ponto } from '../formas'
import { ruido } from '../motor'
import { abrirFeixe, fioInteiro, no, noFio, porRetalhos, porTeia, raizes, roda, vaoDaPegada, veuDoFeixe, type Feixe, type FioDoFeixe, type Vao } from '../teiaEsticada'
import type { VersoesDesenhadas } from '.'

/** Os fios que romperam, pelo lugar no leque. */
const ROMPIDOS: readonly number[] = [0, 3, 5, 7, 8, 10]

/** O pedaço do fio que ficou preso, da ponta `aqui` até `fica` px dela, mais a ponta enrolada. */
function toco(vao: Vao, fio: FioDoFeixe, doFim: boolean, fica: number, semente: number): FioDeTeia[] {
  const ordem = doFim ? [...fio].reverse() : [...fio]
  const u0 = ordem[0][0]
  const preso = ordem.filter((q, k) => k < 2 || Math.abs(q[0] - u0) <= fica).map(([u, v]) => vao.ponto(u, v))
  const [a, b] = [preso[preso.length - 2], preso[preso.length - 1]]
  const vira = (hash(1, 1, semente) < 0.5 ? 1 : -1) * (2.6 + 2 * hash(2, 1, semente))
  return [
    { pontos: preso, meia: (t) => 0.62 - 0.16 * t, forca: (t) => 0.9 - 0.24 * t },
    { pontos: pontaSolta(b, Math.atan2(b[1] - a[1], b[0] - a[0]) + 0.2 * Math.sign(vira), 10 + 7 * hash(3, 1, semente), vira, 9), meia: 0.44, forca: (t) => 0.68 - 0.18 * t },
  ]
}

/** O fio que caiu: sai do nó e serpenteia pelo chão até passar do meio do vão. */
function fioCaido({ vao, nos }: Feixe): FioDeTeia {
  const [a, b] = nos
  const longe = (b[0] - a[0]) * 0.56
  const passos = Math.max(10, Math.round(longe / 6))
  const pontos = Array.from({ length: passos + 1 }, (_, k): Ponto => {
    const t = k / passos
    const v = a[1] + vao.H * (0.3 * t + 0.13 * Math.sin(t * longe * 0.11) * Math.min(1, t * 4))
    return vao.ponto(a[0] + longe * t, Math.min(vao.H / 2 - 2, v))
  })
  const [p, q] = [pontos[passos - 1], pontos[passos]]
  return { pontos: [...pontos, ...pontaSolta(q, Math.atan2(q[1] - p[1], q[0] - p[0]), 13, -4.4, 9).slice(1)], meia: 0.5, forca: (t) => 0.84 - 0.2 * t }
}

const montarPartida: MontarMovel = (c, cena) => {
  const vao = vaoDaPegada(c)
  const feixe = abrirFeixe(vao)
  const vaoLivre = feixe.nos[1][0] - feixe.nos[0][0]
  const fios = [
    ...feixe.nos.flatMap((q) => [...raizes(vao, q), no(vao, q)]),
    ...feixe.fios.flatMap((fio, i) => {
      if (!ROMPIDOS.includes(i)) return [fioInteiro(feixe, fio, i)]
      const doNo = fio[0][0] <= feixe.nos[0][0] ? toco(vao, fio, false, vaoLivre * (0.12 + 0.24 * hash(i, 1, 2250)), i * 3 + 2251) : []
      return [...doNo, ...toco(vao, fio, true, 46 + 22 * hash(i, 2, 2250), i * 3 + 2252)]
    }),
    // A roda perdeu quase metade das voltas, e a amarra de cima rompeu no meio.
    ...feixe.leques.flatMap((cotovelos, k) => roda(vao, feixe.nos[1 - k], cotovelos, 2220 + k * 5, { rompidas: 0.42, semAmarra: true })),
    fioCaido(feixe),
  ]
  porRetalhos(c, cena, feixe)
  porTeia(c, cena, fios, veuDoFeixe({ ...feixe, fios: feixe.fios.filter((_, i) => !ROMPIDOS.includes(i)) }))
}

/** De quantos em quantos px o lençol se prende no piso, dos dois lados, e o fundo de cada arco da beira (fração do vão). */
const PASSO_DAS_AMARRAS = 0.86 * G
const FUNDO_DO_ARCO = 0.16
const FORCA_DO_LENCOL = 0.42
/** Até onde vai a prega que sai de cada ponto preso (px) e quantas saem dele em volta inteira. */
const ALCANCE_DA_PREGA = 40
const PREGAS = 7

/** Um rasgo: o centro, os dois raios e o giro. A beira dele é repuxada em bicos. */
type Rasgo = readonly [u: number, v: number, ru: number, rv: number, giro: number]

interface Lencol {
  /** Os pontos presos, da parede do começo à do fim: a fila de cima e a de baixo. */
  readonly cima: readonly Ponto[]
  readonly baixo: readonly Ponto[]
  readonly rasgos: readonly Rasgo[]
}

function estenderLencol({ L, H }: Vao): Lencol {
  const fila = (lado: -1 | 1, semente: number): Ponto[] => {
    const quantos = Math.max(3, Math.round(L / PASSO_DAS_AMARRAS) + 1)
    return Array.from({ length: quantos }, (_, i): Ponto => {
      const naParede = i === 0 || i === quantos - 1
      const u = -L / 2 + (L * (i + (naParede ? 0 : (hash(i, 1, semente) - 0.5) * 0.8))) / (quantos - 1)
      return [u, lado * (H / 2 - 1.4 - (naParede ? 0 : H * 0.2 * hash(i, 2, semente)))]
    })
  }
  const quantos = Math.max(1, Math.round(L / (1.9 * G)))
  const rasgos = Array.from({ length: quantos }, (_, k): Rasgo => [
    -L / 2 + (L * (k + 0.44 + 0.3 * hash(k, 3, 2260))) / quantos,
    (hash(k, 4, 2260) - 0.5) * H * 0.3,
    8 + 5 * hash(k, 5, 2260),
    4.4 + 2.4 * hash(k, 6, 2260),
    (hash(k, 7, 2260) - 0.5) * 1.6,
  ])
  return { cima: fila(-1, 2261), baixo: fila(1, 2262), rasgos }
}

/** A beira do lençol entre dois pontos presos: um arco para dentro, tenso como lona de barraca. */
function beira(fila: readonly Ponto[], lado: -1 | 1): Ponto[] {
  return fila.slice(1).flatMap((b, i) => {
    const a = fila[i]
    return fioFrouxo(a, b, 0, -lado * Math.min(10, (b[0] - a[0]) * FUNDO_DO_ARCO), 7).slice(i === 0 ? 0 : 1)
  })
}

/** O raio do rasgo no rumo `a`: cinco bicos, onde um fio ainda segura o pano. */
const RAIO_ENTRE_BICOS = 0.8
const ALTURA_DO_BICO = 0.34
function bico(a: number, k: number): number {
  return RAIO_ENTRE_BICOS + ALTURA_DO_BICO * Math.abs(Math.cos(a * 2.5 + k * 1.3)) ** 3
}

/** Um ponto da beira do rasgo `k`, no rumo `a`, a `r` vezes o raio. */
function noRasgo([fu, fv, ru, rv, giro]: Rasgo, k: number, a: number, r: number): Ponto {
  const x = Math.cos(a) * ru * bico(a, k) * r
  const y = Math.sin(a) * rv * bico(a, k) * r
  return [fu + x * Math.cos(giro) - y * Math.sin(giro), fv + x * Math.sin(giro) + y * Math.cos(giro)]
}

/** Até onde, da beira para dentro, o pano fica mais cheio (px). */
const BEIRA_CHEIA = 5

/** Quantos px o ponto está para fora do rasgo mais próximo (negativo = no buraco). Longe dele, só um valor de sobra. */
function foraDosRasgos(rasgos: readonly Rasgo[], u: number, v: number): number {
  let menor = Infinity
  for (const [k, [fu, fv, ru, rv, giro]] of rasgos.entries()) {
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const x = ((u - fu) * co + (v - fv) * si) / ru
    const y = ((v - fv) * co - (u - fu) * si) / rv
    const r = Math.sqrt(x * x + y * y)
    const sobra = (r - RAIO_ENTRE_BICOS - ALTURA_DO_BICO) * rv
    menor = Math.min(menor, sobra > BEIRA_CHEIA ? sobra : (r - bico(Math.atan2(y, x), k)) * rv)
  }
  return menor
}

/** A altura do pano: sobe em cada ponto preso e desce em pregas que vão dele para o meio. */
function pregas(presos: readonly Ponto[], u: number, v: number): number {
  let soma = 0
  for (const [pu, pv] of presos) {
    const x = u - pu
    const y = v - pv
    const longe = x * x + y * y
    if (longe > ALCANCE_DA_PREGA * ALCANCE_DA_PREGA) continue
    const r = Math.sqrt(longe)
    soma += Math.cos(Math.atan2(y, x * Math.sign(pv || 1)) * PREGAS + pu) * (1 - r / ALCANCE_DA_PREGA) * Math.min(1, r / 5)
  }
  return soma
}

/** O pano: a força dele em cada ponto da peça e o tom, claro no lombo da prega e escuro no fundo. */
function panoDoLencol(vao: Vao, lencol: Lencol, beiras: readonly (readonly Ponto[])[], giro: number): readonly [(x: number, y: number) => number, (x: number, y: number) => number] {
  const presos = [...lencol.cima, ...lencol.baixo]
  const [lx, ly] = naTelaDoGiro(-0.79 * 1.5, -0.61 * 1.5, giro)
  const forca = (x: number, y: number): number => {
    const [u, v] = vao.noVao(x, y)
    const dentro = Math.min(v - noFio(beiras[0], u), noFio(beiras[1], u) - v, foraDosRasgos(lencol.rasgos, u, v))
    if (dentro <= 0) return 0
    const fibra = 0.82 + 0.5 * ruido(u * 0.05, v * 0.5 + 3) + 0.6 * ruido(u * 0.045 + 7, v * 0.05 + 1)
    return FORCA_DO_LENCOL * Math.min(1, dentro / 1.4) * Math.max(0.35, fibra + 0.3 * Math.max(0, 1 - dentro / BEIRA_CHEIA))
  }
  const [hw, hh] = vao.ponto(vao.L / 2, vao.H / 2).map(Math.abs)
  const altura = emGrade((x, y) => pregas(presos, ...vao.noVao(x, y)), [-hw, -hh, hw, hh])
  // A face virada para a luz é a que sobe para o lado dela.
  return [emGrade(forca, [-hw, -hh, hw, hh]), (x, y) => 0.22 + (altura(x - lx, y - ly) - altura(x + lx, y + ly)) * 1.5]
}

/** O pedaço do fio que corre no pano: acaba onde entra num rasgo ou passa da beira do outro lado. */
function noPano(linha: readonly Ponto[], rasgos: readonly Rasgo[], beiras: readonly (readonly Ponto[])[]): readonly Ponto[] {
  const i = linha.findIndex(([u, v], n) => n > 1 && (foraDosRasgos(rasgos, u, v) <= 0 || v < noFio(beiras[0], u) || v > noFio(beiras[1], u)))
  return i < 0 ? linha : linha.slice(0, i)
}

/** O ponto da linha a `longe` px do começo dela; nulo quando ela acaba antes. */
function aPx(linha: readonly Ponto[], longe: number): Ponto | null {
  return linha.find(([u, v]) => Math.hypot(u - linha[0][0], v - linha[0][1]) >= longe) ?? null
}

const montarVeu: MontarMovel = (c, cena) => {
  const vao = vaoDaPegada(c)
  const { L, H } = vao
  const lencol = estenderLencol(vao)
  const beiras = [beira(lencol.cima, -1), beira(lencol.baixo, 1)]
  const naPeca = (linha: readonly Ponto[]): Ponto[] => linha.map(([u, v]) => vao.ponto(u, v))
  const fios: FioDeTeia[] = beiras.map((linha) => ({ pontos: naPeca(linha), meia: 0.55, forca: 0.86 }))
  // De cada ponto preso saem quatro fios para dentro do pano, em leque; um deles atravessa até o outro lado. Duas voltas
  // curtas ligam os quatro: sem elas o lençol lia como couro esticado.
  for (const [i, [pu, pv]] of [...lencol.cima, ...lencol.baixo].entries()) {
    fios.push(pingo(...vao.ponto(pu, pv), 1.5, 0.94))
    const leque = [0, 1, 2, 3].map((k) => {
      const rumo = Math.atan2(-pv, -pu * 0.1) + (k - 1.5) * 0.56 + (hash(i, k, 2270) - 0.5) * 0.5
      const longe = H * (k === 1 ? 1 : 0.42 + 0.4 * hash(i, k + 5, 2270))
      const ate: Ponto = [Math.min(L / 2 - 1, Math.max(-L / 2 + 1, pu + Math.cos(rumo) * longe)), Math.min(H / 2 - 3, Math.max(-H / 2 + 3, pv + Math.sin(rumo) * longe))]
      return noPano(fioFrouxo([pu, pv], ate, (hash(i, k, 2271) - 0.5) * 6, 0, 10), lencol.rasgos, beiras)
    })
    for (const linha of leque) if (linha.length > 1) fios.push({ pontos: naPeca(linha), meia: 0.4, forca: (t) => 0.76 - 0.5 * t })
    for (const altura of [0.26, 0.46]) {
      for (let k = 1; k < leque.length; k += 1) {
        const [a, b] = [aPx(leque[k - 1], H * altura), aPx(leque[k], H * altura)]
        if (a === null || b === null) continue
        const meio: Ponto = [(a[0] + b[0]) / 2 - pu, (a[1] + b[1]) / 2 - pv]
        fios.push({ pontos: naPeca(fioFrouxo(a, b, -meio[0] * 0.14, -meio[1] * 0.14, 5)), meia: 0.36, forca: 0.6 })
      }
    }
  }
  // Na beira de cada rasgo o fio repuxa em bicos; um ou dois ainda atravessam o buraco.
  for (const [k, rasgo] of lencol.rasgos.entries()) {
    fios.push(
      { pontos: naPeca(Array.from({ length: 25 }, (_, i) => noRasgo(rasgo, k, (i / 24) * Math.PI * 2, 1))), meia: 0.4, forca: 0.62 },
      { pontos: naPeca([noRasgo(rasgo, k, 0.6 + k, 1), noRasgo(rasgo, k, 3.3 + k, 1)]), meia: 0.4, forca: 0.66 },
      { pontos: naPeca(pontaSolta(noRasgo(rasgo, k, 4.9 + k, 1), 1.7 + k, 7, 2.6)), meia: 0.38, forca: 0.6 },
    )
  }
  const [veu, tomDoVeu] = panoDoLencol(vao, lencol, beiras, c.giro)
  porTeia(c, cena, fios, veu, tomDoVeu)
}

export const versoesDaTeiaEsticada: VersoesDesenhadas = { partida: montarPartida, veu: montarVeu }
