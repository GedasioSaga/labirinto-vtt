import { ITENS_NO_CONTEUDO_MAX, lerItemNoConteudo } from '../../lib/conteudoDoObjeto'
import type { ColheitaDoObjeto, ColheitaFeita, ItemDaColheita, Prop } from '../../types/mapa/objetos'

/**
 * A LISTA DO QUE SE COLHE, como vem do disco (ideia 5 do dono, 25/12/2026): torto cai campo a campo, e a lista fica. A
 * regra que esta versão não conhece vira a mais fechada (uma vez só, do grupo): nunca dá mais do que o mestre quis.
 */

/** Uma conta por jogadora, e a do grupo: folga de sobra, e arquivo adulterado não vira uma lista sem fim. */
const FEITAS_MAX = 64
const ID_MAX = 200
const NOME_MAX = 64

type Bruto = Record<string, unknown>
const isRecord = (valor: unknown): valor is Bruto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const textoAte = (valor: unknown, max: number): string | null => (typeof valor === 'string' && valor !== '' && valor.length <= max ? valor : null)
const inteiroDe1 = (valor: unknown): number | null => (typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 1 ? valor : null)

/** Sem id repetido: o registro do que saiu é por ele. */
function lerLinhas(valor: unknown): ItemDaColheita[] {
  if (!Array.isArray(valor)) return []
  const linhas = new Map<string, ItemDaColheita>()
  for (const bruta of valor) {
    const id = isRecord(bruta) ? textoAte(bruta.id, ID_MAX) : null
    const item = lerItemNoConteudo(bruta)
    if (id !== null && item !== null && !linhas.has(id)) linhas.set(id, { id, ...item, ...(bruta.desconhecido === true ? { desconhecido: true as const } : {}) })
  }
  return [...linhas.values()].slice(0, ITENS_NO_CONTEUDO_MAX)
}

function lerFeita(bruta: unknown): ColheitaFeita | null {
  if (!isRecord(bruta) || !Array.isArray(bruta.levou)) return null
  const [de, dia, sorteado] = [textoAte(bruta.de, ID_MAX), inteiroDe1(bruta.dia), textoAte(bruta.sorteado, ID_MAX)]
  if (de === null || dia === null) return null
  const levou = bruta.levou.flatMap((um: unknown) => {
    const [id, quantidade] = isRecord(um) ? [textoAte(um.id, ID_MAX), inteiroDe1(um.quantidade)] : [null, null]
    return id === null || quantidade === null ? [] : [{ id, quantidade }]
  })
  return { de, quem: typeof bruta.quem === 'string' ? bruta.quem.slice(0, NOME_MAX) : '', dia, levou, ...(sorteado === null ? {} : { sorteado }) }
}

function lerColheita(valor: unknown): ColheitaDoObjeto | undefined {
  if (!isRecord(valor)) return undefined
  const feitas = Array.isArray(valor.feitas) ? valor.feitas.flatMap((bruta: unknown) => lerFeita(bruta) ?? []).slice(0, FEITAS_MAX) : []
  return {
    itens: lerLinhas(valor.itens),
    vezes: valor.vezes === 'dia' || valor.vezes === 'sempre' ? valor.vezes : 'uma',
    para: valor.para === 'jogador' ? 'jogador' : 'grupo',
    sai: valor.sai === 'sorteado' ? 'sorteado' : 'tudo',
    ...(valor.desligada === true ? { desligada: true as const } : {}),
    ...(feitas.length > 0 ? { feitas } : {}),
  }
}

/** O objeto do arquivo: a lista lida, e o campo de fio (`colheNaTela`) fora. O mesmo objeto quando não tem nenhum dos dois. */
export function lerColheitaDoArquivo(prop: Prop): Prop {
  if (!('colheita' in prop) && !('colheNaTela' in prop)) return prop
  const { colheita: bruta, colheNaTela: _doFio, ...resto } = prop
  const colheita = lerColheita(bruta)
  return colheita === undefined ? resto : { ...resto, colheita }
}
