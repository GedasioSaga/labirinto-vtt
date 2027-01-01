/**
 * GÁS PINTADO: a regra, igual para o mestre e o jogador (`types/mapa/gas.ts`).
 * Pura: entra dado, sai resposta. A grade de bits, o pincel, a borracha, a casa
 * que é gás e a ENTRADA de uma ficha no gás. Quem chama está no `CLAUDE.md`
 * desta pasta.
 */
import type { CasasDoGas, GasDaCena, GasPintado, RespostaProntaDoGas } from '../types/mapa/gas'
import { limitarNaFaixa, type Faixa } from './faixa'

/** O pincel, em casas de lado. */
export const PINCEL_DO_GAS: Faixa = { minimo: 1, maximo: 8, padrao: 2 }
/** O dano da resposta e do botão da pergunta. */
export const DANO_DO_GAS: Faixa = { minimo: 1, maximo: 99, padrao: 2 }
/** Casas da grade da cena: 1000 x 1000 é o maior mapa (`MAP_SIDE_MAX`) e fica em 122 KB por andar de um gás. */
export const TETO_DE_CASAS_DO_GAS = 1000 * 1000
/** Gases (cores) por cena: mais que isto vira peso sem ganho para a mesa (o arquivo corta, o pincel recusa). */
export const TETO_DE_GASES = 12
/** A cor do gás quando o mestre não escolhe: verde-acinzentado contido (Meio-Termo, nunca neon). */
export const COR_PADRAO_DO_GAS = '#8fa27a'
/** A resposta pronta de fábrica: desligada, com os valores com que liga da primeira vez. */
export const RESPOSTA_DE_FABRICA: RespostaProntaDoGas = { ligada: false, tipo: 'dano', dano: DANO_DO_GAS.padrao, condicao: 'envenenado' }

/** Uma casa da grade: coluna e linha. */
export type Casa = readonly [number, number]

export interface PinceladaDeGas {
  casas: readonly Casa[]
  modo: 'pincel' | 'borracha'
  /** A cor do pincel (a borracha tira de todos os gases). */
  cor: string
  piso: number
}

/** O tamanho do mapa, para a grade nascer do tamanho dele. */
export interface MedidaDaGrade {
  casa: number
  largura: number
  altura: number
}

export interface RetanguloDoGas {
  x: number
  y: number
  w: number
  h: number
}

/* ------------------------------------------------------------ grade de bits */

const CACHE_MAXIMO = 64
/** Os bits já lidos, pelo texto: o mesmo base64 não se decodifica de novo a cada passo da ficha. */
const lidos = new Map<string, Uint8Array>()

export function bytesDe(total: number): number {
  return Math.ceil(total / 8)
}

/** Os bits do texto, com `total` casas. Texto torto ou curto = casas vazias. Não mude o que volta (é do cache). */
export function lerBits(texto: string, total: number): Uint8Array {
  const chave = `${total}|${texto}`
  const visto = lidos.get(chave)
  if (visto !== undefined) return visto
  const bits = new Uint8Array(bytesDe(total))
  try {
    const cru = atob(texto)
    for (let i = 0; i < Math.min(cru.length, bits.length); i += 1) bits[i] = cru.charCodeAt(i)
  } catch {
    // base64 torto: fica a grade vazia.
  }
  if (lidos.size >= CACHE_MAXIMO) lidos.clear()
  lidos.set(chave, bits)
  return bits
}

export function gravarBits(bits: Uint8Array): string {
  let cru = ''
  for (let i = 0; i < bits.length; i += 1) cru += String.fromCharCode(bits[i] ?? 0)
  return btoa(cru)
}

/** A casa `i` (linha * colunas + coluna) está ligada na grade de bits? */
export function temBit(bits: Uint8Array, i: number): boolean {
  return ((bits[i >> 3] ?? 0) & (1 << (i & 7))) !== 0
}

export function porBit(bits: Uint8Array, i: number, ligado: boolean): void {
  const byte = bits[i >> 3] ?? 0
  bits[i >> 3] = ligado ? byte | (1 << (i & 7)) : byte & ~(1 << (i & 7))
}

function vazio(bits: Uint8Array): boolean {
  return bits.every((b) => b === 0)
}

/** As casas de um gás num andar (o térreo é `piso` ausente). */
export function casasDoPiso(gas: GasPintado, piso: number): CasasDoGas | undefined {
  return gas.casas.find((c) => (c.piso ?? 0) === piso)
}

/* ------------------------------------------------------------ onde há gás */

export function casaDoPonto(ponto: { x: number; y: number }, casa: number): Casa {
  return [Math.floor(ponto.x / casa), Math.floor(ponto.y / casa)]
}

/**
 * As casas do pincel em volta do ponto: um quadrado de `tamanho` de lado, com
 * os cantos cortados a partir de 4 (fica redondo). 1 = só a casa do ponto.
 */
export function casasDoPincel(ponto: { x: number; y: number }, tamanho: number, casa: number): Casa[] {
  const lado = limitarNaFaixa(tamanho, PINCEL_DO_GAS)
  const meio = (lado - 1) / 2
  const [cx, cy] = casaDoPonto(ponto, casa)
  const inicio = Math.floor(meio)
  const casas: Casa[] = []
  for (let j = 0; j < lado; j += 1) {
    for (let i = 0; i < lado; i += 1) {
      if (Math.hypot(i - meio, j - meio) > lado / 2) continue
      casas.push([cx - inicio + i, cy - inicio + j])
    }
  }
  return casas
}

/** O gás LIGADO que cobre o ponto, no andar dado (o último da lista vence), ou `null`. O desligado e a nuvem do frasco não cobrem nada. */
export function gasEm(gas: GasDaCena | undefined, ponto: { x: number; y: number }, piso: number): GasPintado | null {
  if (gas === undefined || gas.casa <= 0) return null
  const [cx, cy] = casaDoPonto(ponto, gas.casa)
  if (cx < 0 || cy < 0 || cx >= gas.colunas || cy >= gas.linhas) return null
  const i = cy * gas.colunas + cx
  for (let k = gas.gases.length - 1; k >= 0; k -= 1) {
    const g = gas.gases[k]
    const doPiso = g === undefined || g.desligado === true || g.nuvem !== undefined ? undefined : casasDoPiso(g, piso)
    if (g !== undefined && doPiso !== undefined && temBit(lerBits(doPiso.bits, gas.colunas * gas.linhas), i)) return g
  }
  return null
}

/** Quantos pontos por casa o passo reto confere: um quarto de casa não pula a quina de uma casa. */
const AMOSTRAS_POR_CASA = 4

/**
 * Os gases em que a ficha ENTROU neste passo, na ordem do caminho: os que
 * cobrem alguma casa do caminho reto da saída à chegada (quem atravessa um
 * corredor de gás também conta) e não cobriam a saída. Um por gás. Ficar
 * parada ou andar dentro não conta de novo; sair e voltar conta. `antes` nulo =
 * ela não estava neste chão (saiu do túnel do trem): só conta onde apareceu.
 */
export function entrouNoGas(antes: { x: number; y: number } | null, depois: { x: number; y: number }, gas: GasDaCena | undefined, piso: number): readonly GasPintado[] {
  if (gas === undefined || gas.casa <= 0) return []
  if (antes === null) {
    const ali = gasEm(gas, depois, piso)
    return ali === null ? [] : [ali]
  }
  const daSaida = gasEm(gas, antes, piso)?.id
  const pontos = Math.max(1, Math.ceil((Math.hypot(depois.x - antes.x, depois.y - antes.y) / gas.casa) * AMOSTRAS_POR_CASA))
  const entrou: GasPintado[] = []
  for (let k = 1; k <= pontos; k += 1) {
    const t = k / pontos
    const g = gasEm(gas, { x: antes.x + (depois.x - antes.x) * t, y: antes.y + (depois.y - antes.y) * t }, piso)
    if (g !== null && g.id !== daSaida && !entrou.some((e) => e.id === g.id)) entrou.push(g)
  }
  return entrou
}

/* ------------------------------------------------------------ pincel e borracha */

/** A mesma grade com outras medidas: as casas ficam no mesmo lugar do mundo; a que sai da grade nova cai. */
function redimensionada(gas: GasDaCena, colunas: number, linhas: number): GasDaCena {
  if (colunas === gas.colunas && linhas === gas.linhas) return gas
  const total = gas.colunas * gas.linhas
  const gases = gas.gases.map((g) => ({
    ...g,
    casas: g.casas.map((c) => {
      const velhos = lerBits(c.bits, total)
      const novos = new Uint8Array(bytesDe(colunas * linhas))
      for (let y = 0; y < Math.min(linhas, gas.linhas); y += 1) {
        for (let x = 0; x < Math.min(colunas, gas.colunas); x += 1) if (temBit(velhos, y * gas.colunas + x)) porBit(novos, y * colunas + x, true)
      }
      return { ...c, bits: gravarBits(novos) }
    }),
  }))
  return { ...gas, colunas, linhas, gases }
}

/** A grade que cabe o mapa e as casas da pincelada, dentro do teto. */
export function gradeQueCabe(gas: GasDaCena | undefined, casas: readonly Casa[], medida: MedidaDaGrade): GasDaCena {
  const casa = gas?.casa ?? medida.casa
  let colunas = Math.max(gas?.colunas ?? 0, Math.ceil(medida.largura / casa))
  let linhas = Math.max(gas?.linhas ?? 0, Math.ceil(medida.altura / casa))
  for (const [x, y] of casas) {
    colunas = Math.max(colunas, x + 1)
    linhas = Math.max(linhas, y + 1)
  }
  while (colunas * linhas > TETO_DE_CASAS_DO_GAS) {
    if (colunas >= linhas) colunas -= 1
    else linhas -= 1
  }
  const base: GasDaCena = gas ?? { casa, colunas, linhas, gases: [] }
  return redimensionada(base, Math.max(colunas, 1), Math.max(linhas, 1))
}

/**
 * A cena com a pincelada: o pincel põe as casas no gás inteiro da cor dele (que nasce,
 * se não existe) e as tira dos outros gases do andar (uma casa é de um gás só);
 * a borracha tira as casas de todos. Andar sem casa e gás sem andar saem; sem
 * gás nenhum = `undefined`. `null` = nada mudou (não vira passo do desfazer).
 */
export function comPincelada(gas: GasDaCena | undefined, pincelada: PinceladaDeGas, medida: MedidaDaGrade, novoId: () => string): GasDaCena | undefined | null {
  const pinta = pincelada.modo === 'pincel'
  if (pincelada.casas.length === 0 || (!pinta && gas === undefined)) return null
  const daCor = (g: GasPintado): boolean => g.cor === pincelada.cor && g.nuvem === undefined && g.forca === undefined
  if (pinta && gas !== undefined && gas.gases.length >= TETO_DE_GASES && !gas.gases.some(daCor)) return null
  const grade = pinta ? gradeQueCabe(gas, pincelada.casas, medida) : (gas as GasDaCena) // `gas` existe: a borracha sem gás saiu acima
  const total = grade.colunas * grade.linhas
  const indices = pincelada.casas.flatMap(([x, y]) => (x < 0 || y < 0 || x >= grade.colunas || y >= grade.linhas ? [] : [y * grade.colunas + x]))
  if (indices.length === 0) return null
  const lista = pinta && !grade.gases.some(daCor) ? [...grade.gases, { id: novoId(), cor: pincelada.cor, casas: [] }] : grade.gases
  let mudou = false
  const gases: GasPintado[] = []
  for (const g of lista) {
    if (g.nuvem !== undefined) {
      gases.push(g)
      continue
    }
    const atual = casasDoPiso(g, pincelada.piso)
    const bits = atual === undefined ? new Uint8Array(bytesDe(total)) : Uint8Array.from(lerBits(atual.bits, total))
    const liga = pinta && daCor(g)
    for (const i of indices) {
      if (temBit(bits, i) === liga) continue
      porBit(bits, i, liga)
      mudou = true
    }
    const outros = g.casas.filter((c) => (c.piso ?? 0) !== pincelada.piso)
    const casas = vazio(bits) ? outros : [...outros, { ...(pincelada.piso === 0 ? {} : { piso: pincelada.piso }), bits: gravarBits(bits) }]
    if (casas.length > 0) gases.push({ ...g, casas })
  }
  if (!mudou) return null
  return gases.length === 0 ? undefined : { ...grade, gases }
}

/**
 * Para onde levar o gás sem pisar em outro gás do andar: o passo pedido, se ali está livre; senão o mais perto dele em que a mancha
 * INTEIRA cabe na `area` do mapa, em casas da grade do gás. `null` = não há vaga. A nuvem do frasco não conta: some sozinha.
 */
export function vagaDoGas(gas: GasDaCena, gasId: string, piso: number, [dc, dl]: Casa, [colunas, linhas]: Casa): Casa | null {
  const total = gas.colunas * gas.linhas
  const mancha: Casa[] = []
  const ocupadas = new Set<number>()
  for (const g of gas.gases) {
    const casas = casasDoPiso(g, piso)
    if (casas === undefined || (g.id !== gasId && g.nuvem !== undefined)) continue
    const bits = lerBits(casas.bits, total)
    for (let i = 0; i < total; i += 1) {
      if (!temBit(bits, i)) continue
      const [c, l] = [i % gas.colunas, Math.floor(i / gas.colunas)]
      if (g.id === gasId) mancha.push([c, l])
      // O que está do lado de fora ainda vai andar, ou ninguém vê: só as casas do mapa ocupam.
      else if (c < colunas && l < linhas) ocupadas.add(l * colunas + c)
    }
  }
  if (mancha.length === 0) return [dc, dl]
  let [minC, minL, maxC, maxL] = [Infinity, Infinity, 0, 0]
  for (const [c, l] of mancha) [minC, minL, maxC, maxL] = [Math.min(minC, c), Math.min(minL, l), Math.max(maxC, c), Math.max(maxL, l)]
  // O canto da grade segura o passo, como em `gasLevado`.
  const [passoC, passoL] = [Math.max(dc, -minC), Math.max(dl, -minL)]
  const livre = (pc: number, pl: number): boolean => mancha.every(([c, l]) => c + pc >= colunas || l + pl >= linhas || !ocupadas.has((l + pl) * colunas + c + pc))
  if (livre(passoC, passoL)) return [passoC, passoL]
  let vaga: Casa | null = null
  let perto = Infinity
  for (let pl = -minL; pl < linhas - maxL; pl += 1) {
    for (let pc = -minC; pc < colunas - maxC; pc += 1) {
      const longe = (pc - passoC) ** 2 + (pl - passoL) ** 2
      if (longe >= perto || !livre(pc, pl)) continue
      vaga = [pc, pl]
      perto = longe
    }
  }
  return vaga
}

/**
 * O gás `gasId` do andar `piso`, levado `casas` (colunas, linhas) dali, inteiro: é o "Trazer" do que ficou fora do mapa. A casa que
 * cairia antes do começo da grade encosta nele. A grade cresce para caber; nada andou = a mesma cena.
 */
export function gasLevado(gas: GasDaCena, gasId: string, piso: number, [dc, dl]: Casa): GasDaCena {
  const atual = gas.gases.find((g) => g.id === gasId)
  const doPiso = atual === undefined ? undefined : casasDoPiso(atual, piso)
  if (doPiso === undefined || (dc === 0 && dl === 0)) return gas
  const total = gas.colunas * gas.linhas
  const bits = lerBits(doPiso.bits, total)
  const onde: Casa[] = []
  let [primeiraC, primeiraL] = [Infinity, Infinity]
  for (let i = 0; i < total; i += 1) {
    if (!temBit(bits, i)) continue
    const [c, l] = [i % gas.colunas, Math.floor(i / gas.colunas)]
    onde.push([c, l])
    primeiraC = Math.min(primeiraC, c)
    primeiraL = Math.min(primeiraL, l)
  }
  const [passoC, passoL] = [Math.max(dc, -primeiraC), Math.max(dl, -primeiraL)]
  const levadas = onde.map(([c, l]): Casa => [c + passoC, l + passoL])
  const grade = gradeQueCabe(gas, levadas, { casa: gas.casa, largura: 0, altura: 0 })
  const novos = new Uint8Array(bytesDe(grade.colunas * grade.linhas))
  for (const [c, l] of levadas) if (c < grade.colunas && l < grade.linhas) porBit(novos, l * grade.colunas + c, true)
  const casasNoAndar = (c: CasasDoGas): CasasDoGas => ((c.piso ?? 0) === piso ? { ...c, bits: gravarBits(novos) } : c)
  return { ...grade, gases: grade.gases.map((g) => (g.id === gasId ? { ...g, casas: g.casas.map(casasNoAndar) } : g)) }
}

/* ------------------------------------------------------------ desenho e recorte */

/** As casas do gás no andar, em faixas por linha (uma faixa por trecho seguido), em px do mundo. */
export function retangulosDoGas(gas: GasDaCena, g: GasPintado, piso: number): RetanguloDoGas[] {
  const doPiso = casasDoPiso(g, piso)
  if (doPiso === undefined) return []
  const bits = lerBits(doPiso.bits, gas.colunas * gas.linhas)
  const retangulos: RetanguloDoGas[] = []
  for (let y = 0; y < gas.linhas; y += 1) {
    let inicio = -1
    for (let x = 0; x <= gas.colunas; x += 1) {
      const liga = x < gas.colunas && temBit(bits, y * gas.colunas + x)
      if (liga && inicio < 0) inicio = x
      if (!liga && inicio >= 0) {
        retangulos.push({ x: inicio * gas.casa, y: y * gas.casa, w: (x - inicio) * gas.casa, h: gas.casa })
        inicio = -1
      }
    }
  }
  return retangulos
}

/** Os bits do andar só com as casas cujo centro passa no teste; `null` = nenhuma passou. */
export function bitsQuePassam(gas: GasDaCena, casas: CasasDoGas, passa: (centro: { x: number; y: number }) => boolean): string | null {
  const total = gas.colunas * gas.linhas
  const bits = lerBits(casas.bits, total)
  const ficam = new Uint8Array(bytesDe(total))
  let alguma = false
  for (let i = 0; i < total; i += 1) {
    if (!temBit(bits, i)) continue
    const centro = { x: ((i % gas.colunas) + 0.5) * gas.casa, y: (Math.floor(i / gas.colunas) + 0.5) * gas.casa }
    if (!passa(centro)) continue
    porBit(ficam, i, true)
    alguma = true
  }
  return alguma ? gravarBits(ficam) : null
}

/** O gás só com as casas cujo centro passa no teste, em todos os andares (a zona oculta corta assim); sem casa = `undefined`. */
export function gasOndePassa(gas: GasDaCena, passa: (centro: { x: number; y: number }) => boolean): GasDaCena | undefined {
  const gases = gas.gases.flatMap((g) => {
    const casas = g.casas.flatMap((c) => {
      const bits = bitsQuePassam(gas, c, passa)
      return bits === null ? [] : [{ ...c, bits }]
    })
    return casas.length === 0 ? [] : [{ ...g, casas }]
  })
  return gases.length === 0 ? undefined : { ...gas, gases }
}

/** Quantas casas o gás tem no andar (para o painel e a conferência). */
export function quantasCasas(gas: GasDaCena, g: GasPintado, piso: number): number {
  const doPiso = casasDoPiso(g, piso)
  if (doPiso === undefined) return 0
  let n = 0
  for (const byte of lerBits(doPiso.bits, gas.colunas * gas.linhas)) {
    for (let b = byte; b !== 0; b &= b - 1) n += 1
  }
  return n
}

/* ------------------------------------------------------------ a pergunta */

/** A resposta pronta com os valores dentro da faixa; ausente = a de fábrica (desligada). */
export function respostaDoGas(resposta: RespostaProntaDoGas | undefined): RespostaProntaDoGas {
  if (resposta === undefined) return RESPOSTA_DE_FABRICA
  return { ...resposta, dano: limitarNaFaixa(resposta.dano, DANO_DO_GAS) }
}

/** A linha da pergunta na Caixa: "Bia entrou no gás." */
export function textoDaPergunta(nomeDaFicha: string): string {
  const nome = nomeDaFicha.trim() === '' ? 'Uma ficha' : nomeDaFicha.trim()
  return `${nome} entrou no gás.`
}
