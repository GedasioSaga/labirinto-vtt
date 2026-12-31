/**
 * O PASSO DO COLOSSO ACORDADO (31/12/2026): de tempo em tempo o chão treme, na tela do mestre e na da jogadora, enquanto o rosto dele está à vista nela.
 * Só treme por peça que a tela recebeu e desenhou: quem ainda não viu o gigante não sente nada. Com "menos movimento" nem é chamado.
 */
import type { Container } from 'pixi.js'
import { tremer } from '../../fechaduras/tremor'
import { parteDoEfeito } from '../../lib/mobilia/efeitosDaPeca'
import type { Prop } from '../../types/map'

/** De quanto em quanto ele bate, em ms: raro o bastante para não cansar a vista de quem joga com ele na tela. */
export const CICLO_DO_TREMOR_MS = 9000
const TREMOR = { duracaoMs: 460, px: [2.6, -2.1, 1.5, -0.9] } as const // as const: são os valores do balanço, e não números quaisquer

interface PecaNaTela {
  readonly prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'efeitos' | 'width' | 'height'>
  readonly no: Container
}
export interface TremorDoColosso {
  /** Há algum acordado: o relógio tem de andar por ele. */
  readonly anda: (pecas: Iterable<PecaNaTela>) => boolean
  readonly passo: (t: number, pecas: Iterable<PecaNaTela>) => boolean
}

function aVista({ no, prop }: PecaNaTela, tela: HTMLElement): boolean {
  const { x, y } = no.getGlobalPosition()
  const meia = (Math.max(prop.width, prop.height) / 2) * Math.abs(no.worldTransform.a || no.worldTransform.b)
  return x > -meia && y > -meia && x < tela.clientWidth + meia && y < tela.clientHeight + meia
}

/** `tela` é o que treme. Ausente = esta camada não mexe com a tela (o andar de baixo, a peça na parede). */
export function criarTremorDoColosso(tela: HTMLElement | undefined): TremorDoColosso {
  let ultima: number | null = null
  const acordados = (pecas: Iterable<PecaNaTela>): PecaNaTela[] => (tela === undefined ? [] : [...pecas].filter(({ prop, no }) => !no.destroyed && parteDoEfeito(prop, 'tremor') > 0))
  return {
    anda: (pecas) => acordados(pecas).length > 0,
    passo(t, pecas) {
      if (tela === undefined) return false
      const volta = Math.floor(t / CICLO_DO_TREMOR_MS)
      const bate = ultima !== null && volta !== ultima
      const deles = acordados(pecas)
      ultima = deles.length === 0 ? null : volta
      // Com o botão do mouse apertado, a tela que anda levaria junto o que ele arrasta.
      if (bate && !tela.matches(':active')) {
        const forca = Math.max(0, ...deles.filter((p) => aVista(p, tela)).map(({ prop }) => parteDoEfeito(prop, 'tremor')))
        if (forca > 0) tremer(tela, false, TREMOR.px.map((px) => px * forca), TREMOR.duracaoMs)
      }
      return deles.length > 0
    },
  }
}
