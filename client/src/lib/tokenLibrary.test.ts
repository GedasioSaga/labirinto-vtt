/**
 * ACERVO DE TOKENS no disco (`lib/tokenLibrary.ts`).
 *
 * O módulo tinha 351 linhas, 6 exports e ZERO teste: a única prova dele era a
 * jornada e2e, que cobre o caminho feliz e um `acervo.json` totalmente
 * ilegível. Tudo que mora entre os dois — leitura que falha por I/O, item
 * gravado pela metade, foto embutida, pasta do acervo movida de máquina —
 * chegava ao usuário sem testemunha.
 *
 * O caso que dá nome a este arquivo foi MEDIDO em 18/09/2026 com um disco de
 * mentira: `listarAcervo` engolia o erro de leitura e devolvia lista vazia, e o
 * "Salvar"/"Apagar" seguinte regravava o índice por cima — 20 NPCs viravam 0,
 * calados, com as imagens órfãs na pasta.
 */
import { describe, expect, it, beforeEach, vi } from 'vitest'

/** Disco de mentira: caminho → conteúdo. Texto e binário separados, como no Tauri. */
const textos = new Map<string, string>()
const binarios = new Map<string, Uint8Array>()
const pastas = new Set<string>()
/** Caminhos cuja LEITURA falha — é assim que o antivírus/sincronizador aparece aqui. */
const leituraFalhaEm = new Set<string>()
/**
 * Caminhos que o sistema RECUSA mover para a lixeira (o `os error 5` do Windows).
 *
 * É o outro jeito de o mesmo antivírus (ou o OneDrive, ou o visualizador de
 * fotos) aparecer: o arquivo está aberto em outro programa e some da lista sem
 * sair do disco.
 */
const remocaoFalhaEm = new Set<string>()
/** O que foi movido para a lixeira (VOLTAR NO TEMPO, 0.6.40): caminho relativo ao `<appData>`, como o Rust recebe. */
const naLixeira: string[] = []
/** O `remove` do plugin: apagar do acervo não pode mais chamá-lo. */
const apagados: string[] = []
/** Pastas que o sistema recusa LISTAR — pendrive arrancado, permissão negada na pasta. */
const listagemFalhaEm = new Set<string>()

const APPDATA = 'C:/Users/test/AppData/Roaming/labirinto'
const PASTA = `${APPDATA}/tokens`
const INDICE = `${PASTA}/acervo.json`

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => APPDATA),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async (comando: string, args: { caminho: string }) => {
    if (comando !== 'pontos_por_na_lixeira') return undefined
    const path = `${APPDATA}/${args.caminho}`
    // A frase do Rust quando o arquivo está preso em outro programa.
    if (remocaoFalhaEm.has(path)) throw { codigo: 'disco', mensagem: 'Não deu para mover para a lixeira. Outro programa pode estar com um arquivo aberto. Nada foi apagado.' }
    textos.delete(path)
    binarios.delete(path)
    naLixeira.push(args.caminho)
    return null
  }),
}))

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: vi.fn(async (path: string) => textos.has(path) || binarios.has(path) || pastas.has(path)),
  readTextFile: vi.fn(async (path: string) => {
    if (leituraFalhaEm.has(path)) throw new Error('Access is denied. (os error 5)')
    const conteudo = textos.get(path)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${path}`)
    return conteudo
  }),
  writeTextFile: vi.fn(async (path: string, data: string) => {
    textos.set(path, data)
  }),
  writeFile: vi.fn(async (path: string, data: Uint8Array) => {
    binarios.set(path, data)
  }),
  rename: vi.fn(async (de: string, para: string) => {
    const conteudo = textos.get(de)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${de}`)
    textos.set(para, conteudo)
    textos.delete(de)
  }),
  mkdir: vi.fn(async (path: string) => {
    pastas.add(path)
  }),
  readDir: vi.fn(async (dir: string) => {
    if (listagemFalhaEm.has(dir)) throw new Error('Access is denied. (os error 5)')
    const prefixo = `${dir}/`
    const nomes = [...textos.keys(), ...binarios.keys()]
      .filter((caminho) => caminho.startsWith(prefixo))
      .map((caminho) => caminho.slice(prefixo.length))
      .filter((nome) => nome.length > 0 && !nome.includes('/'))
    return nomes.map((name) => ({ name, isDirectory: false, isFile: true, isSymlink: false }))
  }),
  remove: vi.fn(async (path: string) => {
    apagados.push(path)
    textos.delete(path)
    binarios.delete(path)
  }),
}))

/** O importador de imagem roda de verdade na jornada e2e; aqui ele só precisa
 *  gravar um arquivo com o nome que o de verdade grava. */
vi.mock('./imageImport', () => ({
  importTokenImage: vi.fn(async (sourcePath: string, destDir: string, tokenId: string) => {
    const destPath = `${destDir}/token_${tokenId}.webp`
    binarios.set(destPath, new Uint8Array([1, 2, 3]))
    return { destPath, sourcePath }
  }),
  buildTokenSharedPhoto: vi.fn(async () => 'data:image/webp;base64,AAAA'),
}))

const {
  listarAcervo,
  salvarNoAcervo,
  apagarDoAcervo,
  renomearNoAcervo,
  trazerDoAcervo,
  itensDoIndice,
  fotoSobrouNoDisco,
  criarPastaNoAcervo,
  moverNoAcervo,
  recolherPastaNoAcervo,
  apagarPastaDoAcervo,
  ehPastaPadrao,
  ACERVO_NAO_LIDO,
  SEM_FOTO_PARA_SALVAR,
  PASTA_NAO_ENCONTRADA,
  ITEM_NAO_ENCONTRADO,
} = await import('./tokenLibrary')

/** Índice já gravado, no formato novo (nome do arquivo, não caminho). */
function semearAcervo(quantos: number): void {
  const itens = Array.from({ length: quantos }, (_, i) => ({
    id: `id-${i}`,
    nome: `NPC ${i}`,
    tamanho: 1,
    arquivo: `token_id-${i}.webp`,
  }))
  textos.set(INDICE, JSON.stringify({ versao: 1, itens }, null, 2))
  for (const item of itens) binarios.set(`${PASTA}/${item.arquivo}`, new Uint8Array([9]))
  pastas.add(PASTA)
}

function itensGravados(): { id: string; nome: string; arquivo: string }[] {
  const bruto = textos.get(INDICE)
  if (bruto === undefined) return []
  return (JSON.parse(bruto) as { itens: { id: string; nome: string; arquivo: string }[] }).itens
}

const tokenComFoto = { name: 'Goblin', size: 1, image: 'C:/fotos/goblin.png', imageData: null }

beforeEach(() => {
  textos.clear()
  binarios.clear()
  pastas.clear()
  leituraFalhaEm.clear()
  remocaoFalhaEm.clear()
  listagemFalhaEm.clear()
  naLixeira.length = 0
  apagados.length = 0
})

describe('leitura que falha nunca é confundida com acervo vazio', () => {
  it('listarAcervo marca `lido: false` quando o índice existe mas não pode ser lido', async () => {
    semearAcervo(3)
    leituraFalhaEm.add(INDICE)

    const acervo = await listarAcervo()

    expect(acervo.lido).toBe(false)
    expect(acervo.itens).toEqual([])
    expect(acervo.aviso).toContain('Não foi possível ler o acervo de tokens')
  })

  it('pasta sem índice é acervo vazio DE VERDADE: `lido: true`, e salvar funciona', async () => {
    const acervo = await listarAcervo()
    expect(acervo.lido).toBe(true)
    expect(acervo.aviso).toBeNull()

    await expect(salvarNoAcervo(tokenComFoto)).resolves.toMatchObject({ nome: 'Goblin' })
  })

  it('apagar com a leitura falhando NÃO regrava o índice: os 20 NPCs continuam no disco', async () => {
    semearAcervo(20)
    const antes = textos.get(INDICE)
    leituraFalhaEm.add(INDICE)

    await expect(apagarDoAcervo('id-3')).rejects.toThrow(ACERVO_NAO_LIDO)
    expect(textos.get(INDICE)).toBe(antes)
    expect(itensGravados()).toHaveLength(20)
  })

  it('salvar com a leitura falhando NÃO troca o acervo por um item só', async () => {
    semearAcervo(20)
    leituraFalhaEm.add(INDICE)

    await expect(salvarNoAcervo(tokenComFoto)).rejects.toThrow(ACERVO_NAO_LIDO)
    expect(itensGravados()).toHaveLength(20)
  })

  it('renomear com a leitura falhando também para antes de escrever', async () => {
    semearAcervo(5)
    leituraFalhaEm.add(INDICE)

    await expect(renomearNoAcervo('id-1', 'Chefe')).rejects.toThrow(ACERVO_NAO_LIDO)
    expect(itensGravados()).toHaveLength(5)
  })
})

describe('índice com item que este código não entende', () => {
  it('itensDoIndice separa o que entende do que preserva', () => {
    const lido = itensDoIndice(
      JSON.stringify({
        versao: 1,
        itens: [
          { id: 'bom', nome: 'Orc', tamanho: 2, arquivo: 'token_bom.webp' },
          { id: 'futuro', nome: 'Dragão', arquivo: 'token_futuro.webp', formato: 'sprite' },
          { naoTemNada: true },
        ],
      }),
    )

    expect(lido?.itens.map((item) => item.id)).toEqual(['bom', 'futuro'])
    expect(lido?.ignorados).toEqual([{ naoTemNada: true }])
  })

  it('item irreconhecível volta INTACTO na próxima gravação, em vez de sumir', async () => {
    textos.set(
      INDICE,
      JSON.stringify({ versao: 1, itens: [{ id: 'bom', nome: 'Orc', tamanho: 1, arquivo: 'token_bom.webp' }, { sobra: 42 }] }),
    )

    await salvarNoAcervo(tokenComFoto)

    const gravados = itensGravados() as unknown as { sobra?: number }[]
    expect(gravados).toHaveLength(3)
    expect(gravados.some((item) => item.sobra === 42)).toBe(true)
  })

  it('JSON totalmente ilegível guarda o arquivo antigo e abre vazio, sem poder gravar por cima (Fase 2, item 3)', async () => {
    textos.set(INDICE, '{ isto não é json')

    const acervo = await listarAcervo()

    expect(acervo.itens).toEqual([])
    expect(acervo.lido).toBe(false)
    expect(textos.get(`${PASTA}/acervo.json.invalido`)).toBe('{ isto não é json')
  })
})

describe('leitura que falha ou formato mais novo barram a gravação (Fase 2, item 3)', () => {
  it('índice ilegível: a gravação é recusada e o índice velho continua no disco', async () => {
    textos.set(INDICE, '{ isto não é json')
    await listarAcervo()
    await expect(salvarNoAcervo(tokenComFoto)).rejects.toThrow(/acervo/)
    expect(textos.get(INDICE)).toBe('{ isto não é json')
  })

  it('acervo.json de versão mais nova: abre com os itens, e a gravação é recusada com o índice intacto', async () => {
    const texto = JSON.stringify({ versao: 999, campoDoFuturo: true, itens: [{ id: 'bom', nome: 'Orc', tamanho: 1, arquivo: 'token_bom.webp' }] })
    textos.set(INDICE, texto)
    const acervo = await listarAcervo()
    expect(acervo.itens.map((item) => item.nome)).toEqual(['Orc'])
    await expect(renomearNoAcervo('bom', 'Chefe')).rejects.toThrow(/versão mais nova/)
    expect(textos.get(INDICE)).toBe(texto)
  })
})

describe('gravação guarda a cópia anterior', () => {
  it('cada gravação deixa `acervo.json.anterior` com o conteúdo de antes', async () => {
    semearAcervo(2)
    const antes = textos.get(INDICE)

    await salvarNoAcervo(tokenComFoto)

    expect(textos.get(`${PASTA}/acervo.json.anterior`)).toBe(antes)
    expect(itensGravados()).toHaveLength(3)
  })
})

describe('o que fica gravado no item', () => {
  it('o índice guarda o NOME do arquivo, não o caminho da máquina', async () => {
    const item = await salvarNoAcervo(tokenComFoto)

    expect(item.arquivo).toBe(`token_${item.id}.webp`)
    expect(item.arquivo).not.toContain('/')
  })

  it('índice antigo com caminho absoluto continua achando a imagem', async () => {
    const absoluto = `${PASTA}/token_antigo.webp`
    binarios.set(absoluto, new Uint8Array([7]))
    textos.set(INDICE, JSON.stringify({ versao: 1, itens: [{ id: 'antigo', nome: 'Velho', tamanho: 1, arquivo: absoluto }] }))

    const acervo = await listarAcervo()

    expect(acervo.itens[0].imagemNoDisco).toBe(true)
    expect(acervo.itens[0].caminho).toBe(absoluto)
  })

  it('a pasta do acervo movida de máquina continua com as fotos: o nome resolve contra a pasta de agora', async () => {
    semearAcervo(1)

    const acervo = await listarAcervo()

    expect(acervo.itens[0].caminho).toBe(`${PASTA}/token_id-0.webp`)
    expect(acervo.itens[0].imagemNoDisco).toBe(true)
  })

  it('nome repetido ganha sufixo em vez de virar duas linhas idênticas', async () => {
    await salvarNoAcervo(tokenComFoto)
    const segundo = await salvarNoAcervo(tokenComFoto)

    expect(segundo.nome).not.toBe('Goblin')
    expect(segundo.nome).toContain('Goblin')
  })

  it('token sem nome (mapa antigo) entra com nome padrão e NÃO deixa imagem órfã', async () => {
    const semNome = { size: 1, image: 'C:/fotos/x.png', imageData: null } as unknown as Parameters<typeof salvarNoAcervo>[0]

    const item = await salvarNoAcervo(semNome)

    expect(item.nome).toBe('Token sem nome')
    expect(itensGravados()).toHaveLength(1)
  })

  it('token sem foto nenhuma é recusado antes de escrever qualquer coisa', async () => {
    await expect(salvarNoAcervo({ name: 'Vazio', size: 1, image: null, imageData: null })).rejects.toThrow(SEM_FOTO_PARA_SALVAR)
    expect(textos.has(INDICE)).toBe(false)
    expect(binarios.size).toBe(0)
  })
})

describe('foto EMBUTIDA (a que o jogador escolheu)', () => {
  it('entra no acervo como arquivo próprio, com a extensão do tipo da data URL', async () => {
    const doJogador = { name: 'Elfo', size: 1, image: null, imageData: 'data:image/webp;base64,AAECAw==' }

    const item = await salvarNoAcervo(doJogador)

    expect(item.arquivo).toBe(`token_${item.id}.webp`)
    expect(binarios.get(`${PASTA}/${item.arquivo}`)).toEqual(new Uint8Array([0, 1, 2, 3]))
  })

  it('png embutido entra como `.png`, e não como o `.webp` do outro ramo', async () => {
    const png = { name: 'Anão', size: 1, image: null, imageData: 'data:image/png;base64,QUJD' }

    const item = await salvarNoAcervo(png)

    expect(item.arquivo).toBe(`token_${item.id}.png`)
  })

  it('jpeg vira `.jpg`, o nome que o Windows espera', async () => {
    const jpeg = { name: 'Humano', size: 1, image: null, imageData: 'data:image/jpeg;base64,AAA=' }

    const item = await salvarNoAcervo(jpeg)

    expect(item.arquivo.endsWith('.jpg')).toBe(true)
  })
})

describe('apagar leva os arquivos junto', () => {
  it('apaga TODOS os arquivos do item, inclusive o original que não está no índice', async () => {
    const item = await salvarNoAcervo(tokenComFoto)
    // `importTokenImage` de verdade pode deixar dois arquivos; só um vai ao índice.
    binarios.set(`${PASTA}/token_${item.id}_original.png`, new Uint8Array([5]))

    await apagarDoAcervo(item.id)

    expect(itensGravados()).toHaveLength(0)
    expect(binarios.has(`${PASTA}/token_${item.id}.webp`)).toBe(false)
    expect(binarios.has(`${PASTA}/token_${item.id}_original.png`)).toBe(false)
    // Movidos, não apagados: um ponto de antes pode precisar da foto de volta.
    expect(naLixeira.sort()).toEqual([`tokens/token_${item.id}.webp`, `tokens/token_${item.id}_original.png`])
    expect(apagados).toEqual([])
  })

  it('não encosta no arquivo de OUTRO item', async () => {
    const goblin = await salvarNoAcervo(tokenComFoto)
    const orc = await salvarNoAcervo({ ...tokenComFoto, name: 'Orc' })

    await apagarDoAcervo(goblin.id)

    expect(itensGravados().map((item) => item.id)).toEqual([orc.id])
    expect(binarios.has(`${PASTA}/token_${orc.id}.webp`)).toBe(true)
  })
})

/**
 * O DEFEITO de 21/09/2026: o `catch` em volta da varredura engolia a recusa do
 * disco. O app dizia "Apagar Goblin para sempre", a lista perdia o nome, a foto
 * ficava no `%APPDATA%` e a tela ficava IDÊNTICA à de um apagamento que deu
 * certo. Jornada: `e2e/task-jornada-apagar-limpa-disco.spec.ts`.
 */
describe('quando o disco recusa apagar a foto', () => {
  it('lança um erro que NOMEIA o arquivo que sobrou, em vez de se calar', async () => {
    const item = await salvarNoAcervo(tokenComFoto)
    const preso = `token_${item.id}.webp`
    remocaoFalhaEm.add(`${PASTA}/${preso}`)

    await expect(apagarDoAcervo(item.id)).rejects.toThrow(preso)
    // O nome do arquivo é um `token_<uuid>`: sem ele na frase, a pessoa não tem
    // como achar o que apagar à mão, e o aviso não serve para nada.
    expect(binarios.has(`${PASTA}/${preso}`)).toBe(true)
    expect(apagados).toEqual([])
  })

  it('o aviso ENSINA — ele termina numa tarefa da pessoa, então não pode sumir sozinho', async () => {
    const { ensinaOQueFazer } = await import('./erroQueEnsina')
    const item = await salvarNoAcervo(tokenComFoto)
    remocaoFalhaEm.add(`${PASTA}/token_${item.id}.webp`)

    const erro = await apagarDoAcervo(item.id).catch((causa: unknown) => causa)

    expect(fotoSobrouNoDisco(erro)).toBe(true)
    expect(ensinaOQueFazer(erro)).toBe(true)
  })

  it('o item SAI da lista mesmo assim: o gesto era dele, não do antivírus', async () => {
    const item = await salvarNoAcervo(tokenComFoto)
    remocaoFalhaEm.add(`${PASTA}/token_${item.id}.webp`)

    await apagarDoAcervo(item.id).catch(() => undefined)

    expect(itensGravados()).toHaveLength(0)
  })

  it('apaga o que dá e nomeia só o que resistiu — não desiste no primeiro erro', async () => {
    const item = await salvarNoAcervo(tokenComFoto)
    const solto = `token_${item.id}_original.png`
    binarios.set(`${PASTA}/${solto}`, new Uint8Array([5]))
    const preso = `token_${item.id}.webp`
    remocaoFalhaEm.add(`${PASTA}/${preso}`)

    const erro = await apagarDoAcervo(item.id).catch((causa: unknown) => causa)

    expect(binarios.has(`${PASTA}/${solto}`)).toBe(false)
    expect(fotoSobrouNoDisco(erro) ? erro.arquivos : []).toEqual([preso])
  })

  it('nem LISTAR a pasta deu: o nome vem do índice, que é o único que ainda sabe', async () => {
    const item = await salvarNoAcervo(tokenComFoto)
    listagemFalhaEm.add(PASTA)

    const erro = await apagarDoAcervo(item.id).catch((causa: unknown) => causa)

    expect(fotoSobrouNoDisco(erro) ? erro.arquivos : []).toEqual([item.arquivo])
  })

  it('nem LISTAR deu E o id não está no índice: sobra o prefixo, não um nome inventado', async () => {
    // Nenhum item gravado — `alvo` é `undefined` e não há `arquivo` de onde
    // tirar nome. É o caso em que todo campo opcional está ausente, e ele tem
    // de avisar assim mesmo, porque a pasta pode ter ficado com lixo.
    pastas.add(PASTA)
    listagemFalhaEm.add(PASTA)

    const erro = await apagarDoAcervo('id-que-nao-existe').catch((causa: unknown) => causa)

    expect(fotoSobrouNoDisco(erro) ? erro.arquivos : []).toEqual(['token_id-que-nao-existe*'])
  })

  it('remoção que dá certo continua SEM aviso nenhum', async () => {
    const item = await salvarNoAcervo(tokenComFoto)

    await expect(apagarDoAcervo(item.id)).resolves.toBeUndefined()
  })
})

describe('trazer do acervo para o mapa', () => {
  it('copia a imagem do item PEDIDO, não a do primeiro da lista', async () => {
    await salvarNoAcervo(tokenComFoto)
    await salvarNoAcervo({ ...tokenComFoto, name: 'Orc' })
    const acervo = await listarAcervo()
    const orc = acervo.itens.find((item) => item.nome === 'Orc')
    if (!orc) throw new Error('o Orc deveria estar no acervo')

    const { image } = await trazerDoAcervo(orc, 'C:/mapas/m1', 'token-novo')

    const { importTokenImage } = await import('./imageImport')
    expect(vi.mocked(importTokenImage)).toHaveBeenLastCalledWith(orc.caminho, 'C:/mapas/m1', 'token-novo')
    expect(image).toBe('C:/mapas/m1/token_token-novo.webp')
  })

  it('imagem sumida do disco devolve os dois campos nulos, sem estourar', async () => {
    semearAcervo(1)
    binarios.clear()
    const acervo = await listarAcervo()

    await expect(trazerDoAcervo(acervo.itens[0], 'C:/mapas/m1', 'tk')).resolves.toEqual({ image: null, imageData: null })
  })
})

/**
 * Salvar, apagar e renomear leem o índice inteiro, mexem num item e regravam o
 * índice inteiro. Duas dessas em voo ao mesmo tempo (dois cliques rápidos em
 * "Salvar no acervo", ou salvar enquanto um apagar ainda grava) liam a MESMA
 * lista, e a segunda gravação passava por cima da primeira: a ficha salva
 * primeiro sumia da estante, com a foto órfã na pasta e nenhum erro na tela.
 */
describe('operações em sequência não atropelam umas às outras', () => {
  it('dois "Salvar" disparados juntos deixam os dois tokens na estante', async () => {
    await Promise.all([salvarNoAcervo(tokenComFoto), salvarNoAcervo({ ...tokenComFoto, name: 'Orc' })])

    expect(itensGravados().map((item) => item.nome).sort()).toEqual(['Goblin', 'Orc'])
  })

  it('dois "Salvar" com o MESMO nome recebem nomes distintos, não duas linhas iguais', async () => {
    await Promise.all([salvarNoAcervo(tokenComFoto), salvarNoAcervo(tokenComFoto)])

    expect(itensGravados().map((item) => item.nome).sort()).toEqual(['Goblin', 'Goblin (2)'])
  })

  it('apagar e salvar ao mesmo tempo: o apagado sai e o salvo fica', async () => {
    semearAcervo(2)

    await Promise.all([apagarDoAcervo('id-0'), salvarNoAcervo(tokenComFoto)])

    expect(itensGravados().map((item) => item.nome).sort()).toEqual(['Goblin', 'NPC 1'])
  })

  it('renomear e salvar ao mesmo tempo: o novo nome e o novo item sobrevivem', async () => {
    semearAcervo(1)

    await Promise.all([renomearNoAcervo('id-0', 'Chefe'), salvarNoAcervo(tokenComFoto)])

    expect(itensGravados().map((item) => item.nome).sort()).toEqual(['Chefe', 'Goblin'])
  })

  it('uma operação que falha não trava as que vêm depois dela na fila', async () => {
    semearAcervo(1)

    const resultados = await Promise.allSettled([
      renomearNoAcervo('id-que-nao-existe', 'X'),
      salvarNoAcervo(tokenComFoto),
    ])

    expect(resultados.map((resultado) => resultado.status)).toEqual(['rejected', 'fulfilled'])
    expect(itensGravados().map((item) => item.nome).sort()).toEqual(['Goblin', 'NPC 0'])
  })
})

/**
 * PASTAS DO ACERVO (turno da noite, 26/09/2026): o mestre separa a estante em
 * NPCs, Veículos, Jogadores e pastas dele. A pasta mora no MESMO `acervo.json`
 * dos itens — e por isso toda gravação (salvar, apagar, renomear) tem de levar
 * as pastas junto, ou o primeiro "Salvar no acervo" depois de organizar
 * desfazia a organização inteira, calado.
 */
function pastasGravadas(): { id: string; nome: string; recolhida?: boolean }[] | undefined {
  const bruto = textos.get(INDICE)
  if (bruto === undefined) return undefined
  return (JSON.parse(bruto) as { pastas?: { id: string; nome: string; recolhida?: boolean }[] }).pastas
}

function pastaDoItemGravado(id: string): string | null | undefined {
  const bruto = textos.get(INDICE)
  if (bruto === undefined) return undefined
  const item = (JSON.parse(bruto) as { itens: { id: string; pasta?: string | null }[] }).itens.find((outro) => outro.id === id)
  return item?.pasta ?? null
}

describe('pastas do acervo', () => {
  it('acervo novo (sem índice) já abre com as pastas NPCs, Veículos e Jogadores', async () => {
    const acervo = await listarAcervo()

    expect(acervo.pastas.map((pasta) => pasta.nome)).toEqual(['NPCs', 'Veículos', 'Jogadores'])
    expect(acervo.pastas.every((pasta) => !pasta.recolhida)).toBe(true)
  })

  it('índice de antes das pastas abre com as três padrão e todo item fora de pasta', async () => {
    semearAcervo(2)

    const acervo = await listarAcervo()

    expect(acervo.pastas.map((pasta) => pasta.nome)).toEqual(['NPCs', 'Veículos', 'Jogadores'])
    expect(acervo.itens.map((item) => item.pasta)).toEqual([null, null])
  })

  it('pasta criada continua lá ao reabrir o acervo, depois das padrão', async () => {
    const criada = await criarPastaNoAcervo('Chefes')

    const reaberto = await listarAcervo()

    expect(criada.nome).toBe('Chefes')
    expect(reaberto.pastas.map((pasta) => pasta.nome)).toEqual(['NPCs', 'Veículos', 'Jogadores', 'Chefes'])
    expect(reaberto.pastas.find((pasta) => pasta.nome === 'Chefes')?.id).toBe(criada.id)
  })

  it('nome de pasta repetido ganha sufixo, e nome vazio vira "Pasta nova"', async () => {
    const repetida = await criarPastaNoAcervo('NPCs')
    const vazia = await criarPastaNoAcervo('   ')

    expect(repetida.nome).toBe('NPCs (2)')
    expect(vazia.nome).toBe('Pasta nova')
  })

  it('as três padrão se reconhecem pelo id; a pasta do mestre não passa por padrão nem com o nome idêntico', async () => {
    // Sem a "NPCs" padrão, a do mestre fica com o nome exato, sem o " (2)": só o `id` as separa.
    await apagarPastaDoAcervo('npcs')
    const criada = await criarPastaNoAcervo('NPCs')

    const reaberto = await listarAcervo()

    expect(criada.nome).toBe('NPCs')
    expect(reaberto.pastas.map((pasta) => [pasta.nome, ehPastaPadrao(pasta)])).toEqual([
      ['Veículos', true],
      ['Jogadores', true],
      ['NPCs', false],
    ])
    expect(ehPastaPadrao(criada)).toBe(false)
  })

  it('mover o token para uma pasta fica gravado: ao reabrir, ele está dentro dela', async () => {
    semearAcervo(2)

    await moverNoAcervo('id-1', 'veiculos')
    const reaberto = await listarAcervo()

    expect(reaberto.itens.find((item) => item.id === 'id-1')?.pasta).toBe('veiculos')
    expect(reaberto.itens.find((item) => item.id === 'id-0')?.pasta).toBeNull()
    expect(pastaDoItemGravado('id-1')).toBe('veiculos')
  })

  it('mover de uma pasta para outra, e depois para fora de pasta', async () => {
    semearAcervo(1)
    const chefes = await criarPastaNoAcervo('Chefes')

    await moverNoAcervo('id-0', 'npcs')
    await moverNoAcervo('id-0', chefes.id)
    expect((await listarAcervo()).itens[0].pasta).toBe(chefes.id)

    await moverNoAcervo('id-0', null)
    expect((await listarAcervo()).itens[0].pasta).toBeNull()
  })

  it('mover para pasta que não existe recusa sem regravar o índice', async () => {
    semearAcervo(1)
    const antes = textos.get(INDICE)

    await expect(moverNoAcervo('id-0', 'pasta-fantasma')).rejects.toThrow(PASTA_NAO_ENCONTRADA)
    expect(textos.get(INDICE)).toBe(antes)
  })

  it('mover token que já saiu do acervo recusa com a frase de item não encontrado', async () => {
    semearAcervo(1)

    await expect(moverNoAcervo('id-sumido', 'npcs')).rejects.toThrow(ITEM_NAO_ENCONTRADO)
  })

  it('salvar, renomear e apagar OUTRO token não desfazem a organização em pastas', async () => {
    semearAcervo(3)
    const chefes = await criarPastaNoAcervo('Chefes')
    await moverNoAcervo('id-0', chefes.id)
    await moverNoAcervo('id-1', 'jogadores')

    await salvarNoAcervo(tokenComFoto)
    await renomearNoAcervo('id-0', 'Rei Goblin')
    await apagarDoAcervo('id-2')

    const reaberto = await listarAcervo()
    expect(reaberto.pastas.map((pasta) => pasta.nome)).toEqual(['NPCs', 'Veículos', 'Jogadores', 'Chefes'])
    expect(reaberto.itens.find((item) => item.id === 'id-0')).toMatchObject({ nome: 'Rei Goblin', pasta: chefes.id })
    expect(reaberto.itens.find((item) => item.id === 'id-1')?.pasta).toBe('jogadores')
    expect(reaberto.itens.find((item) => item.nome === 'Goblin')?.pasta).toBeNull()
  })

  it('pasta recolhida continua recolhida ao reabrir, e expandir desfaz', async () => {
    await recolherPastaNoAcervo('npcs', true)
    expect((await listarAcervo()).pastas.find((pasta) => pasta.id === 'npcs')?.recolhida).toBe(true)

    await recolherPastaNoAcervo('npcs', false)
    expect((await listarAcervo()).pastas.find((pasta) => pasta.id === 'npcs')?.recolhida).toBe(false)
  })

  it('apagar a pasta devolve os tokens dela para fora de pasta, sem apagar nenhum', async () => {
    semearAcervo(2)
    await moverNoAcervo('id-0', 'veiculos')
    await moverNoAcervo('id-1', 'veiculos')

    await apagarPastaDoAcervo('veiculos')
    const reaberto = await listarAcervo()

    expect(reaberto.pastas.map((pasta) => pasta.nome)).toEqual(['NPCs', 'Jogadores'])
    expect(reaberto.itens.map((item) => [item.id, item.pasta])).toEqual([
      ['id-0', null],
      ['id-1', null],
    ])
    expect(pastasGravadas()?.map((pasta) => pasta.id)).toEqual(['npcs', 'jogadores'])
  })

  it('pasta padrão apagada não volta sozinha ao reabrir', async () => {
    await apagarPastaDoAcervo('npcs')
    await apagarPastaDoAcervo('veiculos')
    await apagarPastaDoAcervo('jogadores')

    expect((await listarAcervo()).pastas).toEqual([])
  })

  it('token gravado numa pasta que não existe mais é lido como fora de pasta', async () => {
    textos.set(
      INDICE,
      JSON.stringify({
        versao: 2,
        pastas: [{ id: 'npcs', nome: 'NPCs' }, { semId: true }],
        itens: [
          { id: 'a', nome: 'Orc', tamanho: 1, arquivo: 'token_a.webp', pasta: 'apagada-a-mao' },
          { id: 'b', nome: 'Elfo', tamanho: 1, arquivo: 'token_b.webp', pasta: 'npcs' },
        ],
      }),
    )

    const acervo = await listarAcervo()

    expect(acervo.pastas.map((pasta) => pasta.id)).toEqual(['npcs'])
    expect(acervo.itens.map((item) => item.pasta)).toEqual([null, 'npcs'])
  })

  it('com a leitura falhando, criar, mover, recolher e apagar pasta param antes de escrever', async () => {
    semearAcervo(2)
    const antes = textos.get(INDICE)
    leituraFalhaEm.add(INDICE)

    await expect(criarPastaNoAcervo('Chefes')).rejects.toThrow(ACERVO_NAO_LIDO)
    await expect(moverNoAcervo('id-0', 'npcs')).rejects.toThrow(ACERVO_NAO_LIDO)
    await expect(recolherPastaNoAcervo('npcs', true)).rejects.toThrow(ACERVO_NAO_LIDO)
    await expect(apagarPastaDoAcervo('npcs')).rejects.toThrow(ACERVO_NAO_LIDO)
    expect(textos.get(INDICE)).toBe(antes)
  })

  it('criar pasta e mover disparados juntos: os dois ficam gravados', async () => {
    semearAcervo(1)

    const [criada] = await Promise.all([criarPastaNoAcervo('Chefes'), moverNoAcervo('id-0', 'npcs')])

    const reaberto = await listarAcervo()
    expect(reaberto.pastas.map((pasta) => pasta.id)).toContain(criada.id)
    expect(reaberto.itens[0].pasta).toBe('npcs')
  })
})

describe('regravar o índice não tira os extras dos outros tokens (acervo, 18/11/2026)', () => {
  const EXTRAS = {
    mochila: [{ id: 'vaga_corda', nome: 'Corda' }],
    moedas: 12,
    luzes: [{ alcanceEmCasas: 4, cor: '#ffaa33', intensidade: 0.8 }],
  }

  /** Três tokens; o `id-0` leva mochila, bolsa e tocha. */
  function semearComExtras(): void {
    semearAcervo(3)
    const bruto = JSON.parse(textos.get(INDICE) ?? '{}') as { versao: number; itens: Record<string, unknown>[] }
    bruto.itens[0] = { ...bruto.itens[0], ...EXTRAS }
    textos.set(INDICE, JSON.stringify(bruto, null, 2))
  }

  const extrasGravadosDoId0 = (): Record<string, unknown> | undefined => {
    const bruto = JSON.parse(textos.get(INDICE) ?? '{}') as { itens: Record<string, unknown>[] }
    const item = bruto.itens.find((candidato) => candidato.id === 'id-0')
    return item === undefined ? undefined : { mochila: item.mochila, moedas: item.moedas, luzes: item.luzes }
  }

  it('renomear e mover OUTRO token mantêm a mochila, as moedas e a tocha do id-0', async () => {
    semearComExtras()
    await renomearNoAcervo('id-1', 'Chefe')
    expect(extrasGravadosDoId0()).toEqual(EXTRAS)
    const pasta = await criarPastaNoAcervo('Guardas')
    expect(extrasGravadosDoId0()).toEqual(EXTRAS)
    await moverNoAcervo('id-2', pasta.id)
    expect(extrasGravadosDoId0()).toEqual(EXTRAS)
  })

  it('apagar OUTRO token mantém os extras do id-0, e a estante reaberta ainda os lê', async () => {
    semearComExtras()
    await apagarDoAcervo('id-1')
    expect(extrasGravadosDoId0()).toEqual(EXTRAS)
    const reaberto = await listarAcervo()
    expect(reaberto.itens.find((item) => item.id === 'id-0')).toMatchObject(EXTRAS)
  })
})
