import { congeladaPresaA } from '../lib/congelar'
import { distanceToWall, tokenReachesDoor } from '../lib/doorReach'
import type { Fechadura, JogadaNaFechadura } from '../lib/fechaduras/tipos'
import type { TentativaNaFechadura } from '../lib/fechaduras/tentativas'
import type { Personagem } from '../lib/personagem'
import type { AtributoDoSistema } from '../lib/sistemaDeRpg'
import type { MapData, Token } from '../types/map'
import { agirNaFechadura, type RespostaDaFechadura } from './fechaduraNoHost'

/**
 * O MESTRE TENTA ABRIR PELA FICHA ENCOSTADA (decisão do dono, 01/12/2026: "Minigame com a ficha";
 * docs/design/fechaduras/PLANO.md). No app do mestre, o gesto do mapa numa porta TRANCADA com fechadura (dois
 * cliques na porta, "Tentar abrir com a ficha" no botão direito, ou a ficha arrastada contra ela) abre a moldura do
 * minigame jogada pela ficha encostada. A tentativa é de verdade e a regra é a do host, num lugar só
 * (`agirNaFechadura`): acertou, destranca e abre; o Lock pick quebra na mochila dela; o barulho e o fôlego valem; a
 * linha entra em "Tentativas nas fechaduras". O "Abrir" e o "Destrancar" diretos ficam no menu do botão direito e na
 * ficha da porta (autoridade do mestre). Puro: quem chama aplica o resultado (`hostPlayerChanges.applyPuzzle`).
 */

/** O nome que o registro e o aviso levam quando quem joga é o mestre. */
export const NOME_DO_MESTRE_NA_FECHADURA = 'Mestre'

export const TEXTO_SEM_FICHA_ENCOSTADA = 'Encoste uma ficha na porta para tentar abrir.'

/** A porta trancada com fechadura (não secreta) desta parede; `null` = o gesto não é de fechadura. */
export function fechaduraParaOMestre(map: Pick<MapData, 'walls'>, wallId: string): Fechadura | null {
  const door = map.walls.find((w) => w.id === wallId)?.door ?? null
  if (door === null || !door.locked || door.secret === true || door.fechadura === undefined) return null
  return door.fechadura
}

export type QuemTenta = { ok: true; token: Token; fechadura: Fechadura } | { ok: false; texto: string }

/**
 * Quem joga: das fichas encostadas na porta (a régua de alcance do host, `tokenReachesDoor`), a selecionada vence;
 * sem seleção entre elas, a mais perto.
 */
export function quemTentaNaPorta(map: MapData, wallId: string, selecionadas: readonly string[]): QuemTenta {
  const wall = map.walls.find((w) => w.id === wallId)
  const fechadura = fechaduraParaOMestre(map, wallId)
  if (wall === undefined || fechadura === null) return { ok: false, texto: 'Esta porta não está trancada com fechadura.' }
  const encostadas = map.tokens.filter((t) => tokenReachesDoor(t, wall, map.grid)).sort((a, b) => distanceToWall(a, wall) - distanceToWall(b, wall))
  const escolhida = encostadas.find((t) => selecionadas.includes(t.id)) ?? encostadas[0]
  return escolhida === undefined ? { ok: false, texto: TEXTO_SEM_FICHA_ENCOSTADA } : { ok: true, token: escolhida, fechadura }
}

export interface PedidoDoMestre {
  map: MapData
  wallId: string
  tokenId: string
  personagens: readonly Personagem[]
  atributosDoSistema: readonly AtributoDoSistema[]
  /** `null` = abriu a moldura (recusa cedo o que já se sabe: sem Lock pick, travada, sem fôlego). */
  jogada: JogadaNaFechadura | null
  agora: number
  /** 0 a 1: a quebra do Lock pick. */
  sorteio: number
  semFolegoAte?: number
}

export interface ResultadoDoMestre {
  resposta: RespostaDaFechadura
  /** A linha de "Tentativas nas fechaduras"; `null` = nada conferido (entrou ou recusa). */
  tentativa: TentativaNaFechadura | null
}

/** A tentativa da ficha `tokenId`, pela regra do host, no mapa do mestre de agora. */
export function tentarComAFicha(p: PedidoDoMestre): ResultadoDoMestre {
  const wall = p.map.walls.find((w) => w.id === p.wallId)
  if (wall === undefined || wall.door === null) return { resposta: { ok: false, motivo: 'indisponivel' }, tentativa: null }
  const token = p.map.tokens.find((t) => t.id === p.tokenId)
  const encostada = token !== undefined && tokenReachesDoor(token, wall, p.map.grid)
  const parada = encostada && congeladaPresaA(p.map, [token.id]) !== null
  const resposta = agirNaFechadura({
    wallId: p.wallId,
    door: wall.door,
    fichas: encostada && !parada ? [token] : [],
    paradas: parada,
    personagens: p.personagens,
    atributosDoSistema: p.atributosDoSistema,
    jogada: p.jogada,
    nomeDoJogador: NOME_DO_MESTRE_NA_FECHADURA,
    agora: p.agora,
    sorteio: p.sorteio,
    ...(p.semFolegoAte === undefined ? {} : { semFolegoAte: p.semFolegoAte }),
  })
  const fechadura = wall.door.fechadura
  if (!resposta.ok || resposta.tipo === 'entrou' || fechadura === undefined) return { resposta, tentativa: null }
  const tentativa: TentativaNaFechadura = {
    quando: p.agora,
    jogador: NOME_DO_MESTRE_NA_FECHADURA,
    cena: p.map.name,
    wallId: p.wallId,
    tipo: fechadura.tipo,
    dificuldade: fechadura.dificuldade,
    ...resposta.registro,
  }
  return { resposta, tentativa }
}
