/**
 * A PARADA NA ESTAÇÃO (28/12/2026): qual é a próxima, quanto falta do meio do trem até ela, as portas que abrem, esperam e fecham, e quem
 * pode entrar. O passo do trem (`trem.ts`) freia com a falta que sai daqui. Pura, sem relógio próprio.
 */
import type { RegionPoint } from '../../types/map'
import type { Estacao } from '../../types/mapa/estacoes'
import type { Trilho } from '../../types/mapa/ferrovia'
import { LINHA_DO_CARRO, type PoseDoVagao } from './composicao'
import { noPercurso, type Percurso } from './percurso'

/** Segundos: as portas abrindo, e o aviso com as folhas fechando. O trem de carga não tem portas, só a espera. */
const ABRIR_S = 0.8
const FECHAR_S = 2.2
/** Segundos com as portas abertas. */
export const ESPERA_NA_ESTACAO = { minima: 3, maxima: 120, fabrica: 12 } as const
export const TETO_DE_ESTACOES = 40
/** Letras do nome que cabem na placa. */
export const TETO_DO_NOME_DA_ESTACAO = 40
/** Até onde da linha o clique do mestre põe a estação, em casas. */
export const ALCANCE_DO_CLIQUE = 3
/** O trem que andou isto (casas) desde que saiu pode parar de novo na mesma estação. */
export const LONGE_DA_ESTACAO = 1

/** 0 = fechadas; 1 = a da direita de quem olha para a frente do trem; 2 = a da esquerda; 3 = as duas. */
export type PortasAbertas = 0 | 1 | 2 | 3

/** Uma estação medida no percurso. */
export interface ParadaDoPercurso {
  id: string
  /** Em px, do começo do percurso. */
  s: number
  /** O lado da plataforma para quem anda no sentido do percurso: 1 = direita. */
  lado: 1 | -1
  esperaS: number
}

/** O trem parado com as portas abertas, ou abrindo, ou fechando. */
export interface NaEstacao {
  /** `null` = fora de estação: o mestre abriu as portas. */
  id: string | null
  /** O lado que abre, para quem olha para a frente do trem: 1 = direita; 0 = os dois. */
  lado: 1 | -1 | 0
  /** Quanto as portas ficam abertas; `null` = até o mestre fechar. */
  esperaS: number | null
  /** Segundos desde que ele parou. */
  passou: number
}

/** As estações deste percurso. A que fica numa linha de outro caminho não conta. */
export function paradasDoPercurso(percurso: Percurso, trilhos: readonly Trilho[], estacoes: readonly Estacao[] | undefined, grid: number): ParadaDoPercurso[] {
  return (estacoes ?? []).flatMap((e): ParadaDoPercurso[] => {
    const onde = noPercurso(percurso, trilhos, { trilho: e.trilho, pos: e.pos, sentido: 1 }, grid)
    return onde === null ? [] : [{ id: e.id, s: onde.s, lado: e.lado * onde.rumo === 1 ? 1 : -1, esperaS: e.esperaS }]
  })
}

/**
 * A primeira estação para o lado em que o trem anda, e quantas casas faltam do meio dele até ela. `menos`: as de onde ele acabou de sair.
 * `aoMenos`: a que está mais perto que isto (casas) já não dá para parar; negativo = a que passou por tão pouco ainda conta.
 */
export function paradaAdiante(
  { linha }: Percurso,
  paradas: readonly ParadaDoPercurso[],
  onde: { meio: number; sentido: 1 | -1; aoMenos: number; menos: readonly string[] },
  grid: number,
): (ParadaDoPercurso & { falta: number }) | null {
  const volta = linha.total / grid
  let melhor: (ParadaDoPercurso & { falta: number }) | null = null
  for (const parada of paradas) {
    if (onde.menos.includes(parada.id)) continue
    let falta = ((parada.s - onde.meio) * onde.sentido) / grid
    if (linha.fechada) {
      falta = ((falta % volta) + volta) % volta
      if (falta - volta >= onde.aoMenos) falta = 0
      else if (falta < onde.aoMenos) falta += volta
    } else if (falta < onde.aoMenos) continue
    falta = Math.max(0, falta)
    if (melhor === null || falta < melhor.falta) melhor = { ...parada, falta }
  }
  return melhor
}

/** A estação em que o trem parado está, com esta folga em casas: o mestre que abre as portas ali abre as da plataforma. */
export function paradaDaqui({ linha }: Percurso, paradas: readonly ParadaDoPercurso[], meio: number, folga: number, grid: number): ParadaDoPercurso | null {
  const longe = (s: number): number => {
    const cru = Math.abs(s - meio)
    return linha.fechada ? Math.min(cru % linha.total, linha.total - (cru % linha.total)) : cru
  }
  return paradas.filter((p) => longe(p.s) <= folga * grid).sort((a, b) => longe(a.s) - longe(b.s))[0] ?? null
}

const tempos = (temPortas: boolean): { abrir: number; fechar: number } => (temPortas ? { abrir: ABRIR_S, fechar: FECHAR_S } : { abrir: 0, fechar: 0 })

/**
 * A parada `dt` segundos depois; `null` = fechou, e o trem pode sair. Sem marcha o mestre segura o trem ali: as portas abertas ficam
 * abertas, e volta o MESMO objeto. A que já está fechando termina.
 */
export function passoDaParada(n: NaEstacao, dt: number, comMarcha: boolean, temPortas: boolean): NaEstacao | null {
  const { abrir, fechar } = tempos(temPortas)
  const abertas = n.passou >= abrir && !fechando(n, temPortas)
  if (abertas && (n.esperaS === null || !comMarcha)) return n
  const passou = n.passou + dt
  return n.esperaS !== null && passou >= abrir + n.esperaS + fechar - 1e-9 ? null : { ...n, passou }
}

const fechando = ({ passou, esperaS }: NaEstacao, temPortas: boolean): boolean => esperaS !== null && passou >= tempos(temPortas).abrir + esperaS

/** O mestre manda fechar agora. */
export const fecharJa = (n: NaEstacao, temPortas: boolean): NaEstacao => (fechando(n, temPortas) ? n : { ...n, esperaS: Math.max(0, n.passou - tempos(temPortas).abrir) })

/** Quantos segundos até ele sair; `null` = só quando o mestre mandar. */
export function saiEm(n: NaEstacao, temPortas: boolean): number | null {
  const { abrir, fechar } = tempos(temPortas)
  return n.esperaS === null ? null : Math.max(0, abrir + n.esperaS + fechar - n.passou)
}

/** As que estão abertas, ou abrindo. */
export function portasAbertas(n: NaEstacao | null): PortasAbertas {
  if (n === null || fechando(n, true)) return 0
  return n.lado === 0 ? 3 : n.lado === 1 ? 1 : 2
}

/** De um lado para o outro da parede do carro: no metrô, só pela porta aberta; no de carga, por qualquer lugar. */
export const passaPelaPorta = (carro: PoseDoVagao, deFora: RegionPoint, portas: PortasAbertas): boolean => LINHA_DO_CARRO[carro.vagao.tipo] !== 'metro' || podeEntrar(carro, deFora, portas)

/** Só entra quem está do lado em que a porta abriu. */
export function podeEntrar({ x, y, ang }: Pick<PoseDoVagao, 'x' | 'y' | 'ang'>, ficha: RegionPoint, portas: PortasAbertas): boolean {
  const lado = (ficha.y - y) * Math.cos(ang) - (ficha.x - x) * Math.sin(ang)
  return (portas & (lado >= 0 ? 1 : 2)) !== 0
}
