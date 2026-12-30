/**
 * A TRILHA DE QUEM DIRIGE, NO MESTRE (F1, 26/12/2026): a tela da jogadora manda por onde o carro andou na mão dela, e aqui ele
 * anda de novo, pose por pose, com as paredes que só o mestre conhece. Para na última que vale: a parede que ela não via segura o
 * carro ali, em vez de desfazer o caminho todo, e a tela dela diz por quê (`parou`). Quem decide continua sendo o mestre. Pura.
 */
import { moveCrossesWall } from '../../lib/collision'
import { escondidosDosJogadores, mapaDoPasso } from '../../lib/nevoa/escondidoDosJogadores'
import { findOccupant, passoMaximoDaFicha, tokensOccupy } from '../../lib/movementRules'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { passoDoVeiculo } from '../../lib/vehicle'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { disputamACasa } from '../movimento/altura'
import { ateOndeOCustoDeixa } from '../movimento/custo'
import { paredesDoChaoParaAFicha } from '../movimento/paredes'
import { TERRENO_NEUTRO } from '../movimento/terreno'
import type { FichaComCorpo } from './corpo'
import { estradaDoVeiculo, noTrechoInteiro, type NaTelaDeQuemDirige, type OQueSegura, type Pose } from './estrada'
import { ondeBoia } from './naAgua'

/** A primeira pose é a do veículo no mapa dele. Mais longe que isto, em casas, o mapa mudou no meio do gesto, e a trilha não serve. */
const MESMA_SAIDA = 0.5
/** De uma pose à seguinte a mão nunca salta tanto, em casas. Trilha com um salto é forjada, e cada um custaria centenas de conferências. */
const SALTO = 1
/** Quanto a parede e a beira cedem aqui, em casas, ao que a tela dela já deixou passar (`QuemPergunta.sobra`). */
const SOBRA = 0.08
/** O passo máximo devolve px inteiros: até esta distância, em px, o ponto ainda é o mesmo. */
const ARREDONDOU = 2

/** Parado a menos disto de onde ela soltou, em casas, não há o que explicar. */
const VOLTOU = 0.25

type PorQueParou = OQueSegura | 'occupied'
/** `caminho`: as poses andadas, até `pose` inclusive. `parou`: o que o segurou antes de onde ela soltou; ausente = foi até lá. */
export type FimDaTrilha = { ok: true; pose: Pose; caminho: readonly Pose[]; parou?: PorQueParou } | { ok: false; reason: PorQueParou }
/** Por que o veículo não pode ficar num ponto por onde passa. O alcance a tela dela já mostra. `null` = pode. */
export type PorQueNaoFica = (p: RegionPoint) => 'occupied' | 'longe' | null

/**
 * Até onde a trilha leva o veículo. `porQueNaoFica`: o alcance do passo e o lugar ocupado, que só contam onde ele para. `null` = a
 * trilha não é deste veículo como ele está agora: vale o passo reto de sempre. `naTela`: o que a recusa pode dizer a ela.
 */
export function ateOndeATrilhaVai(map: MapData, veiculo: Token & FichaComCorpo, trilha: readonly Pose[], porQueNaoFica: PorQueNaoFica, naTela?: NaTelaDeQuemDirige): FimDaTrilha | null {
  const { grid } = map
  const [saida, ...poses] = trilha
  if (saida === undefined || poses.length === 0 || Math.hypot(saida.x - veiculo.x, saida.y - veiculo.y) > MESMA_SAIDA * grid) return null
  // `trilha[i]` é a pose de antes de `poses[i]`.
  if (poses.some((p, i) => Math.hypot(p.x - (trilha[i]?.x ?? p.x), p.y - (trilha[i]?.y ?? p.y)) > SALTO * grid)) return null
  const doPasso = mapaDoPasso(map, veiculo, { olhos: [], descobertas: naTela?.salasAbertas, dela: naTela?.dela })
  // Contado no mapa do passo, a sala secreta que ela abriu já é sala comum: o que há nela segura o carro como a ela a pé.
  const escondidos = escondidosDosJogadores(mapaDoPiso(doPasso, pisoDe(veiculo)))
  const estrada = estradaDoVeiculo(doPasso, veiculo, { escondidos, naTela, sobra: SOBRA })
  const boia = ondeBoia(doPasso, veiculo, escondidos, undefined, SOBRA)
  let aqui: Pose = { x: veiculo.x, y: veiculo.y, rotation: veiculo.rotation ?? 0 }
  /** Quantas poses foram andadas até a última em que ele pode parar. */
  let parouEm = 0
  let segurou: PorQueParou | null = null
  for (const [i, pose] of poses.entries()) {
    segurou = noTrechoInteiro(estrada, aqui, pose, grid)
    if (segurou !== null) {
      // O que ela não vê responde como a parede: o motivo contaria o que há ali. O tamanho do mapa ela já tem.
      if (segurou !== 'outside_map' && naTela?.lugar(pose) === false) segurou = 'wall'
      break
    }
    aqui = pose
    if ((boia === null || boia(pose)) && porQueNaoFica(pose) === null) parouEm = i + 1
  }
  if (segurou === null && boia !== null && !boia(aqui)) segurou = naTela?.lugar(aqui) === false ? 'wall' : 'fora_da_agua'
  const pose = poses[parouEm - 1]
  if (pose === undefined) return { ok: false, reason: segurou ?? 'occupied' }
  const soltou = poses[poses.length - 1] ?? pose
  const parou = segurou ?? (porQueNaoFica(aqui) === 'occupied' ? 'occupied' : null)
  const voltou = Math.hypot(soltou.x - pose.x, soltou.y - pose.y) > VOLTOU * grid
  return { ok: true, pose, caminho: poses.slice(0, parouEm), ...(parou !== null && voltou ? { parou } : {}) }
}

/**
 * O CAMINHO DO VEÍCULO DE DISCO na tela do mestre (27/12/2026): por onde a mão dela o levou, para ele repetir a curva em vez de
 * cortar por cima do cais. Só desenho: quem anda é o passo reto, já conferido, que acaba em `fim`. `undefined` = a trilha não é
 * deste passo, ou atravessa uma parede, e ele desliza em linha reta. A mão leva a ficha de quem dirige; o veículo vai ao lado.
 * `naTela`: as secretas que ela já descobriu e as fichas dela.
 */
export function caminhoDoDisco(map: MapData, veiculo: Token, quemDirige: RegionPoint, trilha: readonly Pose[], fim: RegionPoint, naTela: Pick<NaTelaDeQuemDirige, 'salasAbertas' | 'dela'> = {}): Pose[] | undefined {
  const { grid } = map
  const poses = trilha.map(({ x, y }): Pose => ({ x: x + veiculo.x - quemDirige.x, y: y + veiculo.y - quemDirige.y, rotation: 0 }))
  const [saida, chegada] = [poses[0], poses[poses.length - 1]]
  const perto = (p: RegionPoint | undefined, de: RegionPoint): boolean => p !== undefined && Math.hypot(p.x - de.x, p.y - de.y) <= MESMA_SAIDA * grid
  if (!perto(saida, veiculo) || !perto(chegada, fim)) return undefined
  const [xs, ys] = [poses.map((p) => p.x), poses.map((p) => p.y)]
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const andar = mapaDoPiso(mapaDoPasso(map, veiculo, { olhos: [], descobertas: naTela.salasAbertas, dela: naTela.dela }), pisoDe(veiculo))
  const paredes = paredesDoChaoParaAFicha(andar.walls, andar, veiculo).filter((w) => Math.max(w.x1, w.x2) >= minX && Math.min(w.x1, w.x2) <= maxX && Math.max(w.y1, w.y2) >= minY && Math.min(w.y1, w.y2) <= maxY)
  const caminho = poses.slice(1)
  return caminho.some((p, i) => paredes.some((w) => moveCrossesWall(poses[i] ?? p, p, w))) ? undefined : caminho
}

/**
 * Onde o arrasto de quem dirige pode acabar: dentro do passo máximo dela, contado de onde o veículo saiu, e fora do lugar de
 * outra ficha. As duas regras são as do passo dela (`lib/moveValidation.ts`). `ocupantes`: as fichas que ela vê, sem o grupo dele.
 */
export function ondeOVeiculoNaoFica(map: MapData, veiculo: Token, quemDirige: Token, ocupantes: readonly Token[] = map.tokens): PorQueNaoFica {
  const passo = passoMaximoDaFicha(map, { ...quemDirige, passoDoBarco: Math.max(quemDirige.passoDoBarco ?? 0, passoDoVeiculo(map, quemDirige.id)) })
  const outras = tokensOccupy(map) ? ocupantes.filter((outra) => disputamACasa(outra, veiculo)) : []
  return (p) => {
    const ate = ateOndeOCustoDeixa(map, TERRENO_NEUTRO, veiculo, p, passo)
    if (Math.hypot(ate.x - p.x, ate.y - p.y) > ARREDONDOU) return 'longe'
    return findOccupant(outras, quemDirige.id, p, map.grid) === undefined ? null : 'occupied'
  }
}
