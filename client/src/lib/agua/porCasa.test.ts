/**
 * A água repartida pelas casas (`porCasa.ts`) responde o mesmo que a forma inteira (`forma.ts`) e que o recorte da
 * jogadora, ponto a ponto, e deixa a prévia do passo em batalha leve num mapa grande com rio que barra: antes cada ponto
 * da busca media o rio inteiro, e um arrasto para a outra margem passava de meio segundo parado.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, RegionPoint, Token } from '../../types/map'
import { previaDoPassoEmBatalha } from '../batalha/previaDoPasso'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap } from '../mapFactory'
import { validateTokenMove } from '../moveValidation'
import { pontoNaAgua } from './forma'
import { aguaPorCasa, trechoPertoDaAgua } from './porCasa'
import { pontoNoRecorte, provaDaAguaDoRecorte, provaDaAguaQueBarra } from './regra'

const G = 64
const DONO = { p1: ['bia'] }

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const bia = (x: number, y: number): Token => ({ id: 'bia', characterId: null, name: 'Bia', x: x * G, y: y * G, size: 1, image: null })
function cena(colunas: number, linhas: number, aguas: Agua[], ficha: Token): MapData {
  return { ...createEmptyMap('m1', 'Cena', colunas, linhas, G), tokens: [ficha], aguas }
}
/** Rio que desce o mapa inteiro pelo meio, serpenteando 2 casas para cada lado. */
function rioDoMeio(colunas: number, linhas: number): Agua {
  const pontos = Array.from({ length: 30 }, (_, i): RegionPoint => ({ x: (colunas / 2 + Math.sin(i) * 2) * G, y: ((i * linhas) / 29) * G }))
  return { id: 'rio', tipo: 'rio', cor: '#3388aa', barra: true, largura: 2, pontos }
}

describe('a água repartida pelas casas', () => {
  it('dá a mesma resposta da forma inteira, no mestre e no recorte, e a casa que ela recusa não tem água', () => {
    const sorte = sorteio(7)
    const torto = Array.from({ length: 9 }, (_, i): RegionPoint => {
      const raio = (3 + sorte() * 6) * G
      return { x: 14 * G + Math.cos((i / 9) * 2 * Math.PI) * raio, y: 10 * G + Math.sin((i / 9) * 2 * Math.PI) * raio }
    })
    const canto = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
    const aguas: Agua[] = [
      { ...rioDoMeio(28, 20), largura: 3 },
      { id: 'lago', tipo: 'lago', cor: '#3388aa', barra: true, pontos: torto },
      { id: 'tanque', tipo: 'lago', reto: true, cor: '#3388aa', barra: true, pontos: [canto(3, 3), canto(9.3, 3), canto(9.3, 12), canto(3, 12)] },
    ]
    const doRecorte = filterMapForPlayer(cena(28, 20, aguas, bia(12.5, 9.5)), 'p1', DONO, 7 * G).map.aguas ?? []
    expect(doRecorte).toHaveLength(3)
    let molhados = 0
    for (const agua of [...aguas, ...doRecorte]) {
      const { naCasa, medida } = aguaPorCasa(agua, G)
      const inteira = (x: number, y: number): boolean => (agua.recorte === undefined ? pontoNaAgua(agua, G, x, y) : pontoNoRecorte(agua, G, x, y))
      for (let k = 0; k < 6000; k += 1) {
        // Um terço em cima das linhas e dos meios da casa, onde a borda decide.
        const passo = k % 3 === 0 ? G / 2 : 0.1
        const x = Math.round((sorte() * 30 * G - G) / passo) * passo
        const y = Math.round((sorte() * 22 * G - G) / passo) * passo
        const molhado = medida(x, y) !== null
        // No lago do recorte a casa da beira é mais fina que a célula inteira: a margem conhecida separa a terra.
        if (agua.recorte === undefined || agua.tipo === 'rio') expect(molhado, `${agua.id} em ${x}, ${y}`).toBe(inteira(x, y))
        else if (molhado) expect(inteira(x, y), `${agua.id} em ${x}, ${y}`).toBe(true)
        if (molhado) {
          molhados += 1
          expect(naCasa(Math.floor(x / G), Math.floor(y / G)), `a casa de ${x}, ${y}`).toBe(true)
        }
      }
    }
    expect(molhados).toBeGreaterThan(4000)
  })

  it('nunca chama de seco um trecho que a prova da água barra, e poupa a maior parte dos trechos', () => {
    const sorte = sorteio(23)
    const canto = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
    const aguas: Agua[] = [rioDoMeio(28, 20), { id: 'tanque', tipo: 'lago', reto: true, cor: '#3388aa', barra: true, pontos: [canto(3, 3), canto(8, 3), canto(8, 9), canto(3, 9)] }]
    const mapa = cena(28, 20, aguas, bia(12.5, 9.5))
    const { map: recorte } = filterMapForPlayer(mapa, 'p1', DONO, 9 * G)
    for (const [prova, lista] of [[provaDaAguaQueBarra(mapa, 0), aguas], [provaDaAguaDoRecorte(recorte, 0), recorte.aguas ?? []]] as const) {
      const perto = trechoPertoDaAgua(lista, G)
      let barrados = 0
      let secos = 0
      for (let k = 0; k < 8000; k += 1) {
        // Metade de centro a centro de casas vizinhas (a busca), metade de um ponto solto (a saída da ficha), às vezes em cima da linha da grade.
        const de = canto(Math.floor(sorte() * 28) + (k % 2 === 0 ? 0.5 : sorte()), Math.floor(sorte() * 20) + (k % 2 === 0 ? 0.5 : sorte()))
        const para = k % 5 === 0 ? canto(Math.round(de.x / G) + 1, Math.round(de.y / G)) : { x: de.x + (Math.floor(sorte() * 3) - 1) * G, y: de.y + (Math.floor(sorte() * 3) - 1) * G }
        const barra = prova?.(de, para) != null
        if (barra) barrados += 1
        if (!perto(de, para)) secos += 1
        if (barra) expect(perto(de, para), `${de.x},${de.y} a ${para.x},${para.y}`).toBe(true)
      }
      expect(barrados).toBeGreaterThan(300)
      expect(secos).toBeGreaterThan(4000)
    }
  })

  it('em volta de um tanque reto na grade, a prévia dá os mesmos blocos do host em toda casa', () => {
    const tanque: Agua = { id: 'tanque', tipo: 'lago', reto: true, cor: '#3388aa', barra: true, pontos: [[6, 5], [9, 5], [9, 7], [6, 7]].map(([x, y]) => ({ x: x * G, y: y * G })) }
    // Da ficha à quina de cima do tanque é uma diagonal só: quem passa rente a ela anda 5 blocos, quem dá a volta, 6.
    const mapa = cena(14, 11, [tanque], bia(1.5, 9.5))
    const { map: recorte } = filterMapForPlayer(mapa, 'p1', DONO, 40 * G)
    for (let casa = 0; casa < 14 * 11; casa += 1) {
      const alvo = { x: ((casa % 14) + 0.5) * G, y: (Math.floor(casa / 14) + 0.5) * G }
      const noHost = validateTokenMove(mapa, { playerId: 'p1', tokenId: 'bia', ...alvo }, DONO, { batalha: { paredesDoJogador: [] } })
      expect(previaDoPassoEmBatalha(recorte, 'bia', alvo), `casa ${casa % 14}, ${Math.floor(casa / 14)}`).toMatchObject(noHost)
    }
  })

  it('num mapa de 100 x 70 com o rio no meio, a prévia para a outra margem cabe num quadro lento', () => {
    const mapa = cena(100, 70, [rioDoMeio(100, 70)], bia(4.5, 35.5))
    const { map: recorte } = filterMapForPlayer(mapa, 'p1', DONO, 60 * G)
    const tempos = Array.from({ length: 9 }, (_, k): number => {
      const inicio = performance.now()
      const previa = previaDoPassoEmBatalha(recorte, 'bia', { x: 80.5 * G, y: (k * 7 + 3.5) * G })
      const ms = performance.now() - inicio
      expect(previa).toEqual({ ok: false, reason: 'agua' })
      return ms
    }).sort((a, b) => a - b)
    // Era 526 ms no meio dos tempos. O teto tem folga para a máquina ocupada.
    expect(tempos[4]).toBeLessThan(100)
  })
})
