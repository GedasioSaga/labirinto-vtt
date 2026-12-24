import type { Faixa } from '../../faixa'
import type { UsoDoComodo } from './programa'

/*
 * OS NÚMEROS DA PLANTA (Cidade viva, parte 5, `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §2.1): a faixa e o padrão de
 * cada um, leves e sem dependência. 1 casa ≈ 1,5 m. Nada embutido: quem chama passa `OpcoesDaPlanta` e o que faltar
 * vem do padrão daqui (`opcoesDaPlanta`).
 */

/** Um tamanho mínimo em casas, o lado curto e o longo (vale em qualquer sentido). */
export type MinimoEmCasas = readonly [number, number]

/** As categorias do mínimo de §2.1. */
export type CategoriaDoMinimo =
  | 'banheiro'
  | 'quartoDeSolteiro'
  | 'quartoDeCasal'
  | 'cozinha'
  | 'sala'
  | 'loja'
  | 'escritorio'
  | 'deposito'
  | 'hall'
  | 'anexo'
  | 'quintal'

/** `minimoDoComodo` de fábrica, em casas, em qualquer sentido. */
export const MINIMO_DO_COMODO: Readonly<Record<CategoriaDoMinimo, MinimoEmCasas>> = {
  banheiro: [2, 2],
  quartoDeSolteiro: [3, 3],
  quartoDeCasal: [3, 4],
  cozinha: [3, 3],
  sala: [4, 4],
  loja: [4, 4],
  escritorio: [3, 3],
  deposito: [2, 2],
  hall: [2, 2],
  anexo: [4, 4],
  quintal: [4, 4],
}

/** As faixas de §2.1. As de número quebrado (o teto pelo ideal, a proporção, as porcentagens) não arredondam. */
export const FAIXAS_DA_PLANTA = {
  /** O teto do cômodo pelo ideal: o teto é a área ideal da variante vezes isto, para baixo. */
  tetoPeloIdeal: { minimo: 1.2, maximo: 2.5, padrao: 1.5 },
  /**
   * O teto calibrado da casa grande (P5.1): quando o crescimento inteiro acaba (os quartos e as despensas a mais do P5.2
   * inclusive) e a casa ainda não fecha, o teto da sala, da cozinha e do jantar, e depois o dos outros, vai até isto
   * vezes o ideal. P5.2 (18/12, volta 2 do conselho da 1ª folha): o padrão caiu de 2,5 para 1,5, o mesmo do
   * `tetoPeloIdeal` (nada estica): com 2,5 o quarto de 12x6 e o jantar de 12x6 viravam galpão com móvel só nas paredes.
   */
  tetoEsticado: { minimo: 1.5, maximo: 3, padrao: 1.5 },
  /**
   * A sala de estar até tantas vezes a área do maior quarto (P5.2: a sala de 14x8 ao lado de quartos de 4x3 era o salão
   * de baile ao lado de cubículos). Bloqueia a planta, como o teto; sem quarto, não vale.
   */
  salaAteOQuarto: { minimo: 1.5, maximo: 4, padrao: 2 },
  /** O hall é passagem, sem móvel: nunca passa disto, em casas (3x3). */
  hallMaximo: { minimo: 4, maximo: 12, padrao: 9 },
  /** O lado maior sobre o menor de cada cômodo; o corredor fica fora. */
  proporcaoMaxima: { minimo: 1.5, maximo: 3, padrao: 2 },
  larguraDoCorredor: { minimo: 1, maximo: 2, padrao: 1 },
  /** Da casa com tantas casas por dentro em diante, o corredor tem 2 de largura (24/12/2026, item 9 do conselho). */
  corredorLargoDesde: { minimo: 100, maximo: 1000, padrao: 200 },
  /** O corredor de 1 casa de largura até tantas em linha reta: mais que isso é túnel. */
  corredorEmLinha: { minimo: 5, maximo: 30, padrao: 8 },
  /** O corredor (e as partes dele) não passa desta porcentagem da casa. */
  corredorMaximo: { minimo: 5, maximo: 25, padrao: 15 },
  /** O corredor que o programa conta antes de existir planta, em porcentagem da casa (a 31x15: 35 casas). */
  corredorEstimado: { minimo: 0, maximo: 25, padrao: 7.5 },
  larguraDaPorta: { minimo: 1, maximo: 2, padrao: 1 },
  /** Casas de parede inteira de cada lado da porta, até o canto. */
  portaLongeDoCanto: { minimo: 0, maximo: 2, padrao: 1 },
  /** A casa com menos casas livres que isto não se divide. */
  casasParaAPlanta: { minimo: 24, maximo: 120, padrao: 40 },
  menorLadoDaPlanta: { minimo: 3, maximo: 10, padrao: 5 },
  /** Acima disto o tipo "Casa de um cômodo só" não aparece. */
  casasDoUmComodo: { minimo: 40, maximo: 160, padrao: 80 },
  /**
   * Porcentagem da casa: a área que os tetos não cobrem (a lista do crescimento acabou; P5.1: nunca vira anexo repetido)
   * acima disto faz o status avisar. Volta 3 do conselho (18/12): o ponto de partida é 15 (o §2.1 dizia 10).
   */
  sobraQueAvisa: { minimo: 0, maximo: 30, padrao: 15 },
  /** Porcentagem da área útil (a casa sem o corredor e o hall): os anexos de trabalho somados até isto (P5.1). */
  anexosAte: { minimo: 10, maximo: 60, padrao: 40 },
  plantasNaTela: { minimo: 4, maximo: 6, padrao: 6 },
  /** Porcentagem das arestas de parede que duas plantas da tela têm de ter diferentes. */
  diferencaMinima: { minimo: 10, maximo: 60, padrao: 30 },
  /** O lado do maior quadrado vazio aceito num cômodo, em casas (só o corredor fica fora). */
  vazioMaximo: { minimo: 4, maximo: 12, padrao: 8 },
  /** A soma dos mínimos vezes isto (a circulação) tem de caber na casa; senão, o programa encolhe. */
  circulacao: { minimo: 1, maximo: 1.6, padrao: 1.25 },
  /** Quantos anexos de trabalho em fila a porta pode atravessar até o cômodo, ele incluído (`acesso.ts`). */
  cadeiaDeAnexos: { minimo: 1, maximo: 3, padrao: 1 },
} satisfies Record<string, Faixa>

/** A hierarquia de acesso (`acesso.ts`): quem pode dar porta para quem. */
export interface HierarquiaDeAcesso {
  readonly ligado: boolean
  /** O anexo de trabalho não se alcança por uma fila de mais anexos que isto (ele incluído); o quintal distribui. */
  readonly cadeiaDeAnexos: number
  /** No rico, o banho também abre para o quarto de casal (a suíte). */
  readonly suite: boolean
  /** Troca a linha de um uso na tabela `ACESSO_DO_USO` (de quem ele pode receber a porta). */
  readonly tabela?: Partial<Record<UsoDoComodo, readonly UsoDoComodo[]>>
}

/** As opções da planta. Tudo opcional: o que falta é o padrão de `FAIXAS_DA_PLANTA` e `MINIMO_DO_COMODO`. */
export interface OpcoesDaPlanta {
  readonly minimoDoComodo?: Partial<Record<CategoriaDoMinimo, MinimoEmCasas>>
  readonly tetoPeloIdeal?: number
  readonly tetoEsticado?: number
  readonly salaAteOQuarto?: number
  readonly hallMaximo?: number
  readonly proporcaoMaxima?: number
  readonly larguraDoCorredor?: number
  readonly corredorLargoDesde?: number
  readonly corredorEmLinha?: number
  readonly corredorMaximo?: number
  readonly corredorEstimado?: number
  readonly larguraDaPorta?: number
  readonly portaLongeDoCanto?: number
  /** A porta entre a entrada, o corredor, a sala, o jantar e a cozinha nasce aberta (`portas.ts`). Ausente = sim. */
  readonly portasAbertas?: boolean
  readonly banheiroNaoAbreNaCozinha?: boolean
  readonly quartoNaoVistoDaRua?: boolean
  readonly casasParaAPlanta?: number
  readonly menorLadoDaPlanta?: number
  readonly casasDoUmComodo?: number
  readonly sobraQueAvisa?: number
  readonly anexosAte?: number
  readonly plantasNaTela?: number
  readonly diferencaMinima?: number
  readonly vazioMaximo?: number
  readonly circulacao?: number
  readonly hierarquiaDeAcesso?: Partial<HierarquiaDeAcesso>
}

/** As opções com todos os campos, dentro das faixas. */
export interface OpcoesResolvidas {
  readonly minimoDoComodo: Readonly<Record<CategoriaDoMinimo, MinimoEmCasas>>
  readonly tetoPeloIdeal: number
  readonly tetoEsticado: number
  readonly salaAteOQuarto: number
  readonly hallMaximo: number
  readonly proporcaoMaxima: number
  readonly larguraDoCorredor: number
  readonly corredorLargoDesde: number
  readonly corredorEmLinha: number
  readonly corredorMaximo: number
  readonly corredorEstimado: number
  readonly larguraDaPorta: number
  readonly portaLongeDoCanto: number
  readonly portasAbertas: boolean
  readonly banheiroNaoAbreNaCozinha: boolean
  readonly quartoNaoVistoDaRua: boolean
  readonly casasParaAPlanta: number
  readonly menorLadoDaPlanta: number
  readonly casasDoUmComodo: number
  readonly sobraQueAvisa: number
  readonly anexosAte: number
  readonly plantasNaTela: number
  readonly diferencaMinima: number
  readonly vazioMaximo: number
  readonly circulacao: number
  readonly hierarquiaDeAcesso: HierarquiaDeAcesso
}

/** O número dentro da faixa, sem arredondar; torto (ausente, NaN, infinito) = o padrão. */
function naFaixa(valor: number | undefined, faixa: Faixa): number {
  if (valor === undefined || !Number.isFinite(valor)) return faixa.padrao
  return Math.min(faixa.maximo, Math.max(faixa.minimo, valor))
}

/** O mesmo, inteiro. */
const inteiroNaFaixa = (valor: number | undefined, faixa: Faixa): number => Math.round(naFaixa(valor, faixa))

/** O mínimo torto (menos de 1 casa, quebrado) volta ao de fábrica; o curto vem primeiro. */
function minimoBom(valor: MinimoEmCasas | undefined, padrao: MinimoEmCasas): MinimoEmCasas {
  if (valor === undefined) return padrao
  const [a, b] = valor
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1 || a > 20 || b > 20) return padrao
  return a <= b ? [a, b] : [b, a]
}

export function opcoesDaPlanta(o: OpcoesDaPlanta = {}): OpcoesResolvidas {
  const F = FAIXAS_DA_PLANTA
  const m = (k: CategoriaDoMinimo): MinimoEmCasas => minimoBom(o.minimoDoComodo?.[k], MINIMO_DO_COMODO[k])
  return {
    minimoDoComodo: {
      banheiro: m('banheiro'),
      quartoDeSolteiro: m('quartoDeSolteiro'),
      quartoDeCasal: m('quartoDeCasal'),
      cozinha: m('cozinha'),
      sala: m('sala'),
      loja: m('loja'),
      escritorio: m('escritorio'),
      deposito: m('deposito'),
      hall: m('hall'),
      anexo: m('anexo'),
      quintal: m('quintal'),
    },
    tetoPeloIdeal: naFaixa(o.tetoPeloIdeal, F.tetoPeloIdeal),
    tetoEsticado: naFaixa(o.tetoEsticado, F.tetoEsticado),
    salaAteOQuarto: naFaixa(o.salaAteOQuarto, F.salaAteOQuarto),
    hallMaximo: inteiroNaFaixa(o.hallMaximo, F.hallMaximo),
    proporcaoMaxima: naFaixa(o.proporcaoMaxima, F.proporcaoMaxima),
    larguraDoCorredor: inteiroNaFaixa(o.larguraDoCorredor, F.larguraDoCorredor),
    corredorLargoDesde: inteiroNaFaixa(o.corredorLargoDesde, F.corredorLargoDesde),
    corredorEmLinha: inteiroNaFaixa(o.corredorEmLinha, F.corredorEmLinha),
    corredorMaximo: naFaixa(o.corredorMaximo, F.corredorMaximo),
    corredorEstimado: naFaixa(o.corredorEstimado, F.corredorEstimado),
    larguraDaPorta: inteiroNaFaixa(o.larguraDaPorta, F.larguraDaPorta),
    portaLongeDoCanto: inteiroNaFaixa(o.portaLongeDoCanto, F.portaLongeDoCanto),
    portasAbertas: o.portasAbertas ?? true,
    banheiroNaoAbreNaCozinha: o.banheiroNaoAbreNaCozinha ?? true,
    quartoNaoVistoDaRua: o.quartoNaoVistoDaRua ?? true,
    casasParaAPlanta: inteiroNaFaixa(o.casasParaAPlanta, F.casasParaAPlanta),
    menorLadoDaPlanta: inteiroNaFaixa(o.menorLadoDaPlanta, F.menorLadoDaPlanta),
    casasDoUmComodo: inteiroNaFaixa(o.casasDoUmComodo, F.casasDoUmComodo),
    sobraQueAvisa: naFaixa(o.sobraQueAvisa, F.sobraQueAvisa),
    anexosAte: naFaixa(o.anexosAte, F.anexosAte),
    plantasNaTela: inteiroNaFaixa(o.plantasNaTela, F.plantasNaTela),
    diferencaMinima: naFaixa(o.diferencaMinima, F.diferencaMinima),
    vazioMaximo: inteiroNaFaixa(o.vazioMaximo, F.vazioMaximo),
    circulacao: naFaixa(o.circulacao, F.circulacao),
    hierarquiaDeAcesso: {
      ligado: o.hierarquiaDeAcesso?.ligado ?? true,
      cadeiaDeAnexos: inteiroNaFaixa(o.hierarquiaDeAcesso?.cadeiaDeAnexos, F.cadeiaDeAnexos),
      suite: o.hierarquiaDeAcesso?.suite ?? true,
      ...(o.hierarquiaDeAcesso?.tabela === undefined ? {} : { tabela: o.hierarquiaDeAcesso.tabela }),
    },
  }
}
