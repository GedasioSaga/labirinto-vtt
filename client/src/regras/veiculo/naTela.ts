/**
 * O VEÍCULO NA TELA DE QUEM DIRIGE (26/12/2026). O recorte não diz à jogadora quem vai a bordo; para levar o carro na mão junto
 * com a ficha dela, sem esperar o mestre, a tela se vira com o que vê: a marca `aBordo` da própria ficha e quem está sentado em
 * cima do corpo. Pura. O giro é o do mestre (`andarComOCorpo`), com as paredes que ela conhece; o mapa seguinte dele é que vale.
 * O veículo de DISCO (27/12/2026) não tem corpo onde procurar: quem anda junto vem na marca (`aBordo.leva`), e todos vão no
 * mesmo afastamento da ficha dela, sem virar.
 */
import { moveTokenCarryingLights } from '../../lib/lightAttachment'
import { pisoDe } from '../../lib/pisos'
import { andarComOCorpo, vehicleDrivenBy } from '../../lib/vehicle'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { mapaComOJeitoDoVeiculo } from '../movimento/jeito'
import { lugarNoCorpo, pontoDoCorpo, pontoNoCorpo, temCorpo, type FichaComCorpo } from './corpo'
import { vaiNoVeiculoDaPorta } from './passagem'

/** Quem dirige senta no meio: até aqui, em px do mapa, é o mesmo lugar. */
const MESMO_LUGAR = 1

export interface VeiculoNaTela {
  /** Com o jeito de andar que veio na marca: o recorte o tira da ficha do veículo, e a água seguraria o bote. */
  veiculo: Token & FichaComCorpo
  /** Só anda na água: na mão dela ele para na margem. */
  soNaAgua: boolean
  /** Quem mais está em cima dele. */
  aBordo: readonly Token[]
}

/** O veículo com corpo que a ficha `tokenId` dirige, pelo que a tela mostra. `null` = a pé, de carona, ou num veículo de disco. */
export function veiculoQueElaDirige(map: Pick<MapData, 'tokens' | 'grid'>, tokenId: string): VeiculoNaTela | null {
  const ela = map.tokens.find((t) => t.id === tokenId)
  if (ela?.aBordo?.motorista !== true) return null
  const outras = map.tokens.filter((t) => t.id !== tokenId && pisoDe(t) === pisoDe(ela))
  const veiculo = outras.filter(temCorpo).find((t) => Math.hypot(t.x - ela.x, t.y - ela.y) <= MESMO_LUGAR)
  if (veiculo === undefined) return null
  const { movimento, soNaAgua } = ela.aBordo
  return {
    veiculo: movimento === undefined ? veiculo : { ...veiculo, movimento },
    soNaAgua: soNaAgua === true,
    aBordo: outras.filter((t) => t !== veiculo && !temCorpo(t) && pontoNoCorpo(veiculo, map.grid, t)),
  }
}

/**
 * O mapa em que o passo da ficha `tokenId` se mede na batalha: quem dirige anda como o veículo, na prévia e no alcance como no
 * host. No mapa do mestre quem diz é o veículo; na tela dela, a marca. A pé ou de carona: o MESMO mapa.
 */
export function mapaDeQuemDirige(map: MapData, tokenId: string): MapData {
  const marca = map.tokens.find((t) => t.id === tokenId)?.aBordo
  if (marca?.motorista !== true) return mapaComOJeitoDoVeiculo(map, tokenId, vehicleDrivenBy(map, tokenId))
  return mapaComOJeitoDoVeiculo(map, tokenId, veiculoQueElaDirige(map, tokenId)?.veiculo ?? marca)
}

/** Quem anda junto com a ficha `tokenId` num veículo de disco: ele e quem vai nele, o que o mestre disse que ela vê. Vazio = ninguém. */
export function quemVaiNoDisco(map: Pick<MapData, 'tokens'>, tokenId: string): readonly Token[] {
  const marca = map.tokens.find((t) => t.id === tokenId)?.aBordo
  const leva = marca?.motorista === true ? (marca.leva ?? []) : []
  return leva.length === 0 ? [] : map.tokens.filter((t) => t.id !== tokenId && leva.includes(t.id))
}

/** O mapa com a porta do veículo em que `tokenId` vai no lugar novo dela. Sem porta à vista: o mesmo mapa. */
function comAPorta(map: MapData, tokenId: string, lugar: (porta: RegionPoint) => RegionPoint): MapData {
  if (!(map.pins ?? []).some((p) => vaiNoVeiculoDaPorta(p, tokenId))) return map
  return { ...map, pins: map.pins.map((p) => (vaiNoVeiculoDaPorta(p, tokenId) ? { ...p, ...lugar(p) } : p)) }
}

/** O mapa da tela com a ficha em (x, y) e, se ela dirige, com o veículo já virado (para `rumo`, se veio) e cada um no banco dele. */
export function passoNaTela(map: MapData, tokenId: string, x: number, y: number, rumo?: number): MapData {
  const dirige = veiculoQueElaDirige(map, tokenId)
  if (dirige === null) return passoDoDisco(map, tokenId, x, y)
  const { veiculo, aBordo } = dirige
  const andou = andarComOCorpo(map, veiculo, x, y, rumo)
  const virou = andou.tokens.find((t) => t.id === veiculo.id)?.rotation ?? 0
  const noBanco = (peca: RegionPoint): RegionPoint => {
    const { frente, lado } = lugarNoCorpo(veiculo, peca)
    return pontoDoCorpo({ x, y }, virou, frente, lado)
  }
  const comTodos = aBordo.reduce((atual, quem) => {
    const banco = noBanco(quem)
    return moveTokenCarryingLights(atual, quem.id, banco.x, banco.y)
  }, moveTokenCarryingLights(andou, tokenId, x, y))
  return comAPorta(comTodos, tokenId, noBanco)
}

/** O passo de quem não dirige veículo com corpo: a ficha dela e, no veículo de disco, ele e quem vai nele pelo mesmo tanto. */
function passoDoDisco(map: MapData, tokenId: string, x: number, y: number): MapData {
  const andou = moveTokenCarryingLights(map, tokenId, x, y)
  const ela = map.tokens.find((t) => t.id === tokenId)
  const junto = quemVaiNoDisco(map, tokenId)
  if (ela === undefined || junto.length === 0) return andou
  const [dx, dy] = [x - ela.x, y - ela.y]
  const comTodos = junto.reduce((atual, quem) => moveTokenCarryingLights(atual, quem.id, quem.x + dx, quem.y + dy), andou)
  return comAPorta(comTodos, tokenId, (porta) => ({ x: porta.x + dx, y: porta.y + dy }))
}

/** O passo não valeu: a ficha e, se ela dirigia, o veículo inteiro como estavam em `antes`. O resto do mapa fica. */
export function comoEstava(map: MapData, antes: MapData, tokenId: string): MapData {
  const dirigia = veiculoQueElaDirige(antes, tokenId)
  const ela = antes.tokens.find((t) => t.id === tokenId)
  if (ela === undefined) return map
  const junto = dirigia === null ? quemVaiNoDisco(antes, tokenId) : [dirigia.veiculo, ...dirigia.aBordo]
  if (junto.length === 0) return moveTokenCarryingLights(map, tokenId, ela.x, ela.y)
  const deAntes = new Map([ela, ...junto].map((t) => [t.id, t]))
  const portas = new Map((antes.pins ?? []).filter((p) => vaiNoVeiculoDaPorta(p, tokenId)).map((p) => [p.id, p]))
  return {
    ...map,
    tokens: map.tokens.map((t) => {
      const era = deAntes.get(t.id)
      return era === undefined ? t : { ...t, x: era.x, y: era.y, ...(era.rotation === t.rotation ? {} : { rotation: era.rotation ?? 0 }) }
    }),
    lights: map.lights.map((l) => (l.attachedTokenId !== undefined && deAntes.has(l.attachedTokenId) ? (antes.lights.find((a) => a.id === l.id) ?? l) : l)),
    pins: portas.size === 0 ? map.pins : map.pins.map((p) => ({ ...p, x: portas.get(p.id)?.x ?? p.x, y: portas.get(p.id)?.y ?? p.y })),
  }
}
