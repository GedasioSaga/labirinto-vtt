/**
 * O VOLANTE NA MÃO (F1, 26/12/2026): enquanto a jogadora arrasta, o carro persegue a mão dela como um carro de verdade. A frente
 * segue o rastro recente da mão, ele anda para onde está virado, e a parede e a margem o seguram ali mesmo, ou o fazem deslizar
 * ao longo delas, já virado para onde desliza, enquanto a mão passa. Por onde ele andou fica na `trilha`, que vai com o passo para o mestre conferir
 * (`trilha.ts`). Pura: o tempo entra em ms, e a mesma mão dá sempre o mesmo caminho.
 */
import type { RegionPoint } from '../../types/map'
import { emGraus } from './corpo'
import { noTrechoInteiro, type Estrada, type OQueSegura, type Pose } from './estrada'

/** O que o arrasto guarda do carro. Anda no lugar (`dirigir`), um por gesto. */
export interface Volante {
  /** Onde o carro está agora. */
  pose: Pose
  /** A ponta de trás da corda que a mão puxa: a direção dela até a mão é o rastro recente. */
  corda: RegionPoint
  /** Para onde a frente quer olhar, em graus: a última direção que o rastro teve. */
  rumo: number
  /** Por onde ele andou, como vai pela rede; a primeira pose é a de onde ele saiu, e de uma à outra o caminho passa inteiro. */
  trilha: Pose[]
  /** O que o segura, ou o segurou há menos de `SOLTO_MS`; `null` = nada. */
  segurou: OQueSegura | null
  /** Encostado, para onde a frente vira, em graus: para onde ele está deslizando. */
  rente: number
  /** Encostado, a parte do que ele queria andar que ele andou nos últimos instantes, e para onde. O vaivém de quem bate de frente soma quase nada. */
  desliza: RegionPoint
  /** Há quanto tempo nada o segura, em ms. */
  solto: number
}

/** O comprimento da corda, em casas: menos que isso é tremor da mão, e a frente não muda. */
const CORDA = 0.3
/** Quanto a corda precisa correr, em casas, para o rastro pegar dois terços da direção nova: o tremor de lado puxa quase nada. */
const RASTRO = 0.1
/** Em quanto tempo ele cobre dois terços do que falta até a mão. */
const ATRASO_MS = 75
/** Em quanto tempo a frente cobre dois terços do que falta virar, e o mais depressa que ela vira. */
const VIRADA_MS = 95
const VIRADA_MAXIMA = 420 / 1000
/** Perto da mão ele se ajeita direto até ela; mais longe, só anda para onde está virado. Em casas. */
const PERTO = 0.25
const LONGE = 0.8
/** Virado ao contrário ele ainda anda esta parte da velocidade: é o arco da manobra. */
const PARTE_DA_MANOBRA = 0.3
const PARTE_AO_SOLTAR = 0.15
/** Um pedacinho da conta: no máximo este tempo e esta distância. */
const PEDACO_MS = 8
const PEDACO = 0.12
/** Chegou: menos que isto, em casas e em graus, já é o lugar. */
const NO_LUGAR = 0.004
const VIRADO = 0.4
/** Antes de deslizar ele encosta: o passo inteiro sem virar, e depois partes dele. */
const PARTES = [1, 0.4, 0.15] as const
/** Os desvios que ele tenta quando a parede o segura, do menor ao maior, em graus. */
const DESVIOS = [20, -20, 40, -40, 60, -60, 80, -80] as const
/** Desencostou: por este tempo ele ainda segue o que o segurava, em vez de se virar de novo contra ele. */
const SOLTO_MS = 200
/** Deslizando pelo menos esta parte do que queria andar, na média destes instantes, a frente vira para onde ele desliza. */
const DESLIZA = 0.25
const DESLIZA_MS = 80
/** Para virar encostado ele se afasta um pouco, em casas: a ponta do carro precisa de lugar. */
const AFASTA = [0.02, 0.045, 0.08] as const
/** De quanto em quanto a trilha guarda uma pose, em casas e em graus. */
const PASSO_DA_TRILHA = 0.22
const GIRO_DA_TRILHA = 12
/** Voltou para perto de uma pose de antes: a trilha é a de lá, sem a volta à toa. */
const MESMA_POSE = 0.1
const MESMO_GIRO = 8
/** Mais que isto ele não guarda, e o carro para: é o teto do que o mestre lê (`trilha.ts`). */
export const POSES_DA_TRILHA_MAX = 600
/** Quanto tempo a mais ele tem para chegar depois que a mão solta. */
const SOLTOU_MS = 1600

const RAD = Math.PI / 180
const curva = (de: number, para: number): number => ((para - de + 540) % 360) - 180
const mesma = (a: Pose, b: Pose): boolean => a.x === b.x && a.y === b.y && a.rotation === b.rotation
const direcao = (dx: number, dy: number): number => Math.atan2(dx, -dy) / RAD
const longe = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)
const decimo = (n: number): number => Math.round(n * 10) / 10
/** Toda pose dele já nasce como vai pela rede, em décimos: o mestre confere exatamente a que passou aqui. */
const noFio = ({ x, y, rotation }: Pose): Pose => ({ x: decimo(x), y: decimo(y), rotation: emGraus(rotation) })

export function pegarOVolante({ x, y, rotation = 0 }: { x: number; y: number; rotation?: number }): Volante {
  const pose = noFio({ x, y, rotation })
  return { pose, corda: { x, y }, rumo: pose.rotation, trilha: [pose], segurou: null, rente: pose.rotation, desliza: { x: 0, y: 0 }, solto: 0 }
}

/** A corda atrás da mão: esticou, a ponta vem junto e o rastro tem uma direção nova. */
function puxarACorda(v: Volante, mao: RegionPoint, grid: number): void {
  const dx = mao.x - v.corda.x
  const dy = mao.y - v.corda.y
  const estica = Math.hypot(dx, dy)
  const puxou = estica - CORDA * grid
  if (puxou <= 0) return
  v.rumo += curva(v.rumo, direcao(dx, dy)) * (1 - Math.exp(-puxou / (RASTRO * grid)))
  const sobra = puxou / estica
  v.corda = { x: v.corda.x + dx * sobra, y: v.corda.y + dy * sobra }
}

/** Para onde a frente vai: a mão correu na frente dele, para ela; perto dela, o rastro da mão; encostado, ao longo do que o segura. */
function paraOnde({ pose, rumo, segurou, rente }: Volante, mao: RegionPoint, grid: number): number {
  if (segurou !== null) return rente
  return longe(pose, mao) > LONGE * grid ? direcao(mao.x - pose.x, mao.y - pose.y) : rumo
}

/** Quanto ele anda neste pedacinho: para onde está virado quando a mão está longe, direto até ela quando está perto ou algo o segura. */
function andar({ pose, segurou, solto }: Volante, giro: number, mao: RegionPoint, ms: number, grid: number): RegionPoint {
  const dx = mao.x - pose.x
  const dy = mao.y - pose.y
  const falta = Math.hypot(dx, dy)
  if (falta < NO_LUGAR * grid) return { x: 0, y: 0 }
  const anda = Math.min(falta * (1 - Math.exp(-ms / ATRASO_MS)), PEDACO * grid)
  const alinhado = Math.cos(curva(giro, direcao(dx, dy)) * RAD)
  const reto = segurou === null ? Math.min(1, Math.max(0, (falta / grid - PERTO) / (LONGE - PERTO))) : 0
  const frente = anda * Math.max(PARTE_DA_MANOBRA, alinhado) * reto
  // Acabou de se soltar do que o segurava: atravessado ele quase não anda, primeiro vira.
  const parte = segurou !== null && solto > 0 ? Math.max(PARTE_AO_SOLTAR, alinhado) : Math.max(PARTE_DA_MANOBRA, (1 + alinhado) / 2)
  const ateAMao = anda * parte * (1 - reto)
  return { x: Math.sin(giro * RAD) * frente + (dx / falta) * ateAMao, y: -Math.cos(giro * RAD) * frente + (dy / falta) * ateAMao }
}

/** O pedacinho que passa: o que ele quer; senão, encostado, o que ele desliza, virando para onde desliza. */
function oQuePassa(v: Volante, giro: number, passo: RegionPoint, mao: RegionPoint, ms: number, grid: number, estrada: Estrada): Pose | null {
  const { pose } = v
  const quer = noFio({ x: pose.x + passo.x, y: pose.y + passo.y, rotation: giro })
  const barrou = estrada(pose, quer)
  if (barrou === null) {
    v.solto += ms
    if (v.solto > SOLTO_MS) v.segurou = null
    return quer
  }
  if (v.segurou === null) {
    v.rente = v.rumo
    v.desliza = { x: 0, y: 0 }
  }
  v.segurou = barrou
  v.solto = 0
  const { foi, livre } = deslizar(pose, giro, passo, mao, estrada)
  const queria = Math.hypot(passo.x, passo.y)
  if (queria > 0) {
    const novo = 1 - Math.exp(-ms / DESLIZA_MS)
    v.desliza = { x: v.desliza.x + (livre.x / queria - v.desliza.x) * novo, y: v.desliza.y + (livre.y / queria - v.desliza.y) * novo }
    if (Math.hypot(v.desliza.x, v.desliza.y) >= DESLIZA) v.rente = direcao(v.desliza.x, v.desliza.y)
  }
  return virarEncostado(foi, giro, passo, grid, estrada) ?? (mesma(foi, pose) ? null : foi)
}

/** Ao longo do que o segura, sem fugir da mão: primeiro o que falta para encostar, depois o desvio menor que passa. `livre`: o que ele andaria sem estar atravessado. */
function deslizar(pose: Pose, giro: number, passo: RegionPoint, mao: RegionPoint, estrada: Estrada): { foi: Pose; livre: RegionPoint } {
  const parado = { foi: pose, livre: { x: 0, y: 0 } }
  const anda = Math.hypot(passo.x, passo.y)
  if (anda === 0) return parado
  for (const parte of PARTES) {
    const ali = passou(estrada, pose, pose.x + passo.x * parte, pose.y + passo.y * parte, giro)
    if (ali !== null) return { foi: ali, livre: { x: passo.x * parte, y: passo.y * parte } }
  }
  for (const desvio of DESVIOS) {
    const [cos, sen] = [Math.cos(desvio * RAD), Math.sin(desvio * RAD)]
    const dx = (passo.x * cos - passo.y * sen) * cos
    const dy = (passo.x * sen + passo.y * cos) * cos
    if (longe({ x: pose.x + dx, y: pose.y + dy }, mao) >= longe(pose, mao) - anda * 0.02) continue
    // Atravessado ele desliza devagar, enquanto vira.
    const parte = Math.max(PARTE_DA_MANOBRA, Math.cos(curva(pose.rotation, direcao(dx, dy)) * RAD))
    const ali = passou(estrada, pose, pose.x + dx * parte, pose.y + dy * parte, giro)
    if (ali !== null) return { foi: ali, livre: { x: dx, y: dy } }
  }
  return parado
}

/** Encostado, a ponta do carro bate antes de ele virar: afasta-se um pouco, para o lado contrário da mão ou para trás. */
function virarEncostado(de: Pose, giro: number, passo: RegionPoint, grid: number, estrada: Estrada): Pose | null {
  const virado = noFio({ ...de, rotation: giro })
  if (virado.rotation === de.rotation) return null
  if (estrada(de, virado) === null) return virado
  const anda = Math.hypot(passo.x, passo.y)
  const frente = { x: Math.sin(de.rotation * RAD), y: -Math.cos(de.rotation * RAD) }
  const lados: RegionPoint[] = [{ x: -frente.x, y: -frente.y }, { x: frente.y, y: -frente.x }, { x: -frente.y, y: frente.x }]
  if (anda > 0) lados.unshift({ x: -passo.x / anda, y: -passo.y / anda })
  for (const r of AFASTA) {
    for (const lado of lados) {
      const ali = noFio({ x: de.x + lado.x * r * grid, y: de.y + lado.y * r * grid, rotation: giro })
      if (estrada(de, ali) === null) return ali
    }
  }
  return null
}

/** A pose em (x, y), virando ou sem virar, se ele chega nela de `pose`. */
function passou(estrada: Estrada, pose: Pose, x: number, y: number, giro: number): Pose | null {
  for (const rotation of [giro, pose.rotation]) {
    const ali = noFio({ x, y, rotation })
    if (estrada(pose, ali) === null) return ali
  }
  return null
}

/**
 * Guarda por onde ele passou, de `antes` para onde está agora. O atalho entre duas poses guardadas tem de passar inteiro: rente a
 * um canto, a de antes entra na trilha. A volta à toa sai: a trilha é um caminho que existe, e não o filme do gesto.
 */
function guardarATrilha(v: Volante, antes: Pose, grid: number, estrada: Estrada): void {
  const { pose, trilha } = v
  let ultima = trilha[trilha.length - 1] ?? antes
  if (noTrechoInteiro(estrada, ultima, pose, grid) !== null) {
    trilha.push(antes)
    ultima = antes
  }
  if (longe(ultima, pose) < PASSO_DA_TRILHA * grid && Math.abs(curva(ultima.rotation, pose.rotation)) < GIRO_DA_TRILHA) return
  const volta = trilha.findIndex((p, i) => i < trilha.length - 3 && longe(p, pose) < MESMA_POSE * grid && Math.abs(curva(p.rotation, pose.rotation)) < MESMO_GIRO && estrada(p, pose) === null)
  if (volta >= 0) trilha.length = volta + 1
  trilha.push(pose)
}

function umPedaco(v: Volante, mao: RegionPoint, ms: number, grid: number, estrada: Estrada): boolean {
  if (v.trilha.length > POSES_DA_TRILHA_MAX - 4) return false
  const falta = curva(v.pose.rotation, paraOnde(v, mao, grid))
  const vira = Math.abs(falta) < VIRADO ? falta : Math.sign(falta) * Math.min(Math.abs(falta) * (1 - Math.exp(-ms / VIRADA_MS)), VIRADA_MAXIMA * ms)
  const giro = v.pose.rotation + vira
  const passo = andar(v, giro, mao, ms, grid)
  if (vira === 0 && passo.x === 0 && passo.y === 0) return false
  const foi = oQuePassa(v, giro, passo, mao, ms, grid, estrada)
  if (foi === null) return false
  const antes = v.pose
  if (mesma(foi, antes)) return false
  v.pose = foi
  guardarATrilha(v, antes, grid, estrada)
  return true
}

/** Um quadro com a mão em `mao`: o carro anda o que dá em `ms`. */
export function dirigir(v: Volante, mao: RegionPoint, ms: number, grid: number, estrada: Estrada): void {
  puxarACorda(v, mao, grid)
  const pedacos = Math.max(1, Math.ceil(Math.min(ms, 100) / PEDACO_MS))
  for (let i = 0; i < pedacos; i += 1) if (!umPedaco(v, mao, Math.min(ms, 100) / pedacos, grid, estrada)) return
}

/** A mão soltou em `mao`: ele acaba de chegar, ou para onde algo o segura. A última pose da trilha é a que vale. */
export function soltarOVolante(v: Volante, mao: RegionPoint, grid: number, estrada: Estrada): Pose {
  puxarACorda(v, mao, grid)
  for (let ms = 0; ms < SOLTOU_MS; ms += PEDACO_MS) if (!umPedaco(v, mao, PEDACO_MS, grid, estrada)) break
  // Parado, ele fica em px inteiros, como toda ficha; rente à parede, onde o arredondado não cabe, fica onde está.
  for (const fim of [{ ...v.pose, x: Math.round(v.pose.x), y: Math.round(v.pose.y) }, v.pose]) {
    const ultima = v.trilha[v.trilha.length - 1] ?? fim
    if (mesma(ultima, fim)) break
    if (noTrechoInteiro(estrada, ultima, fim, grid) !== null) continue
    v.trilha.push(fim)
    v.pose = fim
    break
  }
  return v.trilha[v.trilha.length - 1] ?? v.pose
}
