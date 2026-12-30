/**
 * OS OUTROS SACOS DE AREIA (30/12/2026): o ninho em meia-lua, aberto para baixo, e a pilha alta, de quatro fiadas. O trecho de mureta que
 * estica é o de `../sacosDeAreia.ts`, e não muda. Aqui cada saco é um volume inteiro na obra em fatias: as fiadas se montam umas por cima das
 * outras, cada uma um tanto mais para dentro. Material: `pano`, o mesmo.
 */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import type { Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte } from '../basesNoCeu/apoio'
import { caixa, capsula, elipse, uniao } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { VersoesDesenhadas } from '.'

const POEIRA: Rgb = [0xb9, 0xab, 0x8c]
const BARBANTE: Rgb = [0x5e, 0x4c, 0x36]
/** A altura de uma fiada: a da mureta de sempre, 0,16 casa. */
const FIADA = 9

/** Um saco cheio deitado no `ang`: o lombo estufado, as rugas ao comprido e a boca amarrada de um lado. */
function porSaco(o: Obra, x: number, y: number, ang: number, meio: number, largo: number, fiada: number, pano: MaterialDaPeca, n: number): void {
  const q = o.em(x + (sorte(n) - 0.5) * 1.6, y + (sorte(n + 1) - 0.5) * 1.6, ang + (sorte(n + 2) - 0.5) * 0.14)
  const tom = (sorte(n + 3) - 0.5) * 0.14
  const boca = n % 2 === 0 ? 1 : -1
  q.bloco(uniao(caixa(-meio, -largo * 0.8, meio, largo * 0.8, largo * 0.6), elipse(0, 0, meio * 0.94, largo)), fiada * FIADA, (fiada + 1) * FIADA, pano, 100 + n, {
    camada: 2 + fiada, bisel: largo * 0.6, contorno: 0.44,
    pincel: (px, py, s, _z, topo) => {
      puxar(s, POEIRA, 0.24 + ruido(px * 0.12 + n, py * 0.12) * 0.2)
      s[3] += tom
      if (!topo) return
      s[3] += 0.1 - 0.2 * (py / largo) ** 2
      const ruga = Math.sin(py * 0.9 + ruido(px * 0.12 + n, py * 0.2) * 3)
      s[3] -= ruga > 0.7 ? (ruga - 0.7) * 0.36 : 0
      const dx = meio * 0.95 - px * boca
      if (dx > 0 && dx < meio * 0.7) s[3] -= 0.16 * (1 - dx / (meio * 0.7)) ** 2 * Math.max(0, Math.sin(Math.atan2(py, dx) * 7 + n))
      s[3] -= 0.12 * dentro(Math.abs(py) - 0.4, 0.8)
    },
  })
  q.chapa(capsula(meio * 0.78 * boca, -largo * 0.56, meio * 0.78 * boca, largo * 0.56, 0.9), (fiada + 1) * FIADA + 0.4, BARBANTE, 400 + n, { camada: 2 + fiada, contorno: 0.3 })
}

/** O ninho: três fiadas em meia-lua, os sacos de baixo de través e os de cima ao comprido, sempre desencontrados. */
const emCurva = naPegada(3, 1.8, (o, a, b, { m }) => {
  const [cy, rx, ry] = [b - 14, a - 17, 2 * b - 31]
  for (const [fiada, { quantos, deTraves, folga }] of [{ quantos: 13, deTraves: true, folga: 0 }, { quantos: 8, deTraves: false, folga: 0.03 }, { quantos: 7, deTraves: false, folga: 0.12 }].entries()) {
    for (let i = 0; i < quantos; i += 1) {
      const t = Math.PI * (1 + folga + (1 - 2 * folga) * ((i + 0.5) / quantos))
      const [x, y] = [Math.cos(t) * rx, cy + Math.sin(t) * ry]
      const tangente = Math.atan2(Math.cos(t) * ry, -Math.sin(t) * rx)
      if (fiada === 0) o.sombra(elipse(x, y, 13, 13), 22, 0.12)
      porSaco(o, x, y, deTraves ? tangente + Math.PI / 2 : tangente, deTraves ? 16 : 15.6, deTraves ? 8.2 : 10.4, fiada, m.pano, fiada * 40 + i)
    }
  }
})

/** A pilha: quatro fiadas que trocam de lado, a de cima com dois sacos só. */
const pilhaAlta = naPegada(2, 1.2, (o, a, b, { m }) => {
  o.sombra(caixa(-a + 6, -b + 5, a - 6, b - 5, 6), 30)
  const [passoX, passoY] = [(2 * a - 8) / 4, (2 * b - 6) / 3]
  for (let fiada = 0; fiada < 4; fiada += 1) {
    const deitados = fiada % 2 === 0
    const [nx, ny] = deitados ? [4 - fiada / 2, 3 - fiada / 2] : [6 - fiada, fiada === 1 ? 2 : 1]
    const [px, py] = deitados ? [passoX, passoY] : [passoX * 0.62, passoY * 1.3]
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const [x, y] = [(i - (nx - 1) / 2) * px + (j % 2 === 0 ? 0 : px * 0.16), (j - (ny - 1) / 2) * py]
        porSaco(o, x, y, deitados ? 0 : Math.PI / 2, (deitados ? passoX : passoY * 1.3) / 2 - 0.4, (deitados ? passoY : passoX * 0.62) / 2 - 0.2, fiada, m.pano, 200 + fiada * 30 + j * 7 + i)
      }
    }
  }
})

export const versoesDosSacosDeAreia = { emCurva, pilhaAlta } as const satisfies VersoesDesenhadas
