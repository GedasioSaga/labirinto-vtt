import { describe, expect, it, vi } from 'vitest'
import type { GlProgram, Renderer } from 'pixi.js'
import { aquecerAmbiente } from './drawAmbiente'

/**
 * Caracterização (Fase 3, 11/12/2026): o texto do shader das partículas do
 * Ambiente, gravado no código de antes do corte. O shader saiu para
 * `ambiente/shaderDasParticulas.ts`; o hash prova que o texto não mudou.
 */

const { programas } = vi.hoisted(() => ({ programas: new Map<string, GlProgram>() }))

vi.mock('./aquecerPrograma', () => ({
  // Nunca resolve: o teste só quer o programa que cada um pede para aquecer (pela mensagem de aviso).
  aquecerPrograma: (_renderer: unknown, programa: GlProgram, aviso: string) => {
    programas.set(aviso, programa)
    return new Promise<boolean>(() => {})
  },
  programaPronto: () => undefined,
}))

async function hash(texto: string | undefined): Promise<string> {
  const resumo = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto ?? ''))
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

describe('drawAmbiente: o shader das partículas de antes do corte', () => {
  it('o programa do Ambiente tem o mesmo texto de antes', async () => {
    const renderer = {} as Renderer // teste: o renderer só passa adiante para o `aquecerPrograma`, trocado acima
    void aquecerAmbiente(renderer)
    const programa = programas.get('[ambiente] o shader não compilou nesta placa; o Ambiente não aparece')
    expect(programa).toBeDefined()
    // 14/12/2026: os dois mudaram de propósito: a fumaça com cor virou gás (C1-ATMOSFERA).
    // 31/12/2026: os dois mudaram de propósito outra vez: a areia deitada pelo vento é um tipo a mais (`regras/atmosfera/`).
    // 31/12/2026: e outra vez: a caverna só tapa o que é da atmosfera (`uNaCaverna`); a chuva e a neve do mestre continuam a cair nela.
    // O Pixi põe o nome ('ambiente') no texto do shader: o hash prende os dois.
    expect(await hash(programa?.vertex)).toBe('a29e04cf2b75ac75eff1247cf8ed1ab784ce793d93ec34ff2f75eef9df1bb981')
    expect(await hash(programa?.fragment)).toBe('247085f390cbf1ef1fc20edfbb4ce6f1d3e256c151342e325ce9b8a56fbef275')
  })
})
