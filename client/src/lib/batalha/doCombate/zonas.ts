import type { SeloDoGolpe, TesteDoSeloNoGolpe } from './selos'
import type { Casa, FormaDaArea, LadoDaMira, PegadaNaGrade } from '../area'

/**
 * A zona na batalha (corte de `combate.ts`, Fase 3): a zona do golpe, a armadilha, a muralha e a zona
 * no campo. Só tipos; importe de `combate.ts`, como sempre.
 */

/** Kit magnético (E4): uma pega da zona como o golpe a leva (o teste na forma da disputa, a condição como selo). */
export interface PegaDaZonaNoGolpe {
  quem: 'inimigos' | 'aliados' | 'todos'
  /** A condição que pega (o pedido, como o selo do golpe; os turnos só valem na pega com teste). */
  selo: SeloDoGolpe
  teste?: TesteDoSeloNoGolpe
}

/**
 * Kit magnético (PLANO.md E4, D9): a zona do golpe (o efeito Zona no chão da técnica), que nasce quando o golpe sai.
 * `forma` = a área da técnica (`longe` = em volta do ponto ou da ficha escolhida); `ponto`, `centroId` e `direcao` vêm do
 * pedido. Tirado pelo host, nunca do fio.
 */
export interface ZonaDoGolpe {
  rodadas: number
  presa: 'chao' | 'quemUsa'
  forma: FormaDaArea
  longe: boolean
  pegas: readonly PegaDaZonaNoGolpe[]
  ponto?: Casa
  centroId?: string
  /** L7: a linha com "Inclui diagonal" guarda a diagonal; as outras formas, o lado reto. */
  direcao?: LadoDaMira
  /** L7 (MUR): a Muralha. As casas viram parede para o andar e o deslocamento (`passagem`), e também para a mira (`visao`). */
  bloqueia?: BloqueioDaZona
  /** L8 (ARM): a armadilha; o dano é o da técnica de quem pôs (`golpe.ts`), que o golpe não tira na hora. */
  armadilha?: ArmadilhaDaZonaNoGolpe
  /** Fila 8 (22/12/2026): vira junto com a ficha; só com `presa: 'quemUsa'`. Ausente = guarda o lado em que nasceu. */
  gira?: true
  /** Fila 8: a parede do mapa corta a zona. Ausente = atravessa. */
  paredes?: true
}

/**
 * L8 (ARM): a armadilha da zona como o golpe a leva e a batalha a guarda: quem pega (pelo lado de quem pôs), o dano da
 * técnica de quem pôs (a base das peças, com a ficha dele), o teste para tomar a metade, `disparos` = os que ainda
 * faltam (some no último) e `escondida` = só quem pôs (e o mestre) a vê. Tirado pelo host, nunca do fio.
 */
export interface ArmadilhaDaZonaNoGolpe {
  quem: 'inimigos' | 'aliados' | 'todos'
  dano: number
  disparos: number
  escondida: boolean
  teste?: TesteDoSeloNoGolpe
}

/** L7 (MUR): o que a Muralha barra: só a passagem, ou a passagem e a visão (o alcance). */
export type BloqueioDaZona = 'passagem' | 'visao'

/** L8 (ARM): uma armadilha como vai ao jogador: só as casas (o dano, os disparos e o teste ficam no host). */
export interface ArmadilhaParaJogador {
  casas: readonly Casa[]
}

/** L7 (MUR): as casas da Muralha, tiradas quando ela nasce (a casa ocupada fica de fora), e se ela barra a visão também. */
export interface MuralhaDaZona {
  casas: readonly Casa[]
  visao: boolean
}

/**
 * Kit magnético (E4): a zona no chão da batalha (`TurnosDaCena.zonas`). `origem` = a pegada onde ela ficou (`null` = anda
 * com quem usou); `dentro` = as fichas que estavam dentro na última conferência com teste (quem entra testa uma vez).
 * Some no começo da vez de quem usou na rodada `ateRodada`, ou no fim da batalha.
 */
export interface ZonaDaBatalha {
  id: string
  nome: string
  donoTokenId: string
  donoPersonagemId: string | null
  forma: FormaDaArea
  longe: boolean
  origem: PegadaNaGrade | null
  direcao: LadoDaMira
  ateRodada: number
  pegas: readonly PegaDaZonaNoGolpe[]
  dentro: readonly string[]
  /** A carga com que quem usou soltou a técnica (a CD pela Concentração). */
  carga?: number
  /** L7 (MUR): as casas que viraram parede enquanto a zona dura. */
  muralha?: MuralhaDaZona
  /** L8 (ARM): a armadilha, com os disparos que faltam (o último a tira do chão). */
  armadilha?: ArmadilhaDaZonaNoGolpe
  /** Fila 8 (22/12/2026): como em `ZonaDoGolpe`. */
  gira?: true
  paredes?: true
}
