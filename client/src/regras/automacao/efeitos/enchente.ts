/**
 * EFEITO 3, SALA QUE INUNDA (fatia b): a enchente da água `alvo` começa (até `ate`, ou o "até onde" dela), pausa ou
 * esvazia, no instante do mundo (`agoraMs`). A regra é a do painel da Sala (`lib/agua/enchente.ts`):
 * `comEnchenteComecada`, `comEnchentePausada` e `comEnchenteEsvaziando`.
 *
 * O `antes` é o MODO e o "até onde" de antes ("subindo:100", "parada:100", "esvaziando:100"), nunca o nível: a água
 * não volta no tempo. A volta põe o modo de antes a partir do nível de agora, como no exemplo (iv) do plano ("pausar o
 * Bolsão; puxar de novo: começa"). Água apagada, ou sem enchente: nada muda.
 */
import { comEnchenteComecada, comEnchenteEsvaziando, comEnchentePausada, nivelValido } from '../../../lib/agua/enchente'
import type { MapData } from '../../../types/map'
import type { EnchenteDaAgua } from '../../../types/mapa/chaoEAgua'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

type ModoDaEnchente = 'subindo' | 'parada' | 'esvaziando'

interface Guardado {
  modo: ModoDaEnchente
  ate: number
}

function modoDe(e: EnchenteDaAgua): ModoDaEnchente {
  if (e.desde === undefined) return 'parada'
  return e.esvaziando === true ? 'esvaziando' : 'subindo'
}

function ehModo(texto: string): texto is ModoDaEnchente {
  return texto === 'subindo' || texto === 'parada' || texto === 'esvaziando'
}

/** O `antes` gravado ("parada:100"), ou `null` se o arquivo trouxe outra coisa (a volta não faz nada). */
function lerGuardado(texto: string): Guardado | null {
  const [modo, ate, ...sobra] = texto.split(':')
  if (modo === undefined || ate === undefined || sobra.length > 0 || !ehModo(modo) || ate.trim() === '') return null
  const numero = Number(ate)
  return Number.isFinite(numero) ? { modo, ate: nivelValido(numero) } : null
}

/** A enchente no modo pedido, a partir do nível de agora (as contas de `lib/agua/enchente.ts` leem o `ate` antigo). */
function noModo(e: EnchenteDaAgua, modo: ModoDaEnchente, ate: number, agoraMs: number): EnchenteDaAgua {
  const mudada = modo === 'subindo' ? comEnchenteComecada(e, agoraMs) : modo === 'parada' ? comEnchentePausada(e, agoraMs) : comEnchenteEsvaziando(e, agoraMs)
  return { ...mudada, ate }
}

function comEnchente(mapa: MapData, aguaId: string, enchente: EnchenteDaAgua): MapData {
  return { ...mapa, aguas: (mapa.aguas ?? []).map((a) => (a.id === aguaId ? { ...a, enchente } : a)) }
}

export const efeitoDeEnchente: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'enchente') return null
    const e = (mundo.mapa.aguas ?? []).find((a) => a.id === efeito.alvo)?.enchente
    return e === undefined ? null : `${modoDe(e)}:${e.ate}`
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'enchente') return mundo
    const e = (mundo.mapa.aguas ?? []).find((a) => a.id === efeito.alvo)?.enchente
    if (e === undefined) return mundo
    if (passo.sentido === 'volta') {
      const guardado = lerGuardado(passo.antes)
      return guardado === null ? mundo : comMapa(mundo, comEnchente(mundo.mapa, efeito.alvo, noModo(e, guardado.modo, guardado.ate, mundo.agoraMs)))
    }
    const modo: ModoDaEnchente = efeito.valor === 'comecar' ? 'subindo' : efeito.valor === 'pausar' ? 'parada' : 'esvaziando'
    // O "até onde" do efeito só vale no começar; ausente, o da própria enchente.
    const ate = efeito.valor === 'comecar' && efeito.ate !== undefined ? nivelValido(efeito.ate) : e.ate
    return comMapa(mundo, comEnchente(mundo.mapa, efeito.alvo, noModo(e, modo, ate, mundo.agoraMs)))
  },
}
