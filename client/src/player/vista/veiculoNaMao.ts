/**
 * O VEÍCULO NA MÃO (26/12/2026): enquanto quem dirige arrasta a própria ficha, o carro vai junto, virado, com cada um no banco
 * dele. Só nesta tela: nada vai pela rede até soltar, e aí ele já está no lugar e no giro certos. Fora da batalha quem diz a pose
 * é o volante (`volanteNaMao.ts`); na batalha, as casas da prévia. O veículo de DISCO (27/12/2026) vai no mesmo afastamento da
 * ficha dela, sem virar. A porta do veículo vai junto nos dois.
 */
import type { Container, Graphics } from 'pixi.js'
import { visiblePins } from '../../lib/layers'
import type { PinsRenderer } from '../../pixi/drawPins'
import { apontarCorpo, sincronizarCorpo, type CorpoNaTela } from '../../pixi/fichas/corpoDoVeiculo'
import { lugarNoCorpo, pontoDoCorpo } from '../../regras/veiculo/corpo'
import { quemVaiNoDisco, veiculoQueElaDirige } from '../../regras/veiculo/naTela'
import { vaiNoVeiculoDaPorta } from '../../regras/veiculo/passagem'
import { rotacaoNoDestino } from '../../regras/veiculo/passoDoCorpo'
import type { MapData, RegionPoint } from '../../types/map'
import { shortestTurn } from '../tokenTurn'
import { prefersReducedMotion } from './constantes'
import type { Scene } from './cena'

/** Na batalha, o carro vira atrás da mão: em 60 ms ele já fez dois terços do que falta. Firme na curva, sem tremer com o tremor dela. */
const TEMPO_DA_VIRADA_MS = 60
/** Menos que isto, em radianos, já é a frente certa. */
const VIROU = Math.PI / 720

type CenaDoVeiculo = Pick<Scene, 'tokenGlides' | 'tokenTurns' | 'portasDosVeiculos' | 'pinsSizeScale' | 'pinsSizeFloor'> & {
  readonly tokenViews: ReadonlyMap<string, { readonly wrapper: Container; readonly ring: Graphics; corpo: CorpoNaTela | null }>
  readonly pinosPorNo: { de: (no: Container) => Pick<PinsRenderer, 'draw'> }
}

/** Um quadro com a ficha `tokenId` na mão, em (x, y). `rumo`: o giro do volante, em graus; ausente = o do passo até ali. Quem não dirige: nada. */
export function levarOVeiculo(scene: CenaDoVeiculo, map: MapData, tokenId: string, { x, y }: { x: number; y: number }, passouMs: number, rumo?: number): void {
  const dirige = veiculoQueElaDirige(map, tokenId)
  if (dirige === null) {
    levarODisco(scene, map, tokenId, { x, y })
    return
  }
  const vista = scene.tokenViews.get(dirige.veiculo.id)
  if (vista === undefined || vista.corpo === null) return
  const { veiculo, aBordo } = dirige
  const rotation = rumo ?? rotacaoNoDestino(map, veiculo, { x, y })
  const alvo = (rotation * Math.PI) / 180
  const mostrada = vista.corpo.frente + vista.corpo.desenho.rotation
  const falta = shortestTurn(mostrada, alvo)
  const vira = rumo !== undefined || prefersReducedMotion() || Math.abs(falta) < VIROU ? falta : falta * (1 - Math.exp(-passouMs / TEMPO_DA_VIRADA_MS))
  // A arte sai pintada na frente que ela pede, e `apontarCorpo` mostra até onde ela já virou.
  vista.corpo = sincronizarCorpo(vista.corpo, { ...veiculo, rotation }, map.grid, vista.ring, vista.corpo.pintura, { giros: scene.tokenTurns, now: 0, animar: false })
  if (vista.corpo !== null) apontarCorpo(vista.corpo, mostrada + vira)
  const andou = por(scene, veiculo.id, vista.wrapper, { x, y })
  const graus = ((mostrada + vira) * 180) / Math.PI
  const noBanco = (peca: RegionPoint): RegionPoint => {
    const { frente, lado } = lugarNoCorpo(veiculo, peca)
    return pontoDoCorpo({ x, y }, graus, frente, lado)
  }
  for (const quem of aBordo) por(scene, quem.id, scene.tokenViews.get(quem.id)?.wrapper, noBanco(quem))
  if (andou || vira !== 0) porAPorta(scene, map, tokenId, noBanco)
}

/** Um quadro do veículo de disco: ele e quem vai nele no mesmo afastamento da ficha dela. Quem não dirige um: nada. */
function levarODisco(scene: CenaDoVeiculo, map: MapData, tokenId: string, { x, y }: RegionPoint): void {
  const junto = quemVaiNoDisco(map, tokenId)
  const ela = junto.length === 0 ? undefined : map.tokens.find((t) => t.id === tokenId)
  if (ela === undefined) return
  const noLugar = (peca: RegionPoint): RegionPoint => ({ x: peca.x + x - ela.x, y: peca.y + y - ela.y })
  const andaram = junto.filter((quem) => por(scene, quem.id, scene.tokenViews.get(quem.id)?.wrapper, noLugar(quem)))
  if (andaram.length > 0) porAPorta(scene, map, tokenId, noLugar)
}

/** O gesto acabou sem andar: o veículo e quem vai nele voltam ao que o mapa diz. */
export function devolverOVeiculo(scene: CenaDoVeiculo, map: MapData, tokenId: string): void {
  const dirige = veiculoQueElaDirige(map, tokenId)
  const junto = dirige === null ? quemVaiNoDisco(map, tokenId) : [dirige.veiculo, ...dirige.aBordo]
  if (junto.length === 0) return
  for (const quem of junto) por(scene, quem.id, scene.tokenViews.get(quem.id)?.wrapper, quem)
  porAPorta(scene, map, tokenId, (porta) => porta)
  if (dirige === null) return
  const { veiculo } = dirige
  const vista = scene.tokenViews.get(veiculo.id)
  if (vista?.corpo) vista.corpo = sincronizarCorpo(vista.corpo, veiculo, map.grid, vista.ring, vista.corpo.pintura, { giros: scene.tokenTurns, now: 0, animar: false })
}

/** Põe a ficha ali, sem deslize. `true` = ela estava noutro lugar. */
function por(scene: CenaDoVeiculo, id: string, wrapper: Container | undefined, onde: RegionPoint): boolean {
  scene.tokenGlides.delete(id)
  if (wrapper === undefined || (wrapper.position.x === onde.x && wrapper.position.y === onde.y)) return false
  wrapper.position.set(onde.x, onde.y)
  return true
}

/** A porta do veículo dela, desenhada onde ele está agora. As dos outros veículos, na mesma faixa, ficam onde o mapa diz. */
function porAPorta(scene: CenaDoVeiculo, map: MapData, tokenId: string, lugar: (porta: RegionPoint) => RegionPoint): void {
  const portas = visiblePins(map.pins ?? [], map.hiddenLayers).filter((p) => p.doVeiculo !== undefined)
  if (!portas.some((p) => vaiNoVeiculoDaPorta(p, tokenId))) return
  const no = scene.portasDosVeiculos
  const naTela = portas.map((p) => (vaiNoVeiculoDaPorta(p, tokenId) ? { ...p, ...lugar(p) } : p))
  scene.pinosPorNo.de(no).draw(no, naTela, null, undefined, scene.pinsSizeScale, scene.pinsSizeFloor)
}
