/** O ambiente: período do dia, neblina, partículas, efeitos, vento e relâmpago (saíram do `types/map.ts`, Fase 3). */

import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'

/**
 * DIA/TARDE/NOITE: o período da sessão (`Adventure.periodo`) e o de uma cena
 * (`MapData.periodoFixo`). Quem diz o período de uma cena é `lib/periodo.ts`
 * (`periodoDaCena`). O 'manha' do relógio antigo é lido como 'dia' e nunca é
 * gravado (`lerPeriodo`).
 */
export type Periodo = 'dia' | 'tarde' | 'noite'

/** Tinta de ambiente de um período numa cena: `cor` em `#rrggbb`, `forca` de 0 a 1. Campo ausente = o padrão. */
export interface AmbienteDoPeriodo {
  cor?: string
  forca?: number
}

/**
 * A neblina do mapa inteiro (`lib/neblina.ts`): a chave, a intensidade (0 a
 * 100, a opacidade) e a densidade (0 a 100, quanto da área a bruma cobre:
 * tufos esparsos embaixo, quase sem buraco em cima). Densidade ausente = 50, o
 * visual de antes dela existir. `cor` (`#rrggbb`, `lib/corDoAmbiente.ts`):
 * ausente = a bruma do período.
 */
export interface NeblinaDoMapa {
  ligada: boolean
  intensidade: number
  densidade?: number
  cor?: string
}

/** Quanto de um efeito de partícula a cena mostra (`lib/particulasDaCena.ts`). */
export type QuantidadeDeParticulas = 'pouca' | 'media' | 'muita'

/**
 * As partículas da cena (`lib/particulasDaCena.ts`): cada efeito na sua
 * quantidade; efeito ausente = desligado.
 */
export interface ParticulasDaCena {
  fumaca?: QuantidadeDeParticulas
  brasas?: QuantidadeDeParticulas
}

/**
 * Um passo do pincel de Neblina (`lib/neblina.ts`): o `pincel` deixa a
 * neblina na `forca` (0 a 1) e na `densidade` (0 a 1; ausente = 0,5, o visual
 * de antes dela) debaixo do caminho, por cima do que havia ali; a `borracha`
 * tira `forca` dela (e não tem densidade). `piso` (`NoPiso`): o piso em que o
 * passo foi feito; ausente = térreo. `cor` (`#rrggbb`, só no pincel): ausente
 * = a cor de sempre.
 */
export type PinceladaDeNeblina = NoPiso & { id: string; tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: RegionPoint[]; densidade?: number; cor?: string }

/**
 * Os efeitos de partícula da ferramenta Ambiente (`lib/ambiente.ts`). A
 * neblina é o sexto efeito do painel, mas mora nos campos dela.
 */
export type EfeitoDoAmbiente = 'chuva' | 'brasas' | 'neve' | 'folhas' | 'fumaca'

/** A chave do mapa inteiro de um efeito: ligada e a intensidade (0 a 100). */
export interface EfeitoNoMapa {
  ligada: boolean
  intensidade: number
}

/** O que cai no efeito "Folhas e cinzas". Ausente = folhas. */
export type TipoDeFolhas = 'folhas' | 'cinzas' | 'duas'

/** As 8 direções do vento, para onde ele sopra (N = para cima na tela). */
export type DirecaoDoVento = 'NO' | 'N' | 'NE' | 'O' | 'L' | 'SO' | 'S' | 'SE'

/** O vento da cena: um só para todos os efeitos. `forca` de 0 (calmo) a 100 (ventania). */
export interface VentoDaCena {
  direcao: DirecaoDoVento
  forca: number
}

/** Relâmpago na chuva forte. Ausente = raro (decisão do mestre de 12/11/2026). */
export type FrequenciaDoRelampago = 'nao' | 'raro' | 'frequente'

/**
 * CHUVA DE FOGO (mecânica 7 do plano, 15/12/2026): pedras de fogo caindo no
 * mapa inteiro, sem pincel. `intensidade` de 0 a 100. As duas chaves de jogo
 * nascem desligadas e são do mestre: `lib/fogFilter.ts` tira as duas do
 * recorte (`ambienteSemOsSegredosDoMestre`, `lib/ambiente.ts`), então nunca chegam ao jogador.
 * - `acende`: de tempos em tempos (`aCadaS` segundos), propõe ao mestre, na
 *   Caixa, um fogo de perigo numa Sala a céu aberto onde a pedra caiu.
 * - `dano`: tira `porTurno` de vida, no começo da vez, de quem está a céu
 *   aberto na batalha. Entra no balanceador.
 */
export interface ChuvaDeFogo {
  ligada: boolean
  intensidade: number
  acende?: { ligado: boolean; aCadaS: number }
  dano?: { ligado: boolean; porTurno: number }
}

/**
 * A TEMPESTADE DE FERRO (P57): a cortina de areia negra que passa sobre o mapa na areia de ferro (`regras/cidade/emVolta/tempestade.ts`). Só
 * pintura: não barra visão nem passo. `forca`, `velocidade` e `faiscas` de 0 a 1.
 */
export interface TempestadeDeFerro {
  readonly ligada: boolean
  readonly forca: number
  readonly velocidade: number
  readonly faiscas: number
  /** Em que segundo do relógio do Ambiente ela foi ligada: a cortina conta dali, e quem a liga já a vê. Ausente = a hora cheia, como sempre foi. */
  readonly desde?: number
}

/**
 * O ambiente da cena (`lib/ambiente.ts`). Efeito ausente = desligado; as
 * opções ausentes valem o padrão aprovado (relâmpago raro, som da chuva
 * ligado, chão que molha e junta neve).
 */
export interface AmbienteDoMapa {
  vento?: VentoDaCena
  chuva?: EfeitoNoMapa
  brasas?: EfeitoNoMapa
  neve?: EfeitoNoMapa
  folhas?: EfeitoNoMapa & { tipo?: TipoDeFolhas }
  /** `cor` (`#rrggbb`): fumaça tingida cobre a cena sozinha (não nasce dos fogos). Ausente = a escura de sempre. */
  fumaca?: EfeitoNoMapa & { cor?: string }
  relampago?: FrequenciaDoRelampago
  /** `false` = sem o som da chuva. */
  somDaChuva?: boolean
  /** `false` = o chão não molha nem junta neve. */
  chaoMolha?: boolean
  /** Ausente = desligada. Grava o formato 2 do mapa (`lib/versaoDoFormato.ts`). */
  chuvaDeFogo?: ChuvaDeFogo
  /** Só com a areia de ferro em volta da cidade. Grava o formato 60. */
  tempestadeDeFerro?: TempestadeDeFerro
}

/** Um passo do pincel do Ambiente: o passo da neblina com o efeito dele. A `cor` só vale na fumaça. */
export type PinceladaDeAmbiente = PinceladaDeNeblina & { efeito: EfeitoDoAmbiente }
