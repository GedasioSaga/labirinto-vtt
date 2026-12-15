/**
 * O QUE O GUINDASTE LEVA (14/12/2026): o carrinho que corre em cima da lança, com o tambor do cabo; o gancho na ponta do
 * cabo; e o caixote amarrado em cruz. A carga balança: está sempre um pouco fora do prumo, para o lado de quem olha. Sem
 * isso, de cima, a lança a esconderia inteira, e ninguém veria o cabo.
 */
import { hash, type Rgb } from '../../../ruido'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import { noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'
import { faceNaTela, NA_FACE, naFace } from '../doCorpoEmPe/faces'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { ruido } from '../motor'
import { LUZ, type PecaNaVista } from '../tubosEmDuasVistas'
import { ALTURAS, barraDo, chapaDo, cordaDo, facesDoBloco, varaDo, type Bloco, type Canteiro, type FaceDoBloco } from './canteiro'
import { MEIO_VAO } from './lanca'

/** Quanto a carga balança para o lado (px), a que altura vai o gancho carregado e a do gancho vazio. */
const BALANCO = 46
const ALTURA_DO_GANCHO = 112
const ALTURA_DO_GANCHO_VAZIO = 84

/** O disco de cada lado do tambor do cabo. */
const RAIO_DO_DISCO = 9.6
const LADOS_DO_DISCO = 18

/** O caixote: meia largura, o chão dele, a tampa e quanto ele girou na corda. */
export const CAIXOTE = { meia: 31, z0: 36, z1: 88, ang: 0.2 }

/** A madeira velha do caixote, puxada para o vinho, e a corda suja. */
const MADEIRA: TonsDoMetal = { sombra: [0x4c, 0x3b, 0x42], meio: [0x72, 0x57, 0x50], luz: [0x99, 0x79, 0x68], faixa: [0xbc, 0xa0, 0x88] }
const CORDA: TonsDoMetal = { sombra: [0x5a, 0x4c, 0x4c], meio: [0x8a, 0x78, 0x6c], luz: [0xb4, 0xa2, 0x8e], faixa: [0xd0, 0xc2, 0xac] }
const SOMBRA_DA_CORDA: Rgb = [0x46, 0x38, 0x3e]

/** O prumo da carga: onde ela está em planta. */
export function lugarDaCarga(a: Canteiro): readonly [number, number] {
  return [a.lugares.carrinho + 3 * a.k, a.lado * BALANCO * a.k]
}

export function blocoDoCaixote(a: Canteiro): Bloco {
  const [x, y] = lugarDaCarga(a)
  const { meia, z0, z1, ang } = CAIXOTE
  return { x, y, meiaX: meia * a.k, meiaY: meia * a.k, z0: z0 * a.k, z1: z1 * a.k, ang: ang * a.lado }
}

/** Uma face do caixote: tábuas, a moldura pregada por cima delas, as cantoneiras de ferro e a corda em cruz. */
function faceDeMadeira(a: Canteiro, f: FaceDoBloco, semente: number): PecaNaVista[] {
  const { k, olhar, cores } = a
  const tela = faceNaTela({ o: a.girado(f.meio), u: a.girado(f.u), v: a.girado(f.v) }, olhar)
  if (!tela.visivel) return []
  const { meiaU, meiaV } = f
  const topo = f.qual === 'topo'
  const tabuas = topo ? 5 : 4
  const moldura = 7 * k
  // Para que lado da face cai a luz da tela.
  const [ox, oy] = tela.ponto(0, 0)
  const [px, py] = tela.ponto(1, 0)
  const [qx, qy] = tela.ponto(0, 1)
  const luzU = (px - ox) * LUZ[0] + (py - oy) * LUZ[1]
  const luzV = (qx - ox) * LUZ[0] + (qy - oy) * LUZ[1]
  const corda = (s: Float32Array, longe: number, ao: number, vira: number): void => {
    const meia = 2 * k
    if (longe > meia + 2.6 * k || longe < -meia - 2.6 * k) return
    const fora = Math.abs(longe) - meia
    if (fora > 0) {
      // Do lado de lá da luz ela faz sombra na tábua.
      puxar(s, SOMBRA_DA_CORDA, (longe * vira < 0 ? 0.6 : 0.24) * (1 - fora / (2.6 * k)))
      return
    }
    const torcida = Math.sin(((ao + longe * 0.8) / k) * 1.35)
    pintarTom(CORDA, 0.36 + (longe / meia) * vira * 0.42 + torcida * 0.16, s)
  }
  return [
    {
      forma: naFace(tela, [[-meiaU, -meiaV], [meiaU, -meiaV], [meiaU, meiaV], [-meiaU, meiaV]]),
      mat: a.ferro,
      o: {
        bisel: 0,
        contorno: 0.36,
        metal: 0,
        semente,
        textura: (_u, _v, X, Y, peca, s) => {
          tela.ler(X, Y)
          const { u, v } = NA_FACE
          const [du, dv] = [meiaU - Math.abs(u), meiaV - Math.abs(v)]
          const naMoldura = Math.min(du, dv) < moldura
          const deitada = naMoldura ? dv <= du : true
          const [ao, at] = deitada ? [u, v] : [v, u]
          let direta = tela.direta
          let escuro = 0
          let tom = 1
          if (naMoldura) {
            // A moldura: quatro tábuas por cima das outras, com a quina de dentro fazendo sombra.
            const dentro = moldura - Math.min(du, dv)
            const fora = Math.min(du, dv)
            const n = deitada ? (v > 0 ? luzV : -luzV) : u > 0 ? luzU : -luzU
            direta += 0.55 * n * (quina(fora - 0.8 * k, 1.2 * k) - quina(dentro - 0.7 * k, 1.1 * k))
            tom = 1.08 + (hash(deitada ? (v > 0 ? 1 : 2) : u > 0 ? 3 : 4, semente, 652) - 0.5) * 0.12
            if (Math.abs(du - dv) < 0.6 * k) escuro = 0.3
          } else {
            const passo = (2 * (meiaV - moldura)) / tabuas
            const t = (v + meiaV - moldura) / passo
            const qual = Math.floor(t)
            const naFresta = Math.min(t - qual, qual + 1 - t) * passo
            escuro = 0.5 * (1 - degrau(0, 1.1 * k, naFresta))
            tom = 0.9 + (hash(qual, semente, 653) - 0.5) * 0.22
            // A sombra da moldura na tábua de baixo: um fio em toda a volta, e mais larga do lado da luz.
            escuro = Math.max(escuro, 0.46 * (1 - degrau(0.2 * k, 1.7 * k, Math.min(du, dv) - moldura)))
            const naSombra = Math.max(luzV * v > 0 ? 1 - degrau(0, 3 * k, dv - moldura) : 0, luzU * u > 0 ? 1 - degrau(0, 3 * k, du - moldura) : 0)
            escuro = Math.max(escuro, 0.36 * naSombra)
          }
          const veio = ruido((ao * 0.05) / k + peca.su + (naMoldura ? 40 : 0), (at * 0.75) / k + peca.sv)
          const no = ruido((ao * 0.16) / k + peca.sv, (at * 0.24) / k + 6)
          pintarTom(MADEIRA, direta + veio * 0.34 + (no > 0.36 ? -0.3 * degrau(0.36, 0.46, no) : 0), s)
          puxar(s, MADEIRA.faixa, 0.26 * degrau(0.05, 0.4, veio) * degrau(0.2, 0.6, direta))
          clarear(s, tom * (1 - escuro))
          // A cantoneira de ferro de cada canto, com o prego dela.
          if (du < 9.4 * k && dv < 9.4 * k && du + dv < 13.4 * k) {
            const beira = quina(13.4 * k - du - dv, 1.6 * k)
            pintarTom(cores.no, tela.direta - 0.08 + 0.4 * quina(Math.min(du, dv) - 0.8 * k, 1.2 * k) * (v > 0 ? luzV : -luzV) - 0.2 * beira, s)
            const prego = Math.hypot(du - 4.4 * k, dv - 4.4 * k)
            puxar(s, cores.no.faixa, 0.7 * quina(prego, 1.3 * k))
            clarear(s, 1 - 0.3 * quina(prego - 1.9 * k, 0.9 * k))
            enferrujar(s, 0.7 * degrau(-0.05, 0.35, ruido((u * 0.2) / k + 4, (v * 0.2) / k + peca.su)), 0.5, direta)
          }
          // A corda: em cruz na tampa, e descendo pelo meio de cada lado.
          corda(s, u - 1.4 * k, v, luzU)
          if (topo) corda(s, v + 1 * k, u, luzV)
          assentar(s)
        },
      },
    },
  ]
}

/** O cabo, o gancho e, se houver, o caixote: tudo o que fica por baixo da lança. */
export function cargaNaVista(a: Canteiro, comCarga: boolean): PecaNaVista[] {
  const { k, lado, cores, lugares } = a
  const [cx, cy] = lugarDaCarga(a)
  const z = (comCarga ? ALTURA_DO_GANCHO : ALTURA_DO_GANCHO_VAZIO) * k
  const pecas: PecaNaVista[] = []
  if (comCarga) {
    const bloco = blocoDoCaixote(a)
    for (const [i, f] of facesDoBloco(bloco).entries()) pecas.push(...faceDeMadeira(a, f, 67000 + i))
    // As quatro pernas da linga sobem do meio de cada quina até o gancho.
    const topo = facesDoBloco(bloco)[4]
    const pontas = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]): Ponto3 => [topo.meio[0] + (topo.u[0] * i + topo.v[0] * j) * topo.meiaU, topo.meio[1] + (topo.u[1] * i + topo.v[1] * j) * topo.meiaV, topo.meio[2]])
    const naOrdem = pontas.map((p) => ({ p, y: a.girado(p)[1] })).sort((p, q) => p.y - q.y)
    for (const [i, { p }] of naOrdem.entries()) pecas.push(cordaDo(a, [p, [cx, cy, z - 2 * k]], 1.5 * k, CORDA, 67010 + i, 0.8, 5 * k))
  } else {
    // O gancho vazio pende no rumo do balanço, e por isso a curva dele se vê de cima.
    const pende = (aoLado: number, desce: number): Ponto3 => [cx + aoLado * k, cy + lado * desce * 0.62 * k, z - desce * 0.78 * k]
    pecas.push(cordaDo(a, [pende(0, 2), pende(0, 11)], 1.9 * k, cores.no, 67020, 0.8))
    pecas.push(cordaDo(a, [pende(0, 10), pende(-5.4, 15), pende(-6, 21), pende(-1, 25.4), pende(5, 23.6), pende(7.4, 18)], 2.5 * k, cores.no, 67021, 0.9, 3 * k))
  }
  // O bloco do gancho, com a roldana de cobre, e os dois ramais do cabo até o tambor.
  const bloco = { x: cx, y: cy, meiaX: 6 * k, meiaY: 4.6 * k, z0: z - 3 * k, z1: z + 10 * k }
  const faces = facesDoBloco(bloco).flatMap((f, i) => chapaDo(a, { contorno: f.contorno, vira: f.vira, rebites: [f.meio], grossa: 0, raioDoRebite: 2 * k }, cores.cobre, { semente: 67030 + i, ferrugem: 0.6, afastada: f.qual === 'topo' ? 3 * k : undefined }, a.cobre))
  const sai = (s: number): Ponto3 => [lugares.carrinho + s * 3.4 * k, lado * 12 * k, (ALTURAS.deCima + 8) * k]
  const ramais = [-1, 1].map((s, i) => varaDo(a, sai(s), [cx + s * 3 * k, cy, z + 10 * k], 1 * k, cores.cabo, 67040 + i, 0.95, 4 * k))
  return [...pecas, ...ramais, ...faces]
}

/** O carrinho em cima da lança, com o tambor em que o cabo se enrola. */
export function carrinhoNaVista(a: Canteiro): PecaNaVista[] {
  const { k, cores, lugares } = a
  const x = lugares.carrinho
  const [zl, zt] = [(ALTURAS.deCima + 6) * k, (ALTURAS.deCima + 10) * k]
  const para: Ponto3 = [0, 0, 1]
  const rodas = [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ i, j }))).map(({ i, j }, n) =>
    varaDo(a, [x + i * 15 * k, j * (MEIO_VAO + 1.6) * k, zl], [x + i * 15 * k, j * (MEIO_VAO + 4.4) * k, zl], 3.9 * k, cores.diagonal, 67100 + n, 0.3, 1.4 * k),
  )
  const quadro = [
    ...[-1, 1].map((j, n) => barraDo(a, { a: [x - 21 * k, j * MEIO_VAO * k, zl], b: [x + 21 * k, j * MEIO_VAO * k, zl], vira: para, larg: 5.6 * k, alto: 5 * k }, cores.no, { semente: 67110 + n, ferrugem: 0.7, dasPontas: 8, afastada: 2.4 * k })),
    ...[-1, 1].map((i, n) => barraDo(a, { a: [x + i * 15.6 * k, -(MEIO_VAO + 3) * k, zt], b: [x + i * 15.6 * k, (MEIO_VAO + 3) * k, zt], vira: para, larg: 6 * k, alto: 4 * k }, cores.no, { semente: 67114 + n, ferrugem: 0.7, dasPontas: 8, afastada: 2.4 * k })),
  ]
  // O tambor: um cilindro deitado de través, com o cabo enrolado entre dois discos.
  const eixo = (y: number): Ponto3 => [x, y * k, zt + 3 * k]
  const rolo = varaDo(a, eixo(-11.4), eixo(11.4), 7.4 * k, cores.cabo, 67120, 0.8, 3 * k)
  const [r0, r1] = [noOlhar(a.girado(eixo(-11.4)), a.olhar), noOlhar(a.girado(eixo(11.4)), a.olhar)]
  const l = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) || 1
  const [ux, uy] = [(r1[0] - r0[0]) / l, (r1[1] - r0[1]) / l]
  const daPele = rolo.o.textura
  const enrolado: PecaNaVista = {
    ...rolo,
    o: {
      ...rolo.o,
      textura: (u, v, X, Y, p, s, escala) => {
        daPele?.(u, v, X, Y, p, s, escala)
        // As voltas do cabo: um fio escuro entre uma e outra, e uma camada que acaba antes do fim do tambor.
        const ao = ((X - r0[0]) * ux + (Y - r0[1]) * uy) / k
        const volta = Math.abs(ao / 2.5 - Math.round(ao / 2.5)) * 2.5
        clarear(s, (1 - 0.34 * limitar(1 - volta / 0.9, 0, 1)) * (ao > 17.4 ? 0.82 : 1))
        assentar(s)
      },
    },
  }
  // Os dois discos que seguram o cabo: de frente para quem olha são redondos, e de cima (ou de lado) só a beira deles.
  const paraQuemOlha = a.olhar === 0 ? 0 : Math.sign(Math.round(a.girado([0, 1, 0])[1]))
  const disco = (y: number, n: number): PecaNaVista[] => {
    const z = zt + 3 * k
    if (paraQuemOlha === 0) return [barraDo(a, { a: [x - RAIO_DO_DISCO * k, y * k, z], b: [x + RAIO_DO_DISCO * k, y * k, z], vira: para, larg: 3 * k, alto: 12 * k }, cores.cobre, { semente: 67130 + n, ferrugem: 0.5, dasPontas: 5, afastada: 2 * k })]
    const volta = Array.from({ length: LADOS_DO_DISCO }, (_, i): Ponto3 => {
      const t = (i / LADOS_DO_DISCO) * Math.PI * 2
      return [x + Math.cos(t) * RAIO_DO_DISCO * k, (y + 1.5 * paraQuemOlha) * k, z + Math.sin(t) * RAIO_DO_DISCO * k]
    })
    return chapaDo(a, { contorno: volta, vira: [0, paraQuemOlha, 0], rebites: [[x, y * k, z]], grossa: 3 * k, raioDoRebite: 2.8 * k, chanfro: 1.4 }, cores.cobre, { semente: 67130 + n, ferrugem: 0.4, afastada: 2 * k }, a.cobre)
  }
  const longe = paraQuemOlha < 0 ? 12.4 : -12.4
  return [...rodas, ...quadro, ...disco(longe, 0), enrolado, ...disco(-longe, 1)]
}
