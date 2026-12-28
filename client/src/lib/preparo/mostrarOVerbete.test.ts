/**
 * MOSTRAR UM VERBETE NA HORA: o "Mostrar nome e retrato" não leva texto nenhum,
 * trocar o público não solta o que estava guardado, e a linha antes do clique diz
 * o mesmo que o pacote leva. Dados inventados (o repositório é público).
 */
import { describe, expect, it } from 'vitest'
import { mudancasDeTudo, mudancasDoNomeERetrato, mudancasDoPublico, oQueChega, partesEmTexto } from './mostrarOVerbete'
import { montarPacoteDoJogador } from './pacoteDoJogador'
import { alvoDaForma, alvoDaSecao, comRevelacoes, revelacoesPorAlvo, reveladoVazio, type MudancaDeRevelacao } from './revelado'
import { situacaoDoItem } from './sessoes'
import type { Forma, Revelado, TextoRico, Verbete } from './tipos'

const midia = (letra: string) => `midia/${letra.repeat(64)}.png`
const texto = (frase: string): TextoRico => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: frase }] }] })

const dia: Forma = {
  id: 'dia',
  nome: 'Vigia do Farol',
  retrato: midia('a'),
  resumo: 'é quem apaga a luz',
  imagens: [{ midia: midia('b'), legenda: 'a escada' }],
  secoes: [
    { id: 's-historia', titulo: 'História', texto: texto('chegou pelo mar'), segredo: false },
    { id: 's-oculta', titulo: 'Plano', texto: texto('vai fugir'), segredo: true },
  ],
}
const noite: Forma = { ...dia, id: 'noite', nome: 'De noite', retrato: midia('c') }
const vigia: Verbete = { formato: 1, id: 'vb-vigia', tipo: 'personagem', titulo: 'Vigia do Farol', apelidos: [], campanhas: ['camp-ilha'], formas: [dia, noite], formaAtivaId: 'dia' }

const com = (revelado: Revelado, mudancas: readonly MudancaDeRevelacao[]) => comRevelacoes(revelado, mudancas, '2026-12-28T12:00:00.000Z')
const pacote = (revelado: Revelado, contaId: string | null = null) => montarPacoteDoJogador({ campanhaId: 'camp-ilha', contaId, verbetes: [vigia], revelado }).verbetes[0]

describe('Mostrar nome e retrato', () => {
  it('leva só o nome e o rosto, mesmo com texto antigo à espera, e trocar o público não solta o resto', () => {
    // A página foi ocultada, mas a forma inteira, uma seção e a outra forma continuaram reveladas.
    const aEspera = com(reveladoVazio(), [
      { alvo: alvoDaForma('vb-vigia', 'dia'), para: 'todos' },
      { alvo: alvoDaSecao('vb-vigia', 'dia', 's-historia'), para: 'todos' },
      { alvo: alvoDaForma('vb-vigia', 'noite'), para: ['conta-ana'] },
    ])
    const rapido = com(aEspera, mudancasDoNomeERetrato(vigia, {}, revelacoesPorAlvo(aEspera), 'todos'))
    const soORosto = { id: 'vb-vigia', tipo: 'personagem', titulo: 'Vigia do Farol', citadoEm: [], formas: [{ id: 'dia', nome: '', resumo: '', secoes: [], imagens: [], retrato: midia('a') }] }
    expect([pacote(rapido), pacote(rapido, 'conta-ana')]).toEqual([soORosto, soORosto])

    const soAna = com(rapido, mudancasDoPublico(vigia, {}, revelacoesPorAlvo(rapido), ['conta-ana']))
    expect([pacote(soAna), pacote(soAna, 'conta-ana')]).toEqual([undefined, soORosto])

    // "Revelar o resto": a forma está entre o que falta, e mandá-la de novo a deixa inteira.
    const situacao = situacaoDoItem(vigia, { para: 'todos' }, revelacoesPorAlvo(rapido))
    expect(situacao).toEqual({ t: 'parte', para: 'todos', faltam: [alvoDaForma('vb-vigia', 'dia'), alvoDaSecao('vb-vigia', 'dia', 's-historia')] })
    const completo = com(rapido, situacao.t === 'parte' ? situacao.faltam.map((alvo) => ({ alvo, para: 'todos' as const })) : [])
    expect(pacote(completo)?.formas[0]).toMatchObject({ nome: 'Vigia do Farol', resumo: 'é quem apaga a luz', secoes: [{ id: 's-historia' }], imagens: [{ midia: midia('b') }] })
  })

  it('a linha de cada botão diz o que o pacote leva', () => {
    const nada = revelacoesPorAlvo(reveladoVazio())
    expect(partesEmTexto(oQueChega(vigia, nada, mudancasDoNomeERetrato(vigia, {}, nada, 'todos')))).toBe('nome, retrato')
    expect(partesEmTexto(oQueChega(vigia, nada, mudancasDeTudo(vigia, {}, ['conta-ana'])))).toBe('nome, forma Vigia do Farol (retrato, resumo, 1 imagem da galeria, História)')
    // Sem retrato, a primeira imagem da galeria não vai no lugar dele, e a linha não o promete.
    const semRetrato: Verbete = { ...vigia, formas: [{ ...dia, retrato: undefined }] }
    expect(partesEmTexto(oQueChega(semRetrato, nada, mudancasDoNomeERetrato(semRetrato, {}, nada, 'todos')))).toBe('nome')

    // Só trocar quem vê também leva texto a quem não via: a linha diz o que já foi mostrado, e não o que está oculto.
    const soAna = revelacoesPorAlvo(com(reveladoVazio(), mudancasDeTudo(vigia, {}, ['conta-ana'])))
    expect(partesEmTexto(oQueChega(vigia, soAna, mudancasDoPublico(vigia, {}, soAna, 'todos')))).toBe('nome, forma Vigia do Farol (retrato, resumo, 1 imagem da galeria, História)')

    // O item do mapa e da mochila leva o que ele faz, menos enquanto uma forma espera, mesmo oculta de novo.
    const chave: Verbete = { ...vigia, tipo: 'item', formas: [{ ...dia, secoes: [], imagens: [] }] }
    const rosto = com(reveladoVazio(), mudancasDoNomeERetrato(chave, {}, nada, 'todos'))
    expect(partesEmTexto(oQueChega(chave, revelacoesPorAlvo(rosto)))).toBe('nome, retrato')
    expect(partesEmTexto(oQueChega(chave, revelacoesPorAlvo(rosto), [{ alvo: alvoDaForma(chave.id, 'dia'), para: null }]))).toBe('nome')
    expect(partesEmTexto(oQueChega(chave, revelacoesPorAlvo(rosto), mudancasDeTudo(chave, {}, 'todos')))).toBe('nome, retrato, resumo, o que o item faz')
  })
})
