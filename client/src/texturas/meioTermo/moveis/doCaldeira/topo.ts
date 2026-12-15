/**
 * O QUE VAI EM CIMA E AO LADO DA CALDEIRA COLOSSAL (14/12/2026): a válvula de segurança com o braço e o contrapeso, os
 * dois manômetros e o cano de saída que dobra para trás dela (`caldeiraColossal.ts`). São eles que dizem a versão de
 * longe: braço erguido e ponteiro na faixa vinho = acesa; braço caído e ponteiro no zero = fria.
 */
import type { Rgb } from '../../../ruido'
import { cadeia, capsula, elipse, type Forma, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, mistura, PISO_DE_AMEIXA, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { barraNoAr, bolaDeFerro } from '../doCorpoEmPe/barras'
import { canoGrosso, luvaDoCano, type PedidoDoCano } from '../doCorpoEmPe/canoGrosso'
import { comprimentoDe } from '../doFeixe/canoFino'
import { leques, quina, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { noOlhar, silhuetaDoCorpo, type Perfil, type Ponto3 } from '../doCorpoEmPe/corpo'

/** O que as peças da caldeira dividem. */
export interface Caldeira {
  readonly versao: 'acesa' | 'fria' | 'rachada'
  readonly k: number
  readonly kd: number
  readonly quartos: number
  readonly ferro: TonsDoMetal
  /** O ferro fundido das peças miúdas, um pouco mais claro que o do corpo. */
  readonly moldura: TonsDoMetal
  readonly cobre: TonsDoMetal
  readonly matFerro: MaterialDaPeca
  readonly matCobre: MaterialDaPeca
  readonly semente: number
}

/** Um ponto da caldeira (px do protótipo, a porta para baixo) no lugar dele na tela. */
export function noLugar(q: Caldeira, x: number, y: number, z: number): Ponto3 {
  const [tx, ty] = naTela(q.quartos, x * q.k, y * q.k)
  return [tx, ty, z * q.k]
}

// ---------- a válvula de segurança ----------

/** A altura da boca da válvula: é dali que sai o vapor. */
export const ALTURA_DA_VALVULA = 173
const BICO: Perfil = [[9.4, 157], [9.4, 160], [7.4, 161], [7, 169], [8.6, 170.2], [8.6, 173], [4.8, 173]]
const RAIO_DO_FURO = 4.8
const RAIO_DO_PESO = 8.6

/** O bico, a forquilha, o braço e o contrapeso; o furo fica por último, porque o vapor do programa sai dele. */
export function valvula(q: Caldeira, olhar: Olhar): PecaNaVista[] {
  const { k, kd } = q
  const perfil = BICO.map(([r, z]): Ponto2 => [r * k, z * k])
  const caido = q.versao === 'acesa' ? 0 : 1
  const pivo = noLugar(q, -17, 7, 168)
  const ponta = noLugar(q, 45, 15, 169 - 25 * caido)
  const peso = noLugar(q, 40, 14.4, 163 - 20 * caido)
  const bico: PecaNaVista = {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matCobre,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 64300,
      projeta: { dist: 4 * k, forca: 0.34, suave: 1.4 * k },
      textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar, tons: q.cobre, k, semente: 64300 + q.semente, gomos: 0, ferrugem: 0.8 }),
    },
  }
  const [fx, fy] = noOlhar([0, 0, ALTURA_DA_VALVULA * k], olhar)
  const furo: PecaNaVista = {
    forma: elipse(fx, fy, RAIO_DO_FURO * k, RAIO_DO_FURO * k),
    mat: q.matFerro,
    o: { bisel: 0, contorno: 0.2, metal: 0, semente: 64301, textura: (_u, _v, _x, _y, _p, s) => puxar(s, PISO_DE_AMEIXA, 1) },
  }
  return [
    bico,
    barraNoAr(noLugar(q, -17, 7, 157), pivo, 2.6 * kd, olhar, q.moldura, q.matFerro, { semente: 64302, claro: 0.6, afastada: 2 * k }),
    barraNoAr(pivo, ponta, 2.2 * kd, olhar, q.moldura, q.matFerro, { semente: 64303, claro: 0.85, ferrugem: 0.6, afastada: 6 * k }),
    bolaDeFerro(pivo, 3.2 * kd, olhar, q.moldura, q.matFerro, 64304),
    bolaDeFerro(peso, RAIO_DO_PESO * k, olhar, q.ferro, q.matFerro, 64305, 8 * k),
    // A alça do peso, por cima do braço.
    barraNoAr(noLugar(q, 40, 14.4, 169 - 23 * caido), noLugar(q, 40, 14.4, 172 - 23 * caido), 1.8 * kd, olhar, q.cobre, q.matCobre, { semente: 64306, claro: 0.8 }),
    furo,
  ]
}

type Ponto2 = readonly [number, number]

// ---------- os manômetros ----------

const ESMALTE: Rgb = [0xb2, 0xa6, 0x98]
const ESMALTE_VELHO: Rgb = [0x8c, 0x7c, 0x72]
const TINTA: Rgb = [0x46, 0x3c, 0x48]
const FAIXA_DE_PERIGO: Rgb = [0x84, 0x3c, 0x3e]
const VIDRO: Rgb = [0xd8, 0xcc, 0xc4]
/** O mostrador vai de -2,3 a 2,3 radianos, com o zero embaixo à esquerda (0 = para cima). */
const MEIA_VOLTA_DO_MOSTRADOR = 2.3
const TRACOS = 8

export interface Manometro {
  readonly em: Ponto3
  /** O ponto do corpo de onde sai o cabo dele. */
  readonly doCorpo: Ponto3
  readonly raio: number
  /** Onde está o ponteiro: 0 = no zero, 1 = no fim da faixa de perigo. */
  readonly leitura: number
  readonly semente: number
}

/** Um manômetro: o cabo, o aro de cobre, o mostrador de esmalte velho e o ponteiro. Na tela ele está sempre em pé. */
export function manometro(q: Caldeira, m: Manometro, olhar: Olhar): PecaNaVista[] {
  const { kd } = q
  const [x, y] = noOlhar(m.em, olhar)
  const R = m.raio
  const dentro = R * 0.77
  const aro: PecaNaVista = {
    forma: elipse(x, y, R, R),
    mat: q.matCobre,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: m.semente,
      projeta: { dist: R * 0.5, forca: 0.36, suave: R * 0.16 },
      textura: (_u, _v, X, Y, peca, s) => {
        const dx = (X - x) / R
        const dy = (Y - y) / R
        const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
        const tomba = (r - 0.88) / 0.12
        const paraALuz = (-0.79 * dx - 0.61 * dy) / r
        const direta = 0.42 + 0.46 * tomba * paraALuz
        pintarTom(q.cobre, direta, s)
        puxar(s, q.cobre.faixa, leques(dx / r, dy / r) * quina(tomba - 0.1, 0.8) * 1.3)
        const velha = degrau(0.04, 0.4, ruido(X * 0.14 + peca.su, Y * 0.14)) * 0.6
        if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
        assentar(s)
      },
    },
  }
  const mostrador: PecaNaVista = {
    forma: elipse(x, y, dentro, dentro),
    mat: q.matCobre,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: m.semente + 1,
      textura: (_u, _v, X, Y, peca, s) => {
        const dx = (X - x) / dentro
        const dy = (Y - y) / dentro
        const r = Math.sqrt(dx * dx + dy * dy)
        const a = Math.atan2(dx, -dy)
        const mancha = ruido(X * 0.12 + peca.su, Y * 0.12)
        puxar(s, mistura(ESMALTE, ESMALTE_VELHO, degrau(-0.1, 0.5, mancha) * 0.7 + 0.4 * degrau(0.7, 1, r)), 1)
        if (Math.abs(a) < MEIA_VOLTA_DO_MOSTRADOR + 0.05) {
          const t = (a + MEIA_VOLTA_DO_MOSTRADOR) / (2 * MEIA_VOLTA_DO_MOSTRADOR)
          if (t > 0.72) puxar(s, FAIXA_DE_PERIGO, 0.85 * quina(r - 0.74, 0.16) ** 0.5)
          const passo = t * TRACOS
          const doTraco = Math.abs(passo - Math.round(passo)) * ((2 * MEIA_VOLTA_DO_MOSTRADOR) / TRACOS) * r
          if (r > 0.62 && r < 0.9) puxar(s, TINTA, 0.75 * quina(doTraco, 0.07))
        }
        // O aro faz sombra no mostrador do lado da luz, e o vidro devolve um reflexo em diagonal.
        clarear(s, 1 - 0.34 * degrau(0.45, 1.05, -0.79 * dx - 0.61 * dy + 0.3 * r))
        puxar(s, VIDRO, 0.34 * quina(dx * 0.61 + dy * -0.79 + 0.12, 0.2) * degrau(0.95, 0.7, r) * degrau(-0.2, 0.3, 0.79 * dx + 0.61 * dy + 0.3))
        assentar(s)
      },
    },
  }
  const a = -MEIA_VOLTA_DO_MOSTRADOR + 2 * MEIA_VOLTA_DO_MOSTRADOR * m.leitura
  const [px, py] = [Math.sin(a) * dentro, -Math.cos(a) * dentro]
  const ponteiro: Forma = capsula(x - px * 0.2, y - py * 0.2, x + px * 0.78, y + py * 0.78, R * 0.07)
  return [
    barraNoAr(m.doCorpo, m.em, 2.2 * kd, olhar, q.cobre, q.matCobre, { semente: m.semente + 2, claro: 0.6, afastada: R * 0.4 }),
    aro,
    mostrador,
    { forma: ponteiro, mat: q.matFerro, o: { bisel: 0, contorno: 0, metal: 0, semente: m.semente + 3, projeta: { dist: R * 0.07, forca: 0.3, suave: R * 0.05 }, textura: (_u, _v, _x, _y, _p, s) => puxar(s, TINTA, 1) } },
    bolaDeFerro([m.em[0], m.em[1], m.em[2]], R * 0.14, olhar, q.cobre, q.matCobre, m.semente + 4),
  ]
}

// ---------- o cano de saída ----------

/** O caminho com as quinas arredondadas: em cada dobra entra um arco que começa a `raio` px dela. */
function comCurvas(pontos: readonly Ponto3[], raio: number, passos: number): Ponto3[] {
  const entre = (a: Ponto3, b: Ponto3, t: number): Ponto3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  const longe = (a: Ponto3, b: Ponto3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
  return pontos.flatMap((p, i): Ponto3[] => {
    if (i === 0 || i === pontos.length - 1) return [p]
    const [antes, depois] = [pontos[i - 1], pontos[i + 1]]
    const de = entre(p, antes, Math.min(0.5, raio / longe(p, antes)))
    const ate = entre(p, depois, Math.min(0.5, raio / longe(p, depois)))
    return Array.from({ length: passos + 1 }, (_, j) => {
      const t = j / passos
      return entre(entre(de, p, t), entre(p, ate, t), t)
    })
  })
}

const RAIO_DO_CANO = 9.5
const SAPATA: Perfil = [[16, 0], [16, 3], [15, 4], [9, 4.4]]
/** A cinta de cobre no meio do pedaço de pé que aparece na 3/4: entre que alturas. */
const CINTA_DO_CANO = { de: 90, ate: 98 } as const

/** Por onde o cano de saída passa: nasce no ombro, sobe, dobra para trás e desce até o chão por trás do corpo. */
function caminhoDoCano(q: Caldeira): Ponto3[] {
  return comCurvas([noLugar(q, 25, -41, 122), noLugar(q, 25, -41, 160), noLugar(q, 61, -93, 160), noLugar(q, 61, -93, 0)], 18 * q.k, 6)
}

/** A sombra do cano no chão: do pé até a dobra, e dali de volta para a do corpo. */
export function sombraDoCanoDeSaida(q: Caldeira, forca: number): Sombra {
  const noChao = caminhoDoCano(q).map(([x, y, z]): Ponto => [x + SOMBRA_X * z, y + SOMBRA_Y * z])
  return { forma: cadeia(noChao, RAIO_DO_CANO * q.k), z: 0, suave: 6 * q.k, forca }
}

/** O cano de saída, com as luvas e a sapata. */
export function canoDeSaida(q: Caldeira, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const caminho = caminhoDoCano(q)
  const pedido: PedidoDoCano = { caminho, raio: RAIO_DO_CANO * k, olhar, tons: q.moldura, mat: q.matFerro, semente: 64400, k, afastado: 14 * k, ferrugem: q.versao === 'acesa' ? 0.8 : 1.2 }
  const naCurva = 22 * k
  // A sapata de cobre em que ele entra no chão.
  const [sx, sy] = noLugar(q, 61, -93, 0)
  const daSapata: Perfil = SAPATA.map(([r, z]): Ponto2 => [r * k, z * k])
  const sapata: PecaNaVista = {
    forma: silhuetaDoCorpo(daSapata, sx, sy, olhar),
    mat: q.matCobre,
    o: { bisel: 0, contorno: 0.34, metal: 0, semente: 64420, textura: texturaDoAnel({ perfil: daSapata, cx: sx, cy: sy, olhar, tons: q.cobre, k, semente: 64420 + q.semente, gomos: 0, porcas: { r: 13 * k, quantas: 8, raio: 1.5 * q.kd } }) },
  }
  const luva = (de: number, ate: number, alto: number, semente: number): PecaNaVista => luvaDoCano({ ...pedido, tons: q.cobre, mat: q.matCobre, semente }, de, ate, alto * k)
  const chao = comprimentoDe(caminho)
  return [
    sapata,
    canoGrosso(pedido),
    luva(8 * k, 14 * k, 2.6, pedido.semente),
    luva(naCurva + 30 * k, naCurva + 37 * k, 2.4, 64410),
    // De cima a dobra tapa a cinta do pedaço de pé.
    ...(olhar === 1 ? [luva(chao - CINTA_DO_CANO.ate * k, chao - CINTA_DO_CANO.de * k, 2.6, 64430)] : []),
  ]
}
