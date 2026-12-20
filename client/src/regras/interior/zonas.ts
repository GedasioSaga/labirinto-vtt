import { BIT_DO_LADO, LADOS, OPOSTO, vizinha, type GradeDaSala, type Lado, type PortaDaSala } from './gradeDaSala'
import type { RegionPoint } from '../../types/map'
import type { TamanhoEmCasas } from './modelos'
import { limitarNaFaixa, type Faixa } from '../faixa'

/*
 * AS ZONAS DA SALA GRANDE (18/12/2026): a sala grande sem divisões vira pedaços retangulares, sem criar parede. Serve
 * à Casa inteira (`casaInteira.ts`: sala perto da porta, cozinha, quartos) e ao modelo único na sala grande sem nada
 * que se repita (`zonaCompacta`: o arranjo fica num canto do tamanho ideal e o resto fica livre).
 *
 * A divisão é em faixas, da parede da porta para o fundo (1 a 3), e cada faixa em colunas. Assim toda zona encosta
 * numa parede de verdade: a da frente, a do fundo ou, na faixa do meio (no máximo 2 colunas), uma das paredes do lado.
 * A zona da porta fica centrada nela. A fronteira entre duas zonas é aberta; cada zona ganha uma passagem de 1 casa
 * para a zona de onde se chega a ela (uma árvore a partir da zona da porta). Cada zona vira uma grade própria
 * (`recorteDaGrade`), com as passagens como portas: o arranjo de cada zona liga as portas dela, e a árvore liga tudo à
 * porta da sala. Pura: entra a grade, sai a divisão.
 */

/** Um retângulo de casas na grade da sala: a casa de cima à esquerda, a largura e a altura. */
export interface RetanguloDaZona {
  readonly c: number
  readonly l: number
  readonly cw: number
  readonly ch: number
}

/** Uma passagem entre duas zonas: a casa de cada lado (índice na grade da sala) e o lado de `a` que dá para `b`. */
export interface Passagem {
  readonly a: number
  readonly b: number
  readonly casaA: number
  readonly casaB: number
  readonly lado: Lado
}

/** O que a divisão pede de cada zona: a faixa da casa e o tamanho relativo. */
export interface ZonaPedida {
  readonly onde: 'entrada' | 'frente' | 'fundo'
  readonly peso: number
}

export interface ZonaDividida {
  /** O índice da zona pedida (a ordem do plano). */
  readonly pedida: number
  readonly r: RetanguloDaZona
}

export interface Divisao {
  readonly zonas: readonly ZonaDividida[]
  /** Entre os índices de `zonas`, não de pedidas. */
  readonly passagens: readonly Passagem[]
}

/** A área de cada zona que a divisão procura, em casas (6x6): a sala de 10x10 dá 3 zonas; a de 31x15, até 10. */
export const AREA_DA_ZONA = 36
/** O lado mínimo de uma zona e de uma faixa, em casas (o quarto mínimo das variantes é 4x4). */
const MENOR_LADO = 4
/** A zona com menos casas que isto (a sala em L cortada) sai da divisão. */
const MENOR_AREA = 8
/** A faixa do meio tem no máximo 2 colunas: a do meio de 3 não encostaria em parede nenhuma. */
const COLUNAS_NO_MEIO = 2
/** Mais de 3 faixas, a do meio não encosta em parede. */
const MAIS_FAIXAS = 3
/** Casas a mais na fundura da zona compacta, além da sala ideal do modelo. */
const FOLGA_DA_COMPACTA = 1

/** O lado do quadro em que a porta está: o da casa colada que dá para fora da sala sem parede lisa. */
export function ladoDaPorta(g: GradeDaSala, ancora: number): Lado | undefined {
  return LADOS.find((lado) => {
    const j = vizinha(g, ancora, lado)
    return (j < 0 || g.dentro[j] === 0) && (g.encosto[ancora] & BIT_DO_LADO[lado]) === 0
  })
}

/** A porta principal da sala: a primeira de parede (ou vão) que não é secreta; sem ela, a primeira aberta. */
export function portaPrincipal(g: GradeDaSala): PortaDaSala | undefined {
  const abertas = g.portas.filter((p) => !p.secreta)
  return abertas.find((p) => !p.id.startsWith('aberto:')) ?? abertas[0]
}

/** A caixa das casas de dentro e quantas estão livres. */
function caixaDasCasas(g: GradeDaSala): { c1: number; c2: number; l1: number; l2: number; livres: number } | null {
  let c1 = Number.POSITIVE_INFINITY
  let c2 = -1
  let l1 = Number.POSITIVE_INFINITY
  let l2 = -1
  let livres = 0
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] !== 1) continue
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    c1 = Math.min(c1, c)
    c2 = Math.max(c2, c)
    l1 = Math.min(l1, l)
    l2 = Math.max(l2, l)
    if (g.ocupada[i] === 0) livres += 1
  }
  return c2 < 0 ? null : { c1, c2, l1, l2, livres }
}

/**
 * Os eixos da porta: `u` corre ao longo da parede da porta (largura `W`) e `v` vai da porta para o fundo (fundura
 * `H`). `paraGrade` leva um retângulo em (u, v) à grade.
 */
interface Eixos {
  readonly W: number
  readonly H: number
  /** Onde a porta fica em `u`. */
  readonly uDaPorta: number
  readonly paraGrade: (u0: number, u1: number, v0: number, v1: number) => RetanguloDaZona
}

function eixosDaPorta(g: GradeDaSala, cx: { c1: number; c2: number; l1: number; l2: number }): Eixos {
  const porta = portaPrincipal(g)
  const lado = porta === undefined ? 'sul' : (ladoDaPorta(g, porta.ancora) ?? 'sul')
  const ac = porta === undefined ? (cx.c1 + cx.c2) / 2 : porta.ancora % g.colunas
  const al = porta === undefined ? (cx.l1 + cx.l2) / 2 : Math.floor(porta.ancora / g.colunas)
  const largura = cx.c2 - cx.c1 + 1
  const altura = cx.l2 - cx.l1 + 1
  if (lado === 'norte' || lado === 'sul') {
    return {
      W: largura,
      H: altura,
      uDaPorta: ac - cx.c1,
      paraGrade: (u0, u1, v0, v1) => (lado === 'norte' ? { c: cx.c1 + u0, l: cx.l1 + v0, cw: u1 - u0, ch: v1 - v0 } : { c: cx.c1 + u0, l: cx.l2 + 1 - v1, cw: u1 - u0, ch: v1 - v0 }),
    }
  }
  return {
    W: altura,
    H: largura,
    uDaPorta: al - cx.l1,
    paraGrade: (u0, u1, v0, v1) => (lado === 'oeste' ? { c: cx.c1 + v0, l: cx.l1 + u0, cw: v1 - v0, ch: u1 - u0 } : { c: cx.c2 + 1 - v1, l: cx.l1 + u0, cw: v1 - v0, ch: u1 - u0 }),
  }
}

/** `total` casas em pedaços proporcionais aos pesos, inteiros, cada um com pelo menos `menor` se der. */
function repartir(total: number, pesos: readonly number[], menor: number): number[] {
  if (pesos.length === 0) return []
  const soma = pesos.reduce((a, b) => a + b, 0)
  const brutos = pesos.map((p) => (total * p) / soma)
  const partes = brutos.map((b) => Math.floor(b))
  let sobra = total - partes.reduce((a, b) => a + b, 0)
  const ordem = brutos.map((b, k) => ({ k, resto: b - Math.floor(b) })).sort((x, y) => y.resto - x.resto)
  for (let k = 0; sobra > 0; k = (k + 1) % ordem.length, sobra -= 1) partes[ordem[k].k] += 1
  // O pedaço menor que o mínimo toma do maior, enquanto o maior continuar acima do mínimo.
  for (let k = 0; k < partes.length; k += 1) {
    while (partes[k] < menor) {
      const maior = partes.reduce((m, p, j) => (p > partes[m] ? j : m), 0)
      if (maior === k || partes[maior] <= menor) break
      partes[maior] -= 1
      partes[k] += 1
    }
  }
  return partes
}

/** Quantas colunas em cada faixa para `n` zonas, ou `null` se não couber. A da frente leva a sobra. */
function colunasDasFaixas(n: number, faixas: number, W: number): number[] | null {
  const cols = Array.from({ length: faixas }, (_, b) => Math.floor(n / faixas) + (b < n % faixas ? 1 : 0))
  if (faixas === MAIS_FAIXAS && cols[1] > COLUNAS_NO_MEIO) {
    const sobra = cols[1] - COLUNAS_NO_MEIO
    cols[1] = COLUNAS_NO_MEIO
    cols[0] += Math.ceil(sobra / 2)
    cols[2] += Math.floor(sobra / 2)
  }
  if (cols.some((k) => k < 1 || W / k < MENOR_LADO)) return null
  return cols
}

/** O melhor jeito de pôr `n` zonas em faixas: as zonas mais perto do quadrado. */
function melhorLayout(n: number, W: number, H: number): number[] | null {
  let melhor: number[] | null = null
  let nota = Number.POSITIVE_INFINITY
  for (let faixas = 1; faixas <= MAIS_FAIXAS; faixas += 1) {
    if (faixas > n || H / faixas < MENOR_LADO) continue
    const cols = colunasDasFaixas(n, faixas, W)
    if (cols === null) continue
    const fundura = H / faixas
    const esta = cols.reduce((s, k) => s + k * Math.abs(Math.log(W / k / fundura)), 0)
    if (esta < nota - 1e-9) {
      nota = esta
      melhor = cols
    }
  }
  return melhor
}

/** As zonas de cada faixa: a da porta na frente; as da frente da frente para o fundo, as do fundo ao contrário. */
function zonasNasFaixas(pedidas: readonly ZonaPedida[], cols: readonly number[]): number[][] {
  const faixas: number[][] = cols.map(() => [])
  const entrada = Math.max(0, pedidas.findIndex((z) => z.onde === 'entrada'))
  faixas[0].push(entrada)
  const daFrente = cols.map((_, b) => b)
  const doFundo = [...daFrente].reverse()
  pedidas.forEach((z, k) => {
    if (k === entrada) return
    const ordem = z.onde === 'fundo' ? doFundo : daFrente
    const b = ordem.find((x) => faixas[x].length < cols[x])
    if (b !== undefined) faixas[b].push(k)
  })
  return faixas
}

/** As colunas da faixa da porta: a zona da porta centrada nela, as outras dos lados. Devolve [zona, u0, u1]. */
function colunasDaFrente(zonas: readonly number[], pedidas: readonly ZonaPedida[], e: Eixos): [number, number, number][] {
  const [entrada, ...outras] = zonas
  const larguras = repartir(e.W, zonas.map((k) => pedidas[k].peso), MENOR_LADO)
  let largura = larguras[0]
  let inicio = Math.max(0, Math.min(e.W - largura, Math.round(e.uDaPorta - largura / 2 + 0.5)))
  const esquerda = inicio
  const direita = e.W - inicio - largura
  let nEsq = outras.length === 0 ? 0 : Math.round((outras.length * esquerda) / Math.max(1, esquerda + direita))
  nEsq = Math.min(nEsq, Math.floor(esquerda / MENOR_LADO))
  const nDir = Math.min(outras.length - nEsq, Math.floor(direita / MENOR_LADO))
  // O lado sem zona nenhuma fica com a zona da porta.
  if (nEsq === 0) {
    largura += inicio
    inicio = 0
  }
  if (nDir === 0) largura = e.W - inicio
  const out: [number, number, number][] = []
  const esq = outras.slice(0, nEsq)
  const dir = outras.slice(nEsq, nEsq + nDir)
  let u = 0
  repartir(inicio, esq.map((k) => pedidas[k].peso), MENOR_LADO).forEach((w, j) => {
    out.push([esq[j], u, u + w])
    u += w
  })
  out.push([entrada, inicio, inicio + largura])
  u = inicio + largura
  repartir(e.W - u, dir.map((k) => pedidas[k].peso), MENOR_LADO).forEach((w, j) => {
    out.push([dir[j], u, u + w])
    u += w
  })
  return out
}

/** As casas livres do retângulo (dentro da sala e sem objeto que fica). */
function livresNoRetangulo(g: GradeDaSala, r: RetanguloDaZona): number {
  let n = 0
  for (let l = r.l; l < r.l + r.ch; l += 1) for (let c = r.c; c < r.c + r.cw; c += 1) if (g.dentro[l * g.colunas + c] === 1 && g.ocupada[l * g.colunas + c] === 0) n += 1
  return n
}

const noRetangulo = (r: RetanguloDaZona, c: number, l: number): boolean => c >= r.c && c < r.c + r.cw && l >= r.l && l < r.l + r.ch

/** A casa é de passo dos dois lados da divisa: dentro, livre e sem nada que barre entre elas. */
function passaveis(g: GradeDaSala, i: number, j: number, lado: Lado): boolean {
  return g.dentro[i] === 1 && g.dentro[j] === 1 && g.ocupada[i] === 0 && g.ocupada[j] === 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0
}

/** A passagem entre as zonas `a` e `b` (vizinhas pela divisa), no meio do trecho em comum; `null` se não há. */
export function passagemEntre(g: GradeDaSala, ra: RetanguloDaZona, rb: RetanguloDaZona): { casaA: number; casaB: number; lado: Lado } | null {
  const opcoes: { casaA: number; casaB: number; lado: Lado; meio: number; k: number }[] = []
  const vertical = ra.c + ra.cw === rb.c || rb.c + rb.cw === ra.c
  const horizontal = ra.l + ra.ch === rb.l || rb.l + rb.ch === ra.l
  if (vertical) {
    const lado: Lado = ra.c + ra.cw === rb.c ? 'leste' : 'oeste'
    const ca = lado === 'leste' ? ra.c + ra.cw - 1 : ra.c
    const de = Math.max(ra.l, rb.l)
    const ate = Math.min(ra.l + ra.ch, rb.l + rb.ch)
    for (let l = de; l < ate; l += 1) {
      const i = l * g.colunas + ca
      const j = vizinha(g, i, lado)
      if (j >= 0 && noRetangulo(rb, j % g.colunas, l) && passaveis(g, i, j, lado)) opcoes.push({ casaA: i, casaB: j, lado, meio: (de + ate - 1) / 2, k: l })
    }
  } else if (horizontal) {
    const lado: Lado = ra.l + ra.ch === rb.l ? 'sul' : 'norte'
    const la = lado === 'sul' ? ra.l + ra.ch - 1 : ra.l
    const de = Math.max(ra.c, rb.c)
    const ate = Math.min(ra.c + ra.cw, rb.c + rb.cw)
    for (let c = de; c < ate; c += 1) {
      const i = la * g.colunas + c
      const j = vizinha(g, i, lado)
      if (j >= 0 && noRetangulo(rb, c, Math.floor(j / g.colunas)) && passaveis(g, i, j, lado)) opcoes.push({ casaA: i, casaB: j, lado, meio: (de + ate - 1) / 2, k: c })
    }
  }
  if (opcoes.length === 0) return null
  const melhor = opcoes.reduce((m, o) => (Math.abs(o.k - o.meio) < Math.abs(m.k - m.meio) ? o : m))
  return { casaA: melhor.casaA, casaB: melhor.casaB, lado: melhor.lado }
}

/**
 * A árvore das passagens a partir da zona 0 (a da porta); a zona que não se alcança sai. Cada zona nova entra pela
 * vizinha já ligada com menos passagens: a casa vira um caminho de cômodo em cômodo, não uma estrela em volta da sala
 * (cada par de passagens de uma zona reserva o caminho entre elas, e a sala com 5 passagens ficava sem lugar para móvel).
 */
function ligarZonas(g: GradeDaSala, zonas: readonly ZonaDividida[]): Divisao {
  const pai = new Map<number, Passagem>()
  const grau = zonas.map(() => 0)
  const ja = new Set([0])
  const vizinhas = zonas.map((za, a) => zonas.map((zb, b) => (a === b ? null : passagemEntre(g, za.r, zb.r))))
  for (;;) {
    let melhor: { a: number; b: number } | null = null
    for (const a of ja) {
      for (let b = 0; b < zonas.length; b += 1) {
        if (ja.has(b) || vizinhas[a][b] === null) continue
        if (melhor === null || grau[a] < grau[melhor.a] || (grau[a] === grau[melhor.a] && b < melhor.b)) melhor = { a, b }
      }
    }
    if (melhor === null) break
    const p = vizinhas[melhor.a][melhor.b]
    if (p === null) break
    ja.add(melhor.b)
    grau[melhor.a] += 1
    grau[melhor.b] += 1
    pai.set(melhor.b, { a: melhor.a, b: melhor.b, ...p })
  }
  // Renumera só as alcançadas, na ordem do plano (a da porta primeiro).
  const ficam = zonas.map((_, k) => k).filter((k) => ja.has(k))
  const novo = new Map(ficam.map((k, n) => [k, n]))
  const passagens: Passagem[] = []
  for (const p of pai.values()) passagens.push({ ...p, a: novo.get(p.a) ?? 0, b: novo.get(p.b) ?? 0 })
  return { zonas: ficam.map((k) => zonas[k]), passagens }
}

/**
 * A sala dividida em zonas: até uma por `AREA_DA_ZONA` casas livres e no máximo uma por zona pedida. A zona da porta
 * (`entrada`) vai na faixa da frente, centrada na porta; as `frente` enchem da frente para o fundo, as `fundo` do
 * fundo para a frente. A primeira zona da divisão é sempre a da porta. `null` = a sala não tem casa.
 */
export function dividirEmZonas(g: GradeDaSala, pedidas: readonly ZonaPedida[], areaDaZona = AREA_DA_ZONA): Divisao | null {
  const cx = caixaDasCasas(g)
  if (cx === null || pedidas.length === 0) return null
  const e = eixosDaPorta(g, cx)
  let n = Math.max(1, Math.min(pedidas.length, Math.round(cx.livres / Math.max(1, areaDaZona))))
  let cols = melhorLayout(n, e.W, e.H)
  while (cols === null && n > 1) {
    n -= 1
    cols = melhorLayout(n, e.W, e.H)
  }
  const usadas = pedidas.slice(0, n)
  const porFaixa = zonasNasFaixas(usadas, cols ?? [1])
  const funduras = repartir(e.H, porFaixa.map(() => 1), MENOR_LADO)
  const zonas: ZonaDividida[] = []
  let v = 0
  porFaixa.forEach((daFaixa, b) => {
    const colunas: [number, number, number][] = b === 0 ? colunasDaFrente(daFaixa, usadas, e) : []
    if (b > 0) {
      let u = 0
      repartir(e.W, daFaixa.map((k) => usadas[k].peso), MENOR_LADO).forEach((w, j) => {
        colunas.push([daFaixa[j], u, u + w])
        u += w
      })
    }
    for (const [pedida, u0, u1] of colunas) {
      const r = e.paraGrade(u0, u1, v, v + funduras[b])
      if (livresNoRetangulo(g, r) >= MENOR_AREA) zonas.push({ pedida, r })
    }
    v += funduras[b]
  })
  if (zonas.length === 0) return null
  // A zona onde a porta está é a raiz da árvore das passagens e leva a zona de entrada (a sala em L com a porta no
  // canto de dentro tem a porta longe da faixa da frente: a entrada troca de lugar com a zona da porta).
  const porta = portaPrincipal(g)
  const daPorta = porta === undefined ? -1 : zonas.findIndex((z) => noRetangulo(z.r, porta.ancora % g.colunas, Math.floor(porta.ancora / g.colunas)))
  const raiz = daPorta >= 0 ? daPorta : 0
  const daEntrada = zonas.findIndex((z) => usadas[z.pedida].onde === 'entrada')
  if (daEntrada >= 0 && daEntrada !== raiz) {
    const p = zonas[raiz].pedida
    zonas[raiz] = { pedida: zonas[daEntrada].pedida, r: zonas[raiz].r }
    zonas[daEntrada] = { pedida: p, r: zonas[daEntrada].r }
  }
  const primeira = zonas[raiz]
  zonas.splice(raiz, 1)
  zonas.sort((x, y) => x.pedida - y.pedida)
  return ligarZonas(g, [primeira, ...zonas])
}

/**
 * A zona do modelo único na sala grande sem nada que se repita: o retângulo do tamanho ideal, encostado na parede da
 * porta e centrado nela, ou no fundo, na frente da porta (`noFundo`, para o modelo cuja principal fica longe da
 * porta). No fundo, a zona ganha uma passagem na beira que dá para a porta. `null` = a sala não é maior que a zona.
 */
export function zonaCompacta(g: GradeDaSala, ideal: TamanhoEmCasas, noFundo: boolean): Divisao | null {
  const cx = caixaDasCasas(g)
  if (cx === null) return null
  const e = eixosDaPorta(g, cx)
  const [a, b] = ideal
  // Larga ao longo da parede: o lado maior do ideal corre na parede da porta, se couber.
  const [wz, hz] = Math.max(a, b) <= e.W ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)]
  // Uma casa a mais de fundura: a passagem do fundo e a frente dela tomam uma fileira (o Casal moderno de 8x8, compacto
  // desde que a cama ficou única, perdia o cantinho de trabalho e o guarda-roupa).
  const largura = Math.min(e.W, wz)
  const fundura = Math.min(e.H, hz + FOLGA_DA_COMPACTA)
  if (largura * fundura >= e.W * e.H) return null
  // No canto do lado da porta, quando dá (no fundo, sempre; na parede da porta, se a porta continua dentro da zona): a
  // zona ganha duas paredes de verdade. No meio da parede, ela tinha uma só, e a lareira, o guarda-roupa e a mesa de
  // canto ficavam de fora (a cama ficou única na volta 2 do conselho, 18/12/2026, e o quarto grande passou a compacto).
  const centrada = Math.max(0, Math.min(e.W - largura, Math.round(e.uDaPorta - largura / 2 + 0.5)))
  const noCanto = e.uDaPorta < e.W / 2 ? 0 : e.W - largura
  const v0 = noFundo ? e.H - fundura : 0
  // A zona que chega à parede da porta (v0 = 0, também a do fundo na sala rasa) não ganha passagem: ela se liga pela
  // porta, então a porta fica dentro dela. Sem isso, a Cela do refém na sala de 18x4 ficava sem porta e sem chegada.
  const comAPorta = e.uDaPorta >= noCanto && e.uDaPorta < noCanto + largura
  const u0 = (noFundo && v0 > 0) || comAPorta ? noCanto : centrada
  const r = e.paraGrade(u0, u0 + largura, v0, v0 + fundura)
  if (!noFundo || v0 === 0) return { zonas: [{ pedida: 0, r }], passagens: [] }
  // A passagem: a casa da beira da frente da zona mais perto da porta, e a de fora, do lado da porta.
  const fora = e.paraGrade(u0, u0 + largura, v0 - 1, v0)
  const p = passagemEntre(g, r, fora)
  return { zonas: [{ pedida: 0, r }, { pedida: 1, r: fora }], passagens: p === null ? [] : [{ a: 0, b: 1, ...p }] }
}

/**
 * Quanto de cada divisa entre zonas aceita as costas de um móvel, em % do comprimento dela: 0 a 100, padrão 60 (volta 2
 * do conselho, 18/12/2026: com a divisa inteira de costas, ela virava uma parede de móveis com um vão de 1 casa, e a
 * casa de 13x19 ganhava uma coluna de camas e estantes no meio).
 */
export const COSTAS_NA_DIVISA: Faixa = { minimo: 0, maximo: 100, padrao: 60 }
/** Casas sem encosto de cada lado da passagem, na divisa: 0 a 4, padrão 2 (a passagem fica larga como uma porta). */
export const LIVRE_JUNTO_DA_PASSAGEM: Faixa = { minimo: 0, maximo: 4, padrao: 2 }

/** As opções da divisa entre zonas (`OpcoesDoArranjo.casa`). */
export interface OpcoesDaDivisa {
  /**
   * A divisa com outra zona aceita as costas de um móvel (a cama, o sofá, o balcão viram a divisória da zona), menos
   * perto da passagem. Desligada, a divisa é como a aresta aberta da sala: sem encosto.
   */
  readonly costasNaDivisa?: boolean
  /** Quanto de cada divisa aceita costas, em % (`COSTAS_NA_DIVISA`): as casas mais longe da passagem primeiro. */
  readonly costasAte?: number
  /** Casas sem encosto de cada lado da passagem (`LIVRE_JUNTO_DA_PASSAGEM`). */
  readonly livreJuntoDaPassagem?: number
}

export interface OpcoesDoRecorte extends OpcoesDaDivisa {
  /** As casas que a faixa livre da sala inteira reservou (índices da grade da sala). */
  readonly reservada?: Uint8Array
  /**
   * A divisão inteira (`recortesDasZonas`): com ela, cada divisa conta só o trecho com UMA vizinha e as passagens da
   * linha toda, e as duas zonas escolhem as mesmas casas. Sem ela (a zona compacta, sem vizinha), conta o lado inteiro.
   */
  readonly divisao?: Divisao
}

/** Uma casa da divisa: o índice na zona e a posição ao longo da divisa, na grade da sala (a mesma dos dois lados). */
interface CasaDaDivisa {
  readonly k: number
  readonly ao: number
}

/** Um trecho da divisa: um lado da zona, com uma vizinha só, e as passagens da linha dele (posição ao longo, na sala). */
interface TrechoDaDivisa {
  readonly lado: Lado
  readonly casas: CasaDaDivisa[]
  readonly passagens: readonly number[]
}

/**
 * O encosto da divisa: as casas a `livre` ou menos de uma passagem ficam sem; das outras, as mais longe da passagem (sem
 * passagem, as das pontas) ganham encosto, até `costasAte`% do comprimento do trecho. O trecho é o pedaço com UMA zona
 * vizinha, e a posição e o desempate são da grade da sala: as duas zonas escolhem as mesmas casas e as costas ficam
 * frente a frente (até a volta 3 do conselho, 18/12/2026, a zona contava o lado inteiro, que podia dar para duas
 * vizinhas, e 7% das casas da divisa aceitavam costas de um lado só; prova: o teste 1 de `arranjo.test.ts`).
 */
function encostoNaDivisa(trechos: Iterable<TrechoDaDivisa>, opcoes: OpcoesDaDivisa, encosto: Uint8Array): void {
  const fracao = limitarNaFaixa(opcoes.costasAte ?? COSTAS_NA_DIVISA.padrao, COSTAS_NA_DIVISA) / 100
  const livre = limitarNaFaixa(opcoes.livreJuntoDaPassagem ?? LIVRE_JUNTO_DA_PASSAGEM.padrao, LIVRE_JUNTO_DA_PASSAGEM)
  for (const { lado, casas, passagens: dasPassagens } of trechos) {
    if (casas.length === 0) continue
    const meio = (Math.min(...casas.map((x) => x.ao)) + Math.max(...casas.map((x) => x.ao))) / 2
    const longe = (u: number): number => (dasPassagens.length === 0 ? Math.abs(u - meio) : Math.min(...dasPassagens.map((q) => Math.abs(u - q))))
    const servem = casas.filter((x) => dasPassagens.every((q) => Math.abs(x.ao - q) > livre)).sort((a, b) => longe(b.ao) - longe(a.ao) || a.ao - b.ao)
    for (const x of servem.slice(0, Math.floor(casas.length * fracao))) encosto[x.k] |= BIT_DO_LADO[lado]
  }
}

/** A linha entre duas casas vizinhas, na grade da sala: a de baixo (norte e sul) ou a da direita (leste e oeste). */
function linhaEntre(g: GradeDaSala, i: number, j: number, lado: Lado): number {
  return lado === 'norte' || lado === 'sul' ? Math.max(Math.floor(i / g.colunas), Math.floor(j / g.colunas)) : Math.max(i % g.colunas, j % g.colunas)
}

/**
 * O trecho da divisa da casa `i` (da zona) para a `j` (fora dela): com a divisão, um por lado e por zona vizinha, com as
 * passagens da linha inteira (as de outras zonas também: as duas zonas da divisa veem as mesmas); sem ela, um por lado,
 * com as passagens da zona (`daZona`).
 */
function trechoDa(trechos: Map<string, TrechoDaDivisa>, g: GradeDaSala, divisao: Divisao | undefined, daZona: readonly number[], i: number, j: number, lado: Lado): TrechoDaDivisa {
  const c = j % g.colunas
  const l = Math.floor(j / g.colunas)
  const vizinha = divisao === undefined ? -1 : divisao.zonas.findIndex((z) => c >= z.r.c && c < z.r.c + z.r.cw && l >= z.r.l && l < z.r.l + z.r.ch)
  const chave = `${lado}:${vizinha}`
  const achado = trechos.get(chave)
  if (achado !== undefined) return achado
  const deitada = lado === 'norte' || lado === 'sul'
  const linha = linhaEntre(g, i, j, lado)
  const passagens =
    divisao === undefined
      ? daZona
      : divisao.passagens
          .filter((p) => (p.lado === 'norte' || p.lado === 'sul') === deitada && linhaEntre(g, p.casaA, p.casaB, p.lado) === linha)
          .map((p) => (deitada ? p.casaA % g.colunas : Math.floor(p.casaA / g.colunas)))
  const novo: TrechoDaDivisa = { lado, casas: [], passagens }
  trechos.set(chave, novo)
  return novo
}

/** As portas que uma zona ganha das passagens: a casa dela e o lado que dá para a outra zona. */
export function passagensDaZona(d: Divisao, k: number): { casa: number; lado: Lado; id: string }[] {
  const out: { casa: number; lado: Lado; id: string }[] = []
  for (const p of d.passagens) {
    if (p.a === k) out.push({ casa: p.casaA, lado: p.lado, id: `zona:${p.a}:${p.b}` })
    if (p.b === k) out.push({ casa: p.casaB, lado: OPOSTO[p.lado], id: `zona:${p.a}:${p.b}` })
  }
  return out
}

/**
 * As grades de todas as zonas da divisão, na ordem dela (a Casa inteira e a sala grande repetida). Cada uma conhece as
 * outras zonas e todas as passagens, então a divisa entre duas zonas aceita costas nas mesmas casas dos dois lados.
 */
export function recortesDasZonas(g: GradeDaSala, d: Divisao, opcoes: OpcoesDoRecorte = {}): GradeDaSala[] {
  return d.zonas.map((z, k) => recorteDaGrade(g, z.r, passagensDaZona(d, k), { ...opcoes, divisao: d }))
}

/** O polígono cortado por um semiplano (Sutherland-Hodgman): fica o lado em que `dentro` é verdade. */
function cortarPoligono(pol: readonly RegionPoint[], dentro: (p: RegionPoint) => number): RegionPoint[] {
  const out: RegionPoint[] = []
  for (let k = 0; k < pol.length; k += 1) {
    const a = pol[k]
    const b = pol[(k + 1) % pol.length]
    const da = dentro(a)
    const db = dentro(b)
    if (da >= 0) out.push(a)
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}

/**
 * O contorno da sala cortado nas divisas da zona: a parede torta (`paredeTorta.ts`) só acompanha a parede de
 * verdade. Sem o corte, a peça de costas na divisa andava para a casa da zona vizinha, achando que era a sobra da borda.
 */
function contornoDaZona(g: GradeDaSala, r: RetanguloDaZona, divisa: Record<Lado, boolean>): RegionPoint[] | undefined {
  if (g.poligono === undefined) return undefined
  const x0 = g.quadro.origem.x + r.c * g.lado
  const y0 = g.quadro.origem.y + r.l * g.lado
  const x1 = x0 + r.cw * g.lado
  const y1 = y0 + r.ch * g.lado
  let pol: RegionPoint[] = [...g.poligono]
  if (divisa.oeste) pol = cortarPoligono(pol, (p) => p.x - x0)
  if (divisa.leste) pol = cortarPoligono(pol, (p) => x1 - p.x)
  if (divisa.norte) pol = cortarPoligono(pol, (p) => p.y - y0)
  if (divisa.sul) pol = cortarPoligono(pol, (p) => y1 - p.y)
  return pol.length >= 3 ? pol : undefined
}

/**
 * A grade de uma zona: o recorte da grade da sala, com o quadro deslocado (as peças caem no mesmo lugar do mundo). A
 * divisa com o resto da sala barra o passo (o arranjo da zona não sai dela) e as passagens viram portas abertas, com a
 * frente para dentro da zona. As portas da sala que caem na zona vêm junto.
 */
export function recorteDaGrade(g: GradeDaSala, r: RetanguloDaZona, passagens: readonly { casa: number; lado: Lado; id: string }[], opcoes: OpcoesDoRecorte = {}): GradeDaSala {
  const n = r.cw * r.ch
  const local = (i: number): number => {
    const c = (i % g.colunas) - r.c
    const l = Math.floor(i / g.colunas) - r.l
    return c < 0 || l < 0 || c >= r.cw || l >= r.ch ? -1 : l * r.cw + c
  }
  const dentro = new Uint8Array(n)
  const ocupada = new Uint8Array(n)
  const barra = new Uint8Array(n)
  const encosto = new Uint8Array(n)
  const reservada = new Uint8Array(n)
  const daDivisa = new Uint8Array(n)
  // A posição ao longo do lado, na grade da sala: a coluna no norte e no sul, a linha no leste e no oeste.
  const ao = (i: number, lado: Lado): number => (lado === 'norte' || lado === 'sul' ? i % g.colunas : Math.floor(i / g.colunas))
  const trechos = new Map<string, TrechoDaDivisa>()
  const ondePassa: Record<Lado, number[]> = { norte: [], leste: [], sul: [], oeste: [] }
  for (const p of passagens) ondePassa[p.lado].push(ao(p.casa, p.lado))
  const divisa: Record<Lado, boolean> = { norte: false, leste: false, sul: false, oeste: false }
  for (let l = 0; l < r.ch; l += 1) {
    for (let c = 0; c < r.cw; c += 1) {
      const i = (r.l + l) * g.colunas + (r.c + c)
      const k = l * r.cw + c
      dentro[k] = g.dentro[i]
      ocupada[k] = g.ocupada[i]
      barra[k] = g.barra[i]
      encosto[k] = g.encosto[i]
      reservada[k] = opcoes.reservada?.[i] ?? 0
      daDivisa[k] = g.divisa?.[i] ?? 0
      for (const lado of LADOS) {
        const j = vizinha(g, i, lado)
        // A casa de fora da sala (o canto cortado do L) não é divisa: a vizinha não a contaria, e o trecho mudaria de tamanho.
        if (j < 0 || g.dentro[i] === 0 || g.dentro[j] === 0 || local(j) >= 0) continue
        // A divisa: barra o passo da zona; o encosto, só com a opção (`encostoNaDivisa`), e nunca perto da passagem.
        const bit = BIT_DO_LADO[lado]
        divisa[lado] = true
        barra[k] |= bit
        daDivisa[k] |= bit
        if ((g.encosto[i] & bit) === 0) trechoDa(trechos, g, opcoes.divisao, ondePassa[lado], i, j, lado).casas.push({ k, ao: ao(i, lado) })
      }
    }
  }
  if (opcoes.costasNaDivisa === true) encostoNaDivisa(trechos.values(), opcoes, encosto)
  const portas: PortaDaSala[] = []
  for (const p of g.portas) {
    const ancora = local(p.ancora)
    if (ancora < 0) continue
    const frente = p.frente.map((fila) => fila.map(local).filter((k) => k >= 0)).filter((fila) => fila.length > 0)
    portas.push({ ...p, ancora, frente })
  }
  for (const p of passagens) {
    const ancora = local(p.casa)
    if (ancora < 0) continue
    // A frente da passagem: a casa dela e as de trás, para dentro da zona (a faixa da porta vai de 1 a 3).
    const frente: number[][] = []
    for (let i = p.casa, d = 0; d < 3 && i >= 0 && local(i) >= 0 && g.dentro[i] === 1; i = vizinha(g, i, OPOSTO[p.lado]), d += 1) frente.push([local(i)])
    portas.push({ id: p.id, secreta: false, vao: true, frente, ancora })
  }
  const poligono = contornoDaZona(g, r, divisa)
  return {
    salaId: g.salaId,
    piso: g.piso,
    lado: g.lado,
    colunas: r.cw,
    linhas: r.ch,
    quadro: { ...g.quadro, origem: { x: g.quadro.origem.x + r.c * g.lado, y: g.quadro.origem.y + r.l * g.lado } },
    dentro,
    ocupada,
    barra,
    encosto,
    portas,
    obstaculos: g.obstaculos,
    ...(poligono === undefined ? {} : { poligono }),
    reservada,
    divisa: daDivisa,
    // As paredes ficam as da sala inteira (no mundo): a peça da zona encosta na face delas como na sala.
    ...(g.paredes === undefined ? {} : { paredes: g.paredes }),
  }
}
