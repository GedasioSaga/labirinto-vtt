/**
 * SÓ O BLOCO QUE MUDOU vai no fio (`net/viewPatch.ts`). As duas listas estão sempre na ordem do mapa, e a do remendo também: nem a
 * ordem em que ela andou sai dali.
 */
import { chaveDoBloco, type BlocoNoFio } from './formaDaMemoria'

/** O bloco que saiu da memória (o teto fechou, a névoa reiniciou) vai sem texto. */
const SAIU = ''

const chaveDe = (bloco: BlocoNoFio | undefined): number => (bloco === undefined ? Infinity : chaveDoBloco(bloco[0], bloco[1]))

export function blocosQueMudaram(antes: readonly BlocoNoFio[], agora: readonly BlocoNoFio[]): BlocoNoFio[] {
  const mudaram: BlocoNoFio[] = []
  let [i, j] = [0, 0]
  while (i < antes.length || j < agora.length) {
    const [velho, novo] = [antes[i], agora[j]]
    if (chaveDe(velho) < chaveDe(novo)) {
      mudaram.push([velho[0], velho[1], SAIU])
      i += 1
      continue
    }
    if (chaveDe(velho) === chaveDe(novo)) i += 1
    if (chaveDe(velho) !== chaveDe(novo) || velho[2] !== novo[2]) mudaram.push(novo)
    j += 1
  }
  return mudaram
}

/** A lista com os blocos trocados. O que não mudou segue o mesmo objeto, e nem é lido de novo (`fio.ts`). Quem confere o resultado é `decodeExploration`. */
export function comOsBlocosQueMudaram(antes: readonly BlocoNoFio[], mudaram: readonly BlocoNoFio[]): BlocoNoFio[] {
  const lista: BlocoNoFio[] = []
  let i = 0
  for (const mudou of mudaram) {
    while (i < antes.length && chaveDe(antes[i]) < chaveDe(mudou)) lista.push(antes[i++])
    if (i < antes.length && chaveDe(antes[i]) === chaveDe(mudou)) i += 1
    if (mudou[2] !== SAIU) lista.push(mudou)
  }
  return [...lista, ...antes.slice(i)]
}

/** Quantas letras a lista ocupa no fio, contando o lugar de cada bloco. */
export function tamanhoDosBlocos(blocos: readonly BlocoNoFio[]): number {
  const LUGAR = 12
  return blocos.reduce((total, [, , casas]) => total + casas.length + LUGAR, 0)
}
