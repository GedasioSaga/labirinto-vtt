import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDoBanheiro } from './modelos'

/*
 * O BANHEIRO: as faixas com número, as opções e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/banheiro.md` (§4 as regras B-1 a B-16, §6 a densidade); quem os usa é
 * `arrumacaoBanheiro.ts` e `pecasDoBanheiro.ts`. Tudo é opção com valor (`OpcoesDoBanheiro`, em
 * `OpcoesDoArranjo.banheiro`); ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDoBanheiro {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças que barram o passo por 100 casas (o tapete não conta), por riqueza (§6, no catálogo): o piso 31 =
 * B12 (o coletivo do Fort Apache, 31, o mais vazio); o teto 114 = B2 (o mínimo da USDA, 114, o mais cheio); o alvo, entre
 * os dois e perto do B32 (49) e do B3 (84): o banheiro grande é menos cheio que o pequeno, e o alvo nunca fica abaixo de
 * 3 peças (o vaso, a pia e o banho).
 */
export const DENSIDADE_DO_BANHEIRO: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 31, alvo: 38, teto: 114 },
  medio: { piso: 31, alvo: 42, teto: 114 },
  rico: { piso: 31, alvo: 46, teto: 114 },
}

/** O alvo de peças por 100 casas escolhido pelo mestre; 0 = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DO_BANHEIRO: FaixaDoBanheiro = { min: 30, max: 115, padrao: 0 }
/** B-1: a frente livre do vaso, em casas (1 casa; sem lugar, `FRENTE_MINIMA_DO_VASO`, os 2 pés da USDA, B5). */
export const FRENTE_DO_VASO: FaixaDoBanheiro = { min: 0.62, max: 1.5, padrao: 1.02 }
export const FRENTE_MINIMA_DO_VASO = 0.62
/** B-1: a folga de cada lado do vaso, até a parede ou o móvel (0,25; o mínimo visto é 0,1). */
export const LADO_DO_VASO: FaixaDoBanheiro = { min: 0.12, max: 0.5, padrao: 0.27 }
/** B-2: a frente livre da pia e a folga até a parede do lado. */
export const FRENTE_DA_PIA: FaixaDoBanheiro = { min: 1.02, max: 1.5, padrao: 1.02 }
export const LADO_DA_PIA: FaixaDoBanheiro = { min: 0.17, max: 0.5, padrao: 0.17 }
/** B-3 e B-11: a faixa livre ao longo do lado aberto da banheira e da tina (0,8 x 0,5). */
export const ACESSO_DO_BANHO: FaixaDoBanheiro = { min: 0.52, max: 1.02, padrao: 0.52 }
/** B-4: a entrada livre do box. */
export const ENTRADA_DO_BOX: FaixaDoBanheiro = { min: 0.82, max: 1.2, padrao: 0.82 }
/** B-7: a toalha a até isto da beira do banho, do box ou da pia; B-11: o fogo a até isto da tina. */
export const TOALHA_DO_BANHO = 0.95
export const FOGO_DA_TINA = 0.95

export interface OpcoesDoBanheiro {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DO_BANHEIRO`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** A frente livre do vaso (`FRENTE_DO_VASO`). */
  readonly frenteDoVaso?: number
  /** A folga de cada lado do vaso (`LADO_DO_VASO`). */
  readonly ladoDoVaso?: number
  /** A frente livre da pia (`FRENTE_DA_PIA`). */
  readonly frenteDaPia?: number
  /** A folga da pia até a parede do lado (`LADO_DA_PIA`). */
  readonly ladoDaPia?: number
  /** A faixa livre do lado aberto do banho (`ACESSO_DO_BANHO`). */
  readonly acessoDoBanho?: number
  /** A entrada livre do box (`ENTRADA_DO_BOX`). */
  readonly entradaDoBox?: number
  /** O banho (a banheira, a tina, o box); ausente = ligado. Desligado = só o vaso, a pia e o resto. */
  readonly banho?: boolean
  /** O tapete na frente do banho (B-8); ausente = ligado. */
  readonly tapete?: boolean
  /** O box ao lado da banheira na suíte rica (B39); ausente = ligado. */
  readonly boxDaSuite?: boolean
  /**
   * Os objetos de imagem do catálogo (3ª volta, 20/12/2026, `lote2DoBanheiro.ts`, banheiro.md "Lote 1 e 2"); ausente =
   * ligado. Desligado = o banheiro de antes, igual byte a byte.
   */
  readonly objetosDeImagem?: boolean
}

/** Onde a peça que falta vai, quando existir: o lugar já está na regra. */
export type LugarDoGanchoDoBanheiro = 'vaso' | 'pia' | 'acimaDaPia' | 'banho' | 'nicho' | 'cabeceira' | 'juntoDaPia' | 'chao' | 'fila' | 'parede' | 'canto' | 'nichoDoMuro'

/** Uma peça que a arrumação do banheiro QUER e o catálogo ainda não tem (banheiro.md §5, BF1 a BF16). */
export interface GanchoDoBanheiro {
  /** O código da §5. */
  readonly codigo: string
  /** O id que a peça terá no catálogo (o do estúdio, `banheiro-lote1` e `banheiro-lote2`). */
  readonly id: string
  readonly objeto: string
  /** A medida no catálogo, em casas: largura x fundo (o `casas` do JSON do estúdio). */
  readonly medida: readonly [number, number]
  /** A pegada do móvel quando é menor que a imagem (o aquecedor, o fogão de pedras). */
  readonly pegadaDoMovel?: readonly [number, number]
  readonly lugar: LugarDoGanchoDoBanheiro
  /** As arrumações que a pedem. */
  readonly arrumacoes: readonly ArrumacaoDoBanheiro[]
  /** A peça do catálogo de hoje que faz o papel dela (≈), quando há. */
  readonly noLugarDe?: string
  readonly referencias: string
  /** Conta como peça de chão na régua e barra o passo; o que pende da parede, não. */
  readonly deChao: boolean
  /** Já desenhada no estúdio (lote 1 ou 2), sem o OK do dono. */
  readonly desenhado: boolean
  /** A regra de encaixe que a arte entregou, quando há. */
  readonly encaixe?: string
  /** O que a sala precisa ter para a peça entrar (a regra ainda não confere: o gancho espera). */
  readonly condicao?: string
}

/**
 * OS GANCHOS: o que cada arrumação quer e o catálogo de hoje não tem. 20 objetos estão DESENHADOS no estúdio
 * (`~/jogos/texturas-labirinto/exportado/banheiro-lote1` e `-lote2`), sem o OK do dono, e o labrum e o suporte de bacia
 * nem isso: nenhum entra no arranjo. Quando entrarem, o lugar já existe na regra: a pia de coluna e a pia dupla no do
 * `gabineteDeBanheiro`, a caixa-sanitária no da `privada`, a banheira de pés e a embutida no da banheira, as baias e a
 * latrina de banco na fila de vasos do coletivo, o banco de sauna no do `bancoCorrido`, o fogão de pedras no do braseiro.
 */
export const GANCHOS_DO_BANHEIRO: readonly GanchoDoBanheiro[] = [
  { codigo: 'BF1', id: 'banheiraDePes', objeto: 'Banheira de pés de garra', medida: [1.7, 0.8], lugar: 'banho', arrumacoes: ['quartoDeBanho', 'moderno'], noLugarDe: 'banheira', referencias: 'B33, B13', deChao: true, desenhado: true, encaixe: 'o lado maior a 0,1-0,2 da parede e a cabeceira num canto (B-3); o aquecedor cola na cabeceira' },
  { codigo: 'BF2', id: 'piaDeColuna', objeto: 'Pia de louça de coluna', medida: [0.6, 0.5], lugar: 'pia', arrumacoes: ['quartoDeBanho', 'moderno'], noLugarDe: 'gabineteDeBanheiro', referencias: 'B7, B33, B37, B38', deChao: true, desenhado: true, encaixe: 'costas a 0; 0,15 ou mais da parede do lado; 1 casa livre na frente (B-2)' },
  { codigo: 'BF3', id: 'piaDupla', objeto: 'Bancada de 2 cubas', medida: [1.7, 0.6], lugar: 'pia', arrumacoes: ['quartoDeBanho', 'moderno'], noLugarDe: 'gabineteDeBanheiro', referencias: 'B34, B36', deChao: true, desenhado: true, encaixe: 'costas a 0, as cubas de centro a centro 0,84 (B-13)', condicao: 'só na riqueza rica' },
  { codigo: 'BF4', id: 'caixaSanitaria', objeto: 'Caixa-sanitária de madeira, fechada', medida: [0.6, 0.5], lugar: 'vaso', arrumacoes: ['tinaELatrina'], noLugarDe: 'privada', referencias: 'B42, B43, B47', deChao: true, desenhado: true, encaixe: 'costas na parede, perto de um canto' },
  { codigo: 'BF4', id: 'caixaSanitariaAberta', objeto: 'Caixa-sanitária aberta, com o penico', medida: [0.6, 0.5], lugar: 'vaso', arrumacoes: ['tinaELatrina'], noLugarDe: 'privada', referencias: 'B42, B43', deChao: true, desenhado: true, encaixe: 'a mesma da fechada, com a tampa erguida na faixa norte' },
  { codigo: 'BF5', id: 'baciaDePes', objeto: 'Bacia de pés de faiança', medida: [0.6, 0.45], lugar: 'chao', arrumacoes: ['quartoDeBanho'], referencias: 'B40, B31, B32, B33', deChao: true, desenhado: true, encaixe: 'no chão junto do lavatório, da banheira ou da cadeira' },
  { codigo: 'BF5', id: 'baciaDePesDeZinco', objeto: 'Bacia de pés de zinco', medida: [0.6, 0.45], lugar: 'chao', arrumacoes: ['tinaELatrina', 'quartoDeBanho'], referencias: 'B40', deChao: true, desenhado: true, encaixe: 'a mesma da de faiança, na casa média e pobre' },
  { codigo: 'BF6', id: 'aquecedorDeBanho', objeto: 'Aquecedor de banho de cobre', medida: [0.5, 0.5], pegadaDoMovel: [0.36, 0.42], lugar: 'cabeceira', arrumacoes: ['quartoDeBanho'], referencias: 'B41, B40, B12', deChao: true, desenhado: true, encaixe: 'colado na cabeceira da banheira (0-0,3, B-12); a 1 casa ou mais da toalha' },
  { codigo: 'BF7', id: 'latrinaDeParede', objeto: 'Latrina de parede de castelo (garderobe)', medida: [1, 1.5], lugar: 'nichoDoMuro', arrumacoes: ['tinaELatrina', 'coletivo'], referencias: 'B14, B15, B17, B45', deChao: false, desenhado: true, encaixe: 'o assento a 0 da face de fora; a boca abre para o cômodo (B-9)', condicao: 'só no muro EXTERNO com 1,5 casa de espessura (o nicho sai dele); a parede de 12/20/32 px de hoje não tem' },
  { codigo: 'BF8', id: 'latrinaDeBanco', objeto: 'Latrina coletiva de banco (tábua de 4 furos)', medida: [3, 0.6], lugar: 'fila', arrumacoes: ['coletivo'], noLugarDe: 'privada', referencias: 'B16, B18', deChao: true, desenhado: true, encaixe: 'costas na parede, de preferência a de fora; 1 casa livre na frente (B-10)', condicao: 'só no coletivo medieval, parede de 3 casas livre' },
  { codigo: 'BF9', id: 'baiaDePrivada', objeto: 'Baia de privada com divisórias', medida: [1, 1.3], lugar: 'fila', arrumacoes: ['coletivo'], noLugarDe: 'vasoSanitarioModerno', referencias: 'B12', deChao: true, desenhado: true, encaixe: 'em fila numa parede, 1 casa por baia; as divisórias emendam a oeste e a leste (B-10)', condicao: 'só no coletivo moderno' },
  { codigo: 'BF10', id: 'mictorioDeCalha', objeto: 'Mictório de calha', medida: [2.5, 0.4], lugar: 'fila', arrumacoes: ['coletivo'], referencias: 'B12', deChao: true, desenhado: true, encaixe: 'de costas numa parede só dele, longe das pias; 1 casa livre na frente (B-10)', condicao: 'só no coletivo moderno' },
  { codigo: 'BF11', id: 'bancoDeSauna', objeto: 'Banco de sauna em 2 degraus', medida: [2, 1], lugar: 'parede', arrumacoes: ['coletivo'], noLugarDe: 'bancoCorrido', referencias: 'B46, B29', deChao: true, desenhado: true, encaixe: 'de costas na parede; os lances emendam em fila (B-14)' },
  { codigo: 'BF11', id: 'bancoDeSaunaComBetula', objeto: 'Banco de sauna com o feixe de bétula', medida: [2, 1], lugar: 'parede', arrumacoes: ['coletivo'], noLugarDe: 'bancoCorrido', referencias: 'B46', deChao: true, desenhado: true, encaixe: '1 lance assim na fila dos bancos' },
  { codigo: 'BF11', id: 'fogaoDePedras', objeto: 'Fogão de sauna (kiuas)', medida: [0.7, 0.7], pegadaDoMovel: [0.57, 0.65], lugar: 'canto', arrumacoes: ['coletivo'], noLugarDe: 'braseiro', referencias: 'B46, B29', deChao: true, desenhado: true, encaixe: 'no canto, 2 lados a 0-0,3; o banco a 0,3 ou mais (B-14)' },
  { codigo: 'BF12', id: 'tinaComDossel', objeto: 'Tina de aduelas com dossel', medida: [2, 1.5], lugar: 'banho', arrumacoes: ['coletivo', 'quartoDeBanho'], noLugarDe: 'tinaDeMadeira', referencias: 'B25', deChao: true, desenhado: true, encaixe: 'o dossel de costas na parede, a frente livre para servir', condicao: 'só na riqueza rica (a casa de banhos)' },
  { codigo: 'BF13', id: 'labrum', objeto: 'Bacia de pé das termas', medida: [1, 1], lugar: 'nichoDoMuro', arrumacoes: ['coletivo'], referencias: 'B18', deChao: true, desenhado: false, encaixe: 'no nicho de uma ponta, a 0 da curva (B-15)', condicao: 'as termas: sala com nicho redondo' },
  { codigo: 'BF14', id: 'mesaDeBanhoDoBebe', objeto: 'Mesa de banho do bebê', medida: [1, 0.6], lugar: 'parede', arrumacoes: ['moderno'], referencias: 'B3, B4', deChao: true, desenhado: true, encaixe: 'costas na parede, perto da pia' },
  { codigo: 'BF15', id: 'cavaleteDeToalha', objeto: 'Cavalete de toalha solto', medida: [0.6, 0.3], lugar: 'juntoDaPia', arrumacoes: ['quartoDeBanho'], noLugarDe: 'toalheiro', referencias: 'B49, B30', deChao: true, desenhado: true, encaixe: 'colado no lavatório ou ao lado da banheira, a 1 casa ou menos (B-7); a 1 casa ou mais do aquecedor (B-12)' },
  { codigo: 'BF15', id: 'suporteDeBacia', objeto: 'Suporte de bacia de tripé', medida: [0.4, 0.4], lugar: 'juntoDaPia', arrumacoes: ['quartoDeBanho'], noLugarDe: 'lavatorioComJarro', referencias: 'B48', deChao: true, desenhado: false },
  { codigo: 'BF16', id: 'banheiraEmbutida', objeto: 'Banheira embutida de parede a parede', medida: [2, 0.8], lugar: 'nicho', arrumacoes: ['quartoDeBanho', 'moderno'], noLugarDe: 'banheiraModerna', referencias: 'B30, B31, B34, B36, B38, B2', deChao: true, desenhado: true, encaixe: 'norte, oeste e leste a 0, de parede a parede (B-3)', condicao: 'o nicho de 2 casas de largura por dentro' },
  { codigo: 'F10', id: 'espelhoRedondo', objeto: 'Espelho redondo de parede', medida: [0.6, 0.15], lugar: 'acimaDaPia', arrumacoes: ['quartoDeBanho', 'moderno'], referencias: 'B30, B33, B34', deChao: false, desenhado: true, encaixe: 'centrado na pia, a ±0,1 do centro dela (B-2); não ocupa chão' },
  { codigo: 'F10', id: 'espelhoRetangular', objeto: 'Espelho retangular de moldura entalhada', medida: [0.8, 0.15], lugar: 'acimaDaPia', arrumacoes: ['quartoDeBanho', 'moderno'], referencias: 'B30, B36, B37', deChao: false, desenhado: true, encaixe: 'centrado na pia ou na pia dupla (B-2); não ocupa chão' },
]
