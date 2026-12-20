// O SOM DO AVISO (automação dos acionáveis): no Livro › Cena › Alavancas do mapa › a alavanca › Ao acionar, o efeito
// Avisar deixa o mestre escolher o som da biblioteca, só com cliques:
// (i) o campo "Som" está ligado e começa em "Sem som" (o estado vazio, não erro);
// (ii) a escolha traz os sons da biblioteca pelo nome; escolher "Sino da torre" grava o id dele no efeito e mostra "Ouvir";
// (iii) um Ctrl+Z volta a "Sem som".
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts), com a biblioteca global da
// aba Sons no disco falso. Nenhum setState nem store escrita: a store só é LIDA, para conferir o id gravado.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-som-do-aviso.spec.ts
// (com outro servidor de pé: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
// Print: LAB_PRINTS=<pasta> grava a ficha com o som escolhido.
import { resolve } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { bibliotecaDeSonsVazia, comEfeitoNovo, serializarBiblioteca } from '../src/lib/sons/biblioteca'
import type { MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Som do aviso'
const ID_CENA = 'scene_som_do_aviso'
const CHAVE_DO_MAPA = 'map_som_do_aviso'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const LARGURA = 14 * GRADE
const ALTURA = 10 * GRADE
const PRINTS = process.env.LAB_PRINTS ?? ''
const ID_DO_SINO = 'som_sino'

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const sino: Prop = {
    id: 'alavanca-do-sino',
    src: '',
    x: 7 * GRADE,
    y: 5 * GRADE,
    width: GRADE,
    height: GRADE,
    rotation: 0,
    linkedMapPath: null,
    mobilia: 'alavancaDeParede',
    playerLabel: 'Alavanca do sino',
    automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'O sino badala lá em cima.' }] },
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    props: [sino],
  }
}

/** A biblioteca global da aba Sons com dois sons: o sino (o escolhido) e um passo, numa categoria. */
function biblioteca(): string {
  const comSino = comEfeitoNovo(bibliotecaDeSonsVazia(), { nome: 'Sino da torre', fonte: { tipo: 'arquivo', ref: `midia:${'d'.repeat(64)}.wav`, bytes: 2_000 }, loop: false }, ID_DO_SINO)
  const comPasso = comSino === null ? null : comEfeitoNovo(comSino.biblioteca, { nome: 'Passos no corredor', fonte: { tipo: 'arquivo', ref: `midia:${'e'.repeat(64)}.wav`, bytes: 2_000 }, loop: false }, 'som_passos')
  if (comPasso === null) throw new Error('a biblioteca de sons não montou')
  return serializarBiblioteca(comPasso.biblioteca)
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_som_do_aviso', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/sons/sons.json': biblioteca() }
}

/** Lê (só lê) o som gravado no efeito Avisar da alavanca. */
async function somGravado(mestre: Page): Promise<string | null> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const efeito = mapas.useMapStore.getState().map.props.find((p) => p.id === 'alavanca-do-sino')?.automacao?.efeitos[0]
    return efeito?.tipo === 'avisar' ? (efeito.som ?? null) : 'sem o efeito'
  })
}

test('o som do aviso: escolher da biblioteca, ouvir e desfazer, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(150_000)
  mestre.setDefaultTimeout(15_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, 'SINO01')
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(1_500)

  // Livro › Cena › Alavancas do mapa › a alavanca: a ficha "Ao acionar" com o Avisar.
  await abrirPaginaDoLivro(mestre, 'Cena')
  const cabecalho = mestre.getByRole('button', { name: /^Alavancas do mapa/ })
  if ((await cabecalho.getAttribute('aria-expanded')) === 'false') await cabecalho.click()
  await mestre.getByRole('list', { name: 'Alavancas do mapa' }).getByRole('button', { name: /Alavanca do sino/ }).click()
  const secao = mestre.locator('.lb-ao-acionar')
  await expect(secao.locator('.lb-ao-acionar__frase')).toContainText('O sino badala lá em cima.')

  // (i) O campo "Som" ligado, em "Sem som".
  const som = secao.getByRole('combobox', { name: 'Som', exact: true })
  await expect(som).toBeEnabled()
  await expect(som).toHaveValue('')
  await expect(som.locator('option:checked')).toHaveText('Sem som')

  // (ii) Os sons da biblioteca pelo nome; o escolhido vai ao efeito e aparece o "Ouvir".
  await expect(som.locator('option', { hasText: 'Passos no corredor' })).toHaveCount(1)
  await som.selectOption({ label: 'Sino da torre' })
  await expect(som).toHaveValue(ID_DO_SINO)
  await expect(secao.getByRole('button', { name: 'Ouvir' })).toBeVisible()
  expect(await somGravado(mestre)).toBe(ID_DO_SINO)
  if (PRINTS !== '') {
    await som.scrollIntoViewIfNeeded()
    await mestre.screenshot({ path: resolve(PRINTS, 'som-do-aviso.png'), clip: { x: 0, y: 0, width: 440, height: 800 } })
  }

  // (iii) Um Ctrl+Z volta a "Sem som" (o Tab tira o foco da escolha, onde o Ctrl+Z é do próprio campo).
  await mestre.keyboard.press('Tab')
  await mestre.keyboard.press('Control+z')
  await expect(som).toHaveValue('')
  expect(await somGravado(mestre)).toBeNull()
})
