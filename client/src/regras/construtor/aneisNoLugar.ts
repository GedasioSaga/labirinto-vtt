/**
 * AS ILHAS TROCAM DE ORDEM quando a costa muda: o mapa guarda só os anéis, um depois do outro. Ao reler, cada terra continua a de antes que
 * ocupa o lugar dela: o nome e a tranca de uma ilha não passam para outra. Puro.
 */
import { comprimento, dentroDoContorno } from '../cidade/contas'
import { ehTerra, pontoDeDentro } from './costa'
import type { EloDaCidade } from './deHoje'
import type { AguaDaCidade } from './tipos'

type Aguas = EloDaCidade['aguas']
/** Fora de qualquer anel que um mapa tenha: a terra nova não casa com nenhuma de antes. */
const SEM_PAR = 1_000_000

/** `lidas` com o anel que cada uma tinha antes: é pelo par água e anel que os números voltam. */
export function aneisNoLugar(lidas: Aguas, agora: readonly AguaDaCidade[], eramNoMapa: Aguas, eram: readonly AguaDaCidade[]): Aguas {
  const comAnel = (elo: Aguas, lista: readonly AguaDaCidade[]): { readonly a: AguaDaCidade; readonly agua: string; readonly anel: number }[] => lista.flatMap((a) => {
    const em = elo.get(a.id)
    return em?.anel === undefined || a.p.length < 3 ? [] : [{ a, agua: em.agua, anel: em.anel }]
  })
  const [novas, velhas] = [comAnel(lidas, agora), comAnel(eramNoMapa, eram)]
  const pares = novas.flatMap((nova) => velhas.flatMap((velha) => {
    if (nova.agua !== velha.agua || ehTerra(nova.a) !== ehTerra(velha.a)) return []
    const [de, para] = [pontoDeDentro(velha.a), pontoDeDentro(nova.a)]
    return dentroDoContorno(nova.a.p, ...de) || dentroDoContorno(velha.a.p, ...para) ? [{ nova, velha, d: comprimento(para[0] - de[0], para[1] - de[1]) }] : []
  })).sort((a, b) => a.d - b.d)
  const [anelDe, usadas] = [new Map<number, number>(), new Set<number>()]
  const casar = (nova: number, velha: { readonly a: AguaDaCidade; readonly anel: number }): void => {
    anelDe.set(nova, velha.anel)
    usadas.add(velha.a.id)
  }
  for (const { nova, velha } of pares) if (!anelDe.has(nova.a.id) && !usadas.has(velha.a.id)) casar(nova.a.id, velha)
  // Sobrou uma de cada lado: é a ilha que ele levou para longe.
  const [semPar, semDona] = [novas.filter(({ a }) => !anelDe.has(a.id)), velhas.filter(({ a }) => !usadas.has(a.id))]
  if (semPar.length === 1 && semDona.length === 1 && semPar[0].agua === semDona[0].agua && ehTerra(semPar[0].a) === ehTerra(semDona[0].a)) casar(semPar[0].a.id, semDona[0])
  return new Map([...lidas].map(([id, em]) => [id, em.anel === undefined ? em : { agua: em.agua, anel: anelDe.get(id) ?? SEM_PAR + em.anel }]))
}
