/**
 * A COMPOSIÇÃO (28/12/2026): cada carro é uma reta entre os dois truques, e os dois ficam sempre em cima do trilho, então ele segue a
 * curva sem cortar caminho. Da locomotiva para trás, cada um fica à distância exata do engate do anterior. É a conta do protótipo que o
 * dono aprovou. Pura; o mestre, o recorte e o desenho leem daqui.
 */
import type { LinhaComTrem, TipoDeVagao, Vagao } from '../../types/mapa/trens'
import { lugarNoPercurso, type FaixaDoPercurso, type Percurso } from './percurso'
import { BITOLA_DE_FABRICA } from './tabelas'

/** Em casas, na bitola de fábrica da linha em que o carro anda; outra bitola escala o trem inteiro. */
export const MEDIDAS: Readonly<Record<TipoDeVagao, { comprimento: number; largura: number }>> = {
  diesel: { comprimento: 10, largura: 3 },
  fechado: { comprimento: 8, largura: 3 },
  tanque: { comprimento: 8, largura: 3 },
  minerio: { comprimento: 7, largura: 3 },
  metroPonta: { comprimento: 8, largura: 2 },
  metro: { comprimento: 8, largura: 2 },
  metroCauda: { comprimento: 8, largura: 2 },
}
/** O tipo de linha em que cada carro anda. */
export const LINHA_DO_CARRO: Readonly<Record<TipoDeVagao, LinhaComTrem>> = {
  diesel: 'carga',
  fechado: 'carga',
  tanque: 'carga',
  minerio: 'carga',
  metroPonta: 'metro',
  metro: 'metro',
  metroCauda: 'metro',
}
/** O vão entre dois carros, em casas. */
export const ENGATE = 1
/** O erro do engate com que a conta para, em casas. */
const ERRO_DO_ENGATE = 1e-6
/** Em quantas partes o comprimento do carro vai no fio e no corte da boca do túnel. */
export const PARTES_DO_CARRO = 16

const escalaNaLinha = (tipo: LinhaComTrem, bitola: number): number => bitola / BITOLA_DE_FABRICA[tipo]
/** Quanto este carro cresce nesta bitola: a régua é a bitola de fábrica da linha dele, senão o metrô nasceria menor que o tamanho. */
export const escalaDoCarro = (tipo: TipoDeVagao, bitola: number): number => escalaNaLinha(LINHA_DO_CARRO[tipo], bitola)
/** A largura do carro mais largo que anda nesta linha, em casas. */
export const larguraNaLinha = ({ tipo, bitola }: Pick<Percurso, 'tipo' | 'bitola'>): number => MEDIDAS[tipo === 'metro' ? 'metro' : 'diesel'].largura * escalaNaLinha(tipo, bitola)

/** Do meio do carro a cada truque, em casas, na bitola de fábrica. */
const ateOTruque = (comprimento: number): number => comprimento / 2 - Math.max(0.9, comprimento * 0.14)
/** O mesmo no carro mais comprido que anda nesta linha: quanto mais longe, mais ele sai do traçado na curva. */
export const truqueNaLinha = ({ tipo, bitola }: Pick<Percurso, 'tipo' | 'bitola'>): number => ateOTruque(MEDIDAS[tipo === 'metro' ? 'metro' : 'diesel'].comprimento) * escalaNaLinha(tipo, bitola)

/** O meio do carro, o rumo dele (a frente é para onde a locomotiva aponta) e o tamanho, tudo em px do mundo. */
export interface PoseDoVagao {
  vagao: Vagao
  x: number
  y: number
  ang: number
  comprimento: number
  largura: number
  /** Do meio até cada truque. */
  truque: number
  /** Onde os truques estão no percurso: o da frente e o de trás. */
  frente: number
  tras: number
}

interface Corpo {
  vagao: Vagao
  comprimento: number
  largura: number
  truque: number
}

function corpoDe(vagao: Vagao, bitola: number, grid: number): Corpo {
  const k = escalaDoCarro(vagao.tipo, bitola) * grid
  const { comprimento, largura } = MEDIDAS[vagao.tipo]
  return { vagao, comprimento: comprimento * k, largura: largura * k, truque: ateOTruque(comprimento) * k }
}

/** O carro com o truque da frente em `s`; `rumo` é o sentido do percurso para onde a locomotiva aponta. */
export function assentar(percurso: Percurso, corpo: Corpo, s: number, rumo: 1 | -1): PoseDoVagao {
  const f = lugarNoPercurso(percurso, s)
  const entre = 2 * corpo.truque
  let tras = s - rumo * entre
  let r = lugarNoPercurso(percurso, tras)
  for (let k = 0; k < 5; k += 1) {
    const falta = entre - Math.hypot(f.x - r.x, f.y - r.y)
    if (Math.abs(falta) < 1e-7 * entre) break
    tras -= rumo * falta
    r = lugarNoPercurso(percurso, tras)
  }
  return { ...corpo, x: (f.x + r.x) / 2, y: (f.y + r.y) / 2, ang: Math.atan2(f.y - r.y, f.x - r.x), frente: s, tras }
}

/** As duas pontas de um carro: o meio da testa da frente e o da de trás. */
export function pontasDoCarro({ x, y, ang, comprimento }: Pick<PoseDoVagao, 'x' | 'y' | 'ang' | 'comprimento'>): { fx: number; fy: number; tx: number; ty: number } {
  const [dx, dy] = [(Math.cos(ang) * comprimento) / 2, (Math.sin(ang) * comprimento) / 2]
  return { fx: x + dx, fy: y + dy, tx: x - dx, ty: y - dy }
}

/** Todos os carros, com o truque da frente da locomotiva em `s`. */
export function posicionar(percurso: Percurso, vagoes: readonly Vagao[], s: number, rumo: 1 | -1, grid: number): PoseDoVagao[] {
  const engate = ENGATE * escalaNaLinha(percurso.tipo, percurso.bitola) * grid
  const poses: PoseDoVagao[] = []
  for (const vagao of vagoes) {
    const corpo = corpoDe(vagao, percurso.bitola, grid)
    const antes = poses[poses.length - 1]
    if (antes === undefined) {
      poses.push(assentar(percurso, corpo, s, rumo))
      continue
    }
    const { tx, ty } = pontasDoCarro(antes)
    const sobras = antes.comprimento / 2 - antes.truque + engate + corpo.comprimento / 2 - corpo.truque
    let aqui = antes.tras - rumo * sobras
    let pose = assentar(percurso, corpo, aqui, rumo)
    for (let k = 0; k < 8; k += 1) {
      const { fx, fy } = pontasDoCarro(pose)
      const erro = Math.hypot(tx - fx, ty - fy) - engate
      if (Math.abs(erro) < ERRO_DO_ENGATE * grid) break
      aqui += rumo * erro
      pose = assentar(percurso, corpo, aqui, rumo)
    }
    poses.push(pose)
  }
  return poses
}

/** De para-choque a para-choque, em casas. */
export function comprimentoDoTrem(vagoes: readonly Vagao[], bitola: number): number {
  const k = vagoes.length === 0 ? 1 : escalaDoCarro(vagoes[0].tipo, bitola)
  return k * (vagoes.reduce((soma, v) => soma + MEDIDAS[v.tipo].comprimento, 0) + ENGATE * Math.max(0, vagoes.length - 1))
}

/** O tanto de linha entre os para-choques e o fim da linha aberta, em casas. */
export const FOLGA_DA_PONTA = 0.5
/** Na volta fechada a cauda não pode encostar na própria frente. */
const FOLGA_DA_VOLTA = 3

/** Quantas casas de linha este trem pede. */
export function linhaQueOTremPede(vagoes: readonly Vagao[], bitola: number, fechada: boolean): number {
  return comprimentoDoTrem(vagoes, bitola) + (fechada ? FOLGA_DA_VOLTA : 2 * FOLGA_DA_PONTA)
}

export function cabeNaLinha(percurso: Percurso, vagoes: readonly Vagao[], grid: number): boolean {
  return percurso.linha.total >= linhaQueOTremPede(vagoes, percurso.bitola, percurso.linha.fechada) * grid
}

/** Onde estão os para-choques no percurso: o da locomotiva e o do último carro. */
export function pontasNoPercurso(poses: readonly PoseDoVagao[], rumo: 1 | -1): { nariz: number; cauda: number } {
  const [a, z] = [poses[0], poses[poses.length - 1]]
  if (a === undefined || z === undefined) return { nariz: 0, cauda: 0 }
  return { nariz: a.frente + rumo * (a.comprimento / 2 - a.truque), cauda: z.tras - rumo * (z.comprimento / 2 - z.truque) }
}

/** O lugar da locomotiva mais perto de `s` com o trem inteiro dentro da linha aberta. */
export function sDentroDaLinha(percurso: Percurso, vagoes: readonly Vagao[], s: number, rumo: 1 | -1, grid: number): number {
  if (percurso.linha.fechada) return s
  const { nariz, cauda } = pontasNoPercurso(posicionar(percurso, vagoes, s, rumo, grid), rumo)
  const folga = FOLGA_DA_PONTA * grid
  const [menor, maior] = [Math.min(nariz, cauda), Math.max(nariz, cauda)]
  if (maior > percurso.linha.total - folga) return s - (maior - percurso.linha.total + folga)
  return menor < folga ? s + folga - menor : s
}

/** O pedaço do carro fora destas faixas do percurso, da traseira (0) à frente (`PARTES_DO_CARRO`); `null` = ele inteiro dentro. */
export function parteFora({ linha }: Percurso, faixas: readonly FaixaDoPercurso[], pose: PoseDoVagao): readonly [number, number] | null {
  if (faixas.length === 0) return [0, PARTES_DO_CARRO]
  const sobra = pose.comprimento / 2 - pose.truque
  const rumo = pose.frente >= pose.tras ? 1 : -1
  const [de, ate] = [pose.tras - rumo * sobra, pose.frente + rumo * sobra]
  const dentro = (k: number): boolean => {
    const cru = de + ((ate - de) * k) / PARTES_DO_CARRO
    const s = linha.fechada ? ((cru % linha.total) + linha.total) % linha.total : cru
    return faixas.some(([a, b]) => s >= a && s <= b)
  }
  let melhor: readonly [number, number] | null = null
  for (let k = 0; k <= PARTES_DO_CARRO; k += 1) {
    if (dentro(k)) continue
    let fim = k
    while (fim < PARTES_DO_CARRO && !dentro(fim + 1)) fim += 1
    if (fim > k && (melhor === null || fim - k > melhor[1] - melhor[0])) melhor = [k, fim]
    k = fim
  }
  return melhor
}
