/**
 * FIOS E CONEXÕES (28/11, o 11º da `docs/design/puzzles/FILA.md`): um painel
 * elétrico na parede, com uma grade de 4 x 4 a 8 x 8, em dois modos.
 *
 * GIRAR: cada casa tem uma peça de fio de cobre (reta, curva, tê ou cruz), uma
 * fonte (o borne que dá a corrente) ou uma lâmpada. Duas casas vizinhas se ligam
 * quando as duas têm saída uma para a outra, e a corrente corre por tudo o que
 * está ligado a uma fonte. Resolve quando todas as lâmpadas acendem. Com as
 * cores, cada lâmpada pede a fonte da cor dela, e uma rede com fontes de duas
 * cores dá curto (nada acende nela).
 *
 * PARES: terminais de cor aos pares. O jogador puxa o fio de um terminal até o
 * outro da mesma cor, de casa vizinha em casa vizinha; um fio não passa por casa
 * de outro nem por terminal de outra cor (não cruza). Resolve com todos os pares
 * ligados e, com `cobrir`, com toda casa com fio.
 *
 * Tudo à vista: a tela calcula a corrente e os fios com a mesma regra do host
 * (`energiaDaPlaca`, `estadoDosPares`, `conferirCaminho`). Só o host guarda a
 * semente, o embaralho e a solução.
 *
 * Puro: sem React, sem rede.
 */
import { comUltima, ENCAIXE_DA_PECA_QUE_FALTA } from '../deslizantes/deslizantes'
import { sementeNova, sorteio } from '../giratorias/giratorias'
import { CORES_DOS_FIOS, DESENHOS_DOS_FIOS, FONTES_DOS_FIOS_MAX, FORMAS_DO_FIO, GIROS_DO_FIO, LADO_DOS_FIOS_MAX, LADO_DOS_FIOS_MIN, LADO_DOS_FIOS_PADRAO, LAMPADAS_DOS_FIOS_MAX, MATERIAIS_DOS_FIOS, MODOS_DOS_FIOS, PARES_DOS_FIOS_MAX, PARES_DOS_FIOS_MIN, PLACAS_DE_FABRICA, TAMANHO_DO_ENCAIXE_MAX, TAMANHO_DO_ENCAIXE_MIN, ULTIMAS_DESLIZADAS_MAX } from '../tipos'
import type { EncaixeDoPuzzle, FiosDoPuzzle, FiosNaVista, FiosNoProgresso, FormaDoFio, MaterialDosFios, ModoDosFios, PecaDeFio, PecaQueFaltaNaVista, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { ALTURA_DO_QUADRO, GRADE, LARGURA_DO_QUADRO } from './arte'
import { PLACAS } from './placas'

export const NOME_DOS_FIOS = 'Fios e conexões'
export const NOME_DO_MATERIAL_DOS_FIOS: Readonly<Record<MaterialDosFios, string>> = { latao: 'Latão', ferro: 'Ferro' }
export const NOME_DO_MODO_DOS_FIOS: Readonly<Record<ModoDosFios, string>> = { girar: 'Girar peças', pares: 'Ligar pares' }
export const NOME_DA_FORMA_DO_FIO: Readonly<Record<FormaDoFio, string>> = { fonte: 'Fonte', destino: 'Lâmpada', reta: 'Reta', curva: 'Curva', te: 'Tê', cruz: 'Cruz', terminal: 'Terminal' }
/** O nome de cada cor, no masculino ("fio vermelho", "terminal azul"). */
export const NOME_DA_COR_DO_FIO: readonly string[] = ['vermelho', 'azul', 'verde', 'amarelo', 'violeta', 'laranja']
export const NOME_DO_LADO_DO_FIO: readonly string[] = ['para cima', 'para a direita', 'para baixo', 'para a esquerda']
export const MOVIMENTOS_DOS_FIOS_MAX = 1_000_000
/** A corrente sem cor (as cores desligadas). */
export const SEM_COR = -1

const SEMENTE_MAX = 0x7fffffff
/** O passo de cada lado (0 cima, 1 direita, 2 baixo, 3 esquerda), em casas. */
const PASSO: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
/** As saídas de cada forma no giro 0, em bits: 1 cima, 2 direita, 4 baixo, 8 esquerda. */
const SAIDAS: Readonly<Record<FormaDoFio, number>> = { fonte: 1, destino: 1, terminal: 0, reta: 5, curva: 3, te: 7, cruz: 15 }
/** A busca da solução dos pares desiste depois de tantos passos ("não deu para conferir"). */
const BUSCA_MAX = 120_000
const LEMBRADAS_MAX = 24

export function fiosPadrao(embaralho: number = sementeNova()): FiosDoPuzzle {
  const semente = ((Math.imul(embaralho, 2654435761) >>> 0) % SEMENTE_MAX) || 1
  return { tipo: 'fios', modo: 'girar', desenho: 'fabrica', fabrica: 'elevador', lado: LADO_DOS_FIOS_PADRAO, quantos: 2, fontes: 1, semente, pecas: [], material: 'latao', cores: false, cobrir: true, embaralho }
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

/** Quantas lâmpadas cabem numa placa deste lado (fonte e lâmpada não encostam). */
export function lampadasMaxDoLado(lado: number): number {
  return Math.max(1, Math.min(LAMPADAS_DOS_FIOS_MAX, Math.floor((lado * lado) / 5)))
}

/** Quantos pares cabem numa placa deste lado (cada fio com pelo menos 3 casas). */
export function paresMaxDoLado(lado: number): number {
  return Math.max(PARES_DOS_FIOS_MIN, Math.min(PARES_DOS_FIOS_MAX, Math.floor((lado * lado) / 4)))
}

/** O jogador gira esta forma (fonte, lâmpada, terminal e cruz não giram). */
export function formaQueGira(forma: FormaDoFio): boolean {
  return forma === 'reta' || forma === 'curva' || forma === 'te'
}

/** Quantos giros a forma tem de diferentes: a reta 2, a cruz e o terminal 1, as outras 4. */
export function periodoDaForma(forma: FormaDoFio): number {
  return forma === 'cruz' || forma === 'terminal' ? 1 : forma === 'reta' ? 2 : 4
}

/** As saídas de uma peça no giro dela, em bits (1 cima, 2 direita, 4 baixo, 8 esquerda). */
export function saidasDaPeca(peca: Pick<PecaDeFio, 'forma' | 'giro'>): number {
  let bits = SAIDAS[peca.forma]
  const giro = ((peca.giro % GIROS_DO_FIO) + GIROS_DO_FIO) % GIROS_DO_FIO
  for (let i = 0; i < giro; i++) bits = ((bits << 1) | (bits >> 3)) & 15
  return bits
}

/**
 * As peças guardadas, uma a uma: casa fora da grade ou repetida some; cada modo
 * fica só com as dele (no de pares, só terminais, e no máximo dois por cor).
 */
export function lerPecasDeFio(valor: unknown, lado: number, modo: ModoDosFios): PecaDeFio[] {
  if (!Array.isArray(valor)) return []
  const total = lado * lado
  const usadas = new Set<number>()
  const porCor = new Map<number, number>()
  const pecas: PecaDeFio[] = []
  for (const bruta of valor.slice(0, total)) {
    if (!isRecord(bruta)) continue
    const forma = umDaLista(FORMAS_DO_FIO, bruta.forma)
    const casa = inteiroEntre(bruta.casa, 0, total - 1)
    if (forma === undefined || casa === null || usadas.has(casa) || (modo === 'pares') !== (forma === 'terminal')) continue
    const temCor = forma === 'fonte' || forma === 'destino' || forma === 'terminal'
    const cor = temCor ? (inteiroEntre(bruta.cor, 0, CORES_DOS_FIOS - 1) ?? 0) : 0
    if (forma === 'terminal') {
      const ja = porCor.get(cor) ?? 0
      if (ja >= 2) continue
      porCor.set(cor, ja + 1)
    }
    usadas.add(casa)
    pecas.push({ forma, casa, giro: forma === 'terminal' || forma === 'cruz' ? 0 : (inteiroEntre(bruta.giro, 0, GIROS_DO_FIO - 1) ?? 0), fixa: !formaQueGira(forma) || bruta.fixa === true, cor })
  }
  return pecas
}

/** Os fios guardados, campo a campo (campo torto vira o padrão). `null` = não é fios e conexões. */
export function lerFios(valor: unknown): FiosDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'fios') return null
  const desenho = umDaLista(DESENHOS_DOS_FIOS, valor.desenho) ?? 'fabrica'
  const fabrica = umDaLista(PLACAS_DE_FABRICA, valor.fabrica) ?? 'elevador'
  // A placa de fábrica decide o modo.
  const modo = desenho === 'fabrica' ? PLACAS[fabrica].modo : (umDaLista(MODOS_DOS_FIOS, valor.modo) ?? 'girar')
  const lado = inteiroEntre(valor.lado, LADO_DOS_FIOS_MIN, LADO_DOS_FIOS_MAX) ?? LADO_DOS_FIOS_PADRAO
  const quantos = modo === 'pares' ? (inteiroEntre(valor.quantos, PARES_DOS_FIOS_MIN, paresMaxDoLado(lado)) ?? Math.min(4, paresMaxDoLado(lado))) : (inteiroEntre(valor.quantos, 1, lampadasMaxDoLado(lado)) ?? Math.min(2, lampadasMaxDoLado(lado)))
  return {
    tipo: 'fios',
    modo,
    desenho,
    fabrica,
    lado,
    quantos,
    fontes: inteiroEntre(valor.fontes, 1, FONTES_DOS_FIOS_MAX) ?? 1,
    semente: inteiroEntre(valor.semente, 1, SEMENTE_MAX) ?? 1,
    pecas: lerPecasDeFio(valor.pecas, lado, modo),
    material: umDaLista(MATERIAIS_DOS_FIOS, valor.material) ?? 'latao',
    cores: valor.cores === true,
    cobrir: valor.cobrir !== false,
    embaralho: inteiroEntre(valor.embaralho, 1, SEMENTE_MAX) ?? 1,
    // Só o `true` vale; ausente (o puzzle salvo antes de 29/11) continua sem o campo, igual ao que era.
    ...(valor.pecaFora === true ? { pecaFora: true as const } : {}),
  }
}

/** Os fios do puzzle; `null` = ele é de outra mecânica. */
export function fiosDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): FiosDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'fios') return null
  return lerFios(futuro)
}

// ------------------------------------------------------------------ a grade

function vizinho(casa: number, lado: number, direcao: number): number | null {
  const [dx, dy] = PASSO[direcao] ?? [0, 0]
  const x = (casa % lado) + dx
  const y = Math.floor(casa / lado) + dy
  return x < 0 || y < 0 || x >= lado || y >= lado ? null : y * lado + x
}

/** O lado de `a` para onde fica `b` (vizinhas); -1 = não são vizinhas. */
export function ladoEntre(a: number, b: number, lado: number): number {
  for (let direcao = 0; direcao < 4; direcao++) if (vizinho(a, lado, direcao) === b) return direcao
  return -1
}

function distancia(a: number, b: number, lado: number): number {
  return Math.abs((a % lado) - (b % lado)) + Math.abs(Math.floor(a / lado) - Math.floor(b / lado))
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

// ------------------------------------------------------------------ a corrente (modo girar)

export interface LigacaoComCorrente {
  de: number
  para: number
  /** A cor da corrente (o índice da cor; `SEM_COR` com as cores desligadas). */
  cor: number
  curto: boolean
}

export interface EnergiaDaPlaca {
  /** As ligações com corrente, da fonte para fora (a corrente corre assim). */
  ligacoes: LigacaoComCorrente[]
  /** As saídas com corrente que não chegam a nada: a casa e o lado. */
  soltas: { casa: number; lado: number; cor: number; curto: boolean }[]
  /** As casas com corrente e a cor dela. */
  corrente: Map<number, { cor: number; curto: boolean }>
  /** As lâmpadas (índice da peça) e as acesas. */
  lampadas: number[]
  acesas: number[]
  /** As fontes (índice da peça) numa rede em curto. */
  emCurto: number[]
}

type PecaNaRegra = Pick<PecaDeFio, 'forma' | 'casa' | 'giro' | 'cor'>

/**
 * A corrente da placa: as redes (casas ligadas pelas saídas das duas), as que
 * têm fonte e, com as cores, as que têm fontes de duas cores (curto). A lâmpada
 * acende na rede com fonte, sem curto e, com as cores, da cor dela.
 */
export function energiaDaPlaca(lado: number, pecas: readonly PecaNaRegra[], cores: boolean): EnergiaDaPlaca {
  const total = lado * lado
  const saidas = new Array<number>(total).fill(0)
  const naCasa = new Array<number>(total).fill(-1)
  pecas.forEach((peca, i) => {
    if (peca.casa < 0 || peca.casa >= total) return
    saidas[peca.casa] = saidasDaPeca(peca)
    naCasa[peca.casa] = i
  })
  const liga = (casa: number, direcao: number): number | null => {
    if (((saidas[casa] ?? 0) & (1 << direcao)) === 0) return null
    const outra = vizinho(casa, lado, direcao)
    return outra !== null && ((saidas[outra] ?? 0) & (1 << ((direcao + 2) % 4))) !== 0 ? outra : null
  }
  // As redes: o que se liga, a partir de cada casa com saída ainda não vista.
  const rede = new Array<number>(total).fill(-1)
  const fontesDaRede: number[][] = []
  for (let inicio = 0; inicio < total; inicio++) {
    if (rede[inicio] !== -1 || (saidas[inicio] ?? 0) === 0) continue
    const r = fontesDaRede.length
    fontesDaRede.push([])
    const fila = [inicio]
    rede[inicio] = r
    for (let casa = fila.shift(); casa !== undefined; casa = fila.shift()) {
      if (pecas[naCasa[casa] ?? -1]?.forma === 'fonte') fontesDaRede[r]?.push(casa)
      for (let direcao = 0; direcao < 4; direcao++) {
        const outra = liga(casa, direcao)
        if (outra !== null && rede[outra] === -1) {
          rede[outra] = r
          fila.push(outra)
        }
      }
    }
  }
  const energia: EnergiaDaPlaca = { ligacoes: [], soltas: [], corrente: new Map(), lampadas: [], acesas: [], emCurto: [] }
  const corDaRede = fontesDaRede.map((fontes) => {
    const cs = new Set(fontes.map((casa) => (cores ? (pecas[naCasa[casa] ?? -1]?.cor ?? 0) : SEM_COR)))
    return { tem: fontes.length > 0, curto: cs.size > 1, cor: cs.size === 1 ? ([...cs][0] ?? SEM_COR) : SEM_COR }
  })
  // A corrente sai de todas as fontes da rede ao mesmo tempo: cada ligação, orientada da fonte para fora.
  const vistas = new Set<number>()
  fontesDaRede.forEach((fontes, r) => {
    const info = corDaRede[r]
    if (info === undefined || !info.tem) return
    const visitadas = new Set<number>(fontes)
    const fila = [...fontes]
    for (let casa = fila.shift(); casa !== undefined; casa = fila.shift()) {
      energia.corrente.set(casa, { cor: info.cor, curto: info.curto })
      for (let direcao = 0; direcao < 4; direcao++) {
        if (((saidas[casa] ?? 0) & (1 << direcao)) === 0) continue
        const outra = liga(casa, direcao)
        if (outra === null) {
          energia.soltas.push({ casa, lado: direcao, cor: info.cor, curto: info.curto })
          continue
        }
        const chave = Math.min(casa, outra) * total + Math.max(casa, outra)
        if (!vistas.has(chave)) {
          vistas.add(chave)
          energia.ligacoes.push({ de: casa, para: outra, cor: info.cor, curto: info.curto })
        }
        if (!visitadas.has(outra)) {
          visitadas.add(outra)
          fila.push(outra)
        }
      }
    }
    if (info.curto) for (const casa of fontes) energia.emCurto.push(naCasa[casa] ?? -1)
  })
  pecas.forEach((peca, i) => {
    if (peca.forma !== 'destino') return
    energia.lampadas.push(i)
    const info = corDaRede[rede[peca.casa] ?? -1]
    if (info !== undefined && info.tem && !info.curto && (!cores || info.cor === peca.cor)) energia.acesas.push(i)
  })
  return energia
}

/** Todas as lâmpadas acesas (e há pelo menos uma). */
export function todasAcesas(energia: Pick<EnergiaDaPlaca, 'lampadas' | 'acesas'>): boolean {
  return energia.lampadas.length > 0 && energia.acesas.length === energia.lampadas.length
}

// ------------------------------------------------------------------ os pares (modo pares)

export interface ParDeFios {
  cor: number
  a: number
  b: number
}

/** Os pares da placa, pela cor: só as cores com os dois terminais. O número do par nas ações é a posição nesta lista. */
export function paresDaPlaca(pecas: readonly Pick<PecaDeFio, 'forma' | 'casa' | 'cor'>[]): ParDeFios[] {
  const porCor = new Map<number, number[]>()
  for (const peca of pecas) if (peca.forma === 'terminal') porCor.set(peca.cor, [...(porCor.get(peca.cor) ?? []), peca.casa])
  return [...porCor.entries()]
    .filter(([, casas]) => casas.length === 2)
    .sort((x, y) => x[0] - y[0])
    .map(([cor, casas]) => ({ cor, a: casas[0] ?? 0, b: casas[1] ?? 0 }))
}

/** As cores com um terminal só (o mestre ainda não pôs o outro). */
export function terminaisSemPar(pecas: readonly Pick<PecaDeFio, 'forma' | 'cor'>[]): number[] {
  const porCor = new Map<number, number>()
  for (const peca of pecas) if (peca.forma === 'terminal') porCor.set(peca.cor, (porCor.get(peca.cor) ?? 0) + 1)
  return [...porCor.entries()].filter(([, n]) => n === 1).map(([cor]) => cor)
}

/** O fio vai de um terminal do par ao outro. */
export function parLigado(par: ParDeFios, caminho: readonly number[]): boolean {
  if (caminho.length < 2) return false
  const ini = caminho[0]
  const fim = caminho[caminho.length - 1]
  return (ini === par.a && fim === par.b) || (ini === par.b && fim === par.a)
}

export interface EstadoDosPares {
  pares: ParDeFios[]
  ligados: boolean[]
  /** As casas com fio (os terminais dos fios ligados contam). */
  cobertas: number
  total: number
  resolvido: boolean
}

export function estadoDosPares(lado: number, pecas: readonly Pick<PecaDeFio, 'forma' | 'casa' | 'cor'>[], caminhos: readonly (readonly number[])[], cobrir: boolean): EstadoDosPares {
  const pares = paresDaPlaca(pecas)
  const ligados = pares.map((par, i) => parLigado(par, caminhos[i] ?? []))
  const com = new Set<number>()
  for (const caminho of caminhos) for (const casa of caminho) com.add(casa)
  const total = lado * lado
  return { pares, ligados, cobertas: com.size, total, resolvido: pares.length > 0 && ligados.every(Boolean) && (!cobrir || com.size === total) }
}

/**
 * Confere o fio pedido para o par `i`, com os fios dos outros pares como estão:
 * `null` = torto (não começa num terminal do par, pula casa, repete casa, passa
 * pelo outro terminal antes do fim); `ocupado` = cruza o fio de outro par ou passa
 * por terminal de outra cor. Um fio de uma casa só vira "sem fio".
 */
export function conferirCaminho(lado: number, pares: readonly ParDeFios[], caminhos: readonly (readonly number[])[], i: number, caminho: readonly number[]): number[] | 'ocupado' | null {
  const par = pares[i]
  if (par === undefined) return null
  if (caminho.length === 0) return []
  if (caminho.length > lado * lado) return null
  const inicio = caminho[0]
  if (inicio !== par.a && inicio !== par.b) return null
  const outro = inicio === par.a ? par.b : par.a
  const deOutros = new Set<number>()
  pares.forEach((p, j) => {
    if (j === i) return
    deOutros.add(p.a)
    deOutros.add(p.b)
    for (const casa of caminhos[j] ?? []) deOutros.add(casa)
  })
  const vistas = new Set<number>()
  for (let k = 0; k < caminho.length; k++) {
    const casa = caminho[k] ?? -1
    if (!Number.isInteger(casa) || casa < 0 || casa >= lado * lado || vistas.has(casa)) return null
    if (k > 0 && ladoEntre(caminho[k - 1] ?? -1, casa, lado) === -1) return null
    if (casa === outro && k !== caminho.length - 1) return null
    if (deOutros.has(casa)) return 'ocupado'
    vistas.add(casa)
  }
  return caminho.length === 1 ? [] : [...caminho]
}

// ------------------------------------------------------------------ a placa (de fábrica, gerada ou montada)

export interface PlacaDosFios {
  modo: ModoDosFios
  lado: number
  /** Girar: as peças no giro do resolvido. Pares: os terminais. */
  pecas: PecaDeFio[]
  /** Pares: o fio de cada par numa solução conhecida (a gerada e a de fábrica); `null` na montada (a busca acha). */
  solucao: number[][] | null
  /** O fusível que falta (29/11): o índice da peça que virou fusível, cravada no giro certo. Ausente = sem fusível. */
  fusivel?: number
}

const placas = new Map<string, PlacaDosFios>()

/**
 * O fusível de uma placa do modo girar: o primeiro cano reto que a corrente
 * atravessa no resolvido, na ordem em que ela sai das fontes; sem reto no
 * caminho, a primeira curva ou tê. `null` = a corrente não passa por cano nenhum.
 */
function acharFusivel(placa: PlacaDosFios): number | null {
  const energia = energiaDaPlaca(placa.lado, placa.pecas, false)
  const naCasa = new Map(placa.pecas.map((peca, i) => [peca.casa, i]))
  const noCaminho = [...energia.corrente.keys()].flatMap((casa) => {
    const i = naCasa.get(casa)
    return i === undefined ? [] : [i]
  })
  const reta = noCaminho.find((i) => placa.pecas[i]?.forma === 'reta')
  if (reta !== undefined) return reta
  return noCaminho.find((i) => placa.pecas[i]?.forma === 'curva' || placa.pecas[i]?.forma === 'te') ?? null
}

/** A placa com o fusível que falta: a peça dele cravada no giro do resolvido (o começo não a embaralha). Sem fusível possível, a placa como era. */
function comFusivel(placa: PlacaDosFios): PlacaDosFios {
  if (placa.modo !== 'girar') return placa
  const fusivel = acharFusivel(placa)
  if (fusivel === null) return placa
  return { ...placa, pecas: placa.pecas.map((peca, i) => (i === fusivel ? { ...peca, fixa: true } : peca)), fusivel }
}

/** A placa do puzzle: a de fábrica, a gerada (em cache pela semente) ou a montada pelo mestre; com `pecaFora`, com o fusível. */
export function placaDosFios(fios: Pick<FiosDoPuzzle, 'modo' | 'desenho' | 'fabrica' | 'lado' | 'quantos' | 'fontes' | 'semente' | 'pecas'> & Partial<Pick<FiosDoPuzzle, 'pecaFora'>>): PlacaDosFios {
  const placa = placaSemFusivel(fios)
  if (fios.pecaFora !== true || placa.modo !== 'girar') return placa
  if (fios.desenho === 'montado') return comFusivel(placa)
  const chave = `fusivel:${placa.lado}:${fios.desenho}:${fios.fabrica}:${fios.quantos}:${fios.fontes}:${fios.semente}`
  const guardada = placas.get(chave)
  if (guardada !== undefined) return guardada
  const comEle = comFusivel(placa)
  if (placas.size >= LEMBRADAS_MAX) placas.delete(placas.keys().next().value ?? '')
  placas.set(chave, comEle)
  return comEle
}

export function placaSemFusivel(fios: Pick<FiosDoPuzzle, 'modo' | 'desenho' | 'fabrica' | 'lado' | 'quantos' | 'fontes' | 'semente' | 'pecas'>): PlacaDosFios {
  if (fios.desenho === 'montado') return { modo: fios.modo, lado: fios.lado, pecas: fios.pecas, solucao: null }
  const pronta = fios.desenho === 'fabrica' ? PLACAS[fios.fabrica] : null
  const modo = pronta?.modo ?? fios.modo
  const lado = pronta?.lado ?? fios.lado
  const quantos = pronta?.quantos ?? fios.quantos
  const fontes = pronta?.fontes ?? fios.fontes
  const semente = pronta?.semente ?? fios.semente
  const chave = `${modo}:${lado}:${quantos}:${fontes}:${semente}`
  const guardada = placas.get(chave)
  if (guardada !== undefined) return guardada
  const placa = modo === 'pares' ? gerarPares(lado, quantos, semente) : gerarGirar(lado, fontes, quantos, semente)
  if (placas.size >= LEMBRADAS_MAX) placas.delete(placas.keys().next().value ?? '')
  placas.set(chave, placa)
  return placa
}

/** A forma e o giro de uma peça com estas saídas. */
function pecaDasSaidas(bits: number): { forma: FormaDoFio; giro: number } | null {
  for (const forma of ['reta', 'curva', 'te', 'cruz'] as const) {
    for (let giro = 0; giro < periodoDaForma(forma); giro++) if (saidasDaPeca({ forma, giro }) === bits) return { forma, giro }
  }
  return null
}

/** O caminho mais barato de `de` até uma casa de `alvo`, só por casas livres (custo sorteado por casa: o fio não sai reto). */
function caminhoMaisBarato(lado: number, de: number, livre: (casa: number) => boolean, alvo: (casa: number) => boolean, custo: readonly number[]): number[] | null {
  const total = lado * lado
  const dist = new Array<number>(total).fill(Infinity)
  const antes = new Array<number>(total).fill(-1)
  const feito = new Array<boolean>(total).fill(false)
  dist[de] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < total; i++) if (!feito[i] && (dist[i] ?? Infinity) < Infinity && (u < 0 || (dist[i] ?? Infinity) < (dist[u] ?? Infinity))) u = i
    if (u < 0) return null
    feito[u] = true
    if (u !== de && alvo(u)) {
      const caminho = [u]
      for (let c = antes[u] ?? -1; c !== -1; c = antes[c] ?? -1) caminho.push(c)
      return caminho.reverse()
    }
    for (let direcao = 0; direcao < 4; direcao++) {
      const v = vizinho(u, lado, direcao)
      if (v === null || feito[v] || !(alvo(v) || livre(v))) continue
      const nova = (dist[u] ?? 0) + (alvo(v) ? 0 : (custo[v] ?? 1))
      if (nova < (dist[v] ?? Infinity)) {
        dist[v] = nova
        antes[v] = u
      }
    }
  }
}

/** A placa mínima (uma fonte, uma reta, uma lâmpada): cabe em toda grade. */
function placaMinima(): PecaDeFio[] {
  return [
    { forma: 'fonte', casa: 0, giro: 1, fixa: true, cor: 0 },
    { forma: 'reta', casa: 1, giro: 1, fixa: false, cor: 0 },
    { forma: 'destino', casa: 2, giro: 3, fixa: true, cor: 0 },
  ]
}

/**
 * Uma placa de girar nasce resolvida: as fontes e as lâmpadas (cada lâmpada da
 * fonte dela, nunca encostadas), um fio de custo sorteado de cada lâmpada até a
 * rede da fonte dela (sem tocar nas outras redes), as peças que esses fios pedem e,
 * nas casas que sobram, peças soltas. Confere com as cores ligadas (as soltas não
 * podem juntar duas redes), então vale com as cores ligadas ou desligadas.
 */
function gerarGirar(lado: number, fontesPedidas: number, lampadasPedidas: number, semente: number): PlacaDosFios {
  const lampadas = Math.max(1, Math.min(lampadasPedidas, lampadasMaxDoLado(lado)))
  const fontes = Math.max(1, Math.min(fontesPedidas, FONTES_DOS_FIOS_MAX, lampadas))
  for (let tentativa = 0; tentativa < 40; tentativa++) {
    const pecas = tentarGirar(lado, fontes, lampadas, sorteio(((semente + tentativa * 0x9e3779b1) >>> 0) || 1))
    if (pecas !== null) return { modo: 'girar', lado, pecas, solucao: null }
  }
  return { modo: 'girar', lado, pecas: placaMinima(), solucao: null }
}

function tentarGirar(lado: number, fontes: number, lampadas: number, sortear: () => number): PecaDeFio[] | null {
  const total = lado * lado
  const casas = embaralhar(Array.from({ length: total }, (_, casa) => casa), sortear)
  const terminais = new Map<number, { forma: 'fonte' | 'destino'; cor: number }>()
  const encosta = (casa: number) => [...terminais.keys()].some((outra) => distancia(outra, casa, lado) <= 1)
  const listaDasFontes: number[] = []
  for (const casa of casas) {
    if (listaDasFontes.length >= fontes) break
    if (encosta(casa)) continue
    terminais.set(casa, { forma: 'fonte', cor: listaDasFontes.length })
    listaDasFontes.push(casa)
  }
  if (listaDasFontes.length < fontes) return null
  const listaDasLampadas: number[] = []
  for (let i = 0; i < lampadas; i++) {
    const fonte = listaDasFontes[i % fontes] ?? 0
    // A lâmpada longe da fonte dela (com um pouco de sorte no meio), sem encostar em nada.
    const livres = casas.filter((casa) => !terminais.has(casa) && !encosta(casa))
    if (livres.length === 0) return null
    const nota = (casa: number) => distancia(casa, fonte, lado) + sortear() * 2
    const casa = livres.reduce((melhor, c) => (nota(c) > nota(melhor) ? c : melhor), livres[0] ?? 0)
    terminais.set(casa, { forma: 'destino', cor: i % fontes })
    listaDasLampadas.push(casa)
  }
  const custo = Array.from({ length: total }, () => 1 + Math.floor(sortear() * 4))
  const dono = new Array<number>(total).fill(-1)
  const bits = new Array<number>(total).fill(0)
  const ligar = (a: number, b: number) => {
    const direcao = ladoEntre(a, b, lado)
    bits[a] = (bits[a] ?? 0) | (1 << direcao)
    bits[b] = (bits[b] ?? 0) | (1 << ((direcao + 2) % 4))
  }
  const ramos = listaDasFontes.map(() => 0)
  for (let i = 0; i < listaDasLampadas.length; i++) {
    const f = i % fontes
    const fonte = listaDasFontes[f] ?? 0
    const lampada = listaDasLampadas[i] ?? 0
    // A primeira lâmpada da fonte vai até ela; as outras, até o meio da rede dela (a fonte fica com uma saída só).
    const alvo = ramos[f] === 0 ? (casa: number) => casa === fonte : (casa: number) => dono[casa] === f
    const caminho = caminhoMaisBarato(lado, lampada, (casa) => dono[casa] === -1 && !terminais.has(casa), alvo, custo)
    if (caminho === null) return null
    for (let k = 1; k < caminho.length; k++) ligar(caminho[k - 1] ?? 0, caminho[k] ?? 0)
    for (const casa of caminho.slice(1, -1)) dono[casa] = f
    ramos[f] = (ramos[f] ?? 0) + 1
  }
  const pecas: PecaDeFio[] = []
  for (let casa = 0; casa < total; casa++) {
    const terminal = terminais.get(casa)
    const b = bits[casa] ?? 0
    if (terminal !== undefined) {
      const direcao = [0, 1, 2, 3].find((d) => (b & (1 << d)) !== 0)
      if (direcao === undefined || (b & ~(1 << direcao)) !== 0) return null
      pecas.push({ forma: terminal.forma, casa, giro: direcao, fixa: true, cor: terminal.cor })
    } else if (b !== 0) {
      const forma = pecaDasSaidas(b)
      if (forma === null) return null
      pecas.push({ forma: forma.forma, casa, giro: forma.giro, fixa: forma.forma === 'cruz', cor: 0 })
    }
  }
  // As peças soltas nas casas que sobram: a placa cheia, para o caminho não se entregar.
  const soltas = Array.from({ length: total }, (_, casa) => casa).filter((casa) => !terminais.has(casa) && (bits[casa] ?? 0) === 0)
  const formas: readonly FormaDoFio[] = ['curva', 'curva', 'curva', 'reta', 'reta', 'te']
  const comSoltas = (giros: number[]) => [
    ...pecas,
    ...soltas.flatMap((casa, k): PecaDeFio[] => {
      const forma = formas[(casa * 7 + k * 3) % formas.length] ?? 'curva'
      return (casa * 13 + k) % 7 === 0 ? [] : [{ forma, casa, giro: giros[k] ?? 0, fixa: false, cor: 0 }]
    }),
  ]
  for (let volta = 0; volta < 12; volta++) {
    const giros = soltas.map(() => Math.floor(sortear() * GIROS_DO_FIO))
    const lista = comSoltas(giros)
    if (todasAcesas(energiaDaPlaca(lado, lista, true))) return lista
  }
  return todasAcesas(energiaDaPlaca(lado, pecas, true)) ? pecas : null
}

/**
 * Uma placa de pares nasce de um caminho que passa por todas as casas (a
 * serpentina, embaralhada por "mordidas": a ponta se liga a uma vizinha e o
 * trecho depois dela se inverte), cortado em pedaços de pelo menos 3 casas. Cada
 * pedaço é o fio de um par, e as pontas dele são os terminais: há sempre solução,
 * e ela cobre a placa toda.
 */
function gerarPares(lado: number, paresPedidos: number, semente: number): PlacaDosFios {
  const total = lado * lado
  const pares = Math.max(PARES_DOS_FIOS_MIN, Math.min(paresPedidos, paresMaxDoLado(lado)))
  const sortear = sorteio(semente || 1)
  const caminho: number[] = []
  for (let y = 0; y < lado; y++) for (let i = 0; i < lado; i++) caminho.push(y * lado + (y % 2 === 0 ? i : lado - 1 - i))
  const posicao = new Array<number>(total).fill(0)
  const reindexar = (de: number) => {
    for (let i = de; i < total; i++) posicao[caminho[i] ?? 0] = i
  }
  reindexar(0)
  for (let k = 0; k < 30 * total; k++) {
    if (sortear() < 0.5) {
      caminho.reverse()
      reindexar(0)
    }
    const fim = caminho[total - 1] ?? 0
    const antes = caminho[total - 2] ?? -1
    const vizinhas = [0, 1, 2, 3].map((d) => vizinho(fim, lado, d)).filter((v): v is number => v !== null && v !== antes)
    if (vizinhas.length === 0) continue
    const q = vizinhas[Math.floor(sortear() * vizinhas.length)] ?? 0
    const i = posicao[q] ?? 0
    let a = i + 1
    let b = total - 1
    while (a < b) {
      const t = caminho[a] ?? 0
      caminho[a] = caminho[b] ?? 0
      caminho[b] = t
      a++
      b--
    }
    reindexar(i + 1)
  }
  // Os cortes: pedaços de pelo menos 3 casas, de tamanhos parecidos (com sorte).
  const minimo = 3
  let cortes: number[] = []
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    const lista = Array.from({ length: pares - 1 }, (_, j) => Math.round(((j + 1) * total) / pares + (sortear() - 0.5) * (total / pares) * 0.6)).sort((x, y) => x - y)
    const bordas = [0, ...lista, total]
    if (bordas.every((borda, j) => j === 0 || borda - (bordas[j - 1] ?? 0) >= minimo)) {
      cortes = lista
      break
    }
  }
  if (cortes.length !== pares - 1) cortes = Array.from({ length: pares - 1 }, (_, j) => Math.floor(((j + 1) * total) / pares))
  const bordas = [0, ...cortes, total]
  const solucao = bordas.slice(1).map((fim, j) => caminho.slice(bordas[j] ?? 0, fim))
  const pecas = solucao.flatMap((fio, cor): PecaDeFio[] => [
    { forma: 'terminal', casa: fio[0] ?? 0, giro: 0, fixa: true, cor },
    { forma: 'terminal', casa: fio[fio.length - 1] ?? 0, giro: 0, fixa: true, cor },
  ])
  // A solução na ordem dos pares (pela cor) e de terminal a terminal.
  return { modo: 'pares', lado, pecas, solucao }
}

// ------------------------------------------------------------------ a busca da solução dos pares (placa montada)

export type BuscaDosPares = { tipo: 'achou'; caminhos: number[][] } | { tipo: 'sem' } | { tipo: 'incerto' }

const buscas = new Map<string, BuscaDosPares>()

/**
 * Busca em profundidade: um par de cada vez (os mais curtos primeiro), o fio
 * casa a casa. Depois de cada par fechado, poda: cada par que falta precisa de
 * uma região livre que encoste nos dois terminais dele, e, com `cobrir`, toda
 * região livre precisa de um par que falta que encoste nela. Sem `cobrir`, o fio
 * não encosta nele mesmo (o atalho sempre serve).
 */
export function buscarPares(lado: number, pares: readonly ParDeFios[], cobrir: boolean): BuscaDosPares {
  const chave = JSON.stringify([lado, pares, cobrir])
  const lembrada = buscas.get(chave)
  if (lembrada !== undefined) return lembrada
  const achado = buscar(lado, pares, cobrir)
  if (buscas.size >= LEMBRADAS_MAX) buscas.delete(buscas.keys().next().value ?? '')
  buscas.set(chave, achado)
  return achado
}

function buscar(lado: number, pares: readonly ParDeFios[], cobrir: boolean): BuscaDosPares {
  const total = lado * lado
  const dono = new Array<number>(total).fill(-1)
  pares.forEach((par, i) => {
    dono[par.a] = i
    dono[par.b] = i
  })
  const ordem = pares.map((_, i) => i).sort((x, y) => distancia(pares[x]?.a ?? 0, pares[x]?.b ?? 0, lado) - distancia(pares[y]?.a ?? 0, pares[y]?.b ?? 0, lado))
  const caminhos: number[][] = pares.map(() => [])
  let passos = 0
  let estourou = false

  /** Os pares de `ordem[k..]` ainda cabem: cada um com uma região livre nos dois terminais (e, com cobrir, nenhuma região sem par). */
  const cabem = (k: number): boolean => {
    const regiao = new Array<number>(total).fill(-1)
    let regioes = 0
    for (let casa = 0; casa < total; casa++) {
      if (dono[casa] !== -1 || regiao[casa] !== -1) continue
      const fila = [casa]
      regiao[casa] = regioes
      for (let c = fila.shift(); c !== undefined; c = fila.shift()) {
        for (let d = 0; d < 4; d++) {
          const v = vizinho(c, lado, d)
          if (v !== null && dono[v] === -1 && regiao[v] === -1) {
            regiao[v] = regioes
            fila.push(v)
          }
        }
      }
      regioes++
    }
    const tocadas = (casa: number) => new Set([0, 1, 2, 3].map((d) => vizinho(casa, lado, d)).flatMap((v) => (v !== null && regiao[v] !== -1 ? [regiao[v] ?? -1] : [])))
    const servidas = new Set<number>()
    for (const i of ordem.slice(k)) {
      const par = pares[i]
      if (par === undefined) continue
      const ra = tocadas(par.a)
      const rb = tocadas(par.b)
      const comuns = [...ra].filter((r) => rb.has(r))
      if (comuns.length === 0 && distancia(par.a, par.b, lado) !== 1) return false
      for (const r of comuns) servidas.add(r)
    }
    return !cobrir || servidas.size === regioes
  }

  const resolverPar = (k: number): boolean => {
    if (k === ordem.length) return !cobrir || dono.every((d) => d !== -1)
    const i = ordem[k] ?? 0
    const par = pares[i]
    if (par === undefined) return false
    const caminho = [par.a]
    const passo = (u: number): boolean => {
      if (++passos > BUSCA_MAX) estourou = true
      if (estourou) return false
      // Primeiro os lados que chegam mais perto do outro terminal.
      const lados = [0, 1, 2, 3].sort((x, y) => distancia(vizinho(u, lado, x) ?? u, par.b, lado) - distancia(vizinho(u, lado, y) ?? u, par.b, lado))
      for (const d of lados) {
        const v = vizinho(u, lado, d)
        if (v === null) continue
        if (v === par.b) {
          caminho.push(v)
          if (cabem(k + 1) && resolverPar(k + 1)) {
            caminhos[i] = [...caminho]
            return true
          }
          caminho.pop()
          continue
        }
        if (dono[v] !== -1) continue
        if (!cobrir && [0, 1, 2, 3].some((e) => {
          const w = vizinho(v, lado, e)
          return w !== null && w !== u && w !== par.b && dono[w] === i
        })) continue
        dono[v] = i
        caminho.push(v)
        if (passo(v)) return true
        caminho.pop()
        dono[v] = -1
        if (estourou) return false
      }
      return false
    }
    return passo(par.a)
  }

  if (pares.length > 0 && cabem(0) && resolverPar(0)) return { tipo: 'achou', caminhos }
  return estourou ? { tipo: 'incerto' } : { tipo: 'sem' }
}

// ------------------------------------------------------------------ o começo, o progresso e a regra (só no host)

/** O índice (na placa) de cada peça que o jogador gira: o número dela nas ações é a posição nesta lista. */
export function indicesQueGiram(pecas: readonly Pick<PecaDeFio, 'forma' | 'fixa'>[]): number[] {
  return pecas.flatMap((peca, i) => (!peca.fixa && formaQueGira(peca.forma) ? [i] : []))
}

/** As peças como estão: as que giram no giro do estado, as fixas como o mestre deixou. */
export function pecasNoEstado(placa: Pick<PlacaDosFios, 'pecas'>, giros: readonly number[]): PecaDeFio[] {
  const pecas = placa.pecas.map((peca) => ({ ...peca }))
  indicesQueGiram(placa.pecas).forEach((indice, m) => {
    const peca = pecas[indice]
    if (peca !== undefined) pecas[indice] = { ...peca, giro: giros[m] ?? peca.giro }
  })
  return pecas
}

function resolvidoNosGiros(placa: PlacaDosFios, cores: boolean, giros: readonly number[]): boolean {
  return todasAcesas(energiaDaPlaca(placa.lado, pecasNoEstado(placa, giros), cores))
}

/** O começo: no modo girar, cada peça que gira num giro sorteado (nunca resolvido); no de pares, sem fio nenhum. */
export function comecoDosFios(fios: FiosDoPuzzle): FiosNoProgresso {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') return { giros: [], caminhos: paresDaPlaca(placa.pecas).map(() => []), movimentos: 0, ultimas: [] }
  const moveis = indicesQueGiram(placa.pecas)
  let giros = moveis.map((indice) => placa.pecas[indice]?.giro ?? 0)
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const sortear = sorteio(((fios.embaralho + tentativa * 0x9e3779b1) >>> 0) || 1)
    giros = moveis.map(() => Math.floor(sortear() * GIROS_DO_FIO))
    for (let volta = 0; volta < moveis.length * GIROS_DO_FIO && resolvidoNosGiros(placa, fios.cores, giros); volta++) {
      const m = volta % moveis.length
      giros[m] = ((giros[m] ?? 0) + 1) % GIROS_DO_FIO
    }
    if (!resolvidoNosGiros(placa, fios.cores, giros)) break
  }
  return { giros, caminhos: [], movimentos: 0, ultimas: [] }
}

/** Os pares: a solução conhecida (gerada e de fábrica) ou a que a busca acha (montada). */
export function solucaoDosPares(fios: FiosDoPuzzle): BuscaDosPares {
  const placa = placaDosFios(fios)
  if (placa.solucao !== null) return { tipo: 'achou', caminhos: placa.solucao.map((fio) => [...fio]) }
  return buscarPares(placa.lado, paresDaPlaca(placa.pecas), fios.cobrir)
}

/** A placa resolvida (o "Ver resolvido" do editor); `null` = a placa não tem solução (ou não deu para conferir). */
export function fiosResolvidos(fios: FiosDoPuzzle): FiosNoProgresso | null {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') {
    const busca = solucaoDosPares(fios)
    return busca.tipo === 'achou' ? { giros: [], caminhos: busca.caminhos, movimentos: 0, ultimas: [] } : null
  }
  const moveis = indicesQueGiram(placa.pecas)
  const giros = moveis.map((indice) => placa.pecas[indice]?.giro ?? 0)
  return moveis.length > 0 && resolvidoNosGiros(placa, fios.cores, giros) ? { giros, caminhos: [], movimentos: 0, ultimas: [] } : null
}

/** A placa de agora: o guardado, se casa com o puzzle (giros no lugar, fios que valem sem cruzar); senão, o começo. */
export function fiosNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'fios'>, fios: FiosDoPuzzle): FiosNoProgresso {
  const guardado = progresso.fios
  if (guardado === undefined) return comecoDosFios(fios)
  const placa = placaDosFios(fios)
  const ultimas = (n: number) => guardado.ultimas.filter((ultima) => ultima.peca >= 0 && ultima.peca < n)
  if (placa.modo === 'girar') {
    const moveis = indicesQueGiram(placa.pecas)
    if (guardado.giros.length === moveis.length && guardado.giros.every((giro) => inteiroEntre(giro, 0, GIROS_DO_FIO - 1) !== null)) {
      return { giros: [...guardado.giros], caminhos: [], movimentos: guardado.movimentos, ultimas: ultimas(moveis.length) }
    }
    return comecoDosFios(fios)
  }
  const pares = paresDaPlaca(placa.pecas)
  if (guardado.caminhos.length === pares.length) {
    const caminhos: number[][] = pares.map(() => [])
    const valem = guardado.caminhos.every((caminho, i) => {
      const conferido = conferirCaminho(placa.lado, pares, caminhos, i, caminho)
      if (conferido === null || conferido === 'ocupado') return false
      caminhos[i] = conferido
      return true
    })
    if (valem) return { giros: [], caminhos, movimentos: guardado.movimentos, ultimas: ultimas(pares.length) }
  }
  return comecoDosFios(fios)
}

function contar(estado: FiosNoProgresso, mudou: boolean, peca: number, quem: QuemMexe): Pick<FiosNoProgresso, 'movimentos' | 'ultimas'> {
  return { movimentos: Math.min(MOVIMENTOS_DOS_FIOS_MAX, estado.movimentos + (mudou ? 1 : 0)), ultimas: mudou ? comUltima(estado.ultimas, peca, quem).slice(-ULTIMAS_DESLIZADAS_MAX) : estado.ultimas }
}

/** Gira a peça `peca` (o número dela entre as que giram) para o giro absoluto `giro`. `null` = pedido torto (outro modo, peça que não existe). */
export function girarNaPlaca(estado: FiosNoProgresso, fios: FiosDoPuzzle, peca: number, giro: number, quem: QuemMexe): FiosNoProgresso | null {
  const placa = placaDosFios(fios)
  if (placa.modo !== 'girar' || inteiroEntre(giro, 0, GIROS_DO_FIO - 1) === null || indicesQueGiram(placa.pecas)[peca] === undefined) return null
  const giros = [...estado.giros]
  const mudou = giros[peca] !== giro
  giros[peca] = giro
  return { ...estado, giros, ...contar(estado, mudou, peca, quem) }
}

/** O fio do par `par` passa a ser `caminho`. `null` = torto; `ocupado` = cruza outro fio ou passa por terminal de outra cor. */
export function ligarNaPlaca(estado: FiosNoProgresso, fios: FiosDoPuzzle, par: number, caminho: readonly number[], quem: QuemMexe): FiosNoProgresso | 'ocupado' | null {
  const placa = placaDosFios(fios)
  if (placa.modo !== 'pares') return null
  const conferido = conferirCaminho(placa.lado, paresDaPlaca(placa.pecas), estado.caminhos, par, caminho)
  if (conferido === null || conferido === 'ocupado') return conferido
  const caminhos = estado.caminhos.map((fio) => [...fio])
  const antes = caminhos[par] ?? []
  const mudou = antes.length !== conferido.length || antes.some((casa, k) => casa !== conferido[k])
  caminhos[par] = conferido
  return { ...estado, caminhos, ...contar(estado, mudou, par, quem) }
}

/** A placa resolvida (a regra do host): todas as lâmpadas acesas, ou todos os pares ligados (e a placa coberta). */
export function fiosCertos(estado: Pick<FiosNoProgresso, 'giros' | 'caminhos'>, fios: FiosDoPuzzle, falta: PecaQueFaltaNaVista | null = null): boolean {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') return estadoDosPares(placa.lado, placa.pecas, estado.caminhos, fios.cobrir).resolvido
  // Sem o fusível no soquete, a corrente para ali: nada resolve.
  if (falta !== null && !falta.posta) return false
  return resolvidoNosGiros(placa, fios.cores, estado.giros)
}

// ------------------------------------------------------------------ o fusível que falta, fora do painel (29/11)

type EncaixeDePeca = Extract<EncaixeDoPuzzle, { jeito: 'peca' }>

/** O índice (na placa) do fusível que falta; `null` = sem `pecaFora`, no modo pares, ou a corrente não passa por cano nenhum. */
export function fusivelQueFalta(fios: FiosDoPuzzle): number | null {
  if (fios.pecaFora !== true) return null
  return placaDosFios(fios).fusivel ?? null
}

/** O id do item: o mesmo fusível para o mesmo metal em todos os painéis. */
export function idDoItemDoFusivelQueFalta(fios: Pick<FiosDoPuzzle, 'material'>): string {
  return `item_fusivel_${fios.material}`
}

export function nomeDoFusivelQueFalta(fios: Pick<FiosDoPuzzle, 'material'>): string {
  return fios.material === 'ferro' ? 'Fusível de ferro' : 'Fusível de latão'
}

export function descricaoDoFusivelQueFalta(fios: Pick<FiosDoPuzzle, 'material'>): string {
  const de = fios.material === 'ferro' ? 'de ferro' : 'de latão'
  return `Um fusível de vidro com as pontas ${de} e um fio fino por dentro. Parece faltar num painel de fios e conexões.`
}

/** O encaixe do fusível que falta: a peça certa é o item dele; `x`, `y` e `t` ficam no soquete, para o app que não conhece o fusível mostrar ao menos um encaixe no lugar. */
export function encaixeDoFusivelQueFalta(fios: FiosDoPuzzle): EncaixeDePeca | null {
  const indice = fusivelQueFalta(fios)
  const placa = placaDosFios(fios)
  const peca = indice === null ? undefined : placa.pecas[indice]
  if (peca === undefined) return null
  const passo = GRADE.lado / placa.lado
  const arredondar = (n: number) => Math.round(n * 100) / 100
  return {
    id: ENCAIXE_DA_PECA_QUE_FALTA,
    x: arredondar(((GRADE.x + ((peca.casa % placa.lado) + 0.5) * passo) / LARGURA_DO_QUADRO) * 100),
    y: arredondar(((GRADE.y + (Math.floor(peca.casa / placa.lado) + 0.5) * passo) / ALTURA_DO_QUADRO) * 100),
    t: arredondar(Math.min(TAMANHO_DO_ENCAIXE_MAX, Math.max(TAMANHO_DO_ENCAIXE_MIN, (passo / LARGURA_DO_QUADRO) * 100))),
    forma: 'quadrado',
    jeito: 'peca',
    itemId: idDoItemDoFusivelQueFalta(fios),
  }
}

/** O encaixe do fusível guardado no puzzle; `null` = o painel não tem fusível fora (ou o arquivo veio sem ele). */
export function encaixeDoFusivelNoPuzzle(puzzle: Pick<Puzzle, 'encaixes'>, fios: FiosDoPuzzle): EncaixeDePeca | null {
  if (fusivelQueFalta(fios) === null) return null
  return puzzle.encaixes.find((encaixe): encaixe is EncaixeDePeca => encaixe.id === ENCAIXE_DA_PECA_QUE_FALTA && encaixe.jeito === 'peca') ?? null
}

/** O puzzle com o encaixe do fusível em dia com a placa (o metal muda o item; o modo pares e o fusível no painel tiram o encaixe). */
export function comFusivelQueFalta(puzzle: Puzzle): Puzzle {
  const fios = fiosDoPuzzle(puzzle)
  const outros = puzzle.encaixes.filter((encaixe) => encaixe.id !== ENCAIXE_DA_PECA_QUE_FALTA)
  const encaixe = fios === null ? null : encaixeDoFusivelQueFalta(fios)
  if (encaixe === null) return outros.length === puzzle.encaixes.length ? puzzle : { ...puzzle, encaixes: outros }
  return { ...puzzle, encaixes: [encaixe, ...outros] }
}

/** O fusível que falta agora: o índice dele e se já foi encaixado; `null` = nada falta (ou o arquivo veio sem o encaixe). */
export function faltaNosFios(puzzle: Pick<Puzzle, 'encaixes'>, fios: FiosDoPuzzle, progresso: Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): PecaQueFaltaNaVista | null {
  const encaixe = encaixeDoFusivelNoPuzzle(puzzle, fios)
  const peca = fusivelQueFalta(fios)
  if (encaixe === null || peca === null) return null
  const encaixes = progresso.encaixes ?? {}
  return { peca, posta: Object.hasOwn(encaixes, encaixe.id) && (encaixes[encaixe.id] ?? null) !== null }
}

// ------------------------------------------------------------------ a vista e o que a tela prevê

/** A placa para o jogador, por lista branca: as peças no giro de agora e os fios, nunca a semente nem a solução. */
export function fiosNaVista(fios: FiosDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'fios'>, estado: FiosNoProgresso = fiosNoProgresso(progresso, fios), falta: PecaQueFaltaNaVista | null = null): FiosNaVista {
  const placa = placaDosFios(fios)
  const moveis = indicesQueGiram(placa.pecas)
  const vista: FiosNaVista = {
    modo: placa.modo,
    material: fios.material,
    lado: placa.lado,
    cores: fios.cores,
    cobrir: fios.cobrir,
    pecas: placa.pecas.map((peca, i) => {
      const m = moveis.indexOf(i)
      return { forma: peca.forma, casa: peca.casa, giro: m >= 0 ? (estado.giros[m] ?? peca.giro) : peca.giro, cor: peca.cor, movel: m >= 0 ? m : null }
    }),
    caminhos: placa.modo === 'pares' ? estado.caminhos.map((fio) => [...fio]) : [],
    movimentos: estado.movimentos,
    ultimas: estado.ultimas.map((ultima) => ({ peca: ultima.peca, por: ultima.por.nome })),
  }
  if (falta !== null) vista.pecaQueFalta = { ...falta }
  return vista
}

/** O índice do fusível que ainda falta na vista; `null` = está no soquete (ou não há). */
export function fusivelForaDaVista(vista: Pick<FiosNaVista, 'pecaQueFalta'>): number | null {
  return vista.pecaQueFalta === undefined || vista.pecaQueFalta.posta ? null : vista.pecaQueFalta.peca
}

/** A corrente da vista (a tela calcula a mesma que o host); o soquete vazio não conduz. */
export function energiaDaVista(vista: Pick<FiosNaVista, 'lado' | 'pecas' | 'cores' | 'pecaQueFalta'>): EnergiaDaPlaca {
  const fora = fusivelForaDaVista(vista)
  return energiaDaPlaca(vista.lado, fora === null ? vista.pecas : vista.pecas.map((peca, i) => (i === fora ? { ...peca, casa: -1 } : peca)), vista.cores)
}

/** Os pares da vista: quais estão ligados e quantas casas têm fio. */
export function paresDaVista(vista: Pick<FiosNaVista, 'lado' | 'pecas' | 'caminhos' | 'cobrir'>): EstadoDosPares {
  return estadoDosPares(vista.lado, vista.pecas, vista.caminhos, vista.cobrir)
}

/** O giro previsto na tela, sem esperar o host: `null` = a peça não gira. */
export function preverGiro(vista: FiosNaVista, peca: number, giro: number): FiosNaVista | null {
  const atual = vista.pecas.find((p) => p.movel === peca)
  if (atual === undefined || !formaQueGira(atual.forma)) return null
  if (atual.giro === giro) return vista
  return { ...vista, movimentos: vista.movimentos + 1, pecas: vista.pecas.map((p) => (p === atual ? { ...p, giro } : p)) }
}

/** O fio previsto na tela: `null` = torto, `ocupado` = cruza (o host recusaria). */
export function preverCaminho(vista: FiosNaVista, par: number, caminho: readonly number[]): FiosNaVista | 'ocupado' | null {
  const conferido = conferirCaminho(vista.lado, paresDaPlaca(vista.pecas), vista.caminhos, par, caminho)
  if (conferido === null || conferido === 'ocupado') return conferido
  const antes = vista.caminhos[par] ?? []
  if (antes.length === conferido.length && antes.every((casa, k) => casa === conferido[k])) return vista
  return { ...vista, movimentos: vista.movimentos + 1, caminhos: vista.caminhos.map((fio, i) => (i === par ? conferido : fio)) }
}

/** A vista resolvida (a tela acende tudo). */
export function vistaResolvida(vista: FiosNaVista): boolean {
  return vista.modo === 'pares' ? paresDaVista(vista).resolvido : todasAcesas(energiaDaVista(vista))
}

// ------------------------------------------------------------------ os textos do mestre

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

/** O nome da placa: a de fábrica, "Gerada" ou "Montada por você". */
export function nomeDaPlaca(fios: Pick<FiosDoPuzzle, 'desenho' | 'fabrica'>): string {
  return fios.desenho === 'fabrica' ? PLACAS[fios.fabrica].nome : fios.desenho === 'gerado' ? 'Gerada' : 'Montada por você'
}

/** A placa numa linha (a barra do editor e a ficha): "Painel do elevador, 5 x 5: girar peças, 1 fonte e 2 lâmpadas". */
export function textoDaPlaca(fios: FiosDoPuzzle): string {
  const placa = placaDosFios(fios)
  const nome = nomeDaPlaca(fios)
  if (placa.modo === 'pares') return `${nome}, ${placa.lado} x ${placa.lado}: ligar ${plural(paresDaPlaca(placa.pecas).length, 'par', 'pares')}${fios.cobrir ? ', cobrindo a placa toda' : ''}`
  const fontes = placa.pecas.filter((peca) => peca.forma === 'fonte').length
  const lampadas = placa.pecas.filter((peca) => peca.forma === 'destino').length
  return `${nome}, ${placa.lado} x ${placa.lado}: girar peças, ${plural(fontes, 'fonte', 'fontes')} e ${plural(lampadas, 'lâmpada', 'lâmpadas')}${fios.cores && fontes > 1 ? ', com cores' : ''}`
}

/** Quantos giros de 90 graus (pelo lado mais curto) separam o começo da placa resolvida. */
export function girosAteResolver(fios: FiosDoPuzzle): number {
  const placa = placaDosFios(fios)
  const comeco = comecoDosFios(fios)
  return indicesQueGiram(placa.pecas).reduce((soma, indice, m) => {
    const peca = placa.pecas[indice]
    if (peca === undefined) return soma
    const periodo = periodoDaForma(peca.forma)
    const d = ((((peca.giro - (comeco.giros[m] ?? 0)) % periodo) + periodo) % periodo)
    return soma + Math.min(d, periodo - d)
  }, 0)
}

/** A conferência do editor: tem solução e qual, ou o que falta. */
export function textoDaConferencia(fios: FiosDoPuzzle): string {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') {
    const soltos = terminaisSemPar(placa.pecas)
    const pares = paresDaPlaca(placa.pecas)
    if (soltos.length > 0) return `Falta o outro terminal ${soltos.map((cor) => NOME_DA_COR_DO_FIO[cor] ?? '').join(', ')}: cada cor precisa de dois.`
    if (pares.length === 0) return 'Ponha pelo menos um par de terminais da mesma cor na grade.'
    const busca = solucaoDosPares(fios)
    if (busca.tipo === 'sem') return `Sem solução: não há como ligar todos os pares sem cruzar${fios.cobrir ? ' cobrindo a placa toda' : ''}. Mude um terminal de lugar${fios.cobrir ? ' ou desligue "Toda casa com fio"' : ''}.`
    if (busca.tipo === 'incerto') return 'Terminais demais para conferir tudo: teste como jogador antes de usar.'
    return `Tem solução: Ver resolvido mostra um jeito de ligar ${pares.length === 1 ? 'o par' : `os ${pares.length} pares`}${fios.cobrir ? ' cobrindo a placa toda' : ''}.`
  }
  if (!placa.pecas.some((peca) => peca.forma === 'fonte')) return 'Falta a fonte: ponha uma na grade.'
  if (!placa.pecas.some((peca) => peca.forma === 'destino')) return 'Falta uma lâmpada: ponha pelo menos uma na grade.'
  if (indicesQueGiram(placa.pecas).length === 0) return 'Nenhuma peça gira: deixe o jogador girar pelo menos uma.'
  const energia = energiaDaPlaca(placa.lado, placa.pecas, fios.cores)
  if (!todasAcesas(energia)) return `Sem solução: com as peças como você montou, ${energia.acesas.length} de ${plural(energia.lampadas.length, 'lâmpada acende', 'lâmpadas acendem')}${energia.emCurto.length > 0 ? ' e há curto entre cores' : ''}. Monte a placa já resolvida.`
  return `Tem solução: a placa resolvida pede ${plural(girosAteResolver(fios), 'giro', 'giros')} de 90 graus a partir do começo.`
}

/** O progresso para o mestre (ficha do desafio): os movimentos e quantas lâmpadas (ou pares) estão prontos. */
export function textoDosFios(fios: FiosDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'fios' | 'resolvido'> & Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): string {
  // O mestre não tem o puzzle aqui: o fusível conta pelo campo da placa e pelo encaixe no progresso.
  const indice = fusivelQueFalta(fios)
  const encaixes = progresso.encaixes ?? {}
  const posto = Object.hasOwn(encaixes, ENCAIXE_DA_PECA_QUE_FALTA) && (encaixes[ENCAIXE_DA_PECA_QUE_FALTA] ?? null) !== null
  const vista = fiosNaVista(fios, progresso, undefined, indice === null ? null : { peca: indice, posta: posto })
  if (indice !== null && !progresso.resolvido) {
    const energia = energiaDaVista(vista)
    return `${plural(vista.movimentos, 'movimento', 'movimentos')}; ${energia.acesas.length} de ${plural(energia.lampadas.length, 'lâmpada acesa', 'lâmpadas acesas')}${posto ? '; o fusível que faltava está no soquete' : '; o fusível que falta ainda não foi encaixado'}.`
  }
  const movimentos = plural(vista.movimentos, 'movimento', 'movimentos')
  if (progresso.resolvido) return `Resolvido em ${movimentos}.`
  if (vista.modo === 'pares') {
    const pares = paresDaVista(vista)
    return `${movimentos}; ${pares.ligados.filter(Boolean).length} de ${plural(pares.pares.length, 'par ligado', 'pares ligados')}${vista.cobrir ? `, ${pares.cobertas} de ${pares.total} casas com fio` : ''}.`
  }
  const energia = energiaDaVista(vista)
  return `${movimentos}; ${energia.acesas.length} de ${plural(energia.lampadas.length, 'lâmpada acesa', 'lâmpadas acesas')}${energia.emCurto.length > 0 ? ', com curto' : ''}.`
}
