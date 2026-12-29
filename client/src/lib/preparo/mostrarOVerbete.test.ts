/**
 * MOSTRAR UM VERBETE NA HORA: o "Mostrar nome e retrato" não leva texto nenhum,
 * trocar o público não solta o que estava guardado, e a linha antes do clique diz
 * o mesmo que o pacote leva. O "Revelar" do mapa e do "Pôr no mapa" segue a
 * mesma linha. Dados inventados (o repositório é público).
 */
import { describe, expect, it } from 'vitest'
import { LUGAR_INTEIRO, soONome, type LigacaoComVerbete } from '../../regras/reveladoNoPino'
import { mudancasDeTudo, mudancasDoNomeERetrato, mudancasDoPublico, oQueChega, oQueFaltaChegar, oQueVaiATodos, partesEmTexto } from './mostrarOVerbete'
import { montarPacoteDoJogador } from './pacoteDoJogador'
import { montarPreludioDaMesa, mudancasParaRevelar } from './preludioDaMesa'
import { retratoAVista } from './retratoDaForma'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, comRevelacoes, revelacoesPorAlvo, reveladoVazio, type MudancaDeRevelacao } from './revelado'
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
const NADA_REVELADO = revelacoesPorAlvo(reveladoVazio())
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
    expect(pacote(completo)?.formas[0]).toMatchObject({ nome: 'Vigia do Farol', resumo: 'é quem apaga a luz', secoes: [{ id: 's-historia' }], imagens: [] })

    // O nome dele já se lia no boneco do mapa, e a página só foi mostrada depois da outra: o cartão dele é o mais novo, e não o primeiro a cair do teto.
    const outro: Verbete = { ...vigia, id: 'vb-outro' }
    const as = (hora: number, revelado: Revelado, mudancas: readonly MudancaDeRevelacao[]) => comRevelacoes(revelado, mudancas, `2026-12-28T${hora}:00:00.000Z`)
    const doBoneco = as(10, reveladoVazio(), [{ alvo: alvoDoVerbete('vb-vigia'), para: 'todos', so: 'nomeERetrato', semCartao: true }])
    const comOutro = as(11, doBoneco, mudancasDeTudo(outro, {}, NADA_REVELADO, 'todos'))
    const osDois = as(12, comOutro, mudancasDoNomeERetrato(vigia, {}, revelacoesPorAlvo(comOutro), 'todos'))
    const mesa = montarPreludioDaMesa({ campanhaId: 'camp-ilha', verbetes: new Map([vigia, outro].map((um) => [um.id, um])), revelados: new Map([['camp-ilha', { revelado: osDois }]]), imagemDe: () => null })
    expect(mesa.reveladosPara(null).map(({ id }) => id)).toEqual(['vb-outro', 'vb-vigia'])
  })

  it('a linha de cada botão diz o que o pacote leva', () => {
    const nada = revelacoesPorAlvo(reveladoVazio())
    expect(partesEmTexto(oQueChega(vigia, nada, mudancasDoNomeERetrato(vigia, {}, nada, 'todos')))).toBe('nome, retrato')
    expect(partesEmTexto(oQueChega(vigia, nada, mudancasDeTudo(vigia, {}, NADA_REVELADO, ['conta-ana'])))).toBe('nome, forma Vigia do Farol (retrato, resumo, História)')
    // Sem retrato, a primeira imagem da galeria não vai no lugar dele, e a linha não o promete.
    const semRetrato: Verbete = { ...vigia, formas: [{ ...dia, retrato: undefined }] }
    expect(partesEmTexto(oQueChega(semRetrato, nada, mudancasDoNomeERetrato(semRetrato, {}, nada, 'todos')))).toBe('nome')

    // O cartão da jogadora mostra uma imagem só: com tudo revelado e sem retrato, a primeira da galeria, e a linha promete essa.
    const comGaleria: Verbete = { ...semRetrato, formas: [{ ...dia, retrato: undefined, imagens: [...dia.imagens, { midia: midia('c'), legenda: 'o cais' }] }] }
    const tudo = mudancasDeTudo(comGaleria, {}, NADA_REVELADO, 'todos')
    expect(partesEmTexto(oQueChega(comGaleria, nada, tudo))).toBe('nome, resumo, 1 imagem da galeria, História')
    const naMesa = montarPreludioDaMesa({ campanhaId: 'camp-ilha', verbetes: new Map([[comGaleria.id, comGaleria]]), revelados: new Map([['camp-ilha', { revelado: com(reveladoVazio(), tudo) }]]), imagemDe: (qual) => qual })
    expect(naMesa.reveladosPara(null).map(({ imagem }) => imagem)).toEqual([midia('b')])

    // Com duas formas à vista, o cartão mostra a imagem da primeira que tem uma: a linha não promete a da outra, nem o aviso
    // da troca do retrato. No mapa, o "!" do lugar e o item copiaram a da forma deles, e essa a linha diz por onde vai.
    const comODia = com(reveladoVazio(), mudancasDeTudo(vigia, {}, NADA_REVELADO, 'todos'))
    const aNoite = mudancasDeTudo(vigia, { formaId: 'noite' }, NADA_REVELADO, 'todos')
    const revelarANoite = (tipo: Verbete['tipo']) => {
      const verbete: Verbete = { ...vigia, tipo, formas: [dia, { ...noite, retrato: undefined }] }
      const revelados = new Map([['camp-ilha', { revelado: com(comODia, aNoite) }]])
      const mesa = montarPreludioDaMesa({ campanhaId: 'camp-ilha', verbetes: new Map([[verbete.id, verbete]]), revelados, imagemDe: (qual) => qual })
      return {
        linha: partesEmTexto(oQueFaltaChegar(verbete, revelacoesPorAlvo(comODia), aNoite)),
        noCartao: mesa.reveladosPara(null)[0]?.imagem,
        noPino: mesa.leitorDe(null)({ verbeteId: verbete.id, formaId: 'noite', secaoId: LUGAR_INTEIRO }).imagem,
        avisa: ['dia', 'noite'].map((forma) => retratoAVista(verbete, forma, revelados)),
      }
    }
    const soODia = { noCartao: midia('a'), noPino: true, avisa: [true, false] }
    expect(revelarANoite('personagem')).toEqual({ ...soODia, linha: 'forma De noite (resumo, História)' })
    expect(revelarANoite('lugar')).toEqual({ ...soODia, linha: 'forma De noite (resumo, imagem só no "!" do mapa, História)' })
    // A Bia só vê a noite: no cartão dela a imagem é essa, e trocar o retrato avisa.
    const lugar: Verbete = { ...vigia, tipo: 'lugar' }
    const comABia = com(com(reveladoVazio(), mudancasDeTudo(lugar, {}, NADA_REVELADO, ['conta-ana'])), mudancasDeTudo(lugar, { formaId: 'noite' }, NADA_REVELADO, ['conta-ana', 'conta-bia']))
    expect(retratoAVista(lugar, 'noite', new Map([['camp-ilha', { revelado: comABia }]]))).toBe(true)
    const item: Verbete = { ...vigia, tipo: 'item' }
    expect(partesEmTexto(oQueChega(item, nada, mudancasDoNomeERetrato(item, {}, nada, 'todos')))).toBe('nome, retrato, a imagem do item')
    expect(partesEmTexto(oQueChega(item, revelacoesPorAlvo(comODia), aNoite))).toBe('nome, a descrição, a imagem e o que o item faz, forma Vigia do Farol (retrato, resumo, História), forma De noite (resumo, História)')

    // Só trocar quem vê também leva texto a quem não via: a linha diz o que já foi mostrado, e não o que está oculto.
    const soAna = revelacoesPorAlvo(com(reveladoVazio(), mudancasDeTudo(vigia, {}, NADA_REVELADO, ['conta-ana'])))
    expect(partesEmTexto(oQueChega(vigia, soAna, mudancasDoPublico(vigia, {}, soAna, 'todos')))).toBe('nome, forma Vigia do Farol (retrato, resumo, História)')

    // O item do mapa e da mochila leva o que ele faz, menos enquanto uma forma espera, mesmo oculta de novo.
    const chave: Verbete = { ...vigia, tipo: 'item', formas: [{ ...dia, secoes: [], imagens: [] }] }
    const rosto = com(reveladoVazio(), mudancasDoNomeERetrato(chave, {}, nada, 'todos'))
    expect(partesEmTexto(oQueChega(chave, revelacoesPorAlvo(rosto)))).toBe('nome, retrato')
    expect(partesEmTexto(oQueChega(chave, revelacoesPorAlvo(rosto), [{ alvo: alvoDaForma(chave.id, 'dia'), para: null }]))).toBe('nome')
    expect(partesEmTexto(oQueChega(chave, revelacoesPorAlvo(rosto), mudancasDeTudo(chave, {}, NADA_REVELADO, 'todos')))).toBe('nome, retrato, resumo, o que o item faz')
  })
})

it('o "Revelar" do mapa leva só o que foi pedido, a linha diz o mesmo que o pacote, e quem já lia continua lendo', () => {
  const chave: Verbete = { ...vigia, id: 'vb-chave', tipo: 'item', titulo: 'Chave do farol', formas: [{ ...dia, nome: '' }] }
  const verbetes = new Map([[chave.id, chave]])
  const nome = soONome(chave.id)
  const historia: LigacaoComVerbete = { verbeteId: chave.id, formaId: 'dia', secaoId: 's-historia' }
  const revelar = (revelado: Revelado, fonte: LigacaoComVerbete) => com(revelado, mudancasParaRevelar([fonte], revelacoesPorAlvo(revelado), verbetes))
  const linha = (revelado: Revelado, fonte: LigacaoComVerbete) => oQueVaiATodos([fonte], () => revelacoesPorAlvo(revelado), verbetes)
  /** O que chega a esta conta: a forma do cartão, e o que o item dela ainda guarda. */
  const chegaA = (revelado: Revelado, contaId: string | null) => ({
    forma: montarPacoteDoJogador({ campanhaId: 'camp-ilha', contaId, verbetes: [chave], revelado }).verbetes[0]?.formas[0],
    guarda: montarPreludioDaMesa({ campanhaId: 'camp-ilha', verbetes, revelados: new Map([['camp-ilha', { revelado }]]), imagemDe: () => null }).leitorDe(contaId)(nome).guarda,
  })
  const soONomeChega = { forma: undefined, guarda: 'textoEImagem' }

  const oculto = reveladoVazio()
  expect([linha(oculto, nome), chegaA(revelar(oculto, nome), null)]).toEqual(['nome', soONomeChega])
  expect(linha(oculto, historia)).toBe('nome, retrato, História')
  expect(chegaA(revelar(oculto, historia), null)).toEqual({ forma: { id: 'dia', nome: '', retrato: midia('a'), resumo: '', imagens: [], secoes: [{ id: 's-historia', titulo: 'História', texto: expect.anything() }] }, guarda: 'texto' })

  // A Ana já lia tudo: ela continua, e os outros recebem só o nome.
  const soAna = com(oculto, mudancasDeTudo(chave, {}, NADA_REVELADO, ['conta-ana']))
  const daAna = chegaA(soAna, 'conta-ana')
  expect(daAna).toMatchObject({ forma: { resumo: 'é quem apaga a luz' }, guarda: undefined })
  expect([linha(soAna, nome), chegaA(revelar(soAna, nome), 'conta-ana'), chegaA(revelar(soAna, nome), null)]).toEqual(['nome', daAna, soONomeChega])

  // A forma e a seção já marcadas, à espera do verbete oculto, não pegam carona com o nome.
  const aEspera = com(oculto, [alvoDaForma(chave.id, 'dia'), alvoDaSecao(chave.id, 'dia', 's-historia')].map((alvo) => ({ alvo, para: 'todos' as const })))
  expect([linha(aEspera, nome), chegaA(revelar(aEspera, nome), null)]).toEqual(['nome', soONomeChega])

  // O nome revelado antes de a marca existir já soltou o item: nada muda para quem o leu, e a linha diz que ele vai.
  const antigo = com(oculto, [{ alvo: alvoDoVerbete(chave.id), para: 'todos' }])
  expect([chegaA(antigo, null).guarda, revelar(antigo, nome)]).toEqual([undefined, antigo])
  expect(linha(antigo, historia)).toBe('nome, retrato, resumo, História, o que o item faz')

  // O mesmo, só à Ana e sem forma nenhuma à vista: o item vai inteiro, e a linha diz também o que cartão nenhum mostra dele.
  const antigoSoAna = com(oculto, [{ alvo: alvoDoVerbete(chave.id), para: ['conta-ana'] }])
  expect(chegaA(revelar(antigoSoAna, nome), null)).toEqual({ forma: undefined, guarda: undefined })
  expect(linha(antigoSoAna, nome)).toBe('nome, a descrição, a imagem e o que o item faz')
})
