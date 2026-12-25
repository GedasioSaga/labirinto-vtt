import type { JudgeNaCena } from '../../batalha/judge'
import type { TiroNaVez } from '../../batalha/ponte'
import type { Personagem } from '../../personagem'
import type { FichaLida } from './leitura'
import type { AutorDBT, ComandoDBT, EstadoDBT } from './tipos'

/**
 * CONTRATO HOST <-> STORE DA BATALHA DBT (docs/planos/dbt-batalha.md, seção
 * 16). O host (fatia 2) só fala com a batalha por aqui; a store é quem
 * implementa (`ponteDaBatalhaDBT` em `stores/batalhaDBTStore.ts`).
 */
export interface PonteDaBatalhaDBT {
  cena(sceneKey: string): (EstadoDBT & { judge?: JudgeNaCena }) | null
  /** 0.6.39: tokenId → o nome de AGORA de cada ficha do mapa da cena, como no One Piece (`PonteDaBatalha.nomesNoMapa`). Ausente = vale o do combatente. */
  nomesNoMapa?(sceneKey: string): ReadonlyMap<string, string>
  /** 0.6.39: tokenId → o nome com que os jogadores leem a ficha de perto, como no One Piece (`PonteDaBatalha.nomesDePerto`). */
  nomesDePerto?(sceneKey: string): ReadonlyMap<string, string>
  /** `ok` = aceito; recusado, `motivo` diz por quê (o host o passa ao jogador, cortado no teto do fio). */
  comando(sceneKey: string, autor: AutorDBT, comando: ComandoDBT): { ok: boolean; motivo?: string }
  desfazer(sceneKey: string, linhaId: string, autor: AutorDBT): boolean
  /** O tiro de canhão de `tokenId`: a vez e o tiro do turno, como no One Piece (`PonteDaBatalha.tiroDeCanhao`). */
  tiroDeCanhao?(sceneKey: string, tokenId: string, gastar: boolean): TiroNaVez
  registrarAjuste(personagemId: string, antes: Personagem, depois: Personagem, autor: AutorDBT): void
  /** As fichas lidas pela batalha (para o recorte do jogador). */
  fichasLidas(sceneKey: string): ReadonlyMap<string, FichaLida | null>
}
