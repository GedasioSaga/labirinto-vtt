/**
 * BIOMBO HOSPITALAR visto de cima (lote M5 da Cidade viva, 28/12/2026): três folhas de pano franzido em armação de aço, dobradas
 * em zigue-zague para parar em pé, com rodinhas. O `biombo` é o antigo, de madeira.
 *
 * Como lê de longe: o ziguezague claro com os canos nas dobras. Material: `pano`. Uma folha e manchado moram em
 * `versoes/biomboHospitalarVersoes.ts`.
 */
import { naPegada, porRodizio } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, type Obra, type Pincel } from './apoioDaLoja'
import { capsula, elipse, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

const PE_DO_PANO = 9
const ALTO_DO_PANO = 66

/** As dobras das três folhas. */
export const ZIGUEZAGUE = [[-53, -8.4], [-18, 8.4], [18, -8.4], [53, 8.4]] as const satisfies readonly Ponto[]

/** As folhas entre os pontos; `sujo` pinta por cima do pano, com o `x` ao longo da folha a partir do meio dela. */
export function porFolhas(o: Obra, pontos: readonly Ponto[], pano: MaterialDaPeca, sujo?: (folha: number) => Pincel): void {
  for (let i = 0; i + 1 < pontos.length; i += 1) {
    const [de, ate] = [pontos[i], pontos[i + 1]]
    if (de === undefined || ate === undefined) return
    const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]]
    const meia = Math.hypot(dx, dy) / 2
    const f = o.em((de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2, Math.atan2(dy, dx))
    const mancha = sujo?.(i)
    f.sombra(capsula(-meia, 0, meia, 0, 1.6), ALTO_DO_PANO, 0.2)
    f.bloco(capsula(-meia + 1, 0, meia - 1, 0, 1), 5, 7, ACO, 1 + i)
    f.bloco(capsula(-meia + 1.6, 0, meia - 1.6, 0, 2.7), PE_DO_PANO, ALTO_DO_PANO, pano, 5 + i, {
      bisel: 1.6, contorno: 0.36, frente: 0.98,
      pincel: (x, y, s, z, topo) => { s[3] += 0.15 * Math.sin(x * 1.5) + (topo ? 0.04 : 0); mancha?.(x, y, s, z, topo) },
    })
    f.bloco(capsula(-meia, 0, meia, 0, 1.1), ALTO_DO_PANO, ALTO_DO_PANO + 2, ARAME, 10 + i, { camada: 2, contorno: 0.4 })
  }
  for (const [i, [x, y]] of pontos.entries()) {
    porRodizio(o, x, y, 20 + i)
    o.bloco(elipse(x, y, 1.9, 1.9), 3, ALTO_DO_PANO + 3, ACO, 24 + i, { contorno: 0.4 })
  }
}

export const montarBiomboHospitalar = naPegada(2, 0.5, (o, _a, _b, c) => porFolhas(o, ZIGUEZAGUE, c.m.pano))
