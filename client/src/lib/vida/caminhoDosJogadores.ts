import type { MapData } from '../../types/map'
import { tunelDaFicha } from '../../regras/ferrovia/quemVai'
import { JANELA_DO_PASSO_MS } from '../../regras/vida/passo'
import type { AndarDoJogador } from './olhosNaCena'

/**
 * R3.2, O CAMINHO DE CADA JOGADOR: onde cada ficha de jogador estava no último tique (e em que cena) e quantas casas
 * andou em cada tique dos últimos 3 s. A suspeita conta o caminho, não só a chegada. O estado é da sessão e mora em
 * quem chama (`stores/vidaStore.ts`); aqui ele só entra e é anotado.
 */
export interface CaminhoDosJogadores {
  readonly ultimaPosicao: Map<string, { sceneId: string; x: number; y: number }>
  readonly andanca: Map<string, Array<{ t: number; casas: number }>>
}

export function novoCaminhoDosJogadores(): CaminhoDosJogadores {
  return { ultimaPosicao: new Map(), andanca: new Map() }
}

/** Esquece o caminho de todos (a abertura de outro mapa, o reset da vida). */
export function esquecerOCaminho(caminho: CaminhoDosJogadores): void {
  caminho.ultimaPosicao.clear()
  caminho.andanca.clear()
}

/**
 * O andar de cada ficha de jogador desta cena neste tique (e anota a posição em `caminho` para o próximo). O anel do
 * passo conta também o arrasto que ainda vai andar (`casasQueContam`, `regras/vida/passo.ts`); aqui essa falta é 0:
 * no app a ficha cai inteira no destino de cada `token.move`, então as casas andadas já levam o arrasto todo.
 * No túnel quem anda é o trem: a posição é anotada, e o passo não conta.
 */
export function andarDosJogadores(caminho: CaminhoDosJogadores, sceneId: string, map: MapData, jogadores: ReadonlySet<string>, agora: number): Map<string, AndarDoJogador> {
  const { ultimaPosicao, andanca } = caminho
  const andar = new Map<string, AndarDoJogador>()
  if (jogadores.size === 0 || map.grid <= 0) return andar
  for (const t of map.tokens) {
    if (!jogadores.has(t.id)) continue
    const antes = ultimaPosicao.get(t.id)
    const andouCasas = antes === undefined || antes.sceneId !== sceneId || tunelDaFicha(map, t) !== undefined ? 0 : Math.hypot(t.x - antes.x, t.y - antes.y) / map.grid
    ultimaPosicao.set(t.id, { sceneId, x: t.x, y: t.y })
    const lista = (andanca.get(t.id) ?? []).filter((p) => agora - p.t < JANELA_DO_PASSO_MS)
    if (andouCasas > 0) lista.push({ t: agora, casas: andouCasas })
    if (lista.length > 0) andanca.set(t.id, lista)
    else andanca.delete(t.id)
    andar.set(t.id, { andouCasas, casasEm3s: lista.reduce((soma, p) => soma + p.casas, 0) })
  }
  return andar
}
