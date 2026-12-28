/**
 * LIXEIRA HOSPITALAR vista de cima (lote M5 da Cidade viva, 28/12/2026): a lixeira branca de pedal, de cantos redondos, com a tampa
 * bombeada, a gota verde nela, a beira do saco branco aparecendo e o pedal na frente. A do banheiro é a `lixeiraDePedal`.
 *
 * Material: nenhum. A caixa de agulhas e a tombada moram em `versoes/lixeiraHospitalarVersoes.ts`.
 */
import { ESMALTE, naPegada, porGota } from './apoioDaCasaEDoHospital'
import { ACO, type Obra } from './apoioDaLoja'
import { caixa, capsula } from './formas'

const ALTO_DA_LIXEIRA = 38

export function porLixeira(o: Obra): void {
  const corpo = caixa(-10.6, -12.6, 10.6, 8, 4)
  o.sombra(corpo, ALTO_DA_LIXEIRA)
  o.bloco(capsula(-3.4, 11.4, 3.4, 11.4, 1.9), 1, 3.4, ACO, 1, { contorno: 0.42 })
  o.bloco(corpo, 1, ALTO_DA_LIXEIRA - 6, ESMALTE, 3, { pincel: (_x, _y, s, z, topo) => { if (!topo && z < 5) s[3] -= 0.24 } })
  o.bloco(caixa(-11.4, -13, 11.4, 8.6, 4.4), ALTO_DA_LIXEIRA - 7, ALTO_DA_LIXEIRA - 4, [0xec, 0xea, 0xe2], 5, { camada: 2, contorno: 0.3, pincel: (x, y, s) => { s[3] += 0.12 * Math.sin((x + y) * 1.7) } })
  o.bloco(caixa(-10.8, -12.4, 10.8, 8, 4.6), ALTO_DA_LIXEIRA - 4, ALTO_DA_LIXEIRA, ESMALTE, 7, { camada: 3, bisel: 5.4, contorno: 0.4 })
  porGota(o, 0, -2.6, ALTO_DA_LIXEIRA + 2, 14, 4, 4)
}

export const montarLixeiraHospitalar = naPegada(0.5, 0.5, porLixeira)
