/** As versões da BANCA DE JORNAL (28/12/2026): a 1ª, aberta, é o desenho de `../bancaDeJornal.ts`. */
import { GRAFITE } from '../apoioDaDelegacia'
import { ACO, comObra, entre, naRepeticao, tinta } from '../apoioDaLoja'
import { ALTO_DA_BANCA, PEGADA_DA_BANCA, porTelhado } from '../bancaDeJornal'
import { caixa, capsula } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDaBancaDeJornal = {
  // As portas de enrolar baixadas, com o cadeado, e o fardo de jornal que chegou de madrugada.
  fechada: (c, cena) => comObra(c, cena, PEGADA_DA_BANCA, (o, a, b) => {
    const { pintura } = c.m
    const [x, y] = [a - 9, b - 16]
    o.bloco(caixa(-x, -b + 3, x, y, 1.6), 0, ALTO_DA_BANCA - 5, pintura, 5, {
      pincel: (px, _y, s, z, topo) => {
        if (topo) return
        if (z < 4) tinta(s, GRAFITE)
        else if (Math.abs(px) < x - 6 && entre(z, 5, 58)) { tinta(s, [0xa6, 0xa8, 0xa4]); if (naRepeticao(z, 3.6) < 1.3) s[3] -= 0.16; if (Math.abs(naRepeticao(px + 1, 46) - 1) < 1) s[3] -= 0.2 }
      },
    })
    porTelhado(o, pintura, [-x - 2, -b, x + 2, y + 1.4])
    for (const px of [-23, 23]) o.bloco(caixa(px - 2.4, y + 0.6, px + 2.4, y + 3.6, 0.8), 1, 6, [0xb8, 0x9c, 0x60], 50, { camada: 2 })
    const fardo = o.em(-38, b - 7.4, 0.14)
    fardo.sombra(caixa(-10, -5.6, 10, 5.6, 0.8), 10)
    fardo.bloco(caixa(-10, -6, 10, 6, 0.8), 0, 10, [0xde, 0xda, 0xce], 51, { camada: 2, pincel: (px, py, s, z, topo) => { if (!topo) { if (naRepeticao(z, 1.6) < 0.6) s[3] -= 0.16 } else if (entre(px, -7.6, -1) && entre(py, -3.4, 3.4)) tinta(s, [0x9a, 0x9c, 0x9a]); else if (entre(px, 1, 8) && naRepeticao(py, 2.2) < 0.9) tinta(s, [0xa4, 0xa2, 0x9a]) } })
    fardo.chapa(capsula(0, -6, 0, 6, 0.6), 10.4, ACO, 52, { camada: 3 })
    fardo.chapa(capsula(-10, 0, 10, 0, 0.6), 10.5, ACO, 53, { camada: 3 })
  }),
} as const satisfies VersoesDesenhadas
