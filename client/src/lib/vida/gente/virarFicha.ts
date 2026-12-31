import type { MapData, Token } from '../../../types/map'
import type { CensoDaFicha } from '../../../types/populacao'
import { pisoDe } from '../../pisos'
import { vidaComJeito } from '../jeitos/palpite'
import { salaDaVida } from '../sala'
import type { Figurante } from '../tipos'

/**
 * "FALO COM AQUELE ALI" (R1.2 da rotina de NPC, o `virarFicha` do protótipo `docs/design/imersao/rotina/gente.js`): o
 * figurante vira uma ficha no mesmo lugar, olhando para o mesmo lado, com a cor da roupa dele e um nome de figurante.
 * Ganha o jeito Morador e o dia de fábrica dele pelo palpite (`jeitos/palpite.ts`): agora tem nome, dia e conversa.
 * Puro: sai o mapa com a ficha. Quem aplica com desfazer é `stores/mapa/fatiaDaGente.ts`, e quem tira o figurante
 * da multidão é o `vidaStore`.
 */

/** Os nomes do protótipo, em roda. */
export const NOMES_DO_FIGURANTE = ['Moça do cesto', 'Homem do chapéu', 'Rapaz da feira', 'Senhora do xale', 'Moço do balde', 'Menina da trança', 'Velho do cachimbo'] as const

/** O nome da próxima ficha que vem da gente: o primeiro da roda que o mapa ainda não usa (todos usados: com número). */
export function nomeDoFigurante(map: Pick<MapData, 'tokens'>): string {
  const usados = new Set(map.tokens.map((t) => t.name))
  for (const nome of NOMES_DO_FIGURANTE) if (!usados.has(nome)) return nome
  let n = 2
  for (;;) {
    for (const nome of NOMES_DO_FIGURANTE) if (!usados.has(`${nome} ${n}`)) return `${nome} ${n}`
    n += 1
  }
}

export interface FiguranteQueViraFicha {
  figurante: Pick<Figurante, 'x' | 'y' | 'area' | 'ponte'>
  /** O id da ficha nova (quem chama sorteia). */
  tokenId: string
  /** A cor da roupa dele (`pixi/gente/desenhoDoBoneco.ts`, `ROUPAS_DO_LUGAR`): a ficha fica com a mesma cara. */
  cor: string
  /** A pessoa do censo que ele é (População, fatia 3). Ausente = um nome da roda, sem memória. */
  pessoa?: { nome: string; censo: CensoDaFicha }
}

/** O mapa com a ficha que nasceu do figurante; área ou sala que não existe mais: o mesmo mapa. */
export function comFichaDoFigurante(map: MapData, e: FiguranteQueViraFicha): MapData {
  const area = (map.gente ?? []).find((a) => a.id === e.figurante.area)
  const sala = area === undefined ? null : salaDaVida(map, area.sala)
  if (area === undefined || sala === null || map.tokens.some((t) => t.id === e.tokenId)) return map
  const piso = pisoDe(sala.sala)
  const ficha: Token = {
    id: e.tokenId,
    characterId: null,
    name: e.pessoa?.nome ?? nomeDoFigurante(map),
    // O nome do censo é do mestre até ele o mostrar em "Nome para os jogadores".
    ...(e.pessoa === undefined ? {} : { publicName: null, censo: e.pessoa.censo }),
    x: Math.round(e.figurante.x),
    y: Math.round(e.figurante.y),
    size: 1,
    image: null,
    color: e.cor,
    npc: true,
    ...(piso === 0 ? {} : { piso }),
    // No meio da ponte ela fica em cima, e não no chão de baixo.
    ...(e.figurante.ponte?.nela === true ? { naPonte: e.figurante.ponte.id } : {}),
  }
  const { vida } = vidaComJeito(map, ficha, 'morador')
  return { ...map, tokens: [...map.tokens, { ...ficha, vida: { ...vida, sala: area.sala } }] }
}
