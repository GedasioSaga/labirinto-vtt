/**
 * ACERVO DE ITENS no disco (`lib/acervoDeItens.ts`) e na tela
 * (`stores/acervoDeItensStore.ts`): leitura tolerante, as defesas do índice
 * (ilegível guardado, leitura falhada não deixa gravar) e criar, editar,
 * apagar e as categorias.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const APPDATA = 'C:/Users/test/AppData/Roaming/labirinto'
const PASTA = `${APPDATA}/itens`
const INDICE = `${PASTA}/itens.json`
const textos = new Map<string, string>()
const pastas = new Set<string>()
const leituraFalhaEm = new Set<string>()
const escritaFalhaEm = new Set<string>()

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => APPDATA),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
}))

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true }))

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: vi.fn(async (path: string) => textos.has(path) || pastas.has(path)),
  mkdir: vi.fn(async (path: string) => {
    pastas.add(path)
  }),
  readTextFile: vi.fn(async (path: string) => {
    if (leituraFalhaEm.has(path)) throw new Error('Access is denied. (os error 5)')
    const conteudo = textos.get(path)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${path}`)
    return conteudo
  }),
  writeTextFile: vi.fn(async (path: string, data: string) => {
    if (escritaFalhaEm.has(path) || escritaFalhaEm.has(path.replace(/\.tmp$/, ''))) throw new Error('disco cheio')
    textos.set(path, data)
  }),
  rename: vi.fn(async (de: string, para: string) => {
    const conteudo = textos.get(de)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${de}`)
    textos.set(para, conteudo)
    textos.delete(de)
  }),
  remove: vi.fn(async (path: string) => {
    textos.delete(path)
  }),
}))

const { acervoDoTexto, acervoVazio, CATEGORIAS_PADRAO, itemParaDar, lerAcervoDeItens, novoItemDoCatalogo, serializarAcervo, gravarAcervoDeItens } = await import('./acervoDeItens')
const { useAcervoDeItensStore } = await import('../stores/acervoDeItensStore')

const HASH = 'b'.repeat(64)
const IMAGEM = `midia:${HASH}.webp`

function pocao(extra: Record<string, unknown> = {}) {
  return { id: 'item_pocao', nome: 'Poção', imagem: IMAGEM, descricao: 'Cura 50 HP.', categoria: 'Consumível', preco: 120, empilhavel: true, ...extra }
}

beforeEach(() => {
  textos.clear()
  pastas.clear()
  leituraFalhaEm.clear()
  escritaFalhaEm.clear()
  useAcervoDeItensStore.setState({ itens: [], categorias: [...CATEGORIAS_PADRAO], pastas: [], aviso: null, podeGravar: false })
})

describe('leitura tolerante do índice', () => {
  it('PASTAS (18/11/2026): o índice de antes das pastas lê inteiro, e cada categoria mostrada vira uma pasta de cima com os itens dela', () => {
    const espada = pocao({ id: 'item_espada', nome: 'Espada', categoria: 'Arma' })
    const pedra = pocao({ id: 'item_pedra', nome: 'Pedra', categoria: '' })
    const lido = acervoDoTexto(JSON.stringify({ version: 2, categorias: ['Arma', 'Fruta'], itens: [pocao(), espada, pedra] }))
    expect(lido).toEqual({
      itens: [pocao({ pasta: 'pasta_categoria_1' }), { ...espada, pasta: 'pasta_categoria_2' }, pedra],
      categorias: ['Arma', 'Fruta'],
      // Só as categorias de algum item (as que a lista mostrava); sem categoria fica Sem pasta.
      pastas: [
        { id: 'pasta_categoria_1', nome: 'Consumível' },
        { id: 'pasta_categoria_2', nome: 'Arma' },
      ],
    })
  })

  it('PASTAS: a pasta torta sai, o item da pasta que sumiu fica Sem pasta, e a pasta guardada não é refeita das categorias', () => {
    const lido = acervoDoTexto(
      JSON.stringify({
        version: 3,
        pastas: [{ id: 'pasta_a', nome: '  Poções  ', paiId: 'pasta_a', recolhida: true }, { id: '../fora', nome: 'X' }, { id: 'pasta_b', nome: '', paiId: 'pasta_a' }],
        itens: [pocao({ pasta: 'pasta_b' }), pocao({ id: 'item_2', pasta: 'pasta_sumida' })],
      }),
    )
    expect(lido?.pastas).toEqual([
      { id: 'pasta_a', nome: 'Poções', recolhida: true },
      { id: 'pasta_b', nome: 'Pasta sem nome', paiId: 'pasta_a' },
    ])
    expect(lido?.itens).toEqual([pocao({ pasta: 'pasta_b' }), pocao({ id: 'item_2' })])
  })

  it('MUNIÇÃO (16/11/2026): o índice de antes (versão 1) ganha a categoria Munição uma vez; o da versão 2 sem ela fica sem (o mestre a tirou)', () => {
    const antigo = acervoDoTexto(JSON.stringify({ version: 1, categorias: ['Arma', 'Fruta'], itens: [] }))
    const novo = acervoDoTexto(JSON.stringify({ version: 2, categorias: ['Arma', 'Fruta'], itens: [] }))
    expect([antigo?.categorias, novo?.categorias]).toEqual([['Arma', 'Fruta', 'Munição'], ['Arma', 'Fruta']])
  })

  it('campo torto vira o padrão; item sem id e id repetido saem', () => {
    const lido = acervoDoTexto(
      JSON.stringify({
        itens: [
          pocao({ imagem: 'C:/Users/mestre/pocao.png', preco: -3, nome: '   ', empilhavel: 'sim', descricao: 7 }),
          pocao({ nome: 'Repetida' }),
          { nome: 'Sem id' },
          { id: '../fora', nome: 'Id torto' },
        ],
      }),
    )
    expect(lido?.itens).toEqual([{ id: 'item_pocao', nome: 'Item sem nome', imagem: null, descricao: '', categoria: 'Consumível', preco: null, empilhavel: false, pasta: 'pasta_categoria_1' }])
    // Sem a lista no arquivo, as categorias padrão.
    expect(lido?.categorias).toEqual([...CATEGORIAS_PADRAO])
  })

  it('categorias limpas, sem repetir por caixa', () => {
    expect(acervoDoTexto(JSON.stringify({ version: 2, itens: [], categorias: [' Arma ', 'arma', '', 3, 'Fruta'] }))?.categorias).toEqual(['Arma', 'Fruta'])
  })

  it('o que não é acervo é null (vai para .invalido)', () => {
    expect(acervoDoTexto('{ quebrado')).toBeNull()
    expect(acervoDoTexto('[]')).toBeNull()
  })

  it('gravar e ler devolve o mesmo acervo', () => {
    const pastas = [{ id: 'pasta_a', nome: 'Poções' }, { id: 'pasta_b', nome: 'Fortes', paiId: 'pasta_a', recolhida: true }]
    const acervo = { itens: [pocao({ pasta: 'pasta_b' }), { ...novoItemDoCatalogo('Arma'), nome: 'Espada' }], categorias: ['Arma'], pastas }
    expect(acervoDoTexto(serializarAcervo(acervo))).toEqual(acervo)
  })
})

describe('disco', () => {
  it('sem arquivo ainda: só os itens da alquimia, na pasta deles, lido (pode gravar)', async () => {
    const { acervo, aviso, lido } = await lerAcervoDeItens()
    expect([aviso, lido]).toEqual([null, true])
    expect(acervo.itens.map((item) => item.id)).toEqual(expect.arrayContaining(['alq_raiz_purifica', 'alq_agua', 'alq_liana_da_neblina', 'alq_flor_branca', 'alq_antidoto', 'alq_formula_de_recuperacao']))
    expect(acervo.itens).toHaveLength(18)
    expect(new Set(acervo.itens.map((item) => item.pasta))).toEqual(new Set(['pasta_alquimia']))
    expect([acervo.categorias, acervo.pastas]).toEqual([[...CATEGORIAS_PADRAO, 'Alquimia'], [{ id: 'pasta_alquimia', nome: 'Alquimia' }]])
  })

  it('o Acervo da versão 7 ganha as doze plantas novas uma vez, e o que o mestre apagou não volta', async () => {
    const raiz = { ...pocao(), id: 'alq_raiz_purifica', nome: 'Raiz do mestre' }
    textos.set(INDICE, serializarAcervo({ itens: [raiz], categorias: ['Alquimia'], pastas: [] }).replace(/("vers[a-z]+": ?)8/, (_, chave: string) => `${chave}7`))
    const { acervo } = await lerAcervoDeItens()
    expect(acervo.itens.map((item) => item.nome)).toEqual(expect.arrayContaining(['Raiz do mestre', 'Liana da Neblina', 'Flor do Olho']))
    expect(acervo.itens).toHaveLength(13)
    await gravarAcervoDeItens({ ...acervo, itens: [raiz] })
    expect((await lerAcervoDeItens()).acervo.itens).toHaveLength(1)
  })

  it('índice ilegível é guardado como .invalido antes de recomeçar', async () => {
    textos.set(INDICE, '{ quebrado')
    const lido = await lerAcervoDeItens()
    expect(lido.lido).toBe(true)
    expect(lido.aviso).toContain('itens.json.invalido')
    expect(textos.get(`${PASTA}/itens.json.invalido`)).toBe('{ quebrado')
  })

  it('leitura que falha por I/O não deixa gravar por cima', async () => {
    textos.set(INDICE, serializarAcervo({ itens: [pocao()], categorias: [], pastas: [] }))
    leituraFalhaEm.add(INDICE)
    const lido = await lerAcervoDeItens()
    expect(lido.lido).toBe(false)
    expect(lido.aviso).toContain('negou o acesso')
  })

  it('gravar guarda uma cópia do índice de antes', async () => {
    await gravarAcervoDeItens({ itens: [pocao()], categorias: ['Consumível'], pastas: [] })
    await gravarAcervoDeItens({ itens: [], categorias: ['Consumível'], pastas: [] })
    expect(acervoDoTexto(textos.get(`${PASTA}/itens.json.anterior`) ?? '')?.itens).toEqual([pocao()])
    expect(acervoDoTexto(textos.get(INDICE) ?? '')?.itens).toEqual([])
  })
})

describe('store do acervo: criar, editar, apagar', () => {
  // O Acervo que este app já abriu e o mestre esvaziou: sem arquivo nenhum ele nasce com os itens da alquimia (`comAAlquimia`).
  beforeEach(() => {
    textos.set(INDICE, serializarAcervo(acervoVazio()))
  })

  it('cria, edita e apaga, gravando cada passo; categoria nova entra na lista', async () => {
    const store = useAcervoDeItensStore.getState()
    await store.recarregar()
    expect(useAcervoDeItensStore.getState().podeGravar).toBe(true)
    const espada = { ...novoItemDoCatalogo('Arma'), nome: 'Espada' }
    await useAcervoDeItensStore.getState().salvarItem(espada)
    await useAcervoDeItensStore.getState().salvarItem({ ...pocao(), categoria: 'Remédio' })
    expect(acervoDoTexto(textos.get(INDICE) ?? '')?.itens.map((item) => item.nome)).toEqual(['Espada', 'Poção'])
    expect(useAcervoDeItensStore.getState().categorias).toEqual([...CATEGORIAS_PADRAO, 'Remédio'])

    await useAcervoDeItensStore.getState().salvarItem({ ...espada, nome: 'Espada longa', preco: 300 })
    expect(useAcervoDeItensStore.getState().itens.find((item) => item.id === espada.id)?.nome).toBe('Espada longa')

    await useAcervoDeItensStore.getState().apagarItem(espada.id)
    expect(acervoDoTexto(textos.get(INDICE) ?? '')?.itens.map((item) => item.id)).toEqual(['item_pocao'])
  })

  it('PASTAS: organizar troca as pastas e a pasta dos itens numa gravação só; o resto do item fica', async () => {
    await useAcervoDeItensStore.getState().recarregar()
    await useAcervoDeItensStore.getState().salvarItem(pocao({ pasta: 'pasta_a' }), [{ id: 'pasta_a', nome: 'Poções' }])
    await useAcervoDeItensStore.getState().organizar([{ id: 'pasta_b', nome: 'Remédios' }], new Map([['item_pocao', undefined]]))
    const gravado = acervoDoTexto(textos.get(INDICE) ?? '')
    expect(gravado?.pastas).toEqual([{ id: 'pasta_b', nome: 'Remédios' }])
    expect(gravado?.itens).toEqual([pocao()])
  })

  it('reler o Acervo enquanto um item grava não o tira da tela nem do próximo gravar (bug 43)', async () => {
    const item = (nome: string) => ({ ...novoItemDoCatalogo('Arma'), nome })
    const naTela = () => useAcervoDeItensStore.getState().itens.map((atual) => atual.nome)
    const { recarregar, salvarItem } = useAcervoDeItensStore.getState()
    await recarregar()

    // Outro painel abre com a gravação em curso.
    await Promise.all([salvarItem(item('Espada')), recarregar()])
    expect(naTela()).toEqual(['Espada'])

    // O contrário: a leitura já tinha começado quando o mestre salvou.
    await Promise.all([recarregar(), salvarItem(item('Lança'))])
    expect(naTela()).toEqual(['Espada', 'Lança'])

    await salvarItem(item('Lanterna'))
    expect(acervoDoTexto(textos.get(INDICE) ?? '')?.itens.map((atual) => atual.nome)).toEqual(['Espada', 'Lança', 'Lanterna'])
  })

  it('com a leitura falhada, nada grava', async () => {
    textos.set(INDICE, serializarAcervo({ itens: [pocao()], categorias: [], pastas: [] }))
    leituraFalhaEm.add(INDICE)
    await useAcervoDeItensStore.getState().recarregar()
    await expect(useAcervoDeItensStore.getState().salvarItem(novoItemDoCatalogo())).rejects.toThrow('nada foi gravado')
    expect(acervoDoTexto(textos.get(INDICE) ?? '')?.itens).toEqual([pocao()])
  })

  it('gravação que falha volta a tela ao que o disco tem e sobe o erro', async () => {
    await useAcervoDeItensStore.getState().recarregar()
    escritaFalhaEm.add(INDICE)
    await expect(useAcervoDeItensStore.getState().salvarItem(pocao())).rejects.toThrow('Não foi possível gravar o acervo de itens')
    expect(useAcervoDeItensStore.getState().itens).toEqual([])
  })
})

describe('itemParaDar', () => {
  it('leva o que a mochila guarda; vazio e nulo ficam de fora', () => {
    expect(itemParaDar({ ...pocao(), imagem: IMAGEM }, [])).toEqual({ nome: 'Poção', itemId: 'item_pocao', imagem: IMAGEM, descricao: 'Cura 50 HP.', categoria: 'Consumível', preco: 120, empilhavel: true })
    expect(itemParaDar({ ...novoItemDoCatalogo(), id: 'item_x', nome: 'Pedra' }, [])).toEqual({ nome: 'Pedra', itemId: 'item_x' })
  })

  it('MUNIÇÃO: a arma de fogo leva as munições com o nome de agora; a que saiu do Acervo não vai', () => {
    const balas = { id: 'item_balas_prata', nome: 'Balas de prata' }
    const garrucha = { ...novoItemDoCatalogo('Arma'), id: 'item_garrucha', nome: 'Garrucha', preco: 300, municoes: ['item_balas_prata', 'item_apagada'] }
    expect(itemParaDar(garrucha, [garrucha, balas])).toEqual({ nome: 'Garrucha', itemId: 'item_garrucha', categoria: 'Arma', preco: 300, municoes: [{ itemId: 'item_balas_prata', nome: 'Balas de prata' }] })
  })
})
