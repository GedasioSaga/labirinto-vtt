/**
 * O VEÍCULO NA MÃO (26/12/2026): enquanto quem dirige arrasta a própria ficha, o carro vai junto, virado, com cada um no banco
 * dele. Só nesta tela: nada vai pela rede até soltar, e aí ele já está no lugar e no giro certos. Fora da batalha quem diz a pose
 * é o volante (`volanteNaMao.ts`); na batalha, as casas da prévia.
 */
import type { Container } from 'pixi.js'
import { apontarCorpo, sincronizarCorpo } from '../../pixi/fichas/corpoDoVeiculo'
import { lugarNoCorpo, pontoDoCorpo } from '../../regras/veiculo/corpo'
import { veiculoQueElaDirige } from '../../regras/veiculo/naTela'
import { rotacaoNoDestino } from '../../regras/veiculo/passoDoCorpo'
import type { MapData } from '../../types/map'
import { shortestTurn } from '../tokenTurn'
import { prefersReducedMotion } from './constantes'
import type { Scene } from './cena'

/** Na batalha, o carro vira atrás da mão: em 60 ms ele já fez dois terços do que falta. Firme na curva, sem tremer com o tremor dela. */
const TEMPO_DA_VIRADA_MS = 60
/** Menos que isto, em radianos, já é a frente certa. */
const VIROU = Math.PI / 720

type CenaDoVeiculo = Pick<Scene, 'tokenViews' | 'tokenGlides' | 'tokenTurns'>

/** Um quadro com a ficha `tokenId` na mão, em (x, y). `rumo`: o giro do volante, em graus; ausente = o do passo até ali. Quem não dirige veículo com corpo: nada. */
export function levarOVeiculo(scene: CenaDoVeiculo, map: MapData, tokenId: string, { x, y }: { x: number; y: number }, passouMs: number, rumo?: number): void {
  const dirige = veiculoQueElaDirige(map, tokenId)
  const vista = dirige === null ? undefined : scene.tokenViews.get(dirige.veiculo.id)
  if (dirige === null || vista === undefined || vista.corpo === null) return
  const { veiculo, aBordo } = dirige
  const rotation = rumo ?? rotacaoNoDestino(map, veiculo, { x, y })
  const alvo = (rotation * Math.PI) / 180
  const mostrada = vista.corpo.frente + vista.corpo.desenho.rotation
  const falta = shortestTurn(mostrada, alvo)
  const vira = rumo !== undefined || prefersReducedMotion() || Math.abs(falta) < VIROU ? falta : falta * (1 - Math.exp(-passouMs / TEMPO_DA_VIRADA_MS))
  // A arte sai pintada na frente que ela pede, e `apontarCorpo` mostra até onde ela já virou.
  vista.corpo = sincronizarCorpo(vista.corpo, { ...veiculo, rotation }, map.grid, vista.ring, vista.corpo.pintura, { giros: scene.tokenTurns, now: 0, animar: false })
  if (vista.corpo !== null) apontarCorpo(vista.corpo, mostrada + vira)
  por(scene, veiculo.id, vista.wrapper, { x, y })
  const graus = ((mostrada + vira) * 180) / Math.PI
  for (const quem of aBordo) {
    const { frente, lado } = lugarNoCorpo(veiculo, quem)
    por(scene, quem.id, scene.tokenViews.get(quem.id)?.wrapper, pontoDoCorpo({ x, y }, graus, frente, lado))
  }
}

/** O gesto acabou sem andar: o veículo e quem vai nele voltam ao que o mapa diz. */
export function devolverOVeiculo(scene: CenaDoVeiculo, map: MapData, tokenId: string): void {
  const dirige = veiculoQueElaDirige(map, tokenId)
  if (dirige === null) return
  const { veiculo, aBordo } = dirige
  for (const quem of [veiculo, ...aBordo]) por(scene, quem.id, scene.tokenViews.get(quem.id)?.wrapper, quem)
  const vista = scene.tokenViews.get(veiculo.id)
  if (vista?.corpo) vista.corpo = sincronizarCorpo(vista.corpo, veiculo, map.grid, vista.ring, vista.corpo.pintura, { giros: scene.tokenTurns, now: 0, animar: false })
}

function por(scene: CenaDoVeiculo, id: string, wrapper: Container | undefined, onde: { x: number; y: number }): void {
  scene.tokenGlides.delete(id)
  wrapper?.position.set(onde.x, onde.y)
}
