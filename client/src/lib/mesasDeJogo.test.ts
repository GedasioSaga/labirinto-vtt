/**
 * MESAS DE JOGO — quais objetos do mapa oferecem "Jogar nesta mesa"
 * (docs/design/jogos-de-mesa/PLANO.md §2): toda mobília cujo tipo começa com
 * `mesa` ou `mesinha`, e nada mais.
 */
import { describe, expect, it } from 'vitest'
import { TIPOS_MOBILIA } from './mobilia/tipos'
import { TIPOS_DE_MESA_DE_JOGO, ehMesaDeJogo } from './mesasDeJogo'

describe('ehMesaDeJogo', () => {
  it('a mesa de jogo é mesa, e a lista é exatamente as "mesa…" e "mesinha…" do catálogo', () => {
    expect(ehMesaDeJogo({ mobilia: 'mesaDeJogo' })).toBe(true)
    expect(ehMesaDeJogo({ mobilia: 'mesinhaDeCela' })).toBe(true)
    // A mesa de alquimia (23/12/2026) é a exceção: bancada de trabalho, com o jogo dela. E a do cantador do bingo
    // (26/12/2026): o posto de quem canta, não mesa de jogar. E a de comando (29/12/2026): máquina, com alavancas no tampo.
    const semJogo: readonly string[] = ['mesaDeAlquimia', 'mesaDoCantador', 'mesaDeComando']
    const pelaRegra = TIPOS_MOBILIA.filter((tipo) => (tipo.startsWith('mesa') || tipo.startsWith('mesinha')) && !semJogo.includes(tipo))
    expect([...TIPOS_DE_MESA_DE_JOGO].sort()).toEqual([...pelaRegra].sort())
    // 20 desde a mesaDeCalibragem (15/12, 1793dc3a3); 25 com os móveis de imagem de 20/12/2026; 26 com a mesaVelha de 22/12; 27 com a mesa de comunicações da Marinha (25/12); 32 com as cinco do Cassino (26/12); 34 com a de escritório e a de interrogatório (28/12); 35 com a de lanchonete (28/12); 37 com a de centro de vidro e a de cirurgia (28/12); 38 com a mesa de luz do laboratório (28/12); 39 com a mesa de mapas (29/12).
    expect(TIPOS_DE_MESA_DE_JOGO.size).toBe(39)
    expect(ehMesaDeJogo({ mobilia: 'mesaDeAlquimia' })).toBe(false)
    expect(ehMesaDeJogo({ mobilia: 'mesaDeComando' })).toBe(false)
  })

  it('cadeira, centro de mesa, item no chão e objeto de imagem não são mesa', () => {
    expect(ehMesaDeJogo({ mobilia: 'cadeira' })).toBe(false)
    expect(ehMesaDeJogo({ mobilia: 'centroDeMesa' })).toBe(false)
    expect(ehMesaDeJogo({ mobilia: 'mesaDeJogo', item: { nome: 'Dado' } })).toBe(false)
    expect(ehMesaDeJogo({})).toBe(false)
  })
})
