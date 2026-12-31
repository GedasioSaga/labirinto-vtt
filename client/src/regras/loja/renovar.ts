import type { Pin } from '../../types/map'
import type { RegrasDaLoja } from './escolhas'
import type { MexidaNaLoja } from './mexida'

/** Um ano de estoque parado já encheu qualquer prateleira. */
const DIAS_MAX = 366

/**
 * O ESTOQUE QUE RENOVA por dia do calendário: a cada dia que passou, volta uma parte do que saiu, até o costume; o que sobra acima dele também
 * escoa. Aplica-se quando alguém entra ou o mestre abre a loja. O calendário que voltou atrás só acerta a marca. `null` = nada a gravar.
 */
export function mexidaDaRenovacao(pin: Pick<Pin, 'id' | 'loja' | 'vitrine'>, regras: RegrasDaLoja, dia: number): MexidaNaLoja | null {
  if (!regras.renova.liga || pin.vitrine === undefined || pin.vitrine.renovouNoDia === dia) return null
  const marca = pin.vitrine.renovouNoDia
  const dias = marca === undefined ? 0 : Math.min(DIAS_MAX, Math.max(0, dia - marca))
  const estoque = (pin.loja ?? []).flatMap((item) => {
    if (item.estoque === undefined || item.comum === undefined || item.estoque === item.comum) return []
    const passo = Math.max(1, Math.round((item.comum * regras.renova.valor) / 100)) * dias
    const novo = item.estoque < item.comum ? Math.min(item.comum, item.estoque + passo) : Math.max(item.comum, item.estoque - passo)
    return novo === item.estoque ? [] : [{ itemId: item.id, delta: novo - item.estoque }]
  })
  return { pinId: pin.id, estoque, renovouNoDia: dia }
}
