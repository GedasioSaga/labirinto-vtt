/**
 * VIGIA DOS RASTROS (mecânica 1, `regras/rastros.ts`): sempre montado na tela do editor, sem desenho. Quando uma
 * ficha da cena aberta anda (o mestre arrastou, o jogador andou, a vida a levou: a posição chega aqui pela store),
 * o passo vira marcas no `rastrosStore`. Quem deixa, o tipo (pegada, sangue, arrasto, molhada) e a poça que molha
 * os pés são da regra; aqui só se diz quem é a ficha (de jogador, caída, a vida em porcento) e quando foi.
 * O figurante da gente de fundo não é ficha: não deixa rastro (1ª entrega). A ficha escondida, secreta ou de camada que
 * os jogadores não veem também não, nem a que o trem leva.
 */
import { useEffect } from 'react'
import type { MapData, Token } from '../types/map'
import { naoPisaNoChao } from '../regras/movimento/jeito'
import { tunelDaFicha } from '../regras/ferrovia/quemVai'
import { rastroDaFicha, rastrosDe, type FichaQueAnda, type Passo } from '../regras/rastros'
import { ehFichaDeJogador } from '../components/vida/soltarJeito'
import { fichasNaCamadaDoJogador } from '../lib/nevoa/escondidoDosJogadores'
import { tokenConditionsOf } from '../lib/tokenConditions'
import { vidasDaCena, type VidasDaCena } from '../lib/vidaDaFicha'
import { personagensAtivos, sistemaAtivo, useAdventureStore } from '../stores/adventureStore'
import { sistemaPorId, useRpgStore } from '../stores/rpgStore'
import { useMapStore } from '../stores/mapStore'
import { useRastrosStore } from '../stores/rastrosStore'
import { levadaPeloTrem } from '../stores/trensStore'
import { cenaAbertaDaVida } from '../stores/vidaStore'

const CEM = 100

/** As vidas das fichas da cena, só quando o sangue está ligado (é a única marca que lê a vida). */
function vidasSeSangra(map: MapData, sangra: boolean): VidasDaCena | null {
  if (!sangra) return null
  const aventura = useAdventureStore.getState()
  const sistema = sistemaPorId(useRpgStore.getState().biblioteca, sistemaAtivo(aventura)) ?? null
  return vidasDaCena(map.tokens, personagensAtivos(aventura), sistema)
}

function fichaQueAnda(ficha: Token, vidas: VidasDaCena | null): FichaQueAnda {
  const vida = vidas?.get(ficha.id)
  return {
    id: ficha.id,
    // Quem voa não pisa no chão (22/12/2026, item 22), nem com "Sempre deixa".
    rastro: naoPisaNoChao(ficha) ? 'nunca' : rastroDaFicha(ficha),
    deJogador: ehFichaDeJogador(ficha),
    caida: tokenConditionsOf(ficha).includes('caido'),
    vida: vida === undefined || vida.maximo <= 0 ? null : (vida.atual / vida.maximo) * CEM,
  }
}

/** Os passos das fichas que andaram entre dois estados do mesmo mapa. */
export function passosDasFichas(antes: MapData, depois: MapData): Passo[] {
  const config = rastrosDe(depois.rastros)
  if (!config.ligado) return []
  const deAntes = new Map<string, Token>(antes.tokens.map((t) => [t.id, t]))
  const andaram = depois.tokens.filter((t) => {
    const anterior = deAntes.get(t.id)
    if (anterior === undefined || (anterior.x === t.x && anterior.y === t.y) || (anterior.piso ?? 0) !== (t.piso ?? 0)) return false
    // Quem o trem leva não pisa no chão; e, no túnel, a pegada por cima do morro contaria onde ele está.
    return !levadaPeloTrem(t) && tunelDaFicha(antes, anterior) === undefined && tunelDaFicha(depois, t) === undefined
  })
  if (andaram.length === 0) return []
  // A ficha que os jogadores não veem não marca o chão: a pegada contaria onde ela anda (bug 58, 22/12/2026).
  const aVista = fichasNaCamadaDoJogador(depois, andaram).filter((t) => t.hidden !== true && t.secret !== true)
  if (aVista.length === 0) return []
  const vidas = vidasSeSangra(depois, config.sangue)
  return aVista.flatMap((ficha) => {
    const anterior = deAntes.get(ficha.id)
    if (anterior === undefined) return []
    return [{ ficha: fichaQueAnda(ficha, vidas), antes: { x: anterior.x, y: anterior.y }, depois: { x: ficha.x, y: ficha.y }, piso: ficha.piso ?? 0 }]
  })
}

export function VigiaDosRastros() {
  useEffect(
    () =>
      useMapStore.subscribe((estado, antes) => {
        const { map } = estado
        // Outra cena, ou nada mudou nas fichas, ou rastros desligados: nada a marcar.
        if (map.id !== antes.map.id || map.tokens === antes.map.tokens || map.rastros?.ligado !== true) return
        const passos = passosDasFichas(antes.map, map)
        if (passos.length > 0) useRastrosStore.getState().andar(cenaAbertaDaVida(), passos, map.rastros, map.grid, map.pocas, Date.now())
      }),
    [],
  )
  return null
}
