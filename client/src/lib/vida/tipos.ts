import type { TravessiaDaPonte } from '../caminhamento/travessia'
import type { MapData } from '../../types/map'
import type { EstadoDoMorador } from './moradores/estado'

/**
 * VIDA (rotina de NPC e gente de fundo, `docs/planos/imersao/ROTINA-ARQUITETURA.md`): os
 * tipos e os números da cabeça. Tudo em `lib/vida/` é puro: sem React, Pixi, rede nem
 * store (muro `vida-pura` da guarda do código). O relógio e o estado vivo moram em
 * `stores/vidaStore.ts`.
 *
 * Unidades: posição em px de mundo (como o mapa), tempo em ms do relógio dos NPCs
 * (`agoraDosNpcs`), velocidade em casas por segundo.
 */

/** Um ponto em px de mundo. */
export interface Ponto {
  x: number
  y: number
}

/** Uma cena onde a vida anda: o mapa dela no começo do tique. */
export interface CenaDaVida {
  sceneId: string
  map: MapData
}

/** Um sorteio de 0 (incluso) a 1 (excluso): `Math.random` no app, uma semente no teste. */
export type Sorte = () => number

/** O relógio da vida: um tique a cada 200 ms (5 por segundo), como a rotina e a patrulha. */
export const PASSO_DA_VIDA_MS = 200
/**
 * A gente de fundo anda a cada 400 ms (escada do R0.3, degrau 3), um tique sim, um não; as fichas com vida seguem a
 * cada tique. Com 2 cenas, cada uma anda num tique, e o tique leva a gente de uma só. O desenho desliza no intervalo.
 */
export const PASSO_DA_GENTE_MS = 2 * PASSO_DA_VIDA_MS
/** Janela do mestre escondida: o navegador acorda o relógio menos vezes. Um tique anda até isto, nunca mais. */
export const MAIOR_PASSO_DA_VIDA_MS = 1000
/** Teto de figurantes por cena (`DESENHO.md`): a área que pede mais espera vaga. */
export const TETO_DE_GENTE_POR_CENA = 80
/** Cidade viva, B5: o teto da gente nas ruas pintadas da cena, contado à parte do das Salas. Juntos, 300. */
export const TETO_DE_GENTE_NA_RUA = 220

/** O figurante anda a isto, vezes um sorteio de 0,8 a 1,2 (o `gente.vel` do protótipo). */
export const VELOCIDADE_DO_FIGURANTE = 1.2
/** A ficha com vida passeia a isto (o `vel` do Morador do protótipo). */
export const VELOCIDADE_DA_FICHA_COM_VIDA = 1.5
/** O corpo do figurante, em casas: a folga que ele guarda da parede no passo (o `0.18` do protótipo). */
export const CORPO_DO_FIGURANTE = 0.18

/**
 * Um FIGURANTE: gente de fundo. Não é ficha: não entra no mapa, no desfazer, no
 * arquivo nem no Recuperar. O `id` é o verdadeiro, só do mestre (o jogador recebe
 * outro, sorteado, no R0.2a).
 */
export interface Figurante {
  readonly id: number
  /** A área de gente (`MapData.gente[].id`) de onde ele é; a sala vem dela. */
  readonly area: string
  x: number
  y: number
  /** Para onde olha, em radianos. */
  ang: number
  /** Para onde quer virar; `null` = fica como está. */
  angAlvo: number | null
  /** Casas por segundo. */
  readonly vel: number
  /** O ponto da sala para onde vai; `null` = sorteia outro quando a espera acabar. */
  alvo: Ponto | null
  /** Os cantos do caminho até o alvo; `null` = pede caminho. */
  caminho: readonly Ponto[] | null
  /** O próximo canto de `caminho`. */
  proximo: number
  /** Pediu caminho à agenda e espera a resposta. */
  aguardando: boolean
  /** Parado até este instante (ms). */
  esperaAte: number
  /** Passou disto (ms) sem chegar: desiste do alvo (o `presoEm` do protótipo). */
  desisteEm: number
  /** Fugindo de um susto (tiro, R0.3) até este instante (ms): corre e, ao chegar, espera o susto passar. */
  fogeAte?: number
  /** R1.1, o que a área faz: para onde olha ao chegar ao alvo (assiste, trabalha, faz fila). */
  olhaNoAlvo?: number
  /** R1.1: quanto fica no alvo, em ms (assiste e fila 12 s, trabalha 7 s); ausente = a espera do passeio. */
  esperaNoAlvoMs?: number
  /**
   * Cidade viva, C3: o assento dele (`gente/senta.ts`), da reserva até levantar. Ausente = em pé. Da sessão, como o
   * figurante: nunca vai ao arquivo; à jogadora vai só o número de quem está sentado à vista (`vida.sentados`).
   */
  sentadoEm?: AssentoDoFigurante
  /**
   * MORADOR (População usa os cômodos, `moradores/`): tem casa, cama e hora, e quem o move é `passoDosMoradores`. A `area`
   * dele é `casa:<id>`, que não é área de gente nenhuma: não conta no teto nem no empurrão da gente de fundo.
   */
  morador?: EstadoDoMorador
  /**
   * Sobrou na área (o evento acabou, a hora mudou) com um jogador olhando: `sai` = anda até a porta ou a beira da sala;
   * `chegou` = está nela, e o tique seguinte o leva; `sem-saida` = não há beira que ele alcance, e ele segue ali até ninguém
   * olhar. Só nas áreas com zona e nas ruas (`gente/passo.ts`). Ausente = fica.
   */
  vaiEmbora?: 'sai' | 'chegou' | 'sem-saida'
  /** Sobrou na rua: segue no que faz até este instante (ms), sorteado para cada um, e só então vai embora. */
  vaiEm?: number
  /** PONTE DO RELEVO (31/12/2026): a que ele vai atravessar, ou atravessa agora. Da sessão, só do mestre. */
  ponte?: TravessiaDaPonte
  /** Vai e vem na rua (B5): está só de passagem. Segue com o `vaiEmbora` até a beira do mapa ou uma porta e sai, mesmo sem sobrar ninguém. */
  dePassagem?: true
}

/**
 * A fase no assento: `indo` (reservado, anda até a chegada), `senta` (desliza da chegada ao lugar), `sentado` (até
 * `esperaAte` do figurante) e `levanta` (desliza de volta à chegada; ao chegar, o assento fica livre).
 */
export type FaseNoAssento = 'indo' | 'senta' | 'sentado' | 'levanta'

/** O assento de um figurante. Troca-se o objeto inteiro a cada fase: a lista do tique anterior divide os objetos. */
export interface AssentoDoFigurante {
  /** A chave do lugar (`<id do objeto>#<n>`, `regras/vida/assentos.ts`). */
  readonly chave: string
  /** Onde fica sentado e onde para de andar (px de mundo), e para onde olha sentado (rad). */
  readonly ponto: Ponto
  readonly chegada: Ponto
  readonly olha: number
  /** Quanto fica sentado (ms), sorteado ao escolher. */
  readonly ficaMs: number
  readonly fase: FaseNoAssento
  /** Quando a fase começou (ms do relógio dos NPCs): o deslize conta daqui. */
  readonly desde: number
}

/** Quem chega ao ponto do passeio espera isto, mais um sorteio de até `ESPERA_NO_PONTO_SORTEIO_MS` (figurante e ficha com vida). */
export const ESPERA_NO_PONTO_MIN_MS = 2000
export const ESPERA_NO_PONTO_SORTEIO_MS = 7000
/** A velocidade de quem foge de um susto, em casas por segundo (o `gente.foge` do protótipo). */
export const VELOCIDADE_DA_FUGA = 4

/** A menor volta de `de` até `para`, em radianos, de -π a π. */
export function virar(de: number, para: number): number {
  const volta = Math.PI * 2
  let d = (para - de) % volta
  if (d > Math.PI) d -= volta
  if (d < -Math.PI) d += volta
  return d
}
