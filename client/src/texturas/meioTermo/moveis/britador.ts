/**
 * BRITADOR visto de cima (29/12/2026): o de boca redonda. A cuba de ferro com o aro parafusado, o cone que gira no meio e esmaga a pedra
 * contra a parede, a pedra grande entrando por um lado, a miúda saindo pela bica do outro, e o motor com a correia.
 *
 * O CONE GIRA (`pecasQueMexem.ts`), em volta de `MEIO_DA_CUBA`; o resto é a parte parada. Material: `ferragens`. O parado e o emperrado
 * moram em `versoes/britadorVersoes.ts`.
 */
import { misturar, type Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao, type Obra, type Pincel } from './apoioDaLoja'
import { dentro, puxar } from './apoioDaTransmissao'
import { FERRO_ESCURO, porCravo, porPedra, porPedrinhas, porViga, tonsDaPedra } from './apoioDoSubsolo'
import { G, type MateriaisDoMovel } from './contexto'
import { anel, caixa, capsula, elipse, poligono, uniao } from './formas'
import type { MaterialDaPeca } from './motor'
import { quartosDoGiro } from './pipaDeitada'

const GRANITO: MaterialDaPeca = { classe: 'pedra', rgb: [0x9a, 0x96, 0x8b] }
const CORREIA: Rgb = [0x5a, 0x4c, 0x42]
const FUNDO_DA_CUBA: Rgb = [0x48, 0x44, 0x46]
const DE_CARVALHO: MaterialDaPeca = { classe: 'madeira', rgb: [0x92, 0x70, 0x4a] }
const MEIO_DA_CUBA = { x: -10, y: 0 } as const
const [RAIO_DA_CUBA, RAIO_DE_DENTRO, RAIO_DO_CONE] = [42, 34, 19]
const [ALTO_DA_CUBA, ALTO_DO_CONE] = [30, 36]

/** A parte parada: a base, a bica, a cuba com a pedra dentro, o motor e a correia. */
export function porCuba(o: Obra, q: number, m: MateriaisDoMovel, pincel?: Pincel): void {
  const p = o.em(MEIO_DA_CUBA.x, MEIO_DA_CUBA.y)
  const pedra = tonsDaPedra(GRANITO)
  for (const [i, y] of [-34, 34].entries()) {
    o.sombra(caixa(-58, y - 6, 58, y + 6), 6, 0.2)
    porViga(o, [-58, y], [58, y], 12, [0, 7], DE_CARVALHO, 2 + i, { camada: 1 })
  }
  // A bica de onde sai a brita, para baixo.
  o.bloco(poligono([[-24, 30], [4, 30], [0, 49], [-20, 49]]), 2, 10, m.ferragens, 6, { camada: 1, bisel: 1.6, contorno: 0.46, pincel: (x, y, s, z, topo) => { if (topo && Math.abs(x + 10) < 7.4) puxar(s, FUNDO_DA_CUBA, 0.7); pincel?.(x, y, s, z, topo) } })
  porPedrinhas(o, q, [[-14, 44, 3.6], [-6, 46, 3.2], [-10, 39, 3.4]], pedra, 10, 2)
  p.sombra(elipse(0, 0, RAIO_DA_CUBA, RAIO_DA_CUBA), ALTO_DA_CUBA, 0.28)
  p.bloco(elipse(0, 0, RAIO_DA_CUBA, RAIO_DA_CUBA), 7, ALTO_DA_CUBA, m.ferragens, 14, {
    camada: 2, bisel: 2.4, contorno: 0.48,
    pincel: (x, y, s, z, topo) => {
      const [r, ang] = [Math.hypot(x, y), Math.atan2(y, x)]
      if (!topo) { if (naRepeticao(ang * RAIO_DA_CUBA, 22) < 3) s[3] += 0.16; pincel?.(x, y, s, z, topo); return }
      const noFuro = Math.hypot(naRepeticao(ang * 38, 38 * Math.PI / 6) - 38 * Math.PI / 12, r - 38)
      puxar(s, FERRO_ESCURO, dentro(noFuro - 2.2) * 0.9)
      if (r < RAIO_DE_DENTRO) {
        puxar(s, FUNDO_DA_CUBA, dentro(r - RAIO_DE_DENTRO, 1.4) * (0.55 + 0.4 * (1 - r / RAIO_DE_DENTRO)))
        s[3] += naRepeticao(ang * 8, 1) < 0.16 ? -0.16 : 0
      }
      pincel?.(x, y, s, z, topo)
    },
  })
  p.bloco(anel(0, 0, RAIO_DE_DENTRO + 1.4, RAIO_DE_DENTRO + 1.4, RAIO_DE_DENTRO - 1.2, RAIO_DE_DENTRO - 1.2), ALTO_DA_CUBA, ALTO_DA_CUBA + 2, m.ferragens, 16, { camada: 3, bisel: 1, contorno: 0.44, pincel })
  // A pedra na garganta, em volta do cone: a de cima ainda grande.
  for (const [i, [ang, r, raio]] of ([[3.9, 27, 7.6], [4.7, 26, 6.6], [5.5, 28, 5.4], [3.1, 28, 5.6], [0.4, 28, 3.8], [1.5, 28, 3.6], [2.3, 28, 4]] as const).entries()) {
    porPedra(p, q, Math.cos(ang) * r, Math.sin(ang) * r, raio, pedra, 30 + i, { camada: 3, z0: ALTO_DA_CUBA - 4, sombra: 0, alto: raio * 0.8 })
  }
  // O motor, a polia e a correia que entra por baixo da cuba.
  o.sombra(caixa(38, -18, 60, 18, 3), 18, 0.24)
  o.bloco(capsula(49, -12, 49, 14, 10), 6, 20, m.ferragens, 40, { camada: 2, bisel: 3, contorno: 0.46, pincel: (x, y, s, z, topo) => { if (topo && naRepeticao(y, 4.4) < 1.2) s[3] -= 0.2; pincel?.(x, y, s, z, topo) } })
  o.bloco(uniao(capsula(49, -22, 20, -22, 4.4), capsula(49, -22, 49, -22, 7.4)), 12, 15, CORREIA, 42, { camada: 2, contorno: 0.42, bisel: 0.8, pincel: (x, _y, s) => { if (naRepeticao(x, 3.2) < 0.8) s[3] -= 0.12 } })
  o.bloco(elipse(49, -22, 5.6, 5.6), 15, 19, m.ferragens, 44, { camada: 3, bisel: 1.4, contorno: 0.46 })
  porCravo(o, 49, -22, 19, 46, 4, 1.8)
}

/** O cone com os gomos de aço e o parafuso do topo, um nada fora do meio: é ele que gira e esmaga. */
export function porCone(o: Obra, m: MateriaisDoMovel, pincel?: Pincel): void {
  const p = o.em(MEIO_DA_CUBA.x, MEIO_DA_CUBA.y)
  const [bx, by] = [2.6, -1.4]
  for (let i = 0; i <= 5; i += 1) {
    const r = RAIO_DO_CONE - i * 2.3
    p.bloco(elipse(bx, by, r, r), ALTO_DA_CUBA + i * 1.6, ALTO_DA_CUBA + i * 1.6 + 1.6, m.ferragens, 50 + i, {
      camada: 5, bisel: i === 5 ? 1.2 : 0.6, contorno: i === 0 ? 0.48 : 0.16,
      pincel: (x, y, s, z, topo) => {
        const [d, ang] = [Math.hypot(x - bx, y - by), Math.atan2(y - by, x - bx)]
        // Os gomos correm em espiral, do parafuso para a beira: parados, já parecem girar.
        const gomo = naRepeticao(ang + d * 0.07, Math.PI / 3) / (Math.PI / 3)
        s[3] += (gomo - 0.5) * 0.36
        puxar(s, FERRO_ESCURO, dentro(gomo * d - 1.2) * 0.75)
        pincel?.(x, y, s, z, topo)
      },
    })
  }
  p.bloco(elipse(bx, by, 5, 5), ALTO_DO_CONE + 3, ALTO_DO_CONE + 6, misturar(FERRO_ESCURO, [0xb8, 0x95, 0x52], 0.4), 60, { camada: 6, bisel: 1.4, contorno: 0.46, pincel: (x, y, s) => { if (Math.abs((x - bx) * 0.8 + (y - by) * 0.6) < 0.8) s[3] -= 0.3 } })
}

const desenhado = (partes: (o: Obra, q: number, m: MateriaisDoMovel) => void) => naPegada(2.2, 1.8, (o, _a, _b, c) => partes(o, quartosDoGiro(c.giro), c.m))

export const montarBritadorParado = desenhado(porCuba)
export const montarBritadorQueMexe = desenhado((o, _q, m) => porCone(o, m))
export const montarBritador = desenhado((o, q, m) => { porCuba(o, q, m); porCone(o, m) })

/** Uma volta em 2,6 segundos. O pivô conta pelo lado menor da pegada (1,8 casa). */
export const ANIMACAO_DO_BRITADOR: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5 + MEIO_DA_CUBA.x / (1.8 * G), y: 0.5 }, periodoMs: 2600 }
