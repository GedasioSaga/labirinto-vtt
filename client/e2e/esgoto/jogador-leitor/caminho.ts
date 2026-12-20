/**
 * O caminho do "andar até": busca em grade SÓ no recorte dela (o que ela já viu e lembra), com a regra de passo do app
 * (`validateTokenMove`, como jogadora), 8 vizinhos, uma casa por passo; mesmo molde de `../busca.ts`, que olha o mapa
 * inteiro e por isso não serve aqui. O arreio anda o caminho passo a passo pelo mestre, que valida cada um de novo.
 */
import { validateTokenMove } from '../../../src/lib/moveValidation'
import type { MapData, Token } from '../../../src/types/map'

/** Até onde (em casas, para cada lado) a busca olha: o recorte de uma ficha cabe nisso. */
const RAIO = 48
const VIZINHOS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Os centros das casas, da seguinte até a casa encostada no alvo (a 1 casa ou menos); null = não há caminho no recorte. */
export function caminhoAte(mapa: MapData, eu: Token, alvo: { x: number; y: number }): { x: number; y: number }[] | null {
  const g = mapa.grid
  const largura = Math.ceil(mapa.width)
  const altura = Math.ceil(mapa.height)
  const ox = Math.floor(eu.x / g)
  const oy = Math.floor(eu.y / g)
  const ax = Math.floor(alvo.x / g)
  const ay = Math.floor(alvo.y / g)
  const sonda: Token = { ...eu }
  const m: MapData = { ...mapa, tokens: [sonda] }
  const dono = { jogadora: [sonda.id] }
  const chave = (x: number, y: number): number => y * largura + x
  const pai = new Map<number, number>([[chave(ox, oy), -1]])
  const fila: number[] = [chave(ox, oy)]
  const encostada = (x: number, y: number): boolean => Math.max(Math.abs(x - ax), Math.abs(y - ay)) <= 1
  let fim = encostada(ox, oy) ? chave(ox, oy) : -1
  for (let i = 0; i < fila.length && fim < 0; i += 1) {
    const x = fila[i] % largura
    const y = Math.floor(fila[i] / largura)
    sonda.x = (x + 0.5) * g
    sonda.y = (y + 0.5) * g
    for (const [vx, vy] of VIZINHOS) {
      const nx = x + vx
      const ny = y + vy
      if (nx < 0 || ny < 0 || nx >= largura || ny >= altura || Math.abs(nx - ox) > RAIO || Math.abs(ny - oy) > RAIO || pai.has(chave(nx, ny))) continue
      const destino = { x: (nx + 0.5) * g, y: (ny + 0.5) * g }
      const r = validateTokenMove(m, { tokenId: sonda.id, playerId: 'jogadora', x: destino.x, y: destino.y }, dono, { occupants: [] })
      if (!r.ok || Math.abs(r.x - destino.x) >= 1 || Math.abs(r.y - destino.y) >= 1) continue
      pai.set(chave(nx, ny), fila[i])
      fila.push(chave(nx, ny))
      if (encostada(nx, ny)) {
        fim = chave(nx, ny)
        break
      }
    }
  }
  if (fim < 0) return null
  const casas: { x: number; y: number }[] = []
  for (let c = fim; c >= 0 && c !== chave(ox, oy); c = pai.get(c) ?? -1) casas.push({ x: ((c % largura) + 0.5) * g, y: (Math.floor(c / largura) + 0.5) * g })
  return casas.reverse()
}
