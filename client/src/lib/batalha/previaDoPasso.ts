import type { MapData } from '../../types/map'
import type { Point } from '../../pixi/world'
import { paredesParaAndarDaFicha } from '../../regras/movimento/paredes'
import { comOsCascos } from '../../regras/veiculo/casco'
import { mapaDeQuemDirige } from '../../regras/veiculo/naTela'
import { mapaEmQueElaAnda } from '../../regras/veiculo/noAr'
import { terrenoDaCena } from '../../regras/movimento/terreno'
import type { KnownArea } from '../knownPath'
import { validateTokenMove, type TokenMoveResult } from '../moveValidation'
import { semAParedeSobEla } from '../nevoa/escondidoDosJogadores'
import type { MuralhaDaZona } from './combate'
import { casasDasMuralhas, paredesDaMuralha } from './zona'

/** Dono de mentira da prévia: só a ficha que se arrasta é "dele". */
const QUEM_ARRASTA = 'previa'

/**
 * PRÉVIA DO PASSO EM BATALHA (B6), na tela do jogador: a MESMA conta que o
 * host faz (`validateTokenMove` → `passoEmBatalha`), rodando sobre o recorte
 * que o jogador recebeu — as paredes que ele conhece são as do host e as dele
 * ao mesmo tempo, e só ocupam casa as fichas que ele vê. Sem ida e volta pela
 * rede ("Decisão das paredes", opção D).
 *
 * Quando o menor caminho não encosta em parede fora do recorte, "N blocos"
 * aqui é o `blocos` do host. Quando encosta, vale o host: a ficha para antes
 * e a tela avisa o esbarrão, nunca troca o número em silêncio.
 *
 * L7 (MUR): `muralhas` são as Muralhas de pé que o host mandou no estado da
 * batalha (`EstadoParaJogador.muralhas`): parede que ele conhece, como no host.
 *
 * TERRENO CUSTA MAIS (22/12/2026, item 22): `conhecido` é a área que ele já viu, a mesma em que o host faz a conta. Fora
 * dela a casa custa 1 nos dois lados.
 */
export function previaDoPassoEmBatalha(naTela: MapData, tokenId: string, para: Point, muralhas?: readonly MuralhaDaZona[], conhecido?: KnownArea): TokenMoveResult {
  // BARRANCO: o que ele vê do barranco segura a prévia; o host usa todos (o esbarrão avisa a diferença).
  // OBJETO QUE BARRA: o objeto grande que ele vê também; a ficha que está dentro de um sai.
  // NO AR (30/12/2026): quem dirige o que voa passa por cima de tudo, e o casco pousado segura quem anda a pé.
  // NO JEITO DO VEÍCULO (30/12/2026): a água não segura quem dirige o que nada, como no host.
  const noJeitoDoVeiculo = mapaDeQuemDirige(naTela, tokenId)
  const ficha = noJeitoDoVeiculo.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined) return { ok: false, reason: 'unknown_token' }
  const recorte = mapaEmQueElaAnda(noJeitoDoVeiculo, ficha)
  const paredes = comOsCascos(paredesParaAndarDaFicha(semAParedeSobEla(recorte.walls, ficha), recorte, ficha), recorte, ficha)
  const muralha = paredesDaMuralha(casasDasMuralhas(muralhas), recorte.grid)
  return validateTokenMove(
    recorte,
    { playerId: QUEM_ARRASTA, tokenId, x: para.x, y: para.y },
    { [QUEM_ARRASTA]: [tokenId] },
    { occupants: recorte.tokens, terreno: terrenoDaCena(recorte, ficha, conhecido), batalha: { paredesDoJogador: paredes, comCaminho: true, muralha } },
  )
}
