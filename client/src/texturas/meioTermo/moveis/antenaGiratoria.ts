/**
 * ANTENA GIRATÓRIA vista de cima (29/12/2026): o prato claro e fundo, um pouco virado para o lado, com as nervuras em leque, o captador na
 * ponta de três hastes e o contrapeso atrás, em cima de uma base de máquina com parafusos, armário e motor.
 *
 * O PRATO GIRA (`pecasQueMexem.ts`): a base sai na parte parada e ele, com o captador e o contrapeso, é a peça de cima, em volta do meio
 * da pegada. A sombra do prato no chão fica na base: ele é quase redondo, e a sombra dele quase não muda na volta.
 *
 * Material: nenhum. A pequena, de tripé, e a enferrujada, que não gira mais, moram em `versoes/antenaGiratoriaVersoes.ts`.
 */
import { misturar, type Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { entre, naRepeticao, type Obra, type Pincel } from './apoioDaLoja'
import { CHAPA, CHAPA_CLARA, dentro, DO_PONTEIRO, LATAO, porBotao, porHaste, puxar } from './apoioDaTransmissao'
import { caixa, capsula, elipse, type Ponto } from './formas'

const CLARO_DO_PRATO: Rgb = [0xd4, 0xd6, 0xce]
const FUNDO_DO_PRATO: Rgb = [0x9a, 0xa4, 0xa6]
const CONCRETO: Rgb = [0xa6, 0xa4, 0x9c]

interface DoPrato {
  /** O tamanho, em vezes o do prato grande. */
  readonly t?: number
  /** Em quantas fatias o prato é dividido pelas nervuras. */
  readonly nervuras?: number
  readonly pincel?: Pincel
}

/** O prato virado para a direita, com o captador e o contrapeso: tudo o que gira. */
export function porPrato(o: Obra, z: number, { t = 1, nervuras = 16, pincel }: DoPrato = {}): void {
  const [cx, rx, ry] = [6 * t, 58 * t, 74 * t]
  // O contrapeso e o braço dele, atrás.
  o.bloco(caixa(-76 * t, -11 * t, -50 * t, 11 * t, 2), z - 4, z + 6, CHAPA, 40, { camada: 5, contorno: 0.44, pincel })
  o.bloco(elipse(cx, 0, rx, ry), z, z + 6, CLARO_DO_PRATO, 42, {
    camada: 6, bisel: 2.4, contorno: 0.46,
    pincel: (x, y, s, h, topo) => {
      if (!topo) return
      const [u, v] = [(x - cx) / rx, y / ry]
      const [d, ang] = [Math.hypot(u, v), Math.atan2(v, u)]
      if (d < 0.94) {
        puxar(s, FUNDO_DO_PRATO, 0.75 * (1 - d * d) + 0.1)
        // O lado de trás do prato sobe de frente para a luz; o da frente desce.
        s[3] += -u * 0.1 - v * 0.06
        const longe = d * Math.min(rx, ry)
        puxar(s, FUNDO_DO_PRATO, dentro(Math.abs(naRepeticao(ang, (Math.PI * 2) / nervuras) - Math.PI / nervuras) * longe - 0.6) * 0.8)
        puxar(s, FUNDO_DO_PRATO, dentro(Math.min(Math.abs(d - 0.46), Math.abs(d - 0.74)) * longe - 0.5) * 0.7)
      }
      pincel?.(x, y, s, h, topo)
    },
  })
  const captador: Ponto = [cx + 22 * t, 0]
  for (const [i, ang] of [2.5, Math.PI + 0.64, 0].entries()) {
    porHaste(o, [cx + Math.cos(ang) * rx * 0.88, Math.sin(ang) * ry * 0.88], captador, 1.3, z + 10, 50 + i, CHAPA_CLARA, 7)
  }
  o.bloco(elipse(captador[0], 0, 8 * t + 1, 8 * t + 1), z + 10, z + 17, LATAO, 56, { camada: 8, bisel: 2, contorno: 0.46, pincel })
  o.bloco(elipse(captador[0], 0, 3.4 * t + 0.8, 3.4 * t + 0.8), z + 17, z + 19, DO_PONTEIRO, 58, { camada: 9, bisel: 1, contorno: 0.44, pincel })
}

/** A sombra que o prato joga no chão, da altura dele. */
const sombraDoPrato = (o: Obra, z: number, t: number): void => o.sombra(elipse(0, 0, 66 * t, 72 * t), z, 0.2, true)

/** A base de máquina: o piso de concreto, a mesa de girar e, nos cantos que o prato não cobre, o armário e o motor. */
export function porBaseDaAntena(o: Obra, pincel?: Pincel): void {
  const piso = caixa(-81, -81, 81, 81, 6)
  o.sombra(piso, 5)
  o.bloco(piso, 0, 5, CONCRETO, 1, {
    bisel: 2.4, contorno: 0.42,
    pincel: (x, y, s, z, topo) => {
      if (topo && (Math.abs(Math.abs(x) - 71) < 0.7 || Math.abs(Math.abs(y) - 71) < 0.7)) s[3] -= 0.16
      pincel?.(x, y, s, z, topo)
    },
  })
  for (const [i, [x, y]] of ([[-75, -75], [75, -75], [75, 75], [-75, 75], [0, -76], [76, 0], [0, 76], [-76, 0]] as const).entries()) o.bloco(elipse(x, y, 2.6, 2.6), 5, 7, GRAFITE, 4 + i, { camada: 2 })
  o.bloco(caixa(-46, -46, 46, 46, 8), 5, 14, CHAPA, 14, { camada: 2, bisel: 2, contorno: 0.44, pincel: (x, y, s, z, topo) => { if (topo && entre(Math.abs(y), 30, 38) && naRepeticao(x, 5) < 1.6) s[3] -= 0.2; pincel?.(x, y, s, z, topo) } })
  // O armário de comando e o motor, com o cano que os liga à mesa de girar.
  o.bloco(capsula(-60, 60, -30, 30, 3), 5, 10, GRAFITE, 18, { camada: 2, contorno: 0.4 })
  o.bloco(caixa(-74, 52, -48, 74, 2), 5, 26, CHAPA_CLARA, 20, { camada: 3, bisel: 1.6, contorno: 0.46, pincel })
  porBotao(o, -66, 63, 3.6, 26, 22, -1, LATAO, 4)
  porBotao(o, -55.6, 63, 3.6, 26, 23, -2, DO_PONTEIRO, 4)
  o.bloco(capsula(58, -68, 58, -52, 11), 5, 22, misturar(CHAPA, LATAO, 0.35), 26, { camada: 3, bisel: 3, contorno: 0.46, pincel: (x, y, s, z, topo) => { if (topo && naRepeticao(y, 4) < 1.2) s[3] -= 0.18; pincel?.(x, y, s, z, topo) } })
  o.bloco(elipse(0, 0, 32, 32), 14, 20, LATAO, 30, { camada: 4, bisel: 2, contorno: 0.44, pincel })
  o.bloco(elipse(0, 0, 13, 13), 20, 40, CHAPA, 32, { camada: 4, contorno: 0.42, pincel })
}

const ALTURA_DO_PRATO = 42

/** A base sem o prato: a parte parada da que gira. */
export const montarAntenaGiratoriaParada = naPegada(3, 3, (o) => { porBaseDaAntena(o); sombraDoPrato(o, ALTURA_DO_PRATO, 1) })
export const montarAntenaGiratoriaQueMexe = naPegada(3, 3, (o) => porPrato(o, ALTURA_DO_PRATO))
export const montarAntenaGiratoria = naPegada(3, 3, (o) => { porBaseDaAntena(o); sombraDoPrato(o, ALTURA_DO_PRATO, 1); porPrato(o, ALTURA_DO_PRATO) })

const [MENOR, ALTURA_DO_MENOR] = [0.54, 28]

/** O tripé da pequena: três pés com sapata e a coluna. */
function porTripe(o: Obra): void {
  for (const [i, ang] of [Math.PI / 2, Math.PI / 2 + (Math.PI * 2) / 3, Math.PI / 2 - (Math.PI * 2) / 3].entries()) {
    const [x, y] = [Math.cos(ang) * 38, Math.sin(ang) * 38]
    o.sombra(elipse(x, y, 4.6, 4.6), 3)
    o.bloco(elipse(x, y, 4.6, 4.6), 0, 3, GRAFITE, 1 + i, { contorno: 0.42 })
    o.bloco(capsula(x, y, x * 0.2, y * 0.2, 2.4), 4, 8, CHAPA, 4 + i, { camada: 2, contorno: 0.42 })
  }
  o.bloco(elipse(0, 0, 13, 13), 4, 12, LATAO, 10, { camada: 3, bisel: 2, contorno: 0.44 })
  o.bloco(elipse(0, 0, 6, 6), 12, ALTURA_DO_MENOR, CHAPA, 12, { camada: 3, contorno: 0.42 })
}
export const montarAntenaPequenaParada = naPegada(1.6, 1.6, (o) => { porTripe(o); sombraDoPrato(o, ALTURA_DO_MENOR, MENOR) })
export const montarAntenaPequenaQueMexe = naPegada(1.6, 1.6, (o) => porPrato(o, ALTURA_DO_MENOR, { t: MENOR, nervuras: 12 }))
export const montarAntenaPequena = naPegada(1.6, 1.6, (o) => { porTripe(o); sombraDoPrato(o, ALTURA_DO_MENOR, MENOR); porPrato(o, ALTURA_DO_MENOR, { t: MENOR, nervuras: 12 }) })

/** O prato dá uma volta em 24 segundos, em volta do meio da pegada. */
export const ANIMACAO_DA_ANTENA_GIRATORIA: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5, y: 0.5 }, periodoMs: 24_000 }
