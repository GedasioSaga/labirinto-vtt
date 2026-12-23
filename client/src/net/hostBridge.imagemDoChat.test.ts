/**
 * IMAGEM NO CHAT (23/12/2026): a ponte do mestre de verdade com três páginas de verdade. Ana e Bia estão no salão; Caio, na
 * cripta. De mentira, só a oficina (o canvas) e o disco. O vazamento se procura no JSON de TUDO o que cada conexão recebeu.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { criarGuardaDasImagens, IMAGENS_GUARDADAS_MAX, type DiscoDasImagens, type UsoDasImagens } from '../lib/imagem/guardaDasImagensDoChat'
import type { ImagemReduzida } from '../lib/imagem/oficinaDaImagemDoChat'
import { emPedacos } from '../lib/imagem/pedacosDaImagem'
import { createEmptyMap } from '../lib/mapFactory'
import { ponteComPaginas } from '../player/conexao/ponteComPaginas.fixture'
import { ENVIO_MAX_BYTES, IMAGENS_SEGUIDAS, PEDACO_CARACTERES, PEDACOS_MAX, TEXTO_SEM_LEGENDA } from '../regras/imagemDoChat'
import type { Token } from '../types/map'
import type { HostScene, HostWorld, MasterChatState } from './hostSession'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y: 100, size: 1, image: null })
const cena = (id: string, tokens: Token[]): HostScene => ({ sceneId: `s-${id}`, name: `Cena ${id}`, map: { ...createEmptyMap(`m-${id}`, `Cena ${id}`, 30, 10, 50), tokens } })
const MUNDO: HostWorld = { open: cena('salao', [ficha('lanterna', 100), ficha('tocha', 150)]), background: [cena('cripta', [ficha('machado', 200)])] }

/** Um PNG que só tem o começo: a assinatura, as medidas e o recheio, que diz qual é ele. */
function png(largura: number, altura: number, recheio: string, bytes = 64): Uint8Array<ArrayBuffer> {
  const tudo = new Uint8Array(bytes)
  tudo.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  new DataView(tudo.buffer).setUint32(16, largura)
  new DataView(tudo.buffer).setUint32(20, altura)
  tudo.set(new TextEncoder().encode(recheio), 24)
  return tudo
}

const textoDe = async (imagem: Blob): Promise<string> => new TextDecoder().decode(await imagem.arrayBuffer())

/** O disco: arquivo é conteúdo, como na mídia da mesa. */
function discoDeMemoria() {
  const arquivos = new Map<string, string>()
  let lista: string | null = null
  const idDe = (texto: string): string => {
    let soma = 7
    for (const letra of texto) soma = (soma * 31 + letra.charCodeAt(0)) % 1_000_000_007
    return `${soma.toString(16).padStart(64, '0')}.png`
  }
  const ler = (bytes: Uint8Array): string => new TextDecoder().decode(bytes)
  const disco: DiscoDasImagens = {
    gravar: async (bytes) => {
      arquivos.set(idDe(ler(bytes)), ler(bytes))
      return `midia:${idDe(ler(bytes))}`
    },
    conferir: async (bytes) => ({ id: idDe(ler(bytes)), existe: arquivos.has(idDe(ler(bytes))) }),
    apagar: async (id) => void arquivos.delete(id),
    lerLista: async () => lista,
    gravarLista: async (texto) => {
      lista = texto
    },
  }
  return { disco, arquivos }
}

async function mesa() {
  const { disco, arquivos } = discoDeMemoria()
  const uso = vi.fn<(uso: UsoDasImagens) => void>()
  let podem = true
  let avisar: () => void = () => undefined
  // O desenho novo: o que entra some, e sai outro conteúdo, dito pelo recheio.
  const reduzir = vi.fn(async (bytes: Blob): Promise<ImagemReduzida> => {
    const recheio = (await textoDe(bytes)).replace(/[^\p{L}\d-]/gu, '').slice(0, 40)
    return { grande: new Blob([`grande ${recheio}`]), mini: new Blob([`mini ${recheio}`]), largura: 800, altura: 1200 }
  })
  let conversa: MasterChatState = { global: [], scenes: [] }
  const ponte = await ponteComPaginas(() => MUNDO, {
    onMasterChatChange: (chat) => {
      conversa = chat
    },
    imagensDoChat: {
      ...criarGuardaDasImagens(disco, () => 'mesa-1', uso),
      reduzir,
      jogadoresPodem: () => podem,
      aoMudarAChave: (aviso) => {
        avisar = aviso
        return () => undefined
      },
    },
  })
  const entra = async (nome: string, token: string) => {
    const pagina = ponte.pagina(nome)
    pagina.abre()
    await vi.waitFor(() => expect(pagina.estado().playerId).toBeDefined())
    ponte.bridge.assignToken(pagina.estado().playerId ?? '', token)
    await vi.waitFor(() => expect(pagina.estado().imagensDoChat?.podem).toBe(true))
    return pagina
  }
  const [ana, bia, caio] = [await entra('Ana', 'lanterna'), await entra('Bia', 'tocha'), await entra('Caio', 'machado')]
  return {
    ...ponte,
    ana,
    bia,
    caio,
    arquivos,
    reduzir,
    uso,
    conversa: () => conversa,
    doSalao: () => conversa.scenes.find((s) => s.key === 'm-salao')?.messages ?? [],
    mudarChave: (valor: boolean) => {
      podem = valor
      avisar()
    },
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('imagem no chat', () => {
  it('só quem está na conversa recebe a imagem: a da cena não sai dela, e a do sussurro fica entre os dois', async () => {
    const t = await mesa()
    expect(t.ana.conexao.mandarImagemNoChat('cena', 'o traidor', new Blob([png(800, 1200, 'foto-do-traidor')]))).toBe(true)
    await vi.waitFor(() => expect(t.ana.estado().imagensDoChat?.envio?.phase).toBe('ok'))
    const [linha] = t.doSalao()
    const refs = [linha.imagem?.grande ?? 'sem grande', linha.imagem?.mini ?? 'sem mini']
    expect(linha).toMatchObject({ from: 'Ana', text: 'o traidor', imagem: { largura: 800, altura: 1200 } })
    expect(t.bia.estado().chat?.cena.at(-1)).toMatchObject({ from: 'Ana', text: 'o traidor', imagem: linha.imagem })

    // O mestre mostra uma foto só à Bia, sem legenda; a Bia responde com outra, só a ele.
    const dele: ImagemReduzida = { grande: new Blob(['grande do-mestre']), mini: new Blob(['mini do-mestre']), largura: 640, altura: 480 }
    expect(await t.bridge.mandarImagemDoMestre(dele, '', { sussurroA: t.bia.estado().playerId ?? '' })).toBeNull()
    t.bia.conexao.mandarImagemNoChat('mestre', 'achei isto', new Blob([png(300, 300, 'foto-da-bia')]))
    await vi.waitFor(() => expect(t.conversa().sussurros).toHaveLength(2))
    const [doMestre, daBia] = (t.conversa().sussurros ?? []).map((sussurro) => sussurro.imagem?.grande ?? 'sem imagem')
    // A página antiga não conhece a imagem: o texto dela nunca vem vazio.
    expect(t.bia.estado().sussurros?.[0]).toMatchObject({ text: TEXTO_SEM_LEGENDA, imagem: { grande: doMestre, semLegenda: true } })

    // Quem cai e volta recebe a história do que é dela, e só.
    t.caio.cai()
    const antes = t.caio.clientId()
    t.caio.volta()
    await vi.waitFor(() => expect(t.caio.estado().imagensDoChat?.podem).toBe(true))
    const doCaio = t.tudoPara(antes) + t.tudoPara(t.caio.clientId())
    const daAna = t.tudoPara(t.ana.clientId())
    for (const segredo of [...refs, 'o traidor', doMestre, daBia, 'achei isto']) expect(doCaio).not.toContain(segredo)
    for (const segredo of [doMestre, daBia, 'achei isto']) expect(daAna).not.toContain(segredo)
    expect(daAna).toContain(refs[0])
  })

  it('o que a página adulterada manda não chega à oficina, ao disco nem à tela de ninguém', async () => {
    const t = await mesa()
    const ana = t.ana.clientId()
    let n = 0
    const manda = async (bytes: Uint8Array<ArrayBuffer>, destino = 'cena'): Promise<string> => {
      const [reqId, pedacos] = [`falso-${(n += 1)}`, await emPedacos(new Blob([bytes]))]
      t.mandaCrua(ana, { type: 'chat.imagem.comeco', reqId, destino, legenda: '', pedacos: pedacos.length })
      pedacos.forEach((dados, i) => t.mandaCrua(ana, { type: 'chat.imagem.pedaco', reqId, n: i, dados }))
      return reqId
    }
    const resposta = (reqId: string): unknown => t.tudoPara(ana).split('\n').map((linha): unknown => JSON.parse(linha)).find((msg) => typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === 'chat.imagem.resultado' && 'reqId' in msg && msg.reqId === reqId)

    // O tipo sai dos bytes: o SVG que se diz imagem, o cabeçalho que promete 60000 px e o arquivo cortado.
    expect(resposta(await manda(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')))).toMatchObject({ ok: false, recusa: 'tipo' })
    expect(resposta(await manda(png(60_000, 60_000, 'bomba')))).toMatchObject({ ok: false, recusa: 'grande' })
    expect(resposta(await manda(png(800, 800, 'cortada').slice(0, 20)))).toMatchObject({ ok: false, recusa: 'estragada' })

    // Canal que não é dela, conexão que nunca entrou e mais pedaços do que cabem: nem começa.
    for (const destino of ['m-cripta', 'Caio', '']) expect(resposta(await manda(png(10, 10, 'desvio'), destino))).toBeUndefined()
    t.mandaCrua('intruso', { type: 'chat.imagem.comeco', reqId: 'x', destino: 'global', legenda: '', pedacos: 1 })
    expect(t.tudoPara('intruso')).not.toContain('chat.imagem')
    t.mandaCrua(ana, { type: 'chat.imagem.comeco', reqId: 'demais', destino: 'cena', legenda: '', pedacos: PEDACOS_MAX + 1 })
    expect(t.tudoPara(ana)).not.toContain('demais')

    // Quatro seguidas valeram (as três recusadas acima e esta, pesada demais); a quinta espera.
    const cheio = 'A'.repeat(PEDACO_CARACTERES)
    t.mandaCrua(ana, { type: 'chat.imagem.comeco', reqId: 'pesada', destino: 'cena', legenda: '', pedacos: PEDACOS_MAX })
    for (let i = 0; i < PEDACOS_MAX; i += 1) t.mandaCrua(ana, { type: 'chat.imagem.pedaco', reqId: 'pesada', n: i, dados: cheio })
    expect((PEDACOS_MAX * PEDACO_CARACTERES * 3) / 4).toBeGreaterThan(ENVIO_MAX_BYTES)
    expect(resposta('pesada')).toMatchObject({ ok: false, recusa: 'grande' })
    expect(IMAGENS_SEGUIDAS).toBe(4)
    expect(resposta(await manda(png(10, 10, 'quinta')))).toMatchObject({ ok: false, recusa: 'ritmo', esperaMs: expect.any(Number) })

    // O mestre desliga: a página perde o botão, e a mensagem escrita à mão também não entra.
    t.mudarChave(false)
    await vi.waitFor(() => expect(t.bia.estado().imagensDoChat?.podem).toBe(false))
    expect(t.bia.conexao.mandarImagemNoChat('cena', '', new Blob([png(10, 10, 'desligada')]))).toBe(false)
    t.mandaCrua(t.bia.clientId(), { type: 'chat.imagem.comeco', reqId: 'desligada', destino: 'cena', legenda: '', pedacos: 1 })
    expect(t.tudoPara(t.bia.clientId())).toContain('"desligado"')

    expect(t.reduzir).not.toHaveBeenCalled()
    expect(t.arquivos.size).toBe(0)
    expect(t.conversa()).toEqual({ global: [], scenes: [] })
    expect(t.tudoPara(t.bia.clientId()) + t.tudoPara(t.caio.clientId())).not.toContain('chat.msg')
  })

  it('a internet cai no meio e no fim: entra uma vez só, inteira. Apagada, sai de todos e do disco, que tem teto', async () => {
    const t = await mesa()
    const original = png(900, 1600, 'retrato', 150_000)
    // Cai com a imagem no caminho: a volta continua de onde parou.
    let caiu = false
    const parar = t.ana.conexao.subscribe(() => {
      if (caiu || t.ana.estado().imagensDoChat?.envio?.feitos !== 1) return
      caiu = true
      t.ana.cai()
    })
    t.ana.conexao.mandarImagemNoChat('cena', 'o rei', new Blob([original]))
    await vi.waitFor(() => expect(caiu).toBe(true))
    parar()
    expect(t.reduzir).not.toHaveBeenCalled()
    t.ana.volta()
    await vi.waitFor(() => expect(t.ana.estado().imagensDoChat?.envio?.phase).toBe('ok'))
    const recebida = t.reduzir.mock.calls[0]?.[0]
    expect(new Uint8Array((await recebida?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(original)
    t.ana.conexao.largarImagemDoChat()

    // Cai com o mestre já abrindo a segunda: ela não ouve a resposta, pergunta na volta e não manda de novo.
    let abrir: () => void = () => undefined
    const pronta: ImagemReduzida = { grande: new Blob(['grande rainha']), mini: new Blob(['mini rainha']), largura: 500, altura: 500 }
    t.reduzir.mockImplementationOnce(() => new Promise((resolve) => (abrir = () => resolve(pronta))))
    t.ana.conexao.mandarImagemNoChat('cena', 'a rainha', new Blob([png(500, 500, 'rainha')]))
    await vi.waitFor(() => expect(t.reduzir).toHaveBeenCalledTimes(2))
    t.ana.cai()
    abrir()
    await vi.waitFor(() => expect(t.doSalao()).toHaveLength(2))
    t.ana.volta()
    await vi.waitFor(() => expect(t.ana.estado().imagensDoChat?.envio?.phase).toBe('ok'))
    expect(t.doSalao().map((linha) => linha.text)).toEqual(['o rei', 'a rainha'])
    expect(t.bia.estado().chat?.cena.map((linha) => linha.text)).toEqual(['o rei', 'a rainha'])
    expect(t.reduzir).toHaveBeenCalledTimes(2)
    expect(t.arquivos.size).toBe(4)

    // O mestre apaga a da Ana: sai da tela dela e da Bia, e do disco.
    const [doRei] = t.doSalao()
    expect(t.bridge.masterChatDelete('m-salao', doRei.id)).toBe(true)
    await vi.waitFor(() => expect(t.arquivos.size).toBe(2))
    for (const pagina of [t.ana, t.bia]) expect(pagina.estado().chat?.cena.map((linha) => linha.text)).toEqual(['a rainha'])

    // Passou do teto, a mais antiga sai do disco: a da rainha.
    for (let i = 0; i < IMAGENS_GUARDADAS_MAX; i += 1) {
      const foto: ImagemReduzida = { grande: new Blob([`grande ${i}`]), mini: new Blob([`mini ${i}`]), largura: 10, altura: 10 }
      expect(await t.bridge.mandarImagemDoMestre(foto, '', {})).toBeNull()
    }
    await vi.waitFor(() => expect(t.uso.mock.calls.at(-1)?.[0].quantas).toBe(IMAGENS_GUARDADAS_MAX))
    await vi.waitFor(() => expect(t.arquivos.size).toBe(IMAGENS_GUARDADAS_MAX * 2))
    expect([...t.arquivos.values()]).not.toContain('grande rainha')
  })
})
