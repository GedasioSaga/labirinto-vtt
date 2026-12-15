/**
 * O CHÃO DA COLUNA DE DESCARGA (14/12/2026): as quatro argolas de prender pulso, abertas, de ferro forrado de pano gasto,
 * presas ao anel de aterramento por um elo; a fuligem que as descargas deixaram em volta de cada uma; e os três arcos
 * finos que saltam da esfera até as argolas quando a coluna está ativa (curtos de dente, azul-esbranquiçados, sem neon).
 */
import { hash, type Rgb } from '../../../ruido'
import { anel, cadeia, elipse, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca, type Sombra } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { LUZ_EM_PE, noOlhar, sombraDoCorpo, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr } from '../doCorpoEmPe/barras'
import { ARGOLAS, BOBINA, COM_ARCO, ESFERA, GRAUS, noLugar, type Coluna } from './obra'

const PANO: Rgb = [0x90, 0x7a, 0x5e]
const PANO_ESCURO: Rgb = [0x5c, 0x4a, 0x42]
const FULIGEM: MaterialDaPeca = { classe: 'liso', rgb: [0x26, 0x24, 0x2c] }
const ARCO: MaterialDaPeca = { classe: 'liso', rgb: [0xb9, 0xc9, 0xe6] }
const COR_DO_ARCO: Rgb = [0xb9, 0xc9, 0xe6]
const HALO: Rgb = [0x8e, 0xa0, 0xc4]
const CERNE: Rgb = [0xe2, 0xe8, 0xf2]
/** A abertura da argola (meia, em graus), virada para fora, e a altura em que ela está deitada. */
const ABERTURA = 21
const ALTO_DA_ARGOLA = 1.2

/** O rumo de cada argola na planta do objeto (sem giro). */
function rumo(i: number): Ponto {
  const a = ARGOLAS.angulos[i] * GRAUS
  return [Math.cos(a), Math.sin(a)]
}

/** Uma argola aberta, deitada: o ferro com a quina redonda e o pano gasto por dentro. */
function argola(q: Coluna, olhar: Olhar, i: number): PecaNaVista {
  const { k } = q
  const [ux, uy] = rumo(i)
  const [cx, cy] = noOlhar(noLugar(q, ux * ARGOLAS.r, uy * ARGOLAS.r, ALTO_DA_ARGOLA), olhar)
  const [fx, fy] = naTela(q.quartos, ux, uy)
  const cosAbertura = Math.cos(ABERTURA * GRAUS)
  const L = LUZ_EM_PE[olhar]
  const meioDoFerro = (ARGOLAS.fora + ARGOLAS.pano) / 2
  const meiaDoFerro = (ARGOLAS.fora - ARGOLAS.pano) / 2
  return {
    forma: anel(cx, cy, ARGOLAS.fora * k, ARGOLAS.fora * k, ARGOLAS.dentro * k, ARGOLAS.dentro * k),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 73000 + i,
      projeta: { dist: 0.8 * k, forca: 0.32, suave: 0.6 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const dx = (X - cx) / k
        const dy = (Y - cy) / k
        const r = Math.max(1e-3, Math.hypot(dx, dy))
        if ((dx * fx + dy * fy) / r > cosAbertura) {
          s[5] = 0
          return
        }
        if (r > ARGOLAS.pano) {
          const t = Math.max(-1, Math.min(1, (r - meioDoFerro) / meiaDoFerro))
          const direta = t * ((dx / r) * L[0] + (dy / r) * L[1]) + Math.sqrt(1 - t * t) * L[2]
          pintarTom(q.ferro, direta, s)
          const velha = degrau(0, 0.45, ruido(dx * 0.5 + peca.su, dy * 0.5))
          if (velha > 0.02) enferrujar(s, 0.6 * velha, 0.4, direta)
        } else {
          // O pano: gasto, com os fios soltos e a mancha escura de quem ficou preso ali.
          for (let c = 0; c < 3; c += 1) s[c] = PANO[c]
          puxar(s, PANO_ESCURO, 0.45 * degrau(-0.1, 0.5, ruido(dx * 0.9 + peca.sv, dy * 0.9)))
          clarear(s, 0.78 + 0.22 * degrau(ARGOLAS.dentro, ARGOLAS.pano, r) + 0.1 * ruido(dx * 2.2, dy * 2.2))
        }
        assentar(s)
      },
    },
  }
}

/** O elo curto que prende a argola ao anel de aterramento. */
function elo(q: Coluna, olhar: Olhar, i: number): PecaNaVista {
  const [ux, uy] = rumo(i)
  const de = 53.2
  const ate = ARGOLAS.r - ARGOLAS.fora + 0.6
  return barraNoAr(noLugar(q, ux * de, uy * de, ALTO_DA_ARGOLA), noLugar(q, ux * ate, uy * ate, ALTO_DA_ARGOLA), 1.3 * q.k, olhar, q.ferro, q.matFerro, { semente: 73010 + i, claro: 0.6, ferrugem: 0.7 })
}

/** A fuligem em volta de cada argola, deixada pelas descargas. */
function fuligem(q: Coluna, i: number): PecaNaVista {
  const { k } = q
  const [ux, uy] = rumo(i)
  const [x, y] = noLugar(q, ux * (ARGOLAS.r - 2), uy * (ARGOLAS.r - 2), 0)
  return { forma: elipse(x, y, 10.5 * k, 9.5 * k), mat: FULIGEM, o: { bisel: 0, contorno: 0, metal: 0, alfa: 0.34, suave: 4.5 * k, semente: 73020 + i } }
}

/** As argolas, os elos e a fuligem, na ordem em que vão ao chão. */
export function chao(q: Coluna, olhar: Olhar): { readonly baixo: PecaNaVista[]; readonly argolas: PecaNaVista[] } {
  const quatro = ARGOLAS.angulos.map((_, i) => i)
  return {
    baixo: quatro.map((i) => fuligem(q, i)),
    argolas: quatro.flatMap((i) => [elo(q, olhar, i), argola(q, olhar, i)]),
  }
}

/** O caminho de um arco, no espaço: da pele da esfera até a argola, abaulado para fora e com os dentes curtos. */
function caminhoDoArco(q: Coluna, j: number): { readonly tronco: Ponto3[]; readonly galho: Ponto3[] } {
  const i = COM_ARCO[j]
  const [ux, uy] = rumo(i)
  const alvo = [ux * (ARGOLAS.r - 1.5), uy * (ARGOLAS.r - 1.5), ALTO_DA_ARGOLA + 0.6] as const
  const rumo3 = [alvo[0], alvo[1], alvo[2] - ESFERA.z] as const
  const l = Math.hypot(...rumo3)
  const ini = [(rumo3[0] / l) * (ESFERA.raio + 0.3), (rumo3[1] / l) * (ESFERA.raio + 0.3), ESFERA.z + (rumo3[2] / l) * (ESFERA.raio + 0.3)] as const
  // O desvio anda aos poucos (cada passo herda metade do anterior): um fio que treme, não um raio de desenho animado.
  const pontos = 20
  const espaco: [number, number, number][] = []
  let [dente, salto] = [0, 0]
  for (let n = 0; n <= pontos; n += 1) {
    const t = n / pontos
    const bojo = Math.sin(Math.PI * t) * (BOBINA.dentro * 0.75)
    dente = dente * 0.5 + (hash(j, n, 81) - 0.5) * 4
    salto = salto * 0.5 + (hash(j, n, 82) - 0.5) * 3
    const preso = Math.sqrt(Math.sin(Math.PI * t))
    espaco.push([ini[0] + (alvo[0] - ini[0]) * t + ux * bojo - uy * dente * preso, ini[1] + (alvo[1] - ini[1]) * t + uy * bojo + ux * dente * preso, ini[2] + (alvo[2] - ini[2]) * t + Math.sin(Math.PI * t) * 7 + salto * preso])
  }
  // Um galho curto que se solta do meio e morre no ar.
  const de = espaco[12]
  const lado = hash(j, 9, 83) > 0.5 ? 1 : -1
  const galho: [number, number, number][] = [de, [de[0] - uy * lado * 5 + ux * 2, de[1] + ux * lado * 5 + uy * 2, de[2] - 3], [de[0] - uy * lado * 7.5 + ux * 5.5, de[1] + ux * lado * 7.5 + uy * 5.5, de[2] - 7.5]]
  return { tronco: espaco.map(([x, y, z]) => noLugar(q, x, y, z)), galho: galho.map(([x, y, z]) => noLugar(q, x, y, z)) }
}

/** Os três arcos (a peça que pisca): o halo fraco por baixo e o fio claro por cima, com o miolo quase branco. */
export function arcos(q: Coluna, olhar: Olhar): PecaNaVista[] {
  const { kd } = q
  return COM_ARCO.flatMap((_, j) => {
    const { tronco, galho } = caminhoDoArco(q, j)
    const naTelaDe = (p: readonly Ponto3[]): Ponto[] => p.map((x) => noOlhar(x, olhar))
    const linha = (r: number): Forma => uniao(cadeia(naTelaDe(tronco), r), cadeia(naTelaDe(galho), r * 0.8))
    const fio = linha(0.48 * kd)
    return [
      {
        forma: linha(2 * kd),
        mat: ARCO,
        o: {
          bisel: 0,
          contorno: 0,
          metal: 0,
          alfa: 0.15,
          suave: 1.6 * kd,
          semente: 73100 + j,
          textura: (_u, _v, _x, _y, _p, s) => {
            for (let c = 0; c < 3; c += 1) s[c] = HALO[c]
            s[3] = 0
            s[4] = 0.5
          },
        },
      },
      {
        forma: fio,
        mat: ARCO,
        o: {
          bisel: 0,
          contorno: 0,
          metal: 0,
          semente: 73110 + j,
          textura: (_u, _v, X, Y, _p, s) => {
            for (let c = 0; c < 3; c += 1) s[c] = COR_DO_ARCO[c]
            puxar(s, CERNE, 0.5 * degrau(0, -0.4 * kd, fio.d(X, Y)))
            s[3] = 0
            s[4] = 1
          },
        },
      },
    ]
  })
}

/** As sombras no chão: a da bobina e a da coluna com a esfera. */
export function sombrasDaColuna(q: Coluna): Sombra[] {
  const { k } = q
  return [sombraDoCorpo(0, 0, (BOBINA.fora + BOBINA.fio) * k, [(BOBINA.dentro + 1) * k, BOBINA.alto * k], 4 * k, 0.28), sombraDoCorpo(0, 0, 9 * k, [ESFERA.raio * k, (ESFERA.z + ESFERA.raio) * k], 5 * k, 0.26)]
}
