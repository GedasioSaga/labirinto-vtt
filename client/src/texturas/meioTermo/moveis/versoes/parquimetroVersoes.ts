/** As versões do PARQUÍMETRO (28/12/2026): a 1ª, clássica, é o desenho de `../parquimetro.ts`. */
import type { Rgb } from '../../../ruido'
import { GRAFITE } from '../apoioDaDelegacia'
import { VERDE_LED } from '../apoioDosAparelhos'
import { ACO, comObra, entre, naRepeticao, tinta } from '../apoioDaLoja'
import { caixa, elipse, poligono } from '../formas'
import { MOSTRADOR, PEGADA_DO_PARQUIMETRO, porCabecaOval, porCano, porPortinha } from '../parquimetro'
import type { VersoesDesenhadas } from '.'

const PLACA_DE_SOL: Rgb = [0x5a, 0x68, 0x80]
const MOEDA: Rgb = [0xc6, 0xa8, 0x66]
const ALTO = 50

export const versoesDoParquimetro = {
  // O totem de pagar com cartão: a placa de sol em cima, a tela e as teclas na frente.
  digital: (c, cena) => comObra(c, cena, PEGADA_DO_PARQUIMETRO, (o) => {
    const corpo = caixa(-10, -8, 10, 8.6, 2.4)
    o.sombra(corpo, ALTO)
    o.bloco(caixa(-11.6, -9.6, 11.6, 10.2, 2.4), 0, 3, ACO, 1, { bisel: 1 })
    o.bloco(corpo, 3, ALTO, c.m.pintura, 2, {
      bisel: 1.6,
      pincel: (x, _y, s, z, topo) => {
        if (topo) return
        if (entre(z, 34, 43) && Math.abs(x) < 6.6) { tinta(s, naRepeticao(z, 3) < 1.1 && x < 3 ? [0x4e, 0x64, 0x60] : [0xae, 0xc8, 0xba]); s[4] = 0.55 }
        else if (entre(z, 24, 30) && Math.abs(x) < 6 && naRepeticao(x, 3) < 2 && naRepeticao(z, 2.4) < 1.6) tinta(s, MOSTRADOR)
        else if (entre(z, 17, 19) && Math.abs(x) < 5) tinta(s, GRAFITE)
      },
    })
    o.chapa(caixa(-7.4, -5.8, 7.4, 2.6, 0.8), ALTO + 0.4, PLACA_DE_SOL, 3, { pincel: (x, y, s) => { if (naRepeticao(x + 7.4, 3.7) < 0.5 || naRepeticao(y + 5.8, 4.2) < 0.5) tinta(s, [0x8a, 0x98, 0xa8]); else if (entre(x + y, -6, -3)) s[3] += 0.14 } })
    o.bloco(elipse(5.4, 5.6, 1.6, 1.6), ALTO, ALTO + 1.6, VERDE_LED, 4, { camada: 3, pincel: (_x, _y, s) => { s[4] = 0.4 } })
    o.chapa(caixa(-6.4, 4.4, 1.4, 6.8, 0.6), ALTO + 0.4, MOSTRADOR, 5)
  }),
  // Arrombado: a cabeça virada, o vidro estilhaçado, o cofre aberto e as moedas no chão.
  quebrado: (c, cena) => comObra(c, cena, PEGADA_DO_PARQUIMETRO, (o) => {
    porCano(o, 34)
    const torta = o.em(-0.6, -1.2, 0.34)
    porCabecaOval(torta, c.m.pintura, true)
    porPortinha(torta, c.m.pintura)
    for (const [i, [x, y]] of ([[8.6, 9.6], [11.4, 6.4], [4.4, 11.6], [12, 11.4], [-9.6, 11.6]] as const).entries()) o.bloco(elipse(x, y, 1.6, 1.6), 0, 0.8, MOEDA, 20 + i, { bisel: 0.5, camada: 1 })
    for (const [i, [x, y]] of ([[-11, -8], [10.6, -9.6]] as const).entries()) o.chapa(poligono([[x - 1.6, y], [x + 0.8, y - 1.6], [x + 1.6, y + 1.2]]), 0.2, [0xc6, 0xd4, 0xd6], 26 + i, { camada: 1 })
  }),
} as const satisfies VersoesDesenhadas
