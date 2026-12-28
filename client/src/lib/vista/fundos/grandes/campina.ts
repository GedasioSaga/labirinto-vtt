/**
 * A CAMPINA: o chão de grama dos fundos grandes, na cor que o mestre escolheu. Manchas claras e escuras, trechos de capim seco, um
 * relevo largo que mal se vê e o mato mais escuro embaixo das árvores. O campo e os trilhos pisam nela.
 */
import { COR, limitar, rgb, suave, type Rgb } from '../pincel'
import { misturar } from './mato'
import { fbm, ruido } from './plano'

const { abs, hypot } = Math

/** Os tons do Rio aprovado, para a grama de fábrica: outra cor escolhida leva todos junto, na mesma distância. */
const DO_RIO = { luz: COR.gramaLuz, som: COR.gramaSom, seca: '#b9c585', palha: '#cbbf84', viva: '#7db873', sob: '#5c9160' } as const
export type TonsDaGrama = Readonly<Record<keyof typeof DO_RIO | 'base', Rgb>>

export function tonsDaGrama(cor: string, de: string = COR.grama): TonsDaGrama {
  const [base, fabrica] = [rgb(cor), rgb(de)]
  // Longe do verde, só a claridade de cada tom vai junto: a diferença de cor do capim seco viraria laranja num campo ocre.
  const igual = 1 - suave(18, 70, hypot(base[0] - fabrica[0], base[1] - fabrica[1], base[2] - fabrica[2]))
  const levar = (tom: string): Rgb => {
    const muda = rgb(tom).map((v, i) => v - fabrica[i])
    const claridade = muda[0] * 0.3 + muda[1] * 0.59 + muda[2] * 0.11
    return base.map((v, i) => limitar(v + claridade + (muda[i] - claridade) * (0.18 + 0.82 * igual), 0, 255)) as Rgb
  }
  return { base, luz: levar(DO_RIO.luz), som: levar(DO_RIO.som), seca: levar(DO_RIO.seca), palha: levar(DO_RIO.palha), viva: levar(DO_RIO.viva), sob: levar(DO_RIO.sob) }
}

export interface Campina {
  /** Quanto cada trecho é seco (0 a 1). */
  readonly seco: (a: number, b: number) => number
  /** 0 = aberto, 1 = mata: escurece o chão embaixo. */
  readonly mata: (a: number, b: number) => number
}

/** A cor da grama num ponto. Escreve em `sai`. */
export function pisarNaCampina(tom: TonsDaGrama, { seco, mata }: Campina): (a: number, b: number, sai: number[]) => void {
  const por = (sai: number[], cor: Readonly<Rgb>, t: number): void => { for (let i = 0; i < 3; i += 1) sai[i] += (cor[i] - sai[i]) * t }
  return (a, b, sai) => {
    const g = fbm(a / 9, b / 9, 4, 52)
    const secura = seco(a, b)
    misturar(tom.base, g > 0.5 ? tom.luz : tom.som, suave(0, 0.26, abs(g - 0.5)) * 0.95, sai)
    por(sai, tom.seca, secura * 0.85)
    por(sai, tom.palha, suave(0.6, 1, secura) * suave(0.5, 0.7, fbm(a / 6 + 9, b / 6, 2, 53)) * 0.5)
    por(sai, tom.sob, mata(a, b) * 0.8)
    // O morro largo: a encosta que olha para a luz clareia.
    const morro = (fbm(a / 34, b / 34, 2, 58) - fbm((a + 2.6) / 34, (b + 3.2) / 34, 2, 58)) * 150 + (ruido(a * 0.9, b * 0.9, 59) - 0.5) * 3
    for (let i = 0; i < 3; i += 1) sai[i] += morro
  }
}
