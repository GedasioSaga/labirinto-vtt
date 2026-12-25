import { FAIXAS_DA_PLANTA, type OpcoesResolvidas } from './limitesDaPlanta'
import type { ContextoDaTentativa } from './estrategias'
import type { GradeDaPlanta, PlantaGerada } from './gerador'
import { pedeDoisQuartos, type ProgramaDaCasa, type UsoDoComodo } from './programa'
import { daPlantaAGrade, type QuadroDaPlanta } from './quadroDaPlanta'
import { semCorredorEm, temCota } from './salaoNaTela'

/*
 * A ESCOLHA DA TELA (24/12/2026): das candidatas do gerador, as plantas que viram cartão. Duas plantas são a mesma casa
 * quando o uso de cada pedaço do chão se repete, espelhado ou não; a tela não mostra a mesma casa duas vezes, põe primeiro
 * as sem falta na régua, respeita a cota da casa de salão (`salaoNaTela.ts`) e deixa por último a de quintal maior que a casa.
 */

/** A planta com falta só entra na tela que tem menos plantas que isto: duas boas valem mais que quatro com a cozinha longe. */
export const COM_FALTA_ATE = 2
/** Onde o lote pede dois quartos, as casas de salão são poucas: até tantos cartões a tela enche com a parte da cota que houver. */
export const CARTOES_DE_ESCOLHA = 3
/** Esta planta tem um quarto só num lote que pede dois: só completa a tela até `CARTOES_DE_ESCOLHA`, sempre por último. */
export const soCompletaATela = (p: PlantaGerada): boolean => p.programa.umQuartoSo === true
/**
 * Quando nenhuma outra chega à `diferencaMinima`, a segunda planta pode ser mais parecida, até este tanto: na 10x8 moderna
 * só a cozinha e o banheiro trocam de lugar (24/12/2026).
 */
export const DIFERENCA_DA_SEGUNDA = 0.15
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

/** O número de cada uso, para a comparação casa a casa correr em bytes. */
const NUMERO_DO_USO = new Map<UsoDoComodo | '', number>()
function numeroDoUso(uso: UsoDoComodo | ''): number {
  const feito = NUMERO_DO_USO.get(uso)
  if (feito !== undefined) return feito
  NUMERO_DO_USO.set(uso, NUMERO_DO_USO.size)
  return NUMERO_DO_USO.size - 1
}

/**
 * Quem diz se a casa em faixas é uma das que a tela já tem, espelhada ou não; `undefined` = não há nenhuma ainda. É a
 * conta de `diferencaDosUsos` no lote inteiro, com os três espelhos de cada vista já prontos: o sorteio pergunta milhares
 * de vezes por casa.
 */
export function casaRepetida(vistas: readonly PlantaGerada[], grade: GradeDaComparacao, diferente: number, q: QuadroDaPlanta): ContextoDaTentativa['repetida'] {
  if (vistas.length === 0) return undefined
  const { W, H } = q
  const quintal = numeroDoUso('quintal')
  const espelhos = vistas.flatMap((p) => {
    const usos = usosNaGrade(p, grade)
    return ESPELHOS_DA_COMPARACAO.map(([deLado, deFundo]) =>
      Uint8Array.from({ length: W * H }, (_, i) => {
        const [x, y] = [i % W, Math.floor(i / W)]
        return numeroDoUso(usos[daPlantaAGrade(q, deLado ? W - 1 - x : x, deFundo ? H - 1 - y : y)])
      }),
    )
  })
  const usos = new Uint8Array(W * H)
  return (casa, postos) => {
    usos.fill(quintal)
    for (const p of postos) for (const r of p.partes) for (let y = r.y; y < r.y + r.h; y += 1) usos.fill(numeroDoUso(p.comodo.uso), y * W + casa.x + r.x, y * W + casa.x + r.x + r.w)
    return espelhos.some((vista) => {
      let casas = 0
      let comum = 0
      for (let i = 0; i < usos.length; i += 1) {
        const u = usos[i]
        const igual = u === vista[i]
        if (igual && u === quintal) continue
        casas += 1
        if (igual) comum += 1
      }
      return 1 - (casas === 0 ? 1 : comum / casas) < diferente
    })
  }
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
export function escolherParaATela(candidatas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: CasaDaTela): PlantaGerada[] {
  const deUmQuarto = candidatas.filter(soCompletaATela)
  if (deUmQuarto.length === 0) return escolherPelaCota(candidatas, o, grade, programa)
  return comAsDeUmQuarto(escolherPelaCota(candidatas.filter((c) => !soCompletaATela(c)), o, grade, programa), deUmQuarto, o, grade, programa)
}

/**
 * A casa grande de um quarto só completa a tela a que faltam plantas (24/12/2026, decisão de quem conduz: três cartões
 * para escolher, e os de dois quartos primeiro). A segunda quase igual à primeira só fica se nem assim houver três.
 */
function comAsDeUmQuarto(naTela: readonly PlantaGerada[], deUmQuarto: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: CasaDaTela): PlantaGerada[] {
  const ate = Math.min(o.plantasNaTela, CARTOES_DE_ESCOLHA)
  if (naTela.length >= ate) return [...naTela]
  const boas = deUmQuarto.filter((c) => c.faltas === 0)
  const naMedida = boas.filter((c) => c.quintalMaior !== true)
  const completar = (deDois: readonly PlantaGerada[], filas: readonly (readonly PlantaGerada[])[]): PlantaGerada[] => {
    const lista = [...deDois]
    const daCota = Math.min(ate, lista.length + Math.max(0, semCorredorEm(programa, ate) - lista.filter(ehDoSalao).length))
    completarCom(lista, naMedida.filter(ehDoSalao), daCota, o.diferencaMinima, grade)
    for (const fila of filas) completarCom(lista, fila, ate, o.diferencaMinima, grade)
    return lista
  }
  const diferentes = naTela.filter((c, k) => naTela.slice(0, k).every((antes) => diferencaEntreCasas(c, antes, grade) >= o.diferencaMinima / 100))
  const semAIgual = completar(diferentes, [naMedida, boas])
  if (semAIgual.length >= ate) return semAIgual
  // A com falta só vem depois de todas as boas, as de menos faltas primeiro.
  const comFalta = [...new Set(deUmQuarto.map((c) => c.faltas))].filter((faltas) => faltas > 0).sort((a, b) => a - b)
  return completar(naTela, [naMedida, boas, ...comFalta.map((faltas) => deUmQuarto.filter((c) => c.faltas === faltas))])
}

function escolherPelaCota(candidatas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: CasaDaTela): PlantaGerada[] {
  const naMedida = candidatas.filter((c) => c.quintalMaior !== true)
  if (naMedida.length === candidatas.length) return escolherNaMedida(candidatas, o, grade, programa)
  const boas = candidatas.filter((c) => c.faltas === 0)
  const semFalta = comOSalaoDaCota(escolherNaMedida(boas.filter((c) => c.quintalMaior !== true), o, grade, programa), boas, o, grade, programa)
  const naTela = comAsDeQuintalMaior(semFalta, boas, o, grade, programa)
  return naTela.length >= COM_FALTA_ATE ? naTela : escolherNaMedida(candidatas, o, grade, programa)
}

type CasaDaTela = Pick<ProgramaDaCasa, 'tipo' | 'epoca' | 'padrao' | 'casas'>
const ehDoSalao = (c: PlantaGerada): boolean => c.estrategia === 'salao'

/** A casa de salão da cota tem o quintal até tantas vezes o tamanho dela: na 40x25 ela saía perdida em quatro. */
const QUINTAL_DO_SALAO_ATE = 2.5
const casaPerdidaNoLote = (p: PlantaGerada): boolean => {
  const conta = (doQuintal: boolean): number => p.comodos.reduce((s, c) => s + ((c.comodo.uso === 'quintal') === doQuintal ? c.casas.length : 0), 0)
  return conta(true) > QUINTAL_DO_SALAO_ATE * conta(false)
}

/**
 * A tela cheia que a cota pede com uma casa de salão, no lote em que ela só fecha com o quintal maior (a moderna de 31x15):
 * uma, no último cartão.
 */
function comOSalaoDaCota(naTela: readonly PlantaGerada[], boas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: CasaDaTela): readonly PlantaGerada[] {
  const minimo = Math.min(o.plantasNaTela, FAIXAS_DA_PLANTA.plantasNaTela.minimo)
  if (naTela.length < minimo || !temCota(programa) || naTela.some(ehDoSalao)) return naTela
  const lista = naTela.slice(0, o.plantasNaTela - 1)
  completarCom(lista, boas.filter((c) => ehDoSalao(c) && !casaPerdidaNoLote(c)), lista.length + 1, o.diferencaMinima, grade)
  return lista.some(ehDoSalao) ? lista : naTela
}

/**
 * O quintal no máximo do tamanho da casa é preferência, e não proibição (24/12/2026, decisão da oitava rodada): na 31x15 com
 * a porta da rua no canto a regra deixava 3 plantas. A de quintal maior completa só a tela que não chega ao mínimo, dentro
 * da cota do salão, e fica sempre por último.
 */
function comAsDeQuintalMaior(naTela: readonly PlantaGerada[], boas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: CasaDaTela): PlantaGerada[] {
  const maiores = boas.filter((c) => c.quintalMaior === true)
  const outras = [boas.filter((c) => c.quintalMaior !== true && !ehDoSalao(c)), maiores.filter((c) => !ehDoSalao(c)), maiores.filter(ehDoSalao)]
  const minimo = Math.min(o.plantasNaTela, FAIXAS_DA_PLANTA.plantasNaTela.minimo)
  const completar = (comCota: boolean): PlantaGerada[] => {
    for (let n = minimo; n > naTela.length; n -= 1) {
      const lista = [...naTela]
      const ateACota = naTela.length + (comCota ? Math.max(0, semCorredorEm(programa, n) - naTela.filter(ehDoSalao).length) : 0)
      completarCom(lista, maiores.filter(ehDoSalao), ateACota, o.diferencaMinima, grade)
      if (lista.length < ateACota) continue
      for (const fila of outras) completarCom(lista, fila, n, o.diferencaMinima, grade)
      if (lista.length === n) return [...lista.filter((c) => c.quintalMaior !== true), ...lista.filter((c) => c.quintalMaior === true)]
    }
    return [...naTela]
  }
  const pelaCota = completar(true)
  // O lote em que nenhuma casa de salão enche o que ele pede (a rica de 40x25): a cota não tira cartão dele.
  return pelaCota.length >= minimo || boas.some((c) => c.quintalMaior !== true && ehDoSalao(c)) ? pelaCota : completar(false)
}

/** A escolha pela cota, sem olhar o tamanho do quintal. */
function escolherNaMedida(candidatas: readonly PlantaGerada[], o: OpcoesResolvidas, grade: GradeDaComparacao, programa: CasaDaTela): PlantaGerada[] {
  const doSalao: PlantaGerada[] = []
  asDeMaisComodos(doSalao, candidatas.filter((c) => c.estrategia === 'salao' && c.faltas === 0), o.plantasNaTela, o, grade)
  if (!temCota(programa) || doSalao.length === 0) return escolherDiferentes(candidatas, o, grade)
  const outras = candidatas.filter((c) => c.estrategia !== 'salao' && c.faltas === 0)
  for (let n = o.plantasNaTela; n >= COM_FALTA_ATE; n -= 1) {
    const daCota = semCorredorEm(programa, n)
    const sem = n === CARTOES_DE_ESCOLHA && pedeDoisQuartos(programa.padrao, programa.casas) ? Math.min(daCota, doSalao.length) : daCota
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
  // Outra casa, com uma falta, vale mais que a mesma casa quase igual.
  const comFalta = candidatas.filter((c) => c.faltas > 0)
  for (const faltas of [...new Set(comFalta.map((c) => c.faltas))].sort((a, b) => a - b)) completarCom(duas, comFalta.filter((c) => c.faltas === faltas), COM_FALTA_ATE, o.diferencaMinima, grade)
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
  if (escolhidas.length === 0 && ate > 0 && ordem.length > 0) escolhidas.push(ordem[0])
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

