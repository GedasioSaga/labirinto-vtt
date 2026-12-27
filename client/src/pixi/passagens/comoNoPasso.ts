import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import type { Prop } from '../../types/map'

/** O objeto como o desenho de todos o pinta enquanto a folha dele anda num nó por cima (`passagensAndando.ts`): sem ela. */
export function comoNoPasso<P extends Partial<Pick<Prop, 'mobilia' | 'mobiliaVersao'>>>(prop: P): P & { readonly semFolha: true } {
  // A parte parada é a mesma nas duas versões: pedida sempre pela aberta, é uma imagem só no cache.
  const aberta = prop.mobilia === undefined ? undefined : normalizarVersaoDoMovel(prop.mobilia, pecaQueAbre(prop.mobilia)?.aberta)
  return { ...prop, mobiliaVersao: aberta, semFolha: true }
}
