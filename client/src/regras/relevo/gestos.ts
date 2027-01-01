/**
 * OS GESTOS DO RELEVO: cada movimento do mestre vira uma forma nova na lista do andar, por cima das outras. Nada é recortado nem
 * apagado: mudar a montanha de baixo refaz o que está em cima dela. Se nada mudou, `piso` é o mesmo. Puro.
 */
import type { AlturasDoPiso, FormaDoRelevo, ManchaDeCelulas, MaterialDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo, PonteDoRelevo } from '../../types/mapa/relevo'
import { distanciaAoTraco } from '../../lib/agua/forma'
import type { CaraDaAgua } from '../caverna/aguaDaCaverna'
import type { MedidaDaMalha } from '../caverna/malha'
import { cadaCelulaDaArea, type AreaDoTraco } from '../formaDoTraco/formaDoTraco'
import { tamanhoDaLinha } from '../caverna/ruido'
import { curto, distanciaAoTrecho, enxugar, entre, sorte, type Ponto } from '../cidade/contas'
import { fioDoRio, preverQuedas, quedasNaLinha, type QuedaDoRio } from './agua'
import { celula, colunaDe, gravarMancha, lerMancha, linhaDe, temCelula } from './celulas'
import { cadaUma, celulaEm, malhaDoPiso, type MalhaDoRelevo } from './malha'
import { dizerAltura, FUNDO, MONTANHA_PADRAO, numeroDoMaterial, PENHASCO_PADRAO, PONTES, RAIO_DA_MONTANHA, TETO } from './medidas'
import { alturasDosAndares, comOSorteioNovo, degrausDaMontanha, degrausDoPenhasco } from './montanha'
import { aguasDoVulcao, estaTrancada, oQueSegura, partesNoAndar, RECADO_DO_CADEADO, vulcaoDaParte } from './partesDoVulcao'
import { encaixarPonte, lancesNaLinha, pisoDaPonte, type AndarSemEscada, type Lance, type LancesDaLinha, type RecusaDaPassagem, type RecusaDaPonte } from './passagens'

export interface CenaDoRelevo {
  readonly piso: AlturasDoPiso
  readonly medida: MedidaDaMalha
}

/** A água que nasce com o rio ou o lago: o id dela e o jeito que terá. O lugar sai da forma, em `noMapa.ts`. */
export interface AguaDoGesto {
  readonly id: string
  readonly cara: CaraDaAgua
}

export interface FeitoNoRelevo {
  readonly piso: AlturasDoPiso
  /** A forma que nasceu ou mudou: é ela que fica escolhida. */
  readonly id: string | null
  readonly avisos: readonly string[]
  readonly aguas?: readonly AguaDoGesto[]
  /** As águas do mapa que saem junto. */
  readonly tiraAguas?: readonly string[]
}

const TRACO_MINIMO = 3
/** Menor que isto, em células, não é lago. */
export const MENOR_LAGO = 12

export const nada = ({ piso }: CenaDoRelevo, ...avisos: string[]): FeitoNoRelevo => ({ piso, id: null, avisos })
type SemId<T> = T extends FormaDoRelevo ? Omit<T, 'id'> : never

/** Põe as formas novas por cima das outras. */
export function juntar({ piso }: CenaDoRelevo, ...formas: SemId<FormaDoRelevo>[]): FeitoNoRelevo {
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

/** As células do mapa que a área do traço cobre, no número de `celula`. */
export function celulasNaArea(medida: MedidaDaMalha, area: AreaDoTraco): Set<number> {
  const o = new Set<number>()
  cadaCelulaDaArea(medida, area, (q) => o.add(celula(q % medida.L, Math.floor(q / medida.L))))
  return o
}

export const passarPincel = (cena: CenaDoRelevo, traco: readonly Ponto[], { tamanho, sobe }: { readonly tamanho: number; readonly sobe: number }): FeitoNoRelevo => subirEstas(cena, celulasDoTraco(cena.medida, traco, tamanho), sobe)
export const passarNaArea = (cena: CenaDoRelevo, area: AreaDoTraco, sobe: number): FeitoNoRelevo => subirEstas(cena, celulasNaArea(cena.medida, area), sobe)

function subirEstas(cena: CenaDoRelevo, quais: ReadonlySet<number>, sobe: number): FeitoNoRelevo {
  const celulas = gravarMancha(quais)
  if (celulas === null || sobe === 0) return nada(cena)
  const M = malhaDoPiso(cena.piso, cena.medida)
  if (!algumaCelula(cena.medida, celulas, (q) => (sobe < 0 ? M.H[q] > FUNDO : M.H[q] < TETO))) return nada(cena, sobe < 0 ? `Aqui já é o mais fundo (${FUNDO}).` : `Aqui já é o mais alto (+${TETO}).`)
  return juntar(cena, { tipo: 'pincel', sobe, celulas })
}

/** `material` ausente = volta ao Automático. */
export const pintar = (cena: CenaDoRelevo, traco: readonly Ponto[], { tamanho, material }: { readonly tamanho: number; readonly material?: MaterialDoRelevo }): FeitoNoRelevo => pintarEstas(cena, celulasDoTraco(cena.medida, traco, tamanho), material)
export const pintarNaArea = (cena: CenaDoRelevo, area: AreaDoTraco, material?: MaterialDoRelevo): FeitoNoRelevo => pintarEstas(cena, celulasNaArea(cena.medida, area), material)

function pintarEstas(cena: CenaDoRelevo, quais: ReadonlySet<number>, material?: MaterialDoRelevo): FeitoNoRelevo {
  const celulas = gravarMancha(quais)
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
  agua: 'Há água no caminho. Uma ponte passa por cima dela.',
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
  return { piso: atual, avisos: dizerQuemPerdeuOApoio(conta) }
}

export const dizerQuemPerdeuOApoio = (conta: ReadonlyMap<QuePassagem, number>): string[] => [...conta].map(([que, n]) => `${n} ${NOMES[que][n === 1 ? 0 : 1]} ${n === 1 ? 'perdeu o apoio e saiu' : 'perderam o apoio e saíram'}.`)

// ---------------------------------------------------------------- mexer no que já existe

/** O que cada controle do cartão muda. O tipo e o id da forma nunca mudam. */
export type MudancaDaForma = Partial<Omit<MontanhaDoRelevo, 'id' | 'tipo'> & Omit<PenhascoDoRelevo, 'id' | 'tipo'> & { readonly largura: number }>

const DO_SORTEIO = ['raio', 'irregular', 'semente'] as const satisfies readonly (keyof MudancaDaForma)[]

export function mudarForma(cena: CenaDoRelevo, id: string, muda: MudancaDaForma): FeitoNoRelevo {
  return estaTrancada(cena.piso, id) ? nada(cena, RECADO_DO_CADEADO) : mudarMesmoTrancada(cena, id, muda)
}

/** O cadeado guarda o lugar e o desenho: acordar o vulcão ou mudar a erupção dele continua valendo. */
export function mudarMesmoTrancada({ piso, medida }: CenaDoRelevo, id: string, muda: MudancaDaForma): FeitoNoRelevo {
  const f = piso.formas.find((v) => v.id === id)
  // A muralha muda pela peça dela: mexida aqui, ela sairia do lugar da pintura.
  if (f === undefined || f.tipo === 'muralha') return nada({ piso, medida })
  const mudada = { ...f, ...muda }
  const nova = mudada.tipo === 'montanha' && DO_SORTEIO.some((k) => k in muda) ? comOSorteioNovo(mudada) : mudada
  // Material desmarcado volta ao Automático: a chave sai.
  if ('material' in nova && nova.material === undefined) delete nova.material
  // Sem régua própria, as plantas voltam a seguir as do andar.
  if ('plantas' in nova && nova.plantas === undefined) delete nova.plantas
  if (JSON.stringify(nova) === JSON.stringify(f)) return nada({ piso, medida })
  const recado = nova.tipo === 'montanha' ? faltouAndar(nova) : null
  return { piso: { ...piso, formas: piso.formas.map((v) => (v === f ? nova : v)) }, id, avisos: recado === null ? [] : [recado] }
}

/** O vulcão que perdeu uma parte: sem isto, o próximo ajuste dele traria de volta o rio ou a cinza que o mestre tirou. */
function semAParte(formas: readonly FormaDoRelevo[], dono: MontanhaDoRelevo | undefined, parte: FormaDoRelevo | undefined): FormaDoRelevo[] {
  const ficam = formas.filter((v) => v !== parte)
  if (dono?.vulcao === undefined || parte === undefined || parte.tipo === 'lago') return ficam
  const { vulcao } = dono
  const { partesDaMao = [], ...resto } = vulcao
  const [semEla, daMao] = [vulcao.partes, partesDaMao].map((ids) => ids.filter((v) => v !== parte.id))
  const novo = { ...resto, ...(parte.tipo === 'rio' ? { rios: Math.max(0, vulcao.rios - 1) } : { cinza: 0 }), partes: semEla, ...(daMao.length === 0 ? {} : { partesDaMao: daMao }) }
  return ficam.map((v): FormaDoRelevo => (v === dono ? { ...dono, vulcao: novo } : v))
}

/** O rio e o lago levam a água deles; o vulcão, tudo o que nasceu com ele. */
export function apagarForma(cena: CenaDoRelevo, id: string): FeitoNoRelevo {
  const { piso } = cena
  const preso = oQueSegura(piso, id)
  if (preso !== null) return nada(cena, preso)
  const f = piso.formas.find((v) => v.id === id)
  if (f?.tipo === 'montanha' && f.vulcao !== undefined) {
    const saem = new Set<FormaDoRelevo>([f, ...partesNoAndar(piso, f)])
    return { piso: { ...piso, formas: piso.formas.filter((v) => !saem.has(v)) }, id: null, avisos: [], tiraAguas: aguasDoVulcao(piso, f) }
  }
  const tiraAguas = f?.tipo === 'rio' || f?.tipo === 'lago' ? [f.agua] : []
  return { piso: { ...piso, formas: semAParte(piso.formas, vulcaoDaParte(piso, id), f) }, id: null, avisos: [], tiraAguas }
}

// ---------------------------------------------------------------- rio e lago

/** A linha do rio que o traço pede; `null` = ainda é curto demais. */
export function linhaDoRio(traco: readonly Ponto[]): Ponto[] | null {
  const linha = enxugar(traco, 0.35).map(([x, y]): Ponto => [curto(x), curto(y)])
  return linha.length < 2 || tamanhoDaLinha(linha) < TRACO_MINIMO ? null : linha
}

export function porRio(cena: CenaDoRelevo, traco: readonly Ponto[], { largura, agua }: { readonly largura: number; readonly agua: AguaDoGesto }): FeitoNoRelevo {
  const linha = linhaDoRio(traco)
  if (linha === null) return nada(cena, 'Puxe um traço mais comprido para o rio.')
  return comQuedasContadas(cena, { ...juntar(cena, { tipo: 'rio', agua: agua.id, linha, largura }), aguas: [agua] })
}

function comQuedasContadas({ medida }: CenaDoRelevo, feito: FeitoNoRelevo): FeitoNoRelevo {
  const f = feito.piso.formas.at(-1)
  const quedas = f?.tipo === 'rio' ? quedasNaLinha(malhaDoPiso(feito.piso, medida), fioDoRio(f.linha)).length : 0
  return quedas === 0 ? feito : { ...feito, avisos: [quedas === 1 ? 'Rio com 1 cachoeira.' : `Rio com ${quedas} cachoeiras.`] }
}

/** As quedas que o traço faria se ele soltasse agora. */
export const preverRio = ({ piso, medida }: CenaDoRelevo, linha: readonly Ponto[], largura: number): QuedaDoRio[] => preverQuedas(malhaDoPiso(piso, medida), { linha: [...linha], largura })

/** O rio que já está no mapa passa a cortar o relevo. A água dele continua a mesma. */
export const prenderRio = (cena: CenaDoRelevo, agua: string, linha: readonly Ponto[], largura: number): FeitoNoRelevo => comQuedasContadas(cena, juntar(cena, { tipo: 'rio', agua, linha: [...linha], largura }))

/** O rio deixa de cortar o relevo: a garganta fecha, e a água segue no mapa como era antes do relevo. */
export const soltarForma = (cena: CenaDoRelevo, id: string): FeitoNoRelevo =>
  estaTrancada(cena.piso, id) ? nada(cena, RECADO_DO_CADEADO) : { piso: { ...cena.piso, formas: cena.piso.formas.filter((f) => f.id !== id) }, id: null, avisos: [] }

export const chaoSeco = (M: MalhaDoRelevo, q: number): boolean => M.face[q] === 0 && M.pass[q] === 0 && M.sob[q] === 0 && M.agua[q] === 0

/** O lago fica no andar em que o traço começou: não sobe parede nem cai na beira. */
export function porLago(cena: CenaDoRelevo, traco: readonly Ponto[], { tamanho, agua }: { readonly tamanho: number; readonly agua: AguaDoGesto }): FeitoNoRelevo {
  const M = malhaDoPiso(cena.piso, cena.medida)
  const comeco = traco.length === 0 ? -1 : celulaEm(M, ...traco[0])
  if (comeco < 0) return nada(cena)
  if (!chaoSeco(M, comeco)) return nada(cena, M.agua[comeco] === 1 ? 'Aqui já há água.' : 'Comece o lago no chão plano.')
  const dele = [...celulasDoTraco(cena.medida, traco, tamanho)].filter((c) => {
    const q = linhaDe(c) * M.L + colunaDe(c)
    return M.H[q] === M.H[comeco] && chaoSeco(M, q)
  })
  const celulas = dele.length < MENOR_LAGO ? null : gravarMancha(dele)
  return celulas === null ? nada(cena, LAGO_SEM_CHAO) : { ...juntar(cena, { tipo: 'lago', agua: agua.id, celulas }), aguas: [agua] }
}
export const LAGO_SEM_CHAO = 'O lago não coube: falta chão plano aqui.'

/** O rio ou o lago nesta célula: vale o último que ele pôs. */
function molhadaNoPonto(formas: readonly FormaDoRelevo[], c: number, x: number, y: number): FormaDoRelevo | null {
  for (let k = formas.length - 1; k >= 0; k -= 1) {
    const f = formas[k]
    if (f.tipo === 'lago' && temCelula(f.celulas, c)) return f
    if (f.tipo === 'rio' && distanciaAoTraco(fioDoRio(f.linha), x, y) <= f.largura / 2 + 0.25) return f
  }
  return null
}

/**
 * A forma num ponto (em quadrados), da mais solta à mais presa: ponte, passagem, água, montanha ou penhasco, pincelada, pintura. `vale`: das que
 * erguem ou pintam o chão, quais ele quer achar; a que não vale deixa ver a de baixo.
 */
export function formaNoPonto({ piso, medida }: CenaDoRelevo, x: number, y: number, vale: (f: FormaDoRelevo) => boolean = () => true): FormaDoRelevo | null {
  const M: MalhaDoRelevo = malhaDoPiso(piso, medida)
  const q = celulaEm(M, x, y)
  if (q < 0) return null
  // A muralha se pega pela peça dela, que está por cima: aqui ela não é de ninguém.
  const doId = (id: string | undefined): FormaDoRelevo | null => piso.formas.find((f) => f.id === id && f.tipo !== 'muralha') ?? null
  // Quem não vale deixa passar para a que está embaixo dela, seja ponte, passagem ou água.
  const ponte = M.pontes.find((p) => pisoDaPonte(p, x, y, 0.1) !== null)
  const daPonte = ponte === undefined ? undefined : doId(ponte.id)
  if (daPonte === null || (daPonte !== undefined && vale(daPonte))) return daPonte
  const daPassagem = M.pass[q] === 0 ? undefined : doId(M.passagens[M.pass[q] - 1].id)
  if (daPassagem === null || (daPassagem !== undefined && vale(daPassagem))) return daPassagem
  const molhada = M.agua[q] === 0 ? null : molhadaNoPonto(piso.formas.filter(vale), celula(q % M.L, Math.floor(q / M.L)), x, y)
  if (molhada !== null) return molhada
  // A face é da montanha de quem ela desce: vale a célula alta de onde ela saiu.
  const onde = M.face[q] === 1 ? M.origem[q] - 1 : q
  if (M.dona[onde] !== 0 && piso.formas[M.dona[onde] - 1]?.tipo === 'muralha') return null
  const [i, j] = [onde % M.L, Math.floor(onde / M.L)]
  for (let k = piso.formas.length - 1; k >= 0; k -= 1) {
    const f = piso.formas[k]
    if (!vale(f)) continue
    if (f.tipo === 'pincel' && temCelula(f.celulas, celula(i, j))) return f
    if (f.tipo !== 'montanha' && f.tipo !== 'penhasco') continue
    const d = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
    const [a, b] = [i - d.i0, j - d.j0]
    if (a >= 0 && b >= 0 && a < d.L && b < d.A && d.degrau[b * d.L + a] !== 0) return f
  }
  // A pintura fica por último: é o chão de todo o resto.
  const pinturas = piso.formas.filter((f) => f.tipo === 'tinta' && vale(f) && temCelula(f.celulas, celula(q % M.L, Math.floor(q / M.L))))
  return pinturas.at(-1) ?? null
}

/** Semente que ainda não saiu neste andar. */
export const outraSemente = ({ proximo, formas }: Pick<AlturasDoPiso, 'proximo' | 'formas'>, vez: number): number => Math.floor(sorte(formas.length, proximo, vez, 4242) * 1e6)
