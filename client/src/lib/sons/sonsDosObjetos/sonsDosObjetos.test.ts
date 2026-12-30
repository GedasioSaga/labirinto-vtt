import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { SomDoObjeto } from '../../../types/map'
import { forcaDoRitmo } from '../../ritmoDaLuz'
import { SONS_PRONTOS } from './listaDosProntos'
import { inicioDoLaco, proximoToque, quedaDoSom, sonsAOuvir, SONS_AO_MESMO_TEMPO_MAX } from './mistura'
import { gerarSomPronto, PICO_MAXIMO } from './prontos'

const TAXA = 48_000

/** O cliente não tem os tipos do Node: só a variável de ambiente interessa aqui. */
declare const process: { env: Record<string, string | undefined> }

/** Com SONS_PROVAS=<pasta>, cada som vira um `.wav` de 3 laços, para ouvir e medir fora daqui. */
function gravar(nome: string, onda: Float32Array): void {
  const pasta = process.env.SONS_PROVAS
  if (pasta === undefined) return
  mkdirSync(pasta, { recursive: true })
  const amostras = onda.length * 3
  const bytes = new Uint8Array(44 + amostras * 2)
  const vista = new DataView(bytes.buffer)
  const texto = (palavra: string, onde: number): void => [...palavra].forEach((letra, i) => vista.setUint8(onde + i, letra.charCodeAt(0)))
  texto('RIFF', 0)
  vista.setUint32(4, bytes.length - 8, true)
  texto('WAVEfmt ', 8)
  vista.setUint32(16, 16, true)
  vista.setUint16(20, 1, true)
  vista.setUint16(22, 1, true)
  vista.setUint32(24, TAXA, true)
  vista.setUint32(28, TAXA * 2, true)
  vista.setUint16(32, 2, true)
  vista.setUint16(34, 16, true)
  texto('data', 36)
  vista.setUint32(40, amostras * 2, true)
  for (let i = 0; i < amostras; i += 1) vista.setInt16(44 + i * 2, Math.round((onda[i % onda.length] ?? 0) * 32767), true)
  writeFileSync(`${pasta}/${nome}.wav`, bytes)
}

describe('os sons prontos dos objetos', () => {
  it.each(SONS_PRONTOS.map((s) => s.id))('%s: sem estalo na emenda, sem estouro e sempre igual', (id) => {
    const onda = gerarSomPronto(id, TAXA)
    gravar(id, onda)
    let pico = 0
    let maiorSalto = 0
    let energia = 0
    for (let i = 0; i < onda.length; i += 1) {
      const x = onda[i] ?? Number.NaN
      pico = Math.max(pico, Math.abs(x))
      energia += x * x
      if (i > 0) maiorSalto = Math.max(maiorSalto, Math.abs(x - (onda[i - 1] ?? 0)))
    }
    expect(Number.isFinite(energia)).toBe(true)
    expect(pico).toBeLessThanOrEqual(PICO_MAXIMO + 1e-6)
    expect(Math.sqrt(energia / onda.length), 'som baixo demais para se ouvir').toBeGreaterThan(0.02)
    const emenda = Math.abs((onda[0] ?? 0) - (onda[onda.length - 1] ?? 0))
    expect(emenda, 'a emenda do laço estala').toBeLessThanOrEqual(maiorSalto)
    // A curvatura da onda na emenda não passa da que o próprio som tem no meio do laço: estalo é curva fora do comum.
    const n = onda.length
    const curva = (i: number): number => Math.abs((onda[(i + 1) % n] ?? 0) - 2 * (onda[i % n] ?? 0) + (onda[(i - 1 + n) % n] ?? 0))
    // A lista de números tipada e a comparação número a número: a música tem 17 s, e do jeito comum a conta passava dos 5 s do teste.
    const comum = Float64Array.from({ length: n }, (_, i) => curva(i)).sort()[Math.floor(n * 0.999)] ?? 0
    expect(Math.max(curva(n - 2), curva(n - 1), curva(0), curva(1)), 'a emenda faz uma curva fora do comum').toBeLessThanOrEqual(comum)
    const outra = gerarSomPronto(id, TAXA)
    expect(outra.length === n && outra.every((x, i) => x === onda[i]), 'a segunda vez saiu diferente').toBe(true)
  })

  it('o alarme e a sirene crescem quando a luz deles acende, na hora do mundo de cada tela', () => {
    for (const [id, tipo] of [['alarme', 'pulsa'], ['sirene', 'sirene']] as const) {
      const onda = gerarSomPronto(id, TAXA)
      const duracao = onda.length / TAXA
      // A altura do som e o agudo dele, em 40 ms a partir do ponto do laço que toca na hora do mundo `ms`.
      const noLaco = (ms: number): { altura: number; agudo: number } => {
        const inicio = Math.round(inicioDoLaco(`pronto:${id}`, ms / 1000, duracao) * TAXA)
        let soma = 0
        let cruzamentos = 0
        const largura = Math.round(0.04 * TAXA)
        for (let i = 0; i < largura; i += 1) {
          const x = onda[(inicio + i) % onda.length] ?? 0
          soma += x * x
          if (i > 0 && Math.sign(x) !== Math.sign(onda[(inicio + i - 1) % onda.length] ?? 0)) cruzamentos += 1
        }
        return { altura: Math.sqrt(soma / largura), agudo: cruzamentos }
      }
      const instantes = Array.from({ length: 80 }, (_, i) => 1_797_000_000_000 + i * 50)
      const acesa = instantes.filter((ms) => forcaDoRitmo({ tipo }, ms, 'x') > 0.85).map(noLaco)
      const apagada = instantes.filter((ms) => forcaDoRitmo({ tipo }, ms, 'x') < 0.35).map(noLaco)
      const media = (lista: number[]) => lista.reduce((a, b) => a + b, 0) / lista.length
      expect(acesa.length > 4 && apagada.length > 4, tipo).toBe(true)
      // O alarme sobe de volume com a luz; a sirene troca para o tom agudo com ela.
      if (id === 'alarme') expect(media(acesa.map((n) => n.altura)), 'o alarme sobe com a luz').toBeGreaterThan(media(apagada.map((n) => n.altura)) * 3)
      else expect(media(acesa.map((n) => n.agudo)), 'a sirene fica aguda com a luz').toBeGreaterThan(media(apagada.map((n) => n.agudo)) * 1.2)
    }
  })
})

describe('quem se ouve', () => {
  const som = (mais: Partial<SomDoObjeto> = {}): SomDoObjeto => ({ fonte: 'pronto:alarme', volume: 1, alcance: 10, ...mais })
  const objeto = (id: string, x: number, mais: Partial<SomDoObjeto> = {}) => ({ id, x, y: 0, width: 50, height: 50, som: som(mais) })

  it('inteiro perto, cai com a distância, mudo no alcance, e o mais perto vence entre iguais', () => {
    expect(quedaDoSom(0.5, 10)).toBe(1)
    expect(quedaDoSom(4, 10)).toBeGreaterThan(quedaDoSom(7, 10))
    expect(quedaDoSom(10, 10)).toBe(0)
    const dois = sonsAOuvir([objeto('longe', 400), objeto('perto', 100)], [{ x: 0, y: 0 }], 50)
    expect(dois).toHaveLength(1)
    expect(dois[0]?.ganho).toBeCloseTo(quedaDoSom(1.5, 10), 5)
    expect(sonsAOuvir([objeto('a', 100)], [], 50)).toEqual([])
    expect(sonsAOuvir([{ ...objeto('a', 100), som: som({ desligado: true }) }, { ...objeto('b', 100), hidden: true }], [{ x: 0, y: 0 }], 50)).toEqual([])
    const muitos = Array.from({ length: 30 }, (_, i) => objeto(`o${i}`, 100 + i, { aCada: { min: 5, max: 9 } }))
    expect(sonsAOuvir(muitos, [{ x: 0, y: 0 }], 50)).toHaveLength(SONS_AO_MESMO_TEMPO_MAX)
    // Passou do teto: ficam os mais altos, já com a distância. Os nove têm o mesmo volume, então sai o mais longe.
    const nove = Array.from({ length: 9 }, (_, i) => objeto(`n${i}`, 60 + i * 40, { aCada: { min: 5, max: 9 } }))
    const ficam = sonsAOuvir(nove, [{ x: 0, y: 0 }], 50).map(({ voz }) => voz.split('|')[0])
    expect(ficam).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'])
    // Volume vale tanto quanto distância: o alto a duas casas e meia passa à frente dos baixinhos colados.
    const alto = sonsAOuvir([...nove.slice(0, 8).map((o) => ({ ...o, som: { ...o.som, volume: 0.2 } })), objeto('alto', 150, { aCada: { min: 5, max: 9 } })], [{ x: 0, y: 0 }], 50)
    expect(alto[0]?.voz.split('|')[0]).toBe('alto')
  })

  it('de vez em quando: entre um toque e outro passam de min a max, iguais em toda tela', () => {
    let agora = 1_797_000_000
    let antes: number | null = null
    for (let i = 0; i < 200; i += 1) {
      const quando = proximoToque('sino', { min: 4, max: 10 }, agora)
      expect(quando).toBeGreaterThan(agora)
      expect(proximoToque('sino', { min: 4, max: 10 }, quando - 0.5)).toBe(quando)
      if (antes !== null) {
        expect(quando - antes).toBeGreaterThanOrEqual(4 - 1e-6)
        expect(quando - antes).toBeLessThanOrEqual(10 + 1e-6)
      }
      antes = quando
      agora = quando + 0.001
    }
  })
})
