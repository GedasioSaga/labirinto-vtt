import { mulberry32 } from '../../../lib/dados3d/acaso'
import type { PlantaDaCasa } from '../../../types/mapa/regioesEAreas'
import type { GradeDaSala, Lado } from '../gradeDaSala'
import { ACESSO_SEM_CORREDOR } from './acesso'
import { arestaDaGrade, casasDaArestaNaGrade } from './arestaDaGrade'
import { arestasDeParede } from './corredor'
import { circulacaoEstimada, tentarEmFaixas, tentarEstrategia, type ContextoDaTentativa } from './estrategias'
import type { JeitoDaCasa } from './faixas'
import { FAIXAS_DA_PLANTA, opcoesDaPlanta, type OpcoesDaPlanta, type OpcoesResolvidas } from './limitesDaPlanta'
import { distanciasDaEntrada, porAsPortas, vistaDaRua, type PortaDoRascunho } from './portas'
import { ANEXOS_DE_TRABALHO, anexosParaOQuintal, casaQueOLotePede, crescerOPrograma, ehQuintalDaSobra, encolherOPrograma, programaDaCasa, quintalDaSobra, semOsOpcionais, temQuintalNaSobra, type ComodoDoPrograma, type ProgramaDaCasa, type UsoDoComodo } from './programa'
import { daGradeAPlanta, daPlantaAGrade, quadroDaPlanta, type CaixaNaGrade, type QuadroDaPlanta } from './quadroDaPlanta'
import { arestaFundo, arestaLeste, casasDaAresta, ESTRATEGIAS_DA_PLANTA, ESTRATEGIAS_DO_P3A, type EstrategiaDaPlanta, type Rascunho } from './rascunho'
import { aprovadaPeloDono } from './casasAprovadas'
import { banheiroEncostaNaSala, conferirCasa, NUMEROS_DA_CASA, type FaltaDaCasa } from './reguaDaCasa'
import { cabeOUsoMisto, opcoesDoSalao, semCorredorEm, temCota } from './salaoNaTela'
import { cabeNoRet, type Ret } from './treemap'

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
   * As arestas da grade (chaves de `arestaDaGrade`) em que uma parede terminaria no vão de uma porta de fora ou na
   * beirada dele (`vaoDaPorta.ts`): nenhuma planta as usa. Ausente = ninguém conferiu a porta.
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
  /** Quantas faltas ela tem na régua da casa (`reguaDaCasa.ts`); 0 = casa bem dividida. */
  readonly faltas: number
  /** Só entra na tela que as outras não enchem: o banheiro dela encosta na sala. */
  readonly porUltimo?: boolean
  readonly marca: PlantaDaCasa
}

export type RecusaDaPlanta = 'naoRetangular' | 'pequena' | 'semEntrada' | 'semArrumacao'

export interface PlantasDaCasa {
  readonly plantas: readonly PlantaGerada[]
  readonly recusa: RecusaDaPlanta | null
}

/** Tentativas por candidata antes de mexer no programa (cada uma experimenta vários moldes; P5.1: eram 6). */
const TENTATIVAS = 8
/** Quantas casas em faixas (`faixas.ts`) se tentam antes dos moldes de encher por área. */
const TENTATIVAS_EM_FAIXAS = 4
/**
 * Quantos cômodos a casa em faixas perde até caber no lote. A de salão tem menos parede para dar porta, e a de corredor de
 * 1 casa não passa de 8 em reta (item 9): com 6 a menos, a moderna média de 31x15 ficava com 3 plantas em 2,5 s; com 9,
 * 6 plantas em 0,5 s.
 */
const ENCOLHIMENTOS_EM_FAIXAS = 9
/** Quantas tentativas a mais a candidata que já fechou ganha para sair sem falta na régua da casa. */
const TENTATIVAS_PELA_REGUA = 8
/** Quantos cômodos o gerador tira, um por vez, antes de desistir (P5.1: eram 3). */
const ENCOLHIMENTOS = 4

/** A chave de um programa: os ids dos cômodos e os tetos (o teto esticado conta). */
const idsDe = (p: ProgramaDaCasa): string => p.comodos.map((c) => `${c.id}:${c.teto}`).join(',')
/** Sementes por estratégia e espelho (§2.3: até 24 candidatas por casa com as 6 estratégias). */
const SEMENTES_POR_ESTRATEGIA = 3
/**
 * O jeito da casa em faixas de cada candidata (24/12/2026), na ordem espelho e semente: seis casas diferentes por
 * estratégia, em vez de seis sorteios que caíam na mesma. Na casa em pé só a cozinha muda de lugar; o resto é a ordem dos
 * cômodos nas duas filas.
 */
const JEITOS_DA_CASA: readonly JeitoDaCasa[] = [
  { ponta: 'nenhuma', cozinhaAtras: false },
  { ponta: 'sala', cozinhaAtras: true },
  { ponta: 'cozinha', cozinhaAtras: false },
  { ponta: 'nenhuma', cozinhaAtras: true },
  { ponta: 'sala', cozinhaAtras: false },
  { ponta: 'cozinha', cozinhaAtras: true },
]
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
 * 24/12/2026: as candidatas vêm em rodadas de `SEMENTES_POR_ESTRATEGIA` por espelho e estratégia (a segunda põe em cada
 * espelho os jeitos que faltaram nele). Até a `RODADAS_PARA_A_TELA_CHEIA`, enquanto a tela não tem as casas diferentes
 * que pede; dali em diante, só enquanto não tem o mínimo dela: a casa que comporta uma planta não sai sem nenhuma.
 */
const RODADAS_PARA_A_TELA_CHEIA = 2
const RODADAS_DE_CANDIDATAS = 8
/** A planta com falta só entra na tela que tem menos plantas que isto: duas boas valem mais que quatro com a cozinha longe. */
const COM_FALTA_ATE = 2
/**
 * Quando nenhuma outra chega à `diferencaMinima`, a segunda planta pode ser mais parecida, até este tanto: na 10x8 moderna
 * só a cozinha e o banheiro trocam de lugar (24/12/2026).
 */
const DIFERENCA_DA_SEGUNDA = 0.15
/** Quanto cada cômodo do programa que ficou de fora (o gerador encolheu) tira da nota: a planta com tudo vem antes. */
const PESO_DO_QUE_SAIU = 3

export { arestaDaGrade, casasDaArestaNaGrade }

/** O que serve para comparar duas plantas da mesma casa: a grade em que as duas moram. */
export type GradeDaComparacao = Pick<GradeDaPlanta, 'colunas' | 'linhas'>

/** O uso de cada casa da grade nesta planta; '' = fora da casa. */
function usosNaGrade(p: PlantaGerada, g: GradeDaComparacao): (UsoDoComodo | '')[] {
  const usos = new Array<UsoDoComodo | ''>(g.colunas * g.linhas).fill('')
  for (const c of p.comodos) for (const i of c.casas) usos[i] = c.comodo.uso
  return usos
}

/**
 * Quanto duas plantas são CASAS diferentes (0 a 1), como quem mestra vê: a parte da casa em que o cômodo de uma não é o
 * do mesmo lugar na outra. A mesma casa espelhada (de lado ou de frente para trás) é a mesma casa, e o quintal que as duas
 * têm no mesmo lugar não conta. Até 24/12/2026 a conta era a das paredes, e o espelho passava por outra casa.
 */
export function diferencaEntreCasas(a: PlantaGerada, b: PlantaGerada, g: GradeDaComparacao): number {
  const doPar = DIFERENCAS.get(a) ?? new WeakMap<PlantaGerada, number>()
  DIFERENCAS.set(a, doPar)
  const feita = doPar.get(b)
  if (feita !== undefined) return feita
  const d = diferencaDosUsos(usosNaGrade(a, g), usosNaGrade(b, g), g)
  doPar.set(b, d)
  return d
}
/** As diferenças já contadas: a escolha da tela roda a cada rodada, com as mesmas plantas. */
const DIFERENCAS = new WeakMap<PlantaGerada, WeakMap<PlantaGerada, number>>()

/** Como está, espelhada de lado e espelhada de frente para trás. */
const ESPELHOS_DA_COMPARACAO: readonly (readonly [deLado: boolean, deFundo: boolean])[] = [[false, false], [true, false], [false, true]]

/** A mesma conta, dos usos casa a casa; '' = fora da casa. */
function diferencaDosUsos(ua: readonly (UsoDoComodo | '')[], ub: readonly (UsoDoComodo | '')[], { colunas }: GradeDaComparacao): number {
  const naCasa: number[] = []
  let [x1, x2, y1, y2] = [colunas, 0, ua.length, 0]
  for (let i = 0; i < ua.length; i += 1) {
    if (ua[i] === '') continue
    naCasa.push(i)
    const [x, y] = [i % colunas, Math.floor(i / colunas)]
    x1 = Math.min(x1, x)
    x2 = Math.max(x2, x)
    y1 = Math.min(y1, y)
    y2 = Math.max(y2, y)
  }
  let maior = 0
  for (const [deLado, deFundo] of ESPELHOS_DA_COMPARACAO) {
    let casas = 0
    let comum = 0
    for (const i of naCasa) {
      const [x, y] = [i % colunas, Math.floor(i / colunas)]
      const u = ub[(deFundo ? y1 + y2 - y : y) * colunas + (deLado ? x1 + x2 - x : x)]
      if (ua[i] === 'quintal' && u === 'quintal') continue
      casas += 1
      if (ua[i] === u) comum += 1
    }
    maior = Math.max(maior, casas === 0 ? 1 : comum / casas)
  }
  return 1 - maior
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

/**
 * A sala nunca menor que o maior quarto (24/12/2026, regra 2 da referência) e até `salaAteOQuarto` vezes a área dele
 * (P5.2: nada de salão ao lado de cubículos) ou até o ideal dela, o que for maior: ao lado do quarto pobre de 12 casas, a
 * sala de 30 é a sala de sempre. Sem quarto, passa.
 */
function salaNaMedidaDosQuartos(r: Rascunho, o: OpcoesResolvidas): boolean {
  let maiorQuarto = 0
  let sala = 0
  let ideal = 0
  for (const p of r.comodos) {
    const casas = p.partes.reduce((s, q) => s + q.w * q.h, 0)
    if (p.comodo.uso === 'quarto') maiorQuarto = Math.max(maiorQuarto, casas)
    if (p.comodo.uso !== 'salaDeEstar') continue
    sala = Math.max(sala, casas)
    ideal = Math.max(ideal, p.comodo.ideal)
  }
  return maiorQuarto === 0 || sala === 0 || (sala >= maiorQuarto && sala <= Math.max(ideal, o.salaAteOQuarto * maiorQuarto))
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
    // O quintal da sobra é o resto do lote: quem o recorta (`quintaisDoLote`) já garante a largura das faixas dele.
    if (ehQuintalDaSobra(c)) continue
    if (p.partes.length !== 1) return false
    const q = p.partes[0]
    if (!cabeNoLugar(c, q, o)) return false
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
    if (ehQuintalDaSobra(c)) continue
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
  /** O quintal pode passar da área da casa: só no lote em que nenhuma casa chega à metade dele. */
  readonly quintalLivre?: boolean
  /** As casas boas que já há para a tela: a candidata nova é outra casa, com pelo menos `diferente` de diferença (0 a 1). */
  readonly vistas?: readonly PlantaGerada[]
  readonly diferente?: number
}

/** Uma planta com as faltas dela na régua da casa. */
interface PlantaConferida {
  readonly planta: PlantaGerada
  readonly faltas: readonly FaltaDaCasa[]
}

/** Do rascunho (quadro local) à planta na grade, já conferida. */
function naGrade(ctx: Contexto, q: QuadroDaPlanta, r: Rascunho, portas: readonly PortaDoRascunho[], programa: ProgramaDaCasa, estrategia: EstrategiaDaPlanta, semente: number): PlantaConferida {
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
  const semFaltas = {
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
    nota: nota(r, portas) - (programa.tipo === ctx.pedido.programa.tipo ? Math.max(0, ctx.pedido.programa.comodos.length - programa.comodos.length) * PESO_DO_QUE_SAIU : 0),
    faltas: 0,
    // O tipo da marca é o que o mestre pediu: a casa de uso misto segue sendo a casa de família dele.
    marca: { tipo: ctx.pedido.programa.tipo, estrategia, vez: ctx.vez, comodos: comodos.map((c) => ({ ancora: c.ancora, uso: c.comodo.uso })) },
  }
  const faltas = conferirCasa({ planta: semFaltas, grade: ctx.grade, entrada: ctx.pedido.entrada, epoca: programa.epoca, padrao: programa.padrao })
  return { planta: { ...semFaltas, faltas: faltas.length, porUltimo: !aprovadaPeloDono(ctx.pedido.programa, [ctx.caixa.largura, ctx.caixa.altura]) && banheiroEncostaNaSala(comodos, ctx.grade.colunas) }, faltas }
}

/** O lado da cabana de um cômodo só: a cama de um lado, a mesa do outro e o fogo no meio. */
const MENOR_LADO_DA_CABANA = 4
/** Trocas de lugar entre dois cômodos que a planta com falta ganha, no máximo. */
const TROCAS_PELA_REGUA = 3
/** Quem se troca por causa de cada falta: o cômodo dela e os que ela quer por perto. */
const DE_COMER_E_GUARDAR: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['cozinha', 'jantar', 'despensa', 'adega'])

/**
 * 24/12/2026: a planta que já vale mas tem falta na régua troca dois cômodos de lugar (o que cabe no lugar do outro),
 * com as portas de novo, enquanto as faltas caem: a mesa que ficou do outro lado da sala vem para o lado da cozinha.
 */
function acertarPelaRegua(ctx: Contexto, r0: Rascunho, primeira: PlantaConferida, montar: (r: Rascunho) => PlantaConferida | null): PlantaConferida {
  let r = r0
  let atual = primeira
  for (let n = 0; n < TROCAS_PELA_REGUA && atual.faltas.length > 0; n += 1) {
    const usos = new Set(atual.faltas.map((f) => f.uso))
    const porPerto = atual.faltas.some((f) => f.regra === 'cozinhaLonge' || f.regra === 'despensaLonge')
    const culpado = (c: ComodoDoPrograma): boolean => usos.has(c.uso) || (porPerto && DE_COMER_E_GUARDAR.has(c.uso))
    let melhor: { r: Rascunho; feita: PlantaConferida } | null = null
    for (const [i, j] of paresTrocaveis(r, ctx.opcoes, culpado)) {
      const trocado = { ...r, comodos: r.comodos.map((p, k) => (k === i ? { ...p, comodo: r.comodos[j].comodo } : k === j ? { ...p, comodo: r.comodos[i].comodo } : p)) }
      const feita = montar(trocado)
      if (feita !== null && feita.faltas.length < (melhor?.feita ?? atual).faltas.length) melhor = { r: trocado, feita }
      if (feita !== null && feita.faltas.length === 0) return feita
    }
    if (melhor === null) return atual
    r = melhor.r
    atual = melhor.feita
  }
  return atual
}

/** Os pares de cômodos em que cada um cabe no lugar do outro e um deles tem culpa na falta. */
function paresTrocaveis(r: Rascunho, o: OpcoesResolvidas, culpado: (c: ComodoDoPrograma) => boolean): [number, number][] {
  const soltos = r.comodos.map((_, k) => k).filter((k) => r.comodos[k].partes.length === 1 && !FIXOS_NA_TROCA.has(r.comodos[k].comodo.uso) && !ehQuintalDaSobra(r.comodos[k].comodo))
  const saida: [number, number][] = []
  for (const i of soltos) {
    for (const j of soltos) {
      const a = r.comodos[i]
      const b = r.comodos[j]
      if (j > i && a.comodo.uso !== b.comodo.uso && (culpado(a.comodo) || culpado(b.comodo)) && cabeNoLugar(a.comodo, b.partes[0], o) && cabeNoLugar(b.comodo, a.partes[0], o)) saida.push([i, j])
    }
  }
  return saida
}
const FIXOS_NA_TROCA: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['hall', 'corredor'])
const cabeNoLugar = (c: ComodoDoPrograma, q: Ret, o: OpcoesResolvidas): boolean =>
  cabeNoRet({ alvo: 0, curto: c.minimo[0], longo: c.minimo[1], teto: c.teto, proporcao: o.proporcaoMaxima, ladoMaximo: o.vazioMaximo }, q.w, q.h)

interface QuintalDoLote {
  readonly comodo: ComodoDoPrograma
  /** O retângulo da casa no lote, colado à rua; o resto é o quintal. */
  readonly casa: Ret
}

/** A casa com quintal do lado fica com pelo menos esta largura (a sala de 4 e a cozinha ou o quarto de 3). */
const LARGURA_MINIMA_DA_CASA = 7
/** A faixa do quintal do lado da casa: menos que isto é beco. */
const FAIXA_DO_LADO = 3
/** Quantos recortes da casa estreita se tentam, do mais perto de 3:2. */
const RECORTES_DA_CASA = 2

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
function quintaisDoLote(p: ProgramaDaCasa, W: number, H: number, ex: number, estrategia: EstrategiaDaPlanta, o: OpcoesResolvidas, opcoesParciais: PedidoDaPlanta['opcoes']): QuintalDoLote[] {
  if (!temQuintalNaSobra(p)) return []
  const tetos = somaDoTeto(p)
  const naLargura = (largura: number, fundura: number): boolean => (largura * fundura - circulacaoEstimada(estrategia, largura, fundura, o)) * FOLGA_DOS_TETOS <= tetos
  const cabe = (fundura: number): boolean => naLargura(W, fundura)
  if (cabe(H)) return []
  const comQuintal = (casa: Ret): QuintalDoLote[] => {
    const comodo = quintalDaSobra(p, W * H - casa.w * casa.h, opcoesParciais)
    return comodo === null ? [] : [{ comodo, casa }]
  }
  const minimo = o.minimoDoComodo.quintal[0]
  for (let fundo = minimo; H - fundo >= FUNDURA_MINIMA_DA_CASA; fundo += 1) {
    if (!cabe(H - fundo)) continue
    const fundos = H - fundo - 1 >= FUNDURA_MINIMA_DA_CASA ? [fundo, fundo + 1] : [fundo]
    return fundos.flatMap((f) => comQuintal({ x: 0, y: 0, w: W, h: H - f }))
  }
  return casasEstreitas(W, H, ex, minimo, naLargura).flatMap(comQuintal)
}

/**
 * 24/12/2026: a casa pequena num lote largo. A casa de parede a parede tem pelo menos 8 de fundo, e na de 31 de largura
 * isso eram 248 casas: com o quarto pobre no tamanho dele, nenhuma planta fechava. Aqui a casa também estreita, e o
 * quintal fica do lado dela (e no fundo, quando sobra fundo para ele). A casa encosta num canto do lote, ou no meio, em
 * volta da porta da rua.
 */
function casasEstreitas(W: number, H: number, ex: number, fundoMinimo: number, cabe: (largura: number, fundura: number) => boolean): Ret[] {
  const recortes: { casa: Ret; nota: number }[] = []
  const funduras = H - fundoMinimo >= FUNDURA_MINIMA_DA_CASA ? Array.from({ length: H - fundoMinimo - FUNDURA_MINIMA_DA_CASA + 1 }, (_, k) => FUNDURA_MINIMA_DA_CASA + k) : [H]
  for (const h of funduras) {
    let w = W - FAIXA_DO_LADO
    while (w >= LARGURA_MINIMA_DA_CASA && !cabe(w, h)) w -= 1
    if (w < LARGURA_MINIMA_DA_CASA) continue
    // A porta da rua com pelo menos 1 casa de cada lado; a faixa do outro lado só existe com o fundo (senão, dois quintais).
    const serve = (x: number): boolean => ex > x && ex < x + w - 1 && (x === 0 || x >= FAIXA_DO_LADO) && (x + w === W || W - x - w >= FAIXA_DO_LADO) && (h < H || x === 0 || x + w === W)
    const x = [0, W - w, Math.min(W - w - FAIXA_DO_LADO, Math.max(FAIXA_DO_LADO, ex - (w >> 1)))].find(serve)
    if (x !== undefined) recortes.push({ casa: { x, y: 0, w, h }, nota: Math.abs(Math.max(w, h) / Math.min(w, h) - 1.5) })
  }
  return recortes.sort((a, b) => a.nota - b.nota).slice(0, RECORTES_DA_CASA).map((r) => r.casa)
}

/** Uma candidata em obra: o quadro dela, a sorte e quem confere o rascunho e o leva à grade. */
interface CandidataEmObra {
  readonly ctx: Contexto
  readonly estrategia: EstrategiaDaPlanta
  readonly q: QuadroDaPlanta
  /** A casa da porta da rua no quadro. */
  readonly ex: number
  readonly sorte: () => number
  readonly jeito: JeitoDaCasa
  /** A forma da casa de salão. */
  readonly forma: number
  /** As colunas da fileira da rua em que nenhuma parede nasce (`ContextoDaTentativa.noVao`). */
  readonly colunasNoVao: ReadonlySet<number>
  /** A tela já tem esta casa (`ContextoDaTentativa.repetida`). */
  readonly repetida: ContextoDaTentativa['repetida']
  readonly montar: (r: Rascunho, p: ProgramaDaCasa) => PlantaConferida | null
}

/** A planta de menos faltas das duas; no empate, a primeira. */
const aMelhor = (a: PlantaGerada | null, b: PlantaGerada | null): PlantaGerada | null => (a === null || (b !== null && b.faltas < a.faltas) ? b : a)

/** A casa com loja em que a porta da rua abre noutro cômodo: o freguês atravessaria a casa (24/12/2026). */
function lojaNosFundos(r: Rascunho, portas: readonly PortaDoRascunho[], entrada: number): boolean {
  const loja = r.comodos.findIndex((c) => c.comodo.uso === 'loja')
  const naRua = r.dono[entrada]
  const peloHall = r.comodos[naRua]?.comodo.uso === 'hall' && portas.some((p) => (p.a === naRua && p.b === loja) || (p.b === naRua && p.a === loja))
  return loja >= 0 && naRua !== loja && !peloHall
}

/** Quem desenha a candidata: as faixas (`faixas.ts`), como se desenha uma casa, ou os moldes, que enchem o lote por área. */
type ComoSeDesenha = 'faixas' | 'moldes'

/** Quem diz se a casa em faixas é uma das que a tela já tem, espelhada ou não; `undefined` = não há nenhuma ainda. */
function casaRepetida({ grade, vistas = [], opcoes, diferente = opcoes.diferencaMinima / 100 }: Contexto, q: QuadroDaPlanta): ContextoDaTentativa['repetida'] {
  if (vistas.length === 0) return undefined
  const quadro = { colunas: q.W, linhas: q.H }
  const noQuadro = vistas.map((p) => {
    const usos = usosNaGrade(p, grade)
    return Array.from({ length: q.W * q.H }, (_, i) => usos[daPlantaAGrade(q, i % q.W, Math.floor(i / q.W))])
  })
  return (casa, postos) => {
    const usos = new Array<UsoDoComodo | ''>(q.W * q.H).fill('quintal')
    for (const p of postos) for (const r of p.partes) for (let y = r.y; y < r.y + r.h; y += 1) usos.fill(p.comodo.uso, y * q.W + casa.x + r.x, y * q.W + casa.x + r.x + r.w)
    return noQuadro.some((v) => diferencaDosUsos(usos, v, quadro) < diferente)
  }
}

/** Uma candidata: a estratégia no espelho e na semente dados, com o programa ajustado; `null` = sem arrumação. */
function candidata(daCasa: Contexto, estrategia: EstrategiaDaPlanta, espelho: boolean, s: number, como: ComoSeDesenha): PlantaGerada | null {
  const semente = sementeDe(daCasa.vez, ESTRATEGIAS_DA_PLANTA.indexOf(estrategia), espelho, s)
  const forma = Math.floor(s / SEMENTES_POR_ESTRATEGIA) * JEITOS_DA_CASA.length + (espelho ? SEMENTES_POR_ESTRATEGIA : 0) + (s % SEMENTES_POR_ESTRATEGIA)
  const misto = estrategia === 'salao' && forma % 2 === 1 ? programaMisto(daCasa) : null
  const opcoes = estrategia === 'salao' ? opcoesDoSalao(daCasa.pedido.programa.epoca, opcoesDoTipo(misto?.tipo ?? daCasa.pedido.programa.tipo, daCasa.opcoes)) : daCasa.opcoes
  const ctx: Contexto = { ...daCasa, opcoes }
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
  const colunasNoVao = new Set<number>()
  if (noVao.size > 0) for (let x = 1; x < q.W; x += 1) if (noVao.has(arestaDaGrade(grade.colunas, daPlantaAGrade(q, x - 1, 0), daPlantaAGrade(q, x, 0)))) colunasNoVao.add(x)
  const vez: CandidataEmObra = {
    ctx,
    estrategia,
    q,
    ex: onde.x,
    sorte,
    jeito: JEITOS_DA_CASA[((espelho ? SEMENTES_POR_ESTRATEGIA : 0) + s) % JEITOS_DA_CASA.length],
    forma,
    colunasNoVao,
    repetida: casaRepetida(ctx, q),
    montar: (r, p) => {
      const portas = porAsPortas(r, o, sorte, p.padrao)
      if (portas === null || lojaNosFundos(r, portas, onde.x) || !valida(r, portas, o, reservas)) return null
      const feita = naGrade(ctx, q, r, portas, p, estrategia, semente)
      // O depósito do mercador encosta na loja, sempre (item 16): a planta em que ele ficou longe nem conta.
      return feita.planta.paredes.some((a) => noVao.has(a)) || feita.faltas.some((f) => f.regra === 'depositoLongeDaLoja') ? null : feita
    },
  }
  const programa = misto ?? (estrategia === 'salao' ? semMesaAParte(pedido.programa) : crescerAteAFolga(vez, pedido.programa))
  if (estrategia === 'salao') return noSalao(vez, programa)
  return como === 'faixas' ? emFaixas(vez, programa) : nosMoldes(vez, programa)
}

/** O programa da casa de uso misto (o cômodo da casa, a alcova e a despensa); `null` = a casa não é pobre nem pequena. */
function programaMisto({ pedido, opcoes }: Contexto): ProgramaDaCasa | null {
  const p = pedido.programa
  return p.tipo === 'familia' && cabeOUsoMisto(p, opcoes) ? programaDaCasa('umComodo', p.epoca, p.padrao, p.casas, pedido.opcoes) : null
}

/** No medieval come-se no salão: a casa de salão não tem sala de jantar. */
function semMesaAParte(p: ProgramaDaCasa): ProgramaDaCasa {
  const fica = (c: ComodoDoPrograma): boolean => p.epoca !== 'medieval' || c.uso !== 'jantar'
  return { ...p, comodos: p.comodos.filter(fica), proximos: p.proximos.filter(fica) }
}

/** Cresce até a folga dos tetos, na ordem da fila (P5.1: os quartos a mais, a lista, os anexos até 40%; nunca repete). */
function crescerAteAFolga({ ctx, estrategia, q }: CandidataEmObra, p: ProgramaDaCasa): ProgramaDaCasa {
  const precisa = q.W * q.H - circulacaoEstimada(estrategia, q.W, q.H, ctx.opcoes)
  let atual = p
  for (let k = 0; k < CRESCIMENTOS && somaDoTeto(atual) < precisa * FOLGA_DOS_TETOS; k += 1) {
    const maior = crescerOPrograma(atual, ctx.pedido.opcoes)
    if (maior === null) break
    atual = maior
  }
  return atual
}

/** O que os itens 12 e 13 do conselho pedem de quem desenha a casa; a casa que o dono já aprovou segue como era. */
function doConselho({ caixa, pedido, quintalLivre }: Contexto, p: ProgramaDaCasa): Pick<ContextoDaTentativa, 'comodos' | 'salaDoQuarto' | 'quartoPorQuarto' | 'casaMinima'> {
  if (aprovadaPeloDono(pedido.programa, [caixa.largura, caixa.altura])) return { comodos: p.comodos }
  const { salaDoRico, quartoPorQuartoAte } = NUMEROS_DA_CASA
  const daCozinha = p.comodos.find((c) => c.uso === 'cozinha')?.teto ?? Number.POSITIVE_INFINITY
  return {
    comodos: p.comodos.map((c) => ((c.uso === 'biblioteca' || c.uso === 'adega') && c.teto > daCozinha ? { ...c, ideal: Math.min(c.ideal, daCozinha), teto: daCozinha } : c)),
    ...(quintalLivre === true ? {} : { casaMinima: casaQueOLotePede(pedido.programa) }),
    ...(p.padrao === 'rico' ? { salaDoQuarto: salaDoRico } : {}),
    quartoPorQuarto: p.padrao === 'pobre' && p.comodos.filter((c) => c.uso === 'quarto').length <= quartoPorQuartoAte,
  }
}

/** A casa em faixas com o programa inteiro, com um cômodo a mais e com cada vez menos; a primeira sem falta ganha. */
function emFaixas(vez: CandidataEmObra, programa: ProgramaDaCasa, forma?: number): PlantaGerada | null {
  const { ctx, estrategia, q, ex, sorte } = vez
  const { opcoes: o, pedido } = ctx
  let melhor: PlantaGerada | null = null
  const tentar = (p: ProgramaDaCasa): boolean => {
    const lote = { W: q.W, H: q.H, ex, ...doConselho(ctx, p), anexos: temQuintalNaSobra(p) ? anexosParaOQuintal(p, pedido.opcoes) : [], opcoes: o, sorte, padrao: p.padrao, jeito: vez.jeito, forma, noVao: vez.colunasNoVao, repetida: vez.repetida }
    const quintal = temQuintalNaSobra(p) ? (casas: number): ComodoDoPrograma | null => quintalDaSobra(p, casas, pedido.opcoes) : undefined
    for (let t = 0; t < TENTATIVAS_EM_FAIXAS && melhor?.faltas !== 0; t += 1) {
      const r = tentarEmFaixas(estrategia, lote, quintal)
      if (r === null) break
      const usado = comOsDoQuintal(p, r)
      const feita = vez.montar(r, usado)
      // A cozinha do mercador caía longe da mesa (a loja toma a rua), e a adega da casa moderna, longe da cozinha.
      const acertada = feita === null || !(p.tipo === 'mercador' || p.epoca === 'moderno') ? feita : acertarPelaRegua(ctx, r, feita, (outro) => vez.montar(outro, usado))
      melhor = aMelhor(melhor, acertada?.planta ?? null)
    }
    return melhor?.faltas === 0
  }
  const maior = crescerOPrograma(programa, pedido.opcoes)
  if (tentar(programa) || (maior !== null && tentar(maior))) return melhor
  // A adega longe da cozinha é a falta de quem tem um lote comprido: sem os opcionais, a casa sai inteira.
  if (!aprovadaPeloDono(pedido.programa, [ctx.caixa.largura, ctx.caixa.altura]) && programa.comodos.some((c) => c.uso === 'adega') && tentar(semOsOpcionais(programa, pedido.opcoes))) return melhor
  let menor = encolherOPrograma(programa, pedido.opcoes)
  for (let k = 0; k < ENCOLHIMENTOS_EM_FAIXAS && menor !== null && !tentar(menor); k += 1) menor = encolherOPrograma(menor, pedido.opcoes)
  return melhor
}

/** O programa com os anexos que foram para o fundo do quintal. */
function comOsDoQuintal(p: ProgramaDaCasa, r: Rascunho): ProgramaDaCasa {
  const novos = r.comodos.map((c) => c.comodo).filter((c) => ANEXOS_DE_TRABALHO.has(c.uso) && !ehQuintalDaSobra(c) && !p.comodos.some((x) => x.id === c.id))
  return novos.length === 0 ? p : { ...p, comodos: [...p.comodos, ...novos], proximos: p.proximos.filter((c) => !novos.some((x) => x.id === c.id)) }
}

/** A casa de salão na forma desta candidata, para a tela não ter seis vezes a mesma; sem ela, em qualquer uma. */
function noSalao(vez: CandidataEmObra, programa: ProgramaDaCasa): PlantaGerada | null {
  const naForma = emFaixas(vez, programa, vez.forma)
  return naForma?.faltas === 0 ? naForma : aMelhor(naForma, emFaixas(vez, programa))
}

/** A planta dos moldes, que enchem o lote por área (o gerador de antes de 24/12/2026, com as trocas pela régua). */
function nosMoldes(vez: CandidataEmObra, programa: ProgramaDaCasa): PlantaGerada | null {
  const { ctx, estrategia, q, ex, sorte } = vez
  const { opcoes: o, pedido } = ctx
  const tentar = (p: ProgramaDaCasa, vezes: number): PlantaGerada | null => {
    const doLote = { W: q.W, H: q.H, ex, comodos: doConselho(ctx, p).comodos, opcoes: o, sorte, padrao: p.padrao }
    // Sem quintal, o lote inteiro; com ele, a fundura da conta e, só se ela não fechar, a seguinte com metade das
    // tentativas (`quintaisDoLote`).
    const quintais = quintaisDoLote(p, q.W, q.H, ex, estrategia, o, pedido.opcoes)
    const rodadas: { quintal: QuintalDoLote | undefined; vezes: number }[] =
      quintais.length === 0 ? [{ quintal: undefined, vezes }] : quintais.map((quintal, k) => ({ quintal, vezes: k === 0 ? vezes : Math.ceil(vezes / 2) }))
    // 24/12/2026: a primeira planta sem falta na régua da casa ganha; sem nenhuma, a de menos faltas.
    let melhor: PlantaGerada | null = null
    let depois = 0
    const montar = (r: Rascunho): PlantaConferida | null => vez.montar(r, p)
    for (const rodada of rodadas) {
      const ctxDoLote = rodada.quintal === undefined ? doLote : { ...doLote, quintal: rodada.quintal }
      for (let t = 0; t < rodada.vezes; t += 1) {
        if (melhor !== null) depois += 1
        if (depois > TENTATIVAS_PELA_REGUA) return melhor
        const r = tentarEstrategia(estrategia, ctxDoLote)
        if (r === null) continue
        const feita = montar(r)
        if (feita === null) continue
        const { planta } = acertarPelaRegua(ctx, r, feita, montar)
        if (planta.faltas === 0) return planta
        if (melhor === null || planta.faltas < melhor.faltas) melhor = planta
      }
    }
    return melhor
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
    const deNovo = crescerAteAFolga(vez, menor)
    const chave = idsDe(deNovo)
    if (tentados.has(chave)) continue
    tentados.add(chave)
    const comMenos = tentar(deNovo, TENTATIVAS)
    if (comMenos !== null) return comMenos
  }
  return null
}

/**
 * A escolha diversa (§2.5): a de melhor nota; depois a mais diferente das já escolhidas, acima da `diferencaMinima`.
 * 24/12/2026: as sem falta na régua da casa vêm antes; as outras só entram na tela que ficaria com menos de
 * `COM_FALTA_ATE`, as de menos faltas primeiro. E a diferença é a das casas (`diferencaEntreCasas`): a mesma casa espelhada
 * não entra de novo, nem quando a outra opção é uma com falta (na 10x8 saíam duas quase iguais na mesma tela).
 */
export function escolherDiferentes(candidatas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao): PlantaGerada[] {
  const escolhidas: PlantaGerada[] = []
  for (const faltas of [...new Set(candidatas.map((c) => c.faltas))].sort((a, b) => a - b)) {
    const iguais = candidatas.filter((c) => c.faltas === faltas)
    const ate = faltas === 0 ? o.plantasNaTela : Math.min(o.plantasNaTela, COM_FALTA_ATE)
    completarCom(escolhidas, iguais.filter((c) => c.porUltimo !== true), ate, o.diferencaMinima, grade)
    completarCom(escolhidas, iguais, ate, o.diferencaMinima, grade)
  }
  completarCom(escolhidas, candidatas.filter((c) => c.faltas === 0), COM_FALTA_ATE, DIFERENCA_DA_SEGUNDA * 100, grade)
  return escolhidas
}

/**
 * As plantas da tela com a cota da casa de salão (24/12/2026, `salaoNaTela.ts`): de `n` cartões, a parte da cota não tem
 * corredor, e no medieval o primeiro é o do salão. Sem planta que chegue para a cota, a tela mostra menos cartões, até
 * dois. Só as sem falta contam; a casa que não tem uma de salão assim fica com a escolha de sempre.
 */
export function escolherParaATela(candidatas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: Pick<ProgramaDaCasa, 'tipo' | 'epoca' | 'padrao'>): PlantaGerada[] {
  const doSalao: PlantaGerada[] = []
  asDeMaisComodos(doSalao, candidatas.filter((c) => c.estrategia === 'salao' && c.faltas === 0), o.plantasNaTela, o, grade)
  if (!temCota(programa) || doSalao.length === 0) return escolherDiferentes(candidatas, o, grade)
  const outras = candidatas.filter((c) => c.estrategia !== 'salao' && c.faltas === 0)
  for (let n = o.plantasNaTela; n >= COM_FALTA_ATE; n -= 1) {
    const sem = semCorredorEm(programa, n)
    if (sem > doSalao.length) continue
    const escolhidas = doSalao.slice(0, sem)
    asDeMaisComodos(escolhidas, outras, n, o, grade)
    const comCorredor = escolhidas.slice(sem)
    if (escolhidas.length < n) continue
    return programa.epoca === 'medieval' ? escolhidas : [...comCorredor, ...escolhidas.slice(0, sem)]
  }
  // Nem para dois cartões a cota fecha: uma planta só não é escolha, então a segunda é a que houver.
  const duas = [...doSalao]
  asDeMaisComodos(duas, outras, COM_FALTA_ATE, o, grade)
  completarCom(duas, candidatas.filter((c) => c.faltas === 0), COM_FALTA_ATE, DIFERENCA_DA_SEGUNDA * 100, grade)
  return duas
}

/** A casa com até tantos cômodos a menos que a maior disputa com ela: a tela quer formas diferentes. */
const COMODOS_A_MENOS = 2

/** Soma às escolhidas casas diferentes, as de mais cômodos antes: a casa pequena num lote grande só entra se falta outra. */
function asDeMaisComodos(escolhidas: PlantaGerada[], boas: readonly PlantaGerada[], ate: number, o: OpcoesResolvidas, grade: GradeDaComparacao): void {
  // O cômodo de uso misto vale pela sala e pela cozinha.
  const quantos = (c: PlantaGerada): number => c.comodos.length + (c.programa.tipo === 'umComodo' ? 1 : 0)
  const maior = Math.max(0, ...boas.map(quantos))
  for (let menos = COMODOS_A_MENOS; menos < maior && escolhidas.length < ate; menos += 1) {
    const iguais = boas.filter((c) => quantos(c) >= maior - menos)
    completarCom(escolhidas, iguais.filter((c) => c.porUltimo !== true), ate, o.diferencaMinima, grade)
    completarCom(escolhidas, iguais, ate, o.diferencaMinima, grade)
  }
}

/** Soma às escolhidas as mais diferentes de `candidatas`, até `ate` plantas; na mesma diferença, a estratégia que falta. */
function completarCom(escolhidas: PlantaGerada[], candidatas: readonly PlantaGerada[], ate: number, diferenca: number, grade: GradeDaComparacao): void {
  const ordem = [...candidatas].sort((a, b) => b.nota - a.nota)
  if (escolhidas.length === 0 && ordem.length > 0) escolhidas.push(ordem[0])
  /** A diferença de cada candidata para a mais parecida das escolhidas, atualizada a cada escolha. */
  const difDe = new Map(ordem.map((c) => [c, Math.min(1, ...escolhidas.map((e) => diferencaEntreCasas(c, e, grade)))]))
  while (escolhidas.length < ate) {
    const usadas = new Set(escolhidas.map((c) => c.estrategia))
    let melhor: { c: PlantaGerada; dif: number } | null = null
    for (const c of ordem) {
      const dif = difDe.get(c) ?? 0
      if (escolhidas.includes(c) || dif < diferenca / 100) continue
      const chave = Math.round(dif * 100) + (usadas.has(c.estrategia) ? 0 : 0.5)
      const chaveDoMelhor = melhor === null ? Number.NEGATIVE_INFINITY : Math.round(melhor.dif * 100) + (usadas.has(melhor.c.estrategia) ? 0 : 0.5)
      if (chave > chaveDoMelhor) melhor = { c, dif }
    }
    if (melhor === null) return
    const nova = melhor.c
    escolhidas.push(nova)
    for (const c of ordem) difDe.set(c, Math.min(difDe.get(c) ?? 0, diferencaEntreCasas(c, nova, grade)))
  }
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

/**
 * As opções do tipo de casa. A casa de um cômodo não tem corredor (24/12/2026): a alcova, a despensa e o quintal abrem
 * para o próprio cômodo, a sala é quase a casa toda e a cama à vista da porta é o que essa casa é. Ela é a menor das
 * casas, e vale na cabana de 6x4 em que nenhuma outra cabe.
 */
export function opcoesDoTipo(tipo: ProgramaDaCasa['tipo'], o: OpcoesResolvidas): OpcoesResolvidas {
  if (tipo !== 'umComodo') return o
  const hierarquiaDeAcesso = { ...o.hierarquiaDeAcesso, tabela: { ...ACESSO_SEM_CORREDOR, ...o.hierarquiaDeAcesso.tabela } }
  const casasParaAPlanta = Math.min(o.casasParaAPlanta, FAIXAS_DA_PLANTA.casasParaAPlanta.minimo)
  const menorLadoDaPlanta = Math.min(o.menorLadoDaPlanta, MENOR_LADO_DA_CABANA)
  return { ...o, casasParaAPlanta, menorLadoDaPlanta, quartoNaoVistoDaRua: false, salaAteOQuarto: FAIXAS_DA_PLANTA.salaAteOQuarto.maximo, hierarquiaDeAcesso }
}

/** As candidatas de todas as estratégias, espelhos e sementes, sem a escolha. */
export function candidatasDaCasa(grade: GradeDaPlanta, pedido: PedidoDaPlanta): { candidatas: PlantaGerada[]; recusa: RecusaDaPlanta | null } {
  const opcoes = opcoesDoTipo(pedido.programa.tipo, opcoesDaPlanta(pedido.opcoes))
  const caixa = caixaRetangular(grade)
  const recusa = recusaDaCasa(grade, caixa, pedido.entrada, opcoes)
  if (recusa !== null || caixa === null) return { candidatas: [], recusa: recusa ?? 'naoRetangular' }
  const vez = pedido.vez ?? 1
  const ctx: Contexto = { grade, caixa, pedido, opcoes, vez }
  const candidatas: PlantaGerada[] = []
  const aprovada = aprovadaPeloDono(pedido.programa, [caixa.largura, caixa.altura])
  const grande = caixa.largura * caixa.altura >= CASAS_SEM_CORREDOR_RETO
  const { minimo } = FAIXAS_DA_PLANTA.plantasNaTela
  /** As casas diferentes e sem falta que já há para a tela. */
  const boas = (): number => escolherParaATela(candidatas.filter((c) => c.faltas === 0), opcoes, grade, pedido.programa).length
  const umaRodada = (rodada: number, como: ComoSeDesenha, daRodada = ctx): void => {
    // A casa grande de lote fundo só fecha com o corredor em pé: ele volta nas rodadas a mais.
    const deCorredor = grande && rodada === 0 && como === 'moldes' ? ESTRATEGIAS_DA_CASA_GRANDE : ESTRATEGIAS_DO_P3A
    const estrategias = pedido.estrategias ?? (como === 'faixas' && temCota(pedido.programa) ? [...deCorredor, 'salao' as const] : deCorredor)
    for (const estrategia of estrategias) {
      for (const espelho of [false, true]) {
        for (let s = 0; s < SEMENTES_POR_ESTRATEGIA; s += 1) {
          const vistas = aprovada ? [] : candidatas.filter((c) => c.faltas === 0)
          const c = candidata({ ...daRodada, vistas }, estrategia, espelho, rodada * SEMENTES_POR_ESTRATEGIA + s, como)
          if (c !== null && !vistas.some((v) => diferencaEntreCasas(c, v, grade) < (daRodada.diferente ?? opcoes.diferencaMinima / 100))) candidatas.push(c)
        }
      }
    }
  }
  // Rodada a rodada, até a tela ter as casas diferentes que ela pede.
  for (let rodada = 0; rodada < RODADAS_DE_CANDIDATAS; rodada += 1) {
    if (rodada > 0 && boas() >= (rodada >= RODADAS_PARA_A_TELA_CHEIA ? minimo : opcoes.plantasNaTela)) break
    umaRodada(rodada, 'faixas')
  }
  // Uma planta só não é escolha: a segunda pode ser mais parecida com ela.
  if (candidatas.length > 0 && boas() < COM_FALTA_ATE) umaRodada(RODADAS_DE_CANDIDATAS, 'faixas', { ...ctx, diferente: DIFERENCA_DA_SEGUNDA })
  // Os moldes só entram quando as faixas não encheram o mínimo da tela: na casa grande eles eram metade do tempo, e a
  // planta deles quase nunca ia à tela. Nas rodadas a mais, só se nada fechou ainda.
  if (boas() < minimo) umaRodada(0, 'moldes')
  // O lote grande demais para a riqueza dele: a casa que há, com o quintal maior que ela.
  if (boas() < COM_FALTA_ATE) umaRodada(0, 'faixas', { ...ctx, quintalLivre: true })
  // A casa que só fecha com o corredor comprido sai com ele, com a falta na régua: melhor que casa sem planta.
  if (candidatas.length === 0) umaRodada(0, 'faixas', { ...ctx, opcoes: { ...opcoes, corredorEmLinha: FAIXAS_DA_PLANTA.corredorEmLinha.maximo } })
  for (let rodada = 1; rodada < RODADAS_DE_CANDIDATAS && candidatas.length === 0; rodada += 1) umaRodada(rodada, 'moldes')
  return { candidatas, recusa: candidatas.length === 0 ? 'semArrumacao' : null }
}

/** As plantas da casa: de 4 a 6 diferentes, a melhor primeiro; ou a recusa. */
export function gerarPlantas(grade: GradeDaPlanta, pedido: PedidoDaPlanta): PlantasDaCasa {
  const { candidatas, recusa } = candidatasDaCasa(grade, pedido)
  if (recusa !== null) return { plantas: [], recusa }
  return { plantas: escolherParaATela(candidatas, opcoesDaPlanta(pedido.opcoes), grade, pedido.programa), recusa: null }
}
