/**
 * LAMPIÃO DE MINEIRO visto de cima (29/12/2026): o tanque redondo de latão, o vidro entre quatro varetas e a alça de arame deitada para o
 * lado. O pendurado, no braço de madeira preso à escora, e o apagado moram em `versoes/lampiaoDeMineiroVersoes.ts`.
 *
 * A luz tem chave e força na ficha (`luzesDosModernos.ts`). Material: `ferragens`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { FERRO, porCorda, porLampiao, porPoste, porViga } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { cadeia, elipse, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

const DE_CARVALHO: MaterialDaPeca = { classe: 'madeira', rgb: [0x92, 0x70, 0x4a] }

export function porLampiaoNoChao(o: Obra, m: MateriaisDoMovel, aceso: boolean): void {
  o.sombra(elipse(0, 0, 10, 10), 20)
  const alca = Array.from({ length: 11 }, (_, i): Ponto => [Math.cos(0.3 + i * 0.28) * 12.4, 1 + Math.sin(0.3 + i * 0.28) * 11.6])
  o.bloco(cadeia(alca, 0.9), 14, 15.6, FERRO, 2, { camada: 3, bisel: 0.6, contorno: 0.44 })
  porLampiao(o, 0, 0, 0, 1.06, m.ferragens.rgb, 4, aceso)
}

export const montarLampiaoDeMineiro = naPegada(0.5, 0.5, (o, _a, _b, { m }) => porLampiaoNoChao(o, m, true))
export const montarLampiaoApagado = naPegada(0.5, 0.5, (o, _a, _b, { m }) => porLampiaoNoChao(o, m, false))

/** O pendurado: o poste curto encostado em cima, o braço que sai dele e o lampião no gancho. Pegada de 0,6 x 0,9 casa. */
export const montarLampiaoPendurado = naPegada(0.6, 0.9, (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 10, 9, 9), 46, 0.2, true)
  o.sombra(elipse(0, -19, 5, 5), 40, 0.22)
  porPoste(o, 0, -19, 5, [0, 60], DE_CARVALHO, 2)
  porLampiao(o, 0, 10, 28, 1, m.ferragens.rgb, 6, true, 3)
  porCorda(o, [[0, 10], [0, 9]], 1.2, 50, 12, 5, FERRO)
  porViga(o, [0, -24], [0, 13], 5, [58, 63], DE_CARVALHO, 14, { camada: 7 })
})
