/**
 * VOLTAR UM QUADRO PARA COMO ESTAVA: o mestre apaga quase tudo, volta, e pode
 * voltar atrás de novo. O que a outra janela gravou não some, e sem poder
 * guardar o de agora nada muda. Disco e quadros inventados (o repositório é
 * público); o gravador, a fila e o disco do Prelúdio são os de verdade.
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { contarFormas, gravarQuadro, lerQuadro } from '../../lib/preparo/quadros'
import type { Quadro } from '../../lib/preparo/tipos'
import { guardarVersao } from '../../lib/preparo/versoesDoQuadro'
import { agendarGravacaoDeFora, usePreludio } from '../estado/preludio'
import { relerOQueMudou } from '../janela/relerOQueMudou'
import { chaveDaGravacaoDoQuadro, useQuadros } from './estadoDosQuadros'
import { criarGravadorDoQuadro } from './gravadorDoQuadro'
import { gravarOQuadroAberto, versoesParaEscolher, voltarOQuadro } from './voltarOQuadro'

/** O `<appData>` de mentira: caminho → texto. `recusa` = o disco não grava neste pedaço de caminho. */
const discoFalso = vi.hoisted(() => ({ textos: new Map<string, string>(), recusa: null as string | null }))

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata-inventado',
  join: async (...partes: string[]) => partes.join('/'),
}))

vi.mock('@tauri-apps/plugin-fs', async (original) => ({
  ...(await original<typeof import('@tauri-apps/plugin-fs')>()),
  exists: async (caminho: string) => [...discoFalso.textos.keys()].some((chave) => chave === caminho || chave.startsWith(`${caminho}/`)),
  mkdir: async () => undefined,
  readDir: async (caminho: string) => {
    const filhos = [...discoFalso.textos.keys()].filter((chave) => chave.startsWith(`${caminho}/`)).map((chave) => chave.slice(caminho.length + 1))
    return filhos.filter((nome) => !nome.includes('/')).map((name) => ({ name, isFile: true, isDirectory: false, isSymlink: false }))
  },
  readTextFile: async (caminho: string) => {
    const texto = discoFalso.textos.get(caminho)
    if (texto === undefined) throw new Error(`não existe: ${caminho}`)
    return texto
  },
  writeTextFile: async (caminho: string, texto: string) => {
    if (discoFalso.recusa !== null && caminho.includes(discoFalso.recusa)) throw new Error('disco inventado cheio')
    discoFalso.textos.set(caminho, texto)
  },
  rename: async (de: string, para: string) => {
    discoFalso.textos.set(para, discoFalso.textos.get(de) ?? '')
    discoFalso.textos.delete(de)
  },
  remove: async (caminho: string) => void discoFalso.textos.delete(caminho),
}))

const ID = 'quadro-inventado'
const ARQUIVO = `C:/appdata-inventado/preparo/quadros/${ID}.json`

/** Uma foto do tldraw com tantos cartões. */
function fotoCom(cartoes: number): unknown {
  const registros = Array.from({ length: cartoes }, (_, n) => ({ id: `shape:c${n}`, typeName: 'shape', type: 'character-card', props: { personagemId: `vb-${n}` } }))
  return { document: { store: Object.fromEntries(registros.map((registro) => [registro.id, registro])), schema: { schemaVersion: 2, sequences: {} } } }
}

async function noDisco(): Promise<Quadro> {
  const lido = await lerQuadro(ID)
  if (lido.estado !== 'ok') throw new Error(`o quadro devia estar no disco: ${lido.estado}`)
  return lido.valor
}

/** O quadro aberto na tela, com a gravação esperando o relógio como no editor. */
async function abrirNaTela() {
  const quadro = await noDisco()
  let foto = quadro.tldraw
  let nome = quadro.nome
  const gravador = criarGravadorDoQuadro({
    id: ID,
    quadro,
    noDisco: true,
    foto: () => foto,
    nome: () => nome,
    guardarVersao: (tldraw) => guardarVersao(ID, tldraw),
    gravarNoDisco: (novo) => gravarOQuadroAberto(ID, novo),
  })
  gravador.marcarAbertura()
  return (mudanca: { readonly cartoes?: number; readonly nome?: string }) => {
    if (mudanca.cartoes !== undefined) foto = fotoCom(mudanca.cartoes)
    if (mudanca.nome !== undefined) nome = mudanca.nome
    agendarGravacaoDeFora(chaveDaGravacaoDoQuadro(ID), async () => {
      await gravador.gravar()
    })
  }
}

const cartoesDasVersoes = async () => (await versoesParaEscolher(ID)).map(({ contagem }) => contagem?.cartoes)

beforeEach(async () => {
  window.localStorage.setItem('lb-preparo:neste-pc', '1')
  await usePreludio.getState().salvarPendentes()
  discoFalso.recusa = null
  discoFalso.textos.clear()
  await gravarQuadro(ID, { formato: 1, nome: 'Cerco inventado', sessaoId: 'vb-sessao-inventada', tldraw: fotoCom(20) })
})

it('de 20 cartões sobram 5: voltar traz os 20 com o nome e a sessão de agora, e os 5 ficam na lista para desistir', async () => {
  const mudar = await abrirNaTela()
  mudar({ cartoes: 6 })
  // A lista aberta logo depois de apagar já tem o quadro de antes, mesmo com a gravação esperando o relógio.
  const [antes] = await versoesParaEscolher(ID)
  expect(antes.contagem?.cartoes).toBe(20)

  mudar({ cartoes: 5, nome: 'Cerco na ponte inventada' })
  expect(await voltarOQuadro(ID, antes.arquivo)).toBeNull()
  let agora = await noDisco()
  expect(contarFormas(agora.tldraw).cartoes).toBe(20)
  expect(agora).toMatchObject({ nome: 'Cerco na ponte inventada', sessaoId: 'vb-sessao-inventada' })

  expect(await cartoesDasVersoes()).toEqual([5, 20])
  const [dosCinco] = await versoesParaEscolher(ID)
  expect(await voltarOQuadro(ID, dosCinco.arquivo)).toBeNull()
  agora = await noDisco()
  expect(contarFormas(agora.tldraw).cartoes).toBe(5)
  expect(await cartoesDasVersoes()).toEqual([20, 5])
})

it('o que a outra janela gravou vira versão antes de ser coberto; sem poder guardar, nada vai por cima', async () => {
  const mudar = await abrirNaTela()
  mudar({ cartoes: 21 })
  await usePreludio.getState().salvarPendentes()

  await gravarQuadro(ID, { ...(await noDisco()), tldraw: fotoCom(12) })
  await relerOQueMudou({ o: 'quadro', id: ID })
  const daOutra = discoFalso.textos.get(ARQUIVO)
  discoFalso.recusa = '/versoes/'
  mudar({ cartoes: 22 })
  expect(await usePreludio.getState().salvarPendentes()).toBe(false)
  expect(discoFalso.textos.get(ARQUIVO)).toBe(daOutra)

  discoFalso.recusa = null
  expect(await usePreludio.getState().salvarPendentes()).toBe(true)
  expect(contarFormas((await noDisco()).tldraw).cartoes).toBe(22)
  expect(await cartoesDasVersoes()).toEqual([12, 20])
})

it('se o quadro de agora não puder ser guardado, voltar não muda o disco; a Lixeira não leva as versões', async () => {
  const mudar = await abrirNaTela()
  mudar({ cartoes: 5 })
  const [antes] = await versoesParaEscolher(ID)
  const deAgora = discoFalso.textos.get(ARQUIVO)
  discoFalso.recusa = '/versoes/'
  expect(await voltarOQuadro(ID, antes.arquivo)).toContain('Não deu para guardar a versão deste quadro')
  expect(discoFalso.textos.get(ARQUIVO)).toBe(deAgora)

  discoFalso.recusa = null
  expect(await useQuadros.getState().porNaLixeira(ID, true)).toBeNull()
  expect(await useQuadros.getState().porNaLixeira(ID, false)).toBeNull()
  expect(await versoesParaEscolher(ID)).toEqual([antes])
})
