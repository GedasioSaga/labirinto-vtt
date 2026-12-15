/** OS TEXTOS DO RUÍDO DO MESTRE (R3.3): as três linhas do `DESENHO.md` §3 e "Nenhum jogador ouviu". */
import { describe, expect, it } from 'vitest'
import { type ResumoDoRuido, textoDeQuemOuviu, textoDoRuido } from './rotulosDoRuido'

const BASE: ResumoDoRuido = { modo: 'ouvem', lugar: 'pátio', presa: null, pausado: false, reagiram: [], ouviram: ['Ana'] }

describe('o aviso do Ruído do mestre (R3.3)', () => {
  it('Não, Me avisa e Ouvem dizem os textos do desenho', () => {
    expect(textoDoRuido({ ...BASE, modo: 'nao' })).toBe('Ruído do mestre: desligado na Cena, os NPCs não reagem. Ana ouviu.')
    expect(textoDoRuido({ ...BASE, modo: 'avisa' })).toBe('Ruído do mestre: pátio. Os NPCs não reagem. Ana ouviu.')
    expect(
      textoDoRuido({
        ...BASE,
        reagiram: [
          { nome: 'Tomé', reacao: 'vai' },
          { nome: 'Bento', reacao: 'olha' },
        ],
      }),
    ).toBe('Tomé ouviu claro e vai ver. Os outros só olharam. Ana ouviu.')
  })

  it('ninguém ouviu, dois ouviram, o arisco, a sala secreta e os NPCs pausados', () => {
    expect(textoDeQuemOuviu([])).toBe('Nenhum jogador ouviu.')
    expect(textoDeQuemOuviu(['Ana', 'Bia'])).toBe('Ana e Bia ouviram.')
    expect(textoDoRuido({ ...BASE, ouviram: [], reagiram: [{ nome: 'Tomé', reacao: 'arisco' }] })).toBe('Tomé já veio aqui duas vezes. Não vai de novo e ficou arisco. Nenhum jogador ouviu.')
    expect(textoDoRuido({ ...BASE, presa: 'Adega', ouviram: [] })).toBe('Ruído do mestre: Adega. Ninguém de fora ouviu. Nenhum jogador ouviu.')
    expect(textoDoRuido({ ...BASE, pausado: true, reagiram: [{ nome: 'Tomé', reacao: 'vai' }] })).toBe('Os NPCs estão pausados e não reagem ao barulho. Ana ouviu.')
  })
})
