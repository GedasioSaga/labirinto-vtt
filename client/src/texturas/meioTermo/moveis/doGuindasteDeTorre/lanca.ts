/**
 * A LANÇA DO GUINDASTE (14/12/2026): duas longarinas ligadas em zigue-zague, que passam por cima do prato, seguram o
 * contrapeso de um lado e se estreitam até o bico do outro. Do alto do prato sobe a PONTA, quatro pernas juntas num
 * chapéu, e dela descem os tirantes que seguram a lança e o contrapeso: é esse triângulo que faz o guindaste ser lido de
 * longe. O contrapeso são três blocos pendurados entre as longarinas, amarrados por duas cintas.
 */
import { hash } from '../../../ruido'
import { AZINHAVRE, type BarraDeFerro, type ChapaRebitada } from '../daTrelica/ferro'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import { faceNaTela, NA_FACE } from '../doCorpoEmPe/faces'
import { clarear, degrau, puxar } from '../doTubulao/chapa'
import { ruido } from '../motor'
import { LUZ, type PecaNaVista } from '../tubosEmDuasVistas'
import { ALTURAS, barraDo, chapaDo, facesDoBloco, varaDo, type Canteiro, type FaceDoBloco } from './canteiro'

/** Do eixo da lança ao da longarina: de fora a fora a lança tem 0,8 casa. */
export const MEIO_VAO = 19
export const LONGARINA = { larg: 6.4, alto: 5 }
const DIAGONAL = { larg: 4.2, alto: 2.4 }
const PASSO_DOS_NOS = 45
/** Quanto a lança passa do eixo da torre para trás, e a meia largura do bico. */
const ATRAS_DA_TORRE = 28
const MEIO_BICO = 8
/** O contrapeso: onde cai cada bloco (do começo da peça), as meias medidas e quanto passa das longarinas em cima. */
const BLOCOS = [
  { em: 11, meiaX: 9.8, meiaY: 31, sobe: 11, desce: 44 },
  { em: 32.4, meiaX: 9.6, meiaY: 33.4, sobe: 13, desce: 48 },
  { em: 53.6, meiaX: 9.8, meiaY: 30, sobe: 10.4, desce: 42 },
] as const

/** A lança dita em nós: onde cai cada um, e a meia largura da lança ali. */
export interface DesenhoDaLanca {
  readonly nos: readonly { readonly x: number; readonly meia: number }[]
  /** Em que nó ela começa a se estreitar. */
  readonly dobra: number
}

export function desenhoDaLanca(a: Canteiro): DesenhoDaLanca {
  const { k, lugares } = a
  const [de, ate] = [lugares.torre - ATRAS_DA_TORRE * k, lugares.fim - 5 * k]
  const vaos = Math.max(4, Math.round((ate - de) / (PASSO_DOS_NOS * k)))
  const dobra = vaos - 2
  return {
    dobra,
    nos: Array.from({ length: vaos + 1 }, (_, i) => ({ x: de + ((ate - de) * i) / vaos, meia: (i <= dobra ? MEIO_VAO : MEIO_VAO + ((MEIO_BICO - MEIO_VAO) * (i - dobra)) / (vaos - dobra)) * k })),
  }
}

const lado = (i: number): 1 | -1 => (i % 2 === 0 ? -1 : 1)

/** As longarinas: do contrapeso até onde a lança se estreita, e dali ao bico. */
export function longarinasDaLanca(a: Canteiro, d: DesenhoDaLanca, z: number, de = a.lugares.comeco + 2 * a.k): BarraDeFerro[] {
  const { k } = a
  const [quina, fim] = [d.nos[d.dobra], d.nos[d.nos.length - 1]]
  const medidas = { vira: [0, 0, 1] as Ponto3, larg: LONGARINA.larg * k, alto: LONGARINA.alto * k }
  return [-1, 1].flatMap((s): BarraDeFerro[] => [
    { a: [quina.x - 1 * k, s * quina.meia, z * k], b: [fim.x + 3 * k, s * (fim.meia - 0.7 * k), z * k], ...medidas },
    { a: [de, s * MEIO_VAO * k, z * k], b: [quina.x + 1 * k, s * MEIO_VAO * k, z * k], ...medidas },
  ])
}

export function ziguezagueDaLanca(d: DesenhoDaLanca, k: number, z: number, vira: 1 | -1): BarraDeFerro[] {
  return d.nos.slice(1).map((n, i): BarraDeFerro => {
    const de = d.nos[i]
    return { a: [de.x, vira * lado(i) * de.meia, z * k], b: [n.x, -vira * lado(i) * n.meia, z * k], vira: [0, 0, 1], larg: DIAGONAL.larg * k, alto: DIAGONAL.alto * k }
  })
}

/** O lado da lança que está de frente na 3/4 (ou nenhum, com ela de pé na tela). */
function planoDaFrente(a: Canteiro, d: DesenhoDaLanca): PecaNaVista[] {
  const s = Math.sign(Math.round(a.girado([0, 1, 0])[1]))
  if (a.olhar === 0 || s === 0) return []
  const { k } = a
  const [alto, baixo] = [(ALTURAS.deCima - 1) * k, (ALTURAS.deBaixo + 1) * k]
  return d.nos.slice(1).map((n, i) => {
    const de = d.nos[i]
    const desce = lado(i) === s
    const fora = (LONGARINA.larg / 2) * k
    return barraDo(a, { a: [de.x, s * (de.meia + fora), desce ? alto : baixo], b: [n.x, s * (n.meia + fora), desce ? baixo : alto], vira: [0, s, 0], larg: 4 * k, alto: 2.2 * k }, a.cores.diagonal, { semente: 66600 + i, ferrugem: 0.5, dasPontas: 9 })
  })
}

/** A chapa de um nó da lança, com um rebite em cada barra. */
function no(a: Canteiro, n: { x: number; meia: number }, i: number): ChapaRebitada {
  const { k } = a
  const s = lado(i)
  const g = (q: number): number => hash(i, q, 651) - 0.5
  const em = (dx: number, dentro: number): Ponto3 => [n.x + dx * k, s * (n.meia + (3.6 - dentro) * k), (ALTURAS.deCima + 3) * k]
  const abre = 8 + g(1) * 1.6
  return {
    contorno: [em(-abre, 0), em(abre, 0), em(abre, 6.2), em(4.2, 11 + g(2)), em(-4.2, 11 + g(2)), em(-abre, 6.2)],
    vira: [0, 0, 1],
    rebites: [em(-5, 3.4), em(5, 3.4), em(-3.2, 8.2), em(3.2, 8.2)],
    grossa: 1.4 * k,
    raioDoRebite: 1.35 * k,
  }
}

/** A lança inteira, de baixo para cima. */
export function lancaNaVista(a: Canteiro, d: DesenhoDaLanca): PecaNaVista[] {
  const { k, cores, lugares } = a
  const fim = d.nos[d.nos.length - 1]
  const atras = (z: number): BarraDeFerro[] =>
    [lugares.comeco + 4.4 * k, lugares.comeco + 66 * k].map((x): BarraDeFerro => ({ a: [x, -MEIO_VAO * k, z * k], b: [x, MEIO_VAO * k, z * k], vira: [0, 0, 1], larg: 5.4 * k, alto: 4.4 * k }))
  const baixo = { claro: 0.5, ferrugem: 0.4, contorno: 0.24 }
  return [
    ...(a.olhar === 1 ? longarinasDaLanca(a, d, ALTURAS.deBaixo).map((b, i) => barraDo(a, { ...b, larg: 4.4 * k, alto: 4 * k }, cores.longarina, { ...baixo, claro: 0.7, semente: 66500 + i })) : []),
    ...ziguezagueDaLanca(d, k, ALTURAS.deBaixo, -1).map((b, i) => barraDo(a, { ...b, larg: 3.4 * k }, cores.diagonal, { ...baixo, semente: 66520 + i })),
    ...planoDaFrente(a, d),
    ...ziguezagueDaLanca(d, k, ALTURAS.deCima + 1, 1).map((b, i) => barraDo(a, b, cores.diagonal, { semente: 66640 + i, ferrugem: 0.7, dasPontas: 15 })),
    ...atras(ALTURAS.deCima).map((b, i) => barraDo(a, b, cores.diagonal, { semente: 66680 + i, ferrugem: 0.7, dasPontas: 12 })),
    ...longarinasDaLanca(a, d, ALTURAS.deCima).map((b, i) => barraDo(a, b, cores.longarina, { semente: 66690 + i, ferrugem: 0.5, dasPontas: 14, dobra: 0.36, afastada: 2 * k })),
    ...d.nos.slice(0, -1).flatMap((n, i) => chapaDo(a, no(a, n, i), cores.no, { semente: 66700 + i, ferrugem: 0.75, afastada: 1.6 * k })),
    // O bico: a chapa que fecha a ponta, a travessa e a roldana.
    ...chapaDo(a, { contorno: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]): Ponto3 => [fim.x + 3 * k, i * (fim.meia + 2 * k), ((ALTURAS.deBaixo + ALTURAS.deCima) / 2 + j * 11.4) * k]), vira: [1, 0, 0], rebites: [], grossa: 1.4 * k, raioDoRebite: 1 }, cores.diagonal, { semente: 66742, ferrugem: 0.8 }),
    barraDo(a, { a: [fim.x, -fim.meia - 2.6 * k, (ALTURAS.deCima + 1) * k], b: [fim.x, fim.meia + 2.6 * k, (ALTURAS.deCima + 1) * k], vira: [0, 0, 1], larg: 5.6 * k, alto: 6 * k }, cores.no, { semente: 66740, ferrugem: 0.8, afastada: 1.6 * k }),
    varaDo(a, [fim.x - 6 * k, 0, (ALTURAS.deCima + 2) * k], [fim.x + 3 * k, 0, (ALTURAS.deCima + 2) * k], 2.7 * k, cores.cobre, 66741, 0.9, 1.4 * k),
  ]
}

/** A que distância da beira começa o rebaixo da tampa de um bloco. */
const REBAIXO = 3.6

/** O que o bloco fundido tem: duas nervuras deitadas nos lados, e o azinhavre que escorre da tampa. */
function peleDoBloco(a: Canteiro, f: FaceDoBloco, i: number): (X: number, Y: number, s: Float32Array, direta: number) => void {
  const { k } = a
  const tela = faceNaTela({ o: a.girado(f.meio), u: a.girado(f.u), v: a.girado(f.v) }, a.olhar)
  const [ox, oy] = tela.ponto(0, 0)
  const daLuz = (p: readonly [number, number]): number => (p[0] - ox) * LUZ[0] + (p[1] - oy) * LUZ[1]
  const [luzU, luzV] = [daLuz(tela.ponto(1, 0)), daLuz(tela.ponto(0, 1))]
  return (X, Y, s, direta) => {
    tela.ler(X, Y)
    const { u, v } = NA_FACE
    if (f.qual === 'topo') {
      const [du, dv] = [f.meiaU - Math.abs(u), f.meiaV - Math.abs(v)]
      const daBeira = Math.min(du, dv)
      // O miolo da tampa é rebaixado, como em toda peça fundida: a quina do rebaixo é escura do lado da luz.
      const n = du < dv ? (u > 0 ? luzU : -luzU) : v > 0 ? luzV : -luzV
      const noRebaixo = quina(daBeira - REBAIXO * k, 1.3 * k)
      clarear(s, 1 - 0.5 * noRebaixo * limitar(n * 1.6, 0, 1) - 0.1 * degrau(REBAIXO * k, (REBAIXO + 1) * k, daBeira))
      puxar(s, a.cores.cobre.faixa, 0.5 * noRebaixo * limitar(-n * 1.6, 0, 1))
      // Nele a chuva fica: o azinhavre junta rente à quina.
      const onde = ruido((u * 0.13) / k + i * 7.1, (v * 0.09) / k + 3)
      puxar(s, AZINHAVRE, 0.4 * degrau(-0.06, 0.34, onde) * degrau(0.2 * k, 1.6 * k, daBeira - REBAIXO * k) * (1 - 0.6 * degrau(2 * k, 6 * k, daBeira - REBAIXO * k)))
      return
    }
    // A nervura: um fio claro em cima e um escuro embaixo.
    for (const em of [0.34, -0.42]) {
      const longe = v - em * f.meiaV
      puxar(s, a.cores.cobre.faixa, 0.42 * quina(longe - 1.4 * k, 1.2 * k) * limitar(0.7 + direta, 0, 1))
      clarear(s, 1 - 0.34 * quina(longe + 1.3 * k, 1.6 * k))
    }
    const coluna = ruido((u * 0.15) / k + i * 5.3, 2.7)
    const desceu = (f.meiaV - v) / (2 * f.meiaV)
    const alcance = 0.12 + 1.1 * degrau(-0.1, 0.5, coluna + 0.2 * ruido((u * 0.5) / k, 9.1))
    puxar(s, AZINHAVRE, 0.42 * (1 - degrau(0.3, 1, desceu / alcance)) * degrau(-0.35, 0.2, coluna))
  }
}

/** Os três blocos do contrapeso e as cintas deles. */
export function contrapesoNaVista(a: Canteiro): PecaNaVista[] {
  const { k, cores, lugares } = a
  const blocos = BLOCOS.map((b) => ({
    x: lugares.comeco + b.em * k,
    y: 0,
    meiaX: b.meiaX * k,
    meiaY: b.meiaY * k,
    z0: (ALTURAS.deCima + 3 - b.desce) * k,
    z1: (ALTURAS.deCima + 3 + b.sobe) * k,
  }))
  // Na 3/4, com a lança de pé na tela, o bloco de trás entra primeiro.
  const ordem = blocos.map((b, i) => ({ b, i, y: a.girado([b.x, 0, 0])[1] })).sort((p, q) => p.y - q.y)
  const feitos = ordem.flatMap(({ b, i }) =>
    facesDoBloco(b).flatMap((f, j) => {
      // Dois parafusos de ponta a ponta atravessam os blocos: as porcas aparecem nas faces de fora.
      const porcas = f.qual === 'topo' ? [-0.83, 0.83].map((t): Ponto3 => [f.meio[0] + f.v[0] * f.meiaV * t, f.meio[1] + f.v[1] * f.meiaV * t, f.meio[2]]) : [-0.52, 0.52].map((t): Ponto3 => [f.meio[0] + f.u[0] * f.meiaU * t, f.meio[1] + f.u[1] * f.meiaU * t, f.meio[2] + f.meiaV * 0.36])
      const largo = f.qual === 'topo' || f.meiaU > 14 * k
      return chapaDo(a, { contorno: f.contorno, vira: f.vira, rebites: largo ? porcas : [], grossa: 0, raioDoRebite: 2.4 * k, chanfro: 1.7, mancha: 0.7, porCima: peleDoBloco(a, f, i) }, i === 1 ? cores.cobre : cores.cobreEscuro, { semente: 66760 + i * 10 + j, ferrugem: 0.3, afastada: f.qual === 'topo' ? 2.2 * k : undefined }, a.cobre)
    }),
  )
  const z = (ALTURAS.deCima + 17) * k
  const [x0, x1] = [lugares.comeco - 0.5 * k, lugares.comeco + 64.5 * k]
  const cintas = [-17, 17].map((y, i) => barraDo(a, { a: [x0, y * k, z], b: [x1, y * k, z], vira: [0, 0, 1], larg: 4.6 * k, alto: 2 * k }, cores.no, { semente: 66800 + i, ferrugem: 0.8, dasPontas: 10, afastada: 2 * k }))
  return [...feitos, ...cintas]
}

/** A ponta em cima do prato e os tirantes. */
export function pontaNaVista(a: Canteiro, d: DesenhoDaLanca): PecaNaVista[] {
  const { k, cores, lugares } = a
  const x = lugares.torre
  const [z0, z1] = [(ALTURAS.deCima + 3) * k, ALTURAS.ponta * k]
  const pe = (i: number, j: number): Ponto3 => [x + i * 16 * k, j * MEIO_VAO * k, z0]
  const alto = (i: number, j: number): Ponto3 => [x + i * 2 * k, j * 3 * k, z1]
  // As pernas de trás primeiro; a face larga de cada uma olha para fora e para cima.
  const pernas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => ({ i, j, y: a.girado(pe(i, j))[1] })).sort((p, q) => p.y - q.y)
  const segura = d.nos[Math.max(2, Math.round(d.dobra * 0.72))]
  const tirante = (ate: Ponto3, i: number, j: number, semente: number): PecaNaVista => varaDo(a, alto(i, j), ate, 1.15 * k, cores.no, semente, 0.95, 4 * k)
  const tirantes = [-1, 1].flatMap((j) => [
    tirante([segura.x, j * (MEIO_VAO - 1) * k, z0], 1, j, 66860 + j),
    tirante([lugares.comeco + 62 * k, j * (MEIO_VAO - 3) * k, (ALTURAS.deCima + 18) * k], -1, j, 66865 + j),
  ])
  const chapeu = facesDoBloco({ x, y: 0, meiaX: 5.6 * k, meiaY: 6.6 * k, z0: z1 - 5 * k, z1: z1 + 4 * k })
  return [
    ...pernas.map(({ i, j }, n) => barraDo(a, { a: pe(i, j), b: alto(i, j), vira: Math.abs(a.girado([0, 1, 0])[1]) > 0.5 ? [0, j * 0.94, 0.34] : [i * 0.94, 0, 0.34], larg: 5.6 * k, alto: 4 * k }, cores.longarina, { semente: 66840 + n, ferrugem: 0.6, dasPontas: 12, afastada: 3 * k })),
    ...tirantes,
    ...chapeu.flatMap((f, j) => chapaDo(a, { contorno: f.contorno, vira: f.vira, rebites: f.qual === 'topo' ? [f.meio] : [], grossa: 0, raioDoRebite: 2.2 * k }, cores.no, { semente: 66850 + j, ferrugem: 0.6, afastada: f.qual === 'topo' ? 3 * k : undefined })),
  ]
}
