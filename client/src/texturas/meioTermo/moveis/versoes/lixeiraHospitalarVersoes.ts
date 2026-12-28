/** As versões da LIXEIRA HOSPITALAR (28/12/2026): a 1ª, de pedal, é o desenho de `../lixeiraHospitalar.ts`. */
import type { Rgb } from '../../../ruido'
import { amassado, ESMALTE, naPegada, porSeringa, porTubo, SANGUE, VERMELHO_DE_SOCORRO } from '../apoioDaCasaEDoHospital'
import { entre, naRepeticao, tinta } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { caixa, capsula, elipse, elipseGirada, uniao, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const LUVA: Rgb = [0x86, 0xae, 0xc0]

export const versoesDaLixeiraHospitalar = {
  // A caixa de agulhas: vermelha, com a tampa branca de funil, a boca escura e o selo amarelo na frente.
  perfurocortante: naPegada(0.5, 0.5, (o) => {
    const corpo = caixa(-12, -9.6, 12, 11, 2)
    o.sombra(corpo, 26)
    o.bloco(corpo, 0, 18, VERMELHO_DE_SOCORRO, 1, { pincel: (x, _y, s, z, topo) => { if (!topo && Math.abs(x) < 6 && entre(z, 4, 15)) tinta(s, naRepeticao(z, 3.4) < 1 ? [0x5a, 0x50, 0x46] : [0xd8, 0xb8, 0x62]) } })
    o.bloco(caixa(-13, -10.6, 13, 12, 2.4), 18, 21, ESMALTE, 3, { camada: 2, contorno: 0.4 })
    o.bloco(caixa(-8.6, -7.4, 8.6, 6.4, 3), 21, 27, ESMALTE, 5, { camada: 3, bisel: 2.6, contorno: 0.34 })
    o.chapa(elipse(0, -1, 5.4, 3.4), 27.4, [0x54, 0x4c, 0x4a], 7, { camada: 4, contorno: 0.4 })
    porSeringa(o, 1.4, -1.6, 28, 0.7, 8, 5)
    o.chapa(caixa(-5, 7.6, 5, 11, 0.6), 21.4, [0xd8, 0xb8, 0x62], 12, { camada: 3, pincel: (x, _y, s) => { if (naRepeticao(x, 2.4) < 0.7) tinta(s, [0x5a, 0x50, 0x46]) } })
  }),
  // Tombada: a tampa aberta e o lixo no chão, com luva, gaze, agulha e o saco para fora.
  tombada: naPegada(0.9, 0.5, (o, a) => {
    o.sombra(caixa(-a + 1.4, -10.6, 0, 10, 4), 20)
    o.bloco(caixa(-a + 1.4, -10.6, -2, 10, 4), 0, 20, ESMALTE, 1, { contorno: 0.38, pincel: (x, _y, s, _z, topo) => { if (topo && Math.abs(x + 6) < 0.6) s[3] -= 0.2 } })
    o.chapa(mancha([[-3, -9], [6, -7], [9, -1], [7, 6], [-3, 8.6]] as readonly Ponto[]), 6, [0xe4, 0xe2, 0xda], 3, { camada: 2, bisel: 2, contorno: 0.36, pincel: amassado(0.34) })
    o.bloco(caixa(-4.4, -12.4, -1.6, -9.4, 0.8), 2, 20, [0xb6, 0xbc, 0xbc], 4, { camada: 2 })
    o.chapa(mancha([[4, 3], [12, 1], [17, 5], [12, 9], [5, 8]] as readonly Ponto[]), 0.3, SANGUE, 5, { camada: 1, alfa: 0.7, contorno: 0.16, suave: 0.8 })
    // A luva: a palma e quatro dedos.
    const luva = o.em(17, -6, 0.5)
    luva.chapa(uniao(uniao(caixa(-3.4, -2.6, 1.4, 2.6, 1.6), capsula(1, -1.9, 5, -2.6, 0.9)), uniao(capsula(1, -0.2, 5.8, -0.2, 0.9), uniao(capsula(1, 1.6, 5, 2.2, 0.9), capsula(-1.4, 2.4, 1, 4.8, 0.9)))), 0.8, LUVA, 8, { camada: 3, bisel: 1.2, contorno: 0.4 })
    for (const [i, [x, y, ang]] of ([[12, 6, 0.6], [6, 0, 1.8], [21.6, 3, 0.2]] as const).entries()) o.chapa(elipseGirada(x, y, 3, 2.3, ang), 0.9 + i, [0xe6, 0xe0, 0xd6], 12 + i, { camada: 3, bisel: 1.4, contorno: 0.38, pincel: (px, py, s, z, topo) => { amassado(0.34)(px, py, s, z, topo); if (Math.hypot(px - x, py - y) < 1.2) tinta(s, [0xb4, 0x74, 0x6a]) } })
    porSeringa(o, 15, 10, 1, -0.24, 20)
    porTubo(o, [[4, -4], [9, -10], [15, -11.4], [21, -9.6]], 1, 24)
  }),
} as const satisfies VersoesDesenhadas
