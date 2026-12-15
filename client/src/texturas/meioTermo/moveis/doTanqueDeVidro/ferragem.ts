/**
 * A FERRAGEM DO TANQUE DE VIDRO (14/12/2026): a sapata, os dois anéis de latão, os tirantes, o cano que volta da tampa para
 * o pé e as quatro mangueiras, uma em cada canto, que vão do anel de baixo até um engate no chão.
 */
import { dentroDe, elipse, menos } from '../formas'
import { ruido, type Sombra } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { degrau, puxar } from '../doTubulao/chapa'
import { quina, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { barraNoAr, bolaDeFerro } from '../doCorpoEmPe/barras'
import { canoGrosso, luvaDoCano, type PedidoDoCano } from '../doCorpoEmPe/canoGrosso'
import { silhuetaDoCorpo, sombraDoCorpo, type LuzNoCorpo, type Perfil, type Ponto3, type VistoNoCorpo } from '../doCorpoEmPe/corpo'
import { curvaPelos } from '../doLaboratorio/caminho'
import { mangueira, sombraDaMangueira } from '../doLaboratorio/mangueira'
import { LAMPADA } from './liquido'
import { ANEL_DE_BAIXO, ANEL_DE_CIMA, escalado, noLugar, RAIO_DOS_TIRANTES, SAPATA, type Tanque } from './obra'

type PorCima = (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void

interface PedidoDoTorneado {
  readonly perfil: Perfil
  readonly cx?: number
  readonly cy?: number
  readonly ferro?: boolean
  readonly porcas?: { readonly r: number; readonly quantas: number; readonly raio: number }
  readonly ferrugem?: number
  readonly projeta?: number
  readonly porCima?: PorCima
  /** O furo do meio (um anel de verdade): o raio e as alturas da boca de baixo e da de cima. Sem ele, a silhueta é cheia. */
  readonly furo?: { readonly r: number; readonly de: number; readonly ate: number }
}

/** Uma peça torneada: latão (ou ferro), com as porcas na face de cima. */
export function torneado(q: Tanque, olhar: Olhar, semente: number, p: PedidoDoTorneado): PecaNaVista {
  const { k, kd } = q
  const perfil = escalado(p.perfil, k)
  const [cx, cy] = [p.cx ?? 0, p.cy ?? 0]
  const silhueta = silhuetaDoCorpo(perfil, cx, cy, olhar)
  const { furo } = p
  // O que se vê pelo furo: o que as duas bocas deixam passar juntas.
  const vazado = furo === undefined ? undefined : dentroDe(elipse(cx, cy - olhar * furo.de * k, furo.r * k, furo.r * k), elipse(cx, cy - olhar * furo.ate * k, furo.r * k, furo.r * k))
  return {
    forma: vazado === undefined ? silhueta : menos(silhueta, vazado),
    mat: p.ferro === true ? q.matFerro : q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente,
      projeta: p.projeta === undefined ? undefined : { dist: p.projeta * k, forca: 0.36, suave: 1.6 * k },
      textura: texturaDoAnel({
        perfil,
        cx,
        cy,
        olhar,
        tons: p.ferro === true ? q.ferro : q.latao,
        k,
        semente: semente + q.semente,
        gomos: 0,
        porcas: p.porcas === undefined ? undefined : { r: p.porcas.r * k, quantas: p.porcas.quantas, raio: p.porcas.raio * kd },
        ferrugem: p.ferrugem ?? 0.8,
        porCima: p.porCima,
      }),
    },
  }
}

/** A sapata de ferro e o anel de latão de baixo, que pega a luz da lâmpada na beira de dentro. */
export function pe(q: Tanque, olhar: Olhar, aceso: boolean): PecaNaVista[] {
  const { k } = q
  return [
    torneado(q, olhar, 66010, { perfil: SAPATA, ferro: true, ferrugem: 1.3 }),
    torneado(q, olhar, 66020, {
      perfil: ANEL_DE_BAIXO,
      ferrugem: aceso ? 0.8 : 1.5,
      porCima: (v, _luz, s) => {
        const alto = v.z / k
        // Um friso torneado a meia altura da parede do anel.
        if (v.nr > 0.8) puxar(s, q.latao.sombra, 0.7 * quina(alto - 11.6, 1))
        if (aceso && v.nz > 0.5) puxar(s, LAMPADA, 0.5 * degrau(46, 41, v.r / k))
      },
    }),
  ]
}

export function anelDeCima(q: Tanque, olhar: Olhar): PecaNaVista {
  const { k } = q
  return torneado(q, olhar, 66030, {
    perfil: ANEL_DE_CIMA,
    porcas: { r: 40.2, quantas: 8, raio: 2.4 },
    // Um fio menor que a tampa: a beira dela passa por cima, sem fresta.
    furo: { r: 35.6, de: 127, ate: 131.6 },
    ferrugem: 1.1,
    projeta: olhar === 0 ? 12 : undefined,
    porCima: (v, _luz, s) => {
      if (v.nr > 0.8) puxar(s, q.latao.sombra, 0.7 * quina(v.z / k - 124, 1))
      if (v.nz > 0.5) puxar(s, LAMPADA, 0.24 * degrau(39.4, 36.6, v.r / k))
    },
  })
}

/** Os tirantes que estão do lado de quem olha, com a porca no pé. */
export function tirantes(q: Tanque, olhar: Olhar, quais: 'frente' | 'tras', altura: (i: number) => number): PecaNaVista[] {
  if (olhar === 0) return []
  const { k, kd } = q
  const r = RAIO_DOS_TIRANTES * Math.SQRT1_2
  const lados: readonly (readonly [number, number])[] = quais === 'frente' ? [[-1, 1], [1, 1]] : [[-1, -1], [1, -1]]
  return lados.flatMap(([lx, ly], i) => {
    const ate = altura(i)
    if (ate <= 0) return []
    const pe3: Ponto3 = [lx * r * k, ly * r * k, 18.6 * k]
    return [
      barraNoAr(pe3, [pe3[0], pe3[1], ate * k], 2 * kd, olhar, q.latao, q.matLatao, { semente: 66040 + i + (quais === 'frente' ? 0 : 4), claro: 0.74, afastada: quais === 'frente' ? 3.4 * k : undefined, ferrugem: 0.4 }),
      bolaDeFerro([pe3[0], pe3[1], 20 * k], 3.3 * kd, olhar, q.latao, q.matLatao, 66050 + i),
    ]
  })
}

// ---------- o cano que volta ----------

const RAIO_DO_CANO = 3.3
/** Onde ele sai da tampa e por onde desce, atrás à direita. */
export const BOCAL = { x: 21, y: -17 } as const
const DESCE = { x: 43.4, y: -24.6 } as const

function pedidoDoCano(q: Tanque, olhar: Olhar, caminho: readonly Ponto3[], semente: number, afastado?: number): PedidoDoCano {
  return { caminho, raio: RAIO_DO_CANO * q.kd, olhar, tons: q.latao, mat: q.matLatao, semente, k: q.k, ferrugem: 0.7, afastado }
}

/** O pedaço de pé, por trás do vidro, com a luva em que ele entra no anel de baixo. `ate` = até que altura. */
export function canoDePe(q: Tanque, olhar: Olhar, ate: number): PecaNaVista[] {
  if (olhar === 0) return []
  const caminho = [noLugar(q, DESCE.x, DESCE.y, 16), noLugar(q, DESCE.x, DESCE.y, ate)]
  const pedido = pedidoDoCano(q, olhar, caminho, 66060)
  return [canoGrosso(pedido), luvaDoCano(pedido, 1 * q.k, 12 * q.k, 1.6 * q.kd), luvaDoCano({ ...pedido, semente: 66064 }, 52 * q.k, 58 * q.k, 1.1 * q.kd)]
}

/** O bocal na tampa e o arco do cano por cima do anel. */
export function canoDaTampa(q: Tanque, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const [bx, by] = noLugar(q, BOCAL.x, BOCAL.y, 0)
  const bocal = torneado(q, olhar, 66070, { perfil: [[7.4, 127.6], [7.4, 130.4], [5.4, 131.6], [5.2, 135], [3, 135]], cx: bx, cy: by, projeta: 3 })
  const caminho = curvaPelos([noLugar(q, BOCAL.x, BOCAL.y, 133), noLugar(q, BOCAL.x + 1, BOCAL.y - 0.6, 139.6), noLugar(q, BOCAL.x + 8, BOCAL.y - 3.6, 144), noLugar(q, DESCE.x - 4.4, DESCE.y + 1.4, 143), noLugar(q, DESCE.x, DESCE.y, 135), noLugar(q, DESCE.x, DESCE.y, 127)], 4)
  return [bocal, canoGrosso(pedidoDoCano(q, olhar, caminho, 66080, 7 * k))]
}

// ---------- as mangueiras ----------

const RAIO_DA_MANGUEIRA = 4.3
/** O caminho no canto da frente à direita: sai do lado do anel, dobra para o chão e entra no engate. */
const NO_CANTO: readonly Ponto3[] = [[42, 20.4, 11.4], [48, 23, 11.8], [51, 28.4, 9.4], [51.3, 35, 5.6], [50, 41.4, 5], [48.2, 46.6, 5], [47.4, 48.8, 0.4]]
const ENGATE: Perfil = [[6.6, 0], [6.6, 1.4], [5.4, 2.4], [3, 2.4]]

/** O ponto do caminho no canto `i` (0 = frente à direita, e daí em volta); nos cantos ímpares ele sai pelo outro lado. */
function noCanto(i: number, [x, y, z]: Ponto3): Ponto3 {
  const [a, b] = i % 2 === 0 ? [x, y] : [y, x]
  return i === 0 ? [a, b, z] : i === 1 ? [-a, b, z] : i === 2 ? [-a, -b, z] : [a, -b, z]
}

export interface Mangueira {
  readonly pecas: readonly PecaNaVista[]
  readonly sombra: Sombra
  /** Fica na frente do tanque na 3/4. */
  readonly naFrente: boolean
}

/** A mangueira do canto `i`, com o engate no chão e a luva de latão na saída do anel. */
export function mangueiraDoCanto(q: Tanque, i: number, olhar: Olhar): Mangueira {
  const { k, kd } = q
  const treme = (j: number): number => ruido(i * 3.7 + j * 1.9, j * 0.83 + 2) * 2.2
  const caminho = curvaPelos(NO_CANTO.map(([x, y, z], j) => {
    const livre = j > 1 && j < 5 ? 1 : 0
    const [px, py, pz] = noCanto(i, [x - Math.abs(treme(j)) * livre, y + treme(j + 9) * livre, z])
    return noLugar(q, px, py, pz)
  }), 3)
  const [ex, ey] = noCanto(i, [47.4, 48.4, 0])
  const [cx, cy] = noLugar(q, ex, ey, 0)
  const raio = RAIO_DA_MANGUEIRA * kd
  const luva = luvaDoCano({ ...pedidoDoCano(q, olhar, caminho, 66130 + i * 4), raio }, 2 * k, 8.6 * k, 1.1 * kd)
  return {
    pecas: [torneado(q, olhar, 66140 + i, { perfil: ENGATE, cx, cy, ferro: true, ferrugem: 1.4 }), mangueira({ caminho, raio, olhar, mat: q.matFerro, semente: 66120 + i, k, afastada: 2 * k }), luva],
    sombra: sombraDaMangueira(caminho, raio, 0.4),
    naFrente: cy > 0,
  }
}

/** A mangueira que se soltou do anel (no canto da frente à esquerda): caída no chão, com a luva na ponta aberta. */
export function mangueiraSolta(q: Tanque, olhar: Olhar): Mangueira {
  const { k, kd } = q
  const caminho = curvaPelos([noLugar(q, -48.4, 47.4, 0.4), noLugar(q, -47.6, 43.6, 4), noLugar(q, -41, 37.4, 4.3), noLugar(q, -31.6, 40.6, 4.3), noLugar(q, -26.4, 48.6, 4.3)], 3)
  const raio = RAIO_DA_MANGUEIRA * kd
  const [cx, cy] = noLugar(q, -48.4, 47.4, 0)
  const ponta = { ...pedidoDoCano(q, olhar, caminho, 66150), raio }
  const comprimento = caminho.slice(1).reduce((soma, b, j) => soma + Math.hypot(b[0] - caminho[j][0], b[1] - caminho[j][1], b[2] - caminho[j][2]), 0)
  return {
    pecas: [torneado(q, olhar, 66144, { perfil: ENGATE, cx, cy, ferro: true, ferrugem: 1.4 }), mangueira({ caminho, raio, olhar, mat: q.matFerro, semente: 66124, k }), luvaDoCano(ponta, comprimento - 6.6 * k, comprimento, 1.1 * kd)],
    sombra: sombraDaMangueira(caminho, raio, 0.44),
    naFrente: true,
  }
}

/** A sombra do tanque inteiro: larga e fraca, porque o vidro deixa passar, e firme no pé. */
export function sombrasDoTanque(q: Tanque, mangueiras: readonly Mangueira[]): Sombra[] {
  const { k } = q
  return [
    sombraDoCorpo(0, 0, 51 * k, [44 * k, 128 * k], 6 * k, 0.3),
    sombraDoCorpo(0, 0, 52.6 * k, [50 * k, 18 * k], 3.4 * k, 0.48),
    ...mangueiras.map((m) => m.sombra),
  ]
}
