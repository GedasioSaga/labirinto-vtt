import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import * as mapFactory from '../lib/mapFactory'
import { criarMovel, ehMovelDoChao } from '../lib/doMobilia/catalogo'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import type { PedidoDoInterior } from '../regras/interior/aplicar'
import { ladoGirado, type GiroReto } from '../regras/interior/colocacao'
import { BIT_DO_LADO, gradeDaSala, type Lado } from '../regras/interior/gradeDaSala'
import { MODELOS_DE_INTERIOR, modeloDeInterior } from '../regras/interior/modelos'
import { saidaDaVez, type OpcoesDaSaida } from '../regras/interior/saidaDaVez'
import { varianteDoModelo } from '../regras/interior/variantes'
import type { MapData, Prop, Region, Wall } from '../types/map'

/**
 * TROCAR SEGURO na fatia (PARTE-4, I3, teste 2): a sala com móveis, "Trocar os móveis" por um Quarto, depois um
 * "Outro" e uma troca de modelo na mesma escolha; um Ctrl+Z ("Desfazer") devolve o mapa igual ao de antes, num passo só.
 */

const s = () => useMapStore.getState()
const GRADE = 64
const SALA: Region = {
  id: 'r-casa',
  tag: 'sala',
  fillColor: '#8a6a44',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Casa' },
  points: [{ x: 0, y: 0 }, { x: 6 * GRADE, y: 0 }, { x: 6 * GRADE, y: 5 * GRADE }, { x: 0, y: 5 * GRADE }],
}
// A parede de baixo com a porta no meio (casa 2 a 3).
const parede = (id: string, x1: number, x2: number, door: Wall['door']): Wall => ({ id, x1, y1: 5 * GRADE, x2, y2: 5 * GRADE, blocksLight: true, blocksMove: true, door })

describe('interior: Trocar e Desfazer', () => {
  let antes: MapData
  beforeEach(() => {
    const base = mapFactory.createEmptyMap('m', 'M', 10, 8, GRADE)
    s().loadMap({
      ...base,
      regions: [SALA],
      walls: [parede('w-1', 0, 2 * GRADE, null), parede('w-porta', 2 * GRADE, 3 * GRADE, { open: false, locked: false, kind: 'normal' }), parede('w-2', 3 * GRADE, 6 * GRADE, null)],
      props: [criarMovel('caixa', { x: GRADE / 2, y: GRADE / 2 }, GRADE, 'velha-1'), criarMovel('barril', { x: 5.5 * GRADE, y: GRADE / 2 }, GRADE, 'velha-2')],
    })
    antes = s().map
  })

  it('Trocar, Outro e troca de modelo são um passo só; o Desfazer devolve o mapa de antes', () => {
    const chave = 'interior:r-casa:1'
    const primeiro = s().mobiliarSala({ salaId: 'r-casa', modeloId: 'quarto', modo: 'trocar', vez: 1 }, chave)
    expect(primeiro?.tirados.slice().sort()).toEqual(['velha-1', 'velha-2'])
    expect(primeiro?.postos.length).toBeGreaterThan(0)
    expect(s().map.props.some((p) => p.id === 'velha-1')).toBe(false)
    const outro = s().mobiliarSala({ salaId: 'r-casa', modeloId: 'quarto', modo: 'trocar', vez: primeiro?.vez ?? 1, outro: true, tirarAntes: primeiro?.postos }, chave)
    expect(outro?.vez).not.toBe(primeiro?.vez)
    s().mobiliarSala({ salaId: 'r-casa', modeloId: 'cozinha', modo: 'trocar', vez: outro?.vez ?? 1, tirarAntes: outro?.postos }, chave)
    expect(s().past.length).toBe(1)

    s().undo()
    expect(s().map).toEqual(antes)
  })

  it('o móvel que o mestre arrastou ou girou fica no Outro, e os novos desviam dele; a sala que andou inteira não segura nenhum', () => {
    const mexer = (muda: (p: Prop) => Prop): void => useMapStore.setState(({ map }) => ({ map: { ...map, props: map.props.map(muda) } }))
    const pedir = (vez: number, tirarAntes?: readonly string[]) => s().mobiliarSala({ salaId: 'r-casa', modeloId: 'quarto', modo: 'trocar', vez, outro: tirarAntes !== undefined, tirarAntes }, 'interior:r-casa:2')
    const primeiro = pedir(1)
    const [arrastado, girado] = s().map.props.filter((p) => primeiro?.postos.includes(p.id) && p.emCima !== true)
    mexer((p) => (p.id === arrastado.id ? { ...p, x: 3 * GRADE, y: 2.5 * GRADE } : p.id === girado.id ? { ...p, rotation: (p.rotation ?? 0) + 45 } : p))
    const ficam = s().map.props.filter((p) => p.id === arrastado.id || p.id === girado.id)
    const outro = pedir(primeiro?.vez ?? 1, primeiro?.postos)
    expect(s().map.props.filter((p) => primeiro?.postos.includes(p.id))).toEqual(ficam)
    expect(outro?.ficaram.map((f) => f.motivos)).toEqual([['lugar'], ['lugar']])
    const novos = s().map.props.filter((p) => outro?.postos.includes(p.id) && p.emCima !== true)
    expect(novos.length).toBeGreaterThan(0)
    for (const p of novos) expect(Math.abs(p.x - 3 * GRADE) < GRADE / 4 && Math.abs(p.y - 2.5 * GRADE) < GRADE / 4).toBe(false)

    // A casa inteira anda duas casas, com o que há nela.
    s().loadMap(antes)
    const daCasa = pedir(1)
    useMapStore.setState(({ map }) => ({ map: { ...map, regions: map.regions.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p, x: p.x + 2 * GRADE })) })), walls: map.walls.map((w) => ({ ...w, x1: w.x1 + 2 * GRADE, x2: w.x2 + 2 * GRADE })), props: map.props.map((p) => ({ ...p, x: p.x + 2 * GRADE })) } }))
    expect(pedir(daCasa?.vez ?? 1, daCasa?.postos)?.ficaram).toEqual([])
    expect(s().map.props.some((p) => daCasa?.postos.includes(p.id))).toBe(false)
  })
})

/**
 * SALA PEQUENA (print `docs/design/cidade-viva/tela-interior-pequena.png`, 18/12/2026): a Sala de 3 x 3 casas da
 * ferramenta Sala com parede só no lado da porta (a casa da jornada). Os lados sem parede desenhada viravam um vão da
 * aresta inteira, a faixa livre reservava as 9 casas e os 12 modelos diziam "não cabe".
 */
describe('interior: sala 3x3 do app', () => {
  it('sala 3x3 do app recebe a peça principal do Quarto', () => {
    const base = mapFactory.createEmptyMap('m', 'M', 10, 8, GRADE)
    const { region } = buildRoomFromDraft('r-pequena', ['w-n', 'w-l', 'w-s', 'w-o'], { x: 0, y: 0 }, { x: 3 * GRADE, y: 3 * GRADE }, undefined, undefined, 'Casa pequena')
    const embaixo = (id: string, x1: number, x2: number, door: Wall['door']): Wall => ({ id, x1, y1: 3 * GRADE, x2, y2: 3 * GRADE, blocksLight: true, blocksMove: true, door })
    s().loadMap({ ...base, regions: [region], walls: [embaixo('w-1', 0, GRADE, null), embaixo('w-porta', GRADE, 2 * GRADE, { open: false, locked: false, kind: 'normal' }), embaixo('w-2', 2 * GRADE, 3 * GRADE, null)] })
    // As opções de fábrica da escolha (Medieval, Médio, faixa livre de 1 casa), como a tela pede.
    const opcoes: OpcoesDaSaida = { epoca: 'medieval', padrao: 'medio', quantidade: 'media', enfeites: true, teto: 24, faixa: { ligada: true, casas: 1 } }
    const resultado = s().mobiliarSala({ salaId: 'r-pequena', modeloId: 'quarto', modo: 'trocar', vez: 1, opcoes }, 'interior:r-pequena:1')
    const camas = new Set(modeloDeInterior('quarto')?.pecas.find((p) => p.id === 'cama')?.candidatos.map((c) => c.tipo))
    const postos = s().map.props.filter((p) => resultado?.postos.includes(p.id))
    expect(postos.map((p) => p.mobilia).filter((tipo) => tipo !== undefined && camas.has(tipo)), `postos: ${postos.map((p) => p.mobilia).join(', ')}; faltou: ${JSON.stringify(resultado?.faltou)}`).toHaveLength(1)
  })
})

/**
 * DUAS SALAS VIZINHAS SEM PAREDE ENTRE ELAS (volta 2 do conselho, 18/12/2026): a Cozinha e a Sala lado a lado, da
 * ferramenta Sala, com as paredes da divisa apagadas e cada uma com a porta embaixo. Desde o 33fa06620 a aresta sem
 * parede virava borda com encosto, e um móvel "de parede" encostava as costas na divisa e tapava a passagem.
 */
describe('interior: duas salas vizinhas sem parede entre elas', () => {
  const LINHAS = 4
  const DIVISA = 5 * GRADE
  const GIROS: readonly GiroReto[] = [0, 90, 180, 270]
  // A coluna colada à divisa, na grade de cada sala (a da Cozinha é a última; a da Sala, a primeira).
  const LADOS_DA_DIVISA: readonly { readonly salaId: string; readonly lado: Lado; readonly coluna: number }[] = [
    { salaId: 'r-cozinha', lado: 'leste', coluna: 4 },
    { salaId: 'r-sala', lado: 'oeste', coluna: 0 },
  ]
  const opcoes: OpcoesDaSaida = { epoca: 'medieval', padrao: 'medio', quantidade: 'cheia', enfeites: true, teto: 24, faixa: { ligada: true, casas: 1 } }

  function mapaDasVizinhas(): MapData {
    const base = mapFactory.createEmptyMap('m', 'M', 12, 6, GRADE)
    const cozinha = buildRoomFromDraft('r-cozinha', ['c-n', 'c-l', 'c-s', 'c-o'], { x: 0, y: 0 }, { x: DIVISA, y: LINHAS * GRADE }, undefined, undefined, 'Cozinha')
    const sala = buildRoomFromDraft('r-sala', ['s-n', 's-l', 's-s', 's-o'], { x: DIVISA, y: 0 }, { x: 10 * GRADE, y: LINHAS * GRADE }, undefined, undefined, 'Sala')
    const embaixo = (id: string, x1: number, x2: number, door: Wall['door']): Wall => ({ id, x1, y1: LINHAS * GRADE, x2, y2: LINHAS * GRADE, blocksLight: true, blocksMove: true, door })
    const porta: Wall['door'] = { open: false, locked: false, kind: 'normal' }
    // Saem a divisa (o leste da Cozinha e o oeste da Sala) e as paredes de baixo, que voltam com a porta.
    const fora = new Set(['c-l', 's-o', 'c-s', 's-s'])
    const walls = [...cozinha.walls, ...sala.walls].filter((w) => !fora.has(w.id))
    walls.push(embaixo('c-s1', 0, 2 * GRADE, null), embaixo('c-porta', 2 * GRADE, 3 * GRADE, porta), embaixo('c-s2', 3 * GRADE, DIVISA, null))
    walls.push(embaixo('s-s1', DIVISA, 7 * GRADE, null), embaixo('s-porta', 7 * GRADE, 8 * GRADE, porta), embaixo('s-s2', 8 * GRADE, 10 * GRADE, null))
    return { ...base, regions: [cozinha.region, sala.region], walls }
  }

  /** As casas do mapa (coluna, linha) que um móvel que barra cobre: a pegada girada, encolhida um nada. */
  function casasDosMoveis(props: readonly Prop[]): Set<string> {
    const casas = new Set<string>()
    const folga = 0.05 * GRADE
    for (const p of props) {
      if (p.mobilia === undefined || ehMovelDoChao(p.mobilia)) continue
      const deitado = Math.round((p.rotation ?? 0) / 90) % 2 === 1
      const meiaLargura = (deitado ? p.height : p.width) / 2
      const meiaAltura = (deitado ? p.width : p.height) / 2
      for (let c = Math.floor((p.x - meiaLargura + folga) / GRADE); c <= Math.floor((p.x + meiaLargura - folga) / GRADE); c += 1) {
        for (let l = Math.floor((p.y - meiaAltura + folga) / GRADE); l <= Math.floor((p.y + meiaAltura - folga) / GRADE); l += 1) casas.add(`${c},${l}`)
      }
    }
    return casas
  }

  it('depois de Mobiliar as duas, nenhum móvel fica de costas na divisa e a passagem entre elas fica livre', () => {
    for (const modelo of MODELOS_DE_INTERIOR) {
      for (let vez = 1; vez <= 3; vez += 1) {
        const mapa = mapaDasVizinhas()
        const onde = `${modelo.id}, vez ${vez}`
        // As costas: a peça na parede (ou no canto) do arranjo que a fatia põe na vez. A divisa é a única parede
        // daquele lado em cada sala; a costas para lá é costas na divisa.
        for (const { salaId, lado, coluna } of LADOS_DA_DIVISA) {
          const grade = gradeDaSala(mapa, salaId)
          expect(grade, salaId).not.toBeNull()
          if (grade === null) continue
          for (let l = 0; l < grade.linhas; l += 1) expect(grade.encosto[l * grade.colunas + coluna] & BIT_DO_LADO[lado], `${salaId}: encosto na divisa, linha ${l}`).toBe(0)
          const arranjo = saidaDaVez(grade, modelo, opcoes, vez)
          const pecas = varianteDoModelo(modelo, arranjo.variante).pecas
          for (const posta of arranjo.pecas) {
            const peca = pecas.find((p) => p.id === posta.peca)
            const giro = GIROS.find((g) => g === posta.giro)
            if (peca === undefined || giro === undefined || (peca.onde.em !== 'parede' && peca.onde.em !== 'canto')) continue
            expect(ladoGirado(peca.onde.costas ?? 'norte', giro), `${onde}: ${posta.tipo} de costas na divisa (${salaId})`).not.toBe(lado)
          }
        }
        // A passagem: "Mobiliar a casa" nas duas, num passo só; uma casa de cada lado, frente a frente, fica livre.
        s().loadMap(mapa)
        const pedidos: PedidoDoInterior[] = LADOS_DA_DIVISA.map(({ salaId }) => ({ salaId, modeloId: modelo.id, modo: 'trocar', vez, opcoes }))
        expect(s().mobiliarComodos(pedidos, `interior:vizinhas:${vez}`)?.length, onde).toBe(2)
        // No mapa, a coluna 4 é a última da Cozinha e a 5, a primeira da Sala.
        const ocupadas = casasDosMoveis(s().map.props)
        const livres = Array.from({ length: LINHAS }, (_, l) => l).filter((l) => !ocupadas.has(`4,${l}`) && !ocupadas.has(`5,${l}`))
        expect(livres.length, `${onde}: a passagem entre a Cozinha e a Sala`).toBeGreaterThan(0)
      }
    }
  })
})
