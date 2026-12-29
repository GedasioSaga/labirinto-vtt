/**
 * DINAMITE vista de cima (29/12/2026): o feixe de cinco bananas de papel vermelho gasto, amarrado com barbante, com o pavio curto. A caixa,
 * a de pavio comprido e a ESTOURADA (a marca no chão, que o barril de pólvora também usa) moram em `versoes/dinamiteVersoes.ts`.
 *
 * Estourar é trocar a versão, com o "Ao acionar" do detonador: aqui é só o desenho. Material: nenhum.
 */
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao, sorteado, type Obra } from './apoioDaLoja'
import { dentro, puxar } from './apoioDaTransmissao'
import { CORDA, curvaDe, porCorda, porPedrinhas, tonsDaPedra, VERMELHO_GASTO } from './apoioDoSubsolo'
import { caixa, elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'

const PAPEL_DA_PONTA: Rgb = [0xd8, 0xc0, 0x96]
const PAVIO: Rgb = [0xc8, 0xb8, 0x94]
const FULIGEM: Rgb = [0x3c, 0x36, 0x34]
const BRASA: Rgb = [0xf2, 0xc0, 0x74]

/** Uma banana deitada ao longo de x, com o papel dobrado nas pontas. */
export function porBanana(o: Obra, x: number, y: number, meia: number, r: number, z: number, n: number): void {
  o.em(x, y).bloco(caixa(-meia, -r, meia, r, r * 0.5), z, z + r * 1.7, VERMELHO_GASTO, n, {
    camada: 3, bisel: r * 0.7, contorno: 0.46,
    pincel: (px, py, s) => {
      if (Math.abs(px) > meia - 2.6) puxar(s, PAPEL_DA_PONTA, 0.85)
      if (Math.abs(Math.abs(px) - meia + 3) < 0.6) s[3] -= 0.24
      s[3] += (sorteado(n) - 0.5) * 0.12 + ruido(px * 0.5, py * 0.9 + n) * 0.16 - (py / r) * 0.08
    },
  })
}

/** O pavio por uma fila de pontos, com a ponta em brasa se `aceso`. */
export function porPavio(o: Obra, pontos: readonly Ponto[], z: number, n: number, aceso = false): void {
  porCorda(o, pontos, 0.95, z, n, 5, PAVIO)
  const [x, y] = pontos[pontos.length - 1]
  o.chapa(elipse(x, y, 1.8, 1.8), z + 2, aceso ? BRASA : FULIGEM, n + 1, { camada: 6, contorno: 0.36 })
}

export function porFeixe(o: Obra, n: number, z = 0): void {
  o.sombra(caixa(-16, -10, 14, 10, 3), 7 + z)
  for (const [i, y] of [-7, 0, 7].entries()) porBanana(o, -1, y, 15, 3.7, z, n + i)
  for (const [i, y] of [-3.4, 3.6].entries()) porBanana(o, 0.6, y, 15, 3.7, z + 6, n + 3 + i)
  for (const x of [-6, 5]) o.bloco(caixa(x - 1.1, -11, x + 1.1, 11, 1), z + 12.4, z + 13.8, CORDA, n + 6, { camada: 4, bisel: 0.7, contorno: 0.44, pincel: (_x, y, s) => { if (naRepeticao(y, 2.4) < 0.8) s[3] -= 0.2 } })
}

export const montarDinamite = naPegada(0.8, 0.6, (o) => {
  porFeixe(o, 3)
  porPavio(o, curvaDe([[14, -3], [21, -4], [21, -13], [13, -13]], 8), 9, 12)
})

/** O pavio comprido, em voltas no chão, com a ponta acesa. Pegada de 1,2 x 0,8 casa. */
export const montarDinamiteComPavio = naPegada(1.2, 0.8, (o) => {
  porFeixe(o.em(-14, 3), 3)
  porPavio(o, [...curvaDe([[1, 0], [16, -16], [26, 14], [11, 12]], 12), ...curvaDe([[11, 12], [-2, 10], [16, -20], [28, -8]], 12), ...curvaDe([[28, -8], [32, -2], [31, 6], [25, 11]], 6)], 1, 12, true)
})

/** O caixote de tábuas com as bananas em pé de duas camadas e a palha. Pegada de 0,8 x 0,6 casa. */
export const montarCaixaDeDinamite = naPegada(0.8, 0.6, (o) => {
  const madeira: MaterialDaPeca = { classe: 'madeira', rgb: [0xb0, 0x90, 0x5e] }
  o.sombra(caixa(-21, -15, 21, 15, 1), 13)
  o.bloco(caixa(-21, -15, 21, 15, 1), 0, 14, madeira, 2, { bisel: 1.4, contorno: 0.46 })
  o.chapa(caixa(-18, -12, 18, 12, 0.6), 14.2, [0x5c, 0x4a, 0x38], 3, { camada: 2, contorno: 0.36 })
  for (const [i, y] of [-8, -0.4, 7.2].entries()) porBanana(o, i === 1 ? -1 : 0.4, y, 16, 3.6, 13, 6 + i)
  o.chapa(poligono([[-19, -3], [-12, -9], [-7, -4], [-10, 5], [-17, 9]]), 21, CORDA, 14, { camada: 4, alfa: 0.9, contorno: 0.3, pincel: (x, y, s) => { if (naRepeticao(x * 0.5 - y, 2.6) < 1) s[3] -= 0.24; if (ruido(x * 0.5, y * 0.5) > 0.12) s[5] = 0 } })
})

/** A MARCA DO ESTOURO: o chão queimado em raios, a cova rasa no meio, as lascas e as pedras que voaram. Meia pegada de `meia` px. */
export function porEstouro(o: Obra, q: number, meia: number, cor: MaterialDaPeca, n: number): void {
  const raio: Forma = { b: [-meia, -meia, meia, meia], d: (x, y) => Math.hypot(x, y) - meia }
  const quanto = (x: number, y: number): number => {
    const ang = Math.atan2(y, x)
    const d = Math.hypot(x, y) / meia
    return d + ruido(ang * 3.4 + n, 2) * 0.5 + ruido(ang * 9 + n, 7) * 0.24 + ruido(x * 0.12, y * 0.12) * 0.16
  }
  for (const alfa of [0.55, 0.55]) {
    o.chapa(raio, 0.2, FULIGEM, n, { camada: 0, alfa, bisel: 0, contorno: 0, pincel: (x, y, s) => { const t = quanto(x, y); s[5] = Math.min(1, Math.max(0, (0.86 - t) * 2.2)); s[3] = Math.max(0, t - 0.42) * 0.5 } })
  }
  o.chapa(elipse(0, 0, meia * 0.42, meia * 0.38), 0.4, misturar(FULIGEM, [0x7c, 0x68, 0x54], 0.35), n + 1, {
    camada: 0, bisel: 0, contorno: 0.3,
    pincel: (x, y, s) => { const d = Math.hypot(x / (meia * 0.42), y / (meia * 0.38)); s[3] = -0.34 * dentro(d - 0.66, 0.5) + ruido(x * 0.3, y * 0.3) * 0.24; s[5] = Math.min(1, (1.02 - d + ruido(x * 0.2, y * 0.2) * 0.2) * 5) },
  })
  const pedra = tonsDaPedra({ classe: 'pedra', rgb: [0x86, 0x7e, 0x76] })
  porPedrinhas(o, q, Array.from({ length: 7 }, (_, i) => {
    const [ang, r] = [i * 0.94 + sorteado(n + i) * 0.7, meia * (0.5 + sorteado(n * 3 + i) * 0.36)]
    return [Math.cos(ang) * r, Math.sin(ang) * r, 2.6 + sorteado(n * 7 + i) * 2.6] as const
  }), pedra, n + 10)
  for (let i = 0; i < 6; i += 1) {
    const [ang, r] = [i * 1.13 + 0.4, meia * (0.48 + sorteado(n * 11 + i) * 0.34)]
    const p = o.em(Math.cos(ang) * r, Math.sin(ang) * r, ang + (sorteado(n + 40 + i) - 0.5) * 1.6)
    const longo = 4 + sorteado(n * 13 + i) * 6
    p.sombra(caixa(-longo, -1.6, longo, 1.6), 2, 0.2)
    p.bloco(poligono([[-longo, -1.4], [longo * 0.7, -1.8], [longo, 0.2], [longo * 0.6, 1.7], [-longo * 0.8, 1.6]]), 0.6, 2.2, cor, n + 30 + i, { camada: 2, bisel: 0.6, contorno: 0.42 })
  }
}
