/**
 * A CIDADE LEMBRADA DE OUTRA GRADE (01/01/2027). A tela tem um lado de casa da cidade só. Quando o mestre apaga a cidade longe dela e faz
 * outra com casas de outro tamanho, a lembrança segue com a grade em que ela a viu; no dia em que ela vê a nova, o que sobrou da antiga
 * passa para a grade de agora sem sair do lugar. A casa e a peça do fundo têm o tamanho do desenho delas, e é o de agora. Pura.
 */
import { gravarQuintal, lerBlocoDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import type { CorpoEmNumeros } from '../../regras/cidade/imperio/corpos'
import { nomeDaPeca, nomeDoLugar } from '../../regras/cidade/paredes'
import type { CasaVista, ObraDaCapital } from '../../types/mapa/cidade'
import type { PlanMemory } from './tiposDaVista'

/** Duas partes podem ter o mesmo meio: as medidas desempatam, e delas a parte já conta. */
export const nomeDaObra = ([[, x, y, , w, d]]: ObraDaCapital): string => `o${nomeDoLugar(x, y)}.${Math.round(w * 10)}.${Math.round(d * 10)}`

/** `vezes`: quantas casas de agora cabem numa de antes. */
const corpoNaGrade = ([f, x, y, giro, w, d, z0, z1, ...resto]: CorpoEmNumeros, vezes: number): CorpoEmNumeros => [f, x * vezes, y * vezes, giro, w * vezes, d * vezes, z0 * vezes, z1 * vezes, ...resto]

function casaNaGrade({ id: _antigo, c: [x, y, ...resto], m, o, ...mais }: CasaVista, vezes: number): CasaVista {
  const c: CasaVista['c'] = [x * vezes, y * vezes, ...resto]
  if (o !== undefined) {
    const obra = o.map((corpo) => corpoNaGrade(corpo, vezes))
    return { ...mais, id: nomeDaObra(obra), c, o: obra }
  }
  if (m === undefined) return { ...mais, id: nomeDoLugar(c[0], c[1]), c }
  const [tipo, comprimento, largura, ...altura] = m
  return { ...mais, id: nomeDaPeca(c[0], c[1]), c, m: [tipo, comprimento * vezes, largura * vezes, ...altura] }
}

export function lembradaNaGrade({ casas, quintal }: Pick<PlanMemory, 'casas' | 'quintal'>, vezes: number): Pick<PlanMemory, 'casas' | 'quintal'> {
  const pecas = [...(quintal?.values() ?? [])].flatMap(lerBlocoDoQuintal).map((p) => ({ ...p, x: p.x * vezes, y: p.y * vezes }))
  return {
    casas: casas && new Map([...casas.values()].map((casa) => casaNaGrade(casa, vezes)).map((casa) => [casa.id, casa])),
    quintal: quintal && new Map(gravarQuintal(pecas).map((bloco) => [bloco.id, bloco])),
  }
}
