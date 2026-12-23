import { criarSom, type SomDaAlquimia } from '../som'

/** O contexto de áudio da mesa e o volume dela. Nasce no primeiro gesto de quem joga: antes disso o navegador não deixa tocar. */
export interface AudioDaBancada {
  som: SomDaAlquimia
  definirGanho(ganho: number): void
  retomar(): void
  fechar(): void
}

/** Troca de volume sem estalo. */
const SUAVIZAR_GANHO_S = 0.02

/** `null` = o navegador não tem áudio: a mesa segue muda. */
export function abrirAudio(ganho: number): AudioDaBancada | null {
  if (typeof AudioContext !== 'function') return null
  try {
    const ctx = new AudioContext()
    const volume = ctx.createGain()
    volume.gain.value = ganho
    volume.connect(ctx.destination)
    return {
      som: criarSom(ctx, volume),
      definirGanho: (g) => volume.gain.setTargetAtTime(g, ctx.currentTime, SUAVIZAR_GANHO_S),
      retomar: () => {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
      },
      fechar: () => void ctx.close().catch(() => undefined),
    }
  } catch {
    return null
  }
}
