/**
 * O PINCEL DE PLANTAS E PEDRAS: tira e põe, quadrado por quadrado, por cima do que nasce sozinho. O que ele fez mora no lugar do mapa, e por isso
 * não volta quando a montanha é refeita; e vai junto quando a forma embaixo dele anda, gira ou estica. Se nada mudou, volta o mesmo objeto. Puro.
 */
import type { ManchaDeCelulas, PlantasDaMao } from '../../../types/mapa/relevo'
import { comprimento, type Ponto } from '../../cidade/contas'
import { celula, colunaDe, gravarMancha, lerMancha, linhaDe } from '../celulas'
import { lugarDoEnfeite, sorteDoEnfeite } from '../lugarDosEnfeites'
import type { PlantaDoRelevo } from '../plantas'
import { PLANTAS } from '../plantasNaMalha'

/** De quantos em quantos quadrados o pincel grande planta: um por quadrado fecharia tudo numa mancha só. Até dois quadrados ele põe exatamente ali. */
const NO_PINCEL_GRANDE = 0.3
export const PINCEL_CERTO = 2

type Faz = keyof PlantasDaMao
export type Quadrados = ReadonlySet<number>

const daMancha = (mancha: ManchaDeCelulas | undefined): Set<number> => new Set(mancha === undefined ? [] : lerMancha(mancha) ?? [])

/** Troca as manchas pelas que `conta` devolve; a que ficou vazia sai, e as que não mudaram são as de antes. */
function trocarAsManchas(antes: PlantasDaMao | undefined, conta: (faz: Faz, planta: PlantaDoRelevo, tem: Set<number>) => Quadrados): PlantasDaMao | undefined {
  const nova: PlantasDaMao = {}
  let mudou = false
  for (const faz of ['poe', 'tira'] as const) { // `as const`: os nomes são os das duas listas
    const manchas: NonNullable<PlantasDaMao[Faz]> = {}
    for (const planta of PLANTAS) {
      const mancha = antes?.[faz]?.[planta]
      const tinha = daMancha(mancha)
      const tem = conta(faz, planta, new Set(tinha))
      if (tem.size === tinha.size && [...tem].every((q) => tinha.has(q))) {
        if (mancha !== undefined) manchas[planta] = mancha
        continue
      }
      mudou = true
      const gravada = gravarMancha(tem)
      if (gravada !== null) manchas[planta] = gravada
    }
    if (Object.keys(manchas).length > 0) nova[faz] = manchas
  }
  if (!mudou) return antes
  return Object.keys(nova).length === 0 ? undefined : nova
}

/** Os quadrados em que o pincel pega: aqueles em que a planta nasce debaixo dele, e sempre o que está bem no meio da mão. */
export function quadradosDoPincel(traco: readonly Ponto[], tamanho: number): Set<number> {
  const raio = tamanho / 2
  const o = new Set<number>()
  traco.forEach((b, n) => {
    const a = traco[Math.max(0, n - 1)]
    const passos = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) * 2))
    for (let k = n === 0 ? passos : 1; k <= passos; k += 1) {
      const [x, y] = [a[0] + ((b[0] - a[0]) * k) / passos, a[1] + ((b[1] - a[1]) * k) / passos]
      if (x >= 0 && y >= 0) o.add(celula(Math.floor(x), Math.floor(y)))
      for (let j = Math.max(0, Math.floor(y - raio)); j <= y + raio; j += 1) {
        for (let i = Math.max(0, Math.floor(x - raio)); i <= x + raio; i += 1) {
          const [px, py] = lugarDoEnfeite(i, j)
          if (comprimento(px - x, py - y) <= raio) o.add(celula(i, j))
        }
      }
    }
  })
  return o
}

export function tirarPlantas(antes: PlantasDaMao | undefined, onde: Quadrados, quais: readonly PlantaDoRelevo[]): PlantasDaMao | undefined {
  return trocarAsManchas(antes, (faz, planta, tem) => {
    if (!quais.includes(planta)) return tem
    for (const q of onde) {
      if (faz === 'tira') tem.add(q)
      else tem.delete(q)
    }
    return tem
  })
}

/** Sem as que o pincel pôs nestes quadrados. O que nasce sozinho ali não muda: disso cuidam as réguas da forma. */
export const tirarPostas = (antes: PlantasDaMao | undefined, onde: Quadrados): PlantasDaMao | undefined =>
  trocarAsManchas(antes, (faz, _planta, tem) => (faz === 'tira' ? tem : new Set([...tem].filter((q) => !onde.has(q)))))

/** Dos quadrados debaixo do pincel, os que ganham planta. `cabe` = nada a impede de nascer ali. */
export const ondePlantar = (onde: Quadrados, tamanho: number, cabe: (i: number, j: number) => boolean): number[] =>
  [...onde].filter((q) => cabe(colunaDe(q), linhaDe(q)) && (tamanho <= PINCEL_CERTO || sorteDoEnfeite(colunaDe(q), linhaDe(q), 8) <= NO_PINCEL_GRANDE))

/** O lugar aceita uma só: com mais de um tipo na mão, o sorteio dele escolhe. */
export function porPlantas(antes: PlantasDaMao | undefined, onde: Quadrados, quais: readonly PlantaDoRelevo[], tamanho: number, cabe: (i: number, j: number) => boolean): PlantasDaMao | undefined {
  const em = new Map(ondePlantar(onde, tamanho, cabe).map((q) => [q, quais[Math.floor(sorteDoEnfeite(colunaDe(q), linhaDe(q), 9) * quais.length)]]))
  return trocarAsManchas(antes, (faz, planta, tem) => {
    for (const [q, qual] of em) {
      if (faz === 'poe' && planta === qual) tem.add(q)
      else if (faz === 'poe' || planta === qual) tem.delete(q)
    }
    return tem
  })
}

/** Quanto se divide o quadrado para o que foi tirado continuar tirado depois de esticado. */
const PARTES = 4

/**
 * O que a mão fez em cima da forma vai com ela: `sobre` diz se o ponto é dela, e `leva`, para onde ele vai. `copia` = o de antes também fica.
 * O que foi posto continua sendo um só; o que foi tirado cobre a área inteira para onde foi.
 */
export function levarAsPlantas(antes: PlantasDaMao | undefined, sobre: (x: number, y: number) => boolean, leva: (p: Ponto) => Ponto, copia = false): PlantasDaMao | undefined {
  if (antes === undefined) return undefined
  return trocarAsManchas(antes, (faz, _planta, tem) => {
    const vao = [...tem].filter((q) => sobre(colunaDe(q) + 0.5, linhaDe(q) + 0.5))
    if (!copia) for (const q of vao) tem.delete(q)
    const n = faz === 'poe' ? 1 : PARTES
    for (const q of vao) {
      for (let k = 0; k < n * n; k += 1) {
        const [x, y] = leva([colunaDe(q) + ((k % n) + 0.5) / n, linhaDe(q) + (Math.floor(k / n) + 0.5) / n])
        if (x >= 0 && y >= 0) tem.add(celula(Math.floor(x), Math.floor(y)))
      }
    }
    return tem
  })
}
