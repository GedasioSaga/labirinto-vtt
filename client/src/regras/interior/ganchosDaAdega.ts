import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDaAdega } from './modelos'

/*
 * A ADEGA: as faixas com número, as opções e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/adega.md` (§4 as regras A-1 a A-16, §6 a densidade); quem os usa é `arrumacaoAdega.ts`
 * e `pecasDaAdega.ts`. Tudo é opção com valor (`OpcoesDaAdega`, em `OpcoesDoArranjo.adega`); ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDaAdega {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças que barram o passo por 100 casas (§6, no catálogo): o piso 16 = D2 (a adega comprida de
 * prateleiras, a mais vazia); o teto 25 = D4 (o porão em L, filas de caixas e barris); o alvo entre os dois, perto de D1
 * (22) e D3 (23). Nos 4 porões o centro é corredor: a mercadoria mora na parede.
 */
export const DENSIDADE_DA_ADEGA: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 16, alvo: 19, teto: 25 },
  medio: { piso: 16, alvo: 21, teto: 25 },
  rico: { piso: 16, alvo: 22, teto: 25 },
}

/** O alvo de peças por 100 casas escolhido pelo mestre; 0 = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DA_ADEGA: FaixaDaAdega = { min: 16, max: 25, padrao: 0 }
/** A-1 e A-11: a boca do barril (as torneiras) e a frente da garrafeira livres, em casas. */
export const BOCA_DO_BARRIL: FaixaDaAdega = { min: 0.5, max: 1.5, padrao: 0.52 }
/** A-3: o corredor central entre as fileiras (o mínimo 1; o comum de 1,5 a 3 não cabe na adega de 4 casas de largura). */
export const CORREDOR_DA_FILEIRA: FaixaDaAdega = { min: 1, max: 3, padrao: 1.02 }
/** A-8: o pé da escada livre (1; o comum de 1,5 a 2). */
export const PE_DA_ESCADA: FaixaDaAdega = { min: 1, max: 2, padrao: 1.02 }
/** A-7: a volta livre da mesa de provar, e a distância da mesa ao tonel ou à fileira (até 1,5). */
export const VOLTA_DA_MESA: FaixaDaAdega = { min: 1, max: 1.5, padrao: 1.02 }

export interface OpcoesDaAdega {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DA_ADEGA`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** A boca livre do barril e da garrafeira (`BOCA_DO_BARRIL`). */
  readonly boca?: number
  /** O corredor da adega de fileiras (`CORREDOR_DA_FILEIRA`). */
  readonly corredor?: number
  /** O pé livre da escada (`PE_DA_ESCADA`). */
  readonly pe?: number
  /** A volta livre da mesa de provar (`VOLTA_DA_MESA`). */
  readonly volta?: number
  /** A escada de mão do porão pobre (A-8); ausente = ligada. */
  readonly escada?: boolean
  /** A mesa de provar da cave rica e da sala de provar (A-7); ausente = ligada. */
  readonly mesa?: boolean
  /** A tina do canto da cave rica (a casa de fazer, A-14); ausente = ligada. */
  readonly tina?: boolean
  /**
   * Os objetos de imagem da adega (3ª volta, 21/12/2026, `lote2DaAdega.ts`; as regras L-1 a L-12 do `adega.md`, "Lote 1
   * e 2"); ausente = ligados. Desligados = a adega de antes, byte a byte (nada do lote gasta a sorte).
   */
  readonly objetosDeImagem?: boolean
}

/** Onde a peça que falta vai, quando existir: o lugar já está na regra. */
export type LugarDoGanchoDaAdega = 'fileira' | 'garrafeira' | 'meio' | 'mesa' | 'junto' | 'fundo' | 'canto' | 'teto' | 'parede' | 'escada'

/** Uma peça que a arrumação da adega QUER e o catálogo ainda não tem (adega.md §5, AF1 a AF11, e os lotes 1 e 2 do estúdio). */
export interface GanchoDaAdega {
  /** O código da §5. */
  readonly codigo: string
  /** O id que a peça terá no catálogo (o do estúdio, `adega-lote1` e `adega-lote2`). */
  readonly id: string
  readonly objeto: string
  /** A medida no catálogo, em casas: largura x fundo (o `casas` do JSON do estúdio). */
  readonly medida: readonly [number, number]
  readonly lugar: LugarDoGanchoDaAdega
  /** As arrumações que a pedem (adega.md §2 e §3). */
  readonly arrumacoes: readonly ArrumacaoDaAdega[]
  /** A regra da §4 que a põe. */
  readonly regra: string
}

/**
 * Os 17 objetos do estúdio (`~/jogos/texturas-labirinto/exportado/adega-lote1` e `-lote2`), como a pesquisa os pediu. Desde
 * a 3ª volta (21/12/2026), 11 deles entram pelo `lote2DaAdega.ts`, pelas regras L-1 a L-9 do `adega.md` ("Lote 1 e 2"),
 * que resolvem as divergências desta lista: a garrafeira só na D, o barril-mesa também na B, a cadeira de barril só na D,
 * a escada de pedra só na C. Ficam de fora a garrafeira dupla e a prensa de vara (L-10, L-11: não cabem com a mesa e o
 * tonel), o suporte de funis (L-12: o catálogo o marca de chão) e as estantes de ânforas (fora do catálogo).
 */
export const GANCHOS_DA_ADEGA: readonly GanchoDaAdega[] = [
  { codigo: 'AF1', id: 'garrafeira', objeto: 'Garrafeira de garrafas deitadas (A)', medida: [1.5, 0.5], lugar: 'garrafeira', arrumacoes: ['garrafas', 'caveRica'], regra: 'A-11: de costas na parede, módulos emendados' },
  { codigo: 'AF1', id: 'garrafeiraB', objeto: 'Garrafeira de garrafas deitadas (B)', medida: [1.5, 0.5], lugar: 'garrafeira', arrumacoes: ['garrafas'], regra: 'A-11: a fila A-B-C-A sem repetir o carimbo' },
  { codigo: 'AF1', id: 'garrafeiraC', objeto: 'Garrafeira de garrafas deitadas (C)', medida: [1.5, 0.5], lugar: 'garrafeira', arrumacoes: ['garrafas'], regra: 'A-11: a fila A-B-C-A sem repetir o carimbo' },
  { codigo: 'AF2', id: 'garrafeiraDupla', objeto: 'Garrafeira dupla solta', medida: [3, 0.8], lugar: 'meio', arrumacoes: ['garrafas'], regra: 'A-11: solta, paralela à parede, 1,6 livre dos 2 lados' },
  { codigo: 'AF3', id: 'prensaDeVara', objeto: 'Prensa de vara', medida: [4, 2], lugar: 'fundo', arrumacoes: ['caveRica'], regra: 'A-14: no canto do fundo, costas a 0,5-1,5, vara paralela, 1,5 livre na frente' },
  { codigo: 'AF4', id: 'barrisEmDuasCamadas', objeto: 'Barris em 2 camadas', medida: [2, 1], lugar: 'fileira', arrumacoes: ['caveRica', 'fileiras'], regra: 'A-5: só de costas na parede, nunca solta' },
  { codigo: 'AF5', id: 'barrilMesa', objeto: 'Barril-mesa de provar', medida: [0.8, 0.8], lugar: 'mesa', arrumacoes: ['caveRica'], regra: 'A-7: diante do tonel, a até 1,5' },
  { codigo: 'AF5', id: 'cadeiraDeBarril', objeto: 'Cadeira de barril', medida: [0.6, 0.6], lugar: 'mesa', arrumacoes: ['garrafas', 'caveRica'], regra: 'A-7: em volta da mesa de provar' },
  { codigo: 'AF6', id: 'cestoDeGarrafas', objeto: 'Cesto de garrafas', medida: [0.5, 0.4], lugar: 'junto', arrumacoes: ['caveRica', 'fileiras', 'garrafas'], regra: 'A-13: colado ao barril, ao pilar ou ao degrau' },
  { codigo: 'AF7', id: 'suporteDeFunis', objeto: 'Suporte de teto com funis e jarros', medida: [1, 1], lugar: 'teto', arrumacoes: ['caveRica', 'porao'], regra: 'A-10: preso à abóbada, sobre a mesa ou a fileira' },
  { codigo: 'AF8', id: 'estanteDeAnforas_v2', objeto: 'Estante de ânforas com berços (A)', medida: [2, 0.75], lugar: 'parede', arrumacoes: ['porao'], regra: 'A-15: de costas, acima do grupo de potes' },
  { codigo: 'AF8', id: 'estanteDeAnforas_v2B', objeto: 'Estante de ânforas com berços (B)', medida: [2, 0.75], lugar: 'parede', arrumacoes: ['porao'], regra: 'A-15: de costas, acima do grupo de potes' },
  { codigo: 'AF9', id: 'moinhoDeMalte', objeto: 'Moinho de malte com moega', medida: [1, 1], lugar: 'meio', arrumacoes: ['caveRica'], regra: 'a casa de fazer: solto, com os sacos na parede' },
  { codigo: 'AF10', id: 'nichoDeCopos', objeto: 'Nicho de parede com copos', medida: [1, 0.3], lugar: 'parede', arrumacoes: ['porao', 'fileiras'], regra: 'na parede, perto da fileira' },
  { codigo: 'AF11', id: 'escadaDePedra', objeto: 'Escada de pedra de porão, fixa', medida: [1.6, 5], lugar: 'escada', arrumacoes: ['caveRica', 'fileiras'], regra: 'A-8: de costas numa parede, o pé livre (1,5 a 2)' },
  { codigo: 'A-1', id: 'barrilNoCavaleteNS', objeto: 'Barril no cavalete com o eixo perpendicular à parede', medida: [0.8, 1.2], lugar: 'fileira', arrumacoes: ['porao'], regra: 'A-1: substitui o de hoje, que está de lado no desenho (a arrumação o gira 90°)' },
]
