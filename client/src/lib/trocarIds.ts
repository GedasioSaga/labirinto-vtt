/** Id nenhum é maior que isto: a foto embutida de uma ficha (centenas de KB) nem é procurada. */
const ID_MAX = 200

/**
 * O valor com cada texto que é EXATAMENTE um id de `troca` trocado pelo par dele, em qualquer fundura, inclusive o que é chave. O que não
 * tem nenhum volta o mesmo objeto; o original nunca muda. O campo que `intacto` aponta passa como veio, com tudo o que há nele. Serve ao
 * que viaja em JSON (`net/apelidosDoVulto.ts`).
 */
export function trocarIds<T>(valor: T, troca: ReadonlyMap<string, string>, intacto: CampoIntacto = () => false): T {
  // as: a forma é a mesma, só os textos que são id mudam.
  return troca.size === 0 ? valor : (trocar(valor, troca, intacto) as T)
}

export type CampoIntacto = (chave: string, valor: unknown) => boolean

function trocar(valor: unknown, troca: ReadonlyMap<string, string>, intacto: CampoIntacto): unknown {
  if (typeof valor === 'string') return valor.length > ID_MAX ? valor : (troca.get(valor) ?? valor)
  if (typeof valor !== 'object' || valor === null) return valor
  if (Array.isArray(valor)) {
    const lista = valor.map((item) => trocar(item, troca, intacto))
    return lista.some((item, i) => item !== valor[i]) ? lista : valor
  }
  let mudou = false
  const campos = Object.entries(valor).map(([chave, item]): [string, unknown] => {
    if (intacto(chave, item)) return [chave, item]
    const [novaChave, novo] = [troca.get(chave) ?? chave, trocar(item, troca, intacto)]
    if (novaChave !== chave || novo !== item) mudou = true
    return [novaChave, novo]
  })
  return mudou ? Object.fromEntries(campos) : valor
}
