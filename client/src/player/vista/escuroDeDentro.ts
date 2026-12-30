import type { FloorPiece, RegionPoint } from '../../types/map'
import { forEachExploredRun, type Exploration } from '../../lib/exploration'
import { cruzamentosNaLinha } from '../../lib/faixasDoPoligono'
import { pieceBounds, pieceDistance } from '../../lib/floorSdf'

/**
 * O ESCURO DE DENTRO (28/12/2026): com "Fundo no lugar do escuro" ligado, o que ela nunca viu vira o fundo da cena. Do lado de
 * fora está certo; numa sala fechada no meio do convés, a sala virava um buraco de céu. Aqui se decide, casa a casa, qual nunca
 * visto continua escuro.
 *
 * A REGRA (decisão do Claude, 28/12/2026): escuro é o nunca visto que
 *   1. está cercado pelo chão que ela conhece, ou só se liga ao lado de fora por uma fresta;
 *   2. tem chão conhecido em três dos quatro lados (a sala encostada na beira do navio: o escuro para na linha do casco), ou
 *      é uma mordida retangular e pequena num canto (a sala da quina);
 *   3. fica logo depois de onde a vista dela acabou no meio do chão, sem parede: escuro cheio na primeira casa, some até a terceira.
 * O resto é o lado de fora: o fundo.
 * PLATAFORMA NO AR (30/12/2026): em volta dela o que há é céu. Onde a vista acabou no meio do piso dela, sem parede, começa o fundo, e o
 * piso se desfaz nele; o que está cercado, ou atrás de parede, segue escuro.
 *
 * SÓ O QUE ELA JÁ CONHECE ENTRA NA CONTA. O pacote traz a sala inteira mesmo quando ela só viu um canto, então o chão e as
 * paredes valem apenas onde ela já viu (o chão, um passo da grade além, para saber se a vista parou na beira dele). Perguntar
 * pelo resto contaria a planta: o escuro teria a forma da sala que ela não viu.
 *
 * Puro: sem Pixi nem DOM. A grade é alinhada à origem do mapa, para o escuro não tremer quando a ficha anda.
 */

/** Passos da grade por casa: a mesma medida da memória do que ela viu (`lib/exploration.ts`). */
const PASSOS_POR_CASA = 4
/** Acima disto a grade engrossa para meia casa (a partir de uns 125 x 125): a borda do escuro continua exata na parede, que é a máscara da névoa. */
const PASSOS_NO_MAXIMO = 250_000
/** Até onde se procura chão conhecido em cada lado, em casas. */
const ALCANCE = 12
/** Abertura até esta largura, em casas, é fresta: não liga o de dentro ao lado de fora. */
const FRESTA = 3
/** A mordida no canto: a soma dos dois lados dela, em casas, e o quanto ela enche da própria caixa (a quina de verdade é quase um retângulo). */
const MORDIDA = { lados: 14, cheia: 0.8 }
/** Onde a vista acabou no meio do chão, em casas: até onde o escuro é cheio e onde ele termina. */
const BEIRA = { cheia: 1, fim: 3 }
/** Quantos passos da grade, para cada lado, entram na média que amacia a mancha da beira. */
const BORDA_MACIA = 2

export interface OQueElaConhece {
  /** O mapa, em px. */
  readonly largura: number
  readonly altura: number
  readonly grid: number
  /** Os contornos do que ela vê e do que lembra. */
  readonly contornos: readonly (readonly RegionPoint[])[]
  /** A memória em células. */
  readonly explorado: Exploration | undefined
  /** Tudo o que é chão na cena, na ordem em que se soma e se tira. */
  readonly chao: readonly FloorPiece[]
  /** As paredes que barram a vista. */
  readonly paredes: readonly { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }[]
}

/** O escuro numa grade: `alfa` de 0 (fundo) a 255 (escuro), linha a linha, a partir de (`x`, `y`) em px do mapa. */
export interface EscuroDeDentro {
  readonly x: number
  readonly y: number
  /** O lado de cada passo da grade, em px do mapa. */
  readonly passo: number
  readonly colunas: number
  readonly linhas: number
  readonly alfa: Uint8Array
  /** De que saiu: com o mesmo desenho, a conta seguinte devolve esta mesma resposta. */
  readonly desenho: Desenho
}

/** A janela da conta: a caixa do que ela conhece, com folga para a beira, cortada ao mapa. */
interface Janela {
  readonly c0: number
  readonly l0: number
  readonly cols: number
  readonly lins: number
  readonly passo: number
  /** Passos da grade por casa. */
  readonly casa: number
}

/** De que a conta sai: a classe de cada passo da grade, onde há chão (`FIRME` ou `NO_AR`) e onde há parede. */
interface Desenho {
  readonly classe: Uint8Array
  readonly chao: Uint8Array
  readonly paredes: Barreiras
}

const NUNCA = 0
/** Ela conhece e não há chão: o lado de fora que ela viu. */
const VAZIO = 1
const CHAO = 2

const FIRME = 1
/** O piso de uma plataforma no ar. */
const NO_AR = 2

function janelaDe(o: OQueElaConhece): Janela | null {
  const { largura, altura, grid } = o
  if (!(largura > 0) || !(altura > 0) || !(grid > 0)) return null
  let passo = grid / PASSOS_POR_CASA
  while (Math.ceil(largura / passo) * Math.ceil(altura / passo) > PASSOS_NO_MAXIMO) passo *= 2
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const cabe = (x: number, y: number) => {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const anel of o.contornos) for (const p of anel) cabe(p.x, p.y)
  const memoria = o.explorado
  if (memoria !== undefined) {
    forEachExploredRun(memoria, (linha, de, ate) => {
      cabe(de * memoria.cell, linha * memoria.cell)
      cabe(ate * memoria.cell, (linha + 1) * memoria.cell)
    })
  }
  if (!(minX < maxX) || !(minY < maxY)) return null
  const folga = (BEIRA.fim + 1) * grid
  const c0 = Math.max(0, Math.floor((minX - folga) / passo))
  const l0 = Math.max(0, Math.floor((minY - folga) / passo))
  const cols = Math.min(Math.ceil(largura / passo), Math.ceil((maxX + folga) / passo)) - c0
  const lins = Math.min(Math.ceil(altura / passo), Math.ceil((maxY + folga) / passo)) - l0
  return cols > 0 && lins > 0 ? { c0, l0, cols, lins, passo, casa: grid / passo } : null
}

/** Escreve `valor` nos passos da grade cujo CENTRO cai dentro do contorno. */
function encherContorno(onde: Uint8Array, j: Janela, anel: readonly RegionPoint[], valor: number): void {
  if (anel.length < 3) return
  let minY = Infinity
  let maxY = -Infinity
  for (const p of anel) {
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const de = Math.max(0, Math.ceil(minY / j.passo - 0.5) - j.l0)
  const ate = Math.min(j.lins - 1, Math.floor(maxY / j.passo - 0.5) - j.l0)
  const xs: number[] = []
  for (let l = de; l <= ate; l += 1) {
    xs.length = 0
    cruzamentosNaLinha(anel, (l + j.l0 + 0.5) * j.passo, xs)
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) encherLinha(onde, j, l, xs[i], xs[i + 1], valor)
  }
}

/** Os passos da linha `l` com o centro entre `x0` e `x1` (px do mapa). */
function encherLinha(onde: Uint8Array, j: Janela, l: number, x0: number, x1: number, valor: number): void {
  const a = Math.max(0, Math.ceil(x0 / j.passo - 0.5) - j.c0)
  const b = Math.min(j.cols - 1, Math.ceil(x1 / j.passo - 0.5) - 1 - j.c0)
  if (a <= b) onde.fill(valor, l * j.cols + a, l * j.cols + b + 1)
}

function encherRetangulo(onde: Uint8Array, j: Janela, x0: number, y0: number, x1: number, y1: number, valor: number): void {
  const de = Math.max(0, Math.ceil(y0 / j.passo - 0.5) - j.l0)
  const ate = Math.min(j.lins - 1, Math.ceil(y1 / j.passo - 0.5) - 1 - j.l0)
  for (let l = de; l <= ate; l += 1) encherLinha(onde, j, l, x0, x1, valor)
}

/** `FIRME` ou `NO_AR` onde há chão, contando só os passos da grade que ela conhece e os encostados neles. */
function rasterDoChao(chao: readonly FloorPiece[], j: Janela, conhecido: Uint8Array): Uint8Array {
  const { cols, lins, passo } = j
  const tem = new Uint8Array(cols * lins)
  for (const peca of chao) {
    if (peca.hidden === true) continue
    const valor = peca.op !== 'add' ? 0 : peca.flutua === undefined ? FIRME : NO_AR
    const { shape } = peca
    const simples = (peca.rotation ?? 0) === 0 && Object.keys(peca.modifiers).length === 0
    if (simples && shape.kind === 'poly') {
      encherContorno(tem, j, shape.points, valor)
      continue
    }
    if (simples && shape.kind === 'blocos') {
      for (const { col, row } of shape.cells) encherRetangulo(tem, j, col * shape.cell, row * shape.cell, (col + 1) * shape.cell, (row + 1) * shape.cell, valor)
      continue
    }
    const caixa = pieceBounds(peca)
    const c1 = Math.min(cols - 1, Math.ceil(caixa.maxX / passo) - j.c0)
    const l1 = Math.min(lins - 1, Math.ceil(caixa.maxY / passo) - j.l0)
    for (let l = Math.max(0, Math.floor(caixa.minY / passo) - j.l0); l <= l1; l += 1) {
      for (let c = Math.max(0, Math.floor(caixa.minX / passo) - j.c0); c <= c1; c += 1) {
        const i = l * cols + c
        if (tem[i] === valor || !pertoDoConhecido(conhecido, cols, lins, c, l)) continue
        if (pieceDistance(peca, (c + j.c0 + 0.5) * passo, (l + j.l0 + 0.5) * passo) <= 0) tem[i] = valor
      }
    }
  }
  return tem
}

function pertoDoConhecido(conhecido: Uint8Array, cols: number, lins: number, c: number, l: number): boolean {
  const i = l * cols + c
  return conhecido[i] === 1
    || (c > 0 && conhecido[i - 1] === 1) || (c + 1 < cols && conhecido[i + 1] === 1)
    || (l > 0 && conhecido[i - cols] === 1) || (l + 1 < lins && conhecido[i + cols] === 1)
}

/** As paredes entre centros vizinhos da grade: `aEsquerda[i]` = há parede entre o passo `i` e o da esquerda; `acima`, e o de cima. */
interface Barreiras {
  readonly aEsquerda: Uint8Array
  readonly acima: Uint8Array
}

function barreirasDe(paredes: OQueElaConhece['paredes'], j: Janela): Barreiras {
  const { cols, lins } = j
  const aEsquerda = new Uint8Array(cols * lins)
  const acima = new Uint8Array(cols * lins)
  /** Os centros que a parede atravessa num sentido; meio passo de sobra em cada ponta fecha o canto entre duas paredes. */
  const cruzar = (a0: number, b0: number, a1: number, b1: number, quantos: number, marcar: (n: number, b: number) => void) => {
    if (a0 === a1) return
    const de = Math.max(0, Math.ceil(Math.min(a0, a1) - 1))
    const ate = Math.min(quantos - 1, Math.floor(Math.max(a0, a1)))
    for (let n = de; n <= ate; n += 1) {
      const t = Math.min(1, Math.max(0, (n + 0.5 - a0) / (a1 - a0)))
      marcar(n, b0 + (b1 - b0) * t)
    }
  }
  for (const p of paredes) {
    const x1 = p.x1 / j.passo - j.c0
    const y1 = p.y1 / j.passo - j.l0
    const x2 = p.x2 / j.passo - j.c0
    const y2 = p.y2 / j.passo - j.l0
    cruzar(y1, x1, y2, x2, lins, (l, x) => {
      const c = Math.floor(x + 0.5)
      if (c >= 0 && c < cols) aEsquerda[l * cols + c] = 1
    })
    cruzar(x1, y1, x2, y2, cols, (c, y) => {
      const l = Math.floor(y + 0.5)
      if (l >= 0 && l < lins) acima[l * cols + c] = 1
    })
  }
  return { aEsquerda, acima }
}

const CIMA = 1
const BAIXO = 2
const ESQUERDA = 4
const DIREITA = 8
/** Quantos lados há em cada soma de `CIMA`, `BAIXO`, `ESQUERDA` e `DIREITA`. */
const QUANTOS_LADOS = Uint8Array.from({ length: 16 }, (_, k) => (k & 1) + ((k >> 1) & 1) + ((k >> 2) & 1) + ((k >> 3) & 1))
const ehCanto = (lados: number): boolean => QUANTOS_LADOS[lados] === 2 && lados !== (CIMA | BAIXO) && lados !== (ESQUERDA | DIREITA)

interface LadosComChao {
  readonly lados: Uint8Array
  /** No canto (um lado na linha e um na coluna), a soma das duas distâncias até o chão, em passos da grade. */
  readonly atePerto: Uint8Array
}

/** De que lados cada nunca visto tem chão conhecido até o `ALCANCE`, sem céu conhecido no meio; e as frestas já escuras. */
function ladosComChao({ classe, chao, paredes }: Desenho, j: Janela, escuro: Uint8Array): LadosComChao {
  const { cols, lins } = j
  const alcance = Math.round(ALCANCE * j.casa)
  const fresta = Math.round(FRESTA * j.casa) + 1
  const lados = new Uint8Array(cols * lins)
  const atePerto = new Uint8Array(cols * lins)
  /** Passos desde o último chão, na ida; na volta soma com a ida, e a soma é a largura da abertura. */
  const ida = new Uint16Array(Math.max(cols, lins))
  const varrer = (inicio: number, pulo: number, quantos: number, parede: Uint8Array, naIda: number, naVolta: number) => {
    /** O piso no ar só conta como lado através de uma parede. */
    const acabouNoAr = (piso: number, divisa: number): boolean => chao[piso] === NO_AR && parede[divisa] === 0
    let desde = 0
    for (let k = 0, i = inicio; k < quantos; k += 1, i += pulo) {
      const qual = classe[i]
      if (qual === NUNCA) {
        if (desde === 1 && acabouNoAr(i - pulo, i)) desde = 0
        if (desde > 0) desde += 1
        const vale = desde > 1 && desde - 1 <= alcance
        ida[k] = vale ? desde - 1 : 0
        if (vale) {
          lados[i] |= naIda
          atePerto[i] += desde - 1
        }
      } else {
        desde = qual === CHAO ? 1 : 0
        ida[k] = 0
      }
    }
    desde = 0
    for (let k = quantos - 1, i = inicio + (quantos - 1) * pulo; k >= 0; k -= 1, i -= pulo) {
      const qual = classe[i]
      if (qual !== NUNCA) {
        desde = qual === CHAO ? 1 : 0
        continue
      }
      if (desde === 1 && acabouNoAr(i + pulo, i + pulo)) desde = 0
      if (desde > 0) desde += 1
      if (desde <= 1 || desde - 1 > alcance) continue
      lados[i] |= naVolta
      atePerto[i] += desde - 1
      if (ida[k] > 0 && ida[k] + desde - 1 <= fresta) escuro[i] = 1
    }
  }
  for (let l = 0; l < lins; l += 1) varrer(l * cols, 1, cols, paredes.aEsquerda, ESQUERDA, DIREITA)
  for (let c = 0; c < cols; c += 1) varrer(c, cols, lins, paredes.acima, CIMA, BAIXO)
  return { lados, atePerto }
}

/**
 * A mordida no canto: a mancha com chão nos mesmos dois lados vizinhos, quando é um retângulo pequeno. A proa em ponta e a ilha
 * redonda também têm chão em dois lados, mas a mancha ali é um triângulo, e ele é o lado de fora.
 */
function escurecerAsMordidas({ lados, atePerto }: LadosComChao, { cols, lins, casa }: Janela, escuro: Uint8Array, fila: Int32Array): void {
  const visto = new Uint8Array(cols * lins)
  const longe = MORDIDA.lados * casa
  for (let i = 0; i < lados.length; i += 1) {
    const qual = lados[i]
    if (visto[i] === 1 || escuro[i] === 1 || !ehCanto(qual) || atePerto[i] > longe) continue
    let fim = 0
    fila[fim++] = i
    visto[i] = 1
    let c0 = cols
    let c1 = -1
    let l0 = lins
    let l1 = -1
    /** Salto na distância = outra parede: as duas manchas só se encostam, e juntas não dariam um retângulo. */
    const entra = (k: number, daqui: number) => {
      if (visto[k] === 1 || escuro[k] === 1 || lados[k] !== qual || atePerto[k] > longe || Math.abs(atePerto[k] - atePerto[daqui]) > casa + 1) return
      visto[k] = 1
      fila[fim++] = k
    }
    for (let k = 0; k < fim; k += 1) {
      const aqui = fila[k]
      const c = aqui % cols
      const l = (aqui - c) / cols
      c0 = Math.min(c0, c)
      c1 = Math.max(c1, c)
      l0 = Math.min(l0, l)
      l1 = Math.max(l1, l)
      if (c > 0) entra(aqui - 1, aqui)
      if (c + 1 < cols) entra(aqui + 1, aqui)
      if (l > 0) entra(aqui - cols, aqui)
      if (l + 1 < lins) entra(aqui + cols, aqui)
    }
    const largura = c1 - c0 + 1
    const altura = l1 - l0 + 1
    // Mais fina que uma casa não é sala: é a tira que sobra rente à parede.
    if (Math.min(largura, altura) < casa || fim < largura * altura * MORDIDA.cheia) continue
    for (let k = 0; k < fim; k += 1) escuro[fila[k]] = 1
  }
}

/** O que não se liga ao lado de fora fica escuro: enche a partir da beira da janela e do céu que ela já viu. */
function escurecerOCercado(classe: Uint8Array, j: Janela, escuro: Uint8Array, fila: Int32Array): void {
  const { cols, lins } = j
  const fora = new Uint8Array(cols * lins)
  let fim = 0
  const entra = (i: number) => {
    if (fora[i] === 1 || classe[i] === CHAO || escuro[i] === 1) return
    fora[i] = 1
    fila[fim++] = i
  }
  for (let c = 0; c < cols; c += 1) {
    entra(c)
    entra((lins - 1) * cols + c)
  }
  for (let l = 0; l < lins; l += 1) {
    entra(l * cols)
    entra(l * cols + cols - 1)
  }
  for (let i = 0; i < classe.length; i += 1) if (classe[i] === VAZIO) entra(i)
  for (let k = 0; k < fim; k += 1) {
    const i = fila[k]
    const c = i % cols
    if (c > 0) entra(i - 1)
    if (c + 1 < cols) entra(i + 1)
    if (i >= cols) entra(i - cols)
    if (i + cols < classe.length) entra(i + cols)
  }
  for (let i = 0; i < classe.length; i += 1) if (classe[i] === NUNCA && fora[i] === 0) escuro[i] = 1
}

const NAO_CHEGOU = 255

/**
 * Quantos passos cada nunca visto está de `sementes`, andando só pelo nunca visto, até `ate`. Uma volta anda para os quatro
 * lados e a seguinte também na diagonal: a mancha sai quase redonda, e não em losango. Não atravessa a parede encostada na
 * semente, que ela conhece (um fio que faltou ver no pé da parede mancharia o lado de fora); das outras, a mancha não sabe.
 */
function distanciaPeloNuncaVisto(classe: Uint8Array, { cols, lins }: Janela, { aEsquerda, acima }: Barreiras, sementes: Uint8Array, ate: number, fila: Int32Array): Uint8Array {
  const passos = new Uint8Array(cols * lins).fill(NAO_CHEGOU)
  let fim = 0
  for (let i = 0; i < sementes.length; i += 1) {
    if (sementes[i] === 0) continue
    passos[i] = 1
    fila[fim++] = i
  }
  let d = 1
  const entra = (i: number) => {
    if (classe[i] !== NUNCA || passos[i] !== NAO_CHEGOU) return
    passos[i] = d
    fila[fim++] = i
  }
  for (let de = 0; de < fim && d < ate;) {
    const ultimo = fim
    d += 1
    for (let k = de; k < ultimo; k += 1) {
      const i = fila[k]
      const c = i % cols
      const daSemente = passos[i] === 1
      const antes = c > 0 && !(daSemente && aEsquerda[i] === 1)
      const depois = c + 1 < cols && !(daSemente && aEsquerda[i + 1] === 1)
      const emCima = i >= cols && !(daSemente && acima[i] === 1)
      const embaixo = i + cols < passos.length && !(daSemente && acima[i + cols] === 1)
      if (antes) entra(i - 1)
      if (depois) entra(i + 1)
      if (emCima) entra(i - cols)
      if (embaixo) entra(i + cols)
      if (d % 2 === 1) continue
      if (antes && emCima) entra(i - cols - 1)
      if (depois && emCima) entra(i - cols + 1)
      if (antes && embaixo) entra(i + cols - 1)
      if (depois && embaixo) entra(i + cols + 1)
    }
    de = ultimo
  }
  return passos
}

const entre0e1 = (n: number): number => Math.min(1, Math.max(0, n))
const macio = (n: number): number => n * n * (3 - 2 * n)

/**
 * A mancha da beira, de 0 a 1, fora do que já é escuro. Onde a vista acabou no meio do chão começa um escuro que some em poucas casas; onde ela
 * acabou numa parede, na beira do chão ou no céu começa o fundo. Quem está mais perto ganha, e a divisa entre os dois segue
 * reta a linha da parede que ela viu: o casco não ganha uma mancha do lado de fora.
 */
function manchaDaBeira({ classe, chao, paredes }: Desenho, j: Janela, escuro: Uint8Array, fila: Int32Array): Float32Array {
  const { cols, lins, casa } = j
  const doChao = new Uint8Array(cols * lins)
  const doFundo = new Uint8Array(cols * lins)
  const olhar = (i: number, vizinho: number, parede: number) => {
    const qual = classe[vizinho]
    if (qual === NUNCA) return
    if (qual === CHAO && parede === 0 && chao[i] !== 0 && chao[vizinho] !== NO_AR) doChao[i] = 1
    else doFundo[i] = 1
  }
  for (let l = 0; l < lins; l += 1) for (let c = 0; c < cols; c += 1) {
    const i = l * cols + c
    if (classe[i] !== NUNCA) continue
    if (c > 0) olhar(i, i - 1, paredes.aEsquerda[i])
    if (c + 1 < cols) olhar(i, i + 1, paredes.aEsquerda[i + 1])
    if (l > 0) olhar(i, i - cols, paredes.acima[i])
    if (l + 1 < lins) olhar(i, i + cols, paredes.acima[i + cols])
    if (doChao[i] === 1) doFundo[i] = 0
  }
  const fim = Math.round(BEIRA.fim * casa)
  const cheia = BEIRA.cheia * casa
  const ateOChao = distanciaPeloNuncaVisto(classe, j, paredes, doChao, fim, fila)
  const ateOFundo = distanciaPeloNuncaVisto(classe, j, paredes, doFundo, fim + BORDA_MACIA, fila)
  const mancha = new Float32Array(cols * lins)
  for (let i = 0; i < classe.length; i += 1) {
    if (classe[i] !== NUNCA || escuro[i] === 1) continue
    const d = ateOChao[i]
    if (d === NAO_CHEGOU) continue
    const some = 1 - macio(entre0e1((d - cheia) / (fim - cheia)))
    mancha[i] = some * macio(entre0e1(0.5 + (ateOFundo[i] - d) / (2 * BORDA_MACIA)))
  }
  return mancha
}

/** Soma de cada passo com os `BORDA_MACIA` de cada lado, na linha e depois na coluna. */
function somaEmVolta(valores: Float32Array, { cols, lins }: Janela): Float32Array {
  const meio = new Float32Array(valores.length)
  const fim = new Float32Array(valores.length)
  const passar = (de: Float32Array, para: Float32Array, inicio: number, pulo: number, quantos: number) => {
    let soma = 0
    for (let k = 0; k < Math.min(BORDA_MACIA, quantos); k += 1) soma += de[inicio + k * pulo]
    for (let k = 0; k < quantos; k += 1) {
      if (k + BORDA_MACIA < quantos) soma += de[inicio + (k + BORDA_MACIA) * pulo]
      if (k > BORDA_MACIA) soma -= de[inicio + (k - BORDA_MACIA - 1) * pulo]
      para[inicio + k * pulo] = soma
    }
  }
  for (let l = 0; l < lins; l += 1) passar(valores, meio, l * cols, 1, cols)
  for (let c = 0; c < cols; c += 1) passar(meio, fim, c, cols, lins)
  return fim
}

/**
 * O alfa de cada passo. O que é escuro vai cheio até a linha dele: na sala encostada na beira, amaciar comeria o casco. A mancha
 * sai da média com os vizinhos também abertos, para não riscar. O passo que ela conhece leva a cor dos vizinhos nunca vistos (a
 * tela interpola entre os centros, e outra cor faria uma franja rente à parede); o cercado de conhecidos só aparece no fio entre
 * dois pedaços vistos, e ali é escuro sobre o chão e fundo sobre o céu.
 */
function juntar(classe: Uint8Array, escuro: Uint8Array, mancha: Float32Array, j: Janela): Uint8Array {
  const { cols, lins } = j
  const abertos = new Float32Array(classe.length)
  for (let i = 0; i < classe.length; i += 1) if (classe[i] === NUNCA && escuro[i] === 0) abertos[i] = 1
  const quantos = somaEmVolta(abertos, j)
  const soma = somaEmVolta(mancha, j)
  const alfa = new Uint8Array(classe.length)
  for (let i = 0; i < classe.length; i += 1) {
    if (classe[i] === NUNCA) alfa[i] = escuro[i] === 1 ? 255 : Math.round(255 * entre0e1(soma[i] / quantos[i]))
  }
  for (let l = 0; l < lins; l += 1) for (let c = 0; c < cols; c += 1) {
    const i = l * cols + c
    if (classe[i] === NUNCA) continue
    let vizinhos = 0
    let total = 0
    for (let l2 = Math.max(0, l - 1); l2 <= Math.min(lins - 1, l + 1); l2 += 1) {
      for (let k = l2 * cols + Math.max(0, c - 1); k <= l2 * cols + Math.min(cols - 1, c + 1); k += 1) {
        if (classe[k] !== NUNCA) continue
        vizinhos += 1
        total += alfa[k]
      }
    }
    alfa[i] = vizinhos > 0 ? Math.round(total / vizinhos) : classe[i] === CHAO ? 255 : 0
  }
  return alfa
}

function iguais(a: Uint8Array, b: Uint8Array): boolean {
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false
  return true
}

function mesmoDesenho(e: EscuroDeDentro, j: Janela, d: Desenho): boolean {
  return e.passo === j.passo && e.colunas === j.cols && e.linhas === j.lins && e.x === j.c0 * j.passo && e.y === j.l0 * j.passo
    && iguais(e.desenho.classe, d.classe) && iguais(e.desenho.chao, d.chao)
    && iguais(e.desenho.paredes.aEsquerda, d.paredes.aEsquerda) && iguais(e.desenho.paredes.acima, d.paredes.acima)
}

/**
 * `null` = não há o que escurecer: ela não conhece nada, ou nada do que conhece é chão. `anterior`: a última resposta; andando
 * por onde ela já conhece nada muda, e a mesma resposta volta sem refazer a conta.
 */
export function escuroDeDentro(o: OQueElaConhece, anterior: EscuroDeDentro | null = null): EscuroDeDentro | null {
  const j = janelaDe(o)
  if (j === null) return null
  const classe = new Uint8Array(j.cols * j.lins)
  for (const anel of o.contornos) encherContorno(classe, j, anel, VAZIO)
  const memoria = o.explorado
  if (memoria !== undefined) {
    forEachExploredRun(memoria, (linha, de, ate) => {
      encherRetangulo(classe, j, de * memoria.cell, linha * memoria.cell, ate * memoria.cell, (linha + 1) * memoria.cell, VAZIO)
    })
  }
  const chao = rasterDoChao(o.chao, j, classe)
  let algumChao = false
  for (let i = 0; i < classe.length; i += 1) {
    if (classe[i] === NUNCA || chao[i] === 0) continue
    classe[i] = CHAO
    algumChao = true
  }
  if (!algumChao) return null
  const desenho = { classe, chao, paredes: barreirasDe(o.paredes, j) }
  if (anterior !== null && mesmoDesenho(anterior, j, desenho)) return anterior
  const escuro = new Uint8Array(classe.length)
  const fila = new Int32Array(classe.length)
  const comChao = ladosComChao(desenho, j, escuro)
  for (let i = 0; i < classe.length; i += 1) if (QUANTOS_LADOS[comChao.lados[i]] >= 3) escuro[i] = 1
  escurecerAsMordidas(comChao, j, escuro, fila)
  escurecerOCercado(classe, j, escuro, fila)
  const alfa = juntar(classe, escuro, manchaDaBeira(desenho, j, escuro, fila), j)
  return { x: j.c0 * j.passo, y: j.l0 * j.passo, passo: j.passo, colunas: j.cols, linhas: j.lins, alfa, desenho }
}

/** O escuro no ponto (px do mapa), de 0 a 1; fora da grade é o fundo. */
export function escuroNoPonto(e: EscuroDeDentro | null, p: RegionPoint): number {
  if (e === null) return 0
  const c = Math.floor((p.x - e.x) / e.passo)
  const l = Math.floor((p.y - e.y) / e.passo)
  return c < 0 || l < 0 || c >= e.colunas || l >= e.linhas ? 0 : e.alfa[l * e.colunas + c] / 255
}
