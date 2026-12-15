/**
 * A TORRE DO GUINDASTE (14/12/2026): o mastro quadrado de cantoneiras, com as faces em xis, e em cima dele o prato de
 * chapa com o anel em que a lança gira. De cima vê-se o prato; na 3/4, o mastro inteiro, do chão ao prato, com a face de
 * trás escura por dentro da da frente.
 */
import { hash } from '../../../ruido'
import type { BarraDeFerro, ChapaRebitada } from '../daTrelica/ferro'
import { cabecaDeRebite, BOSSA, quina } from '../doCorpoEmPe/chapaEmPe'
import { noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { elipse, uniao } from '../formas'
import { ruido } from '../motor'
import { LUZ, type PecaNaVista } from '../tubosEmDuasVistas'
import { ALTURAS, barraDo, chapaDo, type Canteiro } from './canteiro'

/** Meia largura da torre (1,6 casa), e a do prato por dentro da moldura. */
export const MEIA_TORRE = 44.8
const PERNA = { larg: 9.4, alto: 7 }
const EIXO_DA_PERNA = MEIA_TORRE - PERNA.larg / 2
/** Quantos vãos tem o mastro, do chão ao prato. */
const VAOS = 3
const GROSSURA_DO_PRATO = 8
const ANEL = { fora: 33, dentro: 25, alto: 5 }

/** Uma face do mastro: pernas, travessas e um xis em cada vão. `y` = de que lado dela (na tela já girada). */
function faceDoMastro(a: Canteiro, frente: boolean): PecaNaVista[] {
  const { k, lugares } = a
  const [cx, cy] = a.girado([lugares.torre, 0, 0])
  // Esta parte já é dita na tela: o mastro é quadrado, e a face de frente é sempre a de baixo.
  const naTela: Canteiro = { ...a, girado: (q) => q }
  const y = cy + (frente ? 1 : -1) * EIXO_DA_PERNA * k
  const alto = (ALTURAS.prato - GROSSURA_DO_PRATO) * k
  const vao = alto / VAOS
  const vira: Ponto3 = [0, 1, 0]
  const m = EIXO_DA_PERNA * k
  const claro = frente ? 1 : 0.42
  const barra = (p: Ponto3, q: Ponto3, larg: number): BarraDeFerro => ({ a: p, b: q, vira, larg: larg * k, alto: 3 * k })
  const tira: PecaNaVista[] = []
  for (let i = 0; i < VAOS; i += 1) {
    const [z0, z1] = [vao * i + 2 * k, vao * (i + 1) - 1 * k]
    const s = 66000 + i * 10 + (frente ? 0 : 60)
    tira.push(barraDo(naTela, barra([cx - m, y, z0], [cx + m, y, z1], 5.2), a.cores.diagonal, { semente: s, claro: claro * 0.86, ferrugem: 0.7, dasPontas: 22 }))
    tira.push(barraDo(naTela, barra([cx + m, y, z0], [cx - m, y, z1], 5.2), a.cores.diagonal, { semente: s + 1, claro, ferrugem: 0.7, dasPontas: 22, afastada: 1.4 * k }))
    tira.push(barraDo(naTela, barra([cx - m, y + 0.6 * k, z1 + 1 * k], [cx + m, y + 0.6 * k, z1 + 1 * k], 6), a.cores.diagonal, { semente: s + 2, claro, ferrugem: 0.6, dasPontas: 12, afastada: 1.4 * k }))
  }
  for (const lado of [-1, 1]) tira.push(barraDo(naTela, { a: [cx + lado * m, y, 0], b: [cx + lado * m, y, alto], vira, larg: PERNA.larg * k, alto: PERNA.alto * k }, a.cores.longarina, { semente: 66200 + lado + (frente ? 0 : 5), claro, ferrugem: 0.6, dasPontas: 30, dobra: 0.34, afastada: 1.8 * k }))
  if (!frente) return tira
  // As chapas de nó, uma em cada encontro com a perna, e as sapatas no chão.
  for (let i = 0; i <= VAOS; i += 1) {
    for (const lado of [-1, 1]) {
      const z = Math.max(5 * k, Math.min(alto - 4 * k, vao * i))
      const em = (dx: number, dz: number): Ponto3 => [cx + lado * (m - dx * k), y + 4.2 * k, z + dz * k]
      const g = hash(i, lado + 2, 650) - 0.5
      const chapa: ChapaRebitada = {
        contorno: [em(-4.9, -8), em(6, -8), em(14 + g, -3.4), em(14 - g, 3.4), em(6, 8), em(-4.9, 8)],
        vira,
        rebites: [em(0, -4.8), em(0, 4.8), em(9, -2.4), em(9, 2.4)],
        grossa: 1.4 * k,
        raioDoRebite: 1.5 * k,
      }
      tira.push(...chapaDo(naTela, chapa, a.cores.no, { semente: 66300 + i * 2 + lado, ferrugem: 0.8, afastada: 1.4 * k }))
    }
  }
  return tira
}

/** O mastro, só na 3/4: a face de trás, escura, e a da frente. */
export function mastroNaVista(a: Canteiro): PecaNaVista[] {
  return a.olhar === 0 ? [] : [...faceDoMastro(a, false), ...faceDoMastro(a, true)]
}

/** As quatro chapas do prato, soldadas em cruz desencontrada: a solda é um cordão claro com ferrugem dos dois lados. */
function soldasDoPrato(a: Canteiro, [cx, cy]: readonly [number, number]): (X: number, Y: number, s: Float32Array, direta: number) => void {
  const { k, cores } = a
  return (X, Y, s, direta) => {
    const [x, y] = [(X - cx) / k, (Y - cy) / k]
    const dePe = x - (y < 4 ? -9 : 13)
    const deitada = y - 4
    const longe = Math.abs(dePe) < Math.abs(deitada) ? dePe : deitada
    const ao = Math.abs(dePe) < Math.abs(deitada) ? y : x
    const onde = ruido(ao * 0.12 + 5, longe < 0 ? 3 : 8)
    enferrujar(s, 0.6 * (1 - degrau(0, 2.5 + 9 * degrau(-0.2, 0.45, onde), Math.abs(longe))), 0.5 + onde, direta)
    puxar(s, cores.no.faixa, 0.34 * quina(longe + 0.5, 0.9))
    clarear(s, 1 - 0.34 * quina(longe - 0.8, 1))
  }
}

/** O prato de chapa em cima do mastro, e o anel de giro no meio dele. */
export function pratoNaVista(a: Canteiro): PecaNaVista[] {
  const { k, lugares, olhar } = a
  const m = MEIA_TORRE * k
  const z = ALTURAS.prato * k
  const x = lugares.torre
  const c = 7 * k
  const em = (dx: number, dy: number): Ponto3 => [x + dx, dy, z]
  const prato: ChapaRebitada = {
    contorno: [em(-m + c, -m), em(m - c, -m), em(m, -m + c), em(m, m - c), em(m - c, m), em(-m + c, m), em(-m, m - c), em(-m, -m + c)],
    vira: [0, 0, 1],
    rebites: [],
    grossa: GROSSURA_DO_PRATO * k,
    raioDoRebite: 1,
    chanfro: 1.3,
    mancha: 0.5,
    porCima: soldasDoPrato(a, noOlhar(a.girado([x, 0, z]), olhar)),
  }
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j], n) => {
    const no = (dx: number, dy: number): Ponto3 => [x + i * (m - dx * k), j * (m - dy * k), z + 1.2 * k]
    const chapa: ChapaRebitada = {
      contorno: [no(7.6, 2), no(19, 2), no(2, 19), no(2, 7.6)],
      vira: [0, 0, 1],
      rebites: [no(14, 4.8), no(4.8, 14), no(7.6, 7.6)],
      grossa: 1.4 * k,
      raioDoRebite: 1.7 * k,
    }
    return chapaDo(a, chapa, a.cores.no, { semente: 66420 + n, ferrugem: 0.8, afastada: 1.4 * k })
  })
  return [...chapaDo(a, prato, a.cores.diagonal, { semente: 66400, ferrugem: 0.9 }), ...cantos, anelDeGiro(a, noOlhar(a.girado([x, 0, z]), olhar))]
}

/** O anel dentado em que a lança gira: liso em cima, com parafusos, e o rego escuro em volta. */
function anelDeGiro(a: Canteiro, [cx, cy]: readonly [number, number]): PecaNaVista {
  const { k, olhar, cores } = a
  const sobe = olhar * ANEL.alto * k
  const [fora, dentro] = [ANEL.fora * k, ANEL.dentro * k]
  const topo = elipse(cx, cy - sobe, fora, fora)
  const parafusos = 14
  return {
    forma: sobe > 0 ? uniao(topo, elipse(cx, cy, fora, fora)) : topo,
    mat: a.ferro,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 66450,
      projeta: { dist: 2 * k, forca: 0.36, suave: 1 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const [x, y] = [X - cx, Y - cy + sobe]
        const r = Math.hypot(x, y)
        if (r > fora + 0.2) {
          pintarTom(cores.diagonal, 0.1, s)
          assentar(s)
          return
        }
        const [ux, uy] = [x / (r || 1), y / (r || 1)]
        const paraALuz = ux * LUZ[0] + uy * LUZ[1]
        const ang = Math.atan2(uy, ux)
        const grao = ruido(ux * 3 + peca.su, uy * 3 + r * 0.1)
        if (r < dentro) {
          // Dentro do anel, o poço do mastro: escuro, com a parede do lado de lá da luz ainda clara.
          const beira = quina(dentro - r, 5 * k)
          pintarTom(cores.diagonal, -0.12 - paraALuz * 0.6 * beira, s)
          clarear(s, 0.74 + 0.16 * beira)
          assentar(s)
          return
        }
        const t = (r - dentro) / (fora - dentro)
        let direta = 0.5 + grao * 0.2 + paraALuz * (0.7 * quina(fora - r - 0.9 * k, 1.4 * k) - 0.7 * quina(r - dentro - 0.9 * k, 1.4 * k))
        const volta = (ang / (2 * Math.PI)) * parafusos
        const longe = ((volta - Math.round(volta)) / parafusos) * 2 * Math.PI * r
        cabecaDeRebite(r - (fora + dentro) / 2, longe, 1.7 * k)
        const [bx, by] = [BOSSA.x * ux - BOSSA.y * uy, BOSSA.x * uy + BOSSA.y * ux]
        direta += (bx * LUZ[0] + by * LUZ[1]) * 1.1
        pintarTom(cores.no, direta, s)
        puxar(s, cores.no.faixa, 0.4 * degrau(0.55, 0.95, paraALuz / 0.78) * (1 - Math.abs(t - 0.5)))
        enferrujar(s, 0.6 * degrau(0.05, 0.4, grao) + 0.4 * BOSSA.pe, 0.5, 0.4)
        clarear(s, 1 - 0.34 * BOSSA.pe)
        assentar(s)
      },
    },
  }
}
