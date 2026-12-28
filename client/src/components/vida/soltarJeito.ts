/**
 * SOLTAR UM JEITO NO MAPA (R2.4 da rotina de NPC): o arrasto do acervo dos jeitos (`AcervoDosJeitos.tsx`) termina aqui.
 * Em cima de uma ficha: ela passa para o dia dela já com o jeito (um passo do Ctrl+Z). No chão: nasce um NPC com o jeito
 * ("NPC do nada", `DESENHO.md` §2). Depois, a ficha fica escolhida e o cartão "Anda e vigia" abre no dia dele, com o lápis e a
 * atenção à mão, como no protótipo (`app.js`, `darVida`: a página vai para a ficha).
 */
import { selectionOfItem } from '../../lib/selectionModel'
import { tokenRadiusFor } from '../../lib/tokenPlacement'
import { criarToken } from '../../stores/criarToken'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Token } from '../../types/map'
import type { JeitoDaFicha, JeitoSalvo } from '../../types/mapa/diaDaFicha'

/** O que vai no gesto: o jeito de fábrica e, de "Meus jeitos", o guardado. */
export interface JeitoNoGesto {
  base: JeitoDaFicha
  salvo?: JeitoSalvo
  /** O nome que aparece no fantasma e no NPC novo ("Guarda", "Guarda do Tomé"). */
  nome: string
}

/** Folga em volta do disco da ficha para o soltar pegar nela, em casas. */
const FOLGA_DO_SOLTAR_CASAS = 0.3
/** O elemento do mapa do mestre (`doApp/telaDoEditor.tsx`). */
const SELETOR_DO_MAPA = '.lb-editor__canvas'

export type OndeSoltou = 'ficha' | 'chao' | 'fora' | 'jogador'

/** O mapa do mestre na tela; `null` = o editor não está montado. */
export function elementoDoMapa(): HTMLElement | null {
  return document.querySelector<HTMLElement>(SELETOR_DO_MAPA)
}

/** O ponto da tela em px de mundo, só se ali está o mapa (o painel que o cobre não conta); `null` = fora dele. */
export function mundoDoPonteiro(clientX: number, clientY: number): { x: number; y: number } | null {
  const mapa = elementoDoMapa()
  const sob = document.elementFromPoint(clientX, clientY)
  if (mapa === null || sob === null || !mapa.contains(sob)) return null
  const caixa = mapa.getBoundingClientRect()
  const { camera } = useMapStore.getState()
  return { x: (clientX - caixa.left - camera.x) / camera.scale, y: (clientY - caixa.top - camera.y) / camera.scale }
}

/** A ficha do piso aberto sob o ponto (a de cima, a mais perto do centro); `null` = chão. */
export function fichaNoPonto(map: MapData, ponto: { x: number; y: number }, piso: number): Token | null {
  let melhor: Token | null = null
  let menor = Number.POSITIVE_INFINITY
  for (const t of map.tokens) {
    if ((t.piso ?? 0) !== piso) continue
    const d = Math.hypot(t.x - ponto.x, t.y - ponto.y)
    if (d <= tokenRadiusFor(map.grid, t.size) + FOLGA_DO_SOLTAR_CASAS * map.grid && d < menor) {
      menor = d
      melhor = t
    }
  }
  return melhor
}

/** Ficha de jogador (a marca ou a ficha ligada do tipo Jogador) não recebe jeito: o jeito é do NPC. */
export function ehFichaDeJogador(token: Token): boolean {
  if (token.playerCharacter === true) return true
  if (token.characterId === null) return false
  return personagensAtivos(useAdventureStore.getState()).find((p) => p.id === token.characterId)?.tipo === 'jogador'
}

/** A ficha fica escolhida e o cartão "Anda e vigia" abre: com vida, a linha aberta é O dia dele. */
export function mostrarODiaDela(tokenId: string): void {
  useMapStore.getState().setSelection(selectionOfItem({ kind: 'token', id: tokenId }))
  useLivroDoMestreStore.getState().abrirPagina('ficha')
  // A seleção nova faz o livro abrir a Ficha DEPOIS da renderização (`useFichaAFrente`), e o `abrirPagina` fecha a
  // sub-ficha: o cartão abre na volta seguinte do laço, depois desse efeito.
  window.setTimeout(() => {
    if (useMapStore.getState().map.tokens.some((t) => t.id === tokenId)) useLivroDoMestreStore.getState().abrirSubFicha(tokenId, 'anda')
  }, 0)
}

/** Dá o jeito do gesto à ficha e mostra o dia dela. */
export function darJeitoDoGesto(tokenId: string, jeito: JeitoNoGesto): void {
  useMapStore.getState().darJeito(tokenId, jeito.base, jeito.salvo)
  mostrarODiaDela(tokenId)
}

/** "Guarda 1", "Guarda 2"...: o primeiro número livre entre as fichas do mapa. */
function nomeDoNpcNovo(map: MapData, nome: string): string {
  const usados = new Set(map.tokens.map((t) => t.name))
  let n = 1
  while (usados.has(`${nome} ${n}`)) n += 1
  return `${nome} ${n}`
}

/** O fim do arrasto em `clientX`, `clientY`: o que aconteceu. */
export function soltarJeito(jeito: JeitoNoGesto, clientX: number, clientY: number): OndeSoltou {
  const ponto = mundoDoPonteiro(clientX, clientY)
  if (ponto === null) return 'fora'
  const { map, pisoAtivo } = useMapStore.getState()
  const ficha = fichaNoPonto(map, ponto, pisoAtivo)
  if (ficha !== null) {
    if (ehFichaDeJogador(ficha)) return 'jogador'
    darJeitoDoGesto(ficha.id, jeito)
    return 'ficha'
  }
  const id = criarToken(nomeDoNpcNovo(map, jeito.nome), { at: ponto, npc: true, ...(pisoAtivo === 0 ? {} : { piso: pisoAtivo }) }, null)
  if (id === null) return 'fora'
  darJeitoDoGesto(id, jeito)
  return 'chao'
}
