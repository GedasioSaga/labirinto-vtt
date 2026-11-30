import { describe, expect, it } from 'vitest'
import { fechaduraPadrao } from '../lib/fechaduras/fechadura'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, TIPOS_DE_FECHADURA, TIPOS_NO_EDITOR } from '../lib/fechaduras/tipos'
import { REGISTRO_DAS_FECHADURAS } from './registro'

/** Semente fixa da prova dos robôs: a mesma partida a cada rodada. */
const SEMENTE_DA_PROVA = 3011

describe('registro das fechaduras', () => {
  it('os 7 tipos estão registrados, cada um com o seu nome e a sua tela', () => {
    for (const tipo of TIPOS_DE_FECHADURA) {
      const definicao = REGISTRO_DAS_FECHADURAS[tipo]
      expect(definicao.tipo).toBe(tipo)
      expect(definicao.nome.length).toBeGreaterThan(0)
      expect(definicao.resumo.length).toBeGreaterThan(0)
    }
    expect(TIPOS_NO_EDITOR).toHaveLength(6)
    expect(TIPOS_NO_EDITOR).not.toContain('mentira')
  })

  // Cada robô pronto cobra as metas do plano (com relógio); o tipo sem robô ainda não entra.
  for (const tipo of TIPOS_NO_EDITOR) {
    const { robo, metas } = REGISTRO_DAS_FECHADURAS[tipo]
    if (robo === null || metas === null) continue
    for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
      it(`${tipo}, ${dificuldade}: o robô que joga como gente bate a meta`, () => {
        const fechadura = { ...fechaduraPadrao(tipo), dificuldade }
        const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE_DA_PROVA, (gente) => robo(fechadura, gente)), metas[dificuldade].ateS)
        const conferido = confereMeta(resumo, dificuldade)
        expect(conferido.ok, conferido.texto).toBe(true)
      })
    }
  }
})
