// A LISTA DE ALAVANCAS, COPIAR E COLAR, "ACIONAR AGORA" E "MOVIDA POR" (automação dos acionáveis, fatia d2; plano
// docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md, seção 4 e o aceite da d2): só com cliques e teclas.
// (i) Livro › Cena › "Alavancas do mapa" mostra as 3 alavancas do mapa de teste com a frase de cada uma ("sem
//     ligação" na que não tem), e o filtro "Sem ligação" deixa só ela;
// (ii) "Copiar ligação" na Alavanca da roda e "Colar ligação" na Alavanca do canal dão a mesma frase, e UM Ctrl+Z
//     desfaz a colagem inteira;
// (iii) "Acionar agora" fecha a Grande Comporta na tela (a ficha dela diz Fechada) e o Ctrl+Z a abre de novo;
// (iv) a ficha da comporta diz "Movida por: Alavanca da roda", e o clique ali leva à alavanca.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Nenhum setState nem store
// escrita: a store só é LIDA no fim, para conferir a versão da comporta.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-lista-de-alavancas.spec.ts
// (com outro servidor de pé: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
// Print: LAB_PRINTS=<pasta> grava a lista e a ficha da comporta.
import { resolve } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Agua, AutomacaoDoAcionavel, MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Lista de alavancas'
const ID_CENA = 'scene_lista_alavancas'
const CHAVE_DO_MAPA = 'map_lista_alavancas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const LARGURA = 20 * GRADE
const ALTURA = 12 * GRADE
const PRINTS = process.env.LAB_PRINTS ?? ''

type Ponto = { x: number; y: number }

const RODA: Ponto = { x: 12 * GRADE + GRADE / 2, y: 6 * GRADE }
const CANAL: Ponto = { x: 5 * GRADE + GRADE / 2, y: 6 * GRADE }
const REGISTRO: Ponto = { x: 5 * GRADE + GRADE / 2, y: 9 * GRADE }
const COMPORTA: Ponto = { x: 16 * GRADE, y: 4 * GRADE }

const FRASE_DA_RODA = 'Ao puxar: fechar a Grande Comporta. Puxar de novo: abre.'
const FRASE_DO_REGISTRO = 'Ao girar: baixar o Canal do coletor. Girar de novo: sobe.'

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function ligacao(efeito: AutomacaoDoAcionavel['efeitos'][number]): AutomacaoDoAcionavel {
  return { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [efeito] }
}

function objeto(id: string, p: Ponto, mobilia: NonNullable<Prop['mobilia']>, playerLabel: string, automacao?: AutomacaoDoAcionavel): Prop {
  return { id, src: '', x: p.x, y: p.y, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia, playerLabel, ...(automacao === undefined ? {} : { automacao }) }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 12, GRADE)
  const canal: Agua = { id: 'canal', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, nome: 'Canal do coletor', pontos: [{ x: COMPORTA.x, y: 20 }, { x: COMPORTA.x, y: ALTURA - 20 }] }
  const comporta: Prop = { id: 'grande-comporta', src: '', x: COMPORTA.x, y: COMPORTA.y, width: 2 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta', playerLabel: 'Grande Comporta' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    aguas: [canal],
    props: [
      comporta,
      objeto('alavanca-da-roda', RODA, 'alavancaDeParede', 'Alavanca da roda', ligacao({ ligado: true, alvo: 'grande-comporta', tipo: 'comporta', valor: 'fechar' })),
      objeto('alavanca-do-canal', CANAL, 'alavancaDeChao', 'Alavanca do canal'),
      objeto('registro-da-descarga', REGISTRO, 'manivelaDeValvula', 'Registro da descarga', ligacao({ ligado: true, alvo: 'canal', tipo: 'nivel', valor: 'baixa' })),
    ],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_lista_alavancas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** O ponto do mundo na tela do mestre, conferido: o clique cai no canvas do editor, não num livro por cima dele. */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const tela = await mestre.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('.lb-editor__canvas canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x: Math.round(caixa.left + p.x * scale + x), y: Math.round(caixa.top + p.y * scale + y) }
  }, p)
  const noCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do canvas do editor (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

async function clicarNoMapa(mestre: Page, p: Ponto): Promise<void> {
  const t = await naTelaDoMestre(mestre, p)
  await mestre.mouse.click(t.x, t.y)
}

/** Lê (só lê) a versão da comporta na store do mestre. */
async function versaoDaComporta(mestre: Page): Promise<string | undefined> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    return mapas.useMapStore.getState().map.props.find((p) => p.id === 'grande-comporta')?.mobiliaVersao
  })
}

test('lista de alavancas, copiar e colar, acionar agora e movida por, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(150_000)
  mestre.setDefaultTimeout(15_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, 'LISTA1')
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(1_500)

  // (i) Livro › Cena › Alavancas do mapa: as 3, com a frase de cada uma.
  await abrirPaginaDoLivro(mestre, 'Cena')
  const cabecalho = mestre.getByRole('button', { name: /^Alavancas do mapa/ })
  await expect(cabecalho).toBeVisible()
  if ((await cabecalho.getAttribute('aria-expanded')) === 'false') await cabecalho.click()
  const lista = mestre.getByRole('list', { name: 'Alavancas do mapa' })
  await expect(lista.getByRole('listitem')).toHaveCount(3)
  await expect(lista.getByRole('listitem').filter({ hasText: 'Alavanca da roda' })).toContainText(FRASE_DA_RODA)
  await expect(lista.getByRole('listitem').filter({ hasText: 'Registro da descarga' })).toContainText(FRASE_DO_REGISTRO)
  await expect(lista.getByRole('listitem').filter({ hasText: 'Alavanca do canal' })).toContainText('sem ligação')
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'lista-de-alavancas.png'), clip: { x: 0, y: 0, width: 440, height: 800 } })
  // O filtro "Sem ligação" deixa só a do canal; "Todas" devolve as 3.
  await mestre.getByRole('radio', { name: 'Sem ligação' }).click()
  await expect(lista.getByRole('listitem')).toHaveCount(1)
  await expect(lista.getByRole('listitem')).toContainText('Alavanca do canal')
  await mestre.getByRole('radio', { name: 'Todas' }).click()
  await expect(lista.getByRole('listitem')).toHaveCount(3)

  // Um clique na linha leva o mapa até ela e abre a ficha dela.
  await lista.getByRole('button', { name: /Alavanca da roda/ }).click()
  const fraseDaFicha = mestre.locator('.lb-ao-acionar__frase')
  await expect(fraseDaFicha).toHaveText(FRASE_DA_RODA)

  // (ii) Copiar na roda, colar no canal: a mesma frase; UM Ctrl+Z tira a colagem inteira.
  await mestre.getByRole('button', { name: 'Copiar ligação' }).click()
  await clicarNoMapa(mestre, CANAL)
  await expect(fraseDaFicha).toHaveText('Ao puxar: nada ainda.')
  await mestre.getByRole('button', { name: 'Colar ligação' }).click()
  await expect(fraseDaFicha).toHaveText(FRASE_DA_RODA)
  await mestre.keyboard.press('Control+z')
  await expect(fraseDaFicha).toHaveText('Ao puxar: nada ainda.')

  // (iii) "Acionar agora" na roda fecha a comporta; a ficha diz o que fez.
  await clicarNoMapa(mestre, RODA)
  await expect(fraseDaFicha).toHaveText(FRASE_DA_RODA)
  await mestre.getByRole('button', { name: 'Acionar agora' }).click()
  await expect(mestre.getByRole('status').filter({ hasText: 'Fechou a Grande Comporta' })).toBeVisible()

  // A comporta na tela: a ficha dela diz Fechada, e "Movida por: Alavanca da roda" (iv).
  await clicarNoMapa(mestre, COMPORTA)
  const fechada = mestre.getByRole('radio', { name: 'Fechada' })
  await expect(fechada).toHaveAttribute('aria-checked', 'true')
  const movidaPor = mestre.locator('.lb-movida-por')
  await expect(movidaPor).toContainText('Movida por: Alavanca da roda')
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'comporta-movida-por.png'), clip: { x: 0, y: 0, width: 440, height: 800 } })

  // O Ctrl+Z desfaz o "Acionar agora": a comporta volta a Aberta, na tela e na store.
  await mestre.keyboard.press('Control+z')
  await expect(mestre.getByRole('radio', { name: 'Aberta' })).toHaveAttribute('aria-checked', 'true')
  expect(await versaoDaComporta(mestre)).toBe('aberta')

  // (iv) O clique em "Movida por" leva à alavanca.
  await movidaPor.getByRole('button', { name: 'Alavanca da roda' }).click()
  await expect(fraseDaFicha).toHaveText(FRASE_DA_RODA)
})
