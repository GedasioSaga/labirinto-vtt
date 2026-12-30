/** A MURALHA QUE CHEGA NA ÁGUA (P46): ela desce a encosta e acaba com um pé no mar, ou acompanha a beira da ilha. Pura. */
import { curto, enxugar, type Ponto } from '../contas'
import type { CampoDoMar } from './campo'
import { pedacoDaLinha, pelaMargem, trechosNaAgua } from './margem'

/** `torre` = cada pedaço em terra acaba dentro da água; `beira` = os pedaços se emendam pela margem. */
export type MuroNaAgua = 'torre' | 'beira'

/** Quanto o muro entra na água. */
const PE_NA_AGUA = 2.5
/** Do meio do muro que acompanha a beira até a água, além da metade dele. */
const LONGE_DA_BEIRA = 1.4
const MENOR_PEDACO = 4

const curtos = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]): Ponto => [curto(x), curto(y)])

/** Os traços que o muro ocupa de verdade. O que dá a volta repete a primeira quina no fim; em terra seca volta como veio. */
export function murosEmTerra(campo: CampoDoMar, traco: readonly Ponto[], largura: number, naAgua: MuroNaAgua): (readonly Ponto[])[] {
  let linha = traco
  let molhados = trechosNaAgua(campo, linha, { fundo: 0.4, emenda: 4, menor: 3 })
  if (molhados.length === 0) return [traco]
  const [primeiro, ultimo] = [traco[0], traco[traco.length - 1]]
  const fechada = primeiro[0] === ultimo[0] && primeiro[1] === ultimo[1]
  if (fechada) {
    // A volta recomeça de dentro da água: assim nenhum pedaço de terra fica partido no começo do traço.
    const meio = (molhados[0].s0 + molhados[0].s1) / 2
    linha = [...pedacoDaLinha(linha, meio, molhados[0].total), ...pedacoDaLinha(linha, 0, meio).slice(1)]
    molhados = trechosNaAgua(campo, linha, { fundo: 0.4, emenda: 4, menor: 1 })
  }
  const total = molhados.length === 0 ? 0 : molhados[0].total
  const secos: (readonly [number, number])[] = []
  let ate = 0
  for (const t of [...molhados, { s0: total, s1: total }]) {
    if (t.s0 - ate > MENOR_PEDACO) secos.push([ate, t.s0])
    ate = t.s1
  }
  if (secos.length === 0) return []
  if (naAgua === 'torre') return secos.map(([s0, s1]) => curtos(pedacoDaLinha(linha, Math.max(0, s0 - PE_NA_AGUA), Math.min(total, s1 + PE_NA_AGUA))))
  const pedacos = secos.map(([s0, s1]) => pedacoDaLinha(linha, s0, s1))
  const emendados = pedacos.flatMap((p, i): Ponto[] => {
    const proximo = pedacos[i + 1] ?? (fechada ? pedacos[0] : undefined)
    const margem = proximo === undefined ? null : pelaMargem(campo, p[p.length - 1], proximo[0], -(largura / 2 + LONGE_DA_BEIRA))
    return [...p, ...(margem === null ? [] : enxugar(margem, 1))]
  })
  const inteiro = curtos(enxugar(emendados, 0.3))
  return [fechada ? [...inteiro, inteiro[0]] : inteiro]
}
