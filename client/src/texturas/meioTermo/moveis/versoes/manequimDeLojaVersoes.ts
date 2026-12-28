/** As versões do MANEQUIM DE LOJA (28/12/2026): a 1ª, de vestido, é o desenho de `../manequimDeLoja.ts`. */
import type { Rgb } from '../../../ruido'
import { PAPEL_BRANCO } from '../apoioDaDelegacia'
import { ACO, entre, tinta, type Obra } from '../apoioDaLoja'
import { G } from '../contexto'
import { caixa, capsula, elipse, poligono, uniao } from '../formas'
import { comJuntas, comManequim, PEGADA_DO_MANEQUIM, porCabeca, porPe, porTronco, porVestido, RESINA } from '../manequimDeLoja'
import type { MaterialDaPeca } from '../motor'
import type { VersoesDesenhadas } from '.'

const TERNO: Rgb = [0x66, 0x6e, 0x82]
const GRAVATA: Rgb = [0xa8, 0x5e, 0x56]

const porPernas = (o: Obra, cor: Rgb): void => {
  o.sombra(elipse(0, 0, 9, 4.6), 48, 0.2)
  for (const x of [-3.4, 3.4]) o.bloco(elipse(x, 0, 3.1, 3.6), 3, 26, cor, 6)
}

function porTerno(o: Obra): void {
  porPernas(o, [0x5a, 0x62, 0x74])
  for (const x of [-3.4, 3.4]) o.bloco(elipse(x, 3, 2.5, 4.2), 2.4, 4.6, [0x5c, 0x4c, 0x42], 7)
  porTronco(o, TERNO, TERNO, 11.4)
  // A camisa e a gravata no decote, com a lapela dos dois lados.
  o.chapa(poligono([[-3.8, 0.4], [3.8, 0.4], [0.6, 5], [-0.6, 5]]), 51.2, PAPEL_BRANCO, 20, { camada: 2, contorno: 0.2 })
  o.chapa(poligono([[-1.1, 2], [1.1, 2], [0.7, 5], [-0.7, 5]]), 51.4, GRAVATA, 21, { camada: 2, contorno: 0.16 })
  for (const lado of [-1, 1]) o.chapa(poligono([[lado * 3.2, -1], [lado * 5.6, 0.6], [lado * 0.8, 5.4]]), 51.6, [0x7c, 0x86, 0x9a], 22, { camada: 2, contorno: 0.2 })
}

function porNu(o: Obra): void {
  porPernas(o, RESINA)
  porTronco(o, RESINA, RESINA)
  o.chapa(elipse(0, 0, 7.6, 3.6), 51.2, RESINA, 20, { camada: 2, contorno: 0.04, pincel: comJuntas })
}

const inteiro = (o: Obra, vestir: (o: Obra, roupa: MaterialDaPeca) => void, roupa: MaterialDaPeca): void => {
  porPe(o)
  vestir(o, roupa)
  porCabeca(o)
}

export const versoesDoManequimDeLoja = {
  terno: comManequim(PEGADA_DO_MANEQUIM, (o, roupa) => inteiro(o, porTerno, roupa)),
  semRoupa: comManequim(PEGADA_DO_MANEQUIM, (o, roupa) => inteiro(o, porNu, roupa)),
  trio: comManequim([0.9 * G, 0.35 * G], (o, roupa) => {
    inteiro(o.em(-33, 1.6, 0.16), porVestido, roupa)
    inteiro(o.em(0, -2.4), porTerno, roupa)
    inteiro(o.em(33, 1.6, -0.2), porNu, roupa)
  }),
  // No chão, com o pé solto do lado e um braço que caiu.
  tombado: comManequim([0.8 * G, 0.3 * G], (o, roupa) => {
    const deitado = o.em(-3, -1, 0.05)
    deitado.sombra(uniao(caixa(-17, -8, 14, 8, 4), capsula(14, 0, 32, 0, 5)), 8, 0.2)
    for (const y of [-3.6, 3.6]) deitado.bloco(uniao(capsula(10, y, 34, y * 1.3, 2.6), elipse(35.4, y * 1.3 + 0.4, 2.2, 3.4)), 0, 6, RESINA, 2, { bisel: 2 })
    deitado.bloco(poligono([[-13, -6], [16, -11], [17, 10], [-13, 6]]), 0, 9, roupa, 3, { bisel: 2.4, pincel: (x, y, s, _z, topo) => { if (topo && x > -4) s[3] += Math.sin((y / (x + 24)) * 34) * 0.09; if (topo && entre(x, -6, -4)) s[3] -= 0.18 } })
    for (const lado of [-1, 1]) deitado.bloco(elipse(-13, lado * 6, 3.4, 3), 1, 8, RESINA, 4, { camada: 2, bisel: 1.6 })
    deitado.bloco(uniao(capsula(-13, 6.6, -2, 11.6, 1.9), elipse(0, 12.4, 2, 1.6)), 0, 4, RESINA, 5, { camada: 2, bisel: 1.4 })
    deitado.bloco(capsula(-17, 0, -14, 0, 2.4), 1, 6, RESINA, 6, { bisel: 1.4 })
    deitado.bloco(elipse(-23, 0.4, 6, 4.9), 0, 9, RESINA, 7, { camada: 2, bisel: 3 })
    o.bloco(uniao(capsula(-18, -12.4, -8, -13.4, 1.8), elipse(-20, -12, 2, 1.6)), 0, 3.6, RESINA, 8, { bisel: 1.4 })
    o.bloco(elipse(-37, 8, 6.4, 6.4), 0, 2.2, [0xa6, 0xb8, 0xbe], 9, { bisel: 1.2, pincel: (x, y, s) => { if (Math.hypot(x + 37, y - 8) < 1.6) tinta(s, ACO) } })
  }),
} as const satisfies VersoesDesenhadas
