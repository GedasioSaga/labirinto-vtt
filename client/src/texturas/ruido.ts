/**
 * RUÍDO PERIÓDICO para as texturas (`texturas/embutidas.ts` e as do pacote).
 *
 * Toda textura é uma função de cor de `(u, v)` em [0, 1) que REPETE: o valor
 * em u = 1 é o mesmo de u = 0. Por isso todo ruído aqui mora numa grade de
 * período inteiro (o índice da grade dá a volta), e a textura repetida no mapa
 * não tem emenda por construção — não por sorte. As funções são puras e só
 * fazem conta: o teste confere emenda, saturação e contraste sem canvas.
 *
 * Luz: a mesma do relevo (`lib/relevo.ts`), de cima à esquerda. O lado da
 * copa, da duna ou da pedra virado para lá clareia; o outro escurece.
 */

export type Rgb = readonly [number, number, number]

/** Hash inteiro → [0, 1). Só multiplicação de 32 bits (`Math.imul`): o mesmo número em qualquer aparelho. */
export function hash(ix: number, iy: number, semente: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(semente | 0, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Resto sempre positivo: o índice da grade que dá a volta. */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

/**
 * `mod` para índice INTEIRO da grade e período inteiro positivo: o mesmo
 * número (com inteiros as duas contas são exatas), sem a segunda divisão.
 * `+ 0` vira o -0 em 0, como `mod` faz. Só para quem já sabe que os dois são
 * inteiros: com fração o `mod` de cima arredonda diferente.
 */
function modInteiro(n: number, m: number): number {
  const r = n % m
  return r < 0 ? r + m : r + 0
}

function periodoInteiro(m: number): boolean {
  return Number.isInteger(m) && m > 0
}

/** Curva quíntica (derivada segunda contínua): sem o quadriculado do `smoothstep` simples no relevo sombreado. */
function suave(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function limitar01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

export function passoSuave(a: number, b: number, t: number): number {
  const x = limitar01((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}

/** Até que período a grade de gradientes é guardada (256² cantos = 1 MB). */
const PERIODO_MAXIMO_DA_TABELA = 256
const tabelas = new Map<number, Float64Array>()
/** Os pedidos de cada grade que ainda não tem tabela. */
const pedidosDaTabela = new Map<number, number>()
/** A conta na hora faz 4 cantos por ponto. */
const CANTOS_POR_PEDIDO = 4

/**
 * Os gradientes (cosseno, seno) de cada canto da grade de um período e
 * semente, calculados uma vez: o ladrilho de 512 px pedia o mesmo seno
 * milhões de vezes. Os números são os mesmos de calcular na hora (o ladrilho
 * sai idêntico, bit a bit); `null` = período grande ou não inteiro, calcula na hora.
 * A tabela nasce quando os pedidos já somaram os cantos dela: a silhueta de um móvel lê poucos pontos de dezenas de grades, e montar todas
 * travava a tela por 180 ms numa peça só (31/12/2026).
 */
function tabelaDeGradientes(periodo: number, semente: number): Float64Array | null {
  if (!Number.isInteger(periodo) || periodo < 1 || periodo > PERIODO_MAXIMO_DA_TABELA || !Number.isInteger(semente)) return null
  const chave = semente * (PERIODO_MAXIMO_DA_TABELA + 1) + periodo
  const pronta = tabelas.get(chave)
  if (pronta !== undefined) return pronta
  const pedidos = (pedidosDaTabela.get(chave) ?? 0) + 1
  if (pedidos * CANTOS_POR_PEDIDO < periodo * periodo) {
    pedidosDaTabela.set(chave, pedidos)
    return null
  }
  pedidosDaTabela.delete(chave)
  const tabela = new Float64Array(periodo * periodo * 2)
  for (let iy = 0; iy < periodo; iy += 1) {
    for (let ix = 0; ix < periodo; ix += 1) {
      const angulo = hash(ix, iy, semente) * Math.PI * 2
      tabela[(iy * periodo + ix) * 2] = Math.cos(angulo)
      tabela[(iy * periodo + ix) * 2 + 1] = Math.sin(angulo)
    }
  }
  tabelas.set(chave, tabela)
  return tabela
}

/**
 * Ruído de gradiente (Perlin) periódico: `x` e `y` em unidades da grade, que
 * se repete a cada `periodo` (inteiro). Sai em torno de [-0,7, 0,7].
 */
export function gradiente(x: number, y: number, periodo: number, semente: number): number {
  const tabela = tabelaDeGradientes(periodo, semente)
  return tabela !== null ? gradienteNaTabela(x, y, periodo, tabela) : gradienteNaHora(x, y, periodo, semente)
}

/**
 * O `gradiente` com a tabela pronta, sem fechar função nem dividir duas vezes
 * por canto: as MESMAS contas, na mesma ordem (o ladrilho sai idêntico bit a
 * bit, `ruido.test.ts` e `embutidas.hash.test.ts`). Abrir o mapa grande
 * passava ~1 s aqui (F5, 27/10/2026).
 */
function gradienteNaTabela(x: number, y: number, periodo: number, tabela: Float64Array): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const ix0 = modInteiro(x0, periodo)
  const ix1 = modInteiro(x0 + 1, periodo)
  const linha0 = modInteiro(y0, periodo) * periodo
  const linha1 = modInteiro(y0 + 1, periodo) * periodo
  let k = (linha0 + ix0) * 2
  const a = tabela[k] * fx + tabela[k + 1] * fy
  k = (linha0 + ix1) * 2
  const b = tabela[k] * (fx - 1) + tabela[k + 1] * fy
  k = (linha1 + ix0) * 2
  const c = tabela[k] * fx + tabela[k + 1] * (fy - 1)
  k = (linha1 + ix1) * 2
  const d = tabela[k] * (fx - 1) + tabela[k + 1] * (fy - 1)
  const sx = suave(fx)
  return lerp(lerp(a, b, sx), lerp(c, d, sx), suave(fy))
}

/** O `gradiente` sem tabela (período grande ou fracionário): o seno na hora, como sempre foi. */
function gradienteNaHora(x: number, y: number, periodo: number, semente: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const canto = (cx: number, cy: number, dx: number, dy: number): number => {
    const ix = mod(cx, periodo)
    const iy = mod(cy, periodo)
    const angulo = hash(ix, iy, semente) * Math.PI * 2
    return Math.cos(angulo) * dx + Math.sin(angulo) * dy
  }
  const a = canto(x0, y0, fx, fy)
  const b = canto(x0 + 1, y0, fx - 1, fy)
  const c = canto(x0, y0 + 1, fx, fy - 1)
  const d = canto(x0 + 1, y0 + 1, fx - 1, fy - 1)
  const sx = suave(fx)
  return lerp(lerp(a, b, sx), lerp(c, d, sx), suave(fy))
}

/** Ruído de valor periódico em [0, 1): para grão e manchas, onde o quadriculado não aparece. */
export function valor(x: number, y: number, periodo: number, semente: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const sx = suave(x - x0)
  const sy = suave(y - y0)
  const resto = periodoInteiro(periodo) ? modInteiro : mod
  const ix0 = resto(x0, periodo)
  const iy0 = resto(y0, periodo)
  const ix1 = resto(x0 + 1, periodo)
  const iy1 = resto(y0 + 1, periodo)
  return lerp(lerp(hash(ix0, iy0, semente), hash(ix1, iy0, semente), sx), lerp(hash(ix0, iy1, semente), hash(ix1, iy1, semente), sx), sy)
}

interface Pilha {
  readonly tabelas: (Float64Array | null)[]
  /** Alguma oitava ainda não juntou pedidos para a tabela dela. */
  falta: boolean
}
const pilhasDeTabelas = new Map<number, Pilha>()
/** Teto das chaves numéricas de `tabelasDasOitavas` (fora disso, uma busca por oitava como antes). */
const SEMENTE_MAXIMA_DA_PILHA = 2 ** 30
const OITAVAS_MAXIMAS_DA_PILHA = 32

/**
 * As tabelas de todas as oitavas de um `fbm`/`cristas` (período `base`·2^i,
 * semente `semente + i·salto`) numa busca só por ponto, no lugar de uma por
 * oitava. `null` = parâmetros fora das chaves (fração, grande): cada oitava
 * pede o `gradiente` como sempre. Oitava com período acima da tabela fica `null`.
 */
function tabelasDasOitavas(base: number, oitavas: number, semente: number, salto: 101 | 131): readonly (Float64Array | null)[] | null {
  if (
    !Number.isInteger(base) ||
    base < 1 ||
    base > PERIODO_MAXIMO_DA_TABELA ||
    !Number.isInteger(oitavas) ||
    oitavas < 0 ||
    oitavas >= OITAVAS_MAXIMAS_DA_PILHA ||
    !Number.isInteger(semente) ||
    Math.abs(semente) >= SEMENTE_MAXIMA_DA_PILHA
  ) {
    return null
  }
  const chave = (((semente + SEMENTE_MAXIMA_DA_PILHA) * (PERIODO_MAXIMO_DA_TABELA + 1) + base) * OITAVAS_MAXIMAS_DA_PILHA + oitavas) * 2 + (salto === 101 ? 0 : 1)
  let pilha = pilhasDeTabelas.get(chave)
  if (pilha === undefined) {
    pilha = { tabelas: new Array<Float64Array | null>(oitavas).fill(null), falta: true }
    pilhasDeTabelas.set(chave, pilha)
  }
  if (pilha.falta) completarAPilha(pilha, base, semente, salto)
  return pilha.tabelas
}

function completarAPilha(pilha: Pilha, base: number, semente: number, salto: number): void {
  let falta = false
  let periodo = base
  for (let i = 0; i < pilha.tabelas.length && periodo <= PERIODO_MAXIMO_DA_TABELA; i += 1) {
    pilha.tabelas[i] ??= tabelaDeGradientes(periodo, semente + i * salto)
    if (pilha.tabelas[i] === null) falta = true
    periodo *= 2
  }
  pilha.falta = falta
}

/** Uma oitava sem tabela. Com a pilha, o pedido dela já foi contado: vai direto à conta na hora. */
const oitavaSemTabela = (temPilha: boolean, x: number, y: number, periodo: number, semente: number): number => (temPilha ? gradienteNaHora(x, y, periodo, semente) : gradiente(x, y, periodo, semente))

/**
 * Soma de oitavas do ruído de gradiente em (u, v) do ladrilho. A primeira
 * oitava tem `base` células por lado; cada uma dobra (período inteiro, segue
 * repetindo). Sai normalizada em torno de [-1, 1].
 */
export function fbm(u: number, v: number, base: number, oitavas: number, semente: number, ganho = 0.5): number {
  const pilha = tabelasDasOitavas(base, oitavas, semente, 101)
  let soma = 0
  let amplitude = 1
  let total = 0
  let periodo = base
  for (let i = 0; i < oitavas; i += 1) {
    const tabela = pilha === null ? null : pilha[i]
    const n = tabela !== null ? gradienteNaTabela(u * periodo, v * periodo, periodo, tabela) : oitavaSemTabela(pilha !== null, u * periodo, v * periodo, periodo, semente + i * 101)
    soma += n * amplitude
    total += amplitude
    amplitude *= ganho
    periodo *= 2
  }
  return (soma / total) * 1.6
}

/**
 * Cristas: o ruído dobrado (`1 - |n|`) ao quadrado, oitava sobre oitava — a
 * forma de serra e rocha. Sai em [0, 1].
 */
export function cristas(u: number, v: number, base: number, oitavas: number, semente: number): number {
  const pilha = tabelasDasOitavas(base, oitavas, semente, 131)
  let soma = 0
  let amplitude = 1
  let total = 0
  let periodo = base
  for (let i = 0; i < oitavas; i += 1) {
    const tabela = pilha === null ? null : pilha[i]
    const g = tabela !== null ? gradienteNaTabela(u * periodo, v * periodo, periodo, tabela) : oitavaSemTabela(pilha !== null, u * periodo, v * periodo, periodo, semente + i * 131)
    const n = 1 - Math.abs(g * 1.4)
    soma += n * n * amplitude
    total += amplitude
    amplitude *= 0.5
    periodo *= 2
  }
  return limitar01(soma / total)
}

/** Um ponto de célula (copa, pedrinha, tufo): a célula da grade e onde o ponto caiu nela. */
export interface PontoDeCelula {
  /** Distância do (u, v) ao ponto, em células. */
  dx: number
  dy: number
  /** Número da célula já com a volta (o mesmo do outro lado da emenda). */
  ix: number
  iy: number
}

/**
 * Visita os pontos das 3×3 células em volta de (u, v), numa grade de `n`
 * células por lado com um ponto sorteado em cada (`folga` = o quanto ele foge
 * do centro, 0 a 0,5). A grade dá a volta: a copa do lado de lá da emenda
 * aparece inteira do lado de cá.
 */
export function vizinhos(u: number, v: number, n: number, semente: number, folga: number, visita: (p: PontoDeCelula) => void): void {
  const x = u * n
  const y = v * n
  const cx = Math.floor(x)
  const cy = Math.floor(y)
  const resto = periodoInteiro(n) ? modInteiro : mod
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      const gx = cx + ox
      const gy = cy + oy
      const ix = resto(gx, n)
      const iy = resto(gy, n)
      const px = gx + 0.5 + (hash(ix, iy, semente) - 0.5) * 2 * folga
      const py = gy + 0.5 + (hash(ix, iy, semente + 7) - 0.5) * 2 * folga
      visita({ dx: x - px, dy: y - py, ix, iy })
    }
  }
}

/** Direção da luz (de cima à esquerda, um tanto alta), já normalizada. */
const LUZ: readonly [number, number, number] = (() => {
  const l = [-1, -1, 1.35]
  const n = Math.hypot(l[0], l[1], l[2])
  return [l[0] / n, l[1] / n, l[2] / n] as const
})()

/** O quanto uma superfície plana recebe da luz: a referência do "sem sombra". */
export const LUZ_NO_PLANO = LUZ[2]

/**
 * Luz numa superfície de inclinação (dhx, dhy): o produto da normal com a luz.
 * Plano = `LUZ_NO_PLANO`; virada para a luz, mais; de costas, menos.
 */
export function luzNaInclinacao(dhx: number, dhy: number): number {
  const n = Math.hypot(dhx, dhy, 1)
  return (-dhx * LUZ[0] - dhy * LUZ[1] + LUZ[2]) / n
}

/**
 * Relevo sombreado de uma altura `h(u, v)`: devolve a variação em torno do
 * plano (negativa na sombra). `forca` é o quanto a inclinação vale.
 */
export function sombreado(h: (u: number, v: number) => number, u: number, v: number, forca: number): number {
  const e = 1 / 1024
  const dhx = ((h(u + e, v) - h(u - e, v)) / (2 * e)) * forca
  const dhy = ((h(u, v + e) - h(u, v - e)) / (2 * e)) * forca
  return luzNaInclinacao(dhx, dhy) - LUZ_NO_PLANO
}

/** "#rrggbb" → [r, g, b]. */
export function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function misturar(a: Rgb, b: Rgb, t: number): Rgb {
  const k = limitar01(t)
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
}

/** Clareia (f > 0) ou escurece (f < 0) multiplicando: o tom fica, só a luz muda. */
export function luz(c: Rgb, f: number): Rgb {
  const k = 1 + f
  return [c[0] * k, c[1] * k, c[2] * k]
}

/** [r, g, b] (0-255, fora da faixa é cortado) → 0xRRGGBB. */
export function empacotar(c: Rgb): number {
  const r = Math.round(Math.min(255, Math.max(0, c[0])))
  const g = Math.round(Math.min(255, Math.max(0, c[1])))
  const b = Math.round(Math.min(255, Math.max(0, c[2])))
  return (r << 16) | (g << 8) | b
}
