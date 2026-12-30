/**
 * OS GESTOS DO RELEVO: cada movimento do mestre vira uma forma nova na lista do andar, por cima das outras. Nada é recortado nem
 * apagado: mudar a montanha de baixo refaz o que está em cima dela. Se nada mudou, `piso` é o mesmo. Puro.
 */
import type { AlturasDoPiso, FormaDoRelevo, ManchaDeCelulas, MaterialDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo, PonteDoRelevo } from '../../types/mapa/relevo'
import type { MedidaDaMalha } from '../caverna/malha'
import { tamanhoDaLinha } from '../caverna/ruido'
import { curto, distanciaAoTrecho, enxugar, entre, sorte, type Ponto } from '../cidade/contas'
import { celula, gravarMancha, lerMancha } from './celulas'
import { cadaUma, celulaEm, malhaDoPiso, type MalhaDoRelevo } from './malha'
import { dizerAltura, FUNDO, MONTANHA_PADRAO, numeroDoMaterial, PENHASCO_PADRAO, PONTES, RAIO_DA_MONTANHA, TETO } from './medidas'
import { alturasDosAndares, degrausDaMontanha, degrausDoPenhasco } from './montanha'
import { encaixarPonte, lancesNaLinha, pisoDaPonte, type AndarSemEscada, type Lance, type LancesDaLinha, type RecusaDaPassagem, type RecusaDaPonte } from './passagens'

export interface CenaDoRelevo {
  readonly piso: AlturasDoPiso
  readonly medida: MedidaDaMalha
}

export interface FeitoNoRelevo {
  readonly piso: AlturasDoPiso
  /** A forma que nasceu ou mudou: é ela que fica escolhida. */
  readonly id: string | null
  readonly avisos: readonly string[]
}

const TRACO_MINIMO = 3

const nada = ({ piso }: CenaDoRelevo, ...avisos: string[]): FeitoNoRelevo => ({ piso, id: null, avisos })
type SemId<T> = T extends FormaDoRelevo ? Omit<T, 'id'> : never

/** Põe as formas novas por cima das outras. */
function juntar({ piso }: CenaDoRelevo, ...formas: SemId<FormaDoRelevo>[]): FeitoNoRelevo {
  const novas = formas.map((f, k): FormaDoRelevo => ({ ...f, id: String(piso.proximo + k) }))
  return { piso: { ...piso, proximo: piso.proximo + novas.length, formas: [...piso.formas, ...novas] }, id: novas[novas.length - 1].id, avisos: [] }
}

/** O recado de quando não couberam todos os andares. */
export function faltouAndar(f: MontanhaDoRelevo): string | null {
  const [pediu, coube] = [alturasDosAndares(f).length, degrausDaMontanha(f).coube]
  return coube >= pediu ? null : `Só ${coube === 1 ? 'coube 1 andar' : `couberam ${coube} andares`} dos ${pediu}: puxe a montanha maior.`
}

export type EscolhasDaMontanha = Partial<Omit<MontanhaDoRelevo, 'id' | 'tipo'>> & Pick<MontanhaDoRelevo, 'x' | 'y' | 'raio' | 'semente'>

export const montanhaDe = (e: EscolhasDaMontanha): SemId<MontanhaDoRelevo> => ({ tipo: 'montanha', ...MONTANHA_PADRAO, ...e, x: curto(e.x), y: curto(e.y), raio: curto(entre(e.raio, ...RAIO_DA_MONTANHA)) })

export function porMontanha(cena: CenaDoRelevo, escolhas: EscolhasDaMontanha): FeitoNoRelevo {
  const forma = montanhaDe(escolhas)
  const recado = faltouAndar({ ...forma, id: '' })
  return { ...juntar(cena, forma), avisos: recado === null ? [] : [recado] }
}

/** O lado alto começa em cima na tela, puxe da esquerda ou da direita. */
export function ladoDeCima(linha: readonly Ponto[]): 1 | -1 {
  const [a, b] = [linha[0], linha[linha.length - 1]]
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  return Math.abs(dx) > Math.abs(dy) * 0.3 ? (dx > 0 ? 1 : -1) : dy > 0 ? -1 : 1
}

export type EscolhasDoPenhasco = Partial<Omit<PenhascoDoRelevo, 'id' | 'tipo' | 'linha'>>

/** `null` = o traço ainda é curto demais. */
export function penhascoDe(traco: readonly Ponto[], escolhas: EscolhasDoPenhasco): SemId<PenhascoDoRelevo> | null {
  const linha = enxugar(traco, 0.35).map(([x, y]): Ponto => [curto(x), curto(y)])
  return linha.length < 2 || tamanhoDaLinha(linha) < TRACO_MINIMO ? null : { tipo: 'penhasco', linha, lado: ladoDeCima(linha), ...PENHASCO_PADRAO, ...escolhas }
}

export function porPenhasco(cena: CenaDoRelevo, traco: readonly Ponto[], escolhas: EscolhasDoPenhasco = {}): FeitoNoRelevo {
  const forma = penhascoDe(traco, escolhas)
  return forma === null ? nada(cena, 'Puxe um traço mais comprido para o penhasco.') : juntar(cena, forma)
}

/** As células que um pincel redondo toca ao longo de um traço, cada uma uma vez só. */
export function celulasDoTraco({ L, A }: MedidaDaMalha, traco: readonly Ponto[], tamanho: number): Set<number> {
  const r = tamanho / 2
  const o = new Set<number>()
  traco.forEach(([bx, by], k) => {
    const [ax, ay] = traco[Math.max(0, k - 1)]
    const [x1, y1] = [Math.max(ax, bx) + r, Math.max(ay, by) + r]
    for (let j = Math.max(0, Math.floor((Math.min(ay, by) - r) * 2)); j < Math.min(A, y1 * 2); j += 1) {
      for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - r) * 2)); i < Math.min(L, x1 * 2); i += 1) {
        if (distanciaAoTrecho((i + 0.5) / 2, (j + 0.5) / 2, ax, ay, bx, by) <= r) o.add(celula(i, j))
      }
    }
  })
  return o
}

const algumaCelula = (medida: MedidaDaMalha, mancha: ManchaDeCelulas, vale: (q: number) => boolean): boolean => {
  let achou = false
  cadaUma(medida, lerMancha(mancha), (q) => { achou ||= vale(q) })
  return achou
}

export function passarPincel(cena: CenaDoRelevo, traco: readonly Ponto[], { tamanho, sobe }: { readonly tamanho: number; readonly sobe: number }): FeitoNoRelevo {
  const celulas = gravarMancha(celulasDoTraco(cena.medida, traco, tamanho))
  if (celulas === null || sobe === 0) return nada(cena)
  const M = malhaDoPiso(cena.piso, cena.medida)
  if (!algumaCelula(cena.medida, celulas, (q) => (sobe < 0 ? M.H[q] > FUNDO : M.H[q] < TETO))) return nada(cena, sobe < 0 ? `Aqui já é o mais fundo (${FUNDO}).` : `Aqui já é o mais alto (+${TETO}).`)
  return juntar(cena, { tipo: 'pincel', sobe, celulas })
}

/** `material` ausente = volta ao Automático. */
export function pintar(cena: CenaDoRelevo, traco: readonly Ponto[], { tamanho, material }: { readonly tamanho: number; readonly material?: MaterialDoRelevo }): FeitoNoRelevo {
  const celulas = gravarMancha(celulasDoTraco(cena.medida, traco, tamanho))
  if (celulas === null) return nada(cena)
  const M = malhaDoPiso(cena.piso, cena.medida)
  const numero = numeroDoMaterial(material)
  if (!algumaCelula(cena.medida, celulas, (q) => M.mat[q] !== numero)) return nada(cena)
  return juntar(cena, { tipo: 'tinta', celulas, ...(material === undefined ? {} : { material }) })
}

// ---------------------------------------------------------------- passagem

export type QuePassagem = Lance['que'] | PonteDoRelevo['que']
const ehPonte = (que: QuePassagem): que is PonteDoRelevo['que'] => que === 'pedra' || que === 'corda'

const RECUSAS: Record<RecusaDaPassagem | Exclude<RecusaDaPonte, 'comprida' | 'desnivel'>, string> = {
  curta: 'Puxe um traço mais comprido.',
  mesmoAndar: 'Os dois lados estão no mesmo andar: puxe de um andar baixo até um alto.',
  espaco: 'Não cabe aqui: falta chão plano no pé ou no topo.',
  semTopo: 'A ponte precisa de chão firme nas duas pontas.',
  tapada: 'Há rocha no meio do caminho da ponte.',
  semVao: 'A ponte precisa passar por cima de um vão.',
}
function dizerRecusaDaPonte(r: RecusaDaPonte, que: PonteDoRelevo['que']): string {
  if (r === 'comprida') return que === 'pedra' ? `A ponte de pedra vai até ${PONTES.pedra.vao} quadrados. A de corda vai mais longe.` : `A ponte de corda vai até ${PONTES.corda.vao} quadrados.`
  if (r === 'desnivel') return `Uma ponta está alta demais em relação à outra.${que === 'pedra' ? ' A de corda aguenta um pouco mais.' : ''}`
  return RECUSAS[r]
}

const NOMES = { escada: ['escada', 'escadas'], rampa: ['rampa', 'rampas'], pedra: ['ponte', 'pontes'], corda: ['ponte', 'pontes'] } as const

/** O recado da escada que nasceu pela metade: quantas couberam, qual falta e o que fazer. `null` se está inteira. */
function dizerFaltas({ lances, faltou }: LancesDaLinha, que: Lance['que']): string | null {
  if (faltou.length === 0) return null
  // Um traço que sobe, desce e sobe de novo pode cruzar o mesmo par de andares mais de uma vez.
  const quais = [...new Set(faltou.map((f) => `a do andar ${dizerAltura(f.de)} ao ${dizerAltura(f.para)}`))]
  const lista = quais.length > 1 ? `${quais.slice(0, -1).join(', ')} e ${quais[quais.length - 1]}` : quais[0]
  const saida = que === 'rampa' ? 'Tente a escada: ela ocupa metade do chão.' : 'Puxe a que falta em outro ponto da beira.'
  return `${lances.length === 1 ? 'Coube 1' : `Couberam ${lances.length}`} das ${lances.length + faltou.length} ${NOMES[que][1]}: ${quais.length === 1 ? 'falta' : 'faltam'} ${lista}. ${saida}`
}

export interface PassagemPrevista {
  readonly faixas: readonly { readonly a: Ponto; readonly b: Ponto; readonly largura: number }[]
  readonly faltou: readonly AndarSemEscada[]
  /** O motivo de não caber nada. */
  readonly recusa: string | null
  /** O que falta quando só uma parte cabe. */
  readonly aviso: string | null
}

/** Como a passagem ficaria se ele soltasse agora. */
export function preverPassagem({ piso, medida }: CenaDoRelevo, p0: Ponto, p1: Ponto, { que, largura }: { readonly que: QuePassagem; readonly largura: number }): PassagemPrevista {
  const M = malhaDoPiso(piso, medida)
  if (ehPonte(que)) {
    const ponte = encaixarPonte(M, p0, p1, que, largura)
    return typeof ponte === 'string' ? { faixas: [], faltou: [], recusa: dizerRecusaDaPonte(ponte, que), aviso: null } : { faixas: [ponte], faltou: [], recusa: null, aviso: null }
  }
  const r = lancesNaLinha(M, p0, p1, largura, que)
  return r.recusa !== null ? { faixas: [], faltou: [], recusa: RECUSAS[r.recusa], aviso: null } : { faixas: r.lances, faltou: r.faltou, recusa: null, aviso: dizerFaltas(r, que) }
}

export function porPassagem(cena: CenaDoRelevo, p0: Ponto, p1: Ponto, { que, largura }: { readonly que: QuePassagem; readonly largura: number }): FeitoNoRelevo {
  const M = malhaDoPiso(cena.piso, cena.medida)
  if (ehPonte(que)) {
    const ponte = encaixarPonte(M, p0, p1, que, largura)
    return typeof ponte === 'string' ? nada(cena, dizerRecusaDaPonte(ponte, que)) : juntar(cena, { tipo: 'ponte', ...ponte })
  }
  const r = lancesNaLinha(M, p0, p1, largura, que)
  if (r.recusa !== null) return nada(cena, RECUSAS[r.recusa])
  const falta = dizerFaltas(r, que)
  return { ...juntar(cena, ...r.lances.map((l) => ({ ...l, tipo: 'passagem' as const }))), avisos: falta === null ? [] : [falta] }
}

/** O que perdeu o apoio sai no mesmo gesto, e o recado conta. */
export function semOQuePerdeuOApoio({ piso, medida }: CenaDoRelevo): { readonly piso: AlturasDoPiso; readonly avisos: string[] } {
  const conta = new Map<QuePassagem, number>()
  let atual = piso
  for (;;) {
    const { semApoio } = malhaDoPiso(atual, medida)
    if (semApoio.length === 0) break
    for (const f of atual.formas) if ((f.tipo === 'passagem' || f.tipo === 'ponte') && semApoio.includes(f.id)) conta.set(f.que, (conta.get(f.que) ?? 0) + 1)
    atual = { ...atual, formas: atual.formas.filter((f) => !semApoio.includes(f.id)) }
  }
  return { piso: atual, avisos: [...conta].map(([que, n]) => `${n} ${NOMES[que][n === 1 ? 0 : 1]} ${n === 1 ? 'perdeu o apoio e saiu' : 'perderam o apoio e saíram'}.`) }
}

// ---------------------------------------------------------------- mexer no que já existe

/** O que cada controle do cartão muda. O tipo e o id da forma nunca mudam. */
export type MudancaDaForma = Partial<Omit<MontanhaDoRelevo, 'id' | 'tipo'> & Omit<PenhascoDoRelevo, 'id' | 'tipo'> & { readonly largura: number }>

export function mudarForma({ piso, medida }: CenaDoRelevo, id: string, muda: MudancaDaForma): FeitoNoRelevo {
  const f = piso.formas.find((v) => v.id === id)
  if (f === undefined) return nada({ piso, medida })
  const nova = { ...f, ...muda }
  // Material desmarcado volta ao Automático: a chave sai.
  if ('material' in nova && nova.material === undefined) delete nova.material
  if (JSON.stringify(nova) === JSON.stringify(f)) return nada({ piso, medida })
  const recado = nova.tipo === 'montanha' ? faltouAndar(nova) : null
  return { piso: { ...piso, formas: piso.formas.map((v) => (v === f ? nova : v)) }, id, avisos: recado === null ? [] : [recado] }
}

/** Leva a forma inteira de lugar, em quadrados. */
export function moverForma(cena: CenaDoRelevo, id: string, dx: number, dy: number): FeitoNoRelevo {
  const f = cena.piso.formas.find((v) => v.id === id)
  const anda = ([x, y]: Ponto): Ponto => [curto(x + dx), curto(y + dy)]
  if (f?.tipo === 'montanha') return mudarForma(cena, id, { x: curto(f.x + dx), y: curto(f.y + dy) })
  if (f?.tipo === 'penhasco') return mudarForma(cena, id, { linha: f.linha.map(anda) })
  return nada(cena)
}

export const apagarForma = ({ piso }: CenaDoRelevo, id: string): FeitoNoRelevo => ({ piso: { ...piso, formas: piso.formas.filter((f) => f.id !== id) }, id: null, avisos: [] })

/** A forma num ponto (em quadrados), da mais solta à mais presa: ponte, passagem, montanha ou penhasco, pincelada. */
export function formaNoPonto({ piso, medida }: CenaDoRelevo, x: number, y: number): FormaDoRelevo | null {
  const M: MalhaDoRelevo = malhaDoPiso(piso, medida)
  const q = celulaEm(M, x, y)
  if (q < 0) return null
  const doId = (id: string | undefined): FormaDoRelevo | null => piso.formas.find((f) => f.id === id) ?? null
  const ponte = M.pontes.find((p) => pisoDaPonte(p, x, y, 0.1) !== null)
  if (ponte !== undefined) return doId(ponte.id)
  if (M.pass[q] !== 0) return doId(M.passagens[M.pass[q] - 1].id)
  // A face é da montanha de quem ela desce: vale a célula alta de onde ela saiu.
  const onde = M.face[q] === 1 ? M.origem[q] : q
  const [i, j] = [onde % M.L, Math.floor(onde / M.L)]
  for (let k = piso.formas.length - 1; k >= 0; k -= 1) {
    const f = piso.formas[k]
    if (f.tipo === 'pincel' && (lerMancha(f.celulas)?.includes(celula(i, j)) ?? false)) return f
    if (f.tipo !== 'montanha' && f.tipo !== 'penhasco') continue
    const d = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
    const [a, b] = [i - d.i0, j - d.j0]
    if (a >= 0 && b >= 0 && a < d.L && b < d.A && d.degrau[b * d.L + a] !== 0) return f
  }
  return null
}

/** Semente que ainda não saiu neste andar. */
export const outraSemente = ({ proximo, formas }: Pick<AlturasDoPiso, 'proximo' | 'formas'>, vez: number): number => Math.floor(sorte(formas.length, proximo, vez, 4242) * 1e6)
