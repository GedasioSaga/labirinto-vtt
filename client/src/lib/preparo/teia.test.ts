/**
 * A TEIA sem tela: quem está na parede, os fios entre eles, a cor de cada fio e
 * o lugar que o Grimório já tinha dado. E o segredo: ligação nenhuma, nem a já
 * revelada, muda o que chega à jogadora. Dados inventados (repositório público).
 */
import { describe, expect, it } from 'vitest'
import { verbeteNovo } from './enciclopedia'
import { montarPreludioDaMesa } from './preludioDaMesa'
import { alvoDaLigacao, alvoDoVerbete } from './revelado'
import { cabeNaTeia, estiloDoTipo, lugaresGuardados, montarTeia } from './teia'
import { ARQUIVO_DO_REVELADO, type Ligacao, type Revelado, type Verbete } from './tipos'

const MAR = 'camp-mar'

function verbete(id: string, tipo: Verbete['tipo'], mudar: Partial<Verbete> = {}): Verbete {
  return { ...verbeteNovo(tipo, `Inventado ${id}`, { campanhas: [MAR] }), id, ...mudar }
}

function ligacao(id: string, de: string, para: string, tipo: string, segredo = false): Ligacao {
  return { id, de, para, tipo, notas: '', segredo }
}

const TODOS = [verbete('vela', 'personagem'), verbete('brasa', 'personagem'), verbete('porto', 'lugar'), verbete('cais', 'lugar', { paiId: 'porto' }), verbete('posto', 'item'), verbete('fora', 'personagem'), verbete('folha', 'pagina'), verbete('ido', 'personagem', { lixeira: '2026-12-25T12:00:00.000Z' })]

function mapaDe(verbetes: readonly Verbete[]): Map<string, Verbete> {
  return new Map(verbetes.filter((cada) => cabeNaTeia(cada, null)).map((cada) => [cada.id, cada]))
}

describe('a parede da Teia', () => {
  it('sai das ligações e dos lugares guardados: quem não tem nenhum dos dois fica fora, e dois fios do mesmo par não se cobrem', () => {
    const ligacoes = [
      ligacao('l1', 'vela', 'brasa', 'aliado de'),
      ligacao('l2', 'brasa', 'vela', 'deve favor a', true),
      ligacao('l3', 'brasa', 'cais', 'mora em'),
      // Página da Escrita, verbete na Lixeira e ligação consigo mesmo não vão para a parede.
      ligacao('l4', 'vela', 'folha', 'conhece'),
      ligacao('l5', 'vela', 'ido', 'conhece'),
      ligacao('l6', 'vela', 'vela', 'conhece'),
    ]
    const entrada = { verbetes: mapaDe(TODOS), ligacoes, lugares: new Map([['posto', { x: 1, y: 2 }]]), comDentro: false, retratoDe: () => undefined }
    const { rostos, fios } = montarTeia(entrada)

    expect(rostos.map(({ id, grau }) => [id, grau])).toEqual([['vela', 1], ['brasa', 2], ['cais', 1], ['posto', 0]])
    expect(fios.map(({ id, segredo }) => [id, segredo])).toEqual([['l1', false], ['l2', true], ['l3', false]])
    // O desvio é medido a partir do "de": com os sentidos trocados, sinais iguais afastam os dois fios para lados opostos.
    expect(fios.map(({ desvio }) => desvio)).toEqual([17, 17, 0])

    // A hierarquia só entra pedida, e só com os dois lugares na parede.
    expect(montarTeia({ ...entrada, comDentro: true }).fios).toHaveLength(3)
    const comPorto = montarTeia({ ...entrada, comDentro: true, lugares: new Map([['porto', { x: 0, y: 0 }]]) })
    expect(comPorto.fios.filter((fio) => fio.dentro).map(({ de, para }) => [de, para])).toEqual([['cais', 'porto']])
  })

  it('a cor sai só do nome do tipo, sem repetir a de um tipo conhecido; e o arranjo do Grimório vale até a parede guardar o dela', () => {
    expect(estiloDoTipo(' Aliado de ')).toEqual(estiloDoTipo('aliado de'))
    expect(estiloDoTipo('inimigo de')).not.toEqual(estiloDoTipo('aliado de'))
    const conhecidos = ['conhece', 'aliado de', 'protege', 'família de', 'mentor de', 'inimigo de', 'teme', 'deve favor a', 'procura', 'mora em', 'frequenta', 'carrega', 'guarda', 'forjou'].map((tipo) => JSON.stringify(estiloDoTipo(tipo)))
    expect(new Set(conhecidos).size).toBe(conhecidos.length)
    for (const inventado of ['navegou com', 'jurou vingar', 'canta para']) expect(conhecidos).not.toContain(JSON.stringify(estiloDoTipo(inventado)))

    const porEscopo = { cofre: { vela: { x: 0.5, y: 0.5 }, brasa: { x: 1, y: 0 } } }
    expect([...lugaresGuardados({ formato: 1, porEscopo })]).toEqual([['vela', { x: 0, y: 0 }], ['brasa', { x: 850, y: -525 }]])
    expect([...lugaresGuardados({ formato: 1, porEscopo, posicoes: { vela: { x: 7, y: 8 } } })]).toEqual([['vela', { x: 7, y: 8 }]])
  })

  it('segredo: revelar uma ligação a todos não muda nada do que a mesa manda à jogadora', () => {
    const quando = '2026-12-25T12:00:00.000Z'
    const revelado = (...alvos: ReturnType<typeof alvoDoVerbete>[]): Revelado => ({ formato: ARQUIVO_DO_REVELADO.formato, revelacoes: alvos.map((alvo) => ({ alvo, para: 'todos' as const, quando })) })
    const chega = (quais: Revelado) => JSON.stringify(montarPreludioDaMesa({ campanhaId: MAR, verbetes: new Map(TODOS.map((cada) => [cada.id, cada])), revelados: new Map([[MAR, { revelado: quais }]]), imagemDe: () => null }).reveladosPara('conta-inventada'))
    const semLigacao = chega(revelado(alvoDoVerbete('vela'), alvoDoVerbete('brasa')))
    const comLigacao = chega(revelado(alvoDoVerbete('vela'), alvoDoVerbete('brasa'), alvoDaLigacao('l1')))
    expect(semLigacao).toContain('Inventado vela')
    expect(comLigacao).toBe(semLigacao)
    expect(comLigacao).not.toContain('l1')
  })
})
