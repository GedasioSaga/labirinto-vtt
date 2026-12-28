/** As versões da MÁQUINA DE CAFÉ (28/12/2026): a 1ª, profissional, é o desenho de `../maquinaDeCafe.ts`. */
import { GRAFITE } from '../apoioDaDelegacia'
import { VERDE_LED } from '../apoioDosAparelhos'
import { ACO, entre, naRepeticao, PRETO_DE_PLASTICO, sorteado, tinta, type Obra } from '../apoioDaLoja'
import { caixa, capsula, elipse, uniao } from '../formas'
import { CAFE, comAparelho, porXicara } from '../maquinaDeCafe'
import type { VersoesDesenhadas } from '.'

/** A jarra de vidro com o café, a tampa preta e a alça. */
function porJarra(o: Obra, x: number, y: number, n: number): void {
  o.bloco(elipse(x, y, 6, 6), 5, 14, CAFE, n, { camada: 2, bisel: 1.6 })
  o.chapa(elipse(x - 1.6, y - 1.8, 2, 1.2), 14.2, [0xb4, 0x98, 0x86], n + 1, { camada: 2, alfa: 0.7, contorno: 0 })
  o.bloco(elipse(x, y, 3.4, 3.4), 14, 17, PRETO_DE_PLASTICO, n + 2, { camada: 3, bisel: 1 })
  o.bloco(uniao(capsula(x + 4, y + 3.6, x + 7.4, y + 6, 1.3), capsula(x, y, x + 5, y + 3.6, 0.9)), 9, 13, PRETO_DE_PLASTICO, n + 3, { camada: 3 })
}

export const versoesDaMaquinaDeCafe = {
  // A de filtro: a torre atrás, a chapa quente e as duas jarras.
  deFiltro: comAparelho((o, a, b) => {
    o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1, 2), 5, 0.2)
    o.sombra(caixa(-a + 1, -b + 1, a - 1, -2, 2), 26, 0.2)
    o.bloco(caixa(-a + 1, -b + 1, a - 1, b - 1, 2.4), 0, 5, GRAFITE, 1, { bisel: 1.2 })
    for (const x of [-8.8, 8.4]) o.chapa(elipse(x, 4.4, 7.2, 7.2), 5.2, [0x7c, 0x76, 0x72], 2)
    o.bloco(caixa(-a + 1, -b + 1, a - 1, -4.6, 2), 5, 26, ACO, 3, { bisel: 1.4 })
    // Os dois cestos do pó, por cima, e a luzinha.
    for (const x of [-8.8, 8.4]) o.bloco(caixa(x - 5.4, -b + 2.6, x + 5.4, -4, 2.6), 26, 29, PRETO_DE_PLASTICO, 4, { camada: 3, bisel: 1.2 })
    porJarra(o, -8.8, 4.4, 10)
    porJarra(o, 8, 4.4, 20)
  }),
  // A automática: a caixa escura com o funil dos grãos, a telinha e a xícara na boca.
  automatica: comAparelho((o, a, b) => {
    const corpo = caixa(-a + 4, -b + 1, a - 4, 7, 3)
    o.sombra(corpo, 28, 0.2)
    o.bloco(caixa(-a + 5, 3, a - 5, b - 0.8, 1.6), 0, 3.6, ACO, 1, { pincel: (x, _y, s, _z, topo) => { if (topo && naRepeticao(x, 2.6) < 1.2) tinta(s, GRAFITE) } })
    o.bloco(corpo, 0, 28, PRETO_DE_PLASTICO, 2, {
      bisel: 1.8,
      pincel: (x, y, s, z, topo) => {
        if (topo ? entre(y, 2.2, 5.4) && Math.abs(x) < 7.6 : entre(z, 19, 25) && Math.abs(x) < 7.6) { tinta(s, naRepeticao(x + 7.6, 3.8) < 2.4 ? [0xb8, 0xc8, 0xc6] : [0x58, 0x70, 0x78]); s[4] = 0.5 }
        else if (!topo && z < 14 && Math.abs(x) < 9) tinta(s, [0x3e, 0x40, 0x44])
      },
    })
    o.bloco(elipse(-5.4, -6, 5.4, 5.4), 28, 32, [0x9c, 0xa4, 0xa2], 3, { camada: 3, pincel: (x, y, s, _z, topo) => { if (topo && Math.hypot(x + 5.4, y + 6) < 4) { tinta(s, CAFE); s[3] += (sorteado(Math.floor(x * 1.1) * 31 + Math.floor(y * 1.1)) - 0.5) * 0.24 } } })
    o.bloco(elipse(6.4, -7, 3, 3), 28, 30, ACO, 4, { camada: 3 })
    o.chapa(elipse(9.6, 3.8, 0.9, 0.9), 28.4, VERDE_LED, 5, { camada: 3 })
    porXicara(o, 0, 10, 3.6, 10, CAFE, 3.2)
  }),
} as const satisfies VersoesDesenhadas
