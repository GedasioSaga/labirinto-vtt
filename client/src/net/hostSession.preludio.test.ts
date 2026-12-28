/**
 * O PRELÚDIO NO FIO (24/12/2026): uma regra só para mostrar ao jogador. Uma isca em cada lugar do verbete (nome,
 * apelido, resumo, seção comum, bloco e seção de segredo, a outra forma, legenda) e nas cópias do pino, procurada em
 * TODA mensagem que sai para cada jogadora: com o verbete oculto, revelado só à Ana, a todos, e ocultado de novo.
 * A Ana entra com conta; a Bia, com outra. Dados inventados (o repositório é público).
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { montarPreludioDaMesa } from '../lib/preparo/preludioDaMesa'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, comRevelacoes, reveladoVazio, type ParaQuem } from '../lib/preparo/revelado'
import type { Revelado, TextoRico, Verbete } from '../lib/preparo/tipos'
import { LUGAR_INTEIRO } from '../regras/reveladoNoPino'
import type { FonteNoPreludio, MapData, Pin } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'

const ISCAS = ['ISCA-NOME', 'ISCA-APELIDO', 'ISCA-RESUMO', 'ISCA-COMUM', 'ISCA-BLOCO', 'ISCA-SECRETA', 'ISCA-NOITE', 'ISCA-LEGENDA', 'ISCA-PINO', 'ISCA-LIGACAO', 'ISCA-RETRATO'] as const
const RETRATO = `data:image/png;base64,${btoa('ISCA-RETRATO')}`
const doc = (...content: unknown[]): TextoRico => ({ type: 'doc', content })
const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })

const TAVERNA: Verbete = {
  formato: 1, id: 'vb-taverna', tipo: 'lugar', titulo: 'ISCA-NOME', apelidos: ['ISCA-APELIDO'], campanhas: ['camp-1'], formaAtivaId: 'dia',
  formas: [
    {
      id: 'dia', nome: 'Dia', resumo: 'ISCA-RESUMO', retrato: `midia/${'a'.repeat(64)}.png`, imagens: [{ midia: `midia/${'b'.repeat(64)}.png`, legenda: 'ISCA-LEGENDA' }],
      secoes: [
        { id: 'comum', titulo: 'Ao chegar', segredo: false, texto: doc(p('ISCA-COMUM'), { type: 'segredo', content: [p('ISCA-BLOCO')] }) },
        { id: 'secreta', titulo: 'ISCA-SECRETA', segredo: true, texto: doc(p('ISCA-SECRETA')) },
      ],
    },
    { id: 'noite', nome: 'ISCA-NOITE', resumo: 'ISCA-NOITE', imagens: [], secoes: [{ id: 'comum-n', titulo: '', segredo: false, texto: doc(p('ISCA-NOITE')) }] },
  ],
}

const fonte = (secaoId: string): FonteNoPreludio => ({ verbeteId: 'vb-taverna', formaId: 'dia', secaoId, verbete: 'ISCA-LIGACAO', secao: 'ISCA-LIGACAO' })
/** O que tem de estar revelado para ela ler a seção: o verbete, a forma e a seção. */
const alvosDaSecao = (secaoId: string) => [alvoDoVerbete('vb-taverna'), alvoDaForma('vb-taverna', 'dia'), alvoDaSecao('vb-taverna', 'dia', secaoId)]
const pino = (id: string, resto: Partial<Pin>): Pin => ({ id, x: 240, y: 200, kind: 'exclamacao', description: '', image: null, ...resto })
const MAPA: MapData = {
  ...createEmptyMap('m', 'M', 20, 20, 50),
  tokens: ['ana', 'bia'].map((id, i) => ({ id, characterId: null, name: id, x: 200 + i * 20, y: 200, size: 1, image: null })),
  pins: [
    pino('secao', { nome: 'ISCA-PINO', description: 'ISCA-PINO', fonte: fonte('comum') }),
    pino('lugar', { nome: 'ISCA-PINO', description: 'ISCA-PINO', image: RETRATO, fonte: fonte(LUGAR_INTEIRO) }),
    pino('falas', { kind: 'interrogacao', falas: [{ id: 'f1', etiqueta: 'Fala', texto: 'ISCA-PINO', quem: 'ISCA-PINO', quemVerbeteId: 'vb-taverna', livre: true, fonte: fonte('comum') }] }),
  ],
}

function mesa(inicial: Verbete = TAVERNA, outros: readonly Verbete[] = []) {
  let n = 0
  let revelado: Revelado = reveladoVazio()
  let taverna = inicial
  const montar = () => montarPreludioDaMesa({ campanhaId: 'camp-1', verbetes: new Map([...outros, taverna].map((um) => [um.id, um])), revelados: new Map([['camp-1', { revelado }]]), imagemDe: () => RETRATO })
  let preludio = montar()
  const s = createHostSession({ code: 'PR12AB', visionRadius: 600, now: () => (n += 5000), randomId: () => `id-${(n += 1)}`, getPreludio: () => preludio })
  const mundo = { open: { sceneId: 's', name: 'Cena', map: MAPA }, background: [] }
  const ids = new Map<string, string>()
  const entrar = (nome: string): HostResult => {
    const entrou = s.joinWithAccount(`c-${nome}`, { code: 'PR12AB', conta: { id: `conta-${nome}`, nome } }, mundo)
    const welcome = entrou.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    ids.set(nome, welcome.playerId)
    s.assignToken(welcome.playerId, nome)
    return entrou
  }
  // O primeiro mapa de cada uma sai aqui: conta como o resto do fio, na primeira conferência.
  let doComeco = [entrar('ana'), entrar('bia'), s.broadcast(mundo)].flatMap((r) => r.outbound)
  /** Tudo o que sai para cada uma quando o mestre difunde e tenta mostrar o pino pelas outras portas. */
  const tudo = () => {
    const [ana, bia] = [ids.get('ana') ?? '', ids.get('bia') ?? '']
    const agora = [s.broadcast(mundo), s.lerCenario('secao', null, mundo).result, s.lerCenario('lugar', [ana, bia], mundo).result, s.dizerFala('falas', 'f1', [ana, bia], mundo).result, s.showPin(ana, 'secao', mundo), s.showPin(bia, 'lugar', mundo), s.broadcast(mundo)].flatMap((r) => r.outbound)
    const saidas = [...doComeco, ...agora]
    doComeco = []
    const de = (nome: string) => {
      const msgs = saidas.filter((o) => o.clientId === `c-${nome}`).map((o) => o.msg)
      const texto = JSON.stringify(msgs).replaceAll(RETRATO, 'ISCA-RETRATO')
      return { iscas: ISCAS.filter((isca) => texto.includes(isca)), abriu: msgs.flatMap((m) => (m.type === 'cenario.ler' ? [m.pinId] : [])), msgs }
    }
    return { ana: de('ana'), bia: de('bia') }
  }
  const mostrar = (para: ParaQuem | null) => {
    revelado = comRevelacoes(revelado, alvosDaSecao('comum').map((alvo) => ({ alvo, para })), '2026-12-24T07:00:00.000Z')
    preludio = montar()
  }
  const revelar = (secoes: readonly string[]) => {
    revelado = comRevelacoes(revelado, secoes.flatMap((id) => alvosDaSecao(id)).map((alvo) => ({ alvo, para: 'todos' as const })), '2026-12-24T07:00:00.000Z')
    preludio = montar()
  }
  const editar = (nova: Verbete) => { taverna = nova; preludio = montar() }
  return { s, mundo, tudo, mostrar, entrar, editar, revelar, soONome: (...ids: readonly string[]) => { revelado = comRevelacoes(reveladoVazio(), ids.map((id) => ({ alvo: alvoDoVerbete(id), para: 'todos' as const })), '2026-12-24T07:00:00.000Z'); preludio = montar() } }
}

describe('o Prelúdio no fio: a jogadora só recebe o que foi revelado a ela', () => {
  const REVELADO = ['ISCA-NOME', 'ISCA-RESUMO', 'ISCA-COMUM', 'ISCA-PINO', 'ISCA-RETRATO']

  it('oculto, só à Ana, a todos e ocultado: nenhuma isca passa do que ela pode ler', () => {
    const { tudo, mostrar } = mesa()
    const oculto = tudo()
    expect([oculto.ana.iscas, oculto.bia.iscas]).toEqual([[], []])
    // Os pinos estão no mapa dela, só que vazios: sem isto a conferência de cima passaria sem mapa nenhum.
    expect(oculto.ana.msgs.flatMap((m) => (m.type === 'snapshot' ? [m.map.pins.length] : []))).toContain(3)

    mostrar(['conta-ana'])
    const soAna = tudo()
    expect(soAna.ana.iscas).toEqual(REVELADO)
    expect(soAna.ana.abriu).toEqual(['verbete:vb-taverna', 'secao', 'lugar'])
    expect(soAna.bia.iscas).toEqual([])

    mostrar('todos')
    const todas = tudo()
    expect(todas.bia.iscas).toEqual(REVELADO)
    expect(todas.bia.abriu).toEqual(['verbete:vb-taverna', 'secao', 'lugar'])

    mostrar(null)
    const denovo = tudo()
    for (const dela of [denovo.ana, denovo.bia]) {
      expect(dela.iscas).toEqual([])
      expect(dela.abriu).toEqual([])
      // Tira na hora: o cartão da lista, o que estiver aberto e a pista do caderno.
      expect(dela.msgs.find((m) => m.type === 'verbetes.revelados')).toMatchObject({ sairam: ['vb-taverna'], fechar: expect.arrayContaining(['verbete:vb-taverna', 'secao', 'lugar', 'falas']) })
      expect(dela.msgs.find((m) => m.type === 'clues.book')).toMatchObject({ clues: [] })
    }
  })

  it('a seção revelada que vira Segredo sai também do que está aberto e do caderno, no pino do lugar inteiro', () => {
    const dia = TAVERNA.formas[0]
    if (dia === undefined) throw new Error('faltou a forma')
    // Sem resumo, o "!" do lugar inteiro lê a primeira seção que ela vê.
    const [comum, secreta] = dia.secoes
    if (comum === undefined || secreta === undefined) throw new Error('faltou a seção')
    const praca = { ...comum, id: 'praca', titulo: '', texto: doc(p('Uma praça de pedra.')) }
    const com = (segredo: boolean): Verbete => ({ ...TAVERNA, formas: [{ ...dia, resumo: '', secoes: [{ ...comum, segredo }, praca] }] })
    const { tudo, editar, revelar } = mesa(com(false))
    revelar(['comum', 'praca'])
    expect(tudo().ana.iscas).toContain('ISCA-COMUM')
    editar(com(true))
    const { iscas, msgs } = tudo().ana
    expect(iscas).not.toContain('ISCA-COMUM')
    expect(msgs.find((m) => m.type === 'verbetes.revelados' && m.fechar.length > 0)).toMatchObject({ fechar: expect.arrayContaining(['lugar']) })
    expect(msgs.find((m) => m.type === 'clues.book')).toMatchObject({ clues: [expect.objectContaining({ title: 'Uma praça de pedra.', text: 'Uma praça de pedra.' })] })
  })

  it('quem entra depois recebe a lista do que já foi revelado, sem cartão abrindo; só o nome revelado não leva o texto', () => {
    const { s, mundo, mostrar, entrar } = mesa()
    mostrar('todos')
    s.disconnect('c-bia')
    const volta = [...entrar('bia').outbound, ...s.broadcast(mundo).outbound].filter((o) => o.clientId === 'c-bia').map((o) => o.msg)
    expect(volta.flatMap((m) => (m.type === 'verbetes.revelados' ? m.verbetes.map((um) => [um.nome, um.texto, um.imagem]) : []))).toEqual([['ISCA-NOME', 'ISCA-RESUMO\n\nAo chegar\nISCA-COMUM', RETRATO]])
    expect(volta.filter((m) => m.type === 'cenario.ler')).toEqual([])

    const nova = mesa()
    nova.soONome('vb-taverna')
    expect(nova.tudo().ana.iscas).toEqual(['ISCA-NOME', 'ISCA-PINO'])
  })

  it('duas reveladas de uma vez não abrem cartão, e a tela dela fica sabendo quantas são; uma sozinha abre, sem contar', () => {
    const cais: Verbete = { ...TAVERNA, id: 'vb-cais', titulo: 'Cais inventado', apelidos: [] }
    const recebeu = (...ids: readonly string[]) => {
      const { tudo, soONome } = mesa(TAVERNA, [cais])
      tudo()
      soONome(...ids)
      const { msgs, abriu } = tudo().ana
      return { cartoes: abriu.filter((id) => id.startsWith('verbete:')), novas: msgs.flatMap((m) => (m.type === 'verbetes.revelados' && m.novas !== undefined ? [m.novas] : [])), lista: msgs.flatMap((m) => (m.type === 'verbetes.revelados' ? m.verbetes.map((um) => um.nome) : [])).sort() }
    }
    expect(recebeu('vb-taverna', 'vb-cais')).toEqual({ cartoes: [], novas: [2], lista: ['Cais inventado', 'ISCA-NOME'] })
    expect(recebeu('vb-cais')).toEqual({ cartoes: ['verbete:vb-cais'], novas: [], lista: ['Cais inventado'] })

    // As da conta são as últimas da lista dela, mesmo que outra, já revelada, tenha mudado junto: é por aí que a tela sabe quais são.
    const farol: Verbete = { ...TAVERNA, id: 'vb-farol', titulo: 'Farol inventado', apelidos: [] }
    const { tudo, soONome, editar } = mesa(TAVERNA, [cais, farol])
    soONome('vb-taverna')
    tudo()
    editar({ ...TAVERNA, titulo: 'Taverna inventada' })
    soONome('vb-taverna', 'vb-cais', 'vb-farol')
    const nomes = tudo().ana.msgs.flatMap((m) => (m.type === 'verbetes.revelados' ? m.verbetes.map((um) => um.nome) : []))
    expect(nomes).toEqual(['Taverna inventada', 'Cais inventado', 'Farol inventado'])
  })
})
