import { mulberry32 } from '../../../lib/dados3d/acaso'
import type { PlantaDaCasa } from '../../../types/mapa/regioesEAreas'
import type { GradeDaSala, Lado } from '../gradeDaSala'
import { arestasDeParede } from './corredor'
import { circulacaoEstimada, tentarEstrategia } from './estrategias'
import { FAIXAS_DA_PLANTA, opcoesDaPlanta, type OpcoesDaPlanta, type OpcoesResolvidas } from './limitesDaPlanta'
import { distanciasDaEntrada, porAsPortas, vistaDaRua, type PortaDoRascunho } from './portas'
import { ANEXOS_DE_TRABALHO, crescerOPrograma, ehQuintalDaSobra, encolherOPrograma, quintalDaSobra, temQuintalNaSobra, type ComodoDoPrograma, type ProgramaDaCasa } from './programa'
import { daGradeAPlanta, daPlantaAGrade, quadroDaPlanta, type CaixaNaGrade, type QuadroDaPlanta } from './quadroDaPlanta'
import { arestaFundo, arestaLeste, casasDaAresta, ESTRATEGIAS_DO_P3A, type EstrategiaDaPlanta, type Rascunho } from './rascunho'
import { cabeNoRet } from './treemap'

/*
 * O GERADOR DAS PLANTAS (§2.3 e §2.5): para cada estratégia, cada espelho e até 3 sementes, uma candidata (o rascunho
 * da estratégia, as portas, a validação que BLOQUEIA); depois a nota e a escolha de 4 a 6 diferentes. Mesma casa e mesma
 * vez = mesmas plantas. Sem arrumação para o programa: ele cresce quando a casa passa dos tetos, e encolhe quando nada
 * cabe. A saída está na GRADE da casa: os cômodos (as casas de cada um), as arestas com parede (as portas inclusive), as
 * portas, as passagens sem parede e a marca da sala (`Region.planta`, do P0). Quem põe as paredes no mundo é o P5.
 */

/** A grade que o gerador lê: só a forma da casa. Uma `GradeDaSala` serve. */
export type GradeDaPlanta = Pick<GradeDaSala, 'colunas' | 'linhas' | 'dentro'>

/** A casa colada à porta por onde se chega e o lado dela que dá para fora (a porta da rua; na V4, a escada). */
export interface EntradaDaPlanta {
  readonly casa: number
  readonly lado: Lado
  /**
   * As arestas da grade (chaves de `arestaDaGrade`) em que uma parede terminaria no vão de uma porta de fora
   * (`vaoDaPorta.ts`): nenhuma planta as usa. Ausente = a porta está alinhada com as casas.
   */
  readonly noVao?: readonly number[]
}

export interface PedidoDaPlanta {
  readonly entrada: EntradaDaPlanta
  readonly programa: ProgramaDaCasa
  /**
   * Casas fixas (1 = reservada), no tamanho da grade: nenhuma parede passa entre duas delas e nenhum cômodo com móvel
   * as cobre; o corredor e o hall podem (a escada e o vão do andar na V4; o objeto citado que ficou).
   */
  readonly reservas?: Uint8Array
  readonly opcoes?: OpcoesDaPlanta
  /** A vez da escolha (`saidaDaVez`): dá a semente. "Mais plantas" passa à seguinte. */
  readonly vez?: number
  /** Só estas estratégias (o robô as confere uma a uma); ausente = todas as do P3a. */
  readonly estrategias?: readonly EstrategiaDaPlanta[]
}

export interface ComodoGerado {
  readonly comodo: ComodoDoPrograma
  /** As casas do cômodo, índices da grade, em ordem. */
  readonly casas: readonly number[]
  /** A menor casa: o id do cômodo na marca da sala. */
  readonly ancora: number
}

export interface PortaGerada {
  /** As arestas da porta, chaves de `arestaDaGrade`. */
  readonly arestas: readonly number[]
  /** Os índices dos dois cômodos em `PlantaGerada.comodos`. */
  readonly comodos: readonly [number, number]
  readonly aberta: boolean
}

export interface PlantaGerada {
  readonly estrategia: EstrategiaDaPlanta
  readonly espelho: boolean
  readonly semente: number
  readonly vez: number
  /** O programa que a planta usou (pode ter crescido ou encolhido no gerador). */
  readonly programa: ProgramaDaCasa
  readonly comodos: readonly ComodoGerado[]
  /** As arestas com parede (chaves de `arestaDaGrade`), as portas inclusive. */
  readonly paredes: readonly number[]
  readonly portas: readonly PortaGerada[]
  /** As arestas entre dois cômodos sem parede (a boca do corredor). */
  readonly passagens: readonly number[]
  readonly nota: number
  readonly marca: PlantaDaCasa
}

export type RecusaDaPlanta = 'naoRetangular' | 'pequena' | 'semEntrada' | 'semArrumacao'

export interface PlantasDaCasa {
  readonly plantas: readonly PlantaGerada[]
  readonly recusa: RecusaDaPlanta | null
}

/** Tentativas por candidata antes de mexer no programa (cada uma experimenta vários moldes; P5.1: eram 6). */
const TENTATIVAS = 8
/** Quantos cômodos o gerador tira, um por vez, antes de desistir (P5.1: eram 3). */
const ENCOLHIMENTOS = 4

/** A chave de um programa: os ids dos cômodos e os tetos (o teto esticado conta). */
const idsDe = (p: ProgramaDaCasa): string => p.comodos.map((c) => `${c.id}:${c.teto}`).join(',')
/** Sementes por estratégia e espelho (§2.3: até 24 candidatas por casa com as 6 estratégias). */
const SEMENTES_POR_ESTRATEGIA = 3
/** O programa cresce no máximo tantas vezes até a casa caber nos tetos. */
const CRESCIMENTOS = 8
/**
 * Os tetos somados passam a área dos cômodos por esta folga: com os tetos justos (a conta do §2.2 deixa 12% na 31x15),
 * os cômodos inteiros quase nunca fecham a casa; abaixo disso o programa cresce, como o §2.3 manda.
 */
const FOLGA_DOS_TETOS = 1.15
/**
 * P5.2: da casa deste tamanho para cima o corredor reto não entra. Medido na 31x15 (465 casas): 0 candidatas em 36 casas
 * e de 30 a 850 ms gastos nele (um corredor só não dá porta pela tabela a 10 cômodos, P3a.1). Pedido com `estrategias`
 * manda.
 */
const CASAS_SEM_CORREDOR_RETO = 400
/** A casa com o quintal do fundo fica com pelo menos esta fundura: a frente de 4 (a sala), a barra e os privados de 3. */
const FUNDURA_MINIMA_DA_CASA = 8
const ESTRATEGIAS_DA_CASA_GRANDE: readonly EstrategiaDaPlanta[] = ['hallCentral']
/**
 * 20/12/2026: a casa grande (uma estratégia só, 6 candidatas no máximo) que fica abaixo do mínimo da tela
 * (`plantasNaTela.minimo`, 4) tenta até tantas sementes a mais por espelho. Medido na 31x15 rica moderna (200 sementes):
 * a semente 180 dava 3 plantas; as outras 199 já davam 4 ou mais e não mudam (a reserva só roda abaixo do mínimo).
 */
const SEMENTES_DE_RESERVA = 3
/** Quanto cada cômodo do programa que ficou de fora (o gerador encolheu) tira da nota: a planta com tudo vem antes. */
const PESO_DO_QUE_SAIU = 3

/** A chave da aresta entre as casas `a` e `b` da grade: `2i` = a de `i` com `i + 1`; `2i + 1` = a de `i` com a de baixo. */
export function arestaDaGrade(colunas: number, a: number, b: number): number {
  const lo = Math.min(a, b)
  return Math.max(a, b) - lo === colunas ? 2 * lo + 1 : 2 * lo
}

/** As duas casas da grade de uma aresta. */
export function casasDaArestaNaGrade(colunas: number, chave: number): readonly [number, number] {
  const i = chave >> 1
  return (chave & 1) === 0 ? [i, i + 1] : [i, i + colunas]
}

/** A diferença entre duas plantas: as arestas de parede (portas inclusive) de uma e não da outra, sobre as de alguma. */
export function diferencaEntrePlantas(a: PlantaGerada, b: PlantaGerada): number {
  const sa = new Set(a.paredes)
  const sb = new Set(b.paredes)
  let comum = 0
  for (const x of sa) if (sb.has(x)) comum += 1
  const uniao = sa.size + sb.size - comum
  return uniao === 0 ? 0 : (uniao - comum) / uniao
}

/** A caixa das casas de dentro, se elas formam um retângulo cheio. */
function caixaRetangular(g: GradeDaPlanta): CaixaNaGrade | null {
  let c0 = Number.POSITIVE_INFINITY
  let l0 = Number.POSITIVE_INFINITY
  let c1 = -1
  let l1 = -1
  let n = 0
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] !== 1) continue
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    c0 = Math.min(c0, c)
    c1 = Math.max(c1, c)
    l0 = Math.min(l0, l)
    l1 = Math.max(l1, l)
    n += 1
  }
  if (n === 0) return null
  const caixa = { c0, l0, largura: c1 - c0 + 1, altura: l1 - l0 + 1 }
  return caixa.largura * caixa.altura === n ? caixa : null
}

/** A semente de uma candidata: a mesma vez dá as mesmas plantas. */
const sementeDe = (vez: number, e: number, espelho: boolean, s: number): number =>
  (Math.imul(vez, 7919) + Math.imul(e + 1, 104729) + (espelho ? 15485863 : 0) + Math.imul(s + 1, 32452843)) >>> 0

const somaDoTeto = (p: ProgramaDaCasa): number => p.comodos.reduce((s, c) => s + c.teto, 0)

/** As arestas de parede vizinhas de uma porta, ao longo da linha dela: `k` antes e `k` depois. */
function vizinhasNaLinha(W: number, H: number, arestas: readonly number[], k: number): number[] | null {
  const saida: number[] = []
  const primeira = arestas[0] >> 1
  const ultima = arestas[arestas.length - 1] >> 1
  const emPe = (arestas[0] & 1) === 0
  const pontas: readonly (readonly [number, number])[] = [[primeira, -1], [ultima, 1]]
  for (let d = 1; d <= k; d += 1) {
    for (const [i, sinal] of pontas) {
      const x = (i % W) + (emPe ? 0 : sinal * d)
      const y = Math.floor(i / W) + (emPe ? sinal * d : 0)
      if (x < 0 || y < 0 || x >= W || y >= H) return null
      saida.push(emPe ? arestaLeste(W, x, y) : arestaFundo(W, x, y))
    }
  }
  return saida
}

/**
 * Os anexos de trabalho da planta (P5.1): somados até `anexosAte` da área útil (a casa sem o corredor e o hall),
 * nenhum uso repetido e nenhum maior que a sala de estar. `true` = a planta passa.
 */
function anexosNaMedida(r: Rascunho, o: OpcoesResolvidas): boolean {
  const casasDe = (p: Rascunho['comodos'][number]): number => p.partes.reduce((s, q) => s + q.w * q.h, 0)
  let circulacao = 0
  let deAnexo = 0
  let maior = 0
  let sala = Number.POSITIVE_INFINITY
  const usos = new Set<string>()
  for (const p of r.comodos) {
    const uso = p.comodo.uso
    const casas = casasDe(p)
    if (uso === 'corredor' || uso === 'hall') circulacao += casas
    if (uso === 'salaDeEstar') sala = Math.min(sala, casas)
    // O quintal da sobra (P5.2, decisão do dono) é o resto do lote, não anexo de trabalho: fica fora da conta.
    if (!ANEXOS_DE_TRABALHO.has(uso) || ehQuintalDaSobra(p.comodo)) continue
    if (usos.has(uso)) return false
    usos.add(uso)
    deAnexo += casas
    maior = Math.max(maior, casas)
  }
  return deAnexo <= ((r.W * r.H - circulacao) * o.anexosAte) / 100 && maior <= sala
}

/** A sala de estar até `salaAteOQuarto` vezes a área do maior quarto (P5.2: nada de salão ao lado de cubículos); sem quarto, passa. */
function salaNaMedidaDosQuartos(r: Rascunho, o: OpcoesResolvidas): boolean {
  let maiorQuarto = 0
  let sala = 0
  for (const p of r.comodos) {
    const casas = p.partes.reduce((s, q) => s + q.w * q.h, 0)
    if (p.comodo.uso === 'quarto') maiorQuarto = Math.max(maiorQuarto, casas)
    if (p.comodo.uso === 'salaDeEstar') sala = Math.max(sala, casas)
  }
  return maiorQuarto === 0 || sala <= o.salaAteOQuarto * maiorQuarto
}

/** A validação que BLOQUEIA (§2.5): `true` = a candidata vale. */
function valida(r: Rascunho, portas: readonly PortaDoRascunho[], o: OpcoesResolvidas, reservas: Uint8Array | null): boolean {
  const { W, H, dono } = r
  for (const p of r.comodos) {
    const c = p.comodo
    if (c.uso === 'corredor') {
      const casas = p.partes.reduce((s, q) => s + q.w * q.h, 0)
      if (casas > (W * H * o.corredorMaximo) / 100) return false
      continue
    }
    if (p.partes.length !== 1) return false
    const q = p.partes[0]
    // O quintal da sobra é o fundo do lote de parede a parede: só o mínimo vale (sem teto de proporção nem de lado).
    if (ehQuintalDaSobra(c)) {
      if (Math.min(q.w, q.h) < c.minimo[0] || Math.max(q.w, q.h) < c.minimo[1]) return false
      continue
    }
    if (!cabeNoRet({ alvo: 0, curto: c.minimo[0], longo: c.minimo[1], teto: c.teto, proporcao: o.proporcaoMaxima, ladoMaximo: o.vazioMaximo }, q.w, q.h)) return false
  }
  if (!anexosNaMedida(r, o) || !salaNaMedidaDosQuartos(r, o)) return false
  const paredes = arestasDeParede(r)
  const daParede = new Set(paredes)
  const abertas = new Set(portas.flatMap((p) => p.arestas))
  if (distanciasDaEntrada(r, paredes, abertas).some((d) => d < 0)) return false
  for (const p of portas) {
    const ua = r.comodos[p.a].comodo.uso
    const ub = r.comodos[p.b].comodo.uso
    if (o.banheiroNaoAbreNaCozinha && ((ua === 'banheiro' && ub === 'cozinha') || (ua === 'cozinha' && ub === 'banheiro'))) return false
    const vizinhas = vizinhasNaLinha(W, H, p.arestas, o.portaLongeDoCanto)
    if (vizinhas === null) return false
    for (const v of vizinhas) {
      const [i, j] = casasDaAresta(W, v)
      const par = [dono[i], dono[j]].sort((x, y) => x - y)
      if (!daParede.has(v) || abertas.has(v) || par[0] !== Math.min(p.a, p.b) || par[1] !== Math.max(p.a, p.b)) return false
    }
    if (o.quartoNaoVistoDaRua && (ua === 'quarto' || ub === 'quarto') && vistaDaRua(r, paredes, abertas, p.arestas)) return false
  }
  if (reservas !== null) {
    for (let i = 0; i < dono.length; i += 1) if (reservas[i] === 1 && r.comodos[dono[i]].comodo.modelo !== null) return false
    for (const p of paredes) {
      const [i, j] = casasDaAresta(W, p)
      if (reservas[i] === 1 && reservas[j] === 1) return false
    }
  }
  return true
}

/** A nota (§2.5): área perto da ideal, corredor pequeno, quartos no fundo, poucas portas, proporção perto de 1,5. */
function nota(r: Rascunho, portas: readonly PortaDoRascunho[]): number {
  let n = 0
  let fundo = 0
  let privados = 0
  for (const p of r.comodos) {
    const c = p.comodo
    const casas = p.partes.reduce((s, q) => s + q.w * q.h, 0)
    if (c.uso === 'corredor') {
      n -= (casas / (r.W * r.H)) * 10
      continue
    }
    const q = p.partes[0]
    n -= Math.abs(casas - c.ideal) / Math.max(1, c.ideal)
    n -= Math.abs(Math.max(q.w, q.h) / Math.min(q.w, q.h) - 1.5) * 0.5
    if (c.lugar === 'privado') {
      fundo += (q.y + q.h / 2) / r.H
      privados += 1
    }
  }
  if (privados > 0) n += (2 * fundo) / privados
  n -= portas.length * 0.1
  const usos = (p: PortaDoRascunho): string[] => [r.comodos[p.a].comodo.uso, r.comodos[p.b].comodo.uso]
  if (portas.some((p) => usos(p).includes('cozinha') && (usos(p).includes('salaDeEstar') || usos(p).includes('hall')))) n += 1
  return n
}

interface Contexto {
  readonly grade: GradeDaPlanta
  readonly caixa: CaixaNaGrade
  readonly pedido: PedidoDaPlanta
  readonly opcoes: OpcoesResolvidas
  readonly vez: number
}

/** Do rascunho (quadro local) à planta na grade. */
function naGrade(ctx: Contexto, q: QuadroDaPlanta, r: Rascunho, portas: readonly PortaDoRascunho[], programa: ProgramaDaCasa, estrategia: EstrategiaDaPlanta, semente: number): PlantaGerada {
  const { colunas } = ctx.grade
  const g = (i: number): number => daPlantaAGrade(q, i % r.W, Math.floor(i / r.W))
  const aresta = (chave: number): number => {
    const [i, j] = casasDaAresta(r.W, chave)
    return arestaDaGrade(colunas, g(i), g(j))
  }
  const casas: number[][] = r.comodos.map(() => [])
  for (let i = 0; i < r.dono.length; i += 1) casas[r.dono[i]].push(g(i))
  const comodos = r.comodos.map((p, k) => {
    const cs = casas[k].sort((a, b) => a - b)
    return { comodo: p.comodo, casas: cs, ancora: cs[0] }
  })
  return {
    estrategia,
    espelho: q.espelho,
    semente,
    vez: ctx.vez,
    programa,
    comodos,
    paredes: arestasDeParede(r).map(aresta).sort((a, b) => a - b),
    portas: portas.map((p) => {
      const par: readonly [number, number] = [p.a, p.b]
      return { arestas: p.arestas.map(aresta), comodos: par, aberta: p.aberta }
    }),
    passagens: [...r.passagens].map(aresta).sort((a, b) => a - b),
    nota: nota(r, portas) - Math.max(0, ctx.pedido.programa.comodos.length - programa.comodos.length) * PESO_DO_QUE_SAIU,
    marca: { tipo: programa.tipo, estrategia, vez: ctx.vez, comodos: comodos.map((c) => ({ ancora: c.ancora, uso: c.comodo.uso })) },
  }
}

interface QuintalDoLote {
  readonly comodo: ComodoDoPrograma
  readonly fundo: number
}

/**
 * O quintal do fundo do lote (P5.2, decisão do dono de 19/12: "casa menor, resto vira quintal"). Na casa com
 * `quintalNaSobra` cujos tetos não enchem o lote com a folga, a casa fica na frente, com a maior fundura em que os
 * tetos ainda passam a área dos cômodos pela `FOLGA_DOS_TETOS`, e o fundo vira o quintal: a fundura mínima dele é a do
 * quintal, e a casa fica com pelo menos `FUNDURA_MINIMA_DA_CASA`. Vazio = sem quintal (o lote inteiro é casa).
 *
 * P5.2, tentativa 3: a conta da folga é estimativa, então o quintal uma fileira mais fundo (a casa mais rasa) vem
 * depois, só quando a fundura da conta não fecha, dentro da `FUNDURA_MINIMA_DA_CASA`. Medido na 31x15 pobre moderna
 * (4 quartos, o banheiro e 2 despensas): com o quintal de 4 nenhum rascunho fecha; com o de 5, 12 de 12. As duas se
 * revezando a cada tentativa mudavam a pobre medieval (a casa de 9 de fundo e a oficina de 6x4, rala de móvel: 17%).
 */
function quintaisDoLote(p: ProgramaDaCasa, W: number, H: number, estrategia: EstrategiaDaPlanta, o: OpcoesResolvidas, opcoesParciais: PedidoDaPlanta['opcoes']): QuintalDoLote[] {
  if (!temQuintalNaSobra(p)) return []
  const tetos = somaDoTeto(p)
  const cabe = (fundura: number): boolean => (W * fundura - circulacaoEstimada(estrategia, W, fundura, o)) * FOLGA_DOS_TETOS <= tetos
  if (cabe(H)) return []
  const minimo = o.minimoDoComodo.quintal[0]
  for (let fundo = minimo; H - fundo >= FUNDURA_MINIMA_DA_CASA; fundo += 1) {
    if (!cabe(H - fundo)) continue
    const fundos = H - fundo - 1 >= FUNDURA_MINIMA_DA_CASA ? [fundo, fundo + 1] : [fundo]
    return fundos.flatMap((f) => {
      const comodo = quintalDaSobra(p, W * f, opcoesParciais)
      return comodo === null ? [] : [{ comodo, fundo: f }]
    })
  }
  return []
}

/** Uma candidata: a estratégia no espelho e na semente dados, com o programa ajustado; `null` = sem arrumação. */
function candidata(ctx: Contexto, estrategia: EstrategiaDaPlanta, espelho: boolean, semente: number): PlantaGerada | null {
  const { grade, caixa, pedido, opcoes: o } = ctx
  const q = quadroDaPlanta(grade.colunas, caixa, pedido.entrada.lado, espelho)
  const onde = daGradeAPlanta(q, pedido.entrada.casa)
  if (onde === null || onde.y !== 0) return null
  let reservas: Uint8Array | null = null
  if (pedido.reservas !== undefined) {
    const local = new Uint8Array(q.W * q.H)
    for (let y = 0; y < q.H; y += 1) for (let x = 0; x < q.W; x += 1) local[y * q.W + x] = pedido.reservas[daPlantaAGrade(q, x, y)] === 1 ? 1 : 0
    reservas = local
  }
  const noVao = new Set(pedido.entrada.noVao)
  const sorte = mulberry32(semente)
  const precisa = q.W * q.H - circulacaoEstimada(estrategia, q.W, q.H, o)
  // Cresce até a folga dos tetos, na ordem da fila (P5.1: os quartos a mais, a lista, os anexos até 40%; nunca repete).
  const crescerAteAFolga = (p: ProgramaDaCasa): ProgramaDaCasa => {
    let atual = p
    for (let k = 0; k < CRESCIMENTOS && somaDoTeto(atual) < precisa * FOLGA_DOS_TETOS; k += 1) {
      const maior = crescerOPrograma(atual, pedido.opcoes)
      if (maior === null) break
      atual = maior
    }
    return atual
  }
  const programa = crescerAteAFolga(pedido.programa)
  const tentar = (p: ProgramaDaCasa, vezes: number): PlantaGerada | null => {
    const doLote = { W: q.W, H: q.H, ex: onde.x, comodos: p.comodos, opcoes: o, sorte, padrao: p.padrao }
    // Sem quintal, o lote inteiro; com ele, a fundura da conta e, só se ela não fechar, a seguinte com metade das
    // tentativas (`quintaisDoLote`).
    const quintais = quintaisDoLote(p, q.W, q.H, estrategia, o, pedido.opcoes)
    const rodadas: { quintal: QuintalDoLote | undefined; vezes: number }[] =
      quintais.length === 0 ? [{ quintal: undefined, vezes }] : quintais.map((quintal, k) => ({ quintal, vezes: k === 0 ? vezes : Math.ceil(vezes / 2) }))
    for (const rodada of rodadas) {
      const ctxDoLote = rodada.quintal === undefined ? doLote : { ...doLote, quintal: rodada.quintal }
      for (let t = 0; t < rodada.vezes; t += 1) {
        const r = tentarEstrategia(estrategia, ctxDoLote)
        if (r === null) continue
        const portas = porAsPortas(r, o, sorte, p.padrao)
        if (portas === null || !valida(r, portas, o, reservas)) continue
        const planta = naGrade(ctx, q, r, portas, p, estrategia, semente)
        if (!planta.paredes.some((a) => noVao.has(a))) return planta
      }
    }
    return null
  }
  const primeira = tentar(programa, TENTATIVAS)
  if (primeira !== null) return primeira
  // §2.3: faixa grande demais para os tetos, o programa cresce; nada cabe, tira o último (no máximo 3 vezes).
  const maior = crescerOPrograma(programa, pedido.opcoes)
  const comMais = maior === null ? null : tentar(maior, TENTATIVAS / 2)
  if (comMais !== null) return comMais
  // P5.1: depois de tirar um cômodo, o programa cresce de novo até a folga (saiu o banheiro da casa pobre de 18x12, o
  // quarto a mais e o jantar voltam); o mesmo programa não se tenta duas vezes.
  const tentados = new Set([idsDe(programa), maior === null ? '' : idsDe(maior)])
  let menor: ProgramaDaCasa | null = programa
  let encolhidos = 0
  while (encolhidos < ENCOLHIMENTOS && menor !== null) {
    const antes: ProgramaDaCasa = menor
    menor = encolherOPrograma(menor, pedido.opcoes)
    if (menor === null) break
    // 19/12: no moderno, tirar os opcionais para o banheiro caber não gasta um encolhimento (a pobre de 18x12 que
    // ainda não fecha com ele tenta sem ele, como antes, e sem a oficina no lugar).
    if (antes.semOpcionais === true || menor.semOpcionais !== true) encolhidos += 1
    const deNovo = crescerAteAFolga(menor)
    const chave = idsDe(deNovo)
    if (tentados.has(chave)) continue
    tentados.add(chave)
    const comMenos = tentar(deNovo, TENTATIVAS)
    if (comMenos !== null) return comMenos
  }
  return null
}

/** A escolha diversa (§2.5): a de melhor nota; depois a mais diferente das já escolhidas, acima da `diferencaMinima`. */
export function escolherDiferentes(candidatas: readonly PlantaGerada[], o: OpcoesResolvidas): PlantaGerada[] {
  const ordem = [...candidatas].sort((a, b) => b.nota - a.nota)
  const primeira = ordem[0]
  if (primeira === undefined) return []
  const escolhidas = [primeira]
  const estrategias = new Set(ordem.map((c) => c.estrategia))
  while (escolhidas.length < o.plantasNaTela) {
    const usadas = new Set(escolhidas.map((c) => c.estrategia))
    const espelhoLiberado = [...estrategias].every((e) => usadas.has(e))
    let melhor: { c: PlantaGerada; dif: number } | null = null
    for (const c of ordem) {
      if (escolhidas.includes(c) || (c.espelho && !espelhoLiberado)) continue
      const dif = Math.min(...escolhidas.map((e) => diferencaEntrePlantas(c, e)))
      if (dif < o.diferencaMinima / 100) continue
      const chave = Math.round(dif * 100) + (usadas.has(c.estrategia) ? 0 : 0.5)
      const chaveDoMelhor = melhor === null ? Number.NEGATIVE_INFINITY : Math.round(melhor.dif * 100) + (usadas.has(melhor.c.estrategia) ? 0 : 0.5)
      if (chave > chaveDoMelhor) melhor = { c, dif }
    }
    if (melhor === null) break
    escolhidas.push(melhor.c)
  }
  return escolhidas
}

/** A recusa da casa antes de gerar: não é retângulo, é pequena ou a entrada não está na borda dela. */
function recusaDaCasa(grade: GradeDaPlanta, caixa: CaixaNaGrade | null, entrada: EntradaDaPlanta, o: OpcoesResolvidas): RecusaDaPlanta | null {
  if (caixa === null) return 'naoRetangular'
  if (caixa.largura * caixa.altura < o.casasParaAPlanta || Math.min(caixa.largura, caixa.altura) < o.menorLadoDaPlanta) return 'pequena'
  const c = entrada.casa % grade.colunas
  const l = Math.floor(entrada.casa / grade.colunas)
  const naBorda =
    (entrada.lado === 'sul' && l === caixa.l0 + caixa.altura - 1) ||
    (entrada.lado === 'norte' && l === caixa.l0) ||
    (entrada.lado === 'leste' && c === caixa.c0 + caixa.largura - 1) ||
    (entrada.lado === 'oeste' && c === caixa.c0)
  const dentro = c >= caixa.c0 && c < caixa.c0 + caixa.largura && l >= caixa.l0 && l < caixa.l0 + caixa.altura
  return naBorda && dentro ? null : 'semEntrada'
}

/** As candidatas de todas as estratégias, espelhos e sementes, sem a escolha. */
/** A casa grande abaixo do mínimo da tela: as sementes de reserva, espelho por espelho, até chegar a ele. */
function reservaDaCasaGrande(ctx: Contexto, candidatas: PlantaGerada[]): void {
  const minimo = FAIXAS_DA_PLANTA.plantasNaTela.minimo
  for (let s = SEMENTES_POR_ESTRATEGIA; s < SEMENTES_POR_ESTRATEGIA + SEMENTES_DE_RESERVA; s += 1) {
    for (const estrategia of ESTRATEGIAS_DA_CASA_GRANDE) {
      const e = ESTRATEGIAS_DO_P3A.indexOf(estrategia)
      for (const espelho of [false, true]) {
        if (candidatas.length >= minimo) return
        const c = candidata(ctx, estrategia, espelho, sementeDe(ctx.vez, e, espelho, s))
        if (c !== null) candidatas.push(c)
      }
    }
  }
}

export function candidatasDaCasa(grade: GradeDaPlanta, pedido: PedidoDaPlanta): { candidatas: PlantaGerada[]; recusa: RecusaDaPlanta | null } {
  const opcoes = opcoesDaPlanta(pedido.opcoes)
  const caixa = caixaRetangular(grade)
  const recusa = recusaDaCasa(grade, caixa, pedido.entrada, opcoes)
  if (recusa !== null || caixa === null) return { candidatas: [], recusa: recusa ?? 'naoRetangular' }
  const vez = pedido.vez ?? 1
  const ctx: Contexto = { grade, caixa, pedido, opcoes, vez }
  const candidatas: PlantaGerada[] = []
  const grande = caixa.largura * caixa.altura >= CASAS_SEM_CORREDOR_RETO
  const estrategias = pedido.estrategias ?? (grande ? ESTRATEGIAS_DA_CASA_GRANDE : ESTRATEGIAS_DO_P3A)
  estrategias.forEach((estrategia) => {
    const e = ESTRATEGIAS_DO_P3A.indexOf(estrategia)
    for (const espelho of [false, true]) {
      for (let s = 0; s < SEMENTES_POR_ESTRATEGIA; s += 1) {
        const c = candidata(ctx, estrategia, espelho, sementeDe(vez, e, espelho, s))
        if (c !== null) candidatas.push(c)
      }
    }
  })
  if (grande && pedido.estrategias === undefined) reservaDaCasaGrande(ctx, candidatas)
  return { candidatas, recusa: candidatas.length === 0 ? 'semArrumacao' : null }
}

/** As plantas da casa: de 4 a 6 diferentes, a melhor primeiro; ou a recusa. */
export function gerarPlantas(grade: GradeDaPlanta, pedido: PedidoDaPlanta): PlantasDaCasa {
  const { candidatas, recusa } = candidatasDaCasa(grade, pedido)
  if (recusa !== null) return { plantas: [], recusa }
  return { plantas: escolherDiferentes(candidatas, opcoesDaPlanta(pedido.opcoes)), recusa: null }
}
