/**
 * UM YOUTUBE DE LUGAR POR VEZ (23/12/2026), com um motor de mentira que anota o que soa: na troca, o de agora desce até
 * o silêncio e para antes de o outro abrir; na fronteira entre dois lugares, os volumes quase iguais não ficam trocando
 * de vídeo; o que falha conta o motivo e dá a vez ao próximo.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EventoDoMotor, MotivoDaRecusa } from '../aoVivo/motor'
import type { MotorDoYoutube } from '../youtube/motorDoYoutube'
import type { SomAOuvir } from './mistura'
import { criarYoutubeDoLugar } from './youtubeDoLugar'

const TAVERNA = 'taverna_001'
const FORJA = 'forja_00001'
const BLOQUEADO = 'bloqueado_1'

const som = (video: string, ganho: number): SomAOuvir => ({ voz: `porta:${video}`, som: { fonte: `youtube:${video}`, volume: ganho, alcance: 1 }, ganho })

function motorDeMentira() {
  const ouvintes = new Set<(evento: EventoDoMotor) => void>()
  const vivos = new Map<string, { video: string; volume: number }>()
  /** O que aconteceu, em ordem: 'abre forja', 'para taverna em 0'. */
  const diario: string[] = []
  let maisJuntos = 0
  const emitir = (evento: EventoDoMotor) => ouvintes.forEach((ouvinte) => ouvinte(evento))
  const motor: MotorDoYoutube = {
    tocar(instancia, fonte, { volumeDoEfeito, loop }) {
      vivos.set(instancia, { video: fonte.video, volume: volumeDoEfeito })
      maisJuntos = Math.max(maisJuntos, vivos.size)
      diario.push(`abre ${fonte.video}`)
      setTimeout(() => {
        if (!vivos.has(instancia)) return
        if (fonte.video !== BLOQUEADO) {
          emitir({ tipo: 'tocando', instancia, loop, duracaoS: 60, deslocamentoS: 0, inicioEmMs: 0 })
          return
        }
        vivos.delete(instancia)
        emitir({ tipo: 'recusado', instancia, motivo: 'youtube-bloqueado' })
      }, 300)
      return { aceito: true }
    },
    parar(instancia) {
      const vivo = vivos.get(instancia)
      if (vivo === undefined) return
      vivos.delete(instancia)
      diario.push(`para ${vivo.video} em ${vivo.volume}`)
      emitir({ tipo: 'terminou', instancia, motivo: 'parado' })
    },
    pararTudo: () => undefined,
    mudarVolume(instancia, volume) {
      const vivo = vivos.get(instancia)
      if (vivo !== undefined) vivo.volume = volume
    },
    assinar(ouvinte) {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    desmontar: () => vivos.clear(),
  }
  return { motor, diario, soando: () => [...vivos.values()], maisJuntos: () => maisJuntos }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('um YouTube de lugar por vez', () => {
  it('troca só quando o outro chega bem mais alto, sem os dois juntos; o que falha dá a vez e conta o motivo', () => {
    const { motor, diario, soando, maisJuntos } = motorDeMentira()
    const falhas: [string, MotivoDaRecusa][] = []
    const lugar = criarYoutubeDoLugar({ abrirMotor: () => motor, destravado: () => true, aoFalhar: (video, motivo) => falhas.push([video, motivo]), aoTocar: () => undefined })
    const passo = (lista: SomAOuvir[], ms: number) => {
      lugar.atualizar(lista, 0.5)
      vi.advanceTimersByTime(ms)
    }

    // Entra na taverna: sobe do silêncio até o ganho × o controle "Efeitos de sala".
    passo([som(TAVERNA, 0.8), som(FORJA, 0.2)], 1500)
    expect(soando()).toEqual([{ video: TAVERNA, volume: 0.4 }])
    // Na fronteira: dez passos indo e voltando meia casa, com tempo de sobra para a troca inteira em cada um.
    for (let i = 0; i < 10; i += 1) passo([som(TAVERNA, i % 2 === 0 ? 0.5 : 0.45), som(FORJA, i % 2 === 0 ? 0.45 : 0.5)], 900)
    expect(diario, 'não troca na fronteira').toEqual([`abre ${TAVERNA}`])
    // Entra na forja: a taverna desce até o silêncio, para, e só então a forja abre.
    passo([som(TAVERNA, 0.2), som(FORJA, 0.8)], 1500)
    expect(diario.slice(1)).toEqual([`para ${TAVERNA} em 0`, `abre ${FORJA}`])
    expect(soando()).toEqual([{ video: FORJA, volume: 0.4 }])

    // O vídeo que o dono não deixa tocar fora do YouTube: o motivo sai uma vez, e volta a forja, sem insistir nele.
    passo([som(BLOQUEADO, 1), som(FORJA, 0.3)], 5000)
    expect(falhas).toEqual([[BLOQUEADO, 'youtube-bloqueado']])
    expect(soando().map((v) => v.video)).toEqual([FORJA])
    expect(diario.filter((linha) => linha === `abre ${BLOQUEADO}`)).toHaveLength(1)

    // Longe de tudo (ou no mudo, que manda a lista vazia): cala.
    passo([], 1500)
    expect(soando()).toEqual([])
    expect(maisJuntos(), 'nunca dois ao mesmo tempo').toBe(1)
    lugar.destruir()
  })
})
