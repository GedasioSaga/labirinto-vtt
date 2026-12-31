import type { ParedeDoPasso } from '../../lib/batalha/blocos'
import { passoEmBatalha } from '../../lib/batalha/movimentoEmBatalha'
import type { AutorDBT } from '../../lib/dbt/batalha/tipos'
import { custoEntreCasas } from '../../regras/movimento/custo'
import { terrenoDaCena } from '../../regras/movimento/terreno'
import { comAtmosferaDaCampanha } from '../atmosferaDaCampanha'
import type { MapData } from '../../types/map'
import type { BatalhaDBTState } from '../batalhaDBTStore'
import type { BatalhaState } from './tipos'

/** L7f (c): o caminho do arrasto do mestre não conta parede (ele põe a ficha onde quiser). */
const SEM_PAREDES_NO_ARRASTO: readonly ParedeDoPasso[] = []

const MESTRE: AutorDBT = { tipo: 'mestre' }

/** As duas batalhas do mapa da aventura (a mesma cena nunca está nas duas), lidas na hora de cada passo. */
export interface BatalhasDoArrasto {
  batalha: () => Pick<BatalhaState, 'cenas' | 'ligada' | 'somarCaminho' | 'arrastarOsAgarrados'>
  dbt: () => Pick<BatalhaDBTState, 'cenas' | 'somarCaminho'>
}

/**
 * L7d (m) e L7f (c) do laboratório: o mestre soltou, na batalha, uma ficha da luta. O caminho soma na batalha como o
 * passo do jogador e o arrasto da Arena (`somarCaminho`: o Mov da vez, a trilha, o "foge de perto", a armadilha e a zona
 * que testa quem entra), pelas casas do caminho mais curto da casa de antes até a de agora, sem parede (`passoEmBatalha`).
 * Depois, o agarrado vai junto até colar nela, pelo Mover da mesa, com a linha "arrastou" e o Desfazer dela (o Ctrl+Z do
 * mestre volta só a ficha que ele arrastou). `antes` = o mapa do começo do arrasto; `depois`, o de agora. Fora da batalha,
 * ficha fora da luta ou sem andar uma casa: nada.
 * L7h (fila nº 14e (d)): na batalha DBT a ficha da luta soma igual, pelo `somarCaminho` dela, com o mestre de autor (a
 * linha "andou" e o Desfazer do mestre, como o passo do jogador leva o jogador em `App.tsx`).
 * TERRENO CUSTA MAIS (22/12/2026, item 22): o que soma no Mov é o custo, como no passo do jogador.
 */
export function andarDoMestreNaBatalha(antes: MapData, depois: MapData, sceneKey: string, tokenId: string | null, batalhas: BatalhasDoArrasto): void {
  const de = tokenId === null ? undefined : antes.tokens.find((token) => token.id === tokenId)
  const para = tokenId === null ? undefined : depois.tokens.find((token) => token.id === tokenId)
  if (tokenId === null || de === undefined || para === undefined || !(depois.grid > 0)) return
  const casas = Math.round(Math.max(Math.abs(para.x - de.x), Math.abs(para.y - de.y)) / depois.grid)
  if (casas === 0) return
  const custoDaCasa = custoEntreCasas(terrenoDaCena(comAtmosferaDaCampanha(antes), de), depois.grid, para.size)
  const caminho = () => passoEmBatalha({ grid: depois.grid, colunas: depois.width, linhas: depois.height, de: { x: de.x, y: de.y }, para: { x: para.x, y: para.y }, tamanho: para.size, passoMaximo: null, paredesDoHost: SEM_PAREDES_NO_ARRASTO, paredesDoJogador: SEM_PAREDES_NO_ARRASTO, noChao: () => true, ocupada: () => false, custoDaCasa })
  const batalha = batalhas.batalha()
  if (!batalha.ligada(sceneKey)) {
    const dbt = batalhas.dbt()
    const cena = dbt.cenas[sceneKey]
    if (cena === undefined || !Object.hasOwn(cena.combatentes, tokenId)) return
    const passo = caminho()
    if (passo.ok && passo.blocos > 0) dbt.somarCaminho(sceneKey, tokenId, passo.custo ?? passo.blocos, passo.caminho, MESTRE)
    return
  }
  const turnos = batalha.cenas[sceneKey]?.turnos
  if (turnos === undefined) return
  const naLuta = turnos.cartas.some((carta) => carta.tokenId === tokenId) || (turnos.invocados ?? []).some((invocado) => invocado.tokenId === tokenId)
  if (!naLuta) return
  const passo = caminho()
  if (passo.ok && passo.blocos > 0) batalha.somarCaminho(sceneKey, tokenId, passo.custo ?? passo.blocos, passo.caminho)
  batalhas.batalha().arrastarOsAgarrados(sceneKey, tokenId, casas, { tipo: 'mestre' })
}
