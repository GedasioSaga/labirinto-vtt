/**
 * EMPURRAR ESTÁTUAS (29/11, 2ª leva): uma sala vista de cima, numa grade de 5 a
 * 7 casas, com pilares, 1 a 3 estátuas iguais e o mesmo número de marcas
 * gravadas no chão. A porta abre quando toda marca tem estátua. Ideia das
 * galerias do RE1, do REmake e do RE0; a sala, a arte e os nomes são nossos.
 *
 * Empurrar anda uma casa: a casa da frente precisa estar livre e a de trás
 * também, porque é onde a pessoa fica para empurrar. Com o "puxar" ligado (mais
 * fácil), a pessoa também pode puxar: ela fica na casa da frente e recua uma, e
 * a estátua vem atrás (as duas casas livres). A grade é contada por linhas: a
 * casa `linha * lado + coluna`.
 *
 * O começo sai da semente, de trás para frente: as estátuas nascem nas marcas e
 * recuam por puxadas válidas (o inverso de um empurrão). Assim toda sala tem
 * solução só com empurrões. A busca em largura dá o mínimo de empurrões (o
 * "Ver resolvido" do editor, a ficha do mestre) e diz quando a sala travou (uma
 * estátua num canto não volta mais): aí só o Recomeçar, como sair da sala no RE.
 *
 * Os tipos moram em `tipos.ts` (o contrato). Puro: sem React, sem rede.
 */
import { sementeNova, sorteio } from '../giratorias/giratorias'
import { DIRECOES_DA_BOLINHA, EMPURROES_MAX, ESTATUAS_MAX, ESTATUAS_NO_MAPA_MAX, LADO_DAS_ESTATUAS_MAX, LADO_DAS_ESTATUAS_MIN, MATERIAIS_DAS_ESTATUAS, PILARES_DAS_ESTATUAS } from '../tipos'
import type { AcaoNoPuzzle, DirecaoDaBolinha, EstatuasDoPuzzle, EstatuasNaVista, EstatuasNoMapa, EstatuasNoProgresso, MaterialDasEstatuas, PilaresDasEstatuas, ProgressoDoPuzzle, Puzzle, QuemMexe, SalaAMaoDasEstatuas } from '../tipos'

export { sementeNova }

/** O nome da mecânica no editor e no painel do mestre. */
export const NOME_DAS_ESTATUAS = 'Empurrar estátuas'
export const NOME_DO_MATERIAL_DAS_ESTATUAS: Readonly<Record<MaterialDasEstatuas, string>> = { marmore: 'Mármore', bronze: 'Bronze' }
export const NOME_DOS_PILARES: Readonly<Record<PilaresDasEstatuas, string>> = { nenhum: 'Nenhum', poucos: 'Poucos', muitos: 'Muitos' }
export const NOME_DO_LADO_DA_ESTATUA: Readonly<Record<DirecaoDaBolinha, string>> = { cima: 'para cima', direita: 'para a direita', baixo: 'para baixo', esquerda: 'para a esquerda' }

type AcaoNasEstatuas = Extract<AcaoNoPuzzle, { tipo: 'empurrar' }>

/** O teto da semente (o mesmo das peças giratórias) e do castigo a cada N. */
const SEMENTE_MAX = 0x7fffffff
const CASTIGO_A_CADA_MAX = 99
/** As tentativas de sortear uma sala que preste antes de ficar com a melhor. */
const TENTATIVAS_DA_SALA = 40
/** Os empurrões mínimos que a sala sorteada pede, por número de estátuas (nem trivial, nem uma tarde inteira). */
const MINIMO_ALVO: Readonly<Record<number, { de: number; ate: number }>> = { 1: { de: 4, ate: 12 }, 2: { de: 7, ate: 20 }, 3: { de: 10, ate: 28 } }
/** O teto da busca em largura (a maior sala com 3 estátuas tem ~18 mil arranjos). */
const ESTADOS_MAX = 60_000
/** O teto do id de objeto guardado nas estátuas no mapa (o mesmo dos ids do fio do puzzle). */
const ID_DO_OBJETO_MAX = 200

/** As estátuas do puzzle; `null` = é outra mecânica. */
export function estatuasDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): EstatuasDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'estatuas') return null
  return lerEstatuas(futuro)
}

export function estatuasPadrao(semente: number = sementeNova()): EstatuasDoPuzzle {
  return { tipo: 'estatuas', lado: 6, estatuas: 2, pilares: 'poucos', material: 'marmore', puxar: false, semente }
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiroEntre(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : padrao
}

/** A sala guardada, campo a campo (campo torto vira o padrão). `null` = não é empurrar estátuas. */
export function lerEstatuas(valor: unknown): EstatuasDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'estatuas') return null
  const castigoACada = inteiroEntre(valor.castigoACada, 1, CASTIGO_A_CADA_MAX, 0)
  const lado = inteiroEntre(valor.lado, LADO_DAS_ESTATUAS_MIN, LADO_DAS_ESTATUAS_MAX, 6)
  const mao = lerSalaAMao(valor.mao, lado)
  const noMapa = lerNoMapa(valor.noMapa)
  return {
    tipo: 'estatuas',
    lado,
    estatuas: inteiroEntre(valor.estatuas, 1, ESTATUAS_MAX, 2),
    pilares: umDaLista(PILARES_DAS_ESTATUAS, valor.pilares) ?? 'poucos',
    material: umDaLista(MATERIAIS_DAS_ESTATUAS, valor.material) ?? 'marmore',
    puxar: valor.puxar === true,
    semente: inteiroEntre(valor.semente, 1, SEMENTE_MAX, 1),
    ...(castigoACada > 0 ? { castigoACada } : {}),
    // Só entra quando o mestre montou a sala: a sala salva antes da 4ª leva relê igual.
    ...(mao !== undefined ? { mao } : {}),
    // No mapa (01/12): só entra quando o mestre ligou; a galeria da tela relê igual.
    ...(noMapa !== undefined ? { noMapa } : {}),
  }
}

/** O id de um objeto do mapa guardado no puzzle: texto curto e não vazio. */
function idDoObjeto(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= ID_DO_OBJETO_MAX
}

/** As estátuas e as marcas no mapa, guardadas (01/12): sem repetir, até o teto; a marca que pede estátua de fora da lista vale para qualquer uma. */
function lerNoMapa(valor: unknown): EstatuasNoMapa | undefined {
  if (!isRecord(valor) || !Array.isArray(valor.estatuas) || !Array.isArray(valor.marcas)) return undefined
  const estatuas: EstatuasNoMapa['estatuas'] = []
  for (const bruta of valor.estatuas) {
    if (!isRecord(bruta) || !idDoObjeto(bruta.propId) || estatuas.some((e) => e.propId === bruta.propId)) continue
    if (typeof bruta.x !== 'number' || typeof bruta.y !== 'number' || !Number.isFinite(bruta.x) || !Number.isFinite(bruta.y)) continue
    if (estatuas.length < ESTATUAS_NO_MAPA_MAX) estatuas.push({ propId: bruta.propId, x: bruta.x, y: bruta.y })
  }
  const marcas: EstatuasNoMapa['marcas'] = []
  for (const bruta of valor.marcas) {
    if (!isRecord(bruta) || !idDoObjeto(bruta.propId) || marcas.some((m) => m.propId === bruta.propId) || estatuas.some((e) => e.propId === bruta.propId)) continue
    const pede = bruta.estatua
    if (marcas.length < ESTATUAS_NO_MAPA_MAX) marcas.push({ propId: bruta.propId, ...(idDoObjeto(pede) && estatuas.some((e) => e.propId === pede) ? { estatua: pede } : {}) })
  }
  return { estatuas, marcas }
}

/** As casas de uma lista: inteiros dentro da sala, sem repetir, fora dos pilares, até `teto`. */
function casasLidas(valor: unknown, total: number, teto: number, doPilar: ReadonlySet<number> = new Set()): number[] {
  if (!Array.isArray(valor)) return []
  const casas = valor.filter((casa): casa is number => typeof casa === 'number' && Number.isInteger(casa) && casa >= 0 && casa < total && !doPilar.has(casa))
  return emOrdem(casas).slice(0, teto)
}

/** A sala montada à mão, guardada (29/11, 4ª leva). Mesmo torta, fica: a ficha mostra o que o mestre pintou e diz por que não vale. */
function lerSalaAMao(valor: unknown, lado: number): SalaAMaoDasEstatuas | undefined {
  if (!isRecord(valor)) return undefined
  const total = lado * lado
  const pilares = casasLidas(valor.pilares, total, total)
  const doPilar = new Set(pilares)
  return { pilares, marcas: casasLidas(valor.marcas, total, ESTATUAS_MAX, doPilar), comeco: casasLidas(valor.comeco, total, ESTATUAS_MAX, doPilar) }
}

/** Por que a sala montada à mão não vale. */
export type ProblemaDaSalaAMao = 'contagem' | 'resolvida' | 'sem_solucao'

/**
 * A sala montada à mão vale? (29/11, 4ª leva) `contagem` = sem estátua, ou
 * estátuas e marcas em número diferente; `resolvida` = toda marca já tem
 * estátua; `sem_solucao` = a busca em largura não acha caminho pela regra (só
 * empurrar, ou empurrar e puxar). `null` = vale, ou a sala não é à mão.
 */
export function problemaDaSalaAMao(estatuas: Pick<EstatuasDoPuzzle, 'lado' | 'mao' | 'puxar'>): ProblemaDaSalaAMao | null {
  const mao = estatuas.mao
  if (mao === undefined) return null
  if (mao.marcas.length === 0 || mao.marcas.length !== mao.comeco.length) return 'contagem'
  if (chaveDas(mao.comeco) === chaveDas(mao.marcas)) return 'resolvida'
  return minimoDeEmpurroes(mao.comeco, { lado: estatuas.lado, pilares: mao.pilares, marcas: mao.marcas }, estatuas.puxar) === null ? 'sem_solucao' : null
}

/** A sala à mão levada a outro tamanho: cada casa fica na mesma linha e coluna; a que cai fora sai. */
export function salaAMaoNoLado(mao: SalaAMaoDasEstatuas, de: number, para: number): SalaAMaoDasEstatuas {
  const mover = (casas: readonly number[]) => casas.flatMap((casa) => {
    const x = casa % de
    const y = Math.floor(casa / de)
    return x < para && y < para ? [y * para + x] : []
  })
  return { pilares: mover(mao.pilares), marcas: mover(mao.marcas), comeco: mover(mao.comeco) }
}

// ------------------------------------------------------------------ a grade

const PASSO: Readonly<Record<DirecaoDaBolinha, { dx: number; dy: number }>> = { cima: { dx: 0, dy: -1 }, direita: { dx: 1, dy: 0 }, baixo: { dx: 0, dy: 1 }, esquerda: { dx: -1, dy: 0 } }
const OPOSTA: Readonly<Record<DirecaoDaBolinha, DirecaoDaBolinha>> = { cima: 'baixo', direita: 'esquerda', baixo: 'cima', esquerda: 'direita' }

/** A casa vizinha para um lado; `null` = fora da sala. */
export function vizinha(casa: number, direcao: DirecaoDaBolinha, lado: number): number | null {
  const x = (casa % lado) + PASSO[direcao].dx
  const y = Math.floor(casa / lado) + PASSO[direcao].dy
  return x < 0 || y < 0 || x >= lado || y >= lado ? null : y * lado + x
}

function emOrdem(casas: Iterable<number>): number[] {
  return [...new Set(casas)].sort((a, b) => a - b)
}

function chaveDas(casas: readonly number[]): string {
  return emOrdem(casas).join(',')
}

/** A sala de pé: os pilares, as marcas e o começo (as estátuas), tudo saído da semente. */
export interface SalaDasEstatuas {
  lado: number
  pilares: number[]
  marcas: number[]
  comeco: number[]
}

/** A parte da sala que o mestre trocou ou montou: quando um destes muda, as estátuas voltam ao começo. */
type FormaDaSala = Pick<EstatuasDoPuzzle, 'lado' | 'estatuas' | 'pilares' | 'semente'> & Partial<Pick<EstatuasDoPuzzle, 'mao' | 'puxar'>>

/** O que muda a sala: quando o mestre troca um destes, as estátuas voltam ao começo. A sala sorteada guarda a forma de antes da 4ª leva. */
export function formaDaSala(estatuas: FormaDaSala): string {
  const sorteada = `${estatuas.lado}|${estatuas.estatuas}|${estatuas.pilares}|${estatuas.semente}`
  const mao = estatuas.mao
  // O puxar entra só na sala à mão: ele decide se ela tem solução (e então qual sala vale).
  return mao === undefined ? sorteada : `${sorteada}|mao${estatuas.puxar === true ? 'p' : ''}:${mao.pilares.join(',')}/${mao.marcas.join(',')}/${mao.comeco.join(',')}`
}

/**
 * Empurrar (ou puxar) a estátua da casa `casa` para `direcao`: as casas novas
 * das estátuas, ou `null` quando não dá (sem estátua ali, parede, pilar ou outra
 * estátua no caminho, ou sem lugar para a pessoa ficar).
 */
export function moverEstatua(casas: readonly number[], casa: number, direcao: DirecaoDaBolinha, lado: number, pilares: ReadonlySet<number> | readonly number[], puxar: boolean): number[] | null {
  if (!casas.includes(casa)) return null
  const temPilar = (c: number) => ('has' in pilares ? pilares.has(c) : pilares.includes(c))
  const livre = (c: number | null): c is number => c !== null && !temPilar(c) && !casas.includes(c)
  const frente = vizinha(casa, direcao, lado)
  if (!livre(frente)) return null
  // Empurrar: a pessoa fica atrás da estátua. Puxar: a pessoa está na frente e recua mais uma casa.
  const pessoa = puxar ? vizinha(frente, direcao, lado) : vizinha(casa, OPOSTA[direcao], lado)
  if (!livre(pessoa)) return null
  return emOrdem(casas.map((c) => (c === casa ? frente : c)))
}

/** Como a estátua anda para um lado nesta sala: empurrada, puxada (só com o puxar ligado) ou não anda. */
export function jeitoDeMover(casas: readonly number[], casa: number, direcao: DirecaoDaBolinha, sala: Pick<SalaDasEstatuas, 'lado' | 'pilares'>, puxar: boolean): 'empurrar' | 'puxar' | null {
  if (moverEstatua(casas, casa, direcao, sala.lado, sala.pilares, false) !== null) return 'empurrar'
  if (puxar && moverEstatua(casas, casa, direcao, sala.lado, sala.pilares, true) !== null) return 'puxar'
  return null
}

function lances(casas: readonly number[], lado: number, pilares: ReadonlySet<number>, puxar: boolean): number[][] {
  const saida: number[][] = []
  for (const casa of casas) {
    for (const direcao of DIRECOES_DA_BOLINHA) {
      const empurrada = moverEstatua(casas, casa, direcao, lado, pilares, false)
      if (empurrada !== null) saida.push(empurrada)
      if (puxar) {
        const puxada = moverEstatua(casas, casa, direcao, lado, pilares, true)
        if (puxada !== null) saida.push(puxada)
      }
    }
  }
  return saida
}

const minimos = new Map<string, number | null>()
const MINIMOS_MAX = 512

/** A busca em largura: os empurrões (e puxões) mínimos daqui até toda marca ter estátua; `null` = a sala travou. */
export function minimoDeEmpurroes(casas: readonly number[], sala: Pick<SalaDasEstatuas, 'lado' | 'pilares' | 'marcas'>, puxar: boolean): number | null {
  const alvo = chaveDas(sala.marcas)
  const inicio = chaveDas(casas)
  const chave = `${sala.lado}|${chaveDas(sala.pilares)}|${alvo}|${inicio}|${puxar ? 1 : 0}`
  const pronto = minimos.get(chave)
  if (pronto !== undefined) return pronto
  const pilares = new Set(sala.pilares)
  const vistos = new Set<string>([inicio])
  let fronteira: number[][] = [emOrdem(casas)]
  let passos = 0
  let achou: number | null = inicio === alvo ? 0 : null
  while (achou === null && fronteira.length > 0 && vistos.size < ESTADOS_MAX) {
    passos += 1
    const proxima: number[][] = []
    for (const estado of fronteira) {
      for (const depois of lances(estado, sala.lado, pilares, puxar)) {
        const k = depois.join(',')
        if (vistos.has(k)) continue
        if (k === alvo) achou = passos
        vistos.add(k)
        proxima.push(depois)
      }
      if (achou !== null) break
    }
    fronteira = proxima
  }
  if (minimos.size >= MINIMOS_MAX) minimos.clear()
  minimos.set(chave, achou)
  return achou
}

function sortearCasas(livres: number[], quantas: number, proximo: () => number): number[] {
  const bolsa = [...livres]
  const escolhidas: number[] = []
  while (escolhidas.length < quantas && bolsa.length > 0) escolhidas.push(...bolsa.splice(Math.floor(proximo() * bolsa.length), 1))
  return escolhidas
}

/** O começo de trás para frente: as estátuas saem das marcas por puxadas válidas (o inverso de um empurrão), sem desfazer a anterior. */
function recuarDasMarcas(marcas: readonly number[], lado: number, pilares: ReadonlySet<number>, recuos: number, proximo: () => number): number[] {
  let casas = emOrdem(marcas)
  let anterior = ''
  for (let i = 0; i < recuos; i++) {
    const puxadas: number[][] = []
    for (const casa of casas) for (const direcao of DIRECOES_DA_BOLINHA) {
      const puxada = moverEstatua(casas, casa, direcao, lado, pilares, true)
      if (puxada !== null && puxada.join(',') !== anterior) puxadas.push(puxada)
    }
    if (puxadas.length === 0) break
    anterior = casas.join(',')
    casas = puxadas[Math.floor(proximo() * puxadas.length)] ?? casas
  }
  return casas
}

const QUANTOS_PILARES: Readonly<Record<PilaresDasEstatuas, number>> = { nenhum: 0, poucos: 0.08, muitos: 0.16 }
const salas = new Map<string, SalaDasEstatuas>()
const SALAS_MAX = 64

/**
 * A sala que a semente dá: pilares e marcas sorteados e o começo recuado das
 * marcas. Fica a primeira cujo mínimo cai na faixa do alvo; senão, a de mínimo
 * mais perto dela. Nunca começa resolvida.
 */
export function salaDasEstatuas(estatuas: FormaDaSala): SalaDasEstatuas {
  const chave = formaDaSala(estatuas)
  const pronta = salas.get(chave)
  if (pronta !== undefined) return pronta
  const { lado } = estatuas
  // A sala montada à mão (29/11, 4ª leva), quando vale; senão, a sorteada.
  const mao = estatuas.mao
  if (mao !== undefined && problemaDaSalaAMao({ lado, mao, puxar: estatuas.puxar === true }) === null) {
    const sala = { lado, pilares: [...mao.pilares], marcas: [...mao.marcas], comeco: [...mao.comeco] }
    if (salas.size >= SALAS_MAX) salas.clear()
    salas.set(chave, sala)
    return sala
  }
  const n = Math.min(ESTATUAS_MAX, Math.max(1, estatuas.estatuas))
  const alvo = MINIMO_ALVO[n] ?? { de: 4, ate: 12 }
  const proximo = sorteio(estatuas.semente)
  const todas = Array.from({ length: lado * lado }, (_, casa) => casa)
  let melhor: { sala: SalaDasEstatuas; distancia: number } | null = null
  for (let tentativa = 0; tentativa < TENTATIVAS_DA_SALA; tentativa++) {
    // Os pilares rareiam nas tentativas que não deram certo.
    const quantos = Math.round(lado * lado * QUANTOS_PILARES[estatuas.pilares] * (tentativa < TENTATIVAS_DA_SALA / 2 ? 1 : 0.5))
    const pilares = emOrdem(sortearCasas(todas, quantos, proximo))
    const doPilar = new Set(pilares)
    const marcas = emOrdem(sortearCasas(todas.filter((casa) => !doPilar.has(casa)), n, proximo))
    const comeco = recuarDasMarcas(marcas, lado, doPilar, 8 + lado * n * 3, proximo)
    const minimo = minimoDeEmpurroes(comeco, { lado, pilares, marcas }, false)
    if (minimo === null || minimo === 0) continue
    const sala = { lado, pilares, marcas, comeco }
    const distancia = minimo < alvo.de ? alvo.de - minimo : minimo > alvo.ate ? minimo - alvo.ate : 0
    if (melhor === null || distancia < melhor.distancia) melhor = { sala, distancia }
    if (distancia === 0) break
  }
  // Sem nenhuma que preste (nunca visto): a sala sem pilares, com a estátua uma casa fora da marca.
  const sala = melhor?.sala ?? salaDeReserva(lado, n)
  if (salas.size >= SALAS_MAX) salas.clear()
  salas.set(chave, sala)
  return sala
}

function salaDeReserva(lado: number, n: number): SalaDasEstatuas {
  const meio = Math.floor(lado / 2)
  const marcas = Array.from({ length: n }, (_, i) => meio * lado + 1 + i * 2).filter((casa) => casa < lado * lado)
  return { lado, pilares: [], marcas, comeco: marcas.map((casa) => casa + lado) }
}

// ------------------------------------------------------------------ o jogo

/** As estátuas de agora: as guardadas, se a sala é a mesma; senão, o começo. */
export function casasNoProgresso(progresso: EstatuasNoProgresso | undefined, estatuas: EstatuasDoPuzzle): number[] {
  const sala = salaDasEstatuas(estatuas)
  if (progresso !== undefined && progresso.sala === formaDaSala(estatuas)) {
    const total = sala.lado * sala.lado
    const casas = emOrdem(progresso.casas)
    const doPilar = new Set(sala.pilares)
    if (casas.length === sala.marcas.length && casas.every((casa) => Number.isInteger(casa) && casa >= 0 && casa < total && !doPilar.has(casa))) return casas
  }
  return [...sala.comeco]
}

/** Toda marca tem estátua. */
export function estatuasNasMarcas(casas: readonly number[], sala: Pick<SalaDasEstatuas, 'marcas'>): boolean {
  return chaveDas(casas) === chaveDas(sala.marcas)
}

function empurroesNoProgresso(progresso: EstatuasNoProgresso | undefined, estatuas: EstatuasDoPuzzle): number {
  return progresso?.sala === formaDaSala(estatuas) ? progresso.empurroes : 0
}

/**
 * O jogador empurrou (ou puxou) uma estátua: o progresso novo, `'travada'`
 * quando ela não anda para esse lado, ou `'mudou'` quando a casa não tem
 * estátua ou o puxar está desligado (o mestre mexeu na sala no meio do jogo).
 */
export function aplicarEmpurrao(progresso: EstatuasNoProgresso | undefined, estatuas: EstatuasDoPuzzle, acao: AcaoNasEstatuas, quem?: QuemMexe): EstatuasNoProgresso | 'travada' | 'mudou' {
  const sala = salaDasEstatuas(estatuas)
  const antes = casasNoProgresso(progresso, estatuas)
  const puxar = acao.puxar === true
  if (!antes.includes(acao.casa) || (puxar && !estatuas.puxar)) return 'mudou'
  const depois = moverEstatua(antes, acao.casa, acao.direcao, sala.lado, sala.pilares, puxar)
  if (depois === null) return 'travada'
  const para = vizinha(acao.casa, acao.direcao, sala.lado) ?? acao.casa
  return {
    sala: formaDaSala(estatuas),
    casas: depois,
    empurroes: Math.min(EMPURROES_MAX, empurroesNoProgresso(progresso, estatuas) + 1),
    ...(quem !== undefined ? { ultima: { de: acao.casa, para, por: quem, ...(puxar ? { puxou: true } : {}) } } : {}),
  }
}

/** O Recomeçar: a sala como estava (os empurrões continuam contando). `null` = já está no começo. */
export function recomecarAsEstatuas(progresso: EstatuasNoProgresso | undefined, estatuas: EstatuasDoPuzzle): EstatuasNoProgresso | null {
  const sala = salaDasEstatuas(estatuas)
  if (chaveDas(casasNoProgresso(progresso, estatuas)) === chaveDas(sala.comeco)) return null
  return { sala: formaDaSala(estatuas), casas: [...sala.comeco], empurroes: empurroesNoProgresso(progresso, estatuas) }
}

/** A sala resolvida (uma estátua em cada marca), para o Ver resolvido do editor e a vitrine. */
export function estatuasResolvidas(estatuas: EstatuasDoPuzzle): EstatuasNoProgresso {
  return { sala: formaDaSala(estatuas), casas: [...salaDasEstatuas(estatuas).marcas], empurroes: 0 }
}

/** A sala em uma linha, para a ficha e o painel do mestre ("Sala 6 x 6, 2 estátuas, poucos pilares; resolve em 9 empurrões"). */
export function textoDaSala(estatuas: EstatuasDoPuzzle): string {
  const sala = salaDasEstatuas(estatuas)
  const minimo = minimoDeEmpurroes(sala.comeco, sala, estatuas.puxar)
  const pilares = sala.pilares.length === 0 ? 'sem pilares' : `${sala.pilares.length} ${sala.pilares.length === 1 ? 'pilar' : 'pilares'}`
  const resolve = minimo === null ? '' : `; resolve em ${minimo} ${minimo === 1 ? 'movimento' : 'movimentos'}, no mínimo`
  return `Sala ${sala.lado} x ${sala.lado}, ${sala.marcas.length} ${sala.marcas.length === 1 ? 'estátua' : 'estátuas'}, ${pilares}${resolve}`
}

/** O andamento para o mestre: os empurrões, quantas marcas têm estátua e se a sala travou. */
export function textoDasEstatuas(estatuas: EstatuasDoPuzzle, progresso: ProgressoDoPuzzle): string {
  const sala = salaDasEstatuas(estatuas)
  const casas = casasNoProgresso(progresso.estatuas, estatuas)
  const empurroes = empurroesNoProgresso(progresso.estatuas, estatuas)
  const certas = casas.filter((casa) => sala.marcas.includes(casa)).length
  const travou = minimoDeEmpurroes(casas, sala, estatuas.puxar) === null ? '; uma estátua travou (só o Recomeçar resolve)' : ''
  return `${empurroes} ${empurroes === 1 ? 'empurrão' : 'empurrões'}; ${certas} de ${sala.marcas.length} ${sala.marcas.length === 1 ? 'marca' : 'marcas'} com estátua${travou}`
}

/** A sala para o jogador, por lista branca: a grade, os pilares, as marcas e as estátuas, nunca a semente. */
export function estatuasNaVista(estatuas: EstatuasDoPuzzle, progresso: EstatuasNoProgresso | undefined): EstatuasNaVista {
  const sala = salaDasEstatuas(estatuas)
  const casas = casasNoProgresso(progresso, estatuas)
  const ultima = progresso?.sala === formaDaSala(estatuas) ? progresso.ultima : undefined
  return {
    lado: sala.lado,
    material: estatuas.material,
    pilares: [...sala.pilares],
    marcas: [...sala.marcas],
    casas,
    puxar: estatuas.puxar,
    empurroes: empurroesNoProgresso(progresso, estatuas),
    presa: !estatuasNasMarcas(casas, sala) && minimoDeEmpurroes(casas, sala, estatuas.puxar) === null,
    ultima: ultima === undefined ? null : { de: ultima.de, para: ultima.para, por: ultima.por.nome, puxou: ultima.puxou === true },
  }
}

/** A previsão da tela: a vista com a estátua já no lugar novo (o host confirma). `null` = não anda. */
export function preverEmpurrao(vista: EstatuasNaVista, casa: number, direcao: DirecaoDaBolinha): { vista: EstatuasNaVista; puxar: boolean } | null {
  const jeito = jeitoDeMover(vista.casas, casa, direcao, vista, vista.puxar)
  if (jeito === null) return null
  const casas = moverEstatua(vista.casas, casa, direcao, vista.lado, vista.pilares, jeito === 'puxar')
  if (casas === null) return null
  const para = vizinha(casa, direcao, vista.lado) ?? casa
  return { vista: { ...vista, casas, empurroes: vista.empurroes + 1, presa: false, ultima: { de: casa, para, por: '', puxou: jeito === 'puxar' } }, puxar: jeito === 'puxar' }
}

/** A sala a um empurrão do fim (o `&quase=1` da vitrine e os testes): uma estátua puxada para fora da marca. `null` = nenhuma sai. */
export function umEmpurraoDoFim(estatuas: EstatuasDoPuzzle): EstatuasNoProgresso | null {
  const sala = salaDasEstatuas(estatuas)
  for (const casa of sala.marcas) {
    for (const direcao of DIRECOES_DA_BOLINHA) {
      const casas = moverEstatua(sala.marcas, casa, direcao, sala.lado, sala.pilares, true)
      if (casas !== null) return { sala: formaDaSala(estatuas), casas, empurroes: 0 }
    }
  }
  return null
}
