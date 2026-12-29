/** As versões do CARRINHO DE EMERGÊNCIA (28/12/2026): a 1ª, fechado, é o desenho de `../carrinhoDeEmergencia.ts`. */
import type { Rgb } from '../../../ruido'
import { BORRACHA, naPegada, porGota, porSeringa, porTubo, VERMELHO_DE_SOCORRO } from '../apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, sorteado, tinta } from '../apoioDaLoja'
import { AMBAR_LED, VERDE_LED } from '../apoioDosAparelhos'
import { ALTO_DO_CARRINHO, porCaixaDeLuvas, porCarrinho } from '../carrinhoDeEmergencia'
import { caixa, capsula, elipse, menos } from '../formas'
import type { VersoesDesenhadas } from '.'

const AMARELO: Rgb = [0xd2, 0xac, 0x54]
const Z = ALTO_DO_CARRINHO

export const versoesDoCarrinhoDeEmergencia = {
  // A gaveta de cima puxada, com as ampolas nas divisões.
  gavetaAberta: naPegada(0.8, 0.9, (o, a, b) => {
    const tras = -b + 15.4
    porCarrinho(o.em(0, tras), a, 15.4)
    porGota(o, -11, tras - 5, Z + 0.6, 30, 3.6, 4)
    porCaixaDeLuvas(o, 5.6, tras - 5.4, 32)
    const [x0, x1, y0, y1] = [-a + 2.8, a - 6.2, tras + 12, b - 1.4]
    o.sombra(caixa(x0, y0, x1, y1, 1), Z - 13, 0.24, true)
    o.bloco(caixa(x0, y0, x1, y1, 1), Z - 14, Z - 12, [0x8e, 0x50, 0x48], 40, { camada: 5 })
    for (let i = 0; i < 15; i += 1) {
      const [x, y] = [x0 + 5.4 + (i % 5) * 6.7, y0 + 4 + Math.floor(i / 5) * 5.4]
      if (sorteado(i * 3 + 2) < 0.16) continue
      o.em(x, y, sorteado(i) * 1.2 - 0.3).chapa(capsula(-1.7, 0, 1.7, 0, 1.15), Z - 11, i % 3 === 0 ? [0xb4, 0x7a, 0x4c] : [0xdc, 0xe0, 0xdc], 42 + i, { camada: 5, contorno: 0.4, pincel: (px, _py, s) => { if (px > 1) tinta(s, [0x6c, 0x94, 0xa8]) } })
    }
    for (const x of [1, 2, 3, 4]) o.bloco(caixa(x0 + x * 6.7 + 1.6, y0 + 1, x0 + x * 6.7 + 2.4, y1 - 2, 0.2), Z - 12, Z - 8.6, [0xdc, 0xdc, 0xd6], 60, { camada: 5 })
    o.bloco(menos(caixa(x0, y0, x1, y1, 1), caixa(x0 + 1.4, y0 - 1, x1 - 1.4, y1 - 2.4, 0.6)), Z - 14, Z - 7, VERMELHO_DE_SOCORRO, 62, { camada: 5, contorno: 0.4 })
    o.bloco(caixa(-8.4, y1 - 0.4, 5, y1 + 1, 0.6), Z - 11.4, Z - 9.4, ACO, 64, { camada: 6 })
  }),
  // O aparelho amarelo do choque, com a tela, os dois botões e as pás pousadas em cima.
  comDesfibrilador: naPegada(0.8, 0.55, (o, a, b) => {
    porCarrinho(o, a, b)
    o.bloco(caixa(-15.6, -b + 3.4, 6, b - 10, 2.4), Z, Z + 11, AMARELO, 30, {
      camada: 4, bisel: 1.6, contorno: 0.38,
      pincel: (x, y, s, _z, topo) => {
        if (!topo) return
        if (entre(x, -13.6, -3.4) && entre(y, -b + 6, b - 13)) { tinta(s, [0x3e, 0x48, 0x4c]); s[4] = 0.5; if (Math.abs(y + 4 - 1.6 * Math.sin(x * 1.4) * (Math.abs(x + 8) < 2.4 ? 1 : 0.1)) < 0.6) tinta(s, VERDE_LED) }
        else if (naRepeticao(y, 3) < 0.6 && x > -2 && x < 0) s[3] -= 0.2
      },
    })
    o.chapa(elipse(3, -b + 7, 1.7, 1.7), Z + 11.4, AMBAR_LED, 34, { camada: 5, contorno: 0.4 })
    o.chapa(elipse(3, -b + 12, 1.7, 1.7), Z + 11.4, VERMELHO_DE_SOCORRO, 35, { camada: 5, contorno: 0.4 })
    for (const [i, y] of [-9, -2].entries()) {
      o.bloco(caixa(8, y - 2.8, 14.6, y + 2.8, 1.4), Z, Z + 3, BORRACHA, 36 + i, { camada: 4, contorno: 0.4 })
      o.bloco(capsula(9.6, y, 13, y, 0.9), Z + 3, Z + 5.4, AMARELO, 38 + i, { camada: 5 })
    }
    porTubo(o, [[8, -9], [6.6, -6], [7.4, -3]], Z + 2, 40, BORRACHA)
    porSeringa(o, -4, b - 8.6, Z + 1, 0.1, 42, 5)
  }),
} as const satisfies VersoesDesenhadas
