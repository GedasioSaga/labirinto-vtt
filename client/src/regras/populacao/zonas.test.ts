/**
 * AS ZONAS (Cidade viva, B1): os 10 usos e os 3 padrões têm tabela inteira, os bairros do protótipo aprovado
 * (`docs/design/imersao/populacao/cidade.js`) valem como estão, o lugar da roupa é um dos de hoje e a zona troca o valor
 * do uso só nela.
 */
import { describe, expect, it } from 'vitest'
import { EPOCAS, PADROES_DA_ZONA } from '../../types/mapa/epoca'
import { FAZERES_DA_GENTE, PORCENTAGEM_MAXIMA_DA_HORA } from '../../types/mapa/genteDeFundo'
import { LUGARES_DA_GENTE } from '../../types/mapa/vida'
import { TETO_DE_MORADORES_POR_CASA, USOS_DA_ZONA, type Zona } from '../../types/populacao'
import { oficiosDoUso, TABELA_DOS_PADROES, TABELA_DOS_USOS, valoresDaZona } from './zonas'

describe('a tabela dos usos e dos padrões', () => {
  it('cada uso tem fazer, % por hora, lugar e ofícios das duas épocas; os bairros do protótipo valem como estão', () => {
    for (const uso of USOS_DA_ZONA) {
      const t = TABELA_DOS_USOS[uso]
      expect(FAZERES_DA_GENTE).toContain(t.fazer)
      expect(LUGARES_DA_GENTE).toContain(t.lugar)
      for (const p of [t.porHora.dia, t.porHora.tarde, t.porHora.noite]) expect(p >= 0 && p <= PORCENTAGEM_MAXIMA_DA_HORA, uso).toBe(true)
      for (const epoca of EPOCAS) expect(oficiosDoUso(uso, epoca).length, `${uso} ${epoca}`).toBeGreaterThan(0)
    }
    for (const padrao of PADROES_DA_ZONA) {
      const t = TABELA_DOS_PADROES[padrao]
      expect(t.moradoresPorCasa >= 1 && t.moradoresPorCasa <= TETO_DE_MORADORES_POR_CASA, padrao).toBe(true)
      expect(t.roupa.paleta.length).toBeGreaterThan(0)
    }
    // Mercado = comércio, Porto, Templo e Quartel = militar: o fazer e a % do protótipo.
    expect(TABELA_DOS_USOS.comercio).toMatchObject({ fazer: 'passeia', porHora: { ligada: true, dia: 100, tarde: 70, noite: 10 } })
    expect(TABELA_DOS_USOS.porto).toMatchObject({ fazer: 'trabalha', lugar: 'porto', porHora: { dia: 100, tarde: 80, noite: 30 } })
    expect(TABELA_DOS_USOS.templo).toMatchObject({ fazer: 'assiste', lugar: 'templo', porHora: { dia: 60, tarde: 100, noite: 20 } })
    expect(TABELA_DOS_USOS.militar).toMatchObject({ fazer: 'trabalha', lugar: 'militar', porHora: { dia: 100, tarde: 100, noite: 70 } })
    expect([TABELA_DOS_USOS.campo.lugar, TABELA_DOS_USOS.obra.lugar, TABELA_DOS_USOS.industria.lugar]).toEqual(['campo', 'oficina', 'oficina'])
    expect(TABELA_DOS_PADROES.medio.moradoresPorCasa, 'cada casa do pincel livre do protótipo vale 6').toBe(6)
  })

  it('a zona troca o valor do uso e do padrão só nela; ausente ou desligado = o da tabela', () => {
    const cais: Zona = { id: 'z_cais', nome: 'Cais', uso: 'porto', padrao: 'pobre', moradores: 1200 }
    expect(valoresDaZona(cais)).toEqual({
      fazer: 'trabalha',
      porHora: TABELA_DOS_USOS.porto.porHora,
      lugar: 'porto',
      moradoresPorCasa: TABELA_DOS_PADROES.pobre.moradoresPorCasa,
      roupa: TABELA_DOS_PADROES.pobre.roupa,
      fachada: TABELA_DOS_PADROES.pobre.fachada,
    })
    const trocada: Zona = { ...cais, fazer: 'fila', porHora: { ligada: false, dia: 50, tarde: 50, noite: 50 }, moradoresPorCasa: { ligado: true, valor: 12 } }
    expect(valoresDaZona(trocada)).toMatchObject({ fazer: 'fila', porHora: { ligada: false, dia: 50 }, moradoresPorCasa: 12 })
    expect(valoresDaZona({ ...cais, moradoresPorCasa: { ligado: false, valor: 12 } }).moradoresPorCasa, 'desligado volta ao do padrão').toBe(TABELA_DOS_PADROES.pobre.moradoresPorCasa)
  })
})
