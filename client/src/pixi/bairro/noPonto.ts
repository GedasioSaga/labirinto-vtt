/** O QUE ESTÁ DEBAIXO DO PONTEIRO na cidade: o moinho, a casa, a muralha, a peça da praça, a rua ou, no vão entre elas, a ilha inteira; no continente, o bairro. */
import { aguaNoPonto } from '../../lib/agua/forma'
import { camadaOcultaDoMestre } from '../../lib/camadas/trava'
import { pisoDe } from '../../lib/pisos'
import { casaAbertaNoPonto } from '../../regras/cidade/abertas'
import { ehDaPraca } from '../../regras/cidade/becos'
import { comprimento, dentroDoContorno, distanciaDaLinha } from '../../regras/cidade/contas'
import { obraNoPonto } from '../../regras/cidade/imperio/obstaculos'
import { pontoDaIlha } from '../../regras/cidade/mar/ilhas/noMapa'
import { N, PORTAO, TORRE, cantosDoLugar, casaNoPonto, lugarDaPeca } from '../../regras/cidade/modelos'
import { moinhoNoLugar, type Moinho } from '../../regras/cidade/moinho'
import { pecaNoPonto, quemFicaNaPraca, type PecaNoMapa } from '../../regras/cidade/pecasDaPraca'
import { portoesDePe } from '../../regras/cidade/portoes'
import { ruasDaTela } from '../../regras/cidade/ruas'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import { chaoLimpoDaFesta } from '../../regras/populacao/enfeites/chaoLimpo'
import type { EscolhidoNaCidade } from '../../stores/ferramentaDoBairro'
import type { Agua, MapData, RegionPoint } from '../../types/map'
import type { CasaLeve, PecaDoMuro } from '../../types/mapa/cidade'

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

/** A rua neste ponto; onde duas se cruzam, a de cima. A praça está por cima delas e não é rua: o clique nela pega o bairro. */
function ruaNoPonto(map: MapData, x: number, y: number): RuaDaCena | null {
  if (camadaOcultaDoMestre(map, 'terreno') !== null) return null
  if (map.cidade?.bairros.some(({ praca }) => praca !== undefined && comprimento(praca.x - x, praca.y - y) <= praca.raio) === true) return null
  const ruas = ruasDaTela(map).filter(({ rua }) => !ehDaPraca(rua))
  for (let i = ruas.length - 1; i >= 0; i -= 1) {
    const { rua, caixa } = ruas[i]
    if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) continue
    if (distanciaDaLinha(rua.linha, x, y) <= rua.largura / 2) return rua
  }
  return null
}

const naPeca = (peca: PecaDoMuro, x: number, y: number): boolean =>
  peca[0] === TORRE ? comprimento(peca[1] - x, peca[2] - y) <= peca[4] / 2 : dentroDoContorno(cantosDoLugar(lugarDaPeca(peca)), x, y)

/** A muralha neste ponto e, no vão da rua, a porta que está nele. A torre do lado ganha do vão. */
export function muralhaNoPonto(map: MapData, p: RegionPoint): { readonly id: number; readonly portao: string | null } | null {
  const { cidade } = map
  if (cidade?.muralhas === undefined || camadaOcultaDoMestre(map, 'telhados') !== null) return null
  const [x, y] = [p.x / cidade.grade, p.y / cidade.grade]
  for (const { id, pecas } of cidade.muralhas) {
    const aqui = pecas.filter((peca) => naPeca(peca, x, y))
    if (aqui.length === 0) continue
    const vao = aqui.every(([tipo]) => tipo !== TORRE) ? aqui.find(([tipo]) => tipo === PORTAO) : undefined
    const portao = vao === undefined ? undefined : [...portoesDePe(map).values()].find((a) => a.x === vao[1] && a.y === vao[2])
    return { id, portao: portao?.parede.id ?? null }
  }
  return null
}

/** O monumento que a Selecionar pega aqui. O que o mestre pôs dentro dele, a porta e a sala vêm antes. */
export function monumentoNaSeta(map: MapData, p: RegionPoint): number | null {
  if (map.cidade?.monumentos === undefined || camadaOcultaDoMestre(map, 'telhados') !== null) return null
  const grade = gradeDaCidade(map)
  const obra = obraNoPonto(map.cidade, p.x / grade, p.y / grade)
  if (obra?.tipo !== 'monumento') return null
  const perto = (q: RegionPoint, folga: number): boolean => comprimento(q.x - p.x, q.y - p.y) <= folga * map.grid
  const doMestre = map.props.some((o) => perto(o, Math.max(o.width, o.height) / map.grid / 2 + 0.2)) || [...map.lights, ...map.pins].some((o) => perto(o, 1))
    || map.walls.some((w) => distanciaDaLinha([[w.x1, w.y1], [w.x2, w.y2]], p.x, p.y) <= 0.6 * map.grid) || map.regions.some((r) => dentroDoContorno(r.points.map((q) => [q.x, q.y] as const), p.x, p.y)) // as const: o par de cada canto
  return doMestre ? null : obra.id
}

/** O rio ou o lago que a Selecionar pega aqui. O mar não: o clique nele larga a escolha, como no chão vazio. */
export function aguaNaSeta(map: MapData, p: RegionPoint): Agua | null {
  if (map.cidade === undefined || map.aguas === undefined || camadaOcultaDoMestre(map, 'chao') !== null) return null
  const agua = aguaNoPonto(map.aguas.filter((a) => pisoDe(a) === 0), map.grid, p.x, p.y)
  return agua === null || agua.tipo === 'mar' ? null : agua
}

/** A peça pintada na praça neste ponto: o chafariz, a barraca, o banco. A que a festa tirou do lugar não está lá para clicar. */
export function pecaDaPracaNoPonto(map: MapData, p: RegionPoint): PecaNoMapa | null {
  if (map.cidade === undefined || camadaOcultaDoMestre(map, 'telhados') !== null) return null
  return pecaNoPonto(map, p.x / map.cidade.grade, p.y / map.cidade.grade, quemFicaNaPraca(chaoLimpoDaFesta(map)))
}

/** O moinho neste ponto. Ele passa por cima da casa, da rua e do muro, e por isso ganha de todos. */
export function moinhoNoPonto(map: MapData, p: RegionPoint): Moinho | null {
  const { cidade } = map
  return cidade === undefined || camadaOcultaDoMestre(map, 'telhados') !== null ? null : moinhoNoLugar(cidade, p.x / cidade.grade, p.y / cidade.grade)
}

export function noPonto(map: MapData, p: RegionPoint): EscolhidoNaCidade | null {
  const grade = gradeDaCidade(map)
  const [x, y] = [p.x / grade, p.y / grade]
  const moinho = moinhoNoPonto(map, p)
  if (moinho !== null) return { tipo: 'moinho', id: moinho.id }
  const casa = casaDaCidadeNoPonto(map, p)
  if (casa !== null) return { tipo: 'casa', n: casa[N] }
  // O monumento passa por cima da rua e do muro. O aqueduto não tem cartão.
  const obra = map.cidade === undefined ? null : obraNoPonto(map.cidade, x, y)
  if (obra?.tipo === 'monumento') return { tipo: 'monumento', id: obra.id }
  const muralha = muralhaNoPonto(map, p)
  if (muralha !== null) return { tipo: 'muralha', id: muralha.id }
  const peca = pecaDaPracaNoPonto(map, p)
  if (peca !== null) return { tipo: 'peca', bairro: peca.bairro, qual: peca.qual }
  const rua = ruaNoPonto(map, x, y)
  if (rua !== null) return { tipo: 'rua', id: rua.id }
  // O bairro de cima é o último contornado.
  const bairro = [...(map.cidade?.bairros ?? [])].reverse().find((b) => dentroDoContorno(b.contorno, x, y))
  const ilha = pontoDaIlha(map, [x, y])
  if (ilha !== null) return { tipo: 'ilha', x: ilha[0], y: ilha[1], ...(bairro === undefined ? {} : { bairro: bairro.id }) }
  return bairro === undefined ? null : { tipo: 'bairro', id: bairro.id }
}
