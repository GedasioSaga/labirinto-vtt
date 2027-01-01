/**
 * GÁS PINTADO (pedido de 15/12/2026, ferramenta Perigo › Gás): o mestre pinta
 * casas de gás no mapa com um pincel, e a ficha de um jogador que ENTRA numa
 * delas faz a Caixa do mestre perguntar o que acontece (dano, condição ou nada).
 * Não é a zona de perigo da Sala (`Hazard`, fumaça e vapor por sala), que segue
 * como está.
 *
 * Guardado barato: uma grade de bits por gás e por andar (`NoPiso`), nunca um
 * polígono por pincelada. A regra (a casa é gás? a entrada) mora em
 * `regras/gas.ts`, a leitura do arquivo em `lib/doMapFile/gasDoArquivo.ts` e o
 * recorte do jogador em `lib/nevoa/gasParaJogador.ts` (só onde ele conhece, sem
 * a resposta pronta, sem o gás oculto e sem nada de lugar escondido).
 */
import type { PlayerSecret } from './camadas'
import type { NoPiso } from './pisos'

/** As casas de um gás num andar: um bit por casa, em linhas (bit `linha * colunas + coluna`), em base64. */
export interface CasasDoGas extends NoPiso {
  bits: string
}

/**
 * A RESPOSTA PRONTA de um gás: um clique só na pergunta da Caixa. Nasce
 * desligada (ausente = só pergunta) e guarda os dois valores, então trocar o
 * tipo ou desligar e religar volta com o mesmo número e a mesma condição.
 * Nada sai sozinho: ligada, ela só vira o primeiro botão da pergunta.
 */
export interface RespostaProntaDoGas {
  ligada: boolean
  tipo: 'dano' | 'condicao'
  /** Quanto de vida sai (`DANO_DO_GAS` em `regras/gas.ts`). */
  dano: number
  /** O id da condição da lista (`TokenCondition`). */
  condicao: string
}

/** Um gás da cena. A cor e a força são o que separa um gás do outro: pintar com outra cor é outro gás. */
export interface GasPintado extends PlayerSecret {
  id: string
  /** `#rrggbb`. */
  cor: string
  resposta?: RespostaProntaDoGas
  /**
   * A FORÇA do desenho (01/01/2027, Mais fraca e Mais forte da mancha): de `FORCA_MIN` a 1. Ausente = inteira, o gás de antes. Dois
   * gases da mesma cor e força diferente são dois gases; o pincel pinta no inteiro. Não muda a pergunta de quem entra.
   */
  forca?: number
  /**
   * DESLIGADO (a automação dos acionáveis, efeito 8, 19/12/2026: a válvula fecha o gás): as casas ficam pintadas, mas
   * a entrada não pergunta (`gasEm` o pula) e ele não vai à jogadora (`lib/nevoa/gasParaJogador.ts`). O editor do
   * mestre segue desenhando. Ausente = ligado: o mapa de antes abre igual.
   */
  desligado?: true
  /**
   * A NUVEM DO FRASCO (a alquimia, 25/12/2026): a força do desenho, de 0 a 1. Com o campo, é o gás que estourou num golpe: some
   * sozinho em segundos, nunca pergunta nada a quem entra, o pincel não mexe nele e o arquivo não o guarda (`regras/nuvemDoGas.ts`).
   */
  nuvem?: number
  /** Um item por andar com casa pintada; andar sem casa não fica na lista. */
  casas: CasasDoGas[]
}

/** O gás da cena (`MapData.gas`). Ausente = nenhum, sem linha de migração. */
export interface GasDaCena {
  /** Lado da casa em px do mundo (a grade de quando o primeiro gás nasceu): mudar a grade depois não move o gás. */
  casa: number
  colunas: number
  linhas: number
  gases: GasPintado[]
}
