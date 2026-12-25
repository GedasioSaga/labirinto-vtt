/**
 * A BALANÇA (25/12/2026): a conta das pesagens. O contrato e a ideia do jogo
 * estão em `doTipos/balanca.ts`.
 *
 * SEMPRE TEM SOLUÇÃO no que sai daqui: as prontas e as geradas cabem no limite
 * (`cabeNoLimite`) e têm pesos que igualam a carga (`comoIgualar`). No montado
 * à mão, a ficha confere com as mesmas duas contas e avisa (`avisosDaBalanca`).
 *
 * Puro: sem React, sem rede, sem relógio, sem sorteio solto (tudo sai da semente).
 */
import {
  CARGA_DA_BALANCA_MAX,
  CONTA_DA_BALANCA_MAX,
  DIFERENCAS_DA_FALSA,
  LIMITE_DE_PESAGENS_MAX,
  MATERIAIS_DA_BALANCA,
  MODOS_DA_BALANCA,
  NOTAS_DA_BALANCA_MAX,
  PECAS_DA_BALANCA_MAX,
  PECAS_DA_BALANCA_MIN,
  PESO_DA_BALANCA_MAX,
  PESOS_DA_BALANCA_MAX,
  PESOS_DA_BALANCA_MIN,
} from '../tipos'
import type {
  BalancaDoPuzzle,
  BalancaNaVista,
  BalancaNoProgresso,
  DiferencaDaFalsa,
  FezNaBalanca,
  LugarNaBalanca,
  MaterialDaBalanca,
  ModoDaBalanca,
  ProgressoDoPuzzle,
  Puzzle,
  QuemMexe,
} from '../tipos'
import { embaralhar, sorteioDaSemente } from '../olhares/olhares'

export const NOME_DA_BALANCA = 'Balança'

/** Se o tipo aparece na lista do editor. Desligado até a jornada passar; o puzzle salvo abre e joga do mesmo jeito. */
export const BALANCA_NO_EDITOR = true

export const NOME_DO_MODO: Readonly<Record<ModoDaBalanca, string>> = { falsa: 'Achar a falsa', equilibrar: 'Equilibrar' }
export const NOME_DO_MATERIAL_DA_BALANCA: Readonly<Record<MaterialDaBalanca, string>> = { mercador: 'Mesa do mercador', templo: 'Templo' }
export const NOME_DA_DIFERENCA: Readonly<Record<DiferencaDaFalsa, string>> = { leve: 'Mais leve', pesada: 'Mais pesada', naoSabe: 'Não se sabe' }

/** Como se fala de uma peça na tela: moedas na mesa do mercador, escaravelhos no templo. */
export const NOME_DA_PECA: Readonly<Record<MaterialDaBalanca, { uma: string; varias: string; umaDas: string; artigo: string; falsa: string; pesada: string }>> = {
  mercador: { uma: 'Moeda', varias: 'moedas', umaDas: 'Uma das', artigo: 'a', falsa: 'falsa', pesada: 'pesada' },
  templo: { uma: 'Escaravelho', varias: 'escaravelhos', umaDas: 'Um dos', artigo: 'o', falsa: 'falso', pesada: 'pesado' },
}

/** O que já se sabe antes da primeira pesagem: a primeira linha do quadro. */
export function pedidoDaBalanca(balanca: Pick<BalancaNaVista, 'modo' | 'material' | 'diferenca' | 'doisPratos'> & { lugares: readonly unknown[] }): string {
  if (balanca.modo === 'equilibrar') return `Ponha pesos até os pratos igualarem.${balanca.doisPratos === true ? ' Eles também vão no prato da carga.' : ''}`
  const { varias, umaDas, falsa, pesada } = NOME_DA_PECA[balanca.material]
  const como = balanca.diferenca === 'leve' ? 'mais leve' : balanca.diferenca === 'pesada' ? `mais ${pesada}` : `${falsa}: mais leve ou mais ${pesada}`
  return `${umaDas} ${balanca.lugares.length} ${varias} é ${como}.`
}

export function textoDasPesagens(n: number): string {
  return n === 1 ? '1 pesagem' : `${n} pesagens`
}

/** Por que a conta voltou ao zero, para o grupo inteiro: quem não puxou a alavanca só via o quadro se apagar. `null` = não voltou. */
export function porQueRecomecou(ultima: BalancaNaVista['ultima']): string | null {
  if (ultima?.fez === 'acabaram') return 'Acabaram as pesagens.'
  return ultima?.fez === 'apontouErrada' ? 'Não era essa.' : null
}

// ------------------------------------------------------------------ o que cabe no limite

/**
 * De quantas peças dá para tirar a falsa com `pesagens`. Cada pesagem tem três
 * respostas, então sabendo o lado são 3^n. Sem saber, cada peça vale por duas
 * dúvidas (leve ou pesada) e uma pode ficar de fora de todas: (3^n - 1) / 2.
 */
export function pecasQueCabem(pesagens: number, diferenca: DiferencaDaFalsa): number {
  const respostas = 3 ** pesagens
  return diferenca === 'naoSabe' ? (respostas - 1) / 2 : respostas
}

/** O menor número de pesagens que garante achar a falsa. */
export function pesagensQuePrecisa(pecas: number, diferenca: DiferencaDaFalsa): number {
  let pesagens = 1
  while (pecasQueCabem(pesagens, diferenca) < pecas) pesagens += 1
  return pesagens
}

/** Quantas peças pôr em cada prato na primeira pesagem, para sobrar o que ainda cabe nas outras. */
export function primeiraPesagem(pecas: number, diferenca: DiferencaDaFalsa): number {
  const depois = 3 ** (pesagensQuePrecisa(pecas, diferenca) - 1)
  // Quem fica de fora de uma pesagem igual segue em dúvida, mas agora com peças boas para comparar.
  const cabemFora = diferenca === 'naoSabe' ? (depois + 1) / 2 : depois
  return Math.max(1, Math.ceil((pecas - cabemFora) / 2))
}

/**
 * Os pesos que igualam a carga, com o menor número deles: os índices de cada
 * prato. `null` = não há jeito. A busca passa por todos os jeitos (até 3^8).
 */
export function comoIgualar(balanca: Pick<BalancaDoPuzzle, 'pesos' | 'carga' | 'doisPratos'>): { comACarga: number[]; doOutroLado: number[] } | null {
  const { pesos, carga, doisPratos } = balanca
  let melhor: { comACarga: number[]; doOutroLado: number[] } | null = null
  const tentar = (i: number, falta: number, comACarga: number[], doOutroLado: number[]) => {
    const usados = comACarga.length + doOutroLado.length
    if (melhor !== null && usados >= melhor.comACarga.length + melhor.doOutroLado.length) return
    if (falta === 0 && usados > 0) {
      melhor = { comACarga, doOutroLado }
      return
    }
    if (i === pesos.length) return
    tentar(i + 1, falta - pesos[i], comACarga, [...doOutroLado, i])
    if (doisPratos) tentar(i + 1, falta + pesos[i], [...comACarga, i], doOutroLado)
    tentar(i + 1, falta, comACarga, doOutroLado)
  }
  tentar(0, carga, [], [])
  return melhor
}

/** A conta escrita para o mestre: "27 + 1 = 25 + 3" (a carga primeiro, do lado dela). */
export function contaEscrita(balanca: Pick<BalancaDoPuzzle, 'pesos' | 'carga' | 'doisPratos'>): string | null {
  const jeito = comoIgualar(balanca)
  if (jeito === null) return null
  const pesos = (indices: readonly number[]) => indices.map((i) => String(balanca.pesos[i]))
  return `${pesos(jeito.doOutroLado).join(' + ')} = ${[String(balanca.carga), ...pesos(jeito.comACarga)].join(' + ')}`
}

// ------------------------------------------------------------------ as prontas e as geradas

type Jogo = Pick<BalancaDoPuzzle, 'modo' | 'semente' | 'limite' | 'pecas' | 'diferenca' | 'falsa' | 'pesos' | 'carga' | 'doisPratos'>

export interface ProntaDaBalanca {
  id: string
  nome: string
  /** O que ela pede, em meia frase. */
  quando: string
  jogo: Jogo
}

const PESOS_PADRAO: readonly number[] = [1, 2, 4, 7, 11, 16]
const falsaPronta = (semente: number, pecas: number, diferenca: DiferencaDaFalsa): Jogo => ({ modo: 'falsa', semente, limite: pesagensQuePrecisa(pecas, diferenca), pecas, diferenca, falsa: null, pesos: [...PESOS_PADRAO], carga: 24, doisPratos: false })
const cargaPronta = (semente: number, pesos: readonly number[], carga: number, limite: number, doisPratos: boolean): Jogo => ({ modo: 'equilibrar', semente, limite, pecas: 9, diferenca: 'leve', falsa: null, pesos: [...pesos], carga, doisPratos })

/** As de fábrica: a semente é fixa, então são sempre as mesmas. */
export const PRONTAS_DA_BALANCA: readonly ProntaDaBalanca[] = [
  { id: 'seis', nome: 'Seis peças', quando: 'a falsa é mais pesada, 2 pesagens', jogo: falsaPronta(606, 6, 'pesada') },
  { id: 'nove', nome: 'Nove peças', quando: 'a falsa é mais leve, 2 pesagens', jogo: falsaPronta(909, 9, 'leve') },
  { id: 'doze', nome: 'Doze e a dúvida', quando: 'não se sabe se é leve ou pesada, 3 pesagens', jogo: falsaPronta(1212, 12, 'naoSabe') },
  { id: 'feira', nome: 'A carga da feira', quando: 'seis pesos, até 8 pesagens', jogo: cargaPronta(2324, PESOS_PADRAO, 24, 8, false) },
  { id: 'doisPratos', nome: 'Pesos dos dois lados', quando: 'só quatro pesos, e eles também vão com a carga', jogo: cargaPronta(2725, [1, 3, 9, 27], 25, 0, true) },
]

const PRONTA_PADRAO = 'nove'

export function balancaPadrao(): BalancaDoPuzzle {
  const pronta = PRONTAS_DA_BALANCA.find((p) => p.id === PRONTA_PADRAO) ?? PRONTAS_DA_BALANCA[0]
  return { tipo: 'balanca', material: 'mercador', anota: true, trocaNoErro: true, mostraCarga: false, mostraQuanto: true, ...pronta.jogo }
}

/** O mesmo puzzle com o jogo de uma pronta (o visual e as regras do mestre ficam). */
export function comAPronta(balanca: BalancaDoPuzzle, pronta: ProntaDaBalanca): BalancaDoPuzzle {
  return { ...balanca, ...pronta.jogo }
}

/** Qual pronta está na ficha; `null` = gerada ou montada. Só olha os campos do modo dela. */
export function prontaDaBalanca(balanca: BalancaDoPuzzle): ProntaDaBalanca | null {
  return (
    PRONTAS_DA_BALANCA.find(({ jogo }) => {
      if (jogo.modo !== balanca.modo || jogo.limite !== balanca.limite || jogo.semente !== balanca.semente) return false
      if (jogo.modo === 'falsa') return jogo.pecas === balanca.pecas && jogo.diferenca === balanca.diferenca && jogo.falsa === balanca.falsa
      return jogo.carga === balanca.carga && jogo.doisPratos === balanca.doisPratos && jogo.pesos.join() === balanca.pesos.join()
    }) ?? null
  )
}

/** Quantas pesagens de folga a carga gerada dá além das que a procura pela metade precisa. */
const FOLGA_DA_CARGA = 2

/**
 * Uma carga da semente: pesos diferentes, e uma soma que uns poucos deles
 * fazem. Com os dois pratos, sorteia até precisar mesmo dos dois.
 */
export function gerarCarga(semente: number, quantos: number, doisPratos: boolean): { pesos: number[]; carga: number; limite: number } {
  const sorteio = sorteioDaSemente(semente)
  const n = inteiro(quantos, PESOS_DA_BALANCA_MIN, PESOS_DA_BALANCA_MAX, PESOS_PADRAO.length)
  let ultima = { pesos: [1, 3], carga: 4 }
  for (let vez = 0; vez < 60; vez++) {
    const teto = Math.min(PESO_DA_BALANCA_MAX, n * 4)
    const pesos = embaralhar(Array.from({ length: teto }, (_, i) => i + 1), sorteio).slice(0, n).sort((a, b) => a - b)
    const usados = embaralhar(pesos, sorteio).slice(0, Math.max(2, Math.round(n / 2)))
    const comACarga = doisPratos ? Math.min(...usados) : 0
    const carga = usados.reduce((soma, peso) => soma + peso, 0) - 2 * comACarga
    if (carga < 1) continue
    ultima = { pesos, carga }
    // Um peso sozinho que já iguala é sorte, e não procura.
    if (pesos.includes(carga)) continue
    if (doisPratos && comoIgualar({ pesos, carga, doisPratos: false }) !== null) continue
    break
  }
  const maximo = ultima.pesos.reduce((soma, peso) => soma + peso, 0)
  return { ...ultima, limite: Math.min(LIMITE_DE_PESAGENS_MAX, Math.ceil(Math.log2(maximo)) + FOLGA_DA_CARGA) }
}

/** O mesmo puzzle com outra falsa ou outra carga, da semente. */
export function gerarBalanca(balanca: BalancaDoPuzzle, semente: number): BalancaDoPuzzle {
  if (balanca.modo === 'falsa') return { ...balanca, semente, falsa: null, limite: balanca.limite === 0 ? 0 : Math.max(balanca.limite, pesagensQuePrecisa(balanca.pecas, balanca.diferenca)) }
  return { ...balanca, semente, ...gerarCarga(semente, balanca.pesos.length, balanca.doisPratos) }
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiro(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, Math.round(valor))) : padrao
}

/** O puzzle guardado, campo a campo (campo torto vira o padrão). `null` = é de outra mecânica. */
export function lerBalanca(valor: unknown): BalancaDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'balanca') return null
  const padrao = balancaPadrao()
  const liga = (campo: unknown, seFaltar: boolean): boolean => (typeof campo === 'boolean' ? campo : seFaltar)
  const pecas = inteiro(valor.pecas, PECAS_DA_BALANCA_MIN, PECAS_DA_BALANCA_MAX, padrao.pecas)
  const pesos = (Array.isArray(valor.pesos) ? valor.pesos : []).filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= PESO_DA_BALANCA_MAX).slice(0, PESOS_DA_BALANCA_MAX)
  return {
    tipo: 'balanca',
    modo: umDaLista(MODOS_DA_BALANCA, valor.modo) ?? padrao.modo,
    material: umDaLista(MATERIAIS_DA_BALANCA, valor.material) ?? padrao.material,
    semente: inteiro(valor.semente, 0, Number.MAX_SAFE_INTEGER, padrao.semente),
    limite: inteiro(valor.limite, 0, LIMITE_DE_PESAGENS_MAX, padrao.limite),
    anota: liga(valor.anota, padrao.anota),
    pecas,
    diferenca: umDaLista(DIFERENCAS_DA_FALSA, valor.diferenca) ?? padrao.diferenca,
    falsa: typeof valor.falsa === 'number' && Number.isInteger(valor.falsa) && valor.falsa >= 0 && valor.falsa < pecas ? valor.falsa : null,
    trocaNoErro: liga(valor.trocaNoErro, padrao.trocaNoErro),
    pesos: pesos.length < PESOS_DA_BALANCA_MIN ? padrao.pesos : [...pesos].sort((a, b) => a - b),
    carga: inteiro(valor.carga, 1, CARGA_DA_BALANCA_MAX, padrao.carga),
    mostraCarga: liga(valor.mostraCarga, padrao.mostraCarga),
    mostraQuanto: liga(valor.mostraQuanto, padrao.mostraQuanto),
    doisPratos: liga(valor.doisPratos, padrao.doisPratos),
  }
}

export function balancaDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): BalancaDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'balanca') return null
  return lerBalanca(futuro)
}

// ------------------------------------------------------------------ o que a ficha avisa

/** O que estraga a balança montada à mão. Vazio = tudo certo. */
export function avisosDaBalanca(balanca: BalancaDoPuzzle): string[] {
  if (balanca.modo === 'falsa') {
    const precisa = pesagensQuePrecisa(balanca.pecas, balanca.diferenca)
    if (balanca.limite === 0 || balanca.limite >= precisa) return []
    return [`Com ${textoDasPesagens(balanca.limite)} só dá para garantir entre ${pecasQueCabem(balanca.limite, balanca.diferenca)} peças. Com ${balanca.pecas}, são ${textoDasPesagens(precisa)}: do jeito que está, o grupo depende de sorte.`]
  }
  if (comoIgualar(balanca) !== null) return []
  if (!balanca.doisPratos && comoIgualar({ ...balanca, doisPratos: true }) !== null) return [`Estes pesos só igualam ${balanca.carga} se também puderem ir para o prato da carga. Ligue essa regra ou mude a carga.`]
  return [`Nenhuma combinação destes pesos dá ${balanca.carga}. O puzzle não tem solução: mude a carga ou os pesos.`]
}

// ------------------------------------------------------------------ o jogo

export function quantasPecas(balanca: BalancaDoPuzzle): number {
  return balanca.modo === 'falsa' ? balanca.pecas : balanca.pesos.length
}

export function comecoDaBalanca(balanca: BalancaDoPuzzle): BalancaNoProgresso {
  return { lugares: Array.from({ length: quantasPecas(balanca) }, (): LugarNaBalanca => 'mesa'), solta: false, feitas: 0, notas: [], trocas: 0, ultima: null }
}

/** A balança agora. O progresso de outro tamanho (o mestre refez o puzzle) recomeça. */
export function balancaNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'balanca'>, balanca: BalancaDoPuzzle): BalancaNoProgresso {
  const guardado = progresso.balanca
  if (guardado === undefined || guardado.lugares.length !== quantasPecas(balanca)) return comecoDaBalanca(balanca)
  if (balanca.modo === 'equilibrar' && guardado.lugares.includes('apontada')) return comecoDaBalanca(balanca)
  return guardado
}

/** Qual é a falsa agora e se ela pesa mais. SEGREDO: só o mestre e a conta das pesagens leem isto. */
export function aFalsa(balanca: BalancaDoPuzzle, trocas: number): { peca: number; pesaMais: boolean } {
  const sorteio = sorteioDaSemente(balanca.semente + trocas * 7919)
  const sorteada = Math.floor(sorteio() * balanca.pecas)
  const pesaMais = balanca.diferenca === 'naoSabe' ? sorteio() < 0.5 : balanca.diferenca === 'pesada'
  return { peca: trocas === 0 && balanca.falsa !== null ? balanca.falsa : sorteada, pesaMais }
}

export function naBandeja(jogo: Pick<BalancaNoProgresso, 'lugares'>, lugar: LugarNaBalanca): number[] {
  return jogo.lugares.flatMap((onde, i) => (onde === lugar ? [i] : []))
}

/** O peso de uma peça boa: a falsa tem um a mais ou a menos. */
const PESO_DA_BOA = 10
/** Até que diferença o prato desce pouco, e até qual desce bastante. */
const FALTA_POUCO = 2
const FALTA_BASTANTE = 7

/** O que a balança mostra com os pratos de agora, de -3 (desce a esquerda) a 3 (desce a direita). */
export function oQueDesce(balanca: BalancaDoPuzzle, jogo: BalancaNoProgresso): number {
  const esquerda = naBandeja(jogo, 'esquerda')
  const direita = naBandeja(jogo, 'direita')
  if (balanca.modo === 'falsa') {
    const falsa = aFalsa(balanca, jogo.trocas)
    const pesa = (pecas: readonly number[]) => pecas.reduce((soma, peca) => soma + PESO_DA_BOA + (peca === falsa.peca ? (falsa.pesaMais ? 1 : -1) : 0), 0)
    return Math.sign(pesa(direita) - pesa(esquerda)) * 2
  }
  const pesa = (indices: readonly number[]) => indices.reduce((soma, i) => soma + balanca.pesos[i], 0)
  const diferenca = pesa(direita) - pesa(esquerda) - balanca.carga
  if (!balanca.mostraQuanto) return Math.sign(diferenca) * 2
  const quanto = Math.abs(diferenca) <= FALTA_POUCO ? 1 : Math.abs(diferenca) <= FALTA_BASTANTE ? 2 : 3
  return Math.sign(diferenca) * quanto
}

/** Os lugares para onde uma peça pode ir neste puzzle, na ordem em que o toque passa por eles. */
export function lugaresDaPeca(balanca: Pick<BalancaDoPuzzle, 'modo' | 'doisPratos'>): readonly LugarNaBalanca[] {
  if (balanca.modo === 'falsa') return ['mesa', 'esquerda', 'direita', 'apontada']
  return balanca.doisPratos ? ['mesa', 'direita', 'esquerda'] : ['mesa', 'direita']
}

/** Alguém mudou uma peça de lugar. `null` = ela não pode ir para lá. Mexer num prato prende o travessão de novo. */
export function porNoPrato(balanca: BalancaDoPuzzle, jogo: BalancaNoProgresso, peca: number, lugar: LugarNaBalanca): BalancaNoProgresso | null {
  const antes = jogo.lugares[peca]
  if (antes === undefined || !lugaresDaPeca(balanca).includes(lugar)) return null
  if (antes === lugar) return jogo
  const noPrato = (onde: LugarNaBalanca) => onde === 'esquerda' || onde === 'direita'
  // Só uma peça é apontada por vez: a que estava lá volta para a mesa.
  const lugares = jogo.lugares.map((onde, i) => (i === peca ? lugar : lugar === 'apontada' && onde === 'apontada' ? 'mesa' : onde))
  return { ...jogo, lugares, solta: noPrato(antes) || noPrato(lugar) ? false : jogo.solta }
}

export type NaoPesa = 'pratos_vazios' | 'pratos_desiguais' | 'ja_pesou' | 'sem_pesagens'

/** Alguém puxou a alavanca. Uma recusa não gasta pesagem. */
export function pesar(balanca: BalancaDoPuzzle, jogo: BalancaNoProgresso, por: QuemMexe): { jogo: BalancaNoProgresso; igualou: boolean; acabaram: boolean } | NaoPesa {
  const esquerda = naBandeja(jogo, 'esquerda')
  const direita = naBandeja(jogo, 'direita')
  if (jogo.solta) return 'ja_pesou'
  if (esquerda.length + direita.length === 0) return 'pratos_vazios'
  // Com números diferentes de peças, o prato mais cheio desce sempre: não diz nada, e gastaria uma pesagem.
  if (balanca.modo === 'falsa' && esquerda.length !== direita.length) return 'pratos_desiguais'
  if (balanca.limite > 0 && jogo.feitas >= balanca.limite) return 'sem_pesagens'
  const desce = oQueDesce(balanca, jogo)
  const feitas = Math.min(CONTA_DA_BALANCA_MAX, jogo.feitas + 1)
  const igualou = balanca.modo === 'equilibrar' && desce === 0
  const acabaram = balanca.modo === 'equilibrar' && !igualou && balanca.limite > 0 && feitas >= balanca.limite
  const notas = [...jogo.notas, { esquerda, direita, desce }].slice(-NOTAS_DA_BALANCA_MAX)
  const fez: FezNaBalanca = igualou ? 'igualou' : acabaram ? 'acabaram' : 'pesou'
  // Acabaram as pesagens: a conta recomeça, e os pesos ficam onde estão para o grupo ver a última.
  return { igualou, acabaram, jogo: { ...jogo, solta: true, feitas: acabaram ? 0 : feitas, notas: acabaram ? [] : notas, ultima: { fez, por } } }
}

/** Alguém disse "é esta" para a peça apontada. `null` = não há nenhuma. */
export function apontar(balanca: BalancaDoPuzzle, jogo: BalancaNoProgresso, por: QuemMexe): { certa: boolean; jogo: BalancaNoProgresso } | null {
  const [peca] = naBandeja(jogo, 'apontada')
  if (balanca.modo !== 'falsa' || peca === undefined) return null
  if (peca === aFalsa(balanca, jogo.trocas).peca) return { certa: true, jogo: { ...jogo, ultima: { fez: 'apontouCerta', por } } }
  const comeco = comecoDaBalanca(balanca)
  return { certa: false, jogo: { ...comeco, trocas: balanca.trocaNoErro ? Math.min(CONTA_DA_BALANCA_MAX, jogo.trocas + 1) : jogo.trocas, ultima: { fez: 'apontouErrada', por } } }
}

/** A balança resolvida (o "Ver resolvido" do editor): a falsa apontada, ou os pesos que igualam. */
export function balancaFeita(balanca: BalancaDoPuzzle): BalancaNoProgresso {
  const comeco = comecoDaBalanca(balanca)
  if (balanca.modo === 'falsa') {
    const { peca } = aFalsa(balanca, 0)
    return { ...comeco, lugares: comeco.lugares.map((lugar, i) => (i === peca ? 'apontada' : lugar)) }
  }
  const jeito = comoIgualar(balanca)
  if (jeito === null) return comeco
  return { ...comeco, solta: true, feitas: 1, lugares: comeco.lugares.map((lugar, i) => (jeito.doOutroLado.includes(i) ? 'direita' : jeito.comACarga.includes(i) ? 'esquerda' : lugar)) }
}

/** A resposta de agora, para o mestre. */
export function solucaoDaBalanca(balanca: BalancaDoPuzzle, trocas: number): string {
  if (balanca.modo === 'equilibrar') return contaEscrita(balanca) ?? 'Nenhum jeito de igualar'
  const falsa = aFalsa(balanca, trocas)
  const { uma, pesada } = NOME_DA_PECA[balanca.material]
  return `${uma} ${falsa.peca + 1}, ${falsa.pesaMais ? `mais ${pesada}` : 'mais leve'}`
}

// ------------------------------------------------------------------ a vista

/** O que o jogador recebe: a falsa, a semente e o peso escondido da carga ficam no mestre. */
export function balancaNaVista(balanca: BalancaDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'balanca' | 'resolvido'>): BalancaNaVista {
  const jogo = balancaNoProgresso(progresso, balanca)
  const vista: BalancaNaVista = {
    modo: balanca.modo,
    material: balanca.material,
    lugares: [...jogo.lugares],
    solta: jogo.solta,
    desce: jogo.solta ? oQueDesce(balanca, jogo) : 0,
    limite: balanca.limite,
    feitas: jogo.feitas,
    ultima: jogo.ultima === null ? null : { fez: jogo.ultima.fez, por: jogo.ultima.por.nome },
  }
  if (balanca.anota) vista.notas = jogo.notas.map((nota) => ({ ...nota }))
  if (balanca.modo === 'falsa') return { ...vista, diferenca: balanca.diferenca }
  vista.pesos = [...balanca.pesos]
  vista.doisPratos = balanca.doisPratos
  if (balanca.mostraCarga || progresso.resolvido !== null) vista.carga = balanca.carga
  return vista
}
