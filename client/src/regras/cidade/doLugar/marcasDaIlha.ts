/**
 * AS MARCAS DA ILHA (P78): a ilha que anda ou gira leva as marcas das células dela. As plantas do lugar nascem de novo onde ela para, e a
 * clareira que o mestre abriu continua aberta. A ilha que sai do mapa leva as suas embora. Pura.
 */
import type { TiradoDaCidade } from '../../../types/mapa/tiradoDaCidade'
import { CELULAS, celulaEm, LADO_DO_BLOCO, lerBloco, lerBlocos, lugarDoBloco } from '../../caverna/malha'
import { caixaDosPontos, type Ponto } from '../contas'
import { GRUPOS_DO_LUGAR } from './grupos'
import { celulasDoGesto, FICA, marcar, SEGUE, TIRADA, type CodigoDoLugar } from './marcas'

const CODIGOS: readonly CodigoDoLugar[] = [TIRADA, FICA]

interface Marcada {
  readonly em: Ponto
  readonly codigo: number
}
/** Para onde foi um ponto da ilha, e de onde ele veio. */
export interface IdaEVolta {
  readonly leva: (p: Ponto) => Ponto
  readonly traz: (p: Ponto) => Ponto
}

/** `dela` = o ponto é da ilha, onde ela estava. `passo` nulo = ela saiu do mapa. */
export function marcasComAIlha(tirado: TiradoDaCidade, dela: (x: number, y: number) => boolean, passo: IdaEVolta | null): TiradoDaCidade | undefined {
  let depois: TiradoDaCidade | undefined = tirado
  for (const grupo of GRUPOS_DO_LUGAR) {
    const blocos = tirado[grupo] ?? []
    const marcadas = blocos.flatMap((bloco): readonly Marcada[] => {
      const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
      return Array.from(lerBloco(bloco) ?? []).flatMap((codigo, q): readonly Marcada[] => {
        const em: Ponto = [(coluna * LADO_DO_BLOCO + (q % LADO_DO_BLOCO) + 0.5) / CELULAS, (linha * LADO_DO_BLOCO + Math.floor(q / LADO_DO_BLOCO) + 0.5) / CELULAS]
        return codigo !== SEGUE && dela(...em) ? [{ em, codigo }] : []
      })
    })
    if (marcadas.length === 0) continue
    depois = marcar(depois, celulasDoGesto(null, marcadas.map(({ em }) => em)), [grupo], SEGUE)
    if (passo === null) continue
    const lidos = lerBlocos(blocos, SEGUE)
    for (const codigo of CODIGOS) {
      const foram = marcadas.filter((m) => m.codigo === codigo).map(({ em }) => passo.leva(em))
      if (foram.length === 0) continue
      // Cada célula do lugar novo pergunta de onde veio: nem o giro abre furo na clareira, nem ela cresce a cada passo.
      const dentro = (x: number, y: number): boolean => {
        const [u, v] = passo.traz([x, y])
        return celulaEm(lidos, Math.floor(u * CELULAS), Math.floor(v * CELULAS)) === codigo && dela(u, v)
      }
      depois = marcar(depois, celulasDoGesto({ caixa: caixaDosPontos(foram, 1), dentro }), [grupo], codigo)
    }
  }
  return depois
}
