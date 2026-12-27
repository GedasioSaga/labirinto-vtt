/**
 * O VEÍCULO QUE A JOGADORA DIRIGIU, ANDANDO NA TELA DO MESTRE (F1, 27/12/2026). O deslize de cada ficha é uma reta: na quina o
 * carro cortava por cima dela, e na meia-volta quem vai na frente e quem vai atrás se cruzavam. Aqui o veículo inteiro anda e
 * vira pelo caminho que ele fez, com cada um no banco, no tempo do deslize de sempre. Só desenho: o mapa já está no lugar final.
 */
import type { Container } from 'pixi.js'
import { caminhoDoPassoAgora } from '../../lib/movimentoRemoto'
import { saiRapidoEAssenta, TOKEN_GLIDE_MS, type GlidePoint } from '../../player/tokenGlide'
import { shortestTurn, type TokenTurns } from '../../player/tokenTurn'
import { lugarNoCorpo, pontoDoCorpo, temCorpo } from '../../regras/veiculo/corpo'
import type { Pose } from '../../regras/veiculo/estrada'
import type { Token } from '../../types/map'
import { apontarCorpo, type CorpoNaTela } from './corpoDoVeiculo'

/** Virar isto conta como andar uma casa: a meia-volta parada também leva tempo. */
const GRAUS_POR_CASA = 90

interface Viagem {
  /** De onde ele estava desenhado até o lugar novo. O giro nunca salta de 359 para 0. */
  poses: readonly Pose[]
  /** Quanto falta andar em cada trecho, já somado: `ate[i]` é o fim do trecho que chega a `poses[i]`. */
  ate: readonly number[]
  inicio: number
  bancos: ReadonlyMap<string, { frente: number; lado: number }>
}

export type Viagens = Map<string, Viagem>

export const criarViagens = (): Viagens => new Map()

interface VistaDaFicha {
  readonly wrapper: Container
  readonly corpo: CorpoNaTela | null
}

const emGraus = (radianos: number): number => (radianos * 180) / Math.PI

/** Como a ficha está desenhada agora; o disco não tem frente. `null` = ela acabou de aparecer, ou o corpo dela não está na tela. */
export function poseNaTela({ corpo: temCorpoNoMapa }: Pick<Token, 'corpo'>, onde: GlidePoint | null, corpo: CorpoNaTela | null): Pose | null {
  if (onde === null || (corpo === null && temCorpoNoMapa !== undefined)) return null
  return { ...onde, rotation: corpo === null ? 0 : emGraus(corpo.frente + corpo.desenho.rotation) }
}

/**
 * Chamada para cada ficha a cada desenho. `desliza`: ela segue o passo da jogadora. A que o mestre mexeu sai da viagem, dirigindo
 * ou de passageira. `andou`: o passo chegou agora, e o veículo começa a viagem de `antes` até onde o mapa o pôs.
 */
export function seguirViagem(viagens: Viagens, ficha: Token, fichas: readonly Token[], grid: number, antes: Pose | null, passo: { desliza: boolean; andou: boolean; now: number }): void {
  if (!passo.desliza) {
    viagens.delete(ficha.id)
    for (const [id, viagem] of viagens) if (viagem.bancos.has(ficha.id)) viagens.set(id, { ...viagem, bancos: new Map([...viagem.bancos].filter(([quem]) => quem !== ficha.id)) })
    return
  }
  if (!passo.andou || antes === null) return
  const caminho = caminhoDoPassoAgora(ficha.id)
  const comCorpo = temCorpo(ficha)
  // O disco não vira: sem o caminho da mão dela, o deslize reto de cada um já é o dele.
  if (!comCorpo && caminho.length === 0) return
  const chegada: Pose = { x: ficha.x, y: ficha.y, rotation: comCorpo ? (ficha.rotation ?? 0) : 0 }
  const poses = [antes]
  for (const pose of [...caminho, chegada]) {
    const ultima = poses[poses.length - 1] ?? antes
    poses.push({ x: pose.x, y: pose.y, rotation: ultima.rotation + emGraus(shortestTurn(0, ((pose.rotation - ultima.rotation) * Math.PI) / 180)) })
  }
  let soma = 0
  const ate = poses.map((pose, i) => {
    const de = poses[i - 1] ?? pose
    soma += Math.hypot(pose.x - de.x, pose.y - de.y) + (Math.abs(pose.rotation - de.rotation) / GRAUS_POR_CASA) * grid
    return soma
  })
  const passageiros = new Set(ficha.veiculo?.passageiros ?? [])
  viagens.set(ficha.id, { poses, ate, inicio: passo.now, bancos: new Map(fichas.filter((t) => passageiros.has(t.id)).map((t) => [t.id, lugarNoCorpo(chegada, t)])) })
}

function poseEm({ poses, ate }: Viagem, parte: number): Pose | undefined {
  const andado = parte * (ate[ate.length - 1] ?? 0)
  const i = ate.findIndex((fim) => fim >= andado)
  const para = poses[i]
  const de = poses[i - 1]
  const [fim, comeco] = [ate[i] ?? 0, ate[i - 1] ?? 0]
  if (para === undefined || de === undefined || fim === comeco) return para
  const k = (andado - comeco) / (fim - comeco)
  return { x: de.x + (para.x - de.x) * k, y: de.y + (para.y - de.y) * k, rotation: de.rotation + (para.rotation - de.rotation) * k }
}

/** Um quadro, depois do deslize e do giro de sempre, que ela substitui. No fim ninguém é mexido: o deslize de cada um já o pôs no lugar do mapa. */
export function andarAsViagens(viagens: Viagens, giros: TokenTurns, now: number, vistaDe: (id: string) => VistaDaFicha | undefined): void {
  for (const [id, viagem] of viagens) {
    const vista = vistaDe(id)
    const parte = Math.max(0, now - viagem.inicio) / TOKEN_GLIDE_MS
    const pose = poseEm(viagem, saiRapidoEAssenta(Math.min(1, parte)))
    giros.delete(id)
    if (vista?.corpo && pose !== undefined) apontarCorpo(vista.corpo, (pose.rotation * Math.PI) / 180)
    if (parte >= 1 || vista === undefined || pose === undefined) {
      viagens.delete(id)
      continue
    }
    vista.wrapper.position.set(pose.x, pose.y)
    for (const [quem, { frente, lado }] of viagem.bancos) {
      const banco = pontoDoCorpo(pose, pose.rotation, frente, lado)
      vistaDe(quem)?.wrapper.position.set(banco.x, banco.y)
    }
  }
}
