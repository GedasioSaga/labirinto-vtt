/**
 * As VERSÕES dos sacos em pilha (22/12/2026, item 16 do goal): a 1ª, o monte de sete, é o desenho de
 * `../sacosEmPilha.ts`.
 *
 * - DUPLA: dois sacos grandes, um caído por cima do outro.
 * - UM AVULSO: um saco só, amarrado, com as listras da farinha e uns grãos que escaparam.
 * - ABERTOS: cinco sacos em pé, de beira enrolada, cada um cheio de um mantimento de outra cor.
 * - TRINCHEIRA EM FILA: a mureta de sacos desencontrados, que emenda uma na outra pelo comprido.
 *
 * O lugar de material é o da 1ª (`pano`); a corda, as listras e os mantimentos são fixos.
 */
import { hash, type Rgb } from '../../../ruido'
import { caixa, elipse, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { porNoLugar, sombraNoChao, type Lugar } from '../apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, type Risco } from '../apoioDosLivrosEPapeis'
import { almofada, deEstopa, ESCURO_DO_PANO, fio, relevo, semEstourar, vala, type Altura } from '../apoioDosFardosSacosEVasos'
import { ALTURA_DE_UM_SACO, ALTURA_DO_MONTE, GARANCA, graos, PEGADA_DO_MONTE, saco, vaoDoMonte, type Saco } from '../sacosEmPilha'
import type { VersoesDesenhadas } from '.'

/** Um mantimento: a cor, o tamanho do grão (px) e o quanto um grão difere do outro. */
interface Mantimento {
  readonly cor: Rgb
  readonly grao: number
  readonly conta: number
}

const ACAFRAO: Mantimento = { cor: [0xc2, 0x94, 0x4c], grao: 1, conta: 0.1 }
const PAPRICA: Mantimento = { cor: [0x9e, 0x5a, 0x44], grao: 1, conta: 0.1 }
const ERVILHA: Mantimento = { cor: [0x8a, 0x98, 0x5c], grao: 2.1, conta: 0.2 }
const FARINHA: Mantimento = { cor: [0xe4, 0xd4, 0xb0], grao: 0.8, conta: 0.05 }
const FEIJAO: Mantimento = { cor: [0x74, 0x4c, 0x3c], grao: 2.2, conta: 0.3 }

/** Daqui para cima (px) o grão se vê um a um; abaixo, é pó. */
const GRAO_QUE_SE_VE = 1.5

/** O monte de mantimento: o morrinho com o pó dele ou, no grão grande, os grãos um a um. */
function mantimento(m: Mantimento, r: number, luz: Ponto, altura: Altura, sem: number): Risco {
  const morro = relevo(luz, altura, { topo: r * 0.36, teto: 0.1, piso: 0.4 })
  const passo = m.grao
  return (px, py, s, escala) => {
    morro(px, py, s, escala)
    const [i0, j0] = [Math.floor(px / passo), Math.floor(py / passo)]
    if (passo < GRAO_QUE_SE_VE) s[3] += (hash(i0, j0, sem) - 0.5) * m.conta
    else {
      // O grão mais perto do ponto: em fileira certa, a ervilha lia como tijolinho.
      let [menor, gx, gy, sorte] = [Infinity, 0, 0, 0]
      for (let j = j0 - 1; j <= j0 + 1; j += 1) {
        for (let i = i0 - 1; i <= i0 + 1; i += 1) {
          const dx = px / passo - i - 0.2 - 0.6 * hash(i, j, sem)
          const dy = py / passo - j - 0.2 - 0.6 * hash(i, j, sem + 1)
          const d = dx * dx + dy * dy
          if (d < menor) [menor, gx, gy, sorte] = [d, dx, dy, hash(i, j, sem + 2)]
        }
      }
      s[3] += m.conta * ((sorte - 0.5) * 0.9 + 0.3 - 1.9 * menor + (gx * luz[0] + gy * luz[1]) * 0.9)
    }
    semEstourar(s)
  }
}

/** As dobras fundas da beira enrolada: onde o pano sobrou e montou nele mesmo. */
const DOBRAS_DA_BEIRA = 6

/** Um saco em pé, aberto, visto do alto: o bojo que sobra em volta, a beira enrolada e o mantimento até a boca. */
function sacoAberto(c: ContextoDoMovel, cena: Cena, lugar: Lugar, r: number, pano: MaterialDaPeca, m: Mantimento, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const fora = almofada(r, r * 0.95, { quina: 0.34, torta: 0.12, sem })
  // A sombra é a de um oval: a conta da almofada, repetida por passo de altura, pesava mais que o saco.
  sombraNoChao(cena, elipse(lugar.x, lugar.y, r, r * 0.96), c.g * ALTURA_DO_MONTE, true)
  const trama = fio(sem)
  const barriga = relevo(luz, (px, py) => r * 0.7 * fora.estofo(px, py), { topo: r * 0.7 })
  /** O pano franzido em volta da boca: sorteado pelo rumo, e não por um pente de pregas, que fazia borda de torta. */
  const franzido = (ux: number, uy: number, k: number): number => ruido(ux * k + sem * 1.3, uy * k + 20) + 0.5 * ruido(ux * k * 2.3 + 40, uy * k * 2.3 + sem)
  por(fora.forma, pano, { tabua: 0, bisel: 0, contorno: 0.2, tom: 0.95, semente: sem, projeta: { dist: 2, forca: 0.44, suave: 1.3 }, textura: noLugar(lugar, (px, py, s, escala) => {
    trama(px, py, s, escala)
    const longe = Math.sqrt(px * px + py * py) || 1e-6
    s[3] += 0.3 * franzido(px / longe, py / longe, 5.4)
    barriga(px, py, s, escala)
  }) })
  // A beira enrolada: um rolo de pano em volta da boca, virado à mão.
  const rolo = almofada(r * 0.82, r * 0.78, { quina: 0.3, torta: 0.2, sem: sem + 3 })
  const vincos = Array.from({ length: DOBRAS_DA_BEIRA }, (_, i) => { const a = ((i + hash(i, sem, 991) * 0.8) / DOBRAS_DA_BEIRA) * Math.PI * 2; return [Math.cos(a), Math.sin(a)] as const })
  por(rolo.forma, pano, { tabua: 0, bisel: 0, contorno: 0.18, tom: 1.03, semente: sem + 1, projeta: { dist: 1.5, forca: 0.44, suave: 1 }, textura: noLugar(lugar, (px, py, s, escala) => {
    trama(px, py, s, escala)
    const longe = Math.sqrt(px * px + py * py) || 1e-6
    const [ux, uy] = [px / longe, py / longe]
    const inc = inclinacaoDoRolo((rolo.norma(px, py) - 0.83) / 0.19) * 0.72
    s[3] += Math.max(-0.42, Math.min(0.08, claridade(luz, inc * ux, inc * uy))) + 0.2 * franzido(ux, uy, 4)
    for (const [vx, vy] of vincos) {
      if (ux * vx + uy * vy < 0.8) continue
      // O vinco corre um pouco de lado, e não reto para o meio da boca.
      const d = (uy * vx - ux * vy) * longe + (longe - r * 0.7) * 0.5
      s[3] -= 0.26 * vala(d, 0.62) - 0.08 * vala(d + 1.1, 0.6)
    }
    semEstourar(s)
  }) })
  const boca = almofada(r * 0.58, r * 0.545, { quina: 0.2, torta: 0.22, sem: sem + 5 })
  const morro: Altura = (px, py) => r * 0.42 * (1 - (px * px + py * py) / (r * r * 0.42))
  por(boca.forma, liso(m.cor), { tabua: 0, bisel: 0, contorno: 0.3, semente: sem + 2, recesso: { k: 1.7, forca: 0.32 }, textura: noLugar(lugar, mantimento(m, r, luz, morro, sem)) })
}

export const versoesDosSacosEmPilha: VersoesDesenhadas = {
  dupla: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    const camada = c.g * ALTURA_DE_UM_SACO * 1.3
    noTamanho(c, cena, PEGADA_DO_MONTE, (partida) => {
      saco(c, partida, { x: -10, y: -8.6, ang: 0.1, a: 24.6, b: 15.4, topo: camada, degrau: 0, pano: deEstopa(c.m.pano, 0.8), sem: 221 })
      saco(c, partida, { x: 9.6, y: 9, ang: -0.26, a: 24.4, b: 15, topo: camada * 2, degrau: camada, pano: c.m.pano, sem: 222, amarrado: true })
    })
  },
  avulso: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    noTamanho(c, cena, PEGADA_DO_MONTE, (partida) => {
      saco(c, partida, { x: -1.6, y: 0, ang: -0.2, a: 30, b: 18.4, topo: c.g * ALTURA_DE_UM_SACO * 1.5, degrau: 0, pano: c.m.pano, sem: 231, amarrado: true, listra: GARANCA })
      graos(c, partida, [[29, 4.6], [31.4, 7.4], [27.6, 9.4], [33, 1.4], [30, 11.6]], [0xc4, 0x9a, 0x54])
    })
  },
  abertos: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    const [claro, pardo] = [c.m.pano, deEstopa(c.m.pano, 0.7)]
    noTamanho(c, cena, PEGADA_DO_MONTE, (partida) => {
      const em = (x: number, y: number, r: number, ang: number, pano: MaterialDaPeca, m: Mantimento, sem: number): void => sacoAberto(c, partida, { x, y, ang }, r, pano, m, sem)
      em(-23.2, -13.2, 12.6, 0.2, claro, ACAFRAO, 241)
      em(0.6, -14.6, 12.6, -0.3, pardo, FARINHA, 242)
      em(23.6, -12.8, 12.2, 0.5, claro, PAPRICA, 243)
      em(-11.8, 12.4, 13.2, -0.1, pardo, ERVILHA, 244)
      em(13.6, 13, 12.8, 0.3, claro, FEIJAO, 245)
    })
  },
  trincheira: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    const camada = c.g * ALTURA_DE_UM_SACO
    // A mureta esticada ganha saco, e não saco comprido.
    const n = Math.max(2, Math.round(c.w / 24.3))
    // A beira do saco ondula: um tico para dentro, ela não sai da pegada.
    const folga = 0.4
    const l = (c.w - 2 * folga) / n
    const b = c.hh * 0.38
    const y = c.hh - b - 0.8
    // O vão vai até as duas pontas: entre duas muretas encostadas aparece o escuro, e não um fio do chão.
    const ponta = c.hw - 0.7
    vaoDoMonte(c, cena, caixa(-ponta, -y, ponta, y))
    const pano = (k: number): MaterialDaPeca => deEstopa(c.m.pano, 0.6 + 0.4 * hash(k, 5, 981))
    const torto = (k: number, sal: number, quanto: number): number => (hash(k, 9, sal) - 0.5) * quanto
    /** Uma fiada de sacos inteiros: `meia` encurta o primeiro e alonga o último, e a emenda não cai na da fiada de cima. */
    const fiada = (em: number, meia: number, k: number, o: Partial<Saco>): void => {
      let x = folga - c.hw
      for (let i = 0; i < n; i += 1) {
        const larga = l * (1 + (i === 0 ? -meia : i === n - 1 ? meia : 0))
        saco(c, cena, { x: x + larga / 2, y: em + torto(k + i, 982, 2), ang: torto(k + i, 983, 0.16), a: larga * 0.5, b, topo: camada, degrau: 0, pano: pano(k + i), sem: 250 + k + i, ...o })
        x += larga
      }
    }
    fiada(-y, 0.26, 0, { tom: 0.9 })
    fiada(y, -0.26, 10, { tom: 0.9 })
    fiada(0, 0, 20, { tom: 1.05, b: c.hh * 0.42, topo: camada * 2, degrau: camada, sombra: [4, 0.56] })
  },
}
