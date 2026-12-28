/**
 * AS VERSÕES DE UM QUADRO: uma por abertura em que o desenho mudou, as 10
 * últimas, em arquivos que a lista dos quadros não confunde com quadro e que a
 * cópia do Google Drive não leva. Com o gravador de verdade; o disco e os
 * quadros são inventados (o repositório é público).
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { criarGravadorDoQuadro } from '../../preludio/quadro/gravadorDoQuadro'
import { FEATURES } from '../features'
import { listarNoPreparo } from './disco'
import { contarFormas, gravarQuadro, lerQuadro } from './quadros'
import { VERSOES_POR_QUADRO, guardarVersao, lerVersao, listarVersoes } from './versoesDoQuadro'

/** O `<appData>` de mentira: caminho → texto. */
const discoFalso = vi.hoisted(() => new Map<string, string>())

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata-inventado',
  join: async (...partes: string[]) => partes.join('/'),
}))

vi.mock('@tauri-apps/plugin-fs', async (original) => ({
  ...(await original<typeof import('@tauri-apps/plugin-fs')>()),
  exists: async (caminho: string) => [...discoFalso.keys()].some((chave) => chave === caminho || chave.startsWith(`${caminho}/`)),
  mkdir: async () => undefined,
  readDir: async (caminho: string) => {
    const filhos = new Map<string, boolean>()
    for (const chave of discoFalso.keys()) {
      if (!chave.startsWith(`${caminho}/`)) continue
      const [nome, ...resto] = chave.slice(caminho.length + 1).split('/')
      filhos.set(nome, resto.length === 0)
    }
    return [...filhos].map(([name, isFile]) => ({ name, isFile, isDirectory: !isFile, isSymlink: false }))
  },
  readTextFile: async (caminho: string) => {
    const texto = discoFalso.get(caminho)
    if (texto === undefined) throw new Error(`não existe: ${caminho}`)
    return texto
  },
  writeTextFile: async (caminho: string, texto: string) => void discoFalso.set(caminho, texto),
  rename: async (de: string, para: string) => {
    discoFalso.set(para, discoFalso.get(de) ?? '')
    discoFalso.delete(de)
  },
  remove: async (caminho: string) => void discoFalso.delete(caminho),
}))

const LIGADO = { ...FEATURES, preparo: true }
const ID = 'quadro-inventado'

/** Uma foto do tldraw com tantos cartões. */
function fotoCom(cartoes: number): unknown {
  const registros = Array.from({ length: cartoes }, (_, n) => ({ id: `shape:c${n}`, typeName: 'shape', type: 'character-card', props: { personagemId: `vb-${n}` } }))
  return { document: { store: Object.fromEntries(registros.map((registro) => [registro.id, registro])), schema: { schemaVersion: 2, sequences: {} } } }
}

/** O mestre abre o quadro, muda o que quiser e o relógio grava duas vezes, como na tela. */
async function abrirEMudar(depois: { readonly cartoes?: number; readonly nome?: string }): Promise<void> {
  const lido = await lerQuadro(ID, LIGADO)
  if (lido.estado !== 'ok') throw new Error('o quadro devia abrir')
  const quadro = lido.valor
  let foto = quadro.tldraw
  let nome = quadro.nome
  const gravador = criarGravadorDoQuadro({
    id: ID,
    quadro,
    noDisco: true,
    foto: () => foto,
    nome: () => nome,
    guardarVersao: (tldraw) => guardarVersao(ID, tldraw, LIGADO),
    gravarNoDisco: (novo) => gravarQuadro(ID, novo, LIGADO),
  })
  gravador.marcarAbertura()
  if (depois.cartoes !== undefined) foto = fotoCom(depois.cartoes)
  if (depois.nome !== undefined) nome = depois.nome
  await gravador.gravar()
  await gravador.gravar()
}

async function cartoesDasVersoes(): Promise<number[]> {
  const versoes = await listarVersoes(ID, LIGADO)
  return Promise.all(versoes.map(async ({ arquivo }) => contarFormas((await lerVersao(ID, arquivo, LIGADO))?.tldraw).cartoes))
}

beforeEach(async () => {
  discoFalso.clear()
  await gravarQuadro(ID, { formato: 1, nome: 'Cerco inventado', tldraw: fotoCom(1) }, LIGADO)
})

it('doze aberturas com mudança deixam as 10 últimas versões, da mais nova para a mais velha, longe da lista de quadros e do Drive', async () => {
  for (let cartoes = 2; cartoes <= 13; cartoes += 1) await abrirEMudar({ cartoes })

  expect(VERSOES_POR_QUADRO).toBe(10)
  // Cada versão é como o quadro estava ao abrir, antes da mudança daquela vez.
  expect(await cartoesDasVersoes()).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3])
  const quandos = (await listarVersoes(ID, LIGADO)).map(({ quando }) => quando)
  expect(new Set(quandos).size).toBe(10)
  expect(quandos).toEqual([...quandos].sort((a, b) => b - a))

  expect(await listarNoPreparo('quadros', LIGADO)).toEqual([ID])
  const dasVersoes = [...discoFalso.keys()].filter((caminho) => caminho.includes('/versoes/'))
  expect(dasVersoes).toHaveLength(10)
  // O sufixo que a cópia do Google Drive e os pontos de volta deixam de fora.
  expect(dasVersoes.every((caminho) => caminho.endsWith('.anterior'))).toBe(true)
})

it('abrir sem mexer e só trocar o nome não guardam versão; o desenho que se repete ocupa um lugar só', async () => {
  await abrirEMudar({})
  await abrirEMudar({ nome: 'Cerco na ponte inventada' })
  expect(await listarVersoes(ID, LIGADO)).toEqual([])

  await abrirEMudar({ cartoes: 5 })
  await abrirEMudar({ cartoes: 1 })
  await abrirEMudar({ cartoes: 7 })
  // 1, 5 e de novo 1: a mesma versão sobe para o alto, em vez de aparecer duas vezes.
  expect(await cartoesDasVersoes()).toEqual([1, 5])
})

it('nome de arquivo que não é de versão não é lido', async () => {
  await abrirEMudar({ cartoes: 2 })
  expect(await lerVersao(ID, `../../quadros/${ID}.json`, LIGADO)).toBeNull()
  await expect(guardarVersao('../fora', fotoCom(3), LIGADO)).rejects.toThrow()
})
