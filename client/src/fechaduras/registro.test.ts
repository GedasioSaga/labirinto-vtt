import { describe, expect, it } from 'vitest'
import { fechaduraPadrao } from '../lib/fechaduras/fechadura'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, TIPOS_DE_FECHADURA, TIPOS_NO_EDITOR, type Fechadura, type TipoDeFechadura } from '../lib/fechaduras/tipos'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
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

  // F7, a junção: cada tipo do editor tem a sua tela de verdade (nenhum ficou na provisória) e o seu robô.
  it('os 6 tipos do editor têm tela de verdade e robô que joga como gente', async () => {
    const telas: Readonly<Record<TipoDeFechadura, () => Promise<{ default: unknown }>>> = {
      lockpick: () => import('./lockpick/Tela'),
      mecanismo: () => import('./mecanismo/Tela'),
      senha: () => import('./senha/Tela'),
      cofre: () => import('./cofre/Tela'),
      runas: () => import('./runas/Tela'),
      arrombar: () => import('./arrombar/Tela'),
      // O De mentira é a própria provisória, e fica fora do editor.
      mentira: () => import('./TelaProvisoria'),
    }
    const { default: provisoria } = await import('./TelaProvisoria')
    for (const tipo of TIPOS_NO_EDITOR) {
      expect(REGISTRO_DAS_FECHADURAS[tipo].robo, `${tipo}: o robô ainda é null`).not.toBeNull()
      const { default: tela } = await telas[tipo]()
      expect(tela, `${tipo}: a tela ainda é a provisória`).not.toBe(provisoria)
    }
  })

  // F7: a porta com cada um dos 6 tipos, com as opções que o editor oferece, vai ao disco e volta igual.
  it('a porta com cada um dos 6 tipos e as suas opções vai ao disco e volta igual', () => {
    const comOpcoes: Readonly<Record<TipoDeFechadura, Fechadura>> = {
      mentira: { tipo: 'mentira', dificuldade: 'normal' },
      lockpick: { tipo: 'lockpick', dificuldade: 'facil', quebra: false },
      mecanismo: { tipo: 'mecanismo', dificuldade: 'dificil', peca: 'Engrenagem de bronze', ondeEstaAPeca: 'No baú da cripta' },
      senha: { tipo: 'senha', dificuldade: 'normal', senha: 'PORTA7', dica: 'O nome da porta e o dia', travaApos: 3, erros: 2 },
      cofre: { tipo: 'cofre', dificuldade: 'dificil' },
      runas: { tipo: 'runas', dificuldade: 'facil' },
      arrombar: { tipo: 'arrombar', dificuldade: 'normal', barulho: false, cansaS: 20 },
    }
    const base = createEmptyMap('map_f7', 'F7', 8, 8, 50)
    const map = {
      ...base,
      walls: TIPOS_NO_EDITOR.map((tipo, i) => ({ id: `w-${tipo}`, x1: 0, y1: i * 50, x2: 50, y2: i * 50, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal' as const, fechadura: comOpcoes[tipo] } })),
    }
    const lido = deserializeMap(serializeMap(map))
    for (const [i, tipo] of TIPOS_NO_EDITOR.entries()) expect(lido.walls[i]?.door?.fechadura, tipo).toEqual(comOpcoes[tipo])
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
