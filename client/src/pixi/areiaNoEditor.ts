import { fundoComAreia } from '../lib/agua/areiaDoFundo'
import { bancosComPincel, naAreiaPintada } from '../lib/agua/bancos'
import { PONTOS_DO_TRACO_MAX, TRACOS_DE_AREIA_MAX } from '../lib/agua/dados'
import { aguaNoPonto, curvaGuardada, distanciaAoTraco } from '../lib/agua/forma'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import { useMapStore } from '../stores/mapStore'
import type { Agua, RegionPoint, TracoDeAreia } from '../types/map'
import type { TracoNoMar } from './agua/tracoNoDesenho'

/**
 * O PINCEL DE AREIA no editor (28/12/2026, dono: "to tentando por areia mas não ta indo"). Pinta areia que FICA em qualquer
 * lugar do mar: ilha, banco de areia ou praia mais larga. Vale no mar desenhado (`Agua.bancos`) e no mar do fundo da cena
 * (`LadoDeFora.areia`, só no térreo). O gesto é o de `aguaNoEditor.ts`; aqui, onde a areia entra e o que muda no mapa.
 */

/** Onde o traço pinta: o id do mar desenhado, ou `null` = o mar do fundo da cena. */
export type MarDoTraco = string | null

/** A prévia enquanto a mão pinta (`setTraco` de `aguaDoMapa.ts`): `mostrar` devolve `false` quando não há água na placa. */
export interface AreiaAoVivo {
  /** O pincel do mar do fundo entrou na mão ou saiu dela: a água de espera precisa de um quadro para nascer. */
  avisarDoPincel: () => void
  mostrar: (mar: MarDoTraco, traco: TracoNoMar) => boolean
  soltar: (mar: MarDoTraco, mudou: boolean) => void
}

/** Até onde vai a areia que o mar ganha sozinho, da beira para fora, em casas. */
const PRAIA_EM_CASAS = 1
const MUITA_AREIA = 'Este mar já tem areia demais. Tire um pouco antes de pôr mais.'

/** O pincel do mar do fundo está na mão: ligado no painel da ferramenta Água, com um mar no fundo e no térreo. */
export function pintandoOFundo(): boolean {
  const { map, pisoAtivo, activeTool } = useMapStore.getState()
  return activeTool === 'agua' && useFerramentaDaAgua.getState().areiaNoFundo && pisoAtivo === 0 && fundoComAreia(map.ladoDeFora)
}

/** A água de cima no ponto, e também o mar cuja ilha está ali: clicar na areia escolhe o mar dela. */
export function aguaOuAreiaNoPonto(aguas: readonly Agua[], grid: number, x: number, y: number): Agua | null {
  return aguaNoPonto(aguas, grid, x, y) ?? aguas.filter((a) => naAreiaPintada(a.bancos, grid, x, y)).at(-1) ?? null
}

/** Pintando o fundo, o traço que começa num mar desenhado é dele: por baixo desse mar a areia do fundo não apareceria. */
export function marDebaixo(aguas: readonly Agua[], grid: number, p: RegionPoint): MarDoTraco {
  const agua = aguaOuAreiaNoPonto(aguas, grid, p.x, p.y)
  return agua !== null && agua.tipo === 'mar' && agua.liquido !== 'lava' ? agua.id : null
}

/** O traço para a prévia. Tirando areia, a água só volta dentro do contorno do mar. */
export function tracoAoVivo(agua: Agua | undefined, modo: TracoNoMar['modo'], raio: number, pontos: readonly RegionPoint[], grid: number): TracoNoMar {
  return { modo, raio, pontos, contorno: agua === undefined ? null : curvaGuardada(agua, grid) }
}

/**
 * A areia que o mar ganha sozinho na beira (`Agua.areia`): "Tirar" a apaga onde o traço chega nela, e "Pôr" desfaz um
 * "Tirar" de antes. Longe da beira a lista fica como está.
 */
function tracosDaBeira(agua: Agua, modo: TracoNoMar['modo'], raio: number, traco: readonly RegionPoint[], grid: number, avisar: (texto: string) => void): TracoDeAreia[] | undefined {
  const antes = agua.areia
  if (modo === 'por' && !(antes ?? []).some((t) => t.modo === 'tirar')) return antes
  const curva = curvaGuardada(agua, grid)
  const beira = [...curva, curva[0], curva[1]]
  if (!traco.some((p) => distanciaAoTraco(beira, p.x, p.y) <= raio + PRAIA_EM_CASAS * grid)) return antes
  if ((antes ?? []).length >= TRACOS_DE_AREIA_MAX) {
    avisar(`A beira deste mar já tem ${TRACOS_DE_AREIA_MAX} traços de areia. Desfaça alguns para pintar mais.`)
    return antes
  }
  const pontos = traco.slice(0, PONTOS_DO_TRACO_MAX).map((q) => ({ x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10 }))
  return [...(antes ?? []), { modo, raio: Math.round(raio * 10) / 10, pontos }]
}

/** O traço solto entra no mapa, num passo só do desfazer. `false` = nada mudou. */
export function pintarAreia(mar: MarDoTraco, modo: TracoNoMar['modo'], raio: number, traco: readonly RegionPoint[], avisar: (texto: string) => void): boolean {
  const { map, setLadoDeFora, mudarAgua } = useMapStore.getState()
  if (mar === null) {
    const fora = map.ladoDeFora
    if (!fundoComAreia(fora)) return false
    const { bancos, cheio } = bancosComPincel(fora.areia, traco, raio, modo === 'por', map.grid)
    if (cheio) avisar(MUITA_AREIA)
    if (bancos === fora.areia) return false
    const { areia: _antes, ...resto } = fora
    setLadoDeFora(bancos === undefined ? resto : { ...resto, areia: bancos })
    return true
  }
  const agua = map.aguas?.find((a) => a.id === mar)
  if (agua === undefined || agua.tipo !== 'mar') return false
  const { bancos, cheio } = bancosComPincel(agua.bancos, traco, raio, modo === 'por', map.grid)
  if (cheio) avisar(MUITA_AREIA)
  const areia = tracosDaBeira(agua, modo, raio, traco, map.grid, avisar)
  if (bancos === agua.bancos && areia === agua.areia) return false
  mudarAgua(mar, { bancos, areia })
  return true
}
