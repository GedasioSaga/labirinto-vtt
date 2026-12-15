/**
 * A CABINE DO GUINDASTE (14/12/2026): a caixa de chapa do operador, ao lado da raiz da lança, virada para a carga. Os
 * vidros são inclinados para fora embaixo, como nas cabines de verdade, e é por isso que o âmbar deles se vê de cima: na
 * frente uma faixa larga, dos lados um fio. O vidro é sujo e mais claro embaixo, onde está a lâmpada.
 */
import type { Rgb } from '../../../ruido'
import type { ChapaRebitada } from '../daTrelica/ferro'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import { noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'
import { assentar, degrau, pintarTom, puxar } from '../doTubulao/chapa'
import { poligono, type Ponto } from '../formas'
import { ruido } from '../motor'
import type { PecaNaVista } from '../tubosEmDuasVistas'
import { barraDo, chapaDo, paraFora, type Canteiro } from './canteiro'

/** O âmbar da janela, do canto sujo ao miolo da lâmpada: contido, de vidro velho, e nunca néon. */
const AMBAR_SUJO: Rgb = [0x8a, 0x5e, 0x48]
const AMBAR: Rgb = [0xce, 0x93, 0x5c]
const AMBAR_CLARO: Rgb = [0xee, 0xc6, 0x8c]

/** As medidas (px do protótipo): 1 casa de comprido por 0,9 de largo, o chão, o peitoril e o teto. */
const MEIA = { x: 28, y: 25 }
const ALTO = { chao: 124, peitoril: 139, teto: 170 }
/** Quanto o teto recua de cada lado do peitoril. */
const RECUO = { frente: 13, atras: 1, lados: 5.4 }
/** O meio da cabine, contado do eixo da torre. */
const LUGAR = { x: 38, y: 49.6 }
/** Quanto da cor do vidro não depende da luz de fora. */
const ACESO = 0.86

/** Um vidro em quadro de ferro: os quatro cantos (embaixo à esquerda, embaixo à direita, em cima à direita, em cima à esquerda). */
function vidro(a: Canteiro, cantos: readonly [Ponto3, Ponto3, Ponto3, Ponto3], miolo: Ponto3, folhas: number, semente: number): PecaNaVista[] {
  const { k, olhar, cores } = a
  const q = cantos.map(a.girado)
  const vira = paraFora(q, a.girado(miolo))
  if (vira[1] * olhar + vira[2] < 0.12) return []
  const p = q.map((c): Ponto => noOlhar(c, olhar))
  const forma = poligono(p)
  const [a0, a1, b1, b0] = p
  // Quanto andou de um lado ao outro do vidro (0 a 1) e quanto subiu nele: os lados são quase paralelos.
  const meioBaixo: Ponto = [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2]
  const meioAlto: Ponto = [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2]
  const [vx, vy] = [meioAlto[0] - meioBaixo[0], meioAlto[1] - meioBaixo[1]]
  const [ux, uy] = [(a1[0] - a0[0] + b1[0] - b0[0]) / 2, (a1[1] - a0[1] + b1[1] - b0[1]) / 2]
  const det = ux * vy - uy * vx
  const largura = Math.hypot(ux, uy)
  const altura = Math.hypot(vx, vy)
  return [
    {
      forma,
      mat: a.ferro,
      o: {
        bisel: 0,
        contorno: 0.36,
        metal: 0,
        semente,
        textura: (_u, _v, X, Y, peca, s) => {
          const [x, y] = [X - meioBaixo[0], Y - meioBaixo[1]]
          const t = (x * vy - y * vx) / det + 0.5
          const sobe = (ux * y - uy * x) / det
          const daBorda = -forma.d(X, Y)
          const f = t * folhas
          const doMontante = Math.abs(f - Math.round(f)) * (largura / folhas)
          const ferro = Math.min(daBorda - 1.5 * k, Math.round(f) > 0 && Math.round(f) < folhas ? doMontante - 0.9 * k : 99)
          const grao = ruido((X * 0.11) / k + peca.su, (Y * 0.11) / k + peca.sv)
          if (ferro < 0) {
            pintarTom(cores.no, 0.36 + grao * 0.2 + 0.3 * quina(daBorda - 0.8 * k, 0.9 * k), s)
            assentar(s)
            return
          }
          // A lâmpada está embaixo, perto do meio: dali a luz morre para os cantos e para o alto.
          const longe = Math.hypot(((t - 0.46) * largura) / (15 * k), ((sobe - 0.24) * altura) / (11 * k))
          const luz = limitar(1.16 - 0.5 * longe + grao * 0.35, 0, 1)
          for (let i = 0; i < 3; i += 1) s[i] = AMBAR_SUJO[i] + (AMBAR[i] - AMBAR_SUJO[i]) * degrau(0.05, 0.62, luz)
          puxar(s, AMBAR_CLARO, 0.85 * degrau(0.62, 1.05, luz))
          // O reflexo do céu, de viés, e a sombra do quadro na beira do vidro.
          const vies = ((t * largura) / k + (sobe * altura) / k) * 0.12
          puxar(s, AMBAR_CLARO, 0.22 * degrau(0.2, 0.5, Math.sin(vies + 0.8)) * degrau(0.2, 0.8, sobe))
          const naBeira = 1 - degrau(0, 2.2 * k, ferro)
          for (let i = 0; i < 3; i += 1) s[i] *= 1 - 0.3 * naBeira
          s[4] = ACESO
        },
      },
    },
  ]
}

export function cabineNaVista(a: Canteiro): PecaNaVista[] {
  const { k, cores, lado, lugares } = a
  const [cx, cy] = [lugares.torre + LUGAR.x * k, lado * LUGAR.y * k]
  const em = (x: number, y: number, z: number): Ponto3 => [cx + x * k, cy + y * lado * k, z * k]
  const miolo = em(0, 0, (ALTO.chao + ALTO.teto) / 2)
  const { x: mx, y: my } = MEIA
  const teto = { x0: -mx + RECUO.atras, x1: mx - RECUO.frente, y: my - RECUO.lados }
  const chapa = (contorno: Ponto3[], rebites: Ponto3[], semente: number, grossa = 0, afastada?: number): PecaNaVista[] => {
    const p: ChapaRebitada = { contorno, vira: paraFora(contorno, miolo), rebites, grossa: grossa * k, raioDoRebite: 1.25 * k }
    return chapaDo(a, p, semente === 66910 ? cores.no : cores.diagonal, { semente, ferrugem: 0.6, afastada: afastada === undefined ? undefined : afastada * k })
  }
  const { chao, peitoril, teto: zt } = ALTO
  // De cima o vidro do lado é um fio: os montantes nele virariam risquinhos tortos, e por isso só entram na 3/4.
  const doLado = a.olhar === 1 ? 3 : 1
  const paredes = [
    [em(-mx, my, chao), em(mx, my, chao), em(mx, my, peitoril), em(-mx, my, peitoril)],
    [em(-mx, -my, chao), em(mx, -my, chao), em(mx, -my, peitoril), em(-mx, -my, peitoril)],
    [em(mx, -my, chao), em(mx, my, chao), em(mx, my, peitoril), em(mx, -my, peitoril)],
    [em(-mx, -my, chao), em(-mx, my, chao), em(teto.x0, teto.y, zt), em(teto.x0, -teto.y, zt)],
  ]
  // O beiral do teto passa um pouco das paredes e faz sombra nos vidros.
  const b = 1.8
  const beiral = [em(teto.x0 - b, -teto.y - b, zt), em(teto.x1 + b, -teto.y - b, zt), em(teto.x1 + b, teto.y + b, zt), em(teto.x0 - b, teto.y + b, zt)]
  const nervuras = [-13, 1].map((x, i) =>
    barraDo(a, { a: em(x, -teto.y, zt + 1), b: em(x, teto.y, zt + 1), vira: [0, 0, 1], larg: 3 * k, alto: 1.6 * k }, cores.no, { semente: 66930 + i, ferrugem: 0.5, dasPontas: 6, afastada: 1.2 * k }),
  )
  return [
    ...paredes.flatMap((p, i) => chapa(p, i < 2 ? [em(-mx + 4, (i === 0 ? 1 : -1) * my, chao + 4), em(mx - 4, (i === 0 ? 1 : -1) * my, chao + 4)] : [], 66900 + i)),
    ...vidro(a, [em(-mx + 12, my, peitoril), em(mx, my, peitoril), em(teto.x1, teto.y, zt), em(teto.x0 + 11, teto.y, zt)], miolo, doLado, 66920),
    ...vidro(a, [em(-mx + 12, -my, peitoril), em(mx, -my, peitoril), em(teto.x1, -teto.y, zt), em(teto.x0 + 11, -teto.y, zt)], miolo, doLado, 66921),
    // O canto de trás de cada lado é chapa cega.
    ...[1, -1].flatMap((s, i) => chapa([em(-mx, s * my, peitoril), em(-mx + 12, s * my, peitoril), em(teto.x0 + 11, s * teto.y, zt), em(teto.x0, s * teto.y, zt)], [], 66924 + i)),
    ...vidro(a, [em(mx, -my, peitoril), em(mx, my, peitoril), em(teto.x1, teto.y, zt), em(teto.x1, -teto.y, zt)], miolo, 2, 66922),
    ...chapa(beiral, [em(teto.x0 + 2.4, -teto.y + 2, zt), em(teto.x1 - 2.4, -teto.y + 2, zt), em(teto.x1 - 2.4, teto.y - 2, zt), em(teto.x0 + 2.4, teto.y - 2, zt)], 66910, 2.4, 2.6),
    ...nervuras,
  ]
}

/** O contorno da cabine no chão, para a sombra. */
export function plantaDaCabine(a: Canteiro): Ponto3[] {
  const [cx, cy] = [a.lugares.torre + LUGAR.x * a.k, a.lado * LUGAR.y * a.k]
  const [x, y] = [MEIA.x * a.k, MEIA.y * a.k]
  return [[cx - x, cy - y, 0], [cx + x, cy - y, 0], [cx + x, cy + y, 0], [cx - x, cy + y, 0]]
}
