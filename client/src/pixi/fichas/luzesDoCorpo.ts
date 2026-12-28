import { Container, type Graphics } from 'pixi.js'
import { sobeNaTela } from '../../lib/mobilia/vistaTresQuartos'
import type { MapData, Prop } from '../../types/map'
import { criarLuzesQueAndam } from '../luzesQueAndam'
import type { TokensMotion } from './tiposDoRenderer'

/**
 * AS LUZES DO VEÍCULO QUE ANDA (28/12/2026): o giroflex da viatura que virou ficha. São as mesmas luzes do objeto parado
 * (`luzesQueAndam.ts`), num nó logo acima da arte e com o giro dela: na curva a luz vira com o carro, e não chega antes. O relógio
 * é o mesmo dos objetos, e por isso o carro que anda e o estacionado batem juntos. Só ele tem o seu lugar no relógio: entra
 * quando há luz que se mexe e sai quando o nó morre, ainda que quem o destrua seja o invólucro da ficha.
 *
 * Quem tira a ficha da tela sem destruí-la (a da jogadora só some) chama `parar`. Quem fecha o mapa também, e ANTES do
 * `app.destroy`: o Pixi mata o relógio primeiro e o palco depois, e o nó que morresse ainda inscrito estouraria.
 */
export type RelogioDasLuzes = Pick<TokensMotion, 'ticker' | 'reducedMotion' | 'now'>

export interface LuzesDoCorpo {
  readonly no: Container
  /** A luz do objeto como ele está agora; apagada ou sem lâmpada, o nó fica vazio. */
  acender: (objeto: Prop, vistaDosMoveis: MapData['vistaDosMoveis']) => void
  /** Larga o relógio; o próximo `acender` a põe de volta. */
  parar: () => void
}

/** De quanto em quanto tempo se relê "menos movimento": a pessoa pode ligá-lo com o programa aberto. */
const CONFERIR_MOVIMENTO_MS = 1000

/** Sem `movimento` (a página de prova, a exportação) a luz fica acesa e parada. */
export function criarLuzesDoCorpo(acimaDe: Graphics, movimento: RelogioDasLuzes | undefined): LuzesDoCorpo {
  const no = new Container({ label: 'luzes-do-corpo', eventMode: 'none' })
  acimaDe.parent?.addChildAt(no, acimaDe.parent.getChildIndex(acimaDe) + 1)
  // Num veículo só as luzes em contratempo se mexem, e elas não têm atraso por peça.
  const luzes = criarLuzesQueAndam(() => 0)
  const agora = movimento?.now ?? (() => performance.now())
  let noRelogio = false
  let conferidoEm = 0

  function sair(): void {
    if (!noRelogio) return
    noRelogio = false
    movimento?.ticker.remove(passo)
  }

  function passo(): void {
    const t = agora()
    if (Math.abs(t - conferidoEm) >= CONFERIR_MOVIMENTO_MS) {
      conferidoEm = t
      if (movimento?.reducedMotion() !== false) {
        luzes.parar()
        sair()
        return
      }
    }
    if (!luzes.passo(t)) sair()
  }

  no.on('destroyed', () => {
    sair()
    luzes.destruir()
  })

  return {
    no,
    acender(objeto, vistaDosMoveis) {
      const parada = movimento === undefined || movimento.reducedMotion()
      const luz = luzes.colocar({ ...objeto, x: 0, y: 0 }, agora(), parada, sobeNaTela(objeto, vistaDosMoveis))
      if (luz !== null && luz.parent !== no) no.addChild(luz)
      if (parada || !luzes.anda()) {
        sair()
        return
      }
      if (noRelogio) return
      noRelogio = true
      conferidoEm = agora()
      movimento?.ticker.add(passo)
    },
    parar: sair,
  }
}
