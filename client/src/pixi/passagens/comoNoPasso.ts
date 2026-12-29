import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { parDaPassagem } from '../../regras/abreEFecha/estado'
import { ehPlaca } from '../../regras/placa/estado'
import type { Prop } from '../../types/map'

/** O objeto como o desenho de todos o pinta enquanto a folha dele anda num nó por cima (`passagensAndando.ts`): sem ela. */
export function comoNoPasso<P extends Partial<Pick<Prop, 'mobilia' | 'mobiliaVersao'>>>(prop: P): P & { readonly semFolha?: true } {
  // A placa de pressão sai inteira, já no estado novo: a de antes some por cima dela enquanto afunda.
  if (ehPlaca(prop)) return { ...prop, semFolha: undefined }
  // A parte parada é a mesma nas duas versões do feitio: pedida sempre pela aberta, é uma imagem só no cache.
  const aberta = prop.mobilia === undefined ? undefined : normalizarVersaoDoMovel(prop.mobilia, parDaPassagem(prop)?.aberta)
  return { ...prop, mobiliaVersao: aberta, semFolha: true }
}
