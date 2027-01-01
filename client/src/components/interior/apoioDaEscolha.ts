import { NOME_DO_JOGO } from '../../minigames/mesa/comum'
import type { ListasDeFora } from '../../regras/interior/citados'
import type { ModeloDeInterior } from '../../regras/interior/modelos'
import { useJogoDeMesaDoMestreStore } from '../../stores/jogoDeMesaDoMestreStore'
import { ondeOMobiliarPos } from '../../stores/ondeOMobiliarPos'
import type { MapData, Region } from '../../types/map'
import type { Epoca } from '../../types/mapa/epoca'

/*
 * O que a escolha do interior e o "Mobiliar a casa" usam igual: a chave de um passo do Ctrl+Z, as listas da sessão
 * que o Trocar respeita e o tamanho da sala para a sugestão.
 */

let escolhasAbertas = 0
/** A chave de um passo do Ctrl+Z: cada escolha aberta (e cada "Mobiliar a casa") tem a sua. */
export function novaChave(onde: string): string {
  escolhasAbertas += 1
  return `interior:${onde}:${escolhasAbertas}`
}

/** As mesas com convite ou partida aberta, e onde o Mobiliar pôs cada móvel: o Trocar não tira a mesa do jogo nem o móvel arrastado. */
export function listasDeFora(): ListasDeFora {
  const { jogos } = useJogoDeMesaDoMestreStore.getState()
  const partidas = jogos.partidas.filter((p) => !p.acabou).map((p) => ({ propId: p.propId, jogo: NOME_DO_JOGO[p.jogo] }))
  const convites = jogos.convites.map((c) => ({ propId: c.propId, jogo: NOME_DO_JOGO[c.jogo] }))
  return { mesasComJogo: [...partidas, ...convites], lugares: ondeOMobiliarPos() }
}

/** Quantas casas cabem na sala (área do polígono sobre a casa): a sugestão pelo tamanho. */
export function casasDaSala(sala: Region, grade: number): number {
  let dobro = 0
  for (let i = 0; i < sala.points.length; i += 1) {
    const a = sala.points[i]
    const b = sala.points[(i + 1) % sala.points.length]
    dobro += a.x * b.y - b.x * a.y
  }
  return grade > 0 ? Math.abs(dobro) / 2 / (grade * grade) : 0
}

export const modeloDaEpoca = (m: ModeloDeInterior, epoca: Epoca): boolean => m.epoca === 'ambas' || m.epoca === epoca

/**
 * O último passo do Ctrl+Z é o que pôs estes móveis: eles estão no mapa e o mapa do topo do `past` ainda não os tem.
 * Se o mestre editou outra coisa depois, o topo já tem os móveis e o Desfazer desfaria a outra coisa: falso. Não
 * compara referência: o passo da ficha que anda (`applyPlayerChange`) reescreve o `past` inteiro.
 */
export function passoDosMoveisNoTopo(past: readonly Pick<MapData, 'props'>[], map: Pick<MapData, 'props'>, postos: readonly string[]): boolean {
  if (postos.length === 0 || past.length === 0) return false
  const ids = new Set(postos)
  return map.props.some((p) => ids.has(p.id)) && !past[past.length - 1].props.some((p) => ids.has(p.id))
}
