/**
 * Os aceites da T2 (plano 10, seção 6), sem navegador: as Linhas Oeste e Leste provadas por busca, elo por elo (cada
 * válvula só fica alcançável depois da anterior, e a última solta a tranca dela e acende a luz); os lugares de pista
 * (placa, luz e peça à vista) contados; as ligações à mão por setor novo (aceite i); a densidade e a rocha dos setores
 * O e E (aceite d).
 */
import type { MapData } from '../../src/types/map'
import { casaDoPonto, MUDANCAS, type Grade } from './busca'
import { alcanceDe, pontoDe } from './provasDaT1b'
import type { Estado } from './provas'

export interface Elo {
  valvula: string
  mudanca: string
}

/**
 * As Linhas Oeste (Fornalha) e Leste (Eclusas): o pino de cada elo e a mudança da busca que ele faz. T3b, rodada 2: a
 * Oeste passa a 5 elos (a tiragem, a ventilação das 3 câmaras de ar, e o registro da caldeira, no poço da caldeira).
 */
export const LINHA_OESTE: Elo[] = [
  { valvula: 'registro-do-resfriamento', mudanca: 'oeste1' },
  { valvula: 'valvula-do-vapor', mudanca: 'oeste2' },
  { valvula: 'registro-da-tiragem', mudanca: 'tiragem' },
  { valvula: 'registro-da-caldeira', mudanca: 'caldeira' },
  { valvula: 'valvula-da-linha-oeste', mudanca: 'oeste3' },
]
export const LINHA_LESTE: Elo[] = [
  { valvula: 'eclusa-1', mudanca: 'leste1' },
  { valvula: 'eclusa-2', mudanca: 'leste2' },
  { valvula: 'valvula-da-linha-leste', mudanca: 'leste3' },
]

/** As 2 linhas como a rota real as pede (`rota.ts`): pino e mudança de cada elo, na ordem. */
export const LINHAS_DA_ROTA = [LINHA_OESTE, LINHA_LESTE].map((elos) => elos.map((e) => [e.valvula, e.mudanca] as const))

/** Uma linha de elos: v1 só com o Esgoto Funcionando; cada v(k+1) só depois de v(k); no fim, a tranca e a luz dela. */
export function provarLinha(mapa: MapData, estados: Estado[], parte1: string[], parte2: string[], elos: Elo[], tranca: string): { linhas: string[]; ok: boolean } {
  const linhas: string[] = []
  let ok = true
  const alcance = (cenario: string[], id: string): number => alcanceDe(mapa, estados, cenario, { v: pontoDe(mapa, 'pino', id) }).v
  const noParado = alcance(parte1, elos[0].valvula)
  linhas.push(`${elos[0].valvula}: Parado ${noParado}, Funcionando ${alcance(parte2, elos[0].valvula)}`)
  if (noParado >= 0) ok = false
  for (let k = 0; k < elos.length; k += 1) {
    const antes = [...parte2, ...elos.slice(0, k).map((e) => e.mudanca)]
    const sem = k === 0 ? -1 : alcance([...parte2, ...elos.slice(0, k - 1).map((e) => e.mudanca)], elos[k].valvula)
    const com = alcance(antes, elos[k].valvula)
    linhas.push(`elo ${k + 1} ${elos[k].valvula}: sem o elo ${k} ${k === 0 ? '-' : sem}, com ${com}`)
    if (com < 0 || (k > 0 && sem >= 0)) ok = false
  }
  const depois = elos.reduce((m, e) => MUDANCAS[e.mudanca](m), mapa)
  const porta = depois.walls.find((w) => w.id === tranca)?.door
  const luz = depois.lights.find((l) => l.id === `luz-${tranca}`)
  linhas.push(`fim: ${tranca} ${porta?.open === true && porta.locked !== true ? 'aberta' : 'FECHADA'}, luz ${luz && luz.apagada !== true ? 'acesa' : 'APAGADA'}`)
  if (porta?.open !== true || porta.locked === true || !luz || luz.apagada === true) ok = false
  return { linhas, ok }
}

/** Os lugares de pista: placas (rótulo curto), luzes de cor (engrenagens, eixo, trancas, linhas) e peças à vista. */
export function lugaresDePista(mapa: MapData): { placas: string[]; luzes: string[]; pecas: string[]; total: number } {
  const placas = mapa.pins.filter((p) => p.id.startsWith('placa-') || p.id.startsWith('giz-')).map((p) => p.id)
  const luzes = mapa.lights.filter((l) => /^luz-(engrenagem|do-eixo|tranca|linha|do-selo)/.test(l.id)).map((l) => l.id)
  const pecas = mapa.pins.filter((p) => /^engrenagem-\d$/.test(p.id) || p.id === 'roda-da-grande-comporta').map((p) => p.id)
  return { placas, luzes, pecas, total: placas.length + luzes.length + pecas.length }
}

/** As salas do setor (prefixo do id). */
const doSetor = (grade: Grade, prefixo: string): number[] => grade.salas.map((s, i) => (s.id.startsWith(prefixo) ? i : -1)).filter((i) => i >= 0)

/**
 * (i) As ligações à mão do setor: cada gás pintado ligado com casas nele (o dano sai por um clique do mestre,
 * `types/mapa/gas.ts`) e cada porta de fechadura "arrombar" (teste na mesa). Lock pick, senha, chave e puzzle o app faz.
 */
export function ligacoesAMao(mapa: MapData, grade: Grade, prefixo: string): string[] {
  const salas = new Set(doSetor(grade, prefixo))
  const saida: string[] = []
  for (const g of mapa.gas?.gases ?? []) {
    if (g.desligado === true) continue
    const bits = Uint8Array.from(atob(g.casas[0]?.bits ?? ''), (c) => c.charCodeAt(0))
    let tem = false
    for (let i = 0; i < grade.largura * grade.altura && !tem; i += 1) if ((bits[i >> 3] ?? 0) & (1 << (i & 7)) && salas.has(grade.salaDaCasa[i])) tem = true
    if (tem) saida.push(`dano do gás ${g.id} (clique do mestre)`)
  }
  for (const w of mapa.walls) {
    if (w.door?.fechadura?.tipo !== 'arrombar') continue
    if (salas.has(grade.salaDaCasa[casaDoPonto(grade, (w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2)])) saida.push(`arrombar ${w.id} (teste na mesa)`)
  }
  return saida
}

/** A rocha da caixa do setor (casas sem sala sobre as casas da caixa). */
export function rochaNaCaixa(grade: Grade, x0: number, y0: number, x1: number, y1: number): number {
  let total = 0
  let piso = 0
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      total += 1
      if (grade.salaDaCasa[y * grade.largura + x] >= 0) piso += 1
    }
  }
  return Math.round((1000 * (total - piso)) / total) / 10
}
