import { describe, expect, it } from 'vitest'
import type { MiraNoMapa } from '../stores/batalha/miraNoMapa'
import { centeredCamera } from '../player/playerCamera'
import { caixaDasCasas, casasAVista, casasDaMiraInteira, centrarNoLivre, enquadrarAMira } from './cameraDaMira'
import type { Bounds } from './world'

/**
 * A CÂMERA DA MIRA (29/11/2026). O caso típico é o da jornada task-jornada-esquecidos-alcance (print
 * esquecidos-01.png, 1280x800): o painel do jogador à esquerda, a faixa da ordem no alto, a janela da mira
 * no meio e a ficha da Ana logo atrás da borda direita dela, no zoom 1,5. O Tiro Distante (alvo até 3 casas)
 * acende as 48 casas em volta da Ana; a jornada mediu 17 a 25 delas à vista.
 */
const TELA = { width: 1280, height: 800 }
const GRADE = 50
const POR_CIMA: readonly Bounds[] = [
  { minX: 0, minY: 0, maxX: 340, maxY: 800 }, // o painel do jogador
  { minX: 515, minY: 15, maxX: 985, maxY: 185 }, // a faixa da ordem
  { minX: 360, minY: 290, maxX: 935, maxY: 650 }, // a janela da mira
  { minX: 1160, minY: 15, maxX: 1280, maxY: 80 }, // "Fora das salas" e "Tela acesa"
  { minX: 1220, minY: 520, maxX: 1275, maxY: 780 }, // som, mão, + e −
]
const livre = (x: number, y: number) => !POR_CIMA.some((b) => x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY)

const ANA = { col: 3, row: 5, tamanho: 1 }
const MIRA_DO_TIRO: MiraNoMapa = {
  tokenId: 'tok-ana',
  forma: { tipo: 'alvo', ate: 3 },
  cor: 'azul',
  quemUsa: ANA,
  direcao: null,
  acendeQuemUsa: false,
  mapa: { segmentos: [], colunas: 16, linhas: 10, grade: GRADE },
  centro: null,
  alvos: [],
  fichas: [],
}

describe('câmera da mira', () => {
  it('põe as 48 casas do tiro inteiras fora do menu da mira, mexendo o mínimo', () => {
    // A câmera de antes: a Ana (meio da casa 3,5) em (940, 400) da tela, no zoom 1,5, logo atrás da mira.
    const escala = 1.5
    const antes = { scale: escala, x: 940 - 3.5 * GRADE * escala, y: 400 - 5.5 * GRADE * escala }
    const doTiro = casasDaMiraInteira(MIRA_DO_TIRO).filter((casa) => casa.col !== ANA.col || casa.row !== ANA.row)
    expect(doTiro).toHaveLength(48)
    const vistasAntes = casasAVista(doTiro, GRADE, antes, TELA, livre)
    expect(vistasAntes).toBeLessThan(48)

    const caixa = caixaDasCasas(casasDaMiraInteira(MIRA_DO_TIRO), GRADE)
    if (caixa === null) throw new Error('a mira do tiro sem casas')
    const depois = enquadrarAMira({ camera: antes, tela: TELA, caixa, livre })
    if (depois === null) throw new Error('a câmera ficou onde estava com o alcance coberto')
    expect(casasAVista(doTiro, GRADE, depois, TELA, livre)).toBe(48)
    // Afasta só o que falta: o maior pedaço livre (à direita da mira, embaixo da faixa da ordem) tem ~343x312 px para
    // as 7x7 casas (350 px de mundo): o zoom para em ~0,82, e não no mínimo.
    expect(depois.scale).toBeLessThan(escala)
    expect(depois.scale).toBeGreaterThan(0.8)
    // Já enquadrada, abrir de novo não mexe.
    expect(enquadrarAMira({ camera: depois, tela: TELA, caixa, livre })).toBeNull()
  })

  it('"Centralizar em mim" com a mira aberta põe a ficha e as casas em volta fora do menu, no zoom de agora', () => {
    const escala = 1.5
    const ana = { x: (ANA.col + 0.5) * GRADE, y: (ANA.row + 0.5) * GRADE }
    const emVolta = [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => ({ col: ANA.col + dc, row: ANA.row + dr })))
    // O centro que só conhece o painel do jogador: o meio do que sobra à direita dele cai dentro da janela da mira.
    const doPainel = centeredCamera(escala, ana, TELA, [POR_CIMA[0]])
    expect(casasAVista([{ col: ANA.col, row: ANA.row }], GRADE, doPainel, TELA, livre)).toBe(0)

    const centro = centrarNoLivre({ escala, ponto: ana, tela: TELA, livre })
    if (centro === null) throw new Error('nenhum pedaço livre na tela da jogadora')
    expect(centro.scale).toBe(escala)
    // A Ana e as 8 casas vizinhas inteiras à vista: o pedaço mais aberto, à direita da mira e embaixo da faixa da ordem.
    expect(casasAVista(emVolta, GRADE, centro, TELA, livre)).toBe(9)
  })
})
