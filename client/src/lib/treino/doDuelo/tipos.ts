/** Os tipos do duelo entre contas (o estado gravado, as jogadas, as recusas e o estado no fio) e a versão do motor, tirados de duelo.ts na Fase 3 da arrumação. */
import { type BatalhaDaCena } from '../../../stores/batalhaFabrica'
import type { EfeitoDaBatalha, PedidoDeAcao, PedidoDeEvolucao, PedidoDeMarca, PedidoDePassiva, PedidoDeReacao, RespostaDaQueda } from '../../batalha/combate'
import type { VezEsperada } from '../../batalha/ponte'
import type { RegrasDaBatalha } from '../../batalha/regrasDoCampo'
import { type LinhaParaJogador } from '../../batalha/registro'
import { type TurnosDaCena } from '../../batalha/turnos'
import { type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { type FimDaLuta } from '../fimDaLuta'
import { type CasaDoTreino, type LadoDoTreino, type LutadoresDoTreino } from '../mesaEmMemoria'

/**
 * A versão do motor (coluna `versaoDoMotor` da tabela `duelos`): estado de
 * outra versão não continua. 2 = as posições na grade e a jogada `andar` (M1);
 * 3 = a fase de montagem (`montagem`) e a jogada `montar`.
 */
export const VERSAO_DO_MOTOR_DO_DUELO = 3

/** O que o motor recebe de fora: o sistema do livro (One Piece) e o d20 (no DO, o do crypto; no teste, o da semente). */
export interface MotorDoDuelo {
  sistema: SistemaDeRpg
  rolarD20: () => number
}

/** Um lado como o servidor o monta: a conta e as fichas dela, cada uma o DOC COMPLETO guardado (com o `dono`). */
export interface LadoDoDuelo {
  contaId: string
  nome: string
  fichas: readonly Personagem[]
}

export interface PedidoDeDuelo {
  id: string
  a: LadoDoDuelo
  b: LadoDoDuelo
}

/** Um jogador no duelo. `ausenteDesde` = quando a conta ficou sem nenhum socket (ms); `null` = está aqui. */
export interface JogadorDoDuelo {
  contaId: string
  nome: string
  ausenteDesde: number | null
}

/**
 * Como o duelo acabou: o fim da luta; a ausência (`vencedor` null = os dois
 * passaram do prazo); ou a desistência (o `vencedor` é o lado de quem NÃO desistiu).
 */
export type FimDoDuelo = FimDaLuta | { tipo: 'ausencia'; vencedor: LadoDoTreino | null } | { tipo: 'desistencia'; vencedor: LadoDoTreino }

/** O duelo guardado no servidor (coluna `estadoJson`), só dados: vai a JSON e volta igual. */
export interface DueloGravado {
  versao: typeof VERSAO_DO_MOTOR_DO_DUELO
  id: string
  jogadores: Readonly<Record<LadoDoTreino, JogadorDoDuelo>>
  lutadores: LutadoresDoTreino
  /** Onde cada ficha está na grade (`GRADE_DO_TREINO`), pelo id do token; nasce nas casas de `TokenDaVaga`. */
  posicoes: Readonly<Record<string, CasaDoTreino>>
  /** A fase de montagem: `true` até a primeira jogada aceita que não é `montar` (enquanto ninguém agiu, cada um escolhe a casa de largada). */
  montagem: boolean
  cena: BatalhaDaCena
  /** Quantas jogadas foram aceitas. A jogada leva o `seq` do estado que viu. */
  seq: number
  /** Os passos do relógio da luta (`fimDaLuta`): uma jogada aceita, um passo; andar e montar não contam (não são golpe nem vez). */
  passos: number
  fim: FimDoDuelo | null
}

export type JogadaDoDuelo =
  /** `vez` null só com o contra-ataque (`contraDe`), como na batalha da mesa. */
  | { tipo: 'agir'; seq: number; vez: VezEsperada | null; pedido: PedidoDeAcao }
  | { tipo: 'reagir'; seq: number; pedido: PedidoDeReacao }
  | { tipo: 'passar'; seq: number; vez: VezEsperada }
  /**
   * A ficha `tokenId` anda para a casa `col`/`row` da grade. Como o `agir`:
   * `vez` null só com o contra-ataque (`contraDe`, gasto em se mover).
   */
  | { tipo: 'andar'; seq: number; vez: VezEsperada | null; tokenId: string; col: number; row: number; contraDe?: string }
  /** Na montagem, a ficha `tokenId` (do lado de quem pede) vai para a casa `col`/`row` da metade dele: a casa de largada escolhida. */
  | { tipo: 'montar'; seq: number; tokenId: string; col: number; row: number }
  /**
   * A resposta ao lembrete "Marcar o alvo?" (a passiva de marca, o Olhar
   * Artístico do Vincent) de uma ficha de quem pede: pagar o SP, o teste (o
   * servidor rola o d20 com o modificador da ficha) ou "Agora não". O "rolei
   * fora" (`passou`/`falhou`) é só da mesa (`foraDoDuelo`). Não conta passo:
   * não é golpe nem vez.
   */
  | { tipo: 'marcar'; seq: number; pedido: PedidoDeMarca }
  /** A peça "De pé": responder "Você caiu. Ativar X?" da ficha de quem pede. Como a marca, não é golpe nem vez. */
  | { tipo: 'queda'; seq: number; pedido: RespostaDaQueda }
  /**
   * R4 (unificação do combate, 10/11/2026): Ativar ou Desligar a passiva de
   * uma ficha de quem pede, ou a resposta ao lembrete dela (a manutenção da
   * forma, a Preparação). O custo e o selo são os da ficha. Não conta passo.
   */
  | { tipo: 'passiva'; seq: number; pedido: PedidoDePassiva }
  /** R4: Evoluir a técnica nesta batalha, na vez da ficha (a batalha confere). Só no treino local; entre contas é recusado (`foraDoDuelo`). Não conta passo. */
  | { tipo: 'evoluir'; seq: number; pedido: PedidoDeEvolucao }
  /** R4: as armas da batalha da cópia `personagemId` de quem pede, até o limite da ficha (a batalha confere). Não conta passo. */
  | { tipo: 'armas'; seq: number; personagemId: string; armas: readonly string[] }

/**
 * Quem anda e quando. `naVez` (o duelo: o servidor decide): só a ficha da vez,
 * ou a do contra-ataque que ela ganhou. `livre` (o treino local, como a Arena
 * do app): qualquer ficha do lado de quem joga, a qualquer hora. Nas duas, a
 * casa tem de estar dentro da grade e livre. `naVez` também diz que a luta é
 * entre contas: o Evoluir (custo digitado, condição em texto) é recusado nela.
 */
export type RegraDoAndar = 'naVez' | 'livre'

export type MotivoDaRecusa =
  /** O estado é de outra versão do motor. */
  | 'versao'
  | 'acabou'
  /** A conta não é de nenhum dos dois lados. */
  | 'naoJoga'
  /** A jogada não traz o `seq` do último estado (reenvio, ou feita sobre um estado velho). */
  | 'seqVelho'
  /** A ficha que age ou reage é do outro lado. */
  | 'naoEDaConta'
  | 'surpresa'
  /** Dano que a ficha não calcula (À mão, "1d6", "Dano da arma" sem arma): no duelo ninguém digita dano. O "% da vida do alvo" passa: a batalha calcula (R3). */
  | 'danoAMao'
  /** Fora do duelo: o `agir` de mover pelo contra-ataque (vai pelo `andar`), reação livre, rerolar, passar sem dano e o "rolei fora" da marca (decisões do mestre na mesa). */
  | 'foraDoDuelo'
  /** A batalha recusou: não é a vez, ação gasta, técnica em recarga, alvo que não reage, casa ocupada ou fora da grade, montar fora da montagem ou na metade do outro... */
  | 'regra'

/**
 * A recusa de uma jogada: o código (o site de antes só lê este) e, quando a
 * regra falou, o `texto` dela em português simples: o mesmo motivo que o app
 * mostra ao jogador na mesa (`motivoDoAgir` da store), no teto do fio (`motivoNoFio`).
 * Ausente = fica a frase do código (`textoDaRecusa` do site).
 */
export type RecusaDaJogada = { ok: false; motivo: MotivoDaRecusa; texto?: string }

export type ResultadoDaJogada = { ok: true; duelo: DueloGravado } | RecusaDaJogada

export type CriacaoDoDuelo =
  | { ok: true; duelo: DueloGravado }
  | { ok: false; motivo: 'mesmaConta' }
  /** `naoEDono` = alguma ficha do lado não é da conta dele; `vazio`/`cheio` como em `montarLutadores`. */
  | { ok: false; motivo: 'naoEDono' | 'vazio' | 'cheio'; lado: LadoDoTreino }
  /** F2 (fatia A): a ficha `nome` do lado tem HP máximo 0 (`fichaSemHpNaEscolha`): fica de fora, e a tela diz "ficha sem HP". */
  | { ok: false; motivo: 'semHp'; lado: LadoDoTreino; nome: string }

export type LeituraDaJogada = { ok: true; jogada: JogadaDoDuelo } | { ok: false; motivo: 'grandeDemais' | 'formato' }

/** O duelo como os dois o recebem: as fichas projetadas e só a cauda do registro (`REGISTRO_PARA_JOGADOR_MAX`). */
export interface DueloNoFio {
  versao: number
  id: string
  seq: number
  fim: FimDoDuelo | null
  jogadores: Readonly<Record<LadoDoTreino, JogadorDoDuelo>>
  lutadores: LutadoresDoTreino
  /** Onde cada ficha está na grade, pelo id do token (`DueloGravado.posicoes`). */
  posicoes: Readonly<Record<string, CasaDoTreino>>
  /** Ainda dá para montar (`DueloGravado.montagem`): a tela manda as casas escolhidas só enquanto é `true`. */
  montagem: boolean
  turnos: TurnosDaCena
  regras: RegrasDaBatalha | null
  efeitos: readonly EfeitoDaBatalha[]
  registro: readonly LinhaParaJogador[]
}
