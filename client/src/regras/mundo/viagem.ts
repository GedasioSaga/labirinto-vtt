/**
 * A VIAGEM pelo mundo: em que ponto do caminho o grupo está, quantos dias passaram e que pedaço de papel se abriu. A conta é
 * daqui; a animação só mostra o que já está gravado.
 */
import type { ModoDeViagem, MundoDaCena, PontoDoMundo } from '../../types/mapa/mundo'
import { comprimento } from './base'
import { type VeiculoNaViagem, kmDoVeiculo, kmPorDia } from './veiculoNaViagem'

/** Quanto se abre dos dois lados do caminho, em `u`, enquanto o mestre não muda. */
export const FAIXA_DE_FABRICA = 64
export const MINUTOS_DO_DIA = 24 * 60
/** Na chegada, meio `u` é o fim do caminho. */
const FOLGA_DA_CHEGADA = 0.5
export const ORDEM_DOS_MODOS: readonly ModoDeViagem[] = ['pe', 'cavalo', 'carroca', 'navio', 'dirigivel']

export interface CaminhoDaViagem { pts: Float32Array; km: number }
/** `feito`: quanto do caminho já ficou para trás, em `u`. `porQue`: a frase de cada jeito que não chega lá. `veiculo`: o da campanha que leva o grupo; ausente = um qualquer. */
export interface PlanoDeViagem { alvo: PontoDoMundo & { nome?: string }; caminhos: Partial<Record<ModoDeViagem, CaminhoDaViagem>>; modo: ModoDeViagem; feito: number; porQue?: Partial<Record<ModoDeViagem, string>>; veiculo?: VeiculoNaViagem }

/** Quanto se anda por dia neste plano. O veículo escolhido só conta no modo dele. */
export const kmDoPlano = (cena: Pick<MundoDaCena, 'ritmo' | 'ritmoDosVeiculos'>, plano: Pick<PlanoDeViagem, 'modo' | 'veiculo'>, modo = plano.modo): number => (plano.veiculo && modo === plano.modo ? kmDoVeiculo(cena, modo, plano.veiculo) : kmPorDia(cena, modo))
export const emDias = (d: number): string => (d < 1 ? 'menos de um dia' : d < 1.5 ? '1 dia' : d < 60 ? `${Math.round(d)} dias` : `${(d / 30).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses`)
export const emKm = (v: number): string => `${Math.round(v).toLocaleString('pt-BR')} km`

/** O ponto que fica a `d` do começo do traço, e o índice do ponto seguinte. */
export function pontoEm(pts: ArrayLike<number>, d: number): [number, number, number] {
  let a = 0
  for (let i = 2; i < pts.length; i += 2) {
    const p = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1])
    if (a + p >= d) { const t = p ? (d - a) / p : 0; return [pts[i - 2] + (pts[i] - pts[i - 2]) * t, pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t, i] }
    a += p
  }
  return [pts[pts.length - 2], pts[pts.length - 1], pts.length - 2]
}
/** O pedaço do caminho entre `a` e `b`, com menos pontos. */
export function recorteDoCaminho(pts: ArrayLike<number>, a: number, b: number): number[] {
  const [x0, y0, i0] = pontoEm(pts, a), [x1, y1, i1] = pontoEm(pts, b), l = [x0, y0]
  for (let i = i0; i < i1; i += 6) l.push(pts[i], pts[i + 1])
  l.push(x1, y1)
  return l.map((v) => Math.round(v))
}

/** O plano com os caminhos que existem, e o modo pedido ou o primeiro que chega lá. Sem caminho nenhum, não há plano. */
export function planoDe(km: number, alvo: PlanoDeViagem['alvo'], achados: Partial<Record<ModoDeViagem, Float32Array | null>>, querido: ModoDeViagem, porQue?: PlanoDeViagem['porQue']): PlanoDeViagem | null {
  const caminhos: PlanoDeViagem['caminhos'] = {}
  for (const m of ORDEM_DOS_MODOS) { const pts = achados[m]; if (pts) caminhos[m] = { pts, km: comprimento(pts) * km } }
  const modo = caminhos[querido] ? querido : ORDEM_DOS_MODOS.find((m) => caminhos[m])
  return modo ? { alvo, caminhos, modo, feito: 0, ...(porQue && { porQue }) } : null
}

export interface Andada { cena: MundoDaCena; plano: PlanoDeViagem; pts: number[]; dias: number; chegou: boolean; faltam: number }
/** Anda `dias` dias (sem número, até o fim): o grupo no lugar novo, o papel aberto na faixa e o tempo que passou. */
export function andarNoMundo(cena: MundoDaCena, km: number, plano: PlanoDeViagem, dias = Infinity): Andada | null {
  const c = plano.caminhos[plano.modo]
  if (!c) return null
  const total = comprimento(c.pts), porDia = kmDoPlano(cena, plano), ate = Math.min(total, plano.feito + (dias * porDia) / km), quantos = ((ate - plano.feito) * km) / porDia
  const [x, y] = pontoEm(c.pts, ate), pts = recorteDoCaminho(c.pts, plano.feito, ate)
  return {
    cena: {
      ...cena, grupo: { x: Math.round(x), y: Math.round(y) }, minutos: (cena.minutos ?? 0) + Math.round(quantos * MINUTOS_DO_DIA),
      conhecido: [...(cena.conhecido ?? []), { tipo: 'andou', pts, raio: cena.faixa ?? FAIXA_DE_FABRICA }],
    },
    plano: { ...plano, feito: ate }, pts, dias: quantos, chegou: ate >= total - FOLGA_DA_CHEGADA, faltam: ((total - ate) * km) / porDia,
  }
}
