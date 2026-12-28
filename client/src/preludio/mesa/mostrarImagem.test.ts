/**
 * MOSTRAR UMA IMAGEM DO QUADRO, do arquivo do quadro até a tela de quem joga: a foto é lida, o pedido vai e volta pelo fio da
 * janela do Prelúdio, a mesa manda, e as páginas de verdade recebem. De mentira, só a pasta da mídia, o canvas e o disco. O
 * que não podia sair se procura no JSON de TUDO o que cada conexão recebeu. Dados inventados (o repositório é público).
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useImagemAosJogadoresNoApp } from '../../doApp/useImagemAosJogadoresNoApp'
import { criarGuardaDasImagens, type DiscoDasImagens } from '../../lib/imagem/guardaDasImagensDoChat'
import type { ImagemReduzida } from '../../lib/imagem/oficinaDaImagemDoChat'
import { createEmptyMap } from '../../lib/mapFactory'
import { lerFoto } from '../../lib/preparo/leituraDoQuadro'
import type { HostScene, HostWorld } from '../../net/hostSession'
import { ponteComPaginas } from '../../player/conexao/ponteComPaginas.fixture'
import type { RecorteDaImagem } from '../../regras/imagemDoChat'
import { useImagemAosJogadores, type ParaQuemVaiAImagem } from '../../stores/imagemAosJogadoresStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import type { Token } from '../../types/map'
import { lerPedidoDoPreludio, pedidoDoPreludio } from '../janela/protocolo'
import { mostrarImagemNaMesa } from './mostrarImagem'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const SESSAO = '00000000-0000-4000-8000-00000000000a'
const midiaDe = (letra: string) => `midia/${letra.repeat(64)}.png`
const [CORTADA, INTEIRA, SUMIDA] = [midiaDe('a'), midiaDe('b'), midiaDe('c')]

const oficina = vi.hoisted((): { cortes: unknown[] } => ({ cortes: [] }))
vi.mock('../../lib/imagem/oficinaDaImagemDoChat', async (original) => ({
  ...(await original<typeof import('../../lib/imagem/oficinaDaImagemDoChat')>()),
  reduzirImagemDoChat: async (fonte: Blob, recorte?: RecorteDaImagem): Promise<ImagemReduzida> => {
    oficina.cortes.push(recorte)
    const qual = `${await fonte.text()} ${oficina.cortes.length}`
    return { grande: new Blob([`grande ${qual}`]), mini: new Blob([`mini ${qual}`]), largura: 800, altura: 600 }
  },
}))
vi.mock('../midia', () => ({ prepararMidia: async () => 'raiz', urlDaMidia: (_raiz: string, midia: string) => `http://pasta/${midia}`, useRaizDaMidia: () => 'raiz' }))

// ─── O quadro, com iscas em tudo o que é só do mestre ────────────────────────

const forma = (id: string, type: string, x: number, props: Record<string, unknown>) => ({ id: `shape:${id}`, typeName: 'shape', type, x, y: 10, rotation: 0, parentId: 'shape:moldura', props })
const arquivo = (id: string, midia: string) => ({ id: `asset:${id}`, typeName: 'asset', type: 'image', props: { name: `ISCA-NOME-${id}.png`, src: `cofre/ISCA-CAMINHO/${id}.png` }, meta: { midia, rel: `ISCA-PASTA/${id}.png` } })
const imagem = (id: string, x: number, crop: unknown) => forma(id, 'image', x, { w: 200, h: 100, assetId: `asset:${id}`, crop, altText: 'ISCA-ALT' })
const registros = [
  { ...forma('moldura', 'frame', 0, { name: 'ISCA-MOLDURA', w: 900, h: 400 }), parentId: 'page:um' },
  forma('nota', 'note', 700, { text: 'ISCA-NOTA' }),
  imagem('cortada', 0, { topLeft: { x: 0.25, y: 0 }, bottomRight: { x: 0.75, y: 0.5 } }),
  imagem('inteira', 220, null),
  imagem('sumida', 440, null),
  arquivo('cortada', CORTADA),
  arquivo('inteira', INTEIRA),
  arquivo('sumida', SUMIDA),
]
const FOTO = { document: { store: Object.fromEntries(registros.map((um) => [um.id, um])) } }

// ─── A mesa ──────────────────────────────────────────────────────────────────

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y: 100, size: 1, image: null })
const cena: HostScene = { sceneId: 's-salao', name: 'Salão', map: { ...createEmptyMap('m-salao', 'Salão', 30, 10, 50), tokens: [ficha('lanterna', 100), ficha('tocha', 150)] } }
const MUNDO: HostWorld = { open: cena, background: [] }

function discoDeMemoria(): DiscoDasImagens {
  let lista: string | null = null
  let gravadas = 0
  const id = (n: number) => `${n.toString(16).padStart(64, '0')}.png`
  return {
    gravar: async () => `midia:${id((gravadas += 1))}`,
    conferir: async () => ({ id: id(gravadas + 1), existe: false }),
    apagar: async () => undefined,
    lerLista: async () => lista,
    gravarLista: async (texto) => {
      lista = texto
    },
  }
}

async function mesa() {
  const ponte = await ponteComPaginas(() => MUNDO, {
    imagensDoChat: { ...criarGuardaDasImagens(discoDeMemoria(), () => 'mesa-1', () => undefined), reduzir: () => Promise.reject(new Error('não é por aqui')), jogadoresPodem: () => true, aoMudarAChave: () => () => undefined },
  })
  const entra = async (nome: string, token: string) => {
    const pagina = ponte.pagina(nome)
    pagina.abre()
    await vi.waitFor(() => expect(pagina.estado().playerId).toBeDefined())
    ponte.bridge.assignToken(pagina.estado().playerId ?? '', token)
    await vi.waitFor(() => expect(pagina.estado().status).toBe('playing'))
    return pagina
  }
  const [ana, bia] = [await entra('Ana', 'lanterna'), await entra('Bia', 'tocha')]
  usePreludioNaMesa.setState({ sala: true })
  // A ligação do App de verdade, sem a tela dele.
  const raiz = createRoot(document.createElement('div'))
  const App = () => {
    useImagemAosJogadoresNoApp({ current: ponte.bridge }, ponte.bridge.players())
    return null
  }
  const contarQuemEsta = () => act(() => raiz.render(createElement(App)))
  contarQuemEsta()
  desmontar = () => act(() => raiz.unmount())
  return { ...ponte, ana, bia, contarQuemEsta, so: (pagina: typeof ana): ParaQuemVaiAImagem => ({ so: pagina.estado().playerId ?? '' }) }
}

let desmontar: () => void = () => undefined
beforeEach(() => {
  oficina.cortes = []
  vi.stubGlobal('fetch', async (url: string) => (url.endsWith(SUMIDA) ? new Response(null, { status: 404 }) : new Response(url.slice(-10))))
})
afterEach(() => {
  desmontar()
  usePreludioNaMesa.setState({ sala: false })
  vi.unstubAllGlobals()
})

/** O clique do mestre no painel: o que a leitura do quadro sabe da imagem vai pelo fio, e a mesa a mostra. */
async function mostrar(qual: string, para: ParaQuemVaiAImagem): Promise<string | null> {
  const lida = lerFoto(FOTO).imagens.find(({ formaId }) => formaId === `shape:${qual}`)
  if (lida === undefined || lida.midia === null) throw new Error('a leitura não achou a imagem')
  const { midia, recorte } = lida
  const noFio: unknown = JSON.parse(JSON.stringify(pedidoDoPreludio(SESSAO, { tipo: 'mostrar-imagem', pedido: 1, imagem: { midia, ...(recorte === undefined ? {} : { recorte }), para } })))
  const pedido = lerPedidoDoPreludio(noFio, SESSAO)
  if (pedido?.tipo !== 'mostrar-imagem') throw new Error('o fio recusou o pedido')
  return mostrarImagemNaMesa(pedido.imagem)
}

it('a imagem vai a quem o mestre escolheu, abre na hora, fica no chat, e nada mais do quadro sai', async () => {
  const t = await mesa()

  // A todos: as duas a recebem na fila de abrir e no chat, cortada como no quadro.
  expect(await mostrar('cortada', 'todos')).toBeNull()
  expect(oficina.cortes).toEqual([{ x: 0.25, y: 0, largura: 0.5, altura: 0.5 }])
  const naConversa = t.ana.estado().chat?.global.at(-1)?.imagem
  expect(naConversa).toMatchObject({ largura: 800, altura: 600, semLegenda: true })
  for (const uma of [t.ana, t.bia]) {
    expect(uma.estado().imagensMostradas).toMatchObject([{ de: 'Mestre', imagem: naConversa }])
    expect(uma.estado().chat?.global.at(-1)?.imagem).toEqual(naConversa)
  }

  // Só à Ana: a Bia não recebe nada, nem o sinal de que houve envio.
  t.esquecerEnviadas()
  expect(await mostrar('inteira', t.so(t.ana))).toBeNull()
  expect(oficina.cortes.at(-1)).toBeUndefined()
  expect(t.ana.estado().imagensMostradas).toHaveLength(2)
  expect(t.ana.estado().sussurros?.at(-1)?.imagem).toMatchObject({ largura: 800 })
  expect(t.tudoPara(t.ana.clientId())).toContain('"abrir":true')
  expect(t.tudoPara(t.bia.clientId())).toBe('')

  // "Volto já": a página da Bia guarda sem abrir, e o painel do mestre já a conta como fora da mesa.
  t.bia.conexao.setAway(true)
  t.contarQuemEsta()
  expect(useImagemAosJogadores.getState().jogadores.map(({ nome, agora }) => [nome, agora])).toEqual([['Ana', true], ['Bia', false]])
  expect(await mostrar('inteira', t.so(t.bia))).toBeNull()
  expect(t.bia.estado().sussurros).toHaveLength(1)
  expect(t.bia.estado().imagensMostradas).toHaveLength(1)

  // Fora do ar: a imagem espera no chat dela. Quem volta relê tudo, e nada pula na tela.
  t.ana.cai()
  expect(await mostrar('inteira', t.so(t.ana))).toBeNull()
  t.ana.volta()
  await vi.waitFor(() => expect(t.ana.estado().sussurros).toHaveLength(2))
  expect(t.ana.estado().chat?.global.at(-1)?.imagem).toEqual(naConversa)
  expect(t.ana.estado().imagensMostradas ?? []).toEqual([])
  const naVolta = t.tudoPara(t.ana.clientId())
  expect(naVolta).toContain('"imagem"')
  expect(naVolta).not.toContain('"abrir"')

  // O nome do arquivo, o caminho, a nota e a moldura são do mestre; o endereço na pasta do Prelúdio também.
  for (const conexao of ['c-Ana-1', 'c-Ana-2', 'c-Bia-1']) expect(t.tudoPara(conexao)).not.toMatch(/ISCA|midia\/|cofre/)
})

it('arquivo apagado, jogador que saiu e mesa fechada: o motivo aparece, e nada sai', async () => {
  const t = await mesa()
  t.esquecerEnviadas()
  expect(await mostrar('sumida', 'todos')).toBe('Esta imagem não está mais na pasta do Prelúdio. Nada foi mandado.')
  expect(await mostrar('inteira', { so: 'quem-saiu' })).toBe('Esse jogador não está mais na mesa. Nada foi mandado.')
  usePreludioNaMesa.setState({ sala: false })
  expect(await mostrar('inteira', 'todos')).toBe('A mesa está fechada: abra a mesa online para mostrar.')
  expect(oficina.cortes).toEqual([])
  expect(t.tudoPara(t.ana.clientId()) + t.tudoPara(t.bia.clientId())).toBe('')
  // O corte torto não vira a imagem inteira: o pedido é recusado.
  const torto = { ...pedidoDoPreludio(SESSAO, { tipo: 'mostrar-imagem', pedido: 2, imagem: { midia: INTEIRA, para: 'todos' } }), imagem: { midia: INTEIRA, para: 'todos', recorte: { x: 0.9, y: 0, largura: 0.5, altura: 1 } } }
  expect(lerPedidoDoPreludio(torto, SESSAO)).toBeNull()
})
