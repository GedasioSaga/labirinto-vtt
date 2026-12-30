import type { Point } from '../../pixi/world'
import type { MapData, Token } from '../../types/map'
import { abismosDoMapa } from '../abismoPintado'
import { faixaDoBarranco } from './faixaDoBarranco'
import { paredesDoNpc } from '../obstaculosDeObjeto'
import { comABeiradaDoCeu } from '../../regras/ceu/beirada'
import { atravessaOBarranco, atravessaOBuraco } from '../../regras/movimento/jeito'
import { comOsMoveis } from '../../regras/populacao/rua/paredesDaRua'
import { paredesDoChaoParaAFicha, porCimaDoQueElaPassa } from '../../regras/movimento/paredes'
import { mapaDoPiso, pisoDe } from '../pisos'
import { tokenSizeInSquares } from '../tokenSize'
import { jeitoDe } from '../../regras/movimento/jeito'
import { quemAPonteSepara } from '../../regras/relevo/altura'
import { passagensDoCaminho } from '../../regras/relevo/paredes'
import type { FichaNoCaminho } from './busca'
import type { MapaDoCaminho } from './malha'
import type { PassagemNoCaminho } from './passagens'
import { separadasPeloMorro } from '../../regras/ferrovia/naCena'
import { fichasNoAr, mapaEmQueElaAnda, veiculoNoArDe } from '../../regras/veiculo/noAr'

/**
 * O que o motor precisa de uma cena para mover a ficha `tokenId`: as paredes
 * do piso dela (com o barranco, os objetos e carimbos que barram e as beiras dos
 * abismos, `paredesDoNpc`), o raio dela e
 * as outras fichas do mesmo piso, menos a que a ponte do relevo separa dela. Ficha de outro piso não atrapalha, parede de
 * outro piso não barra. O jeito de andar vale como na ficha do jogador: quem
 * escala sobe o barranco, quem voa passa por cima dele e do buraco. O dirigível no ar não desvia de nada do chão nem é
 * obstáculo para quem está nele, e quem vai a bordo não atrapalha o próprio veículo (30/12/2026).
 */
export interface EntradaDaFicha {
  mapa: MapaDoCaminho
  raio: number
  fichas: FichaNoCaminho[]
  /** As pontes do relevo do andar dela. Quem voa ou escala não precisa de nenhuma. */
  passagens: readonly PassagemNoCaminho[]
}

const SEM_PASSAGEM: readonly PassagemNoCaminho[] = []

/** Raio da ficha em px de mundo, com o tamanho já conferido (`lib/tokenSize.ts`). */
export function raioDaFicha(token: Pick<Token, 'size'>, grid: number): number {
  return (tokenSizeInSquares(token) * grid) / 2
}

/**
 * `posicoes`: onde as fichas que já andaram neste tique estão agora (o mapa é o
 * do começo do tique) — quem anda depois delas no mesmo tique as vê no lugar novo.
 * `contornaMoveis`: desvia também da mesa, do balcão e da banca, como a gente de fundo,
 * menos do móvel em que está agora. Só a ficha com vida pede; a patrulha e a rotina antigas, não.
 */
export function entradaDaFicha(map: MapData, tokenId: string, posicoes?: ReadonlyMap<string, Point>, contornaMoveis = false): EntradaDaFicha | null {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined) return null
  const piso = pisoDe(token)
  const doPiso = mapaDoPiso(map, piso)
  const noAr = fichasNoAr(map)
  const emQueVoa = (t: Token): string => veiculoNoArDe(map, t)?.id ?? t.id
  const separa = quemAPonteSepara(map, token)
  const fichas: FichaNoCaminho[] = []
  for (const t of doPiso.tokens) {
    // Quem passa por baixo, no túnel do trem, não está no caminho de ninguém.
    if (t.id === tokenId || separadasPeloMorro(map, t, token) || noAr.has(t.id) !== noAr.has(tokenId) || emQueVoa(t) === emQueVoa(token)) continue
    const onde = posicoes?.get(t.id) ?? t
    if (separa?.({ ...t, x: onde.x, y: onde.y }) === true) continue
    fichas.push({ id: t.id, x: onde.x, y: onde.y, raio: raioDaFicha(t, map.grid) })
  }
  // OBJETO QUE BARRA (decisão 7 do mestre): o NPC contorna o moinho e a torre; o
  // objeto em que ele está agora fica de fora, para ele nunca ficar preso. O
  // ABISMO (16/11/2026) entra igual: o NPC dá a volta na boca.
  const aqui = posicoes?.get(tokenId) ?? token
  const { grid, width, height } = map
  const sente = mapaEmQueElaAnda(map, token)
  const abismos = atravessaOBuraco(token) ? undefined : abismosDoMapa(sente)
  const paredes = noAr.has(tokenId) ? sente.walls : doPiso.walls
  const comObjetos = paredesDoNpc(paredesDoChaoParaAFicha(paredes, sente, token), sente.props, grid, piso, aqui, sente.carimbos, abismos, porCimaDoQueElaPassa(token, grid))
  // A PLATAFORMA NO AR segura o NPC como segura quem joga, a que o jogador não vê também: é uma queda.
  const comBeirada = atravessaOBuraco(token) ? comObjetos : comABeiradaDoCeu(comObjetos, sente, piso, aqui)
  const walls = contornaMoveis && !noAr.has(tokenId) ? comOsMoveis(comBeirada, sente, piso, aqui) : comBeirada
  // A mesma linha que segura o jogador, a meia casa da terra (`segmentosDoMapa`).
  const barranco = atravessaOBarranco(token) ? undefined : faixaDoBarranco(sente, piso, grid / 2)
  const jeito = jeitoDe(token)
  return {
    passagens: noAr.has(tokenId) || jeito === 'voar' || jeito === 'escalar' ? SEM_PASSAGEM : passagensDoCaminho(sente, piso),
    mapa: { walls, grid, width, height, ...(barranco === undefined ? {} : { barranco }) },
    raio: raioDaFicha(token, map.grid),
    fichas,
  }
}
