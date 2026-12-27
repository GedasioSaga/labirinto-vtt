/**
 * A TRILHA DE QUEM DIRIGE, NO MESTRE (F1, 26/12/2026): a tela da jogadora manda por onde o carro andou na mão dela, e aqui ele
 * anda de novo, pose por pose, com as paredes que só o mestre conhece. Para na última que vale: a parede que ela não via segura o
 * carro ali, em vez de desfazer o caminho todo. Quem decide continua sendo o mestre. Pura.
 */
import { escondidosDosJogadores } from '../../lib/nevoa/escondidoDosJogadores'
import { findOccupant, passoMaximoDaFicha, tokensOccupy } from '../../lib/movementRules'
import { passoDoVeiculo } from '../../lib/vehicle'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { disputamACasa } from '../movimento/altura'
import { ateOndeOCustoDeixa } from '../movimento/custo'
import { TERRENO_NEUTRO } from '../movimento/terreno'
import type { FichaComCorpo } from './corpo'
import { estradaDoVeiculo, noTrechoInteiro, type NaTelaDeQuemDirige, type OQueSegura, type Pose } from './estrada'
import { ondeBoia } from './naAgua'

/** A primeira pose é a do veículo no mapa dele. Mais longe que isto, em casas, o mapa mudou no meio do gesto, e a trilha não serve. */
const MESMA_SAIDA = 0.5
/** De uma pose à seguinte a mão nunca salta tanto, em casas. Trilha com um salto é forjada, e cada um custaria centenas de conferências. */
const SALTO = 1
/** O passo máximo devolve px inteiros: até esta distância, em px, o ponto ainda é o mesmo. */
const ARREDONDOU = 2

/** `caminho`: as poses andadas, até `pose` inclusive. */
export type FimDaTrilha = { ok: true; pose: Pose; caminho: readonly Pose[] } | { ok: false; reason: OQueSegura | 'occupied' }

/**
 * Até onde a trilha leva o veículo. `podeParar`: o alcance do passo e o lugar ocupado, que só contam onde ele para. `null` = a
 * trilha não é deste veículo como ele está agora: vale o passo reto de sempre. `naTela`: o que a recusa pode dizer a ela.
 */
export function ateOndeATrilhaVai(map: MapData, veiculo: Token & FichaComCorpo, trilha: readonly Pose[], podeParar: (p: RegionPoint) => boolean, naTela?: NaTelaDeQuemDirige): FimDaTrilha | null {
  const { grid } = map
  const [saida, ...poses] = trilha
  if (saida === undefined || poses.length === 0 || Math.hypot(saida.x - veiculo.x, saida.y - veiculo.y) > MESMA_SAIDA * grid) return null
  // `trilha[i]` é a pose de antes de `poses[i]`.
  if (poses.some((p, i) => Math.hypot(p.x - (trilha[i]?.x ?? p.x), p.y - (trilha[i]?.y ?? p.y)) > SALTO * grid)) return null
  const escondidos = escondidosDosJogadores(map)
  const estrada = estradaDoVeiculo(map, veiculo, { escondidos, naTela })
  const boia = ondeBoia(map, veiculo, escondidos)
  let aqui: Pose = { x: veiculo.x, y: veiculo.y, rotation: veiculo.rotation ?? 0 }
  /** Quantas poses foram andadas até a última em que ele pode parar. */
  let parouEm = 0
  let segurou: OQueSegura | null = null
  for (const [i, pose] of poses.entries()) {
    segurou = noTrechoInteiro(estrada, aqui, pose, grid)
    if (segurou !== null) break
    aqui = pose
    if ((boia === null || boia(pose)) && podeParar(pose)) parouEm = i + 1
  }
  const parou = poses[parouEm - 1]
  if (parou !== undefined) return { ok: true, pose: parou, caminho: poses.slice(0, parouEm) }
  if (segurou !== null) return { ok: false, reason: segurou }
  if (boia === null || boia(aqui)) return { ok: false, reason: 'occupied' }
  return { ok: false, reason: naTela?.lugar(aqui) === false ? 'wall' : 'fora_da_agua' }
}

/**
 * Onde o arrasto de quem dirige pode acabar: dentro do passo máximo dela, contado de onde o veículo saiu, e fora do lugar de
 * outra ficha. As duas regras são as do passo dela (`lib/moveValidation.ts`). `ocupantes`: as fichas que ela vê, sem o grupo dele.
 */
export function ondeOVeiculoPodeParar(map: MapData, veiculo: Token, quemDirige: Token, ocupantes: readonly Token[] = map.tokens): (p: RegionPoint) => boolean {
  const passo = passoMaximoDaFicha(map, { ...quemDirige, passoDoBarco: Math.max(quemDirige.passoDoBarco ?? 0, passoDoVeiculo(map, quemDirige.id)) })
  const outras = tokensOccupy(map) ? ocupantes.filter((outra) => disputamACasa(outra, veiculo)) : []
  return (p) => {
    const ate = ateOndeOCustoDeixa(map, TERRENO_NEUTRO, veiculo, p, passo)
    return Math.hypot(ate.x - p.x, ate.y - p.y) <= ARREDONDOU && findOccupant(outras, quemDirige.id, p, map.grid) === undefined
  }
}
