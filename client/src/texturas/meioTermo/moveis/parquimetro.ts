/**
 * PARQUÍMETRO visto de cima (lote M3 da Cidade viva, 28/12/2026): a cabeça oval de metal no alto do cano, com a janela de vidro do
 * mostrador, o ponteiro e a chave da frente. Como lê de longe: uma cabeça cinza com um olho de vidro.
 *
 * Material: `pintura`, a cabeça. O digital, com a placa de sol e a tela, e o quebrado moram em `versoes/parquimetroVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { ACO, comObra, entre, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, elipse, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_PARQUIMETRO: Ponto = [0.25 * G, 0.25 * G]
export const MOSTRADOR: Rgb = [0xe4, 0xe0, 0xd2]
const PESCOCO = 34

/** O cano com o pé no chão. */
export function porCano(o: Obra, alto: number): void {
  o.sombra(elipse(0, 0, 2.2, 2.2), alto)
  o.bloco(elipse(0, 0, 6, 6), 0, 2.4, ACO, 1, { bisel: 1 })
  o.bloco(elipse(0, 0, 2.2, 2.2), 2, alto, ACO, 2)
}

/** A cabeça: o corpo oval, a fenda e a chave na frente, e o vidro em cima. `quebrado` = o vidro estilhaçado. */
export function porCabecaOval(o: Obra, pintura: MaterialDaPeca, quebrado = false): void {
  o.sombra(elipse(0, 0, 11, 7), PESCOCO + 10, 0.2, true)
  for (const [i, [rx, ry]] of ([[7, 5], [10, 7.4], [11.4, 8.4], [11.4, 8.4], [10.4, 7.8]] as const).entries()) {
    const z = PESCOCO + i * 3.4
    o.bloco(elipse(0, 0, rx, ry), z, z + 3.4, pintura, 3, {
      camada: 2,
      bisel: i === 4 ? 1.6 : 0.4,
      contorno: i === 2 || i === 3 ? 0.36 : 0.06,
      pincel: (x, y, s, alto, topo) => {
        if (topo || y < 2) return
        if (entre(alto, PESCOCO + 3, PESCOCO + 9) && Math.hypot(x, (alto - PESCOCO - 6) * 1) < 2.6) tinta(s, GRAFITE)
        else if (entre(alto, PESCOCO + 11, PESCOCO + 13) && Math.abs(x) < 4) tinta(s, [0x42, 0x44, 0x48])
      },
    })
  }
  o.chapa(elipse(0, -0.4, 8, 5.4), PESCOCO + 17.4, quebrado ? [0x5a, 0x5e, 0x62] : MOSTRADOR, 9, {
    camada: 3,
    contorno: 0.34,
    pincel: (x, y, s) => {
      const [ang, r] = [Math.atan2(y - 2.6, x), Math.hypot(x, (y - 2.6) * 1.2)]
      if (quebrado) {
        if (Math.abs(((ang * 2.2) % 1 + 1) % 1 - 0.5) < 0.16 && r > 2.4) tinta(s, [0xc6, 0xd4, 0xd6])
        return
      }
      if (entre(r, 5.4, 6.4) && y < 2) tinta(s, ang < -1.9 ? [0xb2, 0x5c, 0x50] : [0x7e, 0x9a, 0x78])
      if (r < 6 && y < 3 && Math.abs(x * 0.86 + (y - 2.6) * 0.62) < 0.55) tinta(s, GRAFITE)
      if (entre(x + y * 0.8, -6.4, -4.4)) s[3] += 0.12
    },
  })
}

export const montarParquimetro: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_PARQUIMETRO, (o) => {
  porCano(o, PESCOCO)
  porCabecaOval(o, c.m.pintura)
})

/** A portinha do cofre, aberta para o lado. */
export function porPortinha(o: Obra, pintura: MaterialDaPeca): void {
  o.bloco(caixa(-10.6, 7.4, -1.6, 9.6, 0.6), PESCOCO + 2, PESCOCO + 10, pintura, 12, { camada: 3 })
}
