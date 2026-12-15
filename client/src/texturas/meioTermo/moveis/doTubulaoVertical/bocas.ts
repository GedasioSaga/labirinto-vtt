/**
 * AS BOCAS DO TUBULÃO EM PÉ (14/12/2026): por onde se vê dentro dele (`tubulaoVertical.ts`).
 *
 * De cima é a boca do cano: a parede de dentro ainda clara do lado de baixo à direita, o escuro e, lá no fundo, um
 * brilho roxo fosco. Na 3/4 o alto do cano some no teto, e quem diz em que pé ele está é a ESCOTILHA da parede da
 * frente: fechada com a mesma tampa de gomos, aberta no escuro, ou com os degraus à vista.
 */
import type { Rgb } from '../../../ruido'
import { cadeia, caixa, dentroDe, elipse, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { naTela, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, PISO_DE_AMEIXA, pintarTom, puxar } from '../doTubulao/chapa'
import { cabecaSextavada } from '../doTubulao/flange'
import { almaDaBoca } from '../doChamine/boca'
import { limitar, quina, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { discosLigados, silhuetaDoCorpo, type VistoNoCorpo } from '../doCorpoEmPe/corpo'
import { escalado, RAIO_DA_ALMA, RAIO_DO_CORPO, type Prumada } from './coluna'
import { argola, LUZ_DE_FRENTE, tampaEmGomos } from './tampa'

/** O roxo do fundo: o da borra que escorre dos canos rompidos (`doTubulao/borra.ts`), sem reflexo. */
const ROXO_DO_FUNDO: Rgb = [0x50, 0x34, 0x68]
const ROXO_DO_MEIO: Rgb = [0x66, 0x47, 0x7c]
const ROXO_DO_ARO: Rgb = [0x7c, 0x62, 0x8e]

/**
 * O brilho fosco do fundo, sem beira: o mais fundo é o mais aceso, e dali ele só tinge a parede, cada vez menos.
 * `longe` = a que distância do meio dele (1 = onde já caiu a um terço).
 */
function brilhoDoFundo(s: Float32Array, longe: number, x: number, y: number): void {
  if (longe >= ATE_ONDE_TINGE) return
  const cai = Math.exp(-longe * longe) - AINDA_NA_BEIRA
  const nevoa = ruido(x * 0.045 + 4, y * 0.045 + 11) + 0.5 * ruido(x * 0.11 + 1, y * 0.11)
  puxar(s, ROXO_DO_FUNDO, limitar(Math.sqrt(Math.max(0, cai)) * 0.86, 0, 0.92))
  puxar(s, ROXO_DO_MEIO, limitar(cai * cai * (0.72 + nevoa * 0.8), 0, 0.8))
}
const ATE_ONDE_TINGE = 2.1
const AINDA_NA_BEIRA = Math.exp(-ATE_ONDE_TINGE * ATE_ONDE_TINGE)

/** As emendas do cano lá embaixo, cada vez mais juntas: o brilho do fundo acende a quina delas. */
const EMENDAS_DO_FUNDO = [51, 39.5, 31] as const
function emendasNoFundo(s: Float32Array, r: number, naLuz: number): void {
  for (const [i, em] of EMENDAS_DO_FUNDO.entries()) {
    const d = r - em
    if (Math.abs(d) > 4) continue
    clarear(s, 1 - 0.15 * naLuz * quina(d - 1.7, 1.7))
    puxar(s, ROXO_DO_ARO, (0.16 + 0.05 * i) * naLuz * quina(d, 1.7))
  }
}

// ---------- de cima ----------

/** Quanto a mão gastou a beira naquele lado da volta: só em cima dos degraus. */
function gastoDeMao(q: Prumada, ux: number, uy: number): number {
  if (q.versao !== 'comEscada') return 0
  const [dx, dy] = naTela(q.quartos, 0, 1)
  return degrau(0.9, 0.985, ux * dx + uy * dy)
}

/** Os degraus, do primeiro ao mais fundo: a que distância do meio, a meia largura, a grossura e quanto o escuro os come. */
const DEGRAUS_DE_CIMA = [
  [69, 16, 2.9, 0],
  [57.5, 14.2, 2.55, 0.26],
  [48, 12.8, 2.25, 0.48],
  [40, 11.6, 2, 0.66],
  [33.4, 10.6, 1.8, 0.8],
] as const
/** Quanto a perna de cada degrau volta para a parede. */
const PERNA_DO_DEGRAU = 8.5

function degrausDeCima(q: Prumada): PecaNaVista[] {
  const { k } = q
  return DEGRAUS_DE_CIMA.map(([longe, meia, grossura, some], i): PecaNaVista => {
    const naPlanta = (x: number, y: number): Ponto => {
      const [tx, ty] = naTela(q.quartos, x, y)
      return [tx * k, ty * k]
    }
    const volta = PERNA_DO_DEGRAU * (1 - some * 0.4)
    const pontos = [naPlanta(-meia, longe + volta), naPlanta(-meia, longe), naPlanta(meia, longe), naPlanta(meia, longe + volta)]
    return {
      forma: cadeia(pontos, grossura * k),
      mat: q.matCorpo,
      o: {
        bisel: grossura * k,
        contorno: 0.3,
        metal: 0,
        semente: 65500 + i,
        projeta: some > 0.5 ? undefined : { dist: 4.5 * k, forca: 0.4, suave: 1.6 * k },
        textura: (_u, _v, X, Y, peca, s) => {
          pintarTom(q.porca, 0.62, s)
          // O meio do degrau é lustrado pelo pé; as pernas enferrujam na parede.
          const [dx, dy] = naTela(q.quartos, 0, 1)
          const naPerna = degrau(longe * k, (longe + volta) * k, X * dx + Y * dy)
          puxar(s, q.corpo.faixa, 0.42 * (1 - naPerna))
          enferrujar(s, limitar(naPerna * 0.8 + degrau(0.08, 0.4, ruido(X * 0.12 + peca.su, Y * 0.12)) * 0.4, 0, 0.8), 0.5, 0.4)
          puxar(s, PISO_DE_AMEIXA, some)
          assentar(s)
        },
      },
    }
  }).reverse()
}

/** A boca do cano: a beira de ferro, o escuro com o brilho no fundo e, na que tem escada, os degraus. */
export function bocaDeCima(q: Prumada): PecaNaVista[] {
  const { k } = q
  const perfil = escalado([[87.4, 164], [87.4, 168.6], [86, 170], [83, 170], [RAIO_DA_ALMA, 168]], k)
  const beira: PecaNaVista = {
    forma: silhuetaDoCorpo(perfil, 0, 0, 0),
    mat: q.matCorpo,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 65030,
      projeta: { dist: 1.8 * k, forca: 0.34, suave: 0.9 },
      textura: texturaDoAnel({
        perfil,
        cx: 0,
        cy: 0,
        olhar: 0,
        tons: q.porca,
        k,
        semente: 65030 + q.semente,
        gomos: 0,
        porCima: (v, _luz, s) => puxar(s, q.corpo.faixa, 0.8 * gastoDeMao(q, v.ux, v.uy) * (1 + ruido(v.ang * 9, 3.1) * 0.6)),
      }),
    },
  }
  const alma = almaDaBoca(
    {
      altura: 0,
      raio: RAIO_DA_ALMA * k,
      olhar: 0,
      tons: q.corpo,
      // A boca é larga: a claridade desce mais fundo que na da chaminé.
      k: 1.7 * k,
      semente: 65400,
      fuligem: 0.15,
      porCima: (x, y, s) => {
        const r = Math.sqrt(x * x + y * y)
        brilhoDoFundo(s, r / (27 * k), x / k, y / k)
        emendasNoFundo(s, r / k, degrau(-0.55, 0.9, (x * 0.79 + y * 0.61) / (r || 1)))
      },
    },
    q.matCorpo,
  )
  return [beira, alma, ...(q.versao === 'comEscada' ? degrausDeCima(q) : [])]
}

// ---------- a escotilha (só na 3/4) ----------

/** A altura do meio dela, a que distância do eixo fica a face, o raio do aro e o do vão (px do protótipo). */
const ALTURA_DA_ESCOTILHA = 65
const FRENTE_DA_ESCOTILHA = 95
const RAIO_DO_ARO = 38
const RAIO_DO_VAO = 27.5
const PORCAS_DO_ARO = 8

/** O chão da luz na chapa em volta da escotilha: o escuro que junta no pé do aro. */
export function emVoltaDaEscotilha(q: Prumada): ((v: VistoNoCorpo, s: Float32Array) => void) | undefined {
  const [, dy] = naTela(q.quartos, 0, 1)
  if (dy < 0.5) return undefined
  return (v, s) => {
    const x = v.ang * RAIO_DO_CORPO * q.k
    const z = v.z - ALTURA_DA_ESCOTILHA * q.k
    const fora = Math.sqrt(x * x + z * z) - RAIO_DO_ARO * q.k
    if (fora > 16 * q.k) return
    // A água que desce pelo aro enferruja a chapa embaixo dele.
    const embaixo = degrau(0.2, -0.9, z / (RAIO_DO_ARO * q.k))
    const onde = degrau(-0.1, 0.36, ruido(x * 0.09 + 3, z * 0.02))
    enferrujar(s, 0.6 * embaixo * onde * (1 - degrau(2 * q.k, (5 + 11 * onde) * q.k, fora)), 0.5, 0.3)
  }
}

/** O pescoço da escotilha: o cano curto que sai da parede. */
function pescoco(q: Prumada, cy: number): PecaNaVista {
  const { k } = q
  const r = RAIO_DO_ARO * k
  const naParede = cy - 10 * k
  return {
    forma: discosLigados(0, naParede, r, 0, cy, r),
    mat: q.matCinta,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 65600,
      projeta: { dist: 8 * k, forca: 0.4, suave: 2.4 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const [a, b] = [X / r, (cy - 5 * k - Y) / r]
        const direta = -0.5 * a + 0.5 * b + 0.1
        pintarTom(q.cinta, direta, s)
        puxar(s, q.cinta.faixa, 0.7 * Math.exp(-((a + 0.45) ** 2) / 0.05) * degrau(0.3, 0.9, b))
        const mancha = ruido(X * 0.07 + peca.su, Y * 0.07)
        enferrujar(s, degrau(0.05, 0.4, mancha) * 0.5, 0.5, direta)
        assentar(s)
      },
    },
  }
}

/** O aro de cobre de frente para quem olha, com as porcas. */
function aro(q: Prumada, cy: number): PecaNaVista[] {
  const { k } = q
  const r = RAIO_DO_ARO * k
  const face: PecaNaVista = {
    forma: elipse(0, cy, r, r),
    mat: q.matCinta,
    o: {
      bisel: 2 * k,
      contorno: 0.32,
      metal: 0,
      semente: 65610,
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X, Y - cy]
        const longe = Math.sqrt(dx * dx + dy * dy) || 1e-6
        const direta = 0.34 - (dx * 0.6 + dy * 0.55) * (0.3 / r)
        pintarTom(q.cinta, direta, s)
        const mancha = ruido(dx * 0.06 + peca.su, dy * 0.06)
        const desce = degrau(0.02, 0.4, ruido(dx * 0.12 + 5, dy * 0.03 + peca.sv) + (dy > 0 ? 0.08 : -0.06))
        enferrujar(s, desce * 0.6, 0.45 + mancha, direta)
        // Na que tem escada, a mão lustrou a beira de baixo.
        if (q.versao === 'comEscada') puxar(s, q.cinta.faixa, 0.72 * degrau(0.72, 0.97, dy / longe) * degrau(0.04 * r, -0.2 * r, longe - 0.86 * r) * (1 + mancha * 0.8))
        clarear(s, 1 + mancha * 0.2)
        assentar(s)
      },
    },
  }
  const doMeio = ((RAIO_DO_ARO + RAIO_DO_VAO) / 2 + 0.4) * k
  const parafusos = Array.from({ length: PORCAS_DO_ARO }, (_, i): PecaNaVista => {
    const ang = ((i + 0.5) / PORCAS_DO_ARO) * Math.PI * 2
    const [x, y] = [Math.sin(ang) * doMeio, cy + Math.cos(ang) * doMeio]
    return {
      forma: cabecaSextavada(x, y, 3.9 * k, ruido(i * 2.7, 8.3) * 2),
      mat: q.matCorpo,
      o: {
        bisel: 1.4 * k,
        contorno: 0.36,
        metal: 0,
        semente: 65620 + i,
        projeta: { dist: 1.6 * k, forca: 0.36, suave: 0.8 },
        textura: (_u, _v, X, Y, _p, s) => {
          pintarTom(q.porca, 0.44 - (X - x + (Y - y)) * (0.04 / k), s)
          assentar(s)
        },
      },
    }
  })
  return [face, ...parafusos]
}

/** O vão aberto: a soleira do pescoço ainda na luz, o escuro do cano e o brilho que vem de baixo. */
function vao(q: Prumada, cy: number): PecaNaVista {
  const { k } = q
  const r = RAIO_DO_VAO * k
  // De quem olha de cima, o fundo do pescoço aparece mais alto que a beira dele.
  const fundo = cy - 8 * k
  return {
    forma: elipse(0, cy, r, r),
    mat: q.matCorpo,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 65640,
      textura: (_u, _v, X, Y, peca, s) => {
        puxar(s, PISO_DE_AMEIXA, 1)
        const naSoleira = Math.sqrt(X * X + (Y - fundo) * (Y - fundo)) - r
        if (naSoleira > 0) {
          const direta = 0.42 + (0.4 * X) / r
          pintarTom(q.cinta, direta, s)
          const mancha = ruido(X * 0.1 + peca.su, Y * 0.1)
          enferrujar(s, 0.2 + degrau(-0.1, 0.4, mancha) * 0.5, 0.5, direta)
          if (q.versao === 'comEscada') puxar(s, q.cinta.faixa, 0.6 * degrau(0.75, 0.2, Math.abs(X) / r))
          clarear(s, 0.72 + 0.28 * degrau(0, 5 * k, naSoleira))
          assentar(s)
          return
        }
        brilhoDoFundo(s, Math.sqrt((X / (16 * k)) ** 2 + ((Y - cy - 14 * k) / (13 * k)) ** 2), X / k, (Y - cy) / k)
      },
    },
  }
}

/** Os cinco degraus que se veem pelo vão: a altura deles (px a partir do meio do vão) e quanto o escuro os come. */
const DEGRAUS_NO_VAO = [
  [-22.4, 0.5],
  [-13.2, 0.26],
  [-4, 0.06],
  [5.2, 0.14],
  [14.4, 0.34],
] as const
const MEIO_DEGRAU_NO_VAO = 11.5

/** Cada degrau é um grampo cravado na parede de lá: a barra vem para quem olha, e as duas pernas voltam para ela. */
function degrausNoVao(q: Prumada, cy: number): PecaNaVista[] {
  const { k } = q
  const pelaBoca: Forma = dentroDe(elipse(0, cy - 8 * k, RAIO_DO_VAO * k, RAIO_DO_VAO * k), elipse(0, cy, RAIO_DO_VAO * k, RAIO_DO_VAO * k))
  return DEGRAUS_NO_VAO.map(([dy, some], i): PecaNaVista => {
    const [y, meia, r] = [cy + dy * k, MEIO_DEGRAU_NO_VAO * k, 1.75 * k]
    const perna = 5.6 * k
    return {
      forma: dentroDe(cadeia([[-meia, y - perna], [-meia, y], [meia, y], [meia, y - perna]], r), pelaBoca),
      mat: q.matCorpo,
      o: {
        bisel: r,
        contorno: 0.3,
        metal: 0,
        semente: 65650 + i,
        textura: (_u, _v, X, Y, peca, s) => {
          pintarTom(q.porca, 0.6, s)
          const naPerna = degrau(y - r * 0.6, y - perna, Y)
          puxar(s, q.corpo.faixa, 0.5 * (1 - naPerna) * degrau(1.05, 0.5, Math.abs(X) / meia))
          enferrujar(s, limitar(naPerna * 0.7 + degrau(0.1, 0.4, ruido(X * 0.14 + peca.su, i * 3.1)) * 0.4, 0, 0.8), 0.5, 0.35)
          puxar(s, PISO_DE_AMEIXA, limitar(some + 0.25 * naPerna, 0, 1))
          assentar(s)
        },
      },
    }
  })
}

/** A escotilha vista de lado, quando o objeto está virado: só o pescoço e a barriga da tampa, saindo da beira da coluna. */
export function escotilhaDeLado(q: Prumada): PecaNaVista[] {
  const [dx] = naTela(q.quartos, 0, 1)
  if (Math.abs(dx) < 0.5) return []
  const { k } = q
  const cy = -ALTURA_DA_ESCOTILHA * k
  const alto = RAIO_DO_ARO * Math.SQRT2 * k
  const [de, ate] = [70 * k * dx, FRENTE_DA_ESCOTILHA * k * dx]
  const lado = (forma: Forma, tons: Prumada['cinta'], semente: number): PecaNaVista => ({
    forma,
    mat: q.matCinta,
    o: {
      bisel: 1.6 * k,
      contorno: 0.34,
      metal: 0,
      semente,
      textura: (_u, _v, X, Y, peca, s) => {
        const t = (Y - cy) / alto
        const direta = 0.36 - 0.5 * t - 0.12 * dx
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, 0.6 * Math.exp(-((t + 0.5) ** 2) / 0.03) * (dx < 0 ? 1 : 0.5))
        enferrujar(s, degrau(0.04, 0.4, ruido(X * 0.08 + peca.su, Y * 0.08)) * 0.5, 0.5, direta)
        assentar(s)
      },
    },
  })
  const pecas = [lado(caixa(Math.min(de, ate), cy - alto, Math.max(de, ate), cy + alto, 2.4 * k), q.cinta, 65660)]
  if (q.versao !== 'fechado') return pecas
  const barriga = 34 * Math.SQRT2 * k
  return [lado(elipse(ate, cy, 7 * k, barriga), q.corpo, 65661), ...pecas]
}

/** A escotilha de frente: fechada, aberta ou com a escada à vista. De lado e de costas, ela não aparece aqui. */
export function escotilha(q: Prumada): PecaNaVista[] {
  const [, dy] = naTela(q.quartos, 0, 1)
  if (dy < 0.5) return []
  const { k } = q
  const cy = (FRENTE_DA_ESCOTILHA - ALTURA_DA_ESCOTILHA) * k
  const base = [pescoco(q, cy), ...aro(q, cy)]
  if (q.versao === 'aberto') return [...base, vao(q, cy)]
  if (q.versao === 'comEscada') return [...base, vao(q, cy), ...degrausNoVao(q, cy)]
  return [
    ...base,
    tampaEmGomos({ cx: 0, cy, raio: 28.6 * k, luz: LUZ_DE_FRENTE, vira: 0, tons: q.corpo, detalhe: 0.62 * q.kd, semente: 65700 + q.semente, projeta: { dist: 2.6 * k, forca: 0.4, suave: 1.2 * k } }, q.matCorpo),
    ...argola({ cx: 0, cy: cy + 2.4 * k, raio: 9.4 * k, grossura: 3.4 * k, luz: LUZ_DE_FRENTE, tons: q.cinta, semente: 65710, grampo: [0, -1] }, q.matCinta),
  ]
}
