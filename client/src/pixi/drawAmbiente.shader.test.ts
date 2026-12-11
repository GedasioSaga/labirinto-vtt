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
    // O Pixi põe o nome ('ambiente') no texto do shader: o hash prende os dois.
    expect(await hash(programa?.vertex)).toBe('9bad985c6e9a46bfb80c38dd9eb96f7da9a692fd9c0a183c34ca86b8fcc4d07e')
    expect(await hash(programa?.fragment)).toBe('fdf0576f015af3326db3af2b1876a97d52de574764b9d20e7c5d302e8b9b39b3')
  })
})
