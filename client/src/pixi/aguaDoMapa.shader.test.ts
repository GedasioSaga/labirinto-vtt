import { describe, expect, it, vi } from 'vitest'
import { Ticker, type GlProgram, type Renderer } from 'pixi.js'
import { criarAguaDoMapa, ESPERA_DO_CAMPO_MS, MS_POR_QUADRO, PONTES_NA_AGUA, pixelsDoRuidoDaAgua } from './aguaDoMapa'
import type { Agua } from '../types/map'

/**
 * Caracterização (Fase 3, 11/12/2026): o texto dos shaders da água e as
 * constantes exportadas, gravados no código de antes do corte. Os shaders
 * saíram para `agua/shaderDaAgua.ts`; o hash prova que o texto não mudou.
 */

const { programas } = vi.hoisted(() => ({ programas: [] as GlProgram[] }))

vi.mock('./aquecerPrograma', () => ({
  // Nunca resolve: o teste só quer o programa que a água pede para aquecer.
  aquecerPrograma: (_renderer: unknown, programa: GlProgram) => {
    programas.push(programa)
    return new Promise<boolean>(() => {})
  },
  programaPronto: () => undefined,
}))

async function hash(texto: string | undefined): Promise<string> {
  const resumo = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto ?? ''))
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Os bytes em base64, em pedaços (o ruído tem 256 KB: um `fromCharCode(...tudo)` estoura a pilha). */
function base64(bytes: Uint8Array): string {
  let binario = ''
  for (let i = 0; i < bytes.length; i += 8192) binario += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binario)
}

const LAGO: Agua = { id: 'a1', tipo: 'lago', cor: '#336699', pontos: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }] }

describe('aguaDoMapa: o shader e as constantes de antes do corte', () => {
  it('as constantes exportadas não mudam', async () => {
    expect(MS_POR_QUADRO).toBe(1000 / 30)
    expect(ESPERA_DO_CAMPO_MS).toBe(120)
    expect(PONTES_NA_AGUA).toBe(16)
    expect(await hash(base64(pixelsDoRuidoDaAgua()))).toBe('7ca99eba8af780ebeefcf9c49fc3e52a328842f0095e1b35491e22872b01387b')
  })

  it('o programa da água tem o mesmo texto de antes', async () => {
    const renderer = {} as Renderer // teste: o renderer só passa adiante para o `aquecerPrograma`, trocado acima
    const ticker = new Ticker()
    const agua = criarAguaDoMapa({ renderer, ticker, pedir: () => undefined, reducedMotion: () => true })
    agua.atualizar({ cena: 'c1', aguas: [LAGO], grid: 50 })
    agua.destruir()
    ticker.destroy()
    expect(programas.length).toBeGreaterThan(0)
    const programa = programas[0]
    // O Pixi põe o nome ('agua-do-mapa') no texto do shader: o hash prende os dois.
    expect(await hash(programa.vertex)).toBe('ef3fbc4ab868cc5249e4dffb72342ad43f16a1e057d1db56e7cccbb8ab1b6c86')
    // 14/12/2026: o rio seco pela comporta (uSecos e o leito seco) mudou o texto de propósito. Volta 3: a força do
    // encharcado no uVagas.w e as poças redondas sorteadas por célula. Depois da comporta aprovada: a poça barrenta,
    // de borda macia (o azul cheio lia como um quadradinho azul no leito).
    // 15/12, volta 3 da sala que inunda: fora da água da enchente, nada (a faixa de barro da jogadora passava da parede).
    // 28/12/2026: a areia pintada no meio do mar (a ilha, a prévia do pincel e o mar do fundo) entrou no texto.
    // 30/12/2026: o bloco da lava foi para `agua/lavaNoShader.ts`, e a "Lava fria" (a do vulcão que dorme) entrou nele.
    // 31/12/2026: a água viva (veios, fundura, beira torta, junção sem vinco) e a crosta do trecho de lava que a comporta cortou.
    expect(await hash(programa.fragment)).toBe('8b43e5229086891be29bd6182d0e53ffdc690a9ef6d297a3dc4557587042ccb0')
  })
})
