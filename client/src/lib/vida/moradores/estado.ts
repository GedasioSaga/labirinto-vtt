import type { PapelNaLoja } from '../../../regras/populacao/loja/pessoas'
import type { Andarilho, MotivoDoAndarilho } from '../../caminhamento/andarilho'
import type { Ponto } from '../tipos'

/**
 * O ESTADO DE UM MORADOR (População usa os cômodos, 26/12/2026): mora no `Figurante` (`morador`), então o desenho, o fio e
 * a tela o recebem junto da gente de fundo. É da sessão: nunca vai ao arquivo. À jogadora vai só o ponto de quem ela vê e
 * se está deitado (`vida.deitados`); a casa, a cama e o motivo são do mestre.
 */

/** O que ele quer agora. `festa` = a festa da cidade, numa sala dela nesta cena (`regras/populacao/eventosNaCena.ts`). */
export type MetaDoMorador = 'casa' | 'cama' | 'balcao' | 'festa'

/**
 * `anda` (inclui parado entre dois passeios), `deita` e `levanta` (o deslize entre o lado da cama e ela), `dorme` e
 * `atende` (no balcão).
 */
export type FaseDoMorador = 'anda' | 'deita' | 'dorme' | 'levanta' | 'atende'

/** Por que ele não chegou à cama ou ao balcão: vira frase e botão na tela do mestre. */
export interface MoradorPreso {
  readonly meta: 'cama' | 'balcao'
  readonly motivo: MotivoDoAndarilho | 'sem-escada'
  /** As portas trancadas que barraram o caminho. */
  readonly portas: readonly string[]
}

/** O que ele faz numa loja agora (População, fatia 2): a tela do mestre lê daqui quem está na fila. */
export interface LugarNaLoja {
  readonly lojaId: string
  readonly papel: PapelNaLoja
  readonly lugar: number
}

export interface EstadoDoMorador {
  /** O id da `CasaMorada` e o número dele nela. */
  readonly casa: string
  readonly n: number
  readonly piso: number
  /** A cama dele (`<objeto>#<vaga>`); `null` = não tem. */
  readonly cama: string | null
  readonly meta: MetaDoMorador
  readonly fase: FaseDoMorador
  /** Quando a fase começou (ms do relógio dos NPCs): o deslize conta daqui. */
  readonly desde: number
  /** De onde e para onde desliza ao deitar e ao levantar. */
  readonly de?: Ponto
  readonly ate?: Ponto
  /** O trecho que anda agora: até o destino ou até a escada. */
  readonly trecho: Andarilho | null
  /** O piso a que a escada do trecho leva; ausente = o trecho é o destino mesmo. */
  readonly escadaPara?: number
  readonly preso?: MoradorPreso
  /** A hora mudou o que ele quer: até este instante segue no que fazia. */
  readonly mudaEm?: number
  /** Quantas vezes seguidas os móveis e a água fecharam o caminho até a meta dele; ausente = nenhuma. */
  readonly semCaminho?: number
  /** As portas que ele abriu e ainda não fechou, do trecho anterior. */
  readonly deixou?: readonly string[]
  /** Ausente = não trabalha nem espera em loja nenhuma agora. Só do mestre. */
  readonly naLoja?: LugarNaLoja
}
