/** As versões do RACK DE SERVIDOR (28/12/2026): a 1ª, fechado, é o desenho de `../rackDeServidor.ts`. */
import { CINZA_CLARO } from '../apoioDaDelegacia'
import { AMBAR_LED, noAparelho, PLASTICO_ESCURO, porFio, porLed, VERDE_LED } from '../apoioDosAparelhos'
import { bloco } from '../apoioDosBlocos'
import { levada } from '../apoioDosCaixotes'
import { caixa, menos } from '../formas'
import { ALTO_DO_RACK, CABOS, PRETO_DO_RACK, rack } from '../rackDeServidor'
import type { VersoesDesenhadas } from '.'

export const versoesDoRackDeServidor = {
  // A porta de lado, uma máquina puxada no trilho com a tampa tirada e os cabos soltos.
  aberto: (c, cena) =>
    noAparelho(c, cena, [22.4, 30.8], (k) => caixa(-18 * k, -29 * k, 18 * k, 10 * k, 2 * k), 48, (f, k) => {
      bloco(f, menos(caixa(-18 * k, -29.6 * k, 18 * k, 8 * k, 1.4 * k), caixa(-14.6 * k, -26 * k, 14.6 * k, 9 * k, 0.8 * k)), 0.6 * k, ALTO_DO_RACK * k, PRETO_DO_RACK, k, 8720)
      // As máquinas no lugar, vistas pelo teto aberto e pela frente.
      for (let i = 0; i < 9; i += 1) {
        const z = 4 + i * 7
        bloco(f, caixa(-14.4 * k, -24 * k, 14.4 * k, 7 * k, 0.6 * k), z * k, (z + 5) * k, i % 3 === 1 ? CINZA_CLARO : PLASTICO_ESCURO, k, 8724 + i, (_u, _v, x, y, _p, s) => {
          if (y / k < 5.6 || x / k < 6 || ((x / k - 6) / 2.6) % 1 > 0.6) return
          ;[s[0], s[1], s[2]] = i % 4 === 2 ? AMBAR_LED : VERDE_LED
          s[4] = 0.95
        })
      }
      // A placa da máquina puxada: os pentes, o cooler e os discos.
      bloco(f, caixa(-13.4 * k, -4 * k, 13.4 * k, 27 * k, 0.8 * k), 66 * k, 71 * k, CINZA_CLARO, k, 8740, (_u, _v, x, y, _p, s) => {
        const [px, py] = [x / k, y / k]
        if (Math.abs(px) > 11.8 || py > 25.4) return
        ;[s[0], s[1], s[2]] = [0x6c, 0x8a, 0x74]
        if (px < -3 && py > 6 && py < 17 && ((px + 11) / 1.9) % 1 < 0.6) [s[0], s[1], s[2]] = PLASTICO_ESCURO
        else if (Math.hypot(px - 5, py - 11) < 5) {
          [s[0], s[1], s[2]] = [0xa8, 0xac, 0xae]
          if ((((Math.atan2(py - 11, px - 5) / (Math.PI / 4)) % 1) + 1) % 1 < 0.5) s[3] -= 0.18
        } else if (py > 19 && ((px + 11.4) / 5.8) % 1 < 0.82) [s[0], s[1], s[2]] = [0x9a, 0xa0, 0xa4]
      })
      for (const [i, cor] of CABOS.entries()) porFio(f, [[-10 + i * 3, -2], [-12 + i * 5, -9 - i * 2], [-4 + i * 4, -16], [-8 + i * 7, -25]], k, 8750 + i, ALTO_DO_RACK + 1 + i, cor)
      porLed(f, 10, 25.8, 71.4, 1, VERDE_LED, true, k, 8756)
      bloco(f, levada(caixa(-1.2 * k, 0, 1.2 * k, 21 * k, 0.6 * k), { x: -19 * k, y: 7.6 * k, ang: 0.08 }), 2 * k, (ALTO_DO_RACK - 2) * k, PRETO_DO_RACK, k, 8758)
    }),
  // 2,4 x 1,1 casas: três lado a lado, o corredor da sala de máquinas.
  fileira: (c, cena) =>
    noAparelho(c, cena, [67.2, 30.8], (k) => caixa(-64 * k, -29 * k, 64 * k, 26 * k, 2 * k), 48, (f, k) => {
      for (const [i, x] of [-43.4, 0, 43.4].entries()) rack(f, k, x, 8760 + i * 12)
    }),
} as const satisfies VersoesDesenhadas
