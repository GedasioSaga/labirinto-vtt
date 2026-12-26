import type { TamanhoDaFesta } from '../../../regras/cassino/maquinas'
import { abriuOBau, denteDaAlavanca, festa, ficha, GANHO_DO_CASSINO, negado, parouORolo, puxou, rolando, suspense } from '../som'

/** O som da máquina aberta. Nasce no primeiro gesto de quem joga: antes disso o navegador não deixa tocar. */
export interface SomDaMaquina {
  dente(): void
  puxou(): void
  rolando(): void
  parou(rolo: number, ultimo: boolean): void
  suspense(duraS: number): void
  festa(tamanho: TamanhoDaFesta): void
  bau(): void
  ficha(): void
  negado(): void
  definirGanho(ganho: number): void
  retomar(): void
  fechar(): void
}

const SUAVIZAR_GANHO_S = 0.02

/** `null` = o navegador não tem áudio: a máquina segue muda. */
export function abrirSom(ganho: number): SomDaMaquina | null {
  if (typeof AudioContext !== 'function') return null
  try {
    const ctx = new AudioContext()
    const volume = ctx.createGain()
    volume.gain.value = ganho * GANHO_DO_CASSINO
    volume.connect(ctx.destination)
    let calarRolos: ((quando: number) => void) | null = null
    const calar = (): void => {
      calarRolos?.(ctx.currentTime)
      calarRolos = null
    }
    return {
      dente: () => denteDaAlavanca(ctx, volume, ctx.currentTime),
      puxou: () => puxou(ctx, volume, ctx.currentTime),
      rolando: () => {
        calar()
        calarRolos = rolando(ctx, volume, ctx.currentTime)
      },
      parou: (rolo, ultimo) => {
        parouORolo(ctx, volume, rolo, ctx.currentTime)
        if (ultimo) calar()
      },
      suspense: (duraS) => suspense(ctx, volume, ctx.currentTime, duraS),
      festa: (tamanho) => festa(ctx, volume, tamanho, ctx.currentTime),
      bau: () => abriuOBau(ctx, volume, ctx.currentTime),
      ficha: () => ficha(ctx, volume, ctx.currentTime),
      negado: () => {
        calar()
        negado(ctx, volume, ctx.currentTime)
      },
      definirGanho: (g) => volume.gain.setTargetAtTime(g * GANHO_DO_CASSINO, ctx.currentTime, SUAVIZAR_GANHO_S),
      retomar: () => {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
      },
      fechar: () => void ctx.close().catch(() => undefined),
    }
  } catch {
    return null
  }
}
