/** Os outros MAPAS DE PAREDE: o antigo, de papel pardo com a beira gasta, e o de alfinetes ligados por barbante. */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import type { Obra } from '../apoioDaLoja'
import { DO_PONTEIRO, LATAO, MAPA_ANTIGO, MAPA_DOS_MARES, MARINHO, pintarMapa, porHaste } from '../apoioDaTransmissao'
import { caixa, cadeia, elipse, type Ponto } from '../formas'
import { porMapaDeParede } from '../mapaDeParede'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

/** O mapa de rolo: sem moldura, preso em duas varas, com a beira comida. */
function porMapaDeRolo(o: Obra, a: number, b: number): void {
  const folha = caixa(-a + 5, -b + 3, a - 5, b - 3, 0.6)
  const roida = { b: folha.b, d: (x: number, y: number) => folha.d(x, y) + Math.max(0, ruido(x * 0.17, y * 0.17) + 0.1) * 7 }
  o.sombra(roida, 2)
  o.chapa(roida, 1, MAPA_ANTIGO.mar, 1, {
    camada: 2, contorno: 0.4, bisel: 0.3,
    pincel: (x, y, s, z, topo) => {
      pintarMapa({ ...MAPA_ANTIGO, rosa: [-a + 23, b - 20, 11] })(x, y, s, z, topo)
      // As dobras de quem ficou enrolado, e a mancha de umidade.
      s[3] += Math.sin(x * 0.19) * 0.03 - Math.max(0, ruido(x * 0.04 + 9, y * 0.04)) * 0.3
    },
  })
  porHaste(o, [-a + 3, -b + 3], [a - 3, -b + 3], 2.2, 1, 4, [0x86, 0x5e, 0x42], 3)
  porHaste(o, [-a + 3, b - 3], [a - 3, b - 3], 2.2, 1, 5, [0x86, 0x5e, 0x42], 3)
  for (const [i, x] of [-a + 3, a - 3].entries()) for (const [j, y] of [-b + 3, b - 3].entries()) o.bloco(elipse(x, y, 2.6, 2.6), 1, 5.4, LATAO, 8 + i * 2 + j, { camada: 4 })
}

const ALFINETES: readonly (readonly [number, number, Rgb])[] = [
  [-44, -18, DO_PONTEIRO], [-20, 4, DO_PONTEIRO], [4, -14, [0xd2, 0xae, 0x62]], [27, 6, DO_PONTEIRO], [44, -20, MARINHO], [-36, 21, MARINHO], [12, 22, [0xd2, 0xae, 0x62]],
]
const ROTA: readonly Ponto[] = ALFINETES.slice(0, 5).map(([x, y]) => [x, y])

export const versoesDoMapaDeParede = {
  antigo: naPegada(2.4, 1.4, porMapaDeRolo),
  comAlfinetes: naPegada(2.4, 1.4, (o, a, b) => {
    porMapaDeParede(o, a, b, MAPA_DOS_MARES)
    o.chapa(cadeia(ROTA, 0.55), 4, DO_PONTEIRO, 20, { camada: 4, contorno: 0.16 })
    for (const [i, [x, y, cor]] of ALFINETES.entries()) o.bloco(elipse(x, y, 2.2, 2.2), 3, 6, cor, 22 + i, { camada: 5, bisel: 1.1, contorno: 0.44 })
  }),
} as const satisfies VersoesDesenhadas
