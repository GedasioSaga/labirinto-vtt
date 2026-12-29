/** O QUE ESTÁ DEBAIXO DO PONTEIRO na cidade: a casa, a rua ou, no vão entre elas, o bairro. */
import { camadaOcultaDoMestre } from '../../lib/camadas/trava'
import { pisoDe } from '../../lib/pisos'
import { casaAbertaNoPonto } from '../../regras/cidade/abertas'
import { dentroDoContorno, distanciaDaLinha } from '../../regras/cidade/contas'
import { N, casaNoPonto } from '../../regras/cidade/modelos'
import { ruasDaTela } from '../../regras/cidade/ruas'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import type { EscolhidoNaCidade } from '../../stores/ferramentaDoBairro'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'

export const gradeDaCidade = (map: MapData): number => map.cidade?.grade ?? map.grid

/** O telhado neste ponto, o da casa aberta que o mestre cobriu de novo inclusive. A camada que ele escondeu não tem casa para clicar. */
export function telhadoNoPonto(map: MapData, p: RegionPoint): CasaLeve | null {
  const { cidade } = map
  if (cidade === undefined || camadaOcultaDoMestre(map, 'telhados') !== null) return null
  const [x, y] = [p.x / cidade.grade, p.y / cidade.grade]
  const coberta = casaAbertaNoPonto(map, x, y)
  return casaNoPonto(cidade.casas, x, y) ?? (coberta?.telhado === 'fechado' ? coberta.c : null)
}

/** Uma ficha do térreo cobre este ponto? No editor ela fica por cima dos telhados, e o clique é dela. */
export const fichaNoPonto = (map: MapData, p: RegionPoint): boolean =>
  camadaOcultaDoMestre(map, 'tokens') === null && map.tokens.some((t) => pisoDe(t) === 0 && Math.hypot(t.x - p.x, t.y - p.y) <= (t.size * map.grid) / 2)

/** A casa neste ponto, fechada ou aberta. */
export function casaDaCidadeNoPonto(map: MapData, p: RegionPoint): CasaLeve | null {
  const grade = gradeDaCidade(map)
  return telhadoNoPonto(map, p) ?? casaAbertaNoPonto(map, p.x / grade, p.y / grade)?.c ?? null
}

/** A rua neste ponto; onde duas se cruzam, a de cima. */
function ruaNoPonto(map: MapData, x: number, y: number): RuaDaCena | null {
  if (camadaOcultaDoMestre(map, 'terreno') !== null) return null
  const ruas = ruasDaTela(map)
  for (let i = ruas.length - 1; i >= 0; i -= 1) {
    const { rua, caixa } = ruas[i]
    if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) continue
    if (distanciaDaLinha(rua.linha, x, y) <= rua.largura / 2) return rua
  }
  return null
}

export function noPonto(map: MapData, p: RegionPoint): EscolhidoNaCidade | null {
  const grade = gradeDaCidade(map)
  const [x, y] = [p.x / grade, p.y / grade]
  const casa = casaDaCidadeNoPonto(map, p)
  if (casa !== null) return { tipo: 'casa', n: casa[N] }
  const rua = ruaNoPonto(map, x, y)
  if (rua !== null) return { tipo: 'rua', id: rua.id }
  // O bairro de cima é o último contornado.
  const bairro = [...(map.cidade?.bairros ?? [])].reverse().find((b) => dentroDoContorno(b.contorno, x, y))
  return bairro === undefined ? null : { tipo: 'bairro', id: bairro.id }
}
