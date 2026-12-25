import { asMelhores } from './asMelhores'
import type { ContextoDaTentativa } from './estrategias'
import { comprimentosDe, embaralhar, encosta, lugaresNoLote, medidasDaFila, naoEncheOLote, notaDosPostos, QUINTAL_DO_LADO, somaDasLinhas, temPortaParaOQuintal, type CasaEmFaixas, type Comprimentos } from './faixas'
import { ANEXOS_DE_TRABALHO, type ComodoDoPrograma, type UsoDoComodo } from './programa'
import { comodoDeCirculacao, type ComodoPosto } from './rascunho'
import { NUMEROS_DA_CASA } from './reguaDaCasa'
import type { Ret } from './treemap'

/*
 * A CASA DE SALÃO (24/12/2026, o conselho dos cômodos, item 8): a casa sem corredor. A porta da rua dá no salão, que é o
 * maior cômodo, e os outros abrem para ele: o serviço (a cozinha, a despensa, a adega) numa ponta, os quartos na outra,
 * como na casa de salão da referência (`como-se-divide-uma-casa.md` §2.3). O salão que vai da rua ao fundo tem a porta do
 * quintal em frente à da rua: é a passagem de porta a porta. Quem não alcança o salão abre para o vizinho (a despensa
 * para a cozinha, a câmara de dentro para a do casal).
 *
 * O desenho: o salão na frente, uma coluna de cômodos de cada lado (ou de um só) e uma fila atrás. A coluna vai até o
 * fundo da casa ou para na fila, que então passa por trás dela. No moderno, onde ninguém passa por um quarto e o banheiro
 * não abre para a sala, um hall de 3x3 no meio da fila de trás leva aos quartos dos lados e ao banheiro atrás dele.
 *
 * A casa do mercador (24/12/2026, item 16) é a mesma casa com a ala da loja na coluna da direita, da rua ao fundo: a loja,
 * onde a porta da rua dá, o depósito colado atrás dela, e a porta da loja para o salão.
 */

/** Onde ficam os cômodos em volta do salão. */
interface FormaDoSalao {
  readonly esquerda: boolean
  readonly direita: boolean
  readonly fundo: boolean
  /** O serviço na coluna da esquerda (senão, na fila de trás ou na da direita). */
  readonly servicoDeLado: boolean
}

/** Seis casas: uma por candidata da estratégia (o espelho vira a esquerda na direita). */
const FORMAS: readonly FormaDoSalao[] = [
  { esquerda: true, direita: true, fundo: false, servicoDeLado: true },
  { esquerda: true, direita: false, fundo: true, servicoDeLado: true },
  { esquerda: false, direita: false, fundo: true, servicoDeLado: false },
  { esquerda: true, direita: true, fundo: true, servicoDeLado: true },
  { esquerda: true, direita: false, fundo: true, servicoDeLado: false },
  { esquerda: true, direita: true, fundo: true, servicoDeLado: false },
]
/** Com loja, a coluna da direita é dela. */
const FORMAS_COM_LOJA = FORMAS.filter((f) => !f.direita)
const DA_ALA_DA_LOJA: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['loja', 'deposito', 'armazem'])
/** A largura das colunas e a fundura da fila de trás. */
const LADOS = [3, 4, 5, 6, 7] as const
const SALAO_DE = 4
const SALAO_ATE = 12
/** O hall do meio da fila de trás, no moderno, e quanto o banheiro tem de fundo atrás dele. */
const HALL_DE_DENTRO = 3
const BANHO_ATRAS = [2, 3, 4] as const
const SORTEIOS = 30
const MEDIDAS_POR_SORTEIO = 8
const PESO_DO_QUINTAL = 1.2
const SORTE_DA_MEDIDA = 0.5
/** O salão da rua ao fundo, com o quintal atrás: a passagem de porta a porta vale este tanto de nota. */
const PREMIO_DA_PASSAGEM = 0.35
/** O salão bom fica entre 1:1 e isto; daí em diante perde nota. */
const SALAO_COMPRIDO = 1.6

/** O quarto com janela para a rua perde nota: o lugar dele é o fundo. */
const PESO_DO_QUARTO_NA_RUA = 0.25
const quartosNaRua = (postos: readonly ComodoPosto[]): number => postos.filter((p) => p.comodo.uso === 'quarto' && p.partes[0].y === 0).length

/** Fora da casa pobre, o maior quarto tem pelo menos esta parte do ideal da riqueza: na rica pequena ele saía do tamanho do da pobre. */
const QUARTO_NO_IDEAL = 0.85
const areaDo = (p: ComodoPosto): number => p.partes[0].w * p.partes[0].h
function quartoPequeno(postos: readonly ComodoPosto[]): boolean {
  const quartos = postos.filter((p) => p.comodo.uso === 'quarto')
  return quartos.length > 0 && !quartos.some((p) => areaDo(p) >= p.comodo.ideal * QUARTO_NO_IDEAL)
}

interface Filas {
  /** Da rua para o fundo. */
  readonly esquerda: readonly ComodoDoPrograma[]
  readonly direita: readonly ComodoDoPrograma[]
  /** Da esquerda para a direita, o hall de dentro inclusive. */
  readonly fundo: readonly ComodoDoPrograma[]
  readonly esquerdaAteOFundo: boolean
  readonly direitaAteOFundo: boolean
}

/** Reparte uma fila em duas: os primeiros `n` e o resto. */
const partir = <T>(xs: readonly T[], n: number): [T[], T[]] => [xs.slice(0, n), xs.slice(n)]

/** Sorteia quem fica em cada lado do salão. */
function sortearFilas(outros: readonly ComodoDoPrograma[], hall: ComodoDoPrograma | null, forma: FormaDoSalao, sorte: () => number): Filas {
  const de = (...usos: UsoDoComodo[]): ComodoDoPrograma[] => outros.filter((c) => usos.includes(c.uso))
  const anexos = outros.filter((c) => ANEXOS_DE_TRABALHO.has(c.uso))
  // A cozinha no meio da comida guardada: as duas encostam nela.
  const guardada = embaralhar(de('despensa', 'adega', 'porao'), sorte)
  // A oficina vem na frente, na parede da rua, colada na cozinha (24/12/2026): atrás dela, ela só dava no quintal.
  const oficina = de('oficina')
  const [antes, depois] = partir(guardada, sorte() < 0.5 || oficina.length > 0 ? 0 : 1)
  const servico = [...oficina, ...antes, ...de('cozinha'), ...depois, ...anexos.filter((c) => c.uso !== 'oficina')]
  const mesa = de('jantar')
  // O banho do lado do quarto do casal, que é quem abre para ele.
  const quartos = embaralhar(de('quarto'), sorte).sort((a, b) => Number(b.variante.startsWith('casal')) - Number(a.variante.startsWith('casal')))
  const privados = [...quartos.slice(0, 1), ...(hall === null ? de('banheiro') : []), ...quartos.slice(1)]
  const usados = new Set([...servico, ...mesa, ...privados, ...de('banheiro')])
  const resto = embaralhar(outros.filter((c) => !usados.has(c)), sorte)
  const daMesa = [...mesa, ...resto]
  const esquerdaAteOFundo = !forma.fundo || sorte() < 0.5
  const direitaAteOFundo = !forma.fundo || sorte() < 0.5
  const comHall = (fila: readonly ComodoDoPrograma[]): ComodoDoPrograma[] => {
    if (hall === null) return [...fila]
    // O hall entre dois quartos.
    const onde = fila.findIndex((c) => c.uso === 'quarto')
    return onde < 0 ? [...fila, hall] : [...fila.slice(0, onde + 1), hall, ...fila.slice(onde + 1)]
  }
  if (!forma.fundo) return { esquerda: [...daMesa.slice(1), ...servico], direita: [...daMesa.slice(0, 1), ...[...privados].reverse()], fundo: [], esquerdaAteOFundo, direitaAteOFundo }
  if (!forma.esquerda) {
    const fila = [...daMesa, ...servico, ...privados]
    return { esquerda: [], direita: [], fundo: comHall(fila), esquerdaAteOFundo, direitaAteOFundo }
  }
  if (!forma.direita) {
    return forma.servicoDeLado
      ? { esquerda: [...daMesa, ...servico], direita: [], fundo: comHall(privados), esquerdaAteOFundo, direitaAteOFundo }
      : { esquerda: [...daMesa, ...privados.slice(1)], direita: [], fundo: comHall([...privados.slice(0, 1), ...servico]), esquerdaAteOFundo, direitaAteOFundo }
  }
  const [aoLado, atras] = partir(privados, Math.floor(sorte() * Math.max(1, privados.length)))
  return forma.servicoDeLado
    ? { esquerda: servico, direita: [...daMesa, ...aoLado], fundo: comHall(atras), esquerdaAteOFundo, direitaAteOFundo }
    : { esquerda: [...daMesa, ...aoLado], direita: anexos.length > 0 ? anexos : atras.splice(0, 1), fundo: comHall([...servico.filter((c) => !anexos.includes(c)), ...atras]), esquerdaAteOFundo, direitaAteOFundo }
}

/** A coluna da direita é a da loja, com o depósito atrás dela: na mesma coluna ou na ponta da fila do fundo. */
function comAAlaDaLoja(filas: Filas, daLoja: readonly ComodoDoPrograma[], sorte: () => number): Filas {
  if (sorte() < 0.5) return { ...filas, direita: daLoja, direitaAteOFundo: true }
  return { ...filas, direita: daLoja.slice(0, 1), fundo: [...filas.fundo, ...daLoja.slice(1)], direitaAteOFundo: false }
}

interface Medida {
  readonly a: number
  readonly b: number
  readonly f: number
  readonly ws: number
  readonly hs: number
  readonly nota: number
}

/** As `MEDIDAS_POR_SORTEIO` melhores medidas em que o salão, as colunas e a fila de trás fecham, a melhor primeiro. */
function medidas(ctx: ContextoDaTentativa, sala: ComodoDoPrograma, filas: Filas, hall: ComodoDoPrograma | null, comQuintal: boolean, comp: Comprimentos): readonly Medida[] {
  const { W, H, sorte } = ctx
  const saida = asMelhores<Medida>(MEDIDAS_POR_SORTEIO)
  const cabeNoLote = (n: number, lote: number): boolean => n === lote || (comQuintal && lote - n >= QUINTAL_DO_LADO)
  const larguras = (fila: readonly ComodoDoPrograma[]): readonly number[] => (fila.length === 0 ? [0] : LADOS)
  const doFundo = filas.fundo.filter((c) => c !== hall)
  const larguraDoHall = hall === null || !filas.fundo.includes(hall) ? 0 : HALL_DE_DENTRO
  const somas = (fila: readonly ComodoDoPrograma[]): ((t: number) => readonly [number, number] | null) => {
    const linhas = fila.map(comp.doComodo)
    const feitas = Array.from({ length: LADOS[LADOS.length - 1] + 1 }, (_, t): readonly [number, number] | null => (t === 0 ? [0, 0] : t < LADOS[0] ? null : somaDasLinhas(linhas, t)))
    return (t) => feitas[t]
  }
  const [deE, deD, deF] = [somas(filas.esquerda), somas(filas.direita), somas(doFundo)]
  const dentro = (s: readonly [number, number] | null, L: number): boolean => s !== null && s[0] <= L && L <= s[1]
  for (let hs = SALAO_DE; hs <= Math.min(SALAO_ATE, H); hs += 1) {
    const daSala = comp(sala, hs)
    if (daSala === null) continue
    for (const f of larguras(filas.fundo)) {
      const h = hs + f
      if (h > H || !cabeNoLote(h, H) || (larguraDoHall > 0 && !BANHO_ATRAS.some((n) => n + HALL_DE_DENTRO === f))) continue
      for (const a of larguras(filas.esquerda)) {
        if (a > 0 && !dentro(deE(a), filas.esquerdaAteOFundo ? h : hs)) continue
        for (const b of larguras(filas.direita)) {
          if (b > 0 && !dentro(deD(b), filas.direitaAteOFundo ? h : hs)) continue
          for (let ws = Math.max(SALAO_DE, daSala[0]); ws <= Math.min(SALAO_ATE, daSala[1]); ws += 1) {
            const w = a + ws + b
            if (w > W || !cabeNoLote(w, W) || w * h < (ctx.casaMinima ?? 0)) continue
            const daFila = ws + (filas.esquerdaAteOFundo ? 0 : a) + (filas.direitaAteOFundo ? 0 : b) - larguraDoHall
            if (f > 0 && !dentro(deF(f), daFila)) continue
            const comprido = Math.max(ws, hs) / Math.min(ws, hs)
            const passagem = f === 0 && h < H ? PREMIO_DA_PASSAGEM : 0
            const nota = (1 - (w * h) / (W * H)) * PESO_DO_QUINTAL + Math.max(0, comprido - SALAO_COMPRIDO) - passagem + sorte() * SORTE_DA_MEDIDA
            if (saida.serve(nota)) saida.por(nota, { a, b, f, ws, hs, nota })
          }
        }
      }
    }
  }
  return saida.lista
}

/** Os cômodos no quadro da casa; `null` = uma fila não reparte. */
function porEmVolta(sala: ComodoDoPrograma, banho: ComodoDoPrograma | null, hall: ComodoDoPrograma | null, filas: Filas, m: Medida, comp: Comprimentos): ComodoPosto[] | null {
  const h = m.hs + m.f
  const postos: ComodoPosto[] = [{ comodo: sala, partes: [{ x: m.a, y: 0, w: m.ws, h: m.hs }] }]
  const coluna = (fila: readonly ComodoDoPrograma[], x: number, largura: number, altura: number): boolean => {
    const ls = medidasDaFila(fila, largura, altura, comp)
    if (ls === null) return false
    let y = 0
    fila.forEach((c, i) => {
      postos.push({ comodo: c, partes: [{ x, y, w: largura, h: ls[i] }] })
      y += ls[i]
    })
    return true
  }
  if (m.a > 0 && !coluna(filas.esquerda, 0, m.a, filas.esquerdaAteOFundo ? h : m.hs)) return null
  if (m.b > 0 && !coluna(filas.direita, m.a + m.ws, m.b, filas.direitaAteOFundo ? h : m.hs)) return null
  if (m.f === 0) return postos
  const de = filas.esquerdaAteOFundo ? m.a : 0
  const ate = m.a + m.ws + (filas.direitaAteOFundo ? 0 : m.b)
  const soltos = filas.fundo.filter((c) => c !== hall)
  const ls = medidasDaFila(soltos, m.f, ate - de - (soltos.length < filas.fundo.length ? HALL_DE_DENTRO : 0), comp)
  if (ls === null) return null
  let x = de
  let n = 0
  for (const c of filas.fundo) {
    if (c === hall && banho !== null) {
      postos.push({ comodo: c, partes: [{ x, y: m.hs, w: HALL_DE_DENTRO, h: HALL_DE_DENTRO }] })
      postos.push({ comodo: banho, partes: [{ x, y: m.hs + HALL_DE_DENTRO, w: HALL_DE_DENTRO, h: m.f - HALL_DE_DENTRO }] })
      x += HALL_DE_DENTRO
      continue
    }
    postos.push({ comodo: c, partes: [{ x, y: m.hs, w: ls[n], h: m.f }] })
    x += ls[n]
    n += 1
  }
  return postos
}

/** Quantos cômodos não têm a parede de uma porta com quem os pode receber: a planta com um só já não fecha. */
function semQuemOsReceba(postos: readonly ComodoPosto[], porta: number, recebe: (de: UsoDoComodo, para: UsoDoComodo) => boolean): number {
  const chega = new Set<number>([0])
  for (const k of chega) postos.forEach((p, i) => {
    if (!chega.has(i) && recebe(postos[k].comodo.uso, p.comodo.uso) && encosta(postos[k].partes[0], p.partes[0]) >= porta) chega.add(i)
  })
  return postos.length - chega.size
}

/** Quantos quartos teriam a porta colada à da rua (a regra 7 da régua): ela sai no meio da parede com o salão. */
function quartosNaEntrada(postos: readonly ComodoPosto[], salao: Ret, daRua: number): number {
  return postos.filter((p) => {
    const [q] = p.partes
    if (p.comodo.uso !== 'quarto' || q.y >= salao.h) return false
    const deLado = q.x < salao.x ? daRua - salao.x : salao.x + salao.w - 1 - daRua
    return deLado + 1 + q.y + (q.h >> 1) < NUMEROS_DA_CASA.quartoLongeDaRua
  }).length
}

/** Uma casa de salão sorteada, na forma do contexto (ausente = qualquer uma); `null` = nenhum dos sorteios fechou. */
export function casaDeSalao(ctx: ContextoDaTentativa, comQuintal: boolean, porta: number): CasaEmFaixas | null {
  const { opcoes: o, sorte } = ctx
  const sala = ctx.comodos.find((c) => c.uso === 'salaDeEstar')
  if (sala === undefined) return null
  // A casa com loja recebe o freguês na loja, e não no salão; a mercadoria fica atrás dela.
  const loja = ctx.comodos.find((c) => c.uso === 'loja')
  const daLoja = loja === undefined ? [] : [loja, ...ctx.comodos.filter((c) => c !== loja && DA_ALA_DA_LOJA.has(c.uso))]
  const comp = comprimentosDe(ctx.comodos, o, porta)
  const { tabela } = o.hierarquiaDeAcesso
  const banho = ctx.comodos.find((c) => c.uso === 'banheiro') ?? null
  // Onde ninguém passa por um quarto (o moderno), o banheiro precisa do hall de dentro.
  const hallDeDentro = tabela?.quarto?.includes('quarto') === true || banho === null ? null : { ...comodoDeCirculacao('hall', o, 0), teto: HALL_DE_DENTRO * HALL_DE_DENTRO }
  if (naoEncheOLote(ctx, () => hallDeDentro?.teto ?? 0)) return null
  const formas = (loja === undefined ? FORMAS : FORMAS_COM_LOJA).filter((f) => hallDeDentro === null || f.fundo)
  const outros = ctx.comodos.filter((c) => c !== sala && c.uso !== 'hall' && !daLoja.includes(c))
  const recebe = (de: UsoDoComodo, para: UsoDoComodo): boolean => tabela?.[para]?.includes(de) === true && !(ctx.quartoPorQuarto === false && de === 'quarto' && para === 'quarto')
  let melhor: { casa: CasaEmFaixas; nota: number } | null = null
  for (let n = 0; n < SORTEIOS; n += 1) {
    const forma = formas[ctx.forma === undefined ? Math.floor(sorte() * formas.length) : ctx.forma % formas.length]
    const doSalao = sortearFilas(outros, hallDeDentro, forma, sorte)
    const filas = loja === undefined ? doSalao : comAAlaDaLoja(doSalao, daLoja, sorte)
    for (const m of medidas(ctx, sala, filas, hallDeDentro, comQuintal, comp)) {
      const w = m.a + m.ws + m.b
      const h = m.hs + m.f
      const lugares = lugaresNoLote(ctx, w, h, comQuintal).filter((x0) => {
        const naPorta = (coluna: number): boolean => ctx.noVao?.has(x0 + coluna) === true
        const daRua = ctx.ex - x0
        const [de, ate] = loja === undefined ? [m.a, m.a + m.ws] : [m.a + m.ws, w]
        return daRua >= de && daRua < ate && ![0, m.a, m.a + m.ws, w].some(naPorta)
      })
      const postos = lugares.length === 0 ? null : porEmVolta(sala, banho, hallDeDentro, filas, m, comp)
      // O salão é o maior cômodo da casa.
      if (postos === null || (ctx.padrao !== 'pobre' && quartoPequeno(postos)) || postos.some((p) => p.comodo !== loja && areaDo(p) > m.ws * m.hs) || semQuemOsReceba(postos, porta, recebe) > 0) continue
      const pertoDaRua = (x0: number): number => loja !== undefined ? 0 : quartosNaEntrada(postos, { x: m.a, y: 0, w: m.ws, h: m.hs }, ctx.ex - x0)
      const [{ x, perto }] = embaralhar(lugares, sorte).map((x0) => ({ x: x0, perto: pertoDaRua(x0) })).sort((p, q) => p.perto - q.perto)
      const casa: Ret = { x, y: 0, w, h }
      if (!temPortaParaOQuintal(casa, ctx, postos, porta, (c) => c === sala)) continue
      const nota = notaDosPostos(postos, [], w * h, o, ctx.salaDoQuarto)
      if (nota === null) continue
      const total = nota + m.nota + quartosNaRua(postos) * PESO_DO_QUARTO_NA_RUA + perto
      if ((melhor === null || total < melhor.nota) && ctx.repetida?.(casa, postos) !== true) melhor = { nota: total, casa: { casa, postos, passagens: [] } }
    }
  }
  return melhor?.casa ?? null
}
