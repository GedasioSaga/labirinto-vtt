import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDaCozinha } from './modelos'

/*
 * A COZINHA: as faixas com número, as opções e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/cozinha.md` (§4 as regras C-1 a C-16, §6 a densidade); quem os usa é
 * `arrumacaoCozinha.ts` e `linhaDaCozinha.ts`. Tudo é opção com valor (`OpcoesDaCozinha`, em
 * `OpcoesDoArranjo.cozinha`); ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDaCozinha {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças de chão por 100 casas (cada módulo de bancada e cada assento contam; o que pende da parede e o
 * de cima da mesa, não), por riqueza (§6, no catálogo): o piso 16 = C17 (Alturiak, a cozinha comprida de Dyson, 15, a
 * mais vazia) + 1; o teto 42 = C19 (a cozinha em U da USDA, 43, a mais cheia) - 1; o alvo, entre os dois: 26 no pobre
 * (C32, 22, e C18, 33), 32 no médio (a cozinha em L ou U conta cada módulo) e 30 no rico (peças maiores: a lareira de
 * coifa, a ilha).
 */
export const DENSIDADE_DA_COZINHA: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 16, alvo: 26, teto: 42 },
  medio: { piso: 16, alvo: 32, teto: 42 },
  rico: { piso: 16, alvo: 30, teto: 42 },
}

/** O alvo de peças por 100 casas escolhido pelo mestre; 0 = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DA_COZINHA: FaixaDaCozinha = { min: 10, max: 45, padrao: 0 }
/** C-2: a boca do fogo livre, em casas, na largura dele. */
export const BOCA_DO_FOGO: FaixaDaCozinha = { min: 1, max: 2, padrao: 1.02 }
/** C-5: a passagem na frente da fila (bancada, pia, armário, geladeira), em casas. */
export const FRENTE_DA_FILA: FaixaDaCozinha = { min: 1, max: 2, padrao: 1.02 }
/** C-6: a água (a pia; no medieval, o balde) a até isto do fogo, centro a centro, em casas. */
export const AGUA_DO_FOGO: FaixaDaCozinha = { min: 1.5, max: 4, padrao: 2.9 }
/** C-9: a volta livre da mesa (a de preparo, a ilha, a de refeição), em casas. */
export const VOLTA_DA_MESA: FaixaDaCozinha = { min: 1, max: 2, padrao: 1.02 }
/** C-1: o fogo fica a pelo menos isto da porta (o vão, em linha reta), em casas: nunca ao lado imediato dela. */
export const FOGO_DA_PORTA = 1

export interface OpcoesDaCozinha {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DA_COZINHA`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** A boca livre do fogo (`BOCA_DO_FOGO`). */
  readonly boca?: number
  /** A frente livre da fila (`FRENTE_DA_FILA`). */
  readonly frente?: number
  /** A água a até isto do fogo (`AGUA_DO_FOGO`). */
  readonly agua?: number
  /** A volta livre da mesa (`VOLTA_DA_MESA`). */
  readonly voltaDaMesa?: number
  /** A ilha da cozinha moderna rica (C30, C31); ausente = ligada. */
  readonly ilha?: boolean
  /** A lenha junto do fogo (C-3); ausente = ligada. */
  readonly lenha?: boolean
  /** A mesa de refeição da cozinha moderna média e pobre (C-10); ausente = ligada. */
  readonly mesa?: boolean
  /**
   * Os objetos de imagem da cozinha (3ª volta, 20/12/2026, `lote2DaCozinha.ts`; as regras L-1 a L-16 de `cozinha.md`);
   * ausente = ligados; `false` = a cozinha de antes, igual byte a byte.
   */
  readonly objetosDeImagem?: boolean
}

/** L-4, L-6, L-7 (3ª volta): os fogões de imagem, que fazem o fogo da D (C-1, C-2) como o `fogao` de antes. */
export const FOGOES_DE_IMAGEM: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['fogaoALenhaDeFerro', 'fogaoAGas', 'fogaoVitoriano'])

/** Onde a peça que falta vai, quando existir: o lugar já está na regra. */
export type LugarDoGanchoDaCozinha = 'fila' | 'cantoDaFila' | 'fogoDaFila' | 'juntoDoFogo' | 'bocaDoFogo' | 'nichoDaChamine' | 'paredePertoDoFogo' | 'paredeDoFundo' | 'teto' | 'solta' | 'naMesa'

/** Uma peça que a arrumação da cozinha QUER e o catálogo ainda não tem (cozinha.md §5, CF1 a CF15). */
export interface GanchoDaCozinha {
  /** O código da §5. */
  readonly codigo: string
  /** O id que a peça terá no catálogo (o do estúdio, `cozinha-lote1` e `cozinha-lote2`). */
  readonly id: string
  readonly objeto: string
  /** A medida no catálogo, em casas: largura x fundo (o `casas` do JSON do estúdio). */
  readonly medida: readonly [number, number]
  /** A pegada do móvel quando é menor que a imagem (a ilha: o tampo; a barra: o ferro). */
  readonly pegadaDoMovel?: readonly [number, number]
  readonly lugar: LugarDoGanchoDaCozinha
  /** As arrumações que a pedem. */
  readonly arrumacoes: readonly ArrumacaoDaCozinha[]
  /** A peça do catálogo de hoje que faz o papel dela (≈), quando há. */
  readonly noLugarDe?: string
  readonly referencias: string
  /** Conta como peça de chão na régua e barra o passo; o que pende da parede ou do teto, não. */
  readonly deChao: boolean
  /** Já desenhada no estúdio (lote 1 ou 2), sem o OK do dono. */
  readonly desenhado: boolean
  /** A regra de encaixe que a arte entregou, quando há. */
  readonly encaixe?: string
}

/**
 * OS GANCHOS: o que cada arrumação quer e o catálogo de antes não tinha. 20 objetos foram DESENHADOS no estúdio
 * (`~/jogos/texturas-labirinto/exportado/cozinha-lote1` e `-lote2`) e a coluna de forno (CF14) não. Desde a 3ª volta
 * (20/12/2026), 12 dos 16 que o catálogo traz entram no arranjo por `lote2DaCozinha.ts`, pelas regras L-1 a L-14 de
 * (fora: a bancada de canto, CF1, L-3: no canto do L ela só se alcança pela quina, e a chegada a pé é por casa vizinha;
 * o espeto e o aro, L-15 e L-16, pelo catálogo)
 * `cozinha.md` ("Lote 1 e 2: onde cada objeto vai"), onde estão também as divergências com esta lista, resolvidas: os
 * fogões de ferro e vitoriano só na D (o catálogo os marca modernos), a caixa de lenha só na D pobre, a prateleira de
 * pratos só na C, a barra de panelas na parede livre, a trempe na A e na B, o forno de pão na parede do lado da
 * lareira (C-15). Ficam como gancho: o espeto e o aro de caça (L-15, L-16: o catálogo não os desenha por cima), a pia
 * de pedra e o armário alto (as 2 versões de cada, fora do catálogo pela curadoria) e a coluna de forno.
 */
export const GANCHOS_DA_COZINHA: readonly GanchoDaCozinha[] = [
  { codigo: 'CF1', id: 'bancadaModular', objeto: 'Bancada modular de cozinha', medida: [1, 0.6], lugar: 'fila', arrumacoes: ['bancadaEmLinha'], noLugarDe: 'armario', referencias: 'C19, C20, C24, C25, C30', deChao: true, desenhado: true, encaixe: 'o tampo emenda sem costura no vizinho a leste ou a oeste (veio de 1 casa)' },
  { codigo: 'CF1', id: 'bancadaModularB', objeto: 'Bancada modular (versão B)', medida: [1, 0.6], lugar: 'fila', arrumacoes: ['bancadaEmLinha'], noLugarDe: 'armario', referencias: 'C19, C20', deChao: true, desenhado: true, encaixe: 'alterna com a A na mesma fila' },
  { codigo: 'CF1', id: 'bancadaDeCanto', objeto: 'Peça de canto da bancada (o L)', medida: [0.6, 0.6], lugar: 'cantoDaFila', arrumacoes: ['bancadaEmLinha'], referencias: 'C19, C30, C32', deChao: true, desenhado: true, encaixe: 'canto noroeste do L: paredes ao norte e a oeste; emenda no 1º módulo de cada perna' },
  { codigo: 'CF2', id: 'fogaoAGas', objeto: 'Fogão a gás de 4 bocas', medida: [0.8, 0.7], lugar: 'fogoDaFila', arrumacoes: ['bancadaEmLinha'], noLugarDe: 'fogao', referencias: 'C25, C24, C30, C34', deChao: true, desenhado: true, encaixe: 'costas na parede, na linha da bancada; 1 casa livre na frente' },
  { codigo: 'CF3', id: 'fogaoALenhaDeFerro', objeto: 'Fogão a lenha de ferro com pés e cano', medida: [1, 0.7], lugar: 'fogoDaFila', arrumacoes: ['bancadaEmLinha', 'lareiraEMesa'], noLugarDe: 'fogao', referencias: 'C26, C20, C32', deChao: true, desenhado: true, encaixe: 'o corpo a 0,05-0,1 da parede, o cano até a borda norte (C-1: costas a 0,1-0,3)' },
  { codigo: 'CF3', id: 'caixaDeLenha', objeto: 'Caixa de lenha', medida: [0.7, 0.5], lugar: 'juntoDoFogo', arrumacoes: ['bancadaEmLinha', 'lareiraEMesa'], noLugarDe: 'troncos', referencias: 'C20', deChao: true, desenhado: true, encaixe: 'colada ao lado do fogão, do lado da fornalha (C-3)' },
  { codigo: 'CF4', id: 'fogaoVitoriano', objeto: 'Fogão vitoriano (range de ferro)', medida: [1.6, 0.7], lugar: 'nichoDaChamine', arrumacoes: ['fogoLargo', 'lareiraEMesa'], noLugarDe: 'lareira', referencias: 'C28', deChao: true, desenhado: true, encaixe: 'costas na parede ou no nicho da chaminé; 1 casa livre na frente (C-2)' },
  { codigo: 'CF5', id: 'piaDePedra', objeto: 'Pia de pedra com bacia e escoadouro', medida: [1, 0.5], lugar: 'paredePertoDoFogo', arrumacoes: ['lareiraEMesa', 'fogoLargo', 'fogoDeCanto'], noLugarDe: 'balde', referencias: 'C10, C17', deChao: true, desenhado: true, encaixe: 'costas na parede; sob a janela, se houver (C-7)' },
  { codigo: 'CF5', id: 'piaDePedra_v2', objeto: 'Pia de pedra (v2, laje de arenito)', medida: [1, 0.5], lugar: 'paredePertoDoFogo', arrumacoes: ['lareiraEMesa', 'fogoLargo'], noLugarDe: 'balde', referencias: 'C10, C17', deChao: true, desenhado: true },
  { codigo: 'CF6', id: 'armarioAlto', objeto: 'Armário de cozinha alto (guarda-comida)', medida: [1, 0.6], lugar: 'paredePertoDoFogo', arrumacoes: ['fogoDeCanto', 'bancadaEmLinha'], referencias: 'C7, C26', deChao: true, desenhado: true, encaixe: 'costas na parede, no canto se der (C7); a até 3 casas do fogo (C-11)' },
  { codigo: 'CF6', id: 'armarioAlto_v2', objeto: 'Armário alto de cozinha (v2)', medida: [1, 0.6], lugar: 'paredePertoDoFogo', arrumacoes: ['fogoDeCanto', 'lareiraEMesa'], referencias: 'C7', deChao: true, desenhado: true },
  { codigo: 'CF7', id: 'prateleiraDePratos', objeto: 'Prateleira de pratos de parede (2 fileiras)', medida: [2, 0.3], lugar: 'paredeDoFundo', arrumacoes: ['fogoLargo', 'lareiraEMesa'], noLugarDe: 'prateleiraDePotes', referencias: 'C3, C1, C4', deChao: false, desenhado: true, encaixe: 'de parede (C-12): a 0 da face, não ocupa chão' },
  { codigo: 'CF8', id: 'espetoDaLareira', objeto: 'Espeto da lareira (cães de ferro e espeto)', medida: [1.6, 0.5], lugar: 'bocaDoFogo', arrumacoes: ['fogoLargo', 'lareiraEMesa'], referencias: 'C4, C1', deChao: false, desenhado: true, encaixe: 'dentro da boca da lareira: não tapa a boca livre (C-2)' },
  { codigo: 'CF9', id: 'trempeComPanela', objeto: 'Trempe de ferro com panela', medida: [0.6, 0.6], lugar: 'bocaDoFogo', arrumacoes: ['fogoDeCanto', 'fogoLargo'], noLugarDe: 'caldeirao', referencias: 'C2, C6', deChao: true, desenhado: true, encaixe: 'dentro da boca ou junto dela (C-3)' },
  { codigo: 'CF10', id: 'cepoDeCortar', objeto: 'Cepo de cortar com cutelo', medida: [0.6, 0.6], lugar: 'paredePertoDoFogo', arrumacoes: ['fogoDeCanto', 'lareiraEMesa', 'fogoLargo'], referencias: 'C9, C2', deChao: true, desenhado: true, encaixe: 'encostado na parede ou junto da mesa de preparo (C-14)' },
  { codigo: 'CF11', id: 'barraDePanelas', objeto: 'Barra de panelas de parede', medida: [1.5, 0.3], pegadaDoMovel: [1.5, 0.2], lugar: 'paredePertoDoFogo', arrumacoes: ['lareiraEMesa', 'bancadaEmLinha'], referencias: 'C10, C25, C40', deChao: false, desenhado: true, encaixe: 'de parede: acima da bancada, do fogão ou da mesa encostada, a até 3 casas do fogo' },
  { codigo: 'CF12', id: 'aroDeCaca', objeto: 'Aro do teto com caça', medida: [1, 1], lugar: 'teto', arrumacoes: ['fogoLargo'], referencias: 'C4', deChao: false, desenhado: true, encaixe: 'de teto: sobre a mesa de preparo, a 1 casa ou mais da boca do fogo (C-13)' },
  { codigo: 'CF13', id: 'ilhaDeCozinha', objeto: 'Ilha de cozinha com 2 banquetas', medida: [2, 1], pegadaDoMovel: [2, 0.7], lugar: 'solta', arrumacoes: ['bancadaEmLinha'], noLugarDe: 'balcao', referencias: 'C30, C31', deChao: true, desenhado: true, encaixe: 'solta, paralela à fila, a ~1 casa dela; o tampo na faixa norte, as banquetas na sul' },
  { codigo: 'CF14', id: 'colunaDeForno', objeto: 'Coluna de forno embutido', medida: [0.6, 0.6], lugar: 'fila', arrumacoes: ['bancadaEmLinha'], referencias: 'C31', deChao: true, desenhado: false, encaixe: 'costas na parede, na ponta da fila (C-8)' },
  { codigo: 'CF15', id: 'cadeiraDeBebe', objeto: 'Cadeira alta de bebê', medida: [0.5, 0.6], lugar: 'naMesa', arrumacoes: ['bancadaEmLinha'], referencias: 'C27', deChao: true, desenhado: true, encaixe: 'junto da mesa de refeição, a bandeja virada para ela (C-10)' },
  { codigo: '§1', id: 'fornoDePaoDeParede', objeto: 'Forno de pão de parede', medida: [1.5, 1.2], lugar: 'juntoDoFogo', arrumacoes: ['fogoLargo', 'lareiraEMesa'], noLugarDe: 'fornoDePao', referencias: 'como-se-mobilia-um-comodo.md (nenhuma das 41 imagens)', deChao: true, desenhado: true, encaixe: 'a cúpula sai da parede, ao lado da lareira; a boca com 1 casa livre (C-2)' },
]
