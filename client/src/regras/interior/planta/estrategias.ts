import { larguraDoCorredorEm } from './larguraDoCorredor'
import type { PadraoDaZona } from '../../../types/mapa/epoca'
import type { OpcoesResolvidas } from './limitesDaPlanta'
import { ANEXOS_NO_QUINTAL, anexosNoQuintal } from './anexoNoQuintal'
import { ANEXOS_DE_TRABALHO, areaMinima, type ComodoDoPrograma } from './programa'
import { arestaFundo, comodoDeCirculacao, montarRascunho, type ComodoPosto, type EstrategiaDaPlanta, type Rascunho } from './rascunho'
import { trocarParaOAcesso } from './troca'
import { NUMEROS_DA_CASA } from './reguaDaCasa'
import { casaDeSalao } from './casaDeSalao'
import { casaEmFaixas, type CasaEmFaixas, type JeitoDaCasa } from './faixas'
import { alvosNaArea, area, cabeNoRet, faixaDoComprimento, treemap, type Ancora, type ItemDaArea, type ItemDoTreemap, type Ret } from './treemap'

/*
 * AS ESTRATÉGIAS DO P3a (§2.3), no quadro local com a entrada embaixo. Cada uma põe a parte fixa (o cômodo da entrada e
 * a circulação) e deixa retângulos livres (as REGIÕES) com uma ÂNCORA (o lado que dá para a circulação); os cômodos do
 * programa são repartidos entre as regiões pelo gradiente público → privado e cada região vira cômodos pelo treemap.
 * - CORREDOR RETO: sem hall no programa, a sala fica na porta e um corredor sai do fundo dela até a parede do fundo,
 *   com os privados dos dois lados; com hall, o hall fica na porta, uma haste da largura dele sobe até a faixa da frente
 *   e o corredor segue reto. A sala, a cozinha e o serviço ocupam a faixa da frente, dos dois lados.
 * - HALL CENTRAL: um hall de 2x3 na porta, a sala de um lado e a cozinha do outro, uma haste até a faixa do fundo e um
 *   corredor paralelo à frente (a barra), com os privados em cima dela; os anexos nas pontas.
 * Cada estratégia lista os seus MOLDES (todas as medidas inteiras que servem: fundura da frente, largura da sala, onde
 * corre o corredor, até onde vai a barra); a tentativa pega os mais perto da área que o programa pede, reparte os
 * cômodos por uma busca com poda (cada região entre a soma dos mínimos e a dos tetos) e só então chama o treemap.
 * Os privados só vão a regiões ancoradas na circulação e encostam nela; o resto pode encadear (porta para o vizinho).
 * P3a.1: depois do treemap, os cômodos trocam de retângulo até a hierarquia de acesso fechar (`troca.ts`).
 */

export interface ContextoDaTentativa {
  readonly W: number
  readonly H: number
  /** A casa da porta da rua no quadro: (ex, 0). */
  readonly ex: number
  readonly comodos: readonly ComodoDoPrograma[]
  readonly opcoes: OpcoesResolvidas
  readonly sorte: () => number
  /** A riqueza: a suíte do rico na hierarquia de acesso. */
  readonly padrao: PadraoDaZona
  /**
   * O quintal da sobra (P5.2, decisão do dono; 24/12/2026, também do lado): a casa fica no retângulo `casa`, colada à
   * rua (y 0), e o quintal no resto do lote; preferem-se os moldes com a circulação numa parede que dá para ele.
   */
  readonly quintal?: { readonly comodo: ComodoDoPrograma; readonly casa: Ret }
  /** O jeito da casa em faixas (`faixas.ts`); ausente = a sorte escolhe. */
  readonly jeito?: JeitoDaCasa
  /**
   * As colunas em que uma parede sairia da rua por dentro do vão da porta (`vaoDaPorta.ts`): `x` = a linha entre as
   * casas x-1 e x da fileira da rua.
   */
  readonly noVao?: ReadonlySet<number>
  /** Qual das formas da casa de salão (`casaDeSalao.ts`); ausente = a sorte escolhe. */
  readonly forma?: number
  /** Quantas vezes o maior quarto a sala tem, no mínimo; ausente = 1. */
  readonly salaDoQuarto?: number
  /** `false` = nenhum quarto só por dentro de outro (item 13 do conselho); ausente = como a tabela de acesso deixa. */
  readonly quartoPorQuarto?: boolean
  /** A casa ocupa pelo menos tantas casas do lote, para o quintal não ser maior que ela; ausente = qualquer tamanho. */
  readonly casaMinima?: number
  /** Os anexos de trabalho que podem ir a um canto do fundo do quintal (`anexoNoQuintal.ts`) para a casa chegar a `casaMinima`. */
  readonly anexos?: readonly ComodoDoPrograma[]
  /** A tela já tem esta casa (`casa` no lote e os cômodos no quadro dela): o sorteio procura outra. */
  readonly repetida?: (casa: Ret, postos: readonly ComodoPosto[]) => boolean
}

interface Regiao {
  readonly ret: Ret
  readonly ancora: Ancora
  readonly frente: boolean
  /** Peso do privado aqui; 0 = não vai. */
  readonly pesoDoPrivado: number
  readonly pesoDoAnexo: number
  /** O lado da âncora dá para a circulação (hall, haste, corredor): o privado pode abrir porta nela. */
  readonly daCirculacao: boolean
}

interface Molde {
  readonly postos: ComodoPosto[]
  readonly passagens: number[]
  readonly regioes: Regiao[]
  /** Menor = mais perto do que o programa pede (com a sorte). */
  readonly nota: number
}

/** A largura do hall e da haste que sai dele. */
const LARGURA_DO_HALL = 2
/** A fundura do hall quando o `hallMaximo` deixa 2x3; senão, 2x2. */
const FUNDURA_DO_HALL = 3
/** O lado mínimo da faixa da frente com hall (a sala é 4x4 no mínimo). */
const FUNDURA_MINIMA_DA_FRENTE = 4
/** O lado mínimo de uma faixa de privados (o quarto de solteiro é 3x3). */
const FUNDURA_DOS_PRIVADOS = 3
/** Moldes que uma tentativa experimenta, dos de melhor nota. */
const MOLDES_POR_TENTATIVA = 24
/** Desses, quantos vêm sorteados do resto (a fundura longe da estimativa às vezes é a única que fecha). */
const MOLDES_SORTEADOS = 8
/** O teto de nós da busca que reparte os cômodos entre as regiões. */
const NOS_DA_REPARTICAO = 3000
/** O peso da sorte na nota do molde (em casas de fundura). */
const SORTE_DO_MOLDE = 2.5
/** O privado na faixa da frente (porta para a sala ou o hall): só quando o fundo não comporta todos. */
const PESO_DO_PRIVADO_NA_FRENTE = 0.25
/** O corredor a menos de tantas colunas da porta da rua perde nota (quem entra veria as portas dos quartos). */
const LONGE_DA_PORTA = 4
const PESO_DO_ALINHADO = 0.75
/** Regra 8 (24/12/2026): cada 1% de circulação acima do que a régua da casa aceita pesa isto na nota do molde. */
const PESO_DA_CIRCULACAO = 1.5
/** Quanto cada coluna de barra que não chega à parede pesa na nota do molde do hall central (P3a.1). */
const PESO_DA_PONTA_DA_BARRA = 0.3

const entre = (a: number, b: number): number[] => (b < a ? [] : Array.from({ length: b - a + 1 }, (_, i) => a + i))
/** Uma faixa de 1 casa não comporta cômodo. */
const larguraBoa = (w: number): boolean => w === 0 || w >= 2

/** A casa da porta precisa de quanto de parede para uma porta longe do canto. */
export const trechoDaPorta = (o: OpcoesResolvidas): number => 2 * o.portaLongeDoCanto + o.larguraDaPorta

function itemDe(c: ComodoDoPrograma, alvo: number, o: OpcoesResolvidas, teto = c.teto): ItemDoTreemap {
  return { alvo, curto: c.minimo[0], longo: c.minimo[1], teto, proporcao: o.proporcaoMaxima, ladoMaximo: o.vazioMaximo }
}

/** O cômodo no enchimento das áreas (P5.2): o quarto enche primeiro, até o ideal. */
const naArea = (c: ComodoDoPrograma, teto = c.teto): ItemDaArea => ({ minimo: areaMinima(c), ideal: c.ideal, teto, primeiro: c.uso === 'quarto' })

/** Quanto do lado da âncora o retângulo `r` toca, dentro da região `R`. */
function toqueNaAncora(r: Ret, R: Ret, ancora: Ancora): number {
  if (ancora === 'x1') return r.x + r.w === R.x + R.w ? r.h : 0
  if (ancora === 'x0') return r.x === R.x ? r.h : 0
  if (ancora === 'y0') return r.y === R.y ? r.w : 0
  return r.y + r.h === R.y + R.h ? r.w : 0
}

const ehFrente = (c: ComodoDoPrograma): boolean => c.lugar === 'frente'
/**
 * O privado e a sala encostam na circulação (a porta deles sai dela). O quintal também, nas regiões do fundo (P3a.1): ele
 * distribui os anexos (o estábulo e o paiol abrem para ele), então fica colado ao corredor, com os anexos atrás.
 */
const precisaEncostar = (c: ComodoDoPrograma, r?: Regiao): boolean =>
  c.lugar === 'privado' || c.uso === 'salaDeEstar' || (c.uso === 'quintal' && r !== undefined && !r.frente && r.daCirculacao)
/** O serviço pequeno (a despensa, o porão, a adega) vem logo depois da cozinha: no treemap, fica colado a ela (P3a.1). */
const DO_LADO_DA_COZINHA = new Set(['despensa', 'porao', 'adega'])
/** Regra 6 (24/12/2026): a comida guardada e a mesa tentam primeiro a região da cozinha. */
const NA_REGIAO_DA_COZINHA = new Set(['despensa', 'porao', 'adega', 'jantar'])
const ordemNaRegiao = (c: ComodoDoPrograma): number =>
  c.lugar === 'privado' ? 0 : c.uso === 'quintal' ? 0.5 : c.uso === 'salaDeEstar' ? 1 : c.uso === 'cozinha' ? 2 : DO_LADO_DA_COZINHA.has(c.uso) ? 3 : 5

function regiao(ret: Ret, ancora: Ancora, frente: boolean, pesoDoPrivado: number, pesoDoAnexo: number, daCirculacao = true): Regiao {
  return { ret, ancora, frente, pesoDoPrivado, pesoDoAnexo, daCirculacao }
}

/** As quatro regiões da faixa da frente (dos dois lados de `x0..x1`) e do fundo (dos dois lados de `xc..xc+wc`). */
function regioesEmCruz(W: number, H: number, Df: number, x0: number, x1: number, xc: number, wc: number, frenteNaCirculacao: boolean): Regiao[] {
  const rs = [regiao({ x: 0, y: 0, w: x0, h: Df }, 'x1', true, 0, 1, frenteNaCirculacao), regiao({ x: x1, y: 0, w: W - x1, h: Df }, 'x0', true, 0, 1, frenteNaCirculacao)]
  if (Df < H) rs.push(regiao({ x: 0, y: Df, w: xc, h: H - Df }, 'x1', false, 1, 2), regiao({ x: xc + wc, y: Df, w: W - xc - wc, h: H - Df }, 'x0', false, 2, 1))
  return rs
}

/** As funduras da frente: sem cômodo de fundo, a casa inteira; senão, deixando um quarto de fundura atrás da `folga`. */
function funduras(H: number, lo: number, cs: readonly ComodoDoPrograma[], folgaDoFundo: number): number[] {
  if (cs.every(ehFrente)) return lo <= H ? [H] : []
  return entre(lo, H - folgaDoFundo - FUNDURA_DOS_PRIVADOS)
}

/** O x do hall na porta (a porta numa das 2 casas dele). */
const xsDoHall = (W: number, ex: number): number[] => entre(Math.max(0, ex - 1), Math.min(ex, W - LARGURA_DO_HALL)).filter((h) => larguraBoa(h) && larguraBoa(W - h - LARGURA_DO_HALL))

const funduraDoHall = (o: OpcoesResolvidas): number => (o.hallMaximo >= LARGURA_DO_HALL * FUNDURA_DO_HALL ? FUNDURA_DO_HALL : LARGURA_DO_HALL)

function moldesSemHall(ctx: ContextoDaTentativa, alvo: (c: ComodoDoPrograma) => number): Molde[] {
  const { W, H, ex, opcoes: o, sorte } = ctx
  const sala = ctx.comodos.find((c) => c.uso === 'salaDeEstar') ?? ctx.comodos[0]
  const resto = ctx.comodos.filter((c) => c !== sala)
  const wc = larguraDoCorredorEm(o, W * H)
  const itemDaSala = itemDe(sala, alvo(sala), o)
  const DfEstimada = (alvo(sala) + resto.filter(ehFrente).reduce((s, c) => s + alvo(c), 0)) / W
  const temPrivado = resto.some((c) => c.lugar === 'privado')
  const saida: Molde[] = []
  for (const Df of funduras(H, sala.minimo[0], resto, 0)) {
    for (const sw of entre(2, W)) {
      if (!cabeNoRet(itemDaSala, sw, Df)) continue
      for (const sx0 of entre(Math.max(0, ex - sw + 1), Math.min(ex, W - sw))) {
        if (!larguraBoa(sx0) || !larguraBoa(W - sx0 - sw)) continue
        const base = Math.abs(Df - DfEstimada) + Math.abs(sw * Df - alvo(sala)) / Df
        const postosDaSala: ComodoPosto[] = [{ comodo: sala, partes: [{ x: sx0, y: 0, w: sw, h: Df }] }]
        if (Df === H) {
          saida.push({ postos: postosDaSala, passagens: [], regioes: regioesEmCruz(W, H, Df, sx0, sx0 + sw, 0, 0, false), nota: base + sorte() * SORTE_DO_MOLDE })
          continue
        }
        for (const xc of entre(sx0, sx0 + sw - wc)) {
          if (!larguraBoa(xc) || !larguraBoa(W - xc - wc) || (temPrivado && Math.max(xc, W - xc - wc) < FUNDURA_DOS_PRIVADOS)) continue
          // O corredor desalinhado da porta da rua: quem entra não vê o fundo do corredor.
          const alinhado = Math.max(0, LONGE_DA_PORTA - Math.min(Math.abs(ex - xc), Math.abs(ex - (xc + wc - 1)))) * PESO_DO_ALINHADO
          const passagens = entre(xc, xc + wc - 1).map((x) => arestaFundo(W, x, Df - 1))
          const corredor: ComodoPosto = { comodo: comodoDeCirculacao('corredor', o, W * H), partes: [{ x: xc, y: Df, w: wc, h: H - Df }] }
          saida.push({ postos: [...postosDaSala, corredor], passagens, regioes: regioesEmCruz(W, H, Df, sx0, sx0 + sw, xc, wc, false), nota: base + alinhado + sorte() * SORTE_DO_MOLDE })
        }
      }
    }
  }
  return saida
}

function moldesComHall(ctx: ContextoDaTentativa, hall: ComodoDoPrograma, alvo: (c: ComodoDoPrograma) => number): Molde[] {
  const { W, H, ex, opcoes: o, sorte } = ctx
  const resto = ctx.comodos.filter((c) => c !== hall)
  const hd = funduraDoHall(o)
  const wc = larguraDoCorredorEm(o, W * H)
  const DfEstimada = resto.filter(ehFrente).reduce((s, c) => s + alvo(c), 0) / (W - LARGURA_DO_HALL)
  const saida: Molde[] = []
  for (const hx0 of xsDoHall(W, ex)) {
    const doHall: ComodoPosto = { comodo: hall, partes: [{ x: hx0, y: 0, w: LARGURA_DO_HALL, h: hd }] }
    const saidaDoHall = [arestaFundo(W, hx0, hd - 1), arestaFundo(W, hx0 + 1, hd - 1)]
    for (const Df of funduras(H, Math.max(FUNDURA_MINIMA_DA_FRENTE, hd), resto, 0)) {
      const haste: Ret[] = Df > hd ? [{ x: hx0, y: hd, w: LARGURA_DO_HALL, h: Df - hd }] : []
      const xcs = Df < H ? entre(hx0, hx0 + LARGURA_DO_HALL - wc).filter((x) => larguraBoa(x) && larguraBoa(W - x - wc)) : [hx0]
      for (const xc of xcs) {
        const partes = Df < H ? [...haste, { x: xc, y: Df, w: wc, h: H - Df }] : haste
        const postos = partes.length > 0 ? [doHall, { comodo: comodoDeCirculacao('corredor', o, W * H), partes }] : [doHall]
        saida.push({ postos, passagens: saidaDoHall, regioes: regioesEmCruz(W, H, Df, hx0, hx0 + LARGURA_DO_HALL, xc, wc, true), nota: Math.abs(Df - DfEstimada) + sorte() * SORTE_DO_MOLDE })
      }
    }
  }
  return saida
}

function moldesDoHallCentral(ctx: ContextoDaTentativa, alvo: (c: ComodoDoPrograma) => number): Molde[] {
  const { W, H, ex, opcoes: o, sorte } = ctx
  const hall = ctx.comodos.find((c) => c.uso === 'hall') ?? comodoDeCirculacao('hall', o, W * H)
  const resto = ctx.comodos.filter((c) => c !== hall)
  const hd = funduraDoHall(o)
  const wc = larguraDoCorredorEm(o, W * H)
  const temPrivado = resto.some((c) => c.lugar === 'privado')
  const DfEstimada = resto.filter(ehFrente).reduce((s, c) => s + alvo(c), 0) / (W - LARGURA_DO_HALL)
  const saida: Molde[] = []
  for (const hx0 of xsDoHall(W, ex)) {
    const doHall: ComodoPosto = { comodo: hall, partes: [{ x: hx0, y: 0, w: LARGURA_DO_HALL, h: hd }] }
    const saidaDoHall = [arestaFundo(W, hx0, hd - 1), arestaFundo(W, hx0 + 1, hd - 1)]
    for (const Df of funduras(H, Math.max(FUNDURA_MINIMA_DA_FRENTE, hd + 1), resto, wc)) {
      const haste: Ret = { x: hx0, y: hd, w: LARGURA_DO_HALL, h: Df - hd }
      if (Df === H) {
        const postos = [doHall, { comodo: comodoDeCirculacao('corredor', o, W * H), partes: [haste] }]
        saida.push({ postos, passagens: saidaDoHall, regioes: regioesEmCruz(W, H, Df, hx0, hx0 + LARGURA_DO_HALL, 0, 0, true), nota: Math.abs(Df - DfEstimada) + sorte() * SORTE_DO_MOLDE })
        continue
      }
      const passagens = [...saidaDoHall, arestaFundo(W, hx0, Df - 1), arestaFundo(W, hx0 + 1, Df - 1)]
      for (const bx0 of [0, ...entre(2, hx0)]) {
        for (const bx1 of [W, ...entre(hx0 + LARGURA_DO_HALL, W - 2)]) {
          if (bx1 - bx0 < (temPrivado ? FUNDURA_DOS_PRIVADOS : 2)) continue
          const barra: Ret = { x: bx0, y: Df, w: bx1 - bx0, h: wc }
          const regioes = [
            regiao({ x: 0, y: 0, w: hx0, h: Df }, 'x1', true, 0, 1),
            regiao({ x: hx0 + LARGURA_DO_HALL, y: 0, w: W - hx0 - LARGURA_DO_HALL, h: Df }, 'x0', true, 0, 1),
            regiao({ x: bx0, y: Df + wc, w: bx1 - bx0, h: H - Df - wc }, 'y0', false, 2, 1),
            regiao({ x: 0, y: Df, w: bx0, h: H - Df }, 'x1', false, 0, 2, false),
            regiao({ x: bx1, y: Df, w: W - bx1, h: H - Df }, 'x0', false, 0, 2, false),
          ]
          const postos = [doHall, { comodo: comodoDeCirculacao('corredor', o, W * H), partes: [haste, barra] }]
          // P3a.1: a ponta da barra que não chega à parede deixa uma região sem acesso (o anexo de lá só se liga por
          // outro anexo); com a hierarquia de acesso, a barra de parede a parede vem antes.
          const pontas = o.hierarquiaDeAcesso.ligado ? (bx0 + W - bx1) * PESO_DA_PONTA_DA_BARRA : 0
          saida.push({ postos, passagens, regioes, nota: Math.abs(Df - DfEstimada) + pontas + sorte() * SORTE_DO_MOLDE })
          if (bx0 === 0 && bx1 === W) saida.push(...moldesEmT(ctx, Df, doHall, haste, barra, passagens, hx0, Math.abs(Df - DfEstimada)))
        }
      }
    }
  }
  return saida
}

/**
 * O CORREDOR EM T (P3a.1, "o corredor cresce"): com a barra de parede a parede, uma segunda haste sobe da barra até a
 * parede do fundo e reparte o fundo em duas regiões ancoradas nela. Na casa grande com muitos anexos (a 31x15 pobre),
 * a barra sozinha não dá porta a todos; com a haste do fundo, cada anexo encosta num corredor.
 */
function moldesEmT(ctx: ContextoDaTentativa, Df: number, doHall: ComodoPosto, haste: Ret, barra: Ret, passagens: readonly number[], hx0: number, base: number): Molde[] {
  const { W, H, opcoes: o, sorte } = ctx
  const wc = larguraDoCorredorEm(o, W * H)
  const fundo = H - Df - wc
  if (fundo < FUNDURA_DOS_PRIVADOS) return []
  const saida: Molde[] = []
  for (const xh of entre(FUNDURA_DOS_PRIVADOS, W - FUNDURA_DOS_PRIVADOS - wc)) {
    // Longe da haste da frente (senão é o corredor reto) e só a cada 2 colunas (os moldes não explodem).
    if (Math.abs(xh - hx0) < 2 * FUNDURA_DOS_PRIVADOS || xh % 2 !== 0) continue
    const doFundo: Ret = { x: xh, y: Df + wc, w: wc, h: fundo }
    // Com o quintal do fundo (P5.2) a casa é rasa: o fundo encosta na barra (os privados em fila nela) e a haste só
    // leva ao quintal; sem ele, cada lado do fundo encosta na haste.
    const comQuintal = ctx.quintal !== undefined
    const regioes = [
      regiao({ x: 0, y: 0, w: hx0, h: Df }, 'x1', true, 0, 1),
      regiao({ x: hx0 + LARGURA_DO_HALL, y: 0, w: W - hx0 - LARGURA_DO_HALL, h: Df }, 'x0', true, 0, 1),
      regiao({ x: 0, y: Df + wc, w: xh, h: fundo }, comQuintal ? 'y0' : 'x1', false, 2, 1),
      regiao({ x: xh + wc, y: Df + wc, w: W - xh - wc, h: fundo }, comQuintal ? 'y0' : 'x0', false, 2, 1),
    ]
    const postos = [doHall, { comodo: comodoDeCirculacao('corredor', o, W * H), partes: [haste, barra, doFundo] }]
    saida.push({ postos, passagens: [...passagens], regioes, nota: base + sorte() * SORTE_DO_MOLDE })
  }
  return saida
}

/** O peso do cômodo numa região; 0 = não vai lá. */
function pesoNaRegiao(c: ComodoDoPrograma, r: Regiao): number {
  if (c.lugar === 'privado') return r.frente ? (r.daCirculacao ? PESO_DO_PRIVADO_NA_FRENTE : 0) : r.pesoDoPrivado
  if (c.uso === 'salaDeEstar' || c.uso === 'cozinha') return r.frente ? 2 : 0
  if (ehFrente(c)) return r.frente ? 2 : r.pesoDoPrivado > 0 ? 0.4 : 0.8
  return r.frente ? 0.7 : r.pesoDoAnexo
}

/**
 * A forma da região serve aos cômodos dela: os que encostam na âncora ficam colados a ela (cada um com um trecho de
 * porta, dentro da proporção e do teto) e os outros cobrem o resto, entre a soma dos mínimos e a dos tetos. Sem isto, a
 * área fecha e a forma não (dois quartos numa coluna de 11 casas de fundo deixam 5 colunas sem cômodo). Sem os outros,
 * os que encostam cobrem a região inteira, cada um com a fundura toda.
 */
function regiaoServe(r: Regiao, cs: readonly ComodoDoPrograma[], run: number, o: OpcoesResolvidas): boolean {
  const tocam = cs.filter((c) => precisaEncostar(c, r))
  if (tocam.length === 0) return true
  const outros = cs.filter((c) => !precisaEncostar(c, r))
  const emPe = r.ancora === 'x0' || r.ancora === 'x1'
  const L = emPe ? r.ret.h : r.ret.w
  const T = emPe ? r.ret.w : r.ret.h
  if (outros.length === 0) {
    let lo = 0
    let hi = 0
    for (const c of tocam) {
      const f = faixaDoComprimento(itemDe(c, c.ideal, o), T, L)
      if (f === null || f[1] < run) return false
      lo += Math.max(f[0], run)
      hi += f[1]
    }
    return lo <= L && L <= hi
  }
  const minOutros = outros.reduce((s, c) => s + areaMinima(c), 0)
  const tetoOutros = outros.reduce((s, c) => s + c.teto, 0)
  const sobraServe = (menor: number, maior: number): boolean => L * T - maior <= tetoOutros && L * T - menor >= minOutros
  // A primeira faixa do treemap é paralela à âncora quando a âncora fica no lado comprido da região.
  if (emPe === r.ret.w >= r.ret.h) return faixaNaAncora(tocam, L, T, run, o, sobraServe)
  return colunasNaAncora(tocam, L, T, run, o, sobraServe)
}

/**
 * A faixa colada à âncora (P5.2): os que encostam ficam nela, com a mesma fundura `t`, lado a lado, e a faixa também
 * pode levar outros cômodos; o que sobra da área fica com os outros. Até o P5.1 os outros só iam atrás da faixa.
 */
function faixaNaAncora(tocam: readonly ComodoDoPrograma[], L: number, T: number, run: number, o: OpcoesResolvidas, sobraServe: (menor: number, maior: number) => boolean): boolean {
  for (let t = 1; t <= T; t += 1) {
    let lo = 0
    let hi = 0
    for (const c of tocam) {
      const f = faixaDoComprimento(itemDe(c, c.ideal, o), t, L)
      if (f === null || f[1] < run) {
        lo = Number.POSITIVE_INFINITY
        break
      }
      lo += Math.max(f[0], run)
      hi += f[1]
    }
    if (lo <= L && sobraServe(lo * t, Math.min(hi, L) * t)) return true
  }
  return false
}

/**
 * Cada um que encosta é a cabeça de uma coluna (P5.2: na região de fundo larga, a âncora fica no lado comprido e o
 * treemap corta colunas): uma largura na âncora de pelo menos um trecho de porta e uma fundura qualquer até `T`, as
 * larguras somando até `L`. A menor e a maior área dos que encostam saem de uma conta pela largura (mochila pequena).
 */
function colunasNaAncora(tocam: readonly ComodoDoPrograma[], L: number, T: number, run: number, o: OpcoesResolvidas, sobraServe: (menor: number, maior: number) => boolean): boolean {
  const SEM = -1
  let menor = new Array<number>(L + 1).fill(Number.POSITIVE_INFINITY)
  let maior = new Array<number>(L + 1).fill(SEM)
  menor[0] = 0
  maior[0] = 0
  for (const c of tocam) {
    const it = itemDe(c, c.ideal, o)
    const novoMenor = new Array<number>(L + 1).fill(Number.POSITIVE_INFINITY)
    const novoMaior = new Array<number>(L + 1).fill(SEM)
    for (let w = run; w <= L; w += 1) {
      let a0 = Number.POSITIVE_INFINITY
      let a1 = SEM
      for (let d = 1; d <= T; d += 1) {
        if (!cabeNoRet(it, w, d)) continue
        a0 = Math.min(a0, w * d)
        a1 = Math.max(a1, w * d)
      }
      if (a1 === SEM) continue
      for (let usado = 0; usado + w <= L; usado += 1) {
        if (maior[usado] === SEM) continue
        novoMenor[usado + w] = Math.min(novoMenor[usado + w], menor[usado] + a0)
        novoMaior[usado + w] = Math.max(novoMaior[usado + w], maior[usado] + a1)
      }
    }
    menor = novoMenor
    maior = novoMaior
  }
  let a0 = Number.POSITIVE_INFINITY
  let a1 = SEM
  for (let usado = 0; usado <= L; usado += 1) {
    if (maior[usado] === SEM) continue
    a0 = Math.min(a0, menor[usado])
    a1 = Math.max(a1, maior[usado])
  }
  return a1 !== SEM && sobraServe(a0, a1)
}

/** O que pesa na repartição de um cômodo: dois com a mesma forma são trocáveis entre regiões (P5.2). */
const formaNaRegiao = (c: ComodoDoPrograma): string => `${c.uso}|${c.lugar}|${c.minimo[0]}x${c.minimo[1]}|${c.ideal}|${c.teto}`
const comparar = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Reparte os cômodos entre as regiões por uma busca com poda: cada região com área tem cômodo, a soma dos mínimos cabe
 * nela e a dos tetos a cobre. A sala vai primeiro e a cozinha prefere o outro lado; depois os maiores. `null` = não deu.
 */
function repartirNasRegioes(regioes: readonly Regiao[], cs: readonly ComodoDoPrograma[], run: number, o: OpcoesResolvidas, sorte: () => number): ComodoDoPrograma[][] | null {
  const R = regioes.length
  const A = regioes.map((r) => area(r.ret))
  const grupo = (c: ComodoDoPrograma): number => (c.uso === 'salaDeEstar' ? 0 : c.uso === 'cozinha' ? 1 : 2)
  const ordem = [...cs].sort((a, b) => grupo(a) - grupo(b) || areaMinima(b) - areaMinima(a) || b.teto - a.teto || comparar(formaNaRegiao(a), formaNaRegiao(b)))
  // P5.2: os cômodos iguais (os quartos e as despensas da sobra) vêm juntos e dividem a mesma lista de regiões; o
  // seguinte nunca vai a uma região antes da do anterior. Sem isto, a busca repetia cada troca entre dois iguais.
  const igualAoAnterior = ordem.map((c, i) => i > 0 && formaNaRegiao(c) === formaNaRegiao(ordem[i - 1]))
  const escolhas: number[][] = []
  ordem.forEach((c, i) => {
    escolhas.push(
      igualAoAnterior[i]
        ? escolhas[i - 1]
        : regioes
            .map((r, k) => ({ k, p: A[k] > 0 ? pesoNaRegiao(c, r) * (0.6 + sorte()) : 0 }))
            .filter((e) => e.p > 0)
            .sort((a, b) => b.p - a.p)
            .map((e) => e.k),
    )
  })
  const posicao = new Array<number>(ordem.length).fill(0)
  const tetoDepois = new Array<number>(ordem.length + 1).fill(0)
  for (let i = ordem.length - 1; i >= 0; i -= 1) tetoDepois[i] = tetoDepois[i + 1] + ordem[i].teto
  const sMin = new Array<number>(R).fill(0)
  const sTeto = new Array<number>(R).fill(0)
  const cont = new Array<number>(R).fill(0)
  // Quantos cômodos que encostam na âncora (privado e sala) cabem nela: um trecho de porta para cada.
  const naAncora = regioes.map((r) => Math.floor((r.ancora === 'x0' || r.ancora === 'x1' ? r.ret.h : r.ret.w) / run))
  const encostam = new Array<number>(R).fill(0)
  const onde = new Array<number>(ordem.length).fill(-1)
  let nos = 0
  let regiaoDaSala = -1
  let regiaoDaCozinha = -1
  // Regra 6 (24/12/2026): a cozinha vai para a região em que também cabem a mesa e a comida guardada, se houver uma.
  const comACozinha = cs.filter((c) => c.uso === 'cozinha' || NA_REGIAO_DA_COZINHA.has(c.uso)).reduce((s, c) => s + areaMinima(c), 0)
  const daCozinha = (ks: readonly number[]): number[] => {
    const cabe = (k: number): boolean => A[k] - sMin[k] >= comACozinha
    return comEssa(ks, regiaoDaSala, false).sort((a, b) => Number(cabe(b)) - Number(cabe(a)))
  }
  const comEssa = (ks: readonly number[], essa: number, primeiro: boolean): number[] => {
    const nela = ks.filter((k) => k === essa)
    const fora = ks.filter((k) => k !== essa)
    return primeiro ? [...nela, ...fora] : [...fora, ...nela]
  }
  const vai = (i: number): boolean => {
    nos += 1
    if (nos > NOS_DA_REPARTICAO) return false
    let falta = 0
    let vazias = 0
    for (let k = 0; k < R; k += 1) {
      if (A[k] === 0) continue
      falta += Math.max(0, A[k] - sTeto[k])
      if (cont[k] === 0) vazias += 1
    }
    if (falta > tetoDepois[i] || vazias > ordem.length - i) return false
    if (i === ordem.length) return regioes.every((r, k) => regiaoServe(r, ordem.filter((_, j) => onde[j] === k), run, o))
    const c = ordem[i]
    const ks = c.uso === 'cozinha' && regiaoDaSala >= 0 ? daCozinha(escolhas[i]) : NA_REGIAO_DA_COZINHA.has(c.uso) && regiaoDaCozinha >= 0 ? comEssa(escolhas[i], regiaoDaCozinha, true) : escolhas[i]
    for (let j = igualAoAnterior[i] ? posicao[i - 1] : 0; j < ks.length; j += 1) {
      const k = ks[j]
      posicao[i] = j
      const encosta = precisaEncostar(c, regioes[k])
      if (sMin[k] + areaMinima(c) > A[k] || (encosta && encostam[k] >= naAncora[k])) continue
      if (encosta) encostam[k] += 1
      sMin[k] += areaMinima(c)
      sTeto[k] += c.teto
      cont[k] += 1
      onde[i] = k
      if (c.uso === 'salaDeEstar') regiaoDaSala = k
      if (c.uso === 'cozinha') regiaoDaCozinha = k
      if (vai(i + 1)) return true
      if (c.uso === 'salaDeEstar') regiaoDaSala = -1
      if (c.uso === 'cozinha') regiaoDaCozinha = -1
      sMin[k] -= areaMinima(c)
      sTeto[k] -= c.teto
      cont[k] -= 1
      if (encosta) encostam[k] -= 1
    }
    return false
  }
  if (!vai(0)) return null
  const lista: ComodoDoPrograma[][] = regioes.map(() => [])
  ordem.forEach((c, i) => lista[onde[i]].push(c))
  return lista
}

/** A estimativa da circulação de cada estratégia, para os alvos de antes do molde (e o crescimento do gerador). */
export function circulacaoEstimada(estrategia: EstrategiaDaPlanta, W: number, H: number, o: OpcoesResolvidas): number {
  if (estrategia === 'salao') return 0
  const haste = LARGURA_DO_HALL * FUNDURA_DO_HALL
  const largura = larguraDoCorredorEm(o, W * H)
  return estrategia === 'corredorReto' ? Math.round(largura * H * 0.6) : haste + LARGURA_DO_HALL * 2 + W * largura
}

/** As regiões do molde viradas cômodos: a repartição e um treemap por região; `null` = este molde não deu. */
function encherOMolde(molde: Molde, ctx: ContextoDaTentativa): ComodoPosto[] | null {
  const { opcoes: o, sorte } = ctx
  const postos = new Set(molde.postos.map((p) => p.comodo))
  const regioes = molde.regioes.filter((r) => area(r.ret) > 0)
  const run = trechoDaPorta(o)
  const lista = repartirNasRegioes(regioes, ctx.comodos.filter((c) => !postos.has(c)), run, o, sorte)
  if (lista === null) return null
  // P5.2: as regiões com quarto enchem antes; na sala que vem depois, o teto é `salaAteOQuarto` vezes o maior quarto posto.
  const temQuarto = (k: number): number => (lista[k].some((c) => c.uso === 'quarto') ? 0 : 1)
  const ordem = regioes.map((_, k) => k).sort((a, b) => temQuarto(a) - temQuarto(b))
  const feitas: { cs: ComodoDoPrograma[]; rets: Ret[] }[] = []
  let maiorQuarto = 0
  for (const k of ordem) {
    const r = regioes[k]
    // Na ordem do treemap: os privados, a sala e a cozinha primeiro (ficam na faixa colada à âncora); depois os maiores.
    const cs = [...lista[k]].sort((a, b) => ordemNaRegiao(a) - ordemNaRegiao(b) || b.ideal - a.ideal)
    const tetoDe = (c: ComodoDoPrograma): number => (c.uso === 'salaDeEstar' && maiorQuarto > 0 ? Math.min(c.teto, Math.max(c.ideal, Math.floor(o.salaAteOQuarto * maiorQuarto))) : c.teto)
    const alvos = alvosNaArea(cs.map((c) => naArea(c, tetoDe(c))), area(r.ret))
    const rets = treemap(r.ret, {
      itens: cs.map((c, i) => itemDe(c, alvos[i], o, tetoDe(c))),
      ancora: r.ancora,
      aceita: (i, ret) => !precisaEncostar(cs[i], r) || toqueNaAncora(ret, r.ret, r.ancora) >= run,
      naAncora: (i) => (precisaEncostar(cs[i], r) ? run : 0),
      sorte,
    })
    if (rets === null) return null
    cs.forEach((c, i) => {
      if (c.uso === 'quarto') maiorQuarto = Math.max(maiorQuarto, area(rets[i]))
    })
    feitas[k] = { cs, rets }
  }
  const saida = [...molde.postos]
  for (const { cs, rets } of feitas) cs.forEach((c, i) => saida.push({ comodo: c, partes: [rets[i]] }))
  return saida
}

/**
 * Uma tentativa com a casa em faixas (24/12/2026): o rascunho no lote, com o quintal da sobra no que a casa não usa.
 * `quintal` dá o cômodo do quintal com tantas casas; ausente = a casa enche o lote.
 */
export function tentarEmFaixas(estrategia: EstrategiaDaPlanta, lote: ContextoDaTentativa, quintal?: (casas: number) => ComodoDoPrograma | null): Rascunho | null {
  const { W, H, opcoes: o } = lote
  const porta = trechoDaPorta(o)
  const anexos = lote.anexos ?? []
  // O que os anexos do quintal podem somar sai do mínimo da casa.
  const noQuintal = anexos.slice(0, ANEXOS_NO_QUINTAL).reduce((s, c) => s + c.teto, 0)
  const casaMinima = lote.casaMinima === undefined ? undefined : lote.casaMinima - noQuintal
  const semLavabo = { ...lote, casaMinima, comodos: lote.comodos.filter((c) => c.uso !== 'lavabo') }
  const feita = estrategia === 'salao' ? casaDeSalao(semLavabo, quintal !== undefined, porta) : casaEmFaixas(estrategia, semLavabo, quintal !== undefined, porta)
  if (feita === null) return null
  const postos = lote.casaMinima === undefined ? [] : anexosDaCasa(lote, feita, estrategia, anexos, lote.casaMinima, porta)
  if (postos === null) return null
  const sobra = W * H - area(feita.casa) - postos.reduce((s, p) => s + area(p.partes[0]), 0)
  const comodo = sobra === 0 ? null : (quintal?.(sobra) ?? null)
  if (sobra > 0 && comodo === null) return null
  const r = comodo === null ? montarRascunho(W, H, estrategia, lote.ex, feita.postos, feita.passagens) : noLote(lote, { comodo, casa: feita.casa }, estrategia, feita.postos, feita.passagens, postos)
  return r === null ? null : trocarParaOAcesso(r, o, lote.padrao, porta)
}

/** Os anexos do quintal desta casa em faixas, no quadro do lote; `null` = a casa ficou pequena para o lote e eles não cabem. */
function anexosDaCasa(lote: ContextoDaTentativa, { casa, postos }: CasaEmFaixas, estrategia: EstrategiaDaPlanta, anexos: readonly ComodoDoPrograma[], casaMinima: number, porta: number): ComodoPosto[] | null {
  const abre = (c: ComodoDoPrograma): boolean => c.uso === 'cozinha' || c.uso === 'loja' || ANEXOS_DE_TRABALHO.has(c.uso) || (c.uso === 'salaDeEstar' && estrategia === 'salao')
  const daPorta = postos.filter((p) => abre(p.comodo)).map((p) => ({ ...p.partes[0], x: p.partes[0].x + casa.x }))
  const sala = postos.find((p) => p.comodo.uso === 'salaDeEstar')
  return anexosNoQuintal({ W: lote.W, H: lote.H, casa }, anexos, casaMinima, sala === undefined ? 0 : area(sala.partes[0]), daPorta, porta, lote.opcoes.proporcaoMaxima, lote.sorte)
}

/** Uma tentativa da estratégia: o rascunho inteiro, ou `null` (quem chama tenta outra sorte). */
export function tentarEstrategia(estrategia: EstrategiaDaPlanta, doLote: ContextoDaTentativa): Rascunho | null {
  const quintal = doLote.quintal
  // A casa é gerada no retângulo dela e depois vai para o lugar no lote; o `quintal` segue no contexto para os moldes do T.
  const ctx: ContextoDaTentativa = quintal === undefined ? doLote : { ...doLote, W: quintal.casa.w, H: quintal.casa.h, ex: doLote.ex - quintal.casa.x }
  const { W, H, opcoes: o } = ctx
  const util = W * H - circulacaoEstimada(estrategia, W, H, o)
  const valores = alvosNaArea(ctx.comodos.map((c) => naArea(c)), util)
  const alvoDe = new Map<ComodoDoPrograma, number>()
  ctx.comodos.forEach((c, i) => alvoDe.set(c, valores[i]))
  const alvo = (c: ComodoDoPrograma): number => alvoDe.get(c) ?? c.ideal
  const hall = ctx.comodos.find((c) => c.uso === 'hall')
  const moldes = estrategia === 'hallCentral' ? moldesDoHallCentral(ctx, alvo) : hall !== undefined ? moldesComHall(ctx, hall, alvo) : moldesSemHall(ctx, alvo)
  const peso = new Map(moldes.map((m) => [m, m.nota + circulacaoDemais(m, W * H) * PESO_DA_CIRCULACAO]))
  moldes.sort((a, b) => (peso.get(a) ?? a.nota) - (peso.get(b) ?? b.nota))
  const comPorta = quintal === undefined ? [] : moldes.filter((m) => circulacaoNoQuintal(m, quintal.casa, doLote))
  const queServem = comPorta.length > 0 ? comPorta : moldes
  for (const molde of escolherMoldes(queServem, ctx.sorte)) {
    const postos = encherOMolde(molde, ctx)
    if (postos === null) continue
    const r = quintal === undefined ? montarRascunho(W, H, estrategia, ctx.ex, postos, molde.passagens) : noLote(doLote, quintal, estrategia, postos, molde.passagens)
    const trocado = r === null ? null : trocarParaOAcesso(r, o, ctx.padrao, trechoDaPorta(o))
    if (trocado !== null) return trocado
  }
  return null
}

/** Quanto por cento da casa a circulação do molde passa do que a régua aceita (0 = na medida). */
function circulacaoDemais(m: Molde, casas: number): number {
  const dela = m.postos.reduce((s, p) => s + (p.comodo.uso === 'corredor' || p.comodo.uso === 'hall' ? p.partes.reduce((n, q) => n + area(q), 0) : 0), 0)
  return Math.max(0, (dela / casas - NUMEROS_DA_CASA.corredorAte) * 100)
}

/** A circulação do molde chega a uma parede da casa que dá para o quintal (o fundo ou o lado): a porta dele sai dela. */
function circulacaoNoQuintal(m: Molde, casa: Ret, lote: { readonly W: number; readonly H: number }): boolean {
  const toca = (q: Ret): boolean =>
    (casa.h < lote.H && q.y + q.h === casa.h) || (casa.x > 0 && q.x === 0) || (casa.x + casa.w < lote.W && q.x + q.w === casa.w)
  return m.postos.some((p) => (p.comodo.uso === 'corredor' || p.comodo.uso === 'hall') && p.partes.some(toca))
}

/** A casa gerada no retângulo dela, posta no lote com o quintal no resto (o fundo de parede a parede e os lados). */
function noLote(lote: ContextoDaTentativa, quintal: NonNullable<ContextoDaTentativa['quintal']>, estrategia: EstrategiaDaPlanta, postos: readonly ComodoPosto[], passagens: readonly number[], anexos: readonly ComodoPosto[] = []): Rascunho | null {
  const { W, H } = lote
  const { casa, comodo } = quintal
  const inteiras = [
    { x: 0, y: casa.h, w: W, h: H - casa.h },
    { x: 0, y: 0, w: casa.x, h: casa.h },
    { x: casa.x + casa.w, y: 0, w: W - casa.x - casa.w, h: casa.h },
  ].filter((q) => area(q) > 0)
  const partes = anexos.reduce((ps, a) => ps.flatMap((q) => semORet(q, a.partes[0])), inteiras)
  const doLote = postos.map((p) => ({ comodo: p.comodo, partes: p.partes.map((q) => ({ ...q, x: q.x + casa.x })) }))
  const chaves = passagens.map((chave) => {
    const i = chave >> 1
    return 2 * (Math.floor(i / casa.w) * W + (i % casa.w) + casa.x) + (chave & 1)
  })
  return montarRascunho(W, H, estrategia, lote.ex, [...doLote, ...anexos, { comodo, partes }], chaves)
}

/** O que sobra do retângulo `q` sem `a`, em retângulos: as faixas de cima e de baixo de fora a fora, e os lados. */
function semORet(q: Ret, a: Ret): Ret[] {
  const [x1, x2] = [Math.max(q.x, a.x), Math.min(q.x + q.w, a.x + a.w)]
  const [y1, y2] = [Math.max(q.y, a.y), Math.min(q.y + q.h, a.y + a.h)]
  if (x1 >= x2 || y1 >= y2) return [q]
  return [
    { x: q.x, y: q.y, w: q.w, h: y1 - q.y },
    { x: q.x, y: y2, w: q.w, h: q.y + q.h - y2 },
    { x: q.x, y: y1, w: x1 - q.x, h: y2 - y1 },
    { x: x2, y: y1, w: q.x + q.w - x2, h: y2 - y1 },
  ].filter((r) => area(r) > 0)
}

/** Os moldes de uma tentativa: os de melhor nota e alguns sorteados entre os outros. */
function escolherMoldes(moldes: readonly Molde[], sorte: () => number): Molde[] {
  const primeiros = MOLDES_POR_TENTATIVA - MOLDES_SORTEADOS
  const resto = moldes.slice(primeiros)
  const sorteados: Molde[] = []
  for (let k = 0; k < MOLDES_SORTEADOS && resto.length > 0; k += 1) sorteados.push(...resto.splice(Math.floor(sorte() * resto.length), 1))
  return [...moldes.slice(0, primeiros), ...sorteados]
}
