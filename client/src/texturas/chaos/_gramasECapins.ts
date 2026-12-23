/**
 * O CAPIM DE LÂMINAS, para a família Gramas e capins de chão (22/12/2026): a grama de lâminas, o capim de outono, a
 * grama gasta e o capim da grama com folhas são o mesmo desenho com outro plantio e outra cor. Aqui moram o plantio (as
 * mechas, o rumo e quem fica por cima de quem) e a pintura de um ponto; cada textura diz as cores, o tamanho, o chão que
 * aparece no vão e as plantas de folha larga que nascem entre as mechas.
 *
 * O ladrilho tem 8 casas e é um TORO: a lâmina que passa da borda entra do outro lado, numa cópia dela.
 */
import { empacotar, fbm, hash, limitar01, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { espalhar, naVolta } from '../espalhar'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import type { DefinicaoDeTextura } from '../embutidas'

/** Lado do ladrilho em casas. */
export const CASAS = 8
/** Um texel do ladrilho de 1024, em casas: a medida da borda macia. */
export const TEXEL = CASAS / 1024

/** As cores de uma lâmina, do pé à ponta. */
export interface TonsDaLamina {
  readonly pe: Rgb
  readonly meio: Rgb
  readonly ponta: Rgb
}

export const tons = (pe: string, meio: string, ponta: string): TonsDaLamina => ({ pe: rgb(pe), meio: rgb(meio), ponta: rgb(ponta) })

export interface Lamina {
  /** O pé, em casas. */
  readonly x: number
  readonly y: number
  /** Para onde ela sai do pé, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  /** Metade da largura no bojo, em casas. */
  readonly meiaLargura: number
  /** Quanto a ponta foge da reta, em comprimentos da lâmina (o sinal diz para que lado). */
  readonly curva: number
  /** Quanto a lâmina inteira clareia: 0,05 = 5%. */
  readonly luz: number
  readonly tons: TonsDaLamina
  /** Só na estampa (`pintarEstampa`): as folhas da mesma planta, seguidas na lista, fazem uma silhueta só. */
  readonly planta?: number
  /** É folha larga, e não capim (`luzDaFolha`): quanto ela cobre o que está embaixo, de 0 a 1. */
  readonly folha?: number
}

/** Como as lâminas pousam: a borda e a sombra curta de uma na outra. */
export interface Acabamento {
  /** Quanto a borda da lâmina amacia, em casas. */
  readonly macio: number
  /**
   * Em que parte do comprimento o pé aparece aos poucos. No meio do redemoinho as raízes ficam à mostra, e com o pé firme
   * elas faziam uma fileira de dentes, como zíper.
   */
  readonly raiz: number
  /** Para onde a sombra cai, em casas. */
  readonly sombraX: number
  readonly sombraY: number
  /** Quanto ela puxa a lâmina de baixo para a cor `sombra`. */
  readonly forca: number
  /** Um tom fundo da mesma família: escurecer a cor puxava a ponta para o bege. */
  readonly sombra: Rgb
}

/** Campos de cada lâmina na tabela: pé (x, y), rumo (cos, sen), comprimento, meia largura, curva, luz, as três cores, a planta e a folha. */
const CAMPOS = 19
/** A luz, de cima à esquerda. */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61
/** Quanto as duas metades da lâmina dobrada se separam, em luz. */
const DOBRA = 0.028
/** A mesma dobra na folha larga, e quanto a nervura do meio dela clareia e a beira escurece, em luz. */
const DOBRA_DA_FOLHA = 0.07
const NERVURA = 0.11
const BEIRA_DA_FOLHA = 0.08
/** A borda da folha larga, em casas: um texel e meio, para a silhueta ser firme no meio do capim macio. */
const MACIO_DA_FOLHA = TEXEL * 1.5
/** Quantas vezes a sombra da folha larga é mais forte que a do capim: ela fica um dedo acima dele. */
const SOMBRA_DA_FOLHA = 1.5
/** Meia passagem da sombra, em casas: ela não tem beira dura. */
const PASSAGEM_DA_SOMBRA = 0.02
/** Folga da busca em volta da lâmina, em casas: a borda macia e a barriga da curva. */
const FOLGA = 0.012
/** A lâmina entra na busca em quatro trechos: uma caixa só, na diagonal, enchia o dobro das células. */
const TRECHOS = 4

/** A tabela das lâminas e, para cada célula da grade, quais chegam nela, da de cima para a de baixo. */
export interface Canteiro {
  readonly grade: number
  readonly dados: Float64Array
  readonly inicio: Int32Array
  readonly lista: Int32Array
}

/** Põe as lâminas (da de cima para a de baixo) na tabela. `grade`: células de busca por lado do ladrilho. */
export function canteiro(laminas: readonly Lamina[], grade: number, acabamento: Pick<Acabamento, 'macio' | 'sombraX' | 'sombraY'>): Canteiro {
  const dados: number[] = []
  const baldes: number[][] = Array.from({ length: grade * grade }, () => [])
  const porCasa = grade / CASAS
  let copias = 0
  for (const l of laminas) {
    const co = Math.cos(l.rumo)
    const si = Math.sin(l.rumo)
    const folga = l.meiaLargura + acabamento.macio / 2 + PASSAGEM_DA_SOMBRA + FOLGA + Math.abs(l.curva) * l.comprimento * 0.02
    // Uma cópia por volta do toro em que a lâmina pisa: a pintura não precisa procurar o lado mais curto.
    const copiaDe = new Map<string, number>()
    const naCelula = (cx: number, cy: number): void => {
      const vx = Math.floor(cx / grade)
      const vy = Math.floor(cy / grade)
      const chave = `${vx}|${vy}`
      let k = copiaDe.get(chave)
      if (k === undefined) {
        k = copias
        copias += 1
        copiaDe.set(chave, k)
        dados.push(l.x - vx * CASAS, l.y - vy * CASAS, co, si, l.comprimento, l.meiaLargura, l.curva, l.luz, ...l.tons.pe, ...l.tons.meio, ...l.tons.ponta, l.planta ?? 0, l.folha ?? 0)
      }
      const balde = baldes[(cy - vy * grade) * grade + (cx - vx * grade)]
      if (balde[balde.length - 1] !== k) balde.push(k)
    }
    const ponto = (t: number): readonly [number, number] => {
      const lado = l.curva * l.comprimento * t * t
      return [l.x + co * t * l.comprimento - si * lado, l.y + si * t * l.comprimento + co * lado]
    }
    const visitadas = new Set<number>()
    for (let q = 0; q < TRECHOS; q += 1) {
      const [ax, ay] = ponto(q / TRECHOS)
      const [bx, by] = ponto((q + 1) / TRECHOS)
      const x0 = Math.floor((Math.min(ax, bx) - folga) * porCasa)
      const x1 = Math.floor((Math.max(ax, bx) + folga + acabamento.sombraX) * porCasa)
      const y0 = Math.floor((Math.min(ay, by) - folga) * porCasa)
      const y1 = Math.floor((Math.max(ay, by) + folga + acabamento.sombraY) * porCasa)
      for (let cy = y0; cy <= y1; cy += 1) {
        for (let cx = x0; cx <= x1; cx += 1) {
          const chave = (cy + grade * 4) * grade * 16 + cx + grade * 4
          if (visitadas.has(chave)) continue
          visitadas.add(chave)
          naCelula(cx, cy)
        }
      }
    }
  }
  const inicio = new Int32Array(grade * grade + 1)
  baldes.forEach((b, i) => {
    inicio[i + 1] = inicio[i] + b.length
  })
  return { grade, dados: Float64Array.from(dados), inicio, lista: Int32Array.from(baldes.flat()) }
}

/** O que a pintura de um ponto deixa: R, G e B já somados, a parte do chão que ainda aparece e a sombra que cai nele. */
const COBERTA = new Float64Array(5)
/** O que `medir` acha: a distância com sinal à borda, a fração do comprimento e o lado (em meias larguras, com sinal). */
const MEDIDA = new Float64Array(3)

/** A distância do ponto (dx, dy, a partir do pé) à lâmina que começa em `o` na tabela. */
function medir(d: Float64Array, o: number, dx: number, dy: number): void {
  const co = d[o + 2]
  const si = d[o + 3]
  const L = d[o + 4]
  const curva = d[o + 6]
  const u = dx * co + dy * si
  const t = u <= 0 ? 0 : u >= L ? 1 : u / L
  const e = -dx * si + dy * co - curva * L * t * t
  // Bojo perto do pé e ponta fina.
  const s = t + 0.5 * t * (1 - t)
  const w = d[o + 5] * 4 * s * (1 - s)
  const fora = u < 0 ? -u : u > L ? u - L : 0
  MEDIDA[0] = fora > 0 ? Math.sqrt(fora * fora + e * e) : (Math.abs(e) - w) / Math.sqrt(1 + 4 * curva * curva * t * t)
  MEDIDA[1] = t
  MEDIDA[2] = e / (w || 1e-9)
}

/**
 * A luz de um ponto da folha larga, a partir de 0. No capim a dobra é um degradê; aqui são dois planos, com a nervura clara
 * no meio e a beira um tom mais funda: é o que faz dela uma folha, e não uma mancha da cor de uma folha.
 * `lado`: de -1 a 1, de uma beira à outra. `t`: do pé à ponta. `daLuz`: quanto o lado positivo olha para a luz.
 */
function luzDaFolha(lado: number, t: number, daLuz: number): number {
  const longe = Math.abs(lado)
  const plano = Math.max(-1, Math.min(1, lado * 3)) * daLuz * DOBRA_DA_FOLHA
  return plano + NERVURA * passoSuave(0.3, 0.1, longe) * passoSuave(1, 0.6, t) - BEIRA_DA_FOLHA * passoSuave(0.6, 1, longe)
}

/** Pinta o ponto (em casas, dentro do ladrilho): as lâminas de cima para baixo, cada uma cobrindo o que sobra. Deixa em `COBERTA`. */
function pintarPonto(c: Canteiro, a: Acabamento, x: number, y: number): void {
  const { dados, inicio, lista, grade } = c
  const { macio, sombraX, sombraY, forca, raiz } = a
  const [sr, sg, sb] = a.sombra
  const celula = Math.min(grade - 1, Math.floor((y / CASAS) * grade)) * grade + Math.min(grade - 1, Math.floor((x / CASAS) * grade))
  let resta = 1
  let sombra = 0
  let r = 0
  let g = 0
  let b = 0
  for (let i = inicio[celula]; i < inicio[celula + 1]; i += 1) {
    const o = lista[i] * CAMPOS
    const dx = x - dados[o]
    const dy = y - dados[o + 1]
    medir(dados, o, dx, dy)
    const folha = dados[o + 18]
    let cobre = limitar01(0.5 - MEDIDA[0] / (folha > 0 ? MACIO_DA_FOLHA : macio))
    if (cobre > 0) {
      const t = MEDIDA[1]
      if (folha > 0) cobre *= folha
      else if (t < raiz) cobre *= passoSuave(0, raiz, t)
      // Três tons do pé à ponta, em passagem larga: o pé fica no escuro da mecha.
      const de = t < 0.5 ? o + 8 : o + 11
      const k = t < 0.5 ? passoSuave(0.08, 0.5, t) : passoSuave(0.5, 1, t)
      const cr = dados[de] + (dados[de + 3] - dados[de]) * k
      const cg = dados[de + 1] + (dados[de + 4] - dados[de + 1]) * k
      const cb = dados[de + 2] + (dados[de + 5] - dados[de + 2]) * k
      // A lâmina dobrada: a metade que olha para a luz clareia um nada, a outra escurece.
      const daLuz = -dados[o + 3] * LUZ_X + dados[o + 2] * LUZ_Y
      const dobra = folha > 0 ? luzDaFolha(MEDIDA[2], t, daLuz) : Math.max(-1, Math.min(1, MEDIDA[2] * 1.6)) * daLuz * DOBRA
      const f = (1 + dados[o + 7] + dobra) * resta * cobre
      r += (cr + (sr - cr) * sombra) * f
      g += (cg + (sg - cg) * sombra) * f
      b += (cb + (sb - cb) * sombra) * f
      resta *= 1 - cobre
      if (resta < 0.02) break
    }
    const daSombra = folha > 0 ? Math.min(1, forca * SOMBRA_DA_FOLHA) : forca
    if (sombra >= daSombra) continue
    medir(dados, o, dx - sombraX, dy - sombraY)
    // Só a sombra mais forte vale: somadas, as das mechas de cima faziam riscos escuros.
    sombra = Math.max(sombra, daSombra * passoSuave(PASSAGEM_DA_SOMBRA, -PASSAGEM_DA_SOMBRA, MEDIDA[0]))
  }
  COBERTA[0] = r
  COBERTA[1] = g
  COBERTA[2] = b
  COBERTA[3] = resta
  COBERTA[4] = sombra
}

/** A cor do ponto da estampa, de R a B: quem chama põe a do chão, e `pintarEstampa` pinta por cima. */
export const ESTAMPADA = new Float64Array(3)

/**
 * Pinta no ponto as silhuetas (a lista vai da de baixo para a de cima). A cor é a do `pe` e a força é a `luz` da folha: a
 * planta inteira conta uma vez só, senão o miolo, onde as folhas dela se cruzam, saía mais forte.
 */
export function pintarEstampa(c: Canteiro, macio: number, x: number, y: number): void {
  const { dados, inicio, lista, grade } = c
  const celula = Math.min(grade - 1, Math.floor((y / CASAS) * grade)) * grade + Math.min(grade - 1, Math.floor((x / CASAS) * grade))
  const fim = inicio[celula + 1]
  let cobre = 0
  for (let i = inicio[celula]; i < fim; i += 1) {
    const o = lista[i] * CAMPOS
    if (cobre < 1) {
      medir(dados, o, x - dados[o], y - dados[o + 1])
      cobre = Math.max(cobre, limitar01(0.5 - MEDIDA[0] / macio))
    }
    if (i + 1 < fim && dados[lista[i + 1] * CAMPOS + 17] === dados[o + 17]) continue
    if (cobre > 0) {
      const k = cobre * dados[o + 7]
      for (let q = 0; q < 3; q += 1) ESTAMPADA[q] += (dados[o + 8 + q] - ESTAMPADA[q]) * k
    }
    cobre = 0
  }
}

/** Um tufo do plantio: onde caiu e os sorteios dele. */
export interface Tufo {
  /** No ladrilho, de 0 a 1. */
  readonly u: number
  readonly v: number
  /** Um sorteio de 0 a 1 para cada pergunta `q` sobre este tufo. */
  readonly sorte: (q: number) => number
}

export interface Plantio {
  readonly semente: number
  /** Distância mínima entre dois tufos, em casas. */
  readonly espaco: number
  /** Quantas lâminas tem a mecha: a menor, e quantas a mais no sorteio. */
  readonly laminas: readonly [number, number]
  /** Comprimento da lâmina em casas, da menor mecha à maior. */
  readonly comprimento: readonly [number, number]
  /** Largura da lâmina no bojo, em casas. */
  readonly largura: number
  /** O vão entre as raízes vizinhas de uma mecha, em casas, e quanto ela abre (radianos, da primeira à última). */
  readonly vaoDasRaizes: number
  readonly abertura: number
  /** O quanto a curva muda de mecha para mecha, e quanto as de fora se abrem mais que a do meio. */
  readonly curva: number
  readonly curvaDeFora: number
  /** Quanto a mecha toda se enrola para um lado (o lado é sorteado por mecha). */
  readonly enrola: number
  /** Quanto o meio da mecha anda para trás, em comprimentos dela: 0 = as lâminas saem do meio, em roda. */
  readonly recuo: number
  /** Quanto clareia a lâmina virada para a luz: é o que dá volume ao redemoinho. */
  readonly luzDoRumo: number
  /** Quanto cada lâmina foge do rumo dela na mecha, em radianos (da mais torta para um lado à mais torta para o outro). */
  readonly desordem: number
  /** O comprimento da lâmina mais curta e o que a mais longa tem a mais, em frações do da mecha. */
  readonly menor: number
  readonly aMais: number
  /**
   * O raio em que os pés se espalham, em casas. No capim fechado é 0 (a fileira de raízes some embaixo da vizinha); no tufo
   * solto ela fica à mostra e lia como coroa, então cada lâmina sai do pé dela.
   */
  readonly pes: number
  /** Quanto a lâmina se dobra para seguir o redemoinho (1 = a ponta já aponta para o rumo do lugar em que ela cai). */
  readonly acompanha: number
  /** Quanto o rumo de uma mecha foge do rumo do lugar, em radianos. */
  readonly desalinho: number
  /** Células por lado do ruído que dá o rumo (o tamanho do redemoinho). */
  readonly redemoinhos: number
  /**
   * Para onde o capim deita em relação à subida do ruído, em radianos. Um quarto de volta (pi/2) corre pelas curvas
   * de nível; menos que isso, sobe em espiral.
   */
  readonly giro: number
  /**
   * Quanto a altura do ruído manda na ordem (0 = sorteio). Com o capim subindo em espiral, a mecha mais baixa fica por
   * cima: a ponta dela deita na raiz da vizinha, como escama, e nenhuma raiz aparece.
   */
  readonly escama: number
  /** O tufo fica? Ausente = o chão inteiro coberto. */
  readonly fica?: (u: number, v: number, sorteio: number) => boolean
  /** Quanto o tufo cresce no lugar (1 = inteiro). */
  readonly folego?: (u: number, v: number) => number
  readonly tons: (t: Tufo) => TonsDaLamina
}

/** O que quase todo plantio repete. */
export const PLANTIO_COMUM = { enrola: 0, recuo: 0.4, luzDoRumo: 0.02, desordem: 0.3, menor: 0.82, aMais: 0.34, pes: 0 } as const

/** O quanto uma lâmina vira do pé à ponta, em radianos: mais que isso ela dobrava em gancho no meio do redemoinho. */
const VIRA_NO_MAXIMO = 0.95

/** O rumo do capim no lugar, num ruído largo, para o chão mudar de lado em redemoinhos. */
function rumoDoLugar(p: Plantio, u: number, v: number): number {
  const e = 1 / 256
  const s = p.semente + 1
  const gx = fbm(u + e, v, p.redemoinhos, 2, s) - fbm(u - e, v, p.redemoinhos, 2, s)
  const gy = fbm(u, v + e, p.redemoinhos, 2, s) - fbm(u, v - e, p.redemoinhos, 2, s)
  return Math.atan2(gy, gx) + p.giro
}

/** A curva que leva a lâmina do rumo do pé ao rumo do lugar em que a ponta cai. */
function curvaDoLugar(p: Plantio, u: number, v: number, rumo: number, tamanho: number): number {
  if (p.acompanha === 0) return 0
  const longe = (tamanho * 0.6) / CASAS
  const naPonta = rumoDoLugar(p, u + Math.cos(rumo) * longe, v + Math.sin(rumo) * longe)
  const vira = Math.atan2(Math.sin(naPonta - rumo), Math.cos(naPonta - rumo))
  return (p.acompanha * Math.tan(Math.max(-VIRA_NO_MAXIMO, Math.min(VIRA_NO_MAXIMO, vira)))) / 2
}

/** Uma mecha plantada: onde ela nasce (no ladrilho, de 0 a 1) e as lâminas, da de cima para a de baixo. */
interface Mecha {
  readonly u: number
  readonly v: number
  readonly laminas: readonly Lamina[]
}

/**
 * As mechas do ladrilho, da de cima para a de baixo. A MECHA tem as lâminas lado a lado, quase no mesmo rumo e com a mesma
 * curva: de um ponto só, em leque, o tufo lia como concha.
 */
function plantar(p: Plantio): Mecha[] {
  const espaco = p.espaco / CASAS
  const { pontos } = espalhar({
    semente: p.semente,
    dardos: 12000,
    grade: 32,
    raio: () => espaco / 2,
    fica: (u, v, s) => p.fica === undefined || p.fica(u, v, s),
    distanciaMinima: () => espaco,
  })
  const altura = pontos.map((t) => t.c + (p.escama === 0 ? 0 : p.escama * fbm(t.x, t.y, p.redemoinhos, 2, p.semente + 1)))
  const ordem = pontos.map((_, i) => i).sort((a, b) => altura[a] - altura[b])
  return ordem.map((i): Mecha => {
    const t = pontos[i]
    const doTufo = (q: number): number => hash(i, q, p.semente + 3)
    const doLugar = rumoDoLugar(p, t.x, t.y)
    const rumo = doLugar + (doTufo(1) - 0.5) * 2 * p.desalinho
    const n = p.laminas[0] + Math.floor(t.a * p.laminas[1])
    const tamanho = (p.comprimento[0] + (p.comprimento[1] - p.comprimento[0]) * t.b) * (p.folego?.(t.x, t.y) ?? 1)
    const curvaDoTufo = (doTufo(2) - 0.5) * p.curva + (doTufo(4) < 0.5 ? -p.enrola : p.enrola) + curvaDoLugar(p, t.x, t.y, doLugar, tamanho)
    const luzDoTufo = (doTufo(3) - 0.5) * 0.05
    const tons = p.tons({ u: t.x, v: t.y, sorte: (q) => doTufo(10 + q) })
    // As do meio da mecha ficam por cima das de fora.
    const mecha = Array.from({ length: n }, (_, k) => k - (n - 1) / 2).sort((a, b) => Math.abs(a) - Math.abs(b))
    const laminas = mecha.map((k): Lamina => {
      const sorte = (q: number): number => hash(i * 16 + Math.round(k * 2) + 8, q, p.semente + 2)
      const angulo = rumo + (k / n) * p.abertura + (sorte(1) - 0.5) * p.desordem
      const raiz = k * p.vaoDasRaizes
      const longe = p.pes * Math.sqrt(sorte(6))
      const lado = sorte(7) * Math.PI * 2
      return {
        x: t.x * CASAS - Math.cos(rumo) * tamanho * p.recuo - Math.sin(rumo) * raiz + Math.cos(lado) * longe,
        y: t.y * CASAS - Math.sin(rumo) * tamanho * p.recuo + Math.cos(rumo) * raiz + Math.sin(lado) * longe,
        rumo: angulo,
        comprimento: tamanho * (1 - 0.32 * Math.abs(k / n) * 2) * (p.menor + p.aMais * sorte(2)),
        meiaLargura: (p.largura / 2) * (0.75 + 0.45 * sorte(3)),
        curva: curvaDoTufo + (k / n) * p.curvaDeFora + (sorte(4) - 0.5) * 0.2,
        luz: luzDoTufo + (sorte(5) - 0.5) * 0.06 + p.luzDoRumo * (Math.cos(angulo) * LUZ_X + Math.sin(angulo) * LUZ_Y),
        tons,
      }
    })
    return { u: t.x, v: t.y, laminas }
  })
}

/** Uma planta de folha larga no meio do capim. */
export interface PlantaNoCapim {
  /** O meio dela, no ladrilho (de 0 a 1). */
  readonly u: number
  readonly v: number
  /** Quanto do capim em volta passa por cima dela: 0 = nenhum, 1 = todo. */
  readonly funda: number
  /** Da de cima para a de baixo. */
  readonly folhas: readonly Lamina[]
}

/** Até onde o capim conta como "em volta" da planta, no ladrilho: uma mecha cuja lâmina ainda chega nela. */
const EM_VOLTA = 0.55 / CASAS

/**
 * As mechas com as plantas no meio. A altura da planta sai das mechas vizinhas, e não de um número: com o capim em escama
 * a altura muda pelo lugar, e um número só deixava a planta enterrada de um lado do redemoinho e boiando do outro.
 */
function comPlantas(mechas: readonly Mecha[], plantas: readonly PlantaNoCapim[]): Lamina[] {
  const naMecha: PlantaNoCapim[][] = mechas.map(() => [])
  const porCima: PlantaNoCapim[] = []
  for (const planta of plantas) {
    // As mechas já vêm da de cima para a de baixo: a planta entra logo depois da última que passa por cima dela.
    const perto = mechas.flatMap((m, i) => (Math.hypot(naVolta(m.u - planta.u), naVolta(m.v - planta.v)) < EM_VOLTA ? [i] : []))
    const quantas = Math.round(perto.length * planta.funda)
    if (quantas === 0) porCima.push(planta)
    else naMecha[perto[quantas - 1]].push(planta)
  }
  return [...porCima.flatMap((p) => p.folhas), ...mechas.flatMap((m, i) => [...m.laminas, ...naMecha[i].flatMap((p) => p.folhas)])]
}

/** A terra que aparece entre os tufos ralos. */
export interface Terra {
  readonly funda: Rgb
  readonly clara: Rgb
  /** A sombra das lâminas em cima dela. */
  readonly sombra: Rgb
  readonly semente: number
}

/** Quanto o relevo miúdo da terra clareia e escurece, e a distância (no ladrilho) em que ele é medido. */
const RELEVO_DA_TERRA = 0.11
const PASSO_DO_RELEVO = 0.0022

/** A cor da terra no ponto, com a sombra (0 a 1) que as lâminas fazem nela. */
export function corDaTerra(t: Terra, u: number, v: number, sombra: number): Rgb {
  const mancha = passoSuave(-0.3, 0.3, fbm(u, v, 14, 3, t.semente))
  // O torrão miúdo: a subida do ruído na direção da luz. Só a cor, sem ele, lia como papelão.
  const subida = fbm(u, v, 40, 2, t.semente + 1) - fbm(u + LUZ_X * PASSO_DO_RELEVO, v + LUZ_Y * PASSO_DO_RELEVO, 40, 2, t.semente + 1)
  const f = 1 + Math.max(-0.05, Math.min(0.05, subida * RELEVO_DA_TERRA * 4))
  const c = misturar(misturar(t.funda, t.clara, mancha), t.sombra, sombra)
  return [c[0] * f, c[1] * f, c[2] * f]
}

/** O cisco que vai embaixo das mechas, no capim ralo. */
export interface Cisco {
  readonly semente: number
  /** Distância mínima entre dois ciscos, em casas. */
  readonly espaco: number
  readonly palhas: readonly Rgb[]
  readonly graos: readonly Rgb[]
}

/** O cisco miúdo da terra: palhinha quebrada e grão. */
function cisco(c: Cisco): Lamina[] {
  const espaco = c.espaco / CASAS
  const { pontos } = espalhar({ semente: c.semente, dardos: 9000, grade: 32, raio: () => espaco / 2, fica: (u, v, s) => s < 0.35 + 0.65 * passoSuave(-0.2, 0.3, fbm(u, v, 9, 2, c.semente + 1)), distanciaMinima: () => espaco })
  return pontos.map((p, i): Lamina => {
    const palha = p.a < 0.55
    const cores = palha ? c.palhas : c.graos
    const cor = cores[Math.floor(p.b * cores.length)]
    const tamanho = 0.7 + 0.6 * hash(i, 1, c.semente + 2)
    return {
      x: p.x * CASAS,
      y: p.y * CASAS,
      rumo: p.c * Math.PI * 2,
      comprimento: (palha ? 0.2 : 0.075) * tamanho,
      meiaLargura: (palha ? 0.013 : 0.022) * tamanho,
      curva: palha ? (hash(i, 2, c.semente + 2) - 0.5) * 0.5 : 0,
      luz: 0,
      tons: { pe: cor, meio: cor, ponta: cor },
    }
  })
}

/** O que aparece no vão das lâminas, com a sombra que cai nele (0 a 1). */
export type Vao = (u: number, v: number, sombra: number) => Rgb

/** O vão de uma cor só, para o capim fechado. */
export const vaoLiso = (fundo: Rgb, escuro: Rgb): Vao => (_u, _v, sombra) => misturar(fundo, escuro, sombra)

/** A cor de um ponto do ladrilho, de 0 a 1. */
export type CorDoChao = DefinicaoDeTextura['cor']

/** Células da grade de busca por lado do ladrilho. */
const GRADE = 128

/**
 * A cor do chão de capim: as lâminas e, no que sobra, o vão entre elas. As mechas (e as `plantas` de folha larga no meio
 * delas) são plantadas na primeira cor pedida.
 */
export function chaoDeCapim(plantio: Plantio, acabamento: Acabamento, vao: Vao, miudos?: Cisco, plantas: () => readonly PlantaNoCapim[] = () => []): CorDoChao {
  let pronto: Canteiro | null = null
  return (u, v) => {
    pronto ??= canteiro([...comPlantas(plantar(plantio), plantas()), ...(miudos === undefined ? [] : cisco(miudos))], GRADE, acabamento)
    pintarPonto(pronto, acabamento, (u - Math.floor(u)) * CASAS, (v - Math.floor(v)) * CASAS)
    const resta = COBERTA[3]
    const chao = resta > 0 ? vao(u, v, COBERTA[4]) : acabamento.sombra
    const grao = 1 + (valor(u * 512, v * 512, 512, plantio.semente + 5) - 0.5) * 0.012
    return empacotar([(COBERTA[0] + chao[0] * resta) * grao, (COBERTA[1] + chao[1] * resta) * grao, (COBERTA[2] + chao[2] * resta) * grao])
  }
}

/** Como estas texturas entram no catálogo (`embutidas.ts`): formas do Campo, com 8 casas por ladrilho e sem torção. */
export function formaDoCampo(cartao: CartaoDeGrama, id: string, nome: string, cor: CorDoChao, vida: VidaDoChao): DefinicaoDeTextura {
  return { id, nome: cartao.nome, escala: 64, casas: CASAS, lado: 1024, forma: { grupo: cartao.grupo, nome }, cor, vida }
}

/** O cartão do painel: cada grama nova tem o seu (as dezesseis juntas no Campo enchiam a fileira de formas dele). */
export interface CartaoDeGrama {
  readonly grupo: string
  readonly nome: string
}
