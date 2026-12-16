/**
 * A SALA QUE INUNDA (6a, 15/12/2026, `lib/agua/enchente.ts`) no desenho da água: o nível anda no uniform
 * `uEnchentes` do shader (a origem e o raio da frente em u, e o nível), sem refazer o campo. Serve o mestre
 * (`Agua.enchente`) e o jogador (`RecorteDaAgua.enchente`) com a mesma conta: o nível no relógio de parede, contado do
 * mesmo instante (`subidaDoRecorte`), e o raio da sala que dá a mesma frente (`raioDoRecorte`).
 * `aguaDoMapa.ts` só chama: `separar` na entrada, `escrever` por vaga, `ativo` para o ticker.
 */
import { andando, coberturaDoNivel, nivelNoInstante, origemDaEnchente, raioDaFrente, raioDoRecorte, raioMaximo, subidaDaEnchente, subidaDoRecorte, type SubidaDaAgua } from '../../lib/agua/enchente'
import type { Agua, RegionPoint } from '../../types/map'

/** A vaga sem enchente: raio negativo (o shader não mexe nela). */
export const SEM_ENCHENTE: readonly number[] = [0, 0, -1, 0]
/** O raio da água que cobre tudo (sem frente): a sala coberta, ou o jogador que não conhece a origem. */
const RAIO_SEM_FRENTE_U = 1e7

interface EnchenteLida {
  assinatura: string
  subida: SubidaDaAgua
  /** `null` = sem frente (a água aparece aos poucos, pelo nível). */
  origem: RegionPoint | null
  raioMax: number
}

export interface EnchentesNoDesenho {
  /** Lê as enchentes da lista e devolve a lista sem elas (o nível não refaz o campo); `mudou`: alguma enchente nova ou trocada. */
  separar: (aguas: readonly Agua[]) => { aguas: readonly Agua[]; mudou: boolean }
  /** O vec4 da vaga `i` (a água `id`) no instante: origem e raio em u (`k` = u por px de mundo) e o nível de 0 a 1. */
  escrever: (id: string, k: number, saida: Float32Array, i: number) => void
  /** Alguma água ainda sobe ou desce. */
  ativo: () => boolean
}

function lida(agua: Agua, agora: number): EnchenteLida | null {
  const doMestre = agua.enchente
  if (doMestre !== undefined) {
    const origem = origemDaEnchente(agua)
    // A forma entra na assinatura: a sala movida leva o lago, e a frente sai do lugar novo.
    return { assinatura: JSON.stringify([doMestre, agua.pontos]), subida: subidaDaEnchente(doMestre), origem, raioMax: raioMaximo(origem, agua.pontos) }
  }
  const recorte = agua.recorte
  const doRecorte = recorte?.enchente
  if (recorte === undefined || doRecorte === undefined) return null
  const origem = doRecorte.origem ?? null
  // O que ela conhece da sala entra na assinatura (pelo tamanho, sem pagar o texto das casas): conhecer mais muda o raio.
  const conhecido = `${recorte.celulas?.length ?? 0}|${(recorte.margens ?? []).map((m) => m.length).join(',')}`
  return { assinatura: `${JSON.stringify(doRecorte)}|${conhecido}`, subida: subidaDoRecorte(doRecorte, agora), origem, raioMax: origem === null ? 0 : raioDoRecorte(origem, recorte) }
}

/** A água sem a enchente: a forma e a cor não mudam com o nível. */
function semEnchente(agua: Agua): Agua {
  if (agua.enchente !== undefined) {
    const { enchente: _soNoUniform, ...resto } = agua
    return resto
  }
  const recorte = agua.recorte
  if (recorte?.enchente === undefined) return agua
  const { enchente: _soNoUniform, ...restoDoRecorte } = recorte
  return { ...agua, recorte: restoDoRecorte }
}

export function criarEnchentesNoDesenho(relogio: () => number = Date.now): EnchentesNoDesenho {
  const lidas = new Map<string, EnchenteLida>()
  return {
    separar(aguas) {
      const enchem = aguas.filter((a) => a.enchente !== undefined || a.recorte?.enchente !== undefined)
      if (enchem.length === 0) {
        const mudou = lidas.size > 0
        lidas.clear()
        return { aguas, mudou }
      }
      const agora = relogio()
      let mudou = false
      const vivas = new Set<string>()
      for (const agua of enchem) {
        vivas.add(agua.id)
        const nova = lida(agua, agora)
        const antes = lidas.get(agua.id)
        // A mesma enchente de novo (o pacote igual, o mapa mexido longe dela): o relógio da chegada fica.
        if (nova === null || (antes !== undefined && antes.assinatura === nova.assinatura)) continue
        lidas.set(agua.id, nova)
        mudou = true
      }
      for (const id of [...lidas.keys()]) {
        if (vivas.has(id)) continue
        lidas.delete(id)
        mudou = true
      }
      return { aguas: aguas.map(semEnchente), mudou }
    },
    escrever(id, k, saida, i) {
      const e = lidas.get(id)
      if (e === undefined) {
        saida.set(SEM_ENCHENTE, 4 * i)
        return
      }
      const nivel = nivelNoInstante(e.subida, relogio())
      const cobriu = e.origem === null || coberturaDoNivel(nivel) >= 1
      const raio = cobriu ? RAIO_SEM_FRENTE_U : raioDaFrente(nivel, e.raioMax) * k
      const origem = e.origem ?? { x: 0, y: 0 }
      saida.set([origem.x * k, origem.y * k, raio, nivel / 100], 4 * i)
    },
    ativo() {
      const agora = relogio()
      for (const e of lidas.values()) if (andando(e.subida, agora)) return true
      return false
    },
  }
}
