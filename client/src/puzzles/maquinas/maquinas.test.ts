import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { novoDesafio } from '../../lib/desafios'
import { createEmptyMap } from '../../lib/mapFactory'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import type { MapData, Prop } from '../../types/map'
import { puzzleDoModelo } from '../padroes'
import { MODELOS_DE_MAQUINA } from '../tipos'
import { imagensDoVisual, urlDaMaquina, urlDaMiniatura } from './imagens'
import { fimDoMovimentoMs, medidaDaParte, VISUAL_DA_MAQUINA } from './maquinas'
import { minigameDoLugar } from './sugestao'

// O projeto não tem `@types/node`: só o que este teste usa. O caminho parte de `client/`, de onde o vitest roda.
declare module 'node:fs' {
  export function readFileSync(caminho: string, codificacao: 'utf8'): string
}

/** O teto do pedido de 24/12/2026: a máquina responde e o cartão chega em até 2,5 s. */
const TETO_DO_MOVIMENTO_MS = 2500

const objeto = (id: string, mobilia: TipoMobilia, x: number): Prop => ({ id, src: '', x, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia })
const sala = (id: string, name: string, x: number): MapData['regions'][number] => ({
  id, points: [{ x, y: 0 }, { x: x + 400, y: 0 }, { x: x + 400, y: 400 }, { x, y: 400 }], tag: '', visible: true, fillColor: '#222', fillPattern: 'none', opacity: 1, room: { name, wallColor: '#000', wallThickness: 4 },
}) as unknown as MapData['regions'][number]

describe('os visuais de máquina', () => {
  it.each(MODELOS_DE_MAQUINA)('%s: toda parte tem a imagem e a medida do estúdio, e tudo para antes do cartão', (modelo) => {
    const visual = VISUAL_DA_MAQUINA[modelo]
    for (const id of imagensDoVisual(modelo)) expect(urlDaMaquina(modelo, id), `imagem de ${id}`).not.toBeNull()
    for (const id of [...visual.partes.map((parte) => parte.id), 'bocal-redondo', 'bocal-quadrado']) expect(medidaDaParte(modelo, id), `medida de ${id}`).not.toBeNull()
    expect(urlDaMiniatura(modelo)).not.toBeNull()
    expect(fimDoMovimentoMs(modelo)).toBeLessThanOrEqual(visual.esperaMs)
    expect(visual.esperaMs).toBeLessThanOrEqual(TETO_DO_MOVIMENTO_MS)
  })
})

describe('com o movimento reduzido', () => {
  /** Quanto a regra pesa na disputa do CSS: classe, atributo e pseudoclasse valem um cada. */
  const peso = (seletor: string): number => (seletor.match(/[.[]|:/g) ?? []).length
  const regras = (texto: string, valor: string): string[] => Array.from(texto.matchAll(/([^{}]+){([^{}]*)}/g)).filter(([, , corpo]) => new RegExp(`animation: ${valor}`).test(corpo)).flatMap(([, seletores]) => seletores.replace(/\/\*[^]*?\*\//g, '').split(',').map((s) => s.trim()))
  const [comum, reduzido] = readFileSync('src/puzzles/maquinas/maquinas.css', 'utf8').split('@media (prefers-reduced-motion: reduce) {')

  it('nada anda: a regra que para cada peça pesa tanto quanto a que a move', () => {
    const paradas = regras(reduzido, 'none')
    const moventes = regras(comum, 'qmq-(?:vai|cai|volta|em-pe)')
    expect(moventes.length).toBeGreaterThan(3)
    for (const seletor of moventes) {
      const alvo = seletor.split(' ').at(-1)
      expect(Math.max(0, ...paradas.filter((p) => p.endsWith(` ${alvo}`)).map(peso)), seletor).toBeGreaterThanOrEqual(peso(seletor))
    }
  })
})

describe('o visual que combina com o lugar', () => {
  const mapa: MapData = { ...createEmptyMap('m', 'Teste', 60, 20, 50), props: [objeto('g', 'gerador', 100), objeto('b', 'barril', 700), objeto('e', 'elevadorAntigo', 1700)], regions: [sala('s1', 'Cripta do Norte', 1000), sala('s2', 'Moinho do vale', 2200)] }
  const visualEm = (lugar: Parameters<typeof minigameDoLugar>[2], desafio = novoDesafio('d1', 'puzzle')) => {
    const jogo = minigameDoLugar(desafio, mapa, lugar, 0, { 'mec-fusivel': 'item_x' })
    return jogo?.jogo === 'puzzle' && jogo.puzzle.visual.tipo === 'modelo' ? jogo.puzzle.visual.modelo : null
  }

  it('o objeto, o que está ao lado do ponto e o nome da sala dizem o visual; o barril não diz nada', () => {
    expect(visualEm({ tipo: 'objeto', propId: 'g' })).toBe('disjuntores')
    expect(visualEm({ tipo: 'ponto', x: 190, y: 200 })).toBe('disjuntores')
    expect(visualEm({ tipo: 'ponto', x: 1200, y: 200 })).toBe('portaDePedra')
    expect(visualEm({ tipo: 'objeto', propId: 'e' })).toBe('elevador')
    expect(visualEm({ tipo: 'ponto', x: 2400, y: 200 })).toBe('moinho')
    expect(visualEm({ tipo: 'objeto', propId: 'b' })).toBeNull()
  })

  it('o puzzle que o mestre já mexeu, que já tinha lugar ou que veio de "Meus puzzles" não é trocado', () => {
    const novo = novoDesafio('d1', 'puzzle')
    if (novo.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
    const mexido = { ...novo, minigame: { ...novo.minigame, puzzle: { ...puzzleDoModelo('altar'), nome: 'O altar do dono' } } }
    expect(visualEm({ tipo: 'objeto', propId: 'g' }, mexido)).toBeNull()
    expect(visualEm({ tipo: 'objeto', propId: 'g' }, { ...novo, lugar: { tipo: 'ponto', x: 700, y: 200 } })).toBeNull()
    // A Fonte que ele guardou em "Meus puzzles" é uma escolha dele, mesmo igual à de fábrica.
    expect(visualEm({ tipo: 'objeto', propId: 'g' }, { ...novo, minigame: { ...novo.minigame, modeloId: 'guardado' } })).toBeNull()
  })
})
