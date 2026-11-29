/**
 * ESPELHOS E FEIXE DE LUZ (28/11, o 10º da `docs/design/puzzles/FILA.md`): uma
 * grade de pedra na parede com um lampião que lança um feixe, espelhos que
 * giram de 45 em 45 graus, pedras que barram, prismas que dividem (e, com as
 * cores ligadas, tingem) e olhos de cristal que acendem quando o feixe chega. O
 * puzzle resolve quando todos os olhos acendem (com a cor certa, se valer).
 *
 * A ÓTICA: o feixe anda casa a casa nos quatro sentidos. O espelho em diagonal
 * vira o feixe 90 graus; de frente (o feixe bate na face) o devolve; de lado o
 * deixa passar rente. O prisma que divide é meio espelho: metade passa reto,
 * metade reflete como o espelho no mesmo giro. O que sai de um prisma de cor
 * sai da cor dele. A pedra, o lampião e o olho param o feixe.
 *
 * Tudo à vista: o jogador vê o tabuleiro inteiro e a tela traça o mesmo feixe
 * que o host (`tracarFeixe` é a regra dos dois). Só o host guarda o começo (a
 * semente) e a casa certa das peças que mudam de casa.
 *
 * Puro: sem React, sem rede.
 */
import { comUltima, ENCAIXE_DA_PECA_QUE_FALTA } from '../deslizantes/deslizantes'
import { ALTURA_DO_QUADRO, GRADE, LARGURA_DO_QUADRO } from './arte'
import { sementeNova, sorteio } from '../giratorias/giratorias'
import { CORES_DA_LUZ, DESENHOS_DOS_ESPELHOS, GIROS_DO_ESPELHO, LADO_DOS_ESPELHOS_MAX, LADO_DOS_ESPELHOS_MIN, LADO_DOS_ESPELHOS_PADRAO, MATERIAIS_DOS_ESPELHOS, MOVEIS_DOS_ESPELHOS_MAX, PECAS_DOS_ESPELHOS_MAX, TABULEIROS_DE_FABRICA, TAMANHO_DO_ENCAIXE_MAX, TAMANHO_DO_ENCAIXE_MIN, TIPOS_DAS_PECAS_DE_LUZ, ULTIMAS_DESLIZADAS_MAX } from '../tipos'
import type { CorDaLuz, EncaixeDoPuzzle, EspelhosDoPuzzle, EspelhosNaVista, EspelhosNoProgresso, MaterialDosEspelhos, PecaDeLuz, PecaDeLuzNaVista, PecaQueFaltaNaVista, ProgressoDoPuzzle, Puzzle, QuemMexe, TipoDaPecaDeLuz } from '../tipos'
import { TABULEIROS } from './tabuleiros'

export const NOME_DOS_ESPELHOS = 'Espelhos e feixe de luz'
export const NOME_DO_MATERIAL_DOS_ESPELHOS: Readonly<Record<MaterialDosEspelhos, string>> = { bronze: 'Bronze', prata: 'Prata velha' }
export const NOME_DA_PECA_DE_LUZ: Readonly<Record<TipoDaPecaDeLuz, string>> = { lampiao: 'Lampião', espelho: 'Espelho', prisma: 'Prisma', pedra: 'Pedra', olho: 'Olho de cristal' }
export const NOME_DA_COR_DA_LUZ: Readonly<Record<CorDaLuz, string>> = { branca: 'Sem cor', vermelha: 'Vermelha', verde: 'Verde', azul: 'Azul', ambar: 'Âmbar' }
/** O nome do giro de um espelho ou prisma (0 a 3) e o lado do lampião. */
export const NOME_DO_GIRO: readonly string[] = ['deitado', 'em diagonal, descendo', 'em pé', 'em diagonal, subindo']
export const NOME_DO_LADO: readonly string[] = ['para cima', 'para a direita', 'para baixo', 'para a esquerda']
export const MOVIMENTOS_DOS_ESPELHOS_MAX = 1_000_000

const SEMENTE_MAX = 0x7fffffff
/** O passo de cada lado (0 cima, 1 direita, 2 baixo, 3 esquerda), em casas. */
const PASSO: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
/** Um traçado nunca anda mais que isto (o laço do feixe já para pelos estados vistos; isto é o cinto). */
const PASSOS_MAX = 20_000
/** A busca da solução desiste depois de tantos traçados ("não deu para conferir"). */
const BUSCA_MAX = 30_000

export function espelhosPadrao(embaralho: number = sementeNova()): EspelhosDoPuzzle {
  return { tipo: 'espelhos', desenho: 'fabrica', fabrica: 'dois', lado: LADO_DOS_ESPELHOS_PADRAO, pecas: [], material: 'bronze', cores: false, mover: false, embaralho }
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiroEntre(valor: unknown, min: number, max: number): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : null
}

/** Gira e tem efeito: o espelho e o prisma que divide (o vidro de cor só tinge, em qualquer giro). */
export function giravel(peca: Pick<PecaDeLuz, 'tipo' | 'divide'>): boolean {
  return peca.tipo === 'espelho' || (peca.tipo === 'prisma' && peca.divide)
}

/**
 * As peças guardadas, uma a uma: casa fora da grade ou repetida some, o segundo
 * lampião some, e passadas `MOVEIS_DOS_ESPELHOS_MAX` peças móveis as outras
 * ficam fixas (a busca da solução fica curta).
 */
export function lerPecasDeLuz(valor: unknown, lado: number): PecaDeLuz[] {
  if (!Array.isArray(valor)) return []
  const total = lado * lado
  const usadas = new Set<number>()
  let lampiao = false
  let moveis = 0
  const pecas: PecaDeLuz[] = []
  for (const bruta of valor.slice(0, PECAS_DOS_ESPELHOS_MAX)) {
    if (!isRecord(bruta)) continue
    const tipo = umDaLista(TIPOS_DAS_PECAS_DE_LUZ, bruta.tipo)
    const casa = inteiroEntre(bruta.casa, 0, total - 1)
    if (tipo === undefined || casa === null || usadas.has(casa) || (tipo === 'lampiao' && lampiao)) continue
    if (tipo === 'lampiao') lampiao = true
    usadas.add(casa)
    const mexivel = (tipo === 'espelho' || tipo === 'prisma') && bruta.fixa !== true && moveis < MOVEIS_DOS_ESPELHOS_MAX
    if (mexivel) moveis++
    pecas.push({
      tipo,
      casa,
      giro: tipo === 'pedra' || tipo === 'olho' ? 0 : (inteiroEntre(bruta.giro, 0, GIROS_DO_ESPELHO - 1) ?? 0),
      fixa: !mexivel,
      cor: tipo === 'prisma' || tipo === 'olho' ? (umDaLista(CORES_DA_LUZ, bruta.cor) ?? 'branca') : 'branca',
      divide: tipo === 'prisma' && bruta.divide !== false,
    })
  }
  return pecas
}

/** Os espelhos guardados, campo a campo (campo torto vira o padrão). `null` = não é espelhos e feixe de luz. */
export function lerEspelhos(valor: unknown): EspelhosDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'espelhos') return null
  const lado = inteiroEntre(valor.lado, LADO_DOS_ESPELHOS_MIN, LADO_DOS_ESPELHOS_MAX) ?? LADO_DOS_ESPELHOS_PADRAO
  return {
    tipo: 'espelhos',
    desenho: umDaLista(DESENHOS_DOS_ESPELHOS, valor.desenho) ?? 'fabrica',
    fabrica: umDaLista(TABULEIROS_DE_FABRICA, valor.fabrica) ?? 'dois',
    lado,
    pecas: lerPecasDeLuz(valor.pecas, lado),
    material: umDaLista(MATERIAIS_DOS_ESPELHOS, valor.material) ?? 'bronze',
    cores: valor.cores === true,
    mover: valor.mover === true,
    embaralho: inteiroEntre(valor.embaralho, 1, SEMENTE_MAX) ?? 1,
    // Só o `true` vale; ausente (o puzzle salvo antes de 29/11) continua sem o campo, igual ao que era.
    ...(valor.pecaFora === true ? { pecaFora: true as const } : {}),
  }
}

/** Os espelhos do puzzle; `null` = ele é de outra mecânica. */
export function espelhosDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): EspelhosDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'espelhos') return null
  return lerEspelhos(futuro)
}

// ------------------------------------------------------------------ o tabuleiro e a ótica

export interface TabuleiroDeLuz {
  lado: number
  /** Na casa e no giro do resolvido do mestre. */
  pecas: readonly PecaDeLuz[]
}

/** O tabuleiro do puzzle: o de fábrica ou o montado pelo mestre. */
export function tabuleiroDosEspelhos(espelhos: Pick<EspelhosDoPuzzle, 'desenho' | 'fabrica' | 'lado' | 'pecas'>): TabuleiroDeLuz {
  if (espelhos.desenho === 'fabrica') {
    const pronto = TABULEIROS[espelhos.fabrica]
    return { lado: pronto.lado, pecas: pronto.pecas }
  }
  return { lado: espelhos.lado, pecas: espelhos.pecas }
}

/** O índice (no tabuleiro) de cada peça que o jogador mexe, na ordem das peças: o número dela nas ações é a posição nesta lista. */
export function indicesMoveis(pecas: readonly Pick<PecaDeLuz, 'tipo' | 'fixa'>[]): number[] {
  return pecas.flatMap((peca, i) => ((peca.tipo === 'espelho' || peca.tipo === 'prisma') && !peca.fixa ? [i] : []))
}

/** Para onde vai o feixe que anda para `direcao` e bate num espelho no `giro`; `null` = de lado (passa rente). */
export function refletir(direcao: number, giro: number): number | null {
  const g = ((giro % GIROS_DO_ESPELHO) + GIROS_DO_ESPELHO) % GIROS_DO_ESPELHO
  // "\" troca direita com baixo e cima com esquerda; "/" troca direita com cima e baixo com esquerda.
  if (g === 1) return direcao ^ 3
  if (g === 3) return direcao ^ 1
  // Deitado, devolve o que sobe ou desce; em pé, o que vai para os lados. O resto passa rente.
  const vertical = direcao % 2 === 0
  return (g === 0) === vertical ? (direcao + 2) % 4 : null
}

export interface TrechoDoFeixe {
  /** Em casas: o meio da casa (x, y) é (x + 0,5, y + 0,5). */
  x1: number
  y1: number
  x2: number
  y2: number
  cor: CorDaLuz
}

export interface FeixeTracado {
  trechos: TrechoDoFeixe[]
  /** As cores que chegaram a cada olho, pelo índice da peça. */
  chegou: Map<number, Set<CorDaLuz>>
  /** Os olhos acesos (o índice da peça): chegou luz, da cor certa quando as cores valem. */
  acesos: number[]
  /** Só na busca: a primeira peça sem giro decidido que o feixe tocou (o traçado para nela). */
  parou: number | null
}

type PecaNaOtica = Pick<PecaDeLuz, 'tipo' | 'casa' | 'giro' | 'cor' | 'divide'>

function acesosDe(pecas: readonly PecaNaOtica[], chegou: Map<number, Set<CorDaLuz>>, cores: boolean): number[] {
  return pecas.flatMap((peca, i) => {
    const luz = chegou.get(i)
    if (peca.tipo !== 'olho' || luz === undefined || luz.size === 0) return []
    return !cores || peca.cor === 'branca' || luz.has(peca.cor) ? [i] : []
  })
}

/**
 * O feixe do lampião, frente a frente (largura), até cada ramo bater numa peça
 * que para ou sair da grade. Um estado (casa, sentido, cor) que já saiu não sai
 * de novo, então espelho em laço não trava. `indefinida` (a busca) diz quais
 * peças ainda não têm giro: a primeira que o feixe tocar para o traçado.
 */
export function tracarFeixe(lado: number, pecas: readonly PecaNaOtica[], cores: boolean, indefinida?: (indice: number) => boolean): FeixeTracado {
  const naCasa = new Map<number, number>()
  pecas.forEach((peca, i) => naCasa.set(peca.casa, i))
  const trechos: TrechoDoFeixe[] = []
  const chegou = new Map<number, Set<CorDaLuz>>()
  const pronto = (parou: number | null): FeixeTracado => ({ trechos, chegou, acesos: acesosDe(pecas, chegou, cores), parou })
  const lampiao = pecas.find((peca) => peca.tipo === 'lampiao')
  if (lampiao === undefined) return pronto(null)
  const fila: { x: number; y: number; direcao: number; cor: CorDaLuz }[] = [{ x: lampiao.casa % lado, y: Math.floor(lampiao.casa / lado), direcao: lampiao.giro % 4, cor: 'branca' }]
  const saidos = new Set<string>()
  let passos = 0
  for (let frente = fila.shift(); frente !== undefined; frente = fila.shift()) {
    const [dx, dy] = PASSO[frente.direcao] ?? [0, 0]
    const x1 = frente.x + 0.5
    const y1 = frente.y + 0.5
    let x = frente.x
    let y = frente.y
    for (;;) {
      if (++passos > PASSOS_MAX) return pronto(null)
      x += dx
      y += dy
      // A face de onde o feixe entra na casa (x, y); fora da grade, a borda.
      const face = { x2: x + 0.5 - dx * 0.5, y2: y + 0.5 - dy * 0.5, cor: frente.cor }
      if (x < 0 || y < 0 || x >= lado || y >= lado) {
        trechos.push({ x1, y1, ...face })
        break
      }
      const indice = naCasa.get(y * lado + x)
      const peca = indice === undefined ? undefined : pecas[indice]
      if (indice === undefined || peca === undefined) continue
      if (peca.tipo === 'pedra' || peca.tipo === 'lampiao') {
        trechos.push({ x1, y1, ...face })
        break
      }
      if (indefinida?.(indice) === true && giravel(peca)) return pronto(indice)
      trechos.push({ x1, y1, x2: x + 0.5, y2: y + 0.5, cor: frente.cor })
      if (peca.tipo === 'olho') {
        const luz = chegou.get(indice) ?? new Set<CorDaLuz>()
        luz.add(frente.cor)
        chegou.set(indice, luz)
        break
      }
      const cor = peca.tipo === 'prisma' && cores && peca.cor !== 'branca' ? peca.cor : frente.cor
      const refletido = refletir(frente.direcao, peca.giro)
      const saidas = peca.tipo === 'espelho' ? [refletido ?? frente.direcao] : peca.divide && refletido !== null ? [frente.direcao, refletido] : [frente.direcao]
      for (const direcao of saidas) {
        const chave = `${indice}:${direcao}:${cor}`
        if (saidos.has(chave)) continue
        saidos.add(chave)
        fila.push({ x, y, direcao, cor })
      }
      break
    }
  }
  return pronto(null)
}

/** Todos os olhos acesos (e há pelo menos um). */
export function todosAcesos(pecas: readonly Pick<PecaDeLuz, 'tipo'>[], feixe: Pick<FeixeTracado, 'acesos'>): boolean {
  const olhos = pecas.filter((peca) => peca.tipo === 'olho').length
  return olhos > 0 && feixe.acesos.length === olhos
}

// ------------------------------------------------------------------ a busca da solução (o editor confere)

export interface SolucaoDosEspelhos {
  /** O giro de cada peça móvel (na ordem das móveis), na casa certa dela. */
  giros: number[]
  /** Quantos passos de 45 graus, pelo lado mais curto, a partir do giro pedido (0 sem ele). */
  custo: number
}

export type BuscaDosEspelhos = { tipo: 'achou'; solucao: SolucaoDosEspelhos } | { tipo: 'sem' } | { tipo: 'incerto' } | { tipo: 'incompleto'; falta: 'lampiao' | 'olho' }

const lembradas = new Map<string, BuscaDosEspelhos>()
const LEMBRADAS_MAX = 24

/**
 * Busca em profundidade nos giros das peças móveis, só nas que o feixe toca: o
 * traçado para na primeira sem giro decidido, e cada um dos 4 giros dela abre um
 * ramo. Com `de` (o giro de começo de cada móvel), acha a de menos giros
 * (podando o que já custa mais); sem, devolve a primeira. A peça que o feixe não
 * toca fica como está (no `de`, ou no giro do mestre).
 */
export function buscarSolucao(tabuleiro: TabuleiroDeLuz, cores: boolean, de?: readonly number[]): BuscaDosEspelhos {
  const chave = JSON.stringify([tabuleiro.lado, tabuleiro.pecas, cores, de ?? null])
  const lembrada = lembradas.get(chave)
  if (lembrada !== undefined) return lembrada
  const achado = buscar(tabuleiro, cores, de)
  if (lembradas.size >= LEMBRADAS_MAX) lembradas.delete(lembradas.keys().next().value ?? '')
  lembradas.set(chave, achado)
  return achado
}

function buscar(tabuleiro: TabuleiroDeLuz, cores: boolean, de: readonly number[] | undefined): BuscaDosEspelhos {
  const { lado, pecas } = tabuleiro
  if (!pecas.some((peca) => peca.tipo === 'lampiao')) return { tipo: 'incompleto', falta: 'lampiao' }
  if (!pecas.some((peca) => peca.tipo === 'olho')) return { tipo: 'incompleto', falta: 'olho' }
  const moveis = indicesMoveis(pecas)
  const ordem = new Map(moveis.map((indice, m) => [indice, m]))
  const atual = pecas.map((peca) => ({ ...peca }))
  const decididas = new Set<number>()
  const distancia = (m: number, giro: number): number => {
    if (de === undefined) return 0
    const d = (((de[m] ?? 0) - giro) % GIROS_DO_ESPELHO + GIROS_DO_ESPELHO) % GIROS_DO_ESPELHO
    return Math.min(d, GIROS_DO_ESPELHO - d)
  }
  let melhor: SolucaoDosEspelhos | null = null
  let nos = 0
  let estourou = false
  /** Devolve `true` para parar a busca inteira. */
  const ramo = (custo: number): boolean => {
    if (++nos > BUSCA_MAX) {
      estourou = true
      return true
    }
    if (melhor !== null && custo >= melhor.custo) return false
    const feixe = tracarFeixe(lado, atual, cores, (indice) => ordem.has(indice) && !decididas.has(indice))
    if (feixe.parou !== null) {
      const indice = feixe.parou
      const m = ordem.get(indice) ?? 0
      const giros = [0, 1, 2, 3].sort((a, b) => distancia(m, a) - distancia(m, b))
      decididas.add(indice)
      for (const giro of giros) {
        const peca = atual[indice]
        if (peca !== undefined) atual[indice] = { ...peca, giro }
        if (ramo(custo + distancia(m, giro))) return true
      }
      decididas.delete(indice)
      return false
    }
    if (!todosAcesos(atual, feixe)) return false
    melhor = { giros: moveis.map((indice, m) => (decididas.has(indice) ? (atual[indice]?.giro ?? 0) : (de?.[m] ?? pecas[indice]?.giro ?? 0))), custo }
    return de === undefined
  }
  ramo(0)
  // Estourou depois de achar: a solução vale, só pode não ser a mais curta.
  if (melhor !== null) return { tipo: 'achou', solucao: melhor }
  return estourou ? { tipo: 'incerto' } : { tipo: 'sem' }
}

// ------------------------------------------------------------------ o começo, o progresso e a regra (só no host)

/** As peças como estão: as móveis na casa e no giro do estado, as fixas no lugar. */
export function pecasNoEstado(tabuleiro: TabuleiroDeLuz, estado: Pick<EspelhosNoProgresso, 'giros' | 'casas'>): PecaDeLuz[] {
  const pecas = tabuleiro.pecas.map((peca) => ({ ...peca }))
  indicesMoveis(tabuleiro.pecas).forEach((indice, m) => {
    const peca = pecas[indice]
    if (peca !== undefined) pecas[indice] = { ...peca, casa: estado.casas[m] ?? peca.casa, giro: estado.giros[m] ?? peca.giro }
  })
  return pecas
}

/** As peças sem a que falta (`fora`, o índice no tabuleiro): ela sai da grade (casa -1) e o feixe passa reto pela casa dela. */
function semAQueFalta<T extends { casa: number }>(pecas: readonly T[], fora: number | null): readonly T[] {
  return fora === null || fora < 0 ? pecas : pecas.map((peca, i) => (i === fora ? { ...peca, casa: -1 } : peca))
}

function resolvidoEm(tabuleiro: TabuleiroDeLuz, cores: boolean, estado: Pick<EspelhosNoProgresso, 'giros' | 'casas'>, fora: number | null = null): boolean {
  const pecas = semAQueFalta(pecasNoEstado(tabuleiro, estado), fora)
  return todosAcesos(pecas, tracarFeixe(tabuleiro.lado, pecas, cores))
}

function embaralhar<T>(lista: T[], sortear: () => number): T[] {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sortear() * (i + 1))
    const a = lista[i] as T
    lista[i] = lista[j] as T
    lista[j] = a
  }
  return lista
}

/**
 * O começo, da semente: cada peça que gira num giro sorteado e, com `mover`,
 * cada móvel numa casa livre sorteada (longe da casa certa quando dá). Nunca
 * vem resolvido: se vier, gira mais uma peça, e por fim tenta outra semente.
 */
export function comecoDosEspelhos(espelhos: EspelhosDoPuzzle): EspelhosNoProgresso {
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const moveis = indicesMoveis(tabuleiro.pecas)
  let estado: EspelhosNoProgresso = { giros: [], casas: [], movimentos: 0, ultimas: [] }
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const sortear = sorteio(((espelhos.embaralho + tentativa * 0x9e3779b1) >>> 0) || 1)
    const giros = moveis.map((indice) => {
      const peca = tabuleiro.pecas[indice]
      return peca !== undefined && giravel(peca) ? Math.floor(sortear() * GIROS_DO_ESPELHO) : (peca?.giro ?? 0)
    })
    let casas = moveis.map((indice) => tabuleiro.pecas[indice]?.casa ?? 0)
    if (espelhos.mover) {
      const fixas = new Set(tabuleiro.pecas.filter((_, i) => !moveis.includes(i)).map((peca) => peca.casa))
      const livres = embaralhar(Array.from({ length: tabuleiro.lado * tabuleiro.lado }, (_, casa) => casa).filter((casa) => !fixas.has(casa)), sortear)
      const tomadas = new Set<number>()
      casas = casas.map((certa) => {
        const casa = livres.find((livre) => !tomadas.has(livre) && livre !== certa) ?? livres.find((livre) => !tomadas.has(livre)) ?? certa
        tomadas.add(casa)
        return casa
      })
    }
    estado = { giros, casas, movimentos: 0, ultimas: [] }
    for (let volta = 0; volta < moveis.length * GIROS_DO_ESPELHO && resolvidoEm(tabuleiro, espelhos.cores, estado); volta++) {
      const m = volta % moveis.length
      const peca = tabuleiro.pecas[moveis[m] ?? -1]
      if (peca !== undefined && giravel(peca)) estado.giros[m] = ((estado.giros[m] ?? 0) + 1) % GIROS_DO_ESPELHO
    }
    if (!resolvidoEm(tabuleiro, espelhos.cores, estado)) return estado
  }
  return estado
}

/** O tabuleiro resolvido (o "Ver resolvido" do editor): as móveis na casa certa, no giro da solução de menos giros. */
export function espelhosResolvidos(espelhos: EspelhosDoPuzzle): EspelhosNoProgresso | null {
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const comeco = comecoDosEspelhos(espelhos)
  const busca = buscarSolucao(tabuleiro, espelhos.cores, comeco.giros)
  if (busca.tipo !== 'achou') return null
  return { giros: busca.solucao.giros, casas: indicesMoveis(tabuleiro.pecas).map((indice) => tabuleiro.pecas[indice]?.casa ?? 0), movimentos: 0, ultimas: [] }
}

/** O tabuleiro de agora: o guardado, se casa com o puzzle (as casas livres, sem repetir); senão, o começo. */
export function espelhosNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'espelhos'>, espelhos: EspelhosDoPuzzle): EspelhosNoProgresso {
  const guardado = progresso.espelhos
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const moveis = indicesMoveis(tabuleiro.pecas)
  const total = tabuleiro.lado * tabuleiro.lado
  if (guardado !== undefined && guardado.giros.length === moveis.length && guardado.casas.length === moveis.length && guardado.giros.every((giro) => inteiroEntre(giro, 0, GIROS_DO_ESPELHO - 1) !== null)) {
    const casas = espelhos.mover ? guardado.casas : moveis.map((indice) => tabuleiro.pecas[indice]?.casa ?? 0)
    const fixas = new Set(tabuleiro.pecas.filter((_, i) => !moveis.includes(i)).map((peca) => peca.casa))
    if (casas.every((casa) => inteiroEntre(casa, 0, total - 1) !== null && !fixas.has(casa)) && new Set(casas).size === casas.length) {
      return { giros: [...guardado.giros], casas: [...casas], movimentos: guardado.movimentos, ultimas: guardado.ultimas.filter((ultima) => ultima.peca >= 0 && ultima.peca < moveis.length) }
    }
  }
  return comecoDosEspelhos(espelhos)
}

/**
 * Mexe a peça móvel `peca`: o giro e a casa novos, em valores absolutos (dois
 * jogadores na mesma peça: vale o último). `null` = pedido torto (peça que não
 * existe, giro no vidro de cor, casa sem `mover`); `ocupado` = a casa tem outra
 * peça. Pedido que não muda nada vale, mas não conta movimento.
 */
export function mexerNosEspelhos(estado: EspelhosNoProgresso, espelhos: EspelhosDoPuzzle, peca: number, casa: number | undefined, giro: number | undefined, quem: QuemMexe): EspelhosNoProgresso | 'ocupado' | null {
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const indice = indicesMoveis(tabuleiro.pecas)[peca]
  const base = indice === undefined ? undefined : tabuleiro.pecas[indice]
  if (base === undefined || (casa === undefined && giro === undefined)) return null
  if (giro !== undefined && (inteiroEntre(giro, 0, GIROS_DO_ESPELHO - 1) === null || !giravel(base))) return null
  if (casa !== undefined) {
    if (!espelhos.mover || inteiroEntre(casa, 0, tabuleiro.lado * tabuleiro.lado - 1) === null) return null
    if (casa !== estado.casas[peca] && pecasNoEstado(tabuleiro, estado).some((outra, i) => i !== indice && outra.casa === casa)) return 'ocupado'
  }
  const giros = [...estado.giros]
  const casas = [...estado.casas]
  if (giro !== undefined) giros[peca] = giro
  if (casa !== undefined) casas[peca] = casa
  const mudou = giros[peca] !== estado.giros[peca] || casas[peca] !== estado.casas[peca]
  return { giros, casas, movimentos: Math.min(MOVIMENTOS_DOS_ESPELHOS_MAX, estado.movimentos + (mudou ? 1 : 0)), ultimas: mudou ? comUltima(estado.ultimas, peca, quem).slice(-ULTIMAS_DESLIZADAS_MAX) : estado.ultimas }
}

/** Todos os olhos acesos no estado (a regra do host). `falta`: o espelho que falta, que só conta encaixado. */
export function espelhosCertos(estado: Pick<EspelhosNoProgresso, 'giros' | 'casas'>, espelhos: EspelhosDoPuzzle, falta: PecaQueFaltaNaVista | null = null): boolean {
  return resolvidoEm(tabuleiroDosEspelhos(espelhos), espelhos.cores, estado, falta === null || falta.posta ? null : falta.peca)
}

// ------------------------------------------------------------------ o espelho que falta, fora da grade (29/11)

type EncaixeDePeca = Extract<EncaixeDoPuzzle, { jeito: 'peca' }>

/**
 * O espelho que falta: o índice (no tabuleiro) do primeiro espelho móvel que o
 * feixe toca no resolvido do mestre (sem ele o feixe nem sai do lugar certo);
 * sem nenhum no caminho, o primeiro espelho móvel. `null` = sem `pecaFora`, ou
 * o tabuleiro não tem espelho que o jogador mexa.
 */
export function espelhoQueFalta(espelhos: Pick<EspelhosDoPuzzle, 'desenho' | 'fabrica' | 'lado' | 'pecas' | 'cores' | 'pecaFora'>): number | null {
  if (espelhos.pecaFora !== true) return null
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const moveis = new Set(indicesMoveis(tabuleiro.pecas))
  const ehEspelho = (indice: number): boolean => moveis.has(indice) && tabuleiro.pecas[indice]?.tipo === 'espelho'
  const tocado = tracarFeixe(tabuleiro.lado, tabuleiro.pecas, espelhos.cores, ehEspelho).parou
  if (tocado !== null) return tocado
  const primeiro = tabuleiro.pecas.findIndex((_, indice) => ehEspelho(indice))
  return primeiro >= 0 ? primeiro : null
}

/** O id do item: o mesmo espelho para o mesmo metal em todas as grades (como as placas do relevo). */
export function idDoItemDoEspelhoQueFalta(espelhos: Pick<EspelhosDoPuzzle, 'material'>): string {
  return `item_espelho_${espelhos.material}`
}

export function nomeDoEspelhoQueFalta(espelhos: Pick<EspelhosDoPuzzle, 'material'>): string {
  return espelhos.material === 'prata' ? 'Espelho de prata velha' : 'Espelho de bronze'
}

export function descricaoDoEspelhoQueFalta(espelhos: Pick<EspelhosDoPuzzle, 'material'>): string {
  const de = espelhos.material === 'prata' ? 'de prata velha' : 'de bronze polido'
  return `Um espelho comprido ${de}, preso num disco com um eixo no meio para girar. Parece faltar numa grade de espelhos e feixe de luz.`
}

/**
 * O encaixe do espelho que falta: a peça certa é o item dele; `x`, `y` e `t`
 * ficam na casa dele no resolvido, para o app que não conhece a peça fora
 * mostrar ao menos um encaixe no lugar (a tela nova o desenha na casa de agora).
 */
export function encaixeDoEspelhoQueFalta(espelhos: EspelhosDoPuzzle): EncaixeDePeca | null {
  const indice = espelhoQueFalta(espelhos)
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const peca = indice === null ? undefined : tabuleiro.pecas[indice]
  if (peca === undefined) return null
  const passo = GRADE.lado / tabuleiro.lado
  const arredondar = (n: number) => Math.round(n * 100) / 100
  return {
    id: ENCAIXE_DA_PECA_QUE_FALTA,
    x: arredondar(((GRADE.x + ((peca.casa % tabuleiro.lado) + 0.5) * passo) / LARGURA_DO_QUADRO) * 100),
    y: arredondar(((GRADE.y + (Math.floor(peca.casa / tabuleiro.lado) + 0.5) * passo) / ALTURA_DO_QUADRO) * 100),
    t: arredondar(Math.min(TAMANHO_DO_ENCAIXE_MAX, Math.max(TAMANHO_DO_ENCAIXE_MIN, (passo / LARGURA_DO_QUADRO) * 100))),
    forma: 'redondo',
    jeito: 'peca',
    itemId: idDoItemDoEspelhoQueFalta(espelhos),
  }
}

/** O encaixe do espelho que falta guardado no puzzle; `null` = o espelho vem na grade (ou o arquivo veio sem ele). */
export function encaixeDoEspelhoNoPuzzle(puzzle: Pick<Puzzle, 'encaixes'>, espelhos: EspelhosDoPuzzle): EncaixeDePeca | null {
  if (espelhoQueFalta(espelhos) === null) return null
  return puzzle.encaixes.find((encaixe): encaixe is EncaixeDePeca => encaixe.id === ENCAIXE_DA_PECA_QUE_FALTA && encaixe.jeito === 'peca') ?? null
}

/** O puzzle com o encaixe do espelho que falta em dia com a grade (o metal muda o item; o espelho na grade tira o encaixe). */
export function comEspelhoQueFalta(puzzle: Puzzle): Puzzle {
  const espelhos = espelhosDoPuzzle(puzzle)
  const outros = puzzle.encaixes.filter((encaixe) => encaixe.id !== ENCAIXE_DA_PECA_QUE_FALTA)
  const encaixe = espelhos === null ? null : encaixeDoEspelhoQueFalta(espelhos)
  if (encaixe === null) return outros.length === puzzle.encaixes.length ? puzzle : { ...puzzle, encaixes: outros }
  // Na frente: o leitor corta no teto de encaixes, e o que sobra de outra mecânica é que deve cair.
  return { ...puzzle, encaixes: [encaixe, ...outros] }
}

/** O espelho que falta agora: o índice dele e se já foi encaixado; `null` = nada falta (ou o arquivo veio sem o encaixe). */
export function faltaNosEspelhos(puzzle: Pick<Puzzle, 'encaixes'>, espelhos: EspelhosDoPuzzle, progresso: Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): PecaQueFaltaNaVista | null {
  const encaixe = encaixeDoEspelhoNoPuzzle(puzzle, espelhos)
  const peca = espelhoQueFalta(espelhos)
  if (encaixe === null || peca === null) return null
  const encaixes = progresso.encaixes ?? {}
  return { peca, posta: Object.hasOwn(encaixes, encaixe.id) && (encaixes[encaixe.id] ?? null) !== null }
}

// ------------------------------------------------------------------ a vista e o que a tela prevê

/** O tabuleiro para o jogador, por lista branca: as peças onde estão agora, nunca a semente nem a casa certa. */
export function espelhosNaVista(espelhos: EspelhosDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'espelhos'>, estado: EspelhosNoProgresso = espelhosNoProgresso(progresso, espelhos), falta: PecaQueFaltaNaVista | null = null): EspelhosNaVista {
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const moveis = indicesMoveis(tabuleiro.pecas)
  const vista: EspelhosNaVista = {
    material: espelhos.material,
    lado: tabuleiro.lado,
    cores: espelhos.cores,
    mover: espelhos.mover,
    pecas: pecasNoEstado(tabuleiro, estado).map((peca, i): PecaDeLuzNaVista => ({ tipo: peca.tipo, casa: peca.casa, giro: peca.giro, cor: peca.cor, divide: peca.divide, movel: moveis.includes(i) ? moveis.indexOf(i) : null })),
    movimentos: estado.movimentos,
    ultimas: estado.ultimas.map((ultima) => ({ peca: ultima.peca, por: ultima.por.nome })),
  }
  if (falta !== null) vista.pecaQueFalta = { ...falta }
  return vista
}

/** O índice da peça que ainda falta na vista (fora da grade); `null` = todas estão nela. */
export function foraDaVista(vista: Pick<EspelhosNaVista, 'pecaQueFalta'>): number | null {
  return vista.pecaQueFalta === undefined || vista.pecaQueFalta.posta ? null : vista.pecaQueFalta.peca
}

/** O feixe da vista (a tela traça o mesmo que o host); o espelho que falta não reflete. */
export function feixeDaVista(vista: Pick<EspelhosNaVista, 'lado' | 'pecas' | 'cores' | 'pecaQueFalta'>): FeixeTracado {
  return tracarFeixe(vista.lado, semAQueFalta(vista.pecas, foraDaVista(vista)), vista.cores)
}

/** O lance previsto na tela, sem esperar o host: `null` = o host recusaria (casa ocupada, fora da grade, giro no vidro, o espelho que ainda falta). */
export function preverNaVista(vista: EspelhosNaVista, peca: number, casa: number | undefined, giro: number | undefined): EspelhosNaVista | null {
  const atual = vista.pecas.find((p) => p.movel === peca)
  if (atual === undefined) return null
  if (vista.pecas.indexOf(atual) === foraDaVista(vista)) return null
  if (giro !== undefined && !giravel(atual)) return null
  if (casa !== undefined) {
    if (!vista.mover || casa < 0 || casa >= vista.lado * vista.lado) return null
    if (casa !== atual.casa && vista.pecas.some((p) => p !== atual && p.casa === casa)) return null
  }
  const nova = { ...atual, casa: casa ?? atual.casa, giro: giro ?? atual.giro }
  if (nova.casa === atual.casa && nova.giro === atual.giro) return vista
  return { ...vista, movimentos: vista.movimentos + 1, pecas: vista.pecas.map((p) => (p === atual ? nova : p)) }
}

// ------------------------------------------------------------------ os textos do mestre

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

/** O tabuleiro numa linha (a barra do editor e a ficha): "Dois olhos, 7 x 7: 4 peças que o jogador gira". */
export function textoDoTabuleiro(espelhos: EspelhosDoPuzzle): string {
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const nome = espelhos.desenho === 'fabrica' ? TABULEIROS[espelhos.fabrica].nome : 'Montado por você'
  const moveis = indicesMoveis(tabuleiro.pecas).length
  const olhos = tabuleiro.pecas.filter((peca) => peca.tipo === 'olho').length
  return `${nome}, ${tabuleiro.lado} x ${tabuleiro.lado}: ${plural(moveis, 'peça que o jogador', 'peças que o jogador')} ${espelhos.mover ? 'gira e muda de casa' : 'gira'}, ${plural(olhos, 'olho', 'olhos')}${espelhos.cores ? ', com cores' : ''}`
}

/** A conferência do editor: tem solução, de quantos giros a partir do começo, ou o que falta. */
export function textoDaConferencia(espelhos: EspelhosDoPuzzle): string {
  const tabuleiro = tabuleiroDosEspelhos(espelhos)
  const comeco = comecoDosEspelhos(espelhos)
  const busca = buscarSolucao(tabuleiro, espelhos.cores, comeco.giros)
  if (busca.tipo === 'incompleto') return busca.falta === 'lampiao' ? 'Falta o lampião: ponha um na grade.' : 'Falta um olho de cristal: ponha pelo menos um na grade.'
  if (busca.tipo === 'sem') return 'Sem solução: nenhum giro das peças móveis leva o feixe a todos os olhos. Mude ou solte uma peça.'
  if (busca.tipo === 'incerto') return 'Peças demais no caminho do feixe para conferir tudo: teste como jogador antes de usar.'
  const mover = espelhos.mover ? `, mais ${plural(indicesMoveis(tabuleiro.pecas).length, 'peça', 'peças')} para pôr no lugar` : ''
  return `Tem solução: a mais curta pede ${plural(busca.solucao.custo, 'giro', 'giros')} de 45 graus a partir do começo${mover}.`
}

/** O progresso para o mestre (ficha do desafio): os movimentos e quantos olhos estão acesos. */
export function textoDosEspelhos(espelhos: EspelhosDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'espelhos' | 'resolvido'> & Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): string {
  const movimentos = plural(espelhosNoProgresso(progresso, espelhos).movimentos, 'movimento', 'movimentos')
  if (progresso.resolvido) return `Resolvido em ${movimentos}.`
  // O mestre não tem o puzzle aqui: o espelho que falta conta pelo campo do tabuleiro e pelo encaixe no progresso.
  const indice = espelhoQueFalta(espelhos)
  const encaixes = progresso.encaixes ?? {}
  const posta = Object.hasOwn(encaixes, ENCAIXE_DA_PECA_QUE_FALTA) && (encaixes[ENCAIXE_DA_PECA_QUE_FALTA] ?? null) !== null
  const vista = espelhosNaVista(espelhos, progresso, undefined, indice === null ? null : { peca: indice, posta })
  const olhos = vista.pecas.filter((peca) => peca.tipo === 'olho').length
  const fora = indice === null ? '' : posta ? '; o espelho que faltava está na grade' : '; o espelho que falta ainda não foi encaixado'
  return `${movimentos}; ${feixeDaVista(vista).acesos.length} de ${plural(olhos, 'olho aceso', 'olhos acesos')}${fora}.`
}
