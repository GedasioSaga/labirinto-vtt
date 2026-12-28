/**
 * PRELÚDIO F2c: o filtro do revelado (o pacote do jogador) e o arquivo do
 * revelado. Testes liberados com casos completos (resposta do mestre, 08/11):
 * aqui um erro é segredo vazado. Dados inventados (o repositório é público).
 */
import { describe, expect, it } from 'vitest'
import { montarPacoteDoJogador, nomesSemLink, nomesSemLinkNasCampanhas, type NoDoPacote, type PacoteDoJogador } from './pacoteDoJogador'
import { alvoDaForma, alvoDaLigacao, alvoDaSecao, alvoDoVerbete, comRevelacoes, paraDe, revelacoesPorAlvo, reveladoVazio, type ParaQuem } from './revelado'
import type { AlvoDaRevelacao, Forma, Ligacao, Revelacao, Revelado, Secao, TextoRico, TipoDeVerbete, Verbete } from './tipos'
import type { MapData, Pin } from '../../types/map'
import { filterMapForPlayer } from '../fogFilter'
import { TEXTO_INDISPONIVEL } from '../fonteNoPreludio'
import { createEmptyMap } from '../mapFactory'
import { pinosEmDia } from './pinoLigado'
import { montarPreludioDaMesa, mudancasParaRevelar } from './preludioDaMesa'
import type { LeitorDoPreludio, LigacaoComVerbete } from '../../regras/reveladoNoPino'
import type { FalaDoPino, LeiturasDoJogador } from '../../types/cenarioEFalas'
import { chaveDaFala } from '../falasDoPino'

const SEGREDO = 'SEGREDO-XYZ'
const MAR = 'camp-mar'
const OUTRA = 'camp-outra'
const ANA = 'conta-ana'
const BIA = 'conta-bia'
const QUANDO = '2026-11-09T12:00:00.000Z'

const midia = (letra: string, extensao = 'png') => `midia/${letra.repeat(64)}.${extensao}`

/** O que a Ana lê com TODAS as partes destas fontes reveladas a todos, até as de segredo. */
function tudoRevelado(verbetes: ReadonlyMap<string, Verbete>, fontes: readonly LigacaoComVerbete[]): LeitorDoPreludio {
  const tudo = comRevelacoes(reveladoVazio(), mudancasParaRevelar(fontes, new Map(), verbetes), QUANDO)
  return montarPreludioDaMesa({ campanhaId: MAR, verbetes, revelados: new Map([[MAR, { revelado: tudo }]]), imagemDe: () => null }).leitorDe(ANA)
}

// ─── Montagem dos dados ──────────────────────────────────────────────────────

const doc = (...blocos: unknown[]): TextoRico => ({ type: 'doc', content: blocos })
const p = (...filhos: unknown[]) => ({ type: 'paragraph', content: filhos })
const t = (text: string, marks?: unknown[]) => (marks === undefined ? { type: 'text', text } : { type: 'text', text, marks })
const mencao = (verbeteId: string, rotulo: string) => ({ type: 'mencao', attrs: { verbeteId, rotulo } })

function secao(id: string, titulo: string, texto: TextoRico, opcoes: { segredo?: boolean; extras?: Record<string, unknown> } = {}): Secao {
  const base: Secao = { id, titulo, texto, segredo: opcoes.segredo ?? false }
  return opcoes.extras === undefined ? base : { ...base, extras: opcoes.extras }
}

function forma(id: string, nome: string, secoes: Secao[], opcoes: Partial<Pick<Forma, 'retrato' | 'resumo' | 'imagens'>> = {}): Forma {
  const base: Forma = { id, nome, resumo: opcoes.resumo ?? '', secoes, imagens: opcoes.imagens ?? [] }
  return opcoes.retrato === undefined ? base : { ...base, retrato: opcoes.retrato }
}

interface MoldeDoVerbete {
  readonly id: string
  readonly titulo: string
  readonly tipo?: TipoDeVerbete
  readonly campanhas?: string[]
  readonly formas?: Forma[]
  readonly apelidos?: string[]
  readonly paiId?: string
  readonly formato?: number
  readonly resto?: Partial<Verbete>
}

function verbete({ id, titulo, tipo = 'personagem', campanhas = [MAR], formas = [], apelidos = [], paiId, formato = 1, resto = {} }: MoldeDoVerbete): Verbete {
  const lista = formas.length > 0 ? formas : [forma(`${id}-f`, titulo, [])]
  const base: Verbete = { formato, id, tipo, titulo, apelidos, campanhas, formas: lista, formaAtivaId: lista[0]?.id ?? '', ...resto }
  return paiId === undefined ? base : { ...base, paiId }
}

function revelacao(alvo: AlvoDaRevelacao, para: ParaQuem, extras?: Record<string, unknown>): Revelacao {
  const base: Revelacao = { alvo, para: para === 'todos' ? 'todos' : [...para], quando: QUANDO }
  return extras === undefined ? base : { ...base, extras }
}

function revelado(...revelacoes: Revelacao[]): Revelado {
  return { formato: 1, revelacoes }
}

function ligacao(id: string, de: string, para: string, opcoes: Partial<Pick<Ligacao, 'tipo' | 'notas' | 'segredo'>> = {}): Ligacao {
  return { id, de, para, tipo: opcoes.tipo ?? 'aliado', notas: opcoes.notas ?? '', segredo: opcoes.segredo ?? false }
}

/** Todos os nós de um texto do pacote, em profundidade. */
function nosDe(nos: readonly NoDoPacote[]): NoDoPacote[] {
  return nos.flatMap((no) => ('content' in no ? [no, ...nosDe(no.content)] : [no]))
}

function verbeteNoPacote(pacote: PacoteDoJogador, id: string) {
  return pacote.verbetes.find((outro) => outro.id === id)
}

// ─── O teste de vazamento ────────────────────────────────────────────────────

/**
 * Uma campanha inventada com SEGREDO-XYZ em todo lugar que não pode sair:
 * bloco, seção de segredo, seção não revelada, forma oculta (nome, resumo,
 * retrato, seção, legenda), galeria de quem já tem retrato, segunda imagem da
 * galeria de quem não tem, apelido, extras, ligação com ficha, nome de
 * arquivo, alt, title e caminho antigo da imagem, rótulo velho da menção, id de
 * verbete oculto, ligação com a mesa, ligações (secreta, com ponta oculta, não
 * revelada), nó e marca desconhecidos, link javascript, sessão, outra
 * campanha, formato mais novo, revelação com chave desconhecida e alvo sem escopo.
 */
function campanhaComSegredos() {
  const capitao = verbete({
    id: 'vb-capitao',
    titulo: 'Capitão Nuvem',
    apelidos: [`${SEGREDO} apelido`],
    resto: {
      extras: { notaDoMestre: `${SEGREDO} extras do verbete` },
      liga: { fichas: [{ pastaId: `${SEGREDO}-pasta`, personagemId: `${SEGREDO}-ficha` }], cenas: [{ chave: `${SEGREDO}-mapa`, sceneId: 'cena-1' }] },
      cartaz: { recompensas: [{ valor: 1000, moeda: 'berries', quando: 'arco 1' }], situacao: 'vivo', crime: `${SEGREDO} crime` },
      organizacao: [`${SEGREDO} organização`],
    },
    formas: [
      forma(
        'forma-1',
        'Capitão Nuvem',
        [
          secao(
            'secao-a',
            'Descrição',
            doc(
              p(t('Texto VISIVEL '), mencao('vb-imediato', `${SEGREDO} rótulo antigo`), t(' e '), mencao(`vb-${SEGREDO}`, 'Sombra'), t(' e '), mencao('vb-apagado', 'Fantasma')),
              // A sessão e o formato mais novo nunca vão ao jogador: nem o nome deles sai pela menção.
              p(t('Visto em '), mencao('vb-sessao', 'x'), t(' e '), mencao('vb-futuro', 'y')),
              p(t('Rumo a '), { type: 'ligacaoMesa', attrs: { alvo: { chave: `${SEGREDO}-mapa`, sceneId: 'cena-2', pinoId: `${SEGREDO}-pino` }, rotulo: `${SEGREDO} pino` } }),
              // A citação do quadro (F3b) é do mestre: nem o endereço nem o rótulo saem.
              p(t('Ver no quadro '), { type: 'citacaoQuadro', attrs: { quadroId: `${SEGREDO}-quadro`, formaId: `shape:${SEGREDO}`, rotulo: `${SEGREDO} moldura` } }),
              { type: 'segredo', content: [p(t(`${SEGREDO} bloco `), mencao('vb-imediato', 'Imediato Brisa'))] },
              { type: 'image', attrs: { midia: midia('c'), alt: `${SEGREDO} alt`, title: `${SEGREDO} title`, rel: `Imagens/${SEGREDO}.png`, legenda: 'Figura VISIVEL', largura: 320 } },
              { type: 'image', attrs: { midia: `midia/${SEGREDO}.png`, legenda: 'arquivo com nome' } },
              p(t('link perigoso', [{ type: 'link', attrs: { href: `javascript:alert('${SEGREDO}')`, target: '_blank' } }])),
              p(t(`${SEGREDO} marca desconhecida`, [{ type: 'segredoNaLinha' }])),
              { type: 'notaDoMestre', content: [p(t(`${SEGREDO} nó desconhecido`))] },
            ),
          ),
          secao('secao-b', 'Anotações', doc(p(t(`${SEGREDO} seção de segredo`))), { segredo: true }),
          secao('secao-c', 'História', doc(p(t(`${SEGREDO} seção não revelada`)))),
          secao('secao-d', 'Extra', doc(p(t(`${SEGREDO} seção com chave desconhecida`))), { extras: { soParaAlguns: true } }),
        ],
        {
          retrato: midia('a'),
          resumo: 'Resumo VISIVEL',
          imagens: [{ midia: midia('f'), legenda: `${SEGREDO} galeria atrás do retrato` }],
        },
      ),
      // O mesmo id de forma e de seção do Imediato: revelar a dele não revela esta.
      forma('forma-2', `${SEGREDO} forma`, [secao('secao-x', `${SEGREDO} título`, doc(p(t(`${SEGREDO} seção de forma oculta`))))], {
        retrato: midia('d'),
        resumo: `${SEGREDO} resumo`,
        imagens: [{ midia: midia('e'), legenda: `${SEGREDO} legenda` }],
      }),
    ],
  })
  const imediato = verbete({
    id: 'vb-imediato',
    titulo: 'Imediato Brisa',
    formas: [forma('forma-2', 'Imediato Brisa', [secao('secao-x', 'Quem é', doc(p(t('Brisa VISIVEL '), mencao('vb-capitao', 'Capitão Nuvem'))))])],
  })
  const oculto = verbete({
    id: `vb-${SEGREDO}`,
    titulo: 'Sombra',
    formas: [forma('forma-s', 'Sombra', [secao('secao-s', 'Plano', doc(p(t(`${SEGREDO} oculto `), mencao('vb-capitao', 'Capitão Nuvem'))))])],
  })
  const ilha = verbete({ id: `vb-${SEGREDO}-ilha`, titulo: 'Ilha', tipo: 'lugar' })
  // Sem retrato, vai a primeira imagem da galeria que tem arquivo; o nome de arquivo antigo e a imagem seguinte ficam.
  const galeria = [
    { midia: `midia/${SEGREDO}.png`, legenda: 'nome de arquivo' },
    { midia: midia('b'), legenda: 'Legenda VISIVEL' },
    { midia: midia('f'), legenda: `${SEGREDO} segunda imagem` },
  ]
  const porto = verbete({ id: 'vb-porto', titulo: 'Porto VISIVEL', tipo: 'lugar', paiId: `vb-${SEGREDO}-ilha`, formas: [forma('vb-porto-f', 'Porto VISIVEL', [], { imagens: galeria })] })
  // A sessão (F4) leva o "Revelar hoje" e o "O que aconteceu": nada disso sai, nem revelada.
  const sessao = verbete({
    id: 'vb-sessao',
    titulo: `${SEGREDO} sessão`,
    tipo: 'sessao',
    resto: { sessao: { revelarHoje: [{ verbeteId: `vb-${SEGREDO}-ilha`, para: 'todos' }], aconteceu: [{ id: 'ev-1', texto: `${SEGREDO} aconteceu` }] } },
  })
  const deOutra = verbete({ id: 'vb-de-outra', titulo: `${SEGREDO} outra campanha`, campanhas: [OUTRA] })
  const futuro = verbete({ id: 'vb-futuro', titulo: `${SEGREDO} formato novo`, formato: 2 })

  const verbetes = [capitao, imediato, oculto, ilha, porto, sessao, deOutra, futuro]
  const ligacoes = [
    ligacao('lig-1', 'vb-capitao', 'vb-imediato', { notas: 'Ligação VISIVEL' }),
    ligacao('lig-2', 'vb-capitao', 'vb-imediato', { notas: `${SEGREDO} ligação de segredo`, segredo: true }),
    ligacao('lig-3', 'vb-capitao', `vb-${SEGREDO}`, { notas: `${SEGREDO} ponta oculta` }),
    ligacao('lig-4', 'vb-capitao', 'vb-imediato', { tipo: `${SEGREDO} tipo`, notas: `${SEGREDO} não revelada` }),
  ]
  const doMar = revelado(
    revelacao(alvoDoVerbete('vb-capitao'), 'todos'),
    revelacao(alvoDaForma('vb-capitao', 'forma-1'), 'todos'),
    revelacao(alvoDaSecao('vb-capitao', 'forma-1', 'secao-a'), 'todos'),
    revelacao(alvoDaSecao('vb-capitao', 'forma-1', 'secao-b'), 'todos'),
    revelacao(alvoDaSecao('vb-capitao', 'forma-1', 'secao-d'), 'todos'),
    revelacao(alvoDaSecao('vb-capitao', 'forma-2', 'secao-x'), 'todos'),
    revelacao(alvoDoVerbete('vb-imediato'), [ANA]),
    revelacao(alvoDaForma('vb-imediato', 'forma-2'), [ANA]),
    revelacao(alvoDaSecao('vb-imediato', 'forma-2', 'secao-x'), 'todos'),
    revelacao(alvoDoVerbete('vb-porto'), 'todos'),
    revelacao(alvoDaForma('vb-porto', 'vb-porto-f'), 'todos'),
    revelacao(alvoDoVerbete('vb-sessao'), 'todos'),
    revelacao(alvoDoVerbete('vb-de-outra'), 'todos'),
    revelacao(alvoDoVerbete('vb-futuro'), 'todos'),
    revelacao(alvoDaLigacao('lig-1'), 'todos'),
    revelacao(alvoDaLigacao('lig-2'), 'todos'),
    revelacao(alvoDaLigacao('lig-3'), 'todos'),
    // Chave desconhecida (um prazo de uma versão mais nova): não vale.
    revelacao(alvoDoVerbete(`vb-${SEGREDO}`), 'todos', { ate: '2020-01-01' }),
    // Forma sem o verbete no alvo: não vale (senão revelaria a "forma-2" de todo mundo).
    revelacao({ tipo: 'forma', id: 'forma-2' }, 'todos'),
  )
  return { verbetes, ligacoes, doMar }
}

describe('pacote do jogador: nenhum segredo sai', () => {
  const { verbetes, ligacoes, doMar } = campanhaComSegredos()
  const contas = [null, ANA, BIA, 'conta-que-nao-existe']
  // Cada campanha com o arquivo dela: na outra, o Capitão (que não é dela) revelado a todos.
  const doOutra = revelado(revelacao(alvoDoVerbete('vb-capitao'), 'todos'), revelacao(alvoDaForma('vb-capitao', 'forma-1'), 'todos'))
  const arquivos: ReadonlyArray<readonly [string, Revelado]> = [
    [MAR, doMar],
    [OUTRA, doOutra],
  ]
  const pacotes = arquivos.flatMap(([campanhaId, arquivo]) =>
    [arquivo, null, reveladoVazio()].flatMap((revelado) => contas.map((contaId) => montarPacoteDoJogador({ campanhaId, contaId, verbetes, revelado, ligacoes }))),
  )

  it('o texto de teste está mesmo em cada lugar perigoso da entrada', () => {
    const entrada = JSON.stringify({ verbetes, ligacoes, doMar })
    expect(entrada.split(SEGREDO).length - 1).toBeGreaterThanOrEqual(40)
  })

  it('SEGREDO-XYZ não aparece em nenhum pacote, de nenhum jogador, de nenhuma campanha', () => {
    expect(pacotes).toHaveLength(2 * 3 * 4)
    for (const pacote of pacotes) expect(JSON.stringify(pacote)).not.toContain(SEGREDO)
  })

  it('o revelado chega: o teste de cima não passa por pacote vazio', () => {
    const daAna = JSON.stringify(montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes, revelado: doMar, ligacoes }))
    for (const visivel of ['Texto VISIVEL', 'Figura VISIVEL', 'Legenda VISIVEL', 'Resumo VISIVEL', 'Brisa VISIVEL', 'Ligação VISIVEL', 'Porto VISIVEL']) {
      expect(daAna).toContain(visivel)
    }
  })

  it('só sobem as imagens reveladas, e só pelo caminho do conteúdo', () => {
    const daAna = montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes, revelado: doMar, ligacoes })
    expect(daAna.midias).toEqual([midia('a'), midia('b'), midia('c')])
  })
})

// ─── O que cada um vê ────────────────────────────────────────────────────────

describe('pacote do jogador: quem vê o quê', () => {
  const { verbetes, ligacoes, doMar } = campanhaComSegredos()
  const pacoteDe = (contaId: string | null) => montarPacoteDoJogador({ campanhaId: MAR, contaId, verbetes, revelado: doMar, ligacoes })

  it('tudo nasce oculto: sem revelação, o pacote sai vazio', () => {
    const vazio = montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes, revelado: reveladoVazio(), ligacoes })
    expect(vazio).toEqual({ formato: 1, campanhaId: MAR, contaId: ANA, verbetes: [], ligacoes: [], midias: [] })
  })

  it('revelado a fulano: só fulano vê; o jogador qualquer e os outros não', () => {
    expect(pacoteDe(ANA).verbetes.map((v) => v.id)).toEqual(['vb-capitao', 'vb-imediato', 'vb-porto'])
    expect(pacoteDe(BIA).verbetes.map((v) => v.id)).toEqual(['vb-capitao', 'vb-porto'])
    expect(pacoteDe(null).verbetes.map((v) => v.id)).toEqual(['vb-capitao', 'vb-porto'])
  })

  it('revelar a forma de um verbete não revela a forma de mesmo id de outro', () => {
    const capitao = verbeteNoPacote(pacoteDe(ANA), 'vb-capitao')
    expect(capitao?.formas.map((f) => f.id)).toEqual(['forma-1'])
    expect(verbeteNoPacote(pacoteDe(ANA), 'vb-imediato')?.formas.map((f) => f.id)).toEqual(['forma-2'])
  })

  it('a seção sai só revelada, sem segredo e sem chave desconhecida; a forma leva nome, resumo e uma imagem: o retrato ou, sem ele, a primeira da galeria', () => {
    const [forma1] = verbeteNoPacote(pacoteDe(BIA), 'vb-capitao')?.formas ?? []
    expect(forma1).toMatchObject({ id: 'forma-1', nome: 'Capitão Nuvem', retrato: midia('a'), resumo: 'Resumo VISIVEL', imagens: [] })
    expect(verbeteNoPacote(pacoteDe(BIA), 'vb-porto')?.formas[0]?.imagens).toEqual([{ midia: midia('b'), legenda: 'Legenda VISIVEL' }])
    expect(forma1?.secoes.map((s) => s.id)).toEqual(['secao-a'])
  })

  it('verbete revelado sem forma revelada: só o nome e o tipo', () => {
    const so = montarPacoteDoJogador({ campanhaId: MAR, contaId: null, verbetes, revelado: revelado(revelacao(alvoDoVerbete('vb-capitao'), 'todos')) })
    expect(so.verbetes).toEqual([{ id: 'vb-capitao', tipo: 'personagem', titulo: 'Capitão Nuvem', formas: [], citadoEm: [] }])
  })

  it('o verbete sai sem apelidos, campanhas, ligação com ficha, cartaz e extras', () => {
    const capitao = verbeteNoPacote(pacoteDe(ANA), 'vb-capitao')
    expect(Object.keys(capitao ?? {}).sort()).toEqual(['citadoEm', 'formas', 'id', 'tipo', 'titulo'])
  })

  it('o pai só vai junto quando também está no pacote', () => {
    expect(verbeteNoPacote(pacoteDe(ANA), 'vb-porto')?.paiId).toBeUndefined()
    const comPai = montarPacoteDoJogador({
      campanhaId: MAR,
      contaId: ANA,
      verbetes,
      revelado: comRevelacoes(doMar, [{ alvo: alvoDoVerbete(`vb-${SEGREDO}-ilha`), para: 'todos' }], QUANDO),
    })
    expect(verbeteNoPacote(comPai, 'vb-porto')?.paiId).toBe(`vb-${SEGREDO}-ilha`)
  })

  it('sessão, outra campanha e formato mais novo nunca saem, mesmo revelados', () => {
    const ids = pacoteDe(ANA).verbetes.map((v) => v.id)
    for (const fora of ['vb-sessao', 'vb-de-outra', 'vb-futuro']) expect(ids).not.toContain(fora)
  })

  it('o que está na Lixeira nunca sai, mesmo revelado antes; restaurado, volta a sair', () => {
    const comOPortoNaLixeira = verbetes.map((um) => (um.id === 'vb-porto' ? { ...um, lixeira: QUANDO } : um))
    const pacote = montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes: comOPortoNaLixeira, revelado: doMar, ligacoes })
    expect(pacote.verbetes.map((v) => v.id)).toEqual(['vb-capitao', 'vb-imediato'])
    expect(pacote.ligacoes.some((uma) => uma.de === 'vb-porto' || uma.para === 'vb-porto')).toBe(false)
    expect(pacoteDe(ANA).verbetes.map((v) => v.id)).toContain('vb-porto')
  })

  it('a menção a quem está na Lixeira sai sem o nome e sem o id', () => {
    const cidade = verbete({ id: 'vb-cidade', titulo: 'Cidade Alta', formas: [forma('fc', 'Cidade Alta', [secao('sc', 'Descrição', doc(p(t('Perto de '), mencao('vb-farol', 'Farol'))))])] })
    const farol = verbete({ id: 'vb-farol', titulo: 'Farol Velho', resto: { lixeira: QUANDO } })
    const tudoRevelado = revelado(
      revelacao(alvoDoVerbete('vb-cidade'), 'todos'),
      revelacao(alvoDaForma('vb-cidade', 'fc'), 'todos'),
      revelacao(alvoDaSecao('vb-cidade', 'fc', 'sc'), 'todos'),
      revelacao(alvoDoVerbete('vb-farol'), 'todos'),
    )
    const pacote = montarPacoteDoJogador({ campanhaId: MAR, contaId: null, verbetes: [cidade, farol], revelado: tudoRevelado })
    expect(pacote.verbetes.map((v) => v.id)).toEqual(['vb-cidade'])
    const nos = nosDe(verbeteNoPacote(pacote, 'vb-cidade')?.formas[0]?.secoes[0]?.texto.content ?? [])
    expect(nos.some((no) => no.type === 'mencao')).toBe(false)
    expect(nos.filter((no) => no.type === 'text').map((no) => (no.type === 'text' ? no.text : ''))).toEqual(['Perto de ', 'alguém'])
    expect(JSON.stringify(pacote)).not.toMatch(/vb-farol|Farol/)
  })
})

describe('pacote do jogador: o texto', () => {
  const { verbetes, ligacoes, doMar } = campanhaComSegredos()
  const textoDoCapitao = (contaId: string | null) => {
    const pacote = montarPacoteDoJogador({ campanhaId: MAR, contaId, verbetes, revelado: doMar, ligacoes })
    return nosDe(verbeteNoPacote(pacote, 'vb-capitao')?.formas[0]?.secoes[0]?.texto.content ?? [])
  }

  it('menção a quem o jogador vê fica menção, com o nome de agora (nunca o rótulo velho)', () => {
    expect(textoDoCapitao(ANA)).toContainEqual({ type: 'mencao', attrs: { verbeteId: 'vb-imediato', rotulo: 'Imediato Brisa' } })
  })

  it('menção a quem o jogador não vê vira "alguém", sem o nome nem o id; a apagada, "algo"', () => {
    const daBia = textoDoCapitao(BIA)
    expect(daBia.filter((no) => no.type === 'mencao')).toEqual([])
    expect(daBia.filter((no) => no.type === 'text' && no.text === 'alguém')).toHaveLength(2)
    expect(daBia).toContainEqual({ type: 'text', text: 'algo' })
    expect(JSON.stringify(daBia)).not.toMatch(/Brisa|Sombra|Fantasma/)
  })

  it('bloco de segredo, ligação com a mesa, citação do quadro, nó e marca desconhecidos somem; o link perigoso perde o link e fica o texto', () => {
    const tipos = new Set(textoDoCapitao(ANA).map((no) => no.type))
    expect([...tipos].sort()).toEqual(['image', 'mencao', 'paragraph', 'text'])
    expect(textoDoCapitao(ANA)).toContainEqual({ type: 'text', text: 'link perigoso' })
    expect(textoDoCapitao(ANA)).toContainEqual({ type: 'text', text: 'Rumo a ' })
    expect(textoDoCapitao(ANA)).toContainEqual({ type: 'text', text: 'Ver no quadro ' })
  })

  it('a imagem do texto sai só com o caminho do conteúdo e a legenda', () => {
    expect(textoDoCapitao(ANA).filter((no) => no.type === 'image')).toEqual([{ type: 'image', attrs: { midia: midia('c'), legenda: 'Figura VISIVEL', largura: 320, align: null } }])
  })

  it('link http, https e mailto ficam; o resto do link não', () => {
    const comLinks = verbete({
      id: 'vb-links',
      titulo: 'Links',
      formas: [
        forma('fl', 'Links', [
          secao('sl', '', doc(p(t('a', [{ type: 'link', attrs: { href: 'https://example.com/x', class: 'x' } }, { type: 'bold' }]), t('b', [{ type: 'link', attrs: { href: 'file:///C:/segredo.txt' } }])))),
        ]),
      ],
    })
    const pacote = montarPacoteDoJogador({
      campanhaId: MAR,
      contaId: null,
      verbetes: [comLinks],
      revelado: revelado(revelacao(alvoDoVerbete('vb-links'), 'todos'), revelacao(alvoDaForma('vb-links', 'fl'), 'todos'), revelacao(alvoDaSecao('vb-links', 'fl', 'sl'), 'todos')),
    })
    expect(nosDe(pacote.verbetes[0]?.formas[0]?.secoes[0]?.texto.content ?? []).filter((no) => no.type === 'text')).toEqual([
      { type: 'text', text: 'a', marks: [{ type: 'link', attrs: { href: 'https://example.com/x' } }, { type: 'bold' }] },
      { type: 'text', text: 'b' },
    ])
  })

  it('"Citado em" só com quem o jogador vê, e só pela menção que sobrou', () => {
    expect(verbeteNoPacote(montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes, revelado: doMar }), 'vb-capitao')?.citadoEm).toEqual(['vb-imediato'])
    expect(verbeteNoPacote(montarPacoteDoJogador({ campanhaId: MAR, contaId: BIA, verbetes, revelado: doMar }), 'vb-capitao')?.citadoEm).toEqual([])
    // A menção do Capitão ao Imediato está também dentro do bloco de segredo: ela não conta, só a do texto comum.
    expect(verbeteNoPacote(montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes, revelado: doMar }), 'vb-imediato')?.citadoEm).toEqual(['vb-capitao'])
  })

  it('sem link: onde a menção virou "alguém", por jogador; menção que fica, apagada, sessão, formato novo e bloco de segredo não contam', () => {
    const onde = { verbeteId: 'vb-capitao', formaId: 'forma-1', secaoId: 'secao-a', mostrado: false }
    // Bia (e o jogador qualquer) não veem o Imediato nem a Sombra: os dois viram "alguém" na Descrição do Capitão.
    for (const contaId of [BIA, null]) {
      expect(nomesSemLink({ campanhaId: MAR, contaId, verbetes, revelado: doMar })).toEqual([
        { mencionadoId: 'vb-imediato', ...onde },
        { mencionadoId: `vb-${SEGREDO}`, ...onde },
      ])
    }
    // Ana vê o Imediato: a menção fica menção, e só a Sombra vira nome (a menção ao Imediato no bloco de segredo some com o bloco).
    expect(nomesSemLink({ campanhaId: MAR, contaId: ANA, verbetes, revelado: doMar })).toEqual([{ mencionadoId: `vb-${SEGREDO}`, ...onde }])
    expect(nomesSemLink({ campanhaId: MAR, contaId: ANA, verbetes, revelado: reveladoVazio() })).toEqual([])
  })

  it('nome sem link em todas as campanhas: conta a conta com revelação própria, não repete, e textosDe limita a busca', () => {
    const onde = { verbeteId: 'vb-capitao', formaId: 'forma-1', secaoId: 'secao-a', mostrado: false }
    const emOrdem = [
      { mencionadoId: `vb-${SEGREDO}`, ...onde },
      { mencionadoId: 'vb-imediato', ...onde },
    ]
    expect(nomesSemLinkNasCampanhas([{ campanhaId: MAR, revelado: doMar }, { campanhaId: OUTRA, revelado: null }], verbetes)).toEqual(emOrdem)
    // Revelada só à Ana: o jogador qualquer não vê a seção, e o nome sem link aparece pela conta dela.
    const soAna = revelado(revelacao(alvoDoVerbete('vb-capitao'), [ANA]), revelacao(alvoDaForma('vb-capitao', 'forma-1'), [ANA]), revelacao(alvoDaSecao('vb-capitao', 'forma-1', 'secao-a'), [ANA]))
    expect(nomesSemLink({ campanhaId: MAR, contaId: null, verbetes, revelado: soAna })).toEqual([])
    expect(nomesSemLinkNasCampanhas([{ campanhaId: MAR, revelado: soAna }], verbetes)).toEqual(emOrdem)
    // Só o texto do Imediato: ele menciona o Capitão, que todo mundo que vê o Imediato também vê.
    expect(nomesSemLinkNasCampanhas([{ campanhaId: MAR, revelado: doMar }], verbetes, new Set(['vb-imediato']))).toEqual([])
    expect(nomesSemLinkNasCampanhas([{ campanhaId: MAR, revelado: doMar }], verbetes, new Set(['vb-capitao']))).toEqual(emOrdem)
  })

  it('a menção só no bloco de segredo não cita', () => {
    const semComum = revelado(
      revelacao(alvoDoVerbete('vb-oculto-cita'), 'todos'),
      revelacao(alvoDaForma('vb-oculto-cita', 'fo'), 'todos'),
      revelacao(alvoDaSecao('vb-oculto-cita', 'fo', 'so'), 'todos'),
      revelacao(alvoDoVerbete('vb-alvo'), 'todos'),
    )
    const quemCita = verbete({ id: 'vb-oculto-cita', titulo: 'Quem cita', formas: [forma('fo', 'Quem cita', [secao('so', '', doc({ type: 'segredo', content: [p(mencao('vb-alvo', 'Alvo'))] }))])] })
    const alvo = verbete({ id: 'vb-alvo', titulo: 'Alvo' })
    expect(verbeteNoPacote(montarPacoteDoJogador({ campanhaId: MAR, contaId: null, verbetes: [quemCita, alvo], revelado: semComum }), 'vb-alvo')?.citadoEm).toEqual([])
  })
})

describe('pacote do jogador: ligações', () => {
  const { verbetes, ligacoes, doMar } = campanhaComSegredos()

  it('só a revelada, sem segredo e com as duas pontas no pacote', () => {
    expect(montarPacoteDoJogador({ campanhaId: MAR, contaId: ANA, verbetes, revelado: doMar, ligacoes }).ligacoes).toEqual([
      { id: 'lig-1', de: 'vb-capitao', para: 'vb-imediato', tipo: 'aliado', notas: 'Ligação VISIVEL' },
    ])
    expect(montarPacoteDoJogador({ campanhaId: MAR, contaId: BIA, verbetes, revelado: doMar, ligacoes }).ligacoes).toEqual([])
  })
})

// ─── O arquivo do revelado ───────────────────────────────────────────────────

describe('revelado: o arquivo', () => {
  it('revelar troca a revelação do alvo, ocultar apaga, e o resto fica como está', () => {
    const estranha = revelacao(alvoDoVerbete('vb-x'), 'todos', { ate: 'amanhã' })
    const inicio = revelado(revelacao(alvoDoVerbete('vb-a'), 'todos'), estranha)
    const depois = comRevelacoes(
      inicio,
      [
        { alvo: alvoDoVerbete('vb-a'), para: [BIA, ANA, ANA] },
        { alvo: alvoDaSecao('vb-a', 'f', 's'), para: 'todos' },
        { alvo: alvoDaSecao('vb-a', 'f', 's'), para: null },
        { alvo: alvoDaForma('vb-a', 'f'), para: [] },
      ],
      QUANDO,
    )
    expect(depois.revelacoes).toEqual([estranha, { alvo: alvoDoVerbete('vb-a'), para: [ANA, BIA], quando: QUANDO }])
    expect(paraDe(revelacoesPorAlvo(depois), alvoDoVerbete('vb-a'))).toEqual([ANA, BIA])
    expect(paraDe(revelacoesPorAlvo(depois), alvoDoVerbete('vb-x'))).toBeNull()
  })

  it('formato mais novo não revela nada; repetida, vale a última; alvo torto lança', () => {
    expect(revelacoesPorAlvo({ formato: 2, revelacoes: [revelacao(alvoDoVerbete('vb-a'), 'todos')] }).size).toBe(0)
    const repetida = revelado(revelacao(alvoDoVerbete('vb-a'), 'todos'), revelacao(alvoDoVerbete('vb-a'), []))
    expect(paraDe(revelacoesPorAlvo(repetida), alvoDoVerbete('vb-a'))).toBeNull()
    expect(() => comRevelacoes(reveladoVazio(), [{ alvo: { tipo: 'secao', id: 's', verbeteId: 'vb-a' }, para: 'todos' }], QUANDO)).toThrow()
  })
})

// ─── O pino ligado ao Prelúdio (P3 do estudo de 15/11) ───────────────────────

/**
 * O teste de vazamento estendido ao PINO LIGADO: o texto da seção chega ao
 * mapa do jogador pelo `description` que a janela do mapa mantém em dia
 * (`pinosEmDia`) e pela lista do que vai da névoa (`filterMapForPlayer`).
 * SEGREDO-XYZ no bloco de segredo da seção ligada, numa seção de segredo,
 * numa seção que virou segredo depois de posta (com a cópia velha no pino),
 * numa seção com chave desconhecida, no roteiro de uma sessão e nas cópias de
 * nome da ligação: nada disso chega a jogador nenhum.
 */
describe('pino ligado a um verbete: o segredo não chega ao recorte do jogador (P3)', () => {
  const { verbetes: lista } = campanhaComSegredos()
  const roteiro = verbete({
    id: 'vb-sessao-ligada',
    titulo: 'Sessão 4',
    tipo: 'sessao',
    formas: [forma('forma-s', 'Sessão 4', [secao('secao-s', 'Roteiro', doc(p(t(`${SEGREDO} roteiro da sessão`))))])],
  })
  const capitao = lista.find((um) => um.id === 'vb-capitao')
  if (capitao === undefined) throw new Error('a fixture mudou: falta o vb-capitao')
  // A mesma seção comum, agora de segredo: o mestre a marcou depois de pôr o pino.
  const capitaoComSegredo: Verbete = {
    ...capitao,
    id: 'vb-capitao-depois',
    formas: capitao.formas.map((umaForma) => ({ ...umaForma, secoes: umaForma.secoes.map((umaSecao) => (umaSecao.id === 'secao-a' ? { ...umaSecao, segredo: true } : umaSecao)) })),
  }
  const verbetes = new Map([...lista, roteiro, capitaoComSegredo].map((um) => [um.id, um]))
  const ligada = (id: string, verbeteId: string, formaId: string, secaoId: string, description = ''): Pin => ({
    id,
    x: 240,
    y: 200,
    kind: 'exclamacao',
    description,
    image: null,
    nome: `Pino ${id}`,
    fonte: { verbeteId, formaId, secaoId, verbete: `${SEGREDO} nome copiado`, secao: `${SEGREDO} seção copiada` },
  })
  const pinos: Pin[] = [
    ligada('comum', 'vb-capitao', 'forma-1', 'secao-a'),
    ligada('de-segredo', 'vb-capitao', 'forma-1', 'secao-b', `${SEGREDO} cópia de arquivo editado à mão`),
    ligada('virou-segredo', 'vb-capitao-depois', 'forma-1', 'secao-a', `${SEGREDO} cópia de quando a seção era comum`),
    ligada('chave-desconhecida', 'vb-capitao', 'forma-1', 'secao-d', `${SEGREDO} cópia velha`),
    ligada('da-sessao', 'vb-sessao-ligada', 'forma-s', 'secao-s', `${SEGREDO} cópia velha`),
    ligada('apagado', `vb-${SEGREDO}-apagado`, 'forma-1', 'secao-a', 'Cópia VISIVEL de reserva'),
  ]
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [{ id: 'ficha-ana', characterId: null, name: 'Ana', x: 200, y: 200, size: 1, image: null }],
    pins: pinos,
  }
  const emDia = pinosEmDia(mapa, verbetes)
  const recorte = filterMapForPlayer(emDia, ANA, { [ANA]: ['ficha-ana'] }, 300, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, tudoRevelado(verbetes, pinos.flatMap((um) => um.fonte ?? [])))
  const doJogador = (id: string) => recorte.map.pins.find((pino) => pino.id === id)

  it('o texto de teste está mesmo em cada lugar perigoso do mapa do mestre', () => {
    expect(JSON.stringify(mapa).split(SEGREDO).length - 1).toBeGreaterThanOrEqual(pinos.length * 2)
  })

  it('SEGREDO-XYZ não aparece no recorte do jogador, e a ligação (fonte) nunca vai', () => {
    expect(recorte.map.pins).toHaveLength(pinos.length)
    expect(JSON.stringify(recorte)).not.toContain(SEGREDO)
    for (const pino of recorte.map.pins) expect('fonte' in pino).toBe(false)
  })

  it('revelada, a seção comum chega limpa; o segredo e o verbete apagado não levam texto nem com tudo revelado', () => {
    expect(doJogador('comum')?.description).toContain('Texto VISIVEL')
    for (const id of ['de-segredo', 'virou-segredo', 'chave-desconhecida', 'da-sessao', 'apagado']) expect(doJogador(id)?.description).toBe('')
    // O mestre, no pino dele, continua a ler o aviso e a cópia.
    expect(emDia.pins.find((pino) => pino.id === 'virou-segredo')?.description).toBe(TEXTO_INDISPONIVEL)
    expect(emDia.pins.find((pino) => pino.id === 'apagado')?.description).toBe('Cópia VISIVEL de reserva')
  })

  it('pino sem ligação e mapa sem pino ligado ficam iguais (mesma referência)', () => {
    const semLigacao: MapData = { ...mapa, pins: [{ id: 'velho', x: 0, y: 0, kind: 'interrogacao', description: 'Texto de sempre', image: null }] }
    expect(pinosEmDia(semLigacao, verbetes)).toBe(semLigacao)
    expect(pinosEmDia(emDia, verbetes)).toBe(emDia)
  })
})

/** O recorte de Ana com o que a mesa já leu para ela (o último parâmetro de `filterMapForPlayer`). */
function recorteDaAna(mapa: MapData, leituras?: LeiturasDoJogador) {
  return filterMapForPlayer(mapa, ANA, { [ANA]: ['ficha-ana'] }, 300, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, leituras)
}

/**
 * O teste de vazamento estendido ao "!" CENÁRIO (P4): o cenário que ainda não
 * foi lido para o jogador não chega ao recorte dele. "Só quando eu mandar" vai
 * sem texto até o "Ler agora"; "Ao chegar" vai sem texto com a ficha longe.
 */
describe('"!" cenário: o texto não lido não chega ao recorte do jogador (P4)', () => {
  const cenario = (id: string, x: number, extra: Partial<Pin>): Pin => ({ id, x, y: 200, kind: 'exclamacao', description: `${SEGREDO} texto de ${id}`, image: null, nome: `${SEGREDO} nome`, ...extra })
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [{ id: 'ficha-ana', characterId: null, name: 'Ana', x: 200, y: 200, size: 1, image: null }],
    pins: [cenario('mandar', 240, { quando: 'mandar' }), cenario('chegar-longe', 400, { quando: 'chegar', chegarCasas: 2 })],
  }

  it('sem "Ler agora", SEGREDO-XYZ não aparece; os dois "!" aparecem sem texto', () => {
    const recorte = recorteDaAna(mapa)
    expect(recorte.map.pins.map((pino) => pino.id).sort()).toEqual(['chegar-longe', 'mandar'])
    expect(JSON.stringify(recorte)).not.toContain(SEGREDO)
    for (const pino of recorte.map.pins) expect('quando' in pino || 'chegarCasas' in pino).toBe(false)
  })

  it('lido para ela, o texto chega; "Ao chegar" perto abre sozinho uma vez, e o "!" antigo fica igual', () => {
    const lido = recorteDaAna(mapa, { cenarios: new Set(['mandar', 'chegar-longe']) })
    expect(lido.map.pins.find((pino) => pino.id === 'mandar')?.description).toContain('texto de mandar')
    expect(lido.map.pins.find((pino) => pino.id === 'chegar-longe')?.abreAoChegar).toBeUndefined()
    const perto: MapData = { ...mapa, pins: [cenario('chegar-perto', 260, { quando: 'chegar', chegarCasas: 2 }), cenario('antigo', 300, {})] }
    const recorte = recorteDaAna(perto)
    expect(recorte.map.pins.find((pino) => pino.id === 'chegar-perto')?.abreAoChegar).toBe(true)
    const antigo = recorte.map.pins.find((pino) => pino.id === 'antigo')
    expect(antigo?.description).toContain('texto de antigo')
    expect(antigo?.abreAoChegar).toBeUndefined()
  })
})

/**
 * O teste de vazamento estendido ao "?" FALAS E PISTAS (P5): SEGREDO-XYZ numa
 * entrada oculta não chega a ninguém; a entrada dita só à Ana chega só a ela;
 * a livre chega a quem lê. Nunca a lista do mestre (`falas`) nem a contagem.
 */
describe('"?" falas: a entrada oculta não chega ao recorte do jogador (P5)', () => {
  const falas: FalaDoPino[] = [
    { id: 'oculta', etiqueta: 'Fala', quem: 'Bento', texto: `${SEGREDO} o que ele esconde`, quemVerbeteId: `vb-${SEGREDO}` },
    { id: 'dita', etiqueta: 'Boato', texto: 'O moinho range à noite' },
    { id: 'livre', etiqueta: 'Pista', texto: 'Pegadas de lama', livre: true },
  ]
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [{ id: 'ficha-ana', characterId: null, name: 'Ana', x: 200, y: 200, size: 1, image: null }],
    pins: [
      { id: 'taverna', x: 240, y: 200, kind: 'interrogacao', description: '', image: null, falas },
      { id: 'so-oculta', x: 260, y: 200, kind: 'interrogacao', description: '', image: null, falas: [falas[0]] },
      { id: 'antigo', x: 280, y: 200, kind: 'interrogacao', description: 'Texto de sempre', image: null },
    ],
  }

  it('sem nada dito: só a livre vai, o "?" só com oculta sai vazio, e SEGREDO-XYZ não aparece', () => {
    const recorte = recorteDaAna(mapa)
    expect(JSON.stringify(recorte)).not.toContain(SEGREDO)
    // Pedido de 16/11/2026: o "?" só com oculta chega como marcador vazio, sem entrada nem contagem.
    expect(recorte.map.pins.map((pino) => pino.id).sort()).toEqual(['antigo', 'so-oculta', 'taverna'])
    expect(recorte.map.pins.find((pino) => pino.id === 'so-oculta')?.falasVisiveis).toEqual([])
    const taverna = recorte.map.pins.find((pino) => pino.id === 'taverna')
    expect(taverna?.falasVisiveis?.map((fala) => fala.id)).toEqual(['livre'])
    expect(taverna !== undefined && 'falas' in taverna).toBe(false)
    expect(recorte.map.pins.find((pino) => pino.id === 'antigo')?.description).toBe('Texto de sempre')
  })

  it('dita à Ana, a entrada chega a ela em ordem, sem o verbete; a oculta continua fora', () => {
    const recorte = recorteDaAna(mapa, { cenarios: new Set(), falas: new Set([chaveDaFala('taverna', 'dita')]) })
    expect(JSON.stringify(recorte)).not.toContain(SEGREDO)
    expect(recorte.map.pins.find((pino) => pino.id === 'taverna')?.falasVisiveis).toEqual([
      { id: 'dita', etiqueta: 'Boato', texto: 'O moinho range à noite' },
      { id: 'livre', etiqueta: 'Pista', texto: 'Pegadas de lama' },
    ])
  })
})

/**
 * O teste de vazamento estendido à ENTRADA LIGADA do "?" (P5, lado do
 * Prelúdio): a entrada que veio de uma seção segue o texto dela
 * (`pinosEmDia`) e sai pela mesma regra das falas. SEGREDO-XYZ numa entrada
 * ligada oculta, no bloco de segredo da seção, numa seção de segredo, numa
 * seção que virou segredo, numa seção com chave desconhecida, no roteiro de
 * uma sessão e nas cópias de nome da ligação não chega a jogador nenhum; a
 * entrada dita só à Ana chega só a ela.
 */
describe('"?" com entrada ligada a uma seção: o segredo não chega ao recorte do jogador (P5)', () => {
  const { verbetes: lista } = campanhaComSegredos()
  const capitao = lista.find((um) => um.id === 'vb-capitao')
  if (capitao === undefined) throw new Error('a fixture mudou: falta o vb-capitao')
  const capitaoComSegredo: Verbete = {
    ...capitao,
    id: 'vb-capitao-depois',
    formas: capitao.formas.map((umaForma) => ({ ...umaForma, secoes: umaForma.secoes.map((umaSecao) => (umaSecao.id === 'secao-a' ? { ...umaSecao, segredo: true } : umaSecao)) })),
  }
  const roteiro = verbete({ id: 'vb-sessao-falas', titulo: 'Sessão 5', tipo: 'sessao', formas: [forma('forma-s', 'Sessão 5', [secao('secao-s', 'Roteiro', doc(p(t(`${SEGREDO} roteiro`))))])] })
  const verbetes = new Map([...lista, capitaoComSegredo, roteiro].map((um) => [um.id, um]))
  const ligadaA = (id: string, verbeteId: string, secaoId: string, texto: string, extra: Partial<FalaDoPino> = {}): FalaDoPino => ({
    id,
    etiqueta: 'Fala',
    texto,
    fonte: { verbeteId, formaId: verbeteId === 'vb-sessao-falas' ? 'forma-s' : 'forma-1', secaoId, verbete: `${SEGREDO} nome copiado`, secao: `${SEGREDO} seção copiada` },
    ...extra,
  })
  const falas: FalaDoPino[] = [
    ligadaA('oculta', 'vb-capitao', 'secao-a', `${SEGREDO} cópia velha da oculta`, { quem: `${SEGREDO} quem`, quemVerbeteId: 'vb-capitao' }),
    ligadaA('dita', 'vb-capitao', 'secao-a', 'cópia velha', { quem: 'Nome velho', quemVerbeteId: 'vb-capitao' }),
    ligadaA('de-segredo', 'vb-capitao', 'secao-b', `${SEGREDO} cópia editada à mão`),
    ligadaA('virou-segredo', 'vb-capitao-depois', 'secao-a', `${SEGREDO} cópia de quando era comum`),
    ligadaA('chave-desconhecida', 'vb-capitao', 'secao-d', `${SEGREDO} cópia velha`, { livre: true }),
    ligadaA('da-sessao', 'vb-sessao-falas', 'secao-s', `${SEGREDO} cópia velha`),
  ]
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [
      { id: 'ficha-ana', characterId: null, name: 'Ana', x: 200, y: 200, size: 1, image: null },
      { id: 'ficha-bia', characterId: null, name: 'Bia', x: 220, y: 200, size: 1, image: null },
    ],
    pins: [
      { id: 'taverna', x: 240, y: 200, kind: 'interrogacao', description: '', image: null, falas },
      { id: 'so-oculta', x: 260, y: 200, kind: 'interrogacao', description: '', image: null, falas: [falas[0]] },
    ],
  }
  const emDia = pinosEmDia(mapa, verbetes)
  const ditasAAna = new Set(['dita', 'de-segredo', 'virou-segredo', 'da-sessao', 'oculta-que-nao-existe'].map((falaId) => chaveDaFala('taverna', falaId)))
  const recorteDe = (jogador: string, ficha: string, leituras?: LeiturasDoJogador) =>
    filterMapForPlayer(emDia, jogador, { [jogador]: [ficha] }, 300, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, leituras, undefined, undefined, undefined, tudoRevelado(verbetes, falas.flatMap((fala) => fala.fonte ?? [])))
  const daAna = recorteDe(ANA, 'ficha-ana', { cenarios: new Set(), falas: ditasAAna })
  const daBia = recorteDe(BIA, 'ficha-bia')
  const visiveis = (recorte: ReturnType<typeof recorteDe>) => recorte.map.pins.find((pino) => pino.id === 'taverna')?.falasVisiveis ?? []

  it('o texto de teste está mesmo em cada lugar perigoso do mapa do mestre', () => {
    expect(JSON.stringify(mapa).split(SEGREDO).length - 1).toBeGreaterThanOrEqual(falas.length * 2)
  })

  it('SEGREDO-XYZ não aparece no recorte de nenhum jogador; a ligação e o Personagem nunca vão', () => {
    for (const recorte of [daAna, daBia]) {
      expect(JSON.stringify(recorte)).not.toContain(SEGREDO)
      expect(JSON.stringify(recorte)).not.toContain('vb-capitao')
      // O "?" só com oculta sai vazio (pedido de 16/11/2026); o texto dele fica no SEGREDO acima.
      expect(recorte.map.pins.map((pino) => pino.id)).toEqual(['taverna', 'so-oculta'])
      expect(recorte.map.pins.find((pino) => pino.id === 'so-oculta')?.falasVisiveis).toEqual([])
    }
  })

  it('dita só à Ana: a entrada ligada chega a ela limpa, com o nome do Personagem em dia; a de segredo não chega nem dita', () => {
    const porId = new Map(visiveis(daAna).map((fala) => [fala.id, fala]))
    expect([...porId.keys()]).toEqual(['dita'])
    expect(porId.get('dita')?.texto).toContain('Texto VISIVEL')
    expect(porId.get('dita')?.quem).toBe('Capitão Nuvem')
  })

  it('Bia, a quem nada foi dito, não recebe nem a livre, que é de segredo; e o mapa em dia não muda mais (mesma referência)', () => {
    expect(visiveis(daBia)).toEqual([])
    expect(pinosEmDia(emDia, verbetes)).toBe(emDia)
  })
})
