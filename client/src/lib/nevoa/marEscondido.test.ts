/** A ilha que a zona oculta esconde só em parte (P46): ou ela fica com a areia dela, ou saem as duas. */
import { expect, it } from 'vitest'
import { cidadeErguida, comIlhas, GRADE as G } from '../../regras/cidade/mar/mar.testkit'
import { dentroDoContorno, type Ponto } from '../../regras/cidade/contas'
import { marSemAsIlhasDe } from './marEscondido'

const pontosDe = (xy: readonly number[]): Ponto[] => xy.flatMap((x, i): Ponto[] => (i % 2 === 0 ? [[x, xy[i + 1]]] : []))

it('com 50%, 60% e 70% de cada ilha na zona, por qualquer lado, nunca sobra areia de ilha que saiu nem sai a de ilha que ficou', () => {
  const faltas: string[] = []
  let sairam = 0
  for (const semente of [1, 2, 3, 7]) {
    const mar = cidadeErguida(comIlhas({}), semente).aguas?.[0]
    if (mar?.ilhas === undefined || mar.bancos === undefined) throw new Error('sem mar')
    const { ilhas, bancos } = mar
    const daIlha = (ilha: readonly number[], areias: readonly number[][]): number => areias.filter((xy) => pontosDe(xy).some(([x, y]) => dentroDoContorno(pontosDe(ilha), x, y))).length
    ilhas.forEach((ilha, qual) => {
      const p = pontosDe(ilha)
      const [xs, ys] = [p.map(([x]) => x), p.map(([, y]) => y)]
      const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      for (const parte of [0.5, 0.6, 0.7]) {
        const [cx, cy] = [x0 + (x1 - x0) * parte, y0 + (y1 - y0) * parte]
        const [dx, dy] = [x1 - (x1 - x0) * parte, y1 - (y1 - y0) * parte]
        const lados: readonly ((q: { x: number; y: number }) => boolean)[] = [(q) => q.x < cx, (q) => q.x > dx, (q) => q.y < cy, (q) => q.y > dy]
        lados.forEach((daqui, lado) => {
          const naZona = (q: { x: number; y: number }): boolean => daqui(q) && q.x > x0 - 6 * G && q.x < x1 + 6 * G && q.y > y0 - 6 * G && q.y < y1 + 6 * G
          const depois = marSemAsIlhasDe(mar, G, naZona)
          if (depois === mar || depois.ilhas?.includes(ilha) === true) return
          sairam += 1
          if (daIlha(ilha, depois.bancos ?? []) > 0) faltas.push(`semente ${semente}, ilha ${qual}, ${parte} do lado ${lado}: a areia ficou`)
          const ficou = depois.ilhas?.find((outra) => !p.some(([x, y]) => dentroDoContorno(pontosDe(outra), x, y)) && daIlha(outra, depois.bancos ?? []) !== daIlha(outra, bancos.filter((xy) => !pontosDe(xy).every(([x, y]) => naZona({ x, y })))))
          if (ficou !== undefined) faltas.push(`semente ${semente}, ilha ${qual}: levou a areia de outra`)
        })
      }
    })
  }
  expect(sairam).toBeGreaterThan(100)
  expect(faltas).toEqual([])
}, 240_000)
