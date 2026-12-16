/**
 * Fatia da store do mapa: a SALA QUE INUNDA (6a, 15/12/2026, `lib/agua/enchente.ts`). "Água sobe" põe o lago no
 * contorno da sala, seco e parado; Começar, Pausar e Esvaziar trocam o relógio dele. Cada passo entra no desfazer.
 */
import { corProntaDaAgua } from '../../lib/agua/dados'
import { ATE_PADRAO, comEnchenteComecada, comEnchenteEsvaziando, comEnchentePausada, LIMIAR_BARRA_PADRAO, NIVEL_DE_PARTIDA_PADRAO, nivelValido, segundosValidos, SEGUNDOS_DA_ENCHENTE } from '../../lib/agua/enchente'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Agua, MapData } from '../../types/map'
import type { EnchenteDaAgua } from '../../types/mapa/chaoEAgua'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** O que o painel muda: até onde, o tempo e o limiar que barra (0 a 100). */
export interface MudancaDaEnchente {
  ate?: number
  segundos?: number
  limiarBarra?: number
}

export interface AcoesDaEnchente {
  /** "Água sobe": o lago no contorno da sala, seco e parado. Devolve o id da água, ou `null` (sala que não há, ou já com água). */
  porEnchenteNaSala: (salaId: string) => string | null
  /** `juntar`: a mesma chave em sequência é um passo só do desfazer (o deslizante). */
  mudarEnchente: (aguaId: string, mudanca: MudancaDaEnchente, juntar?: string) => void
  comecarEnchente: (aguaId: string) => void
  pausarEnchente: (aguaId: string) => void
  esvaziarEnchente: (aguaId: string) => void
  /** Tira a água da sala inteira (o lago some). */
  tirarEnchente: (aguaId: string) => void
}

const nivel = (v: number): number => nivelValido(Math.round(v))

function mudada(e: EnchenteDaAgua, m: MudancaDaEnchente): EnchenteDaAgua {
  const nova: EnchenteDaAgua = { ...e }
  if (m.ate !== undefined) nova.ate = nivel(m.ate)
  if (m.segundos !== undefined) nova.segundos = segundosValidos(Math.round(m.segundos))
  if (m.limiarBarra !== undefined) nova.limiarBarra = nivel(m.limiarBarra)
  return nova
}

/** O mapa com a enchente da água `id` trocada por `troca` (o mesmo mapa se a água não enche). */
function comEnchenteTrocada(map: MapData, id: string, troca: (e: EnchenteDaAgua) => EnchenteDaAgua): MapData {
  const aguas = map.aguas
  if (aguas === undefined) return map
  return { ...map, aguas: aguas.map((a) => (a.id === id && a.enchente !== undefined ? { ...a, enchente: troca(a.enchente) } : a)) }
}

export function criarFatiaDaEnchente(ctx: ContextoDaStore) {
  const { get, withHistory } = ctx
  const enche = (id: string): boolean => (get().map.aguas ?? []).some((a) => a.id === id && a.enchente !== undefined)
  const trocar = (id: string, troca: (e: EnchenteDaAgua) => EnchenteDaAgua, juntar?: string): void => {
    if (!enche(id)) return
    withHistory((m) => comEnchenteTrocada(m, id, troca), juntar)
  }
  return {
    porEnchenteNaSala: (salaId) => {
      const { map } = get()
      const sala = map.regions.find((r) => r.id === salaId && r.room !== undefined)
      if (sala === undefined || sala.points.length < 3) return null
      if ((map.aguas ?? []).some((a) => a.enchente?.sala === salaId)) return null
      const id = crypto.randomUUID()
      const piso = pisoDe(sala)
      // Lago parado no contorno da sala (as retas da sala): a água que sobe não corre.
      const agua: Agua = {
        id,
        tipo: 'lago',
        pontos: sala.points.map((p) => ({ x: p.x, y: p.y })),
        reto: true,
        parada: true,
        cor: corProntaDaAgua('rio'),
        corPronta: 'rio',
        enchente: { sala: salaId, de: NIVEL_DE_PARTIDA_PADRAO, ate: ATE_PADRAO, segundos: SEGUNDOS_DA_ENCHENTE.padrao, limiarBarra: LIMIAR_BARRA_PADRAO },
        ...(piso === 0 ? {} : { piso }),
      }
      withHistory((m) => ({ ...m, aguas: [...(m.aguas ?? []), agua] }))
      return id
    },
    mudarEnchente: (id, mudanca, juntar) => trocar(id, (e) => mudada(e, mudanca), juntar),
    comecarEnchente: (id) => trocar(id, (e) => comEnchenteComecada(e, Date.now())),
    pausarEnchente: (id) => trocar(id, (e) => comEnchentePausada(e, Date.now())),
    esvaziarEnchente: (id) => trocar(id, (e) => comEnchenteEsvaziando(e, Date.now())),
    tirarEnchente: (id) => {
      if (!enche(id)) return
      withHistory((m) => {
        const aguas = (m.aguas ?? []).filter((a) => a.id !== id)
        if (aguas.length > 0) return { ...m, aguas }
        const { aguas: _fora, ...resto } = m
        return resto
      })
    },
  } satisfies Partial<MapStoreState>
}
