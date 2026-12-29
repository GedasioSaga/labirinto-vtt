/**
 * O QUINTAL DEPOIS DE UM GESTO DA RUA (P31). O pátio nasce por escolha em cadeia: um que some num canto muda os do outro
 * lado do bairro. Então o bloco que o gesto não toca fica como era, byte a byte, e o que nasceu na zona dele só não pode
 * bater no que ficou do outro lado da divisa. Puro.
 */
import type { BlocoDoQuintal } from '../../types/mapa/cidade'
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from './blocoDoQuintal'
import { caixasSeTocam, comprimento, type Caixa } from './contas'

/** Folga entre um pátio e a copa de fora dele, em casas. */
const FOLGA_DO_PATIO = 1.5

export function blocosDepoisDoGesto(antes: readonly BlocoDoQuintal[], agora: readonly BlocoDoQuintal[], mexida: Caixa | undefined): readonly BlocoDoQuintal[] {
  const velhos = new Map(antes.map((b) => [b.id, b]))
  const iguais = agora.map((b) => {
    const velho = velhos.get(b.id)
    return velho !== undefined && velho.p === b.p ? velho : b
  })
  if (mexida === undefined) return iguais
  const naZona = (b: BlocoDoQuintal): boolean => tocaNaCaixa(b.id, mexida)
  const deFora = antes.filter((b) => !naZona(b))
  // Só quem mudaria longe do gesto pode discordar do que nasceu na zona; o resto já combina.
  const novos = new Map(iguais.map((b) => [b.id, b]))
  const discordam = deFora.filter((b) => novos.get(b.id) !== b)
  const deDentro = iguais.filter(naZona)
  return naOrdem([...deFora, ...(discordam.length === 0 ? deDentro : deDentro.map((b) => semBater(b, discordam)))])
}

function tocaNaCaixa(id: string, caixa: Caixa): boolean {
  const lugar = lugarDoBloco(id)
  if (lugar === null) return true
  const [x, y] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  return caixasSeTocam([x, y, x + LADO_DO_BLOCO, y + LADO_DO_BLOCO], caixa)
}

const raioDoPatio = (p: PecaDoQuintal): number => (p.tipo === 'patio' ? p.raio : 0)

/** O bloco da zona sem o que pisa num pátio que ficou, e sem o pátio que pisa no que ficou. */
function semBater(bloco: BlocoDoQuintal, deFora: readonly BlocoDoQuintal[]): BlocoDoQuintal {
  const pecas = lerBlocoDoQuintal(bloco)
  const ficaram = deFora.filter((b) => vizinhos(b.id, bloco.id)).flatMap(lerBlocoDoQuintal)
  const cabem = pecas.filter((p) => ficaram.every((f) => {
    const raio = Math.max(raioDoPatio(p), raioDoPatio(f))
    return raio === 0 || comprimento(p.x - f.x, p.y - f.y) > raio + FOLGA_DO_PATIO
  }))
  return cabem.length === pecas.length ? bloco : blocoCom(bloco.id, cabem)
}

function vizinhos(a: string, b: string): boolean {
  const [p, q] = [lugarDoBloco(a), lugarDoBloco(b)]
  return p !== null && q !== null && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1
}

/** A ordem do lugar, como `gravarQuintal`: a ordem em que nasceram não pode contar nada. */
function naOrdem(blocos: readonly BlocoDoQuintal[]): BlocoDoQuintal[] {
  const lugar = (b: BlocoDoQuintal): readonly [number, number] => lugarDoBloco(b.id) ?? [0, 0]
  return [...blocos].sort((a, b) => lugar(a)[1] - lugar(b)[1] || lugar(a)[0] - lugar(b)[0])
}
