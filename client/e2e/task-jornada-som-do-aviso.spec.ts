// O SOM DO AVISO (automação dos acionáveis): no Livro › Cena › Alavancas do mapa › a alavanca › Ao acionar, o efeito
// Avisar deixa o mestre escolher o som da biblioteca, só com cliques:
// (i) o campo "Som" está ligado e começa em "Sem som" (o estado vazio, não erro);
// (ii) a escolha traz os sons da biblioteca pelo nome; escolher "Sino da torre" grava o id dele no efeito e mostra "Ouvir";
// (iii) um Ctrl+Z volta a "Sem som".
// O segundo teste puxa a borda da página do livro a 262 (o padrão), 300, 360 e 460 px e confere que a lista "Ao acionar"
// cabe: nenhuma palavra da linha do evento quebra no meio (a frase descia letra por letra), nenhum campo corta o próprio
// texto nem passa da lista, a página não ganha rolagem de lado, e o "Ouvir" fica ao lado da escolha do som ou embaixo
// dela, alinhado. Print: LAB_PRINTS=<pasta> grava um por largura.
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
import type { EfeitoDaAutomacao, MapData, Prop, Wall } from '../src/types/map'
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

/** O Avisar da alavanca, como o mestre o deixou (sem som). */
const AVISO: EfeitoDaAutomacao = { ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'O sino badala lá em cima.' }

function mapa(efeitos: EfeitoDaAutomacao[] = [AVISO]): MapData {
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
    automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos },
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

function disco(efeitos?: EfeitoDaAutomacao[]): Record<string, string> {
  const aventura = { version: 1, id: 'adv_som_do_aviso', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa(efeitos)), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/sons/sons.json': biblioteca() }
}

/** Abre Livro › Cena › Alavancas do mapa › a alavanca: a seção "Ao acionar" da ficha. */
async function abrirAoAcionar(mestre: Page) {
  await abrirPaginaDoLivro(mestre, 'Cena')
  const cabecalho = mestre.getByRole('button', { name: /^Alavancas do mapa/ })
  if ((await cabecalho.getAttribute('aria-expanded')) === 'false') await cabecalho.click()
  await mestre.getByRole('list', { name: 'Alavancas do mapa' }).getByRole('button', { name: /Alavanca do sino/ }).click()
  const secao = mestre.locator('.lb-ao-acionar')
  await expect(secao.locator('.lb-ao-acionar__frase')).toContainText('O sino badala lá em cima.')
  return secao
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

/** O relógio que soma tempo: a linha com o número de − e + ao lado, a mais apertada da lista. */
const RELOGIO: EfeitoDaAutomacao = { ligado: true, tipo: 'relogio', alvo: 'relogio_da_torre', valor: 'somar', segundos: 300 }

/** As larguras da página do livro do mestre: o padrão (262) e as que o mestre puxa. */
const LARGURAS = [262, 300, 360, 460] as const

/** Puxa a borda da página do livro do mestre (o puxador à direita dela) até a largura pedida. */
async function puxarPaginaAte(mestre: Page, largura: number): Promise<void> {
  const borda = mestre.getByRole('separator', { name: 'Largura da página do livro do mestre' })
  const agora = Number(await borda.getAttribute('aria-valuenow'))
  if (agora !== largura) {
    const caixa = await borda.boundingBox()
    if (caixa === null) throw new Error('a borda da página não está à vista')
    const x = caixa.x + caixa.width / 2
    const y = caixa.y + Math.min(caixa.height / 2, 200)
    await mestre.mouse.move(x, y)
    await mestre.mouse.down()
    await mestre.mouse.move(x + largura - agora, y, { steps: 6 })
    await mestre.mouse.up()
  }
  await expect(borda).toHaveAttribute('aria-valuenow', String(largura))
}

interface MedidaDaLista {
  /** Palavras da linha do evento que começam numa linha e acabam noutra (a frase "letra por letra"). */
  palavrasQuebradas: string[]
  /** Caixas cujo conteúdo passa da própria largura (o rótulo do "Para quem" cortado e por cima do vizinho). */
  cortados: string[]
  /** Caixas que saem da borda da lista. */
  passaDaLista: string[]
  /** Caixas da lista até o livro que ganharam rolagem (ou corte) de lado. */
  rolagemDeLado: string[]
  /** Onde o "Ouvir" ficou em relação à escolha do som. */
  ouvir: 'ao lado' | 'embaixo, alinhado' | 'solto' | 'sem'
}

/** Mede (só lê) a lista "Ao acionar" como está na tela. */
async function medirALista(mestre: Page): Promise<MedidaDaLista> {
  return mestre.evaluate(() => {
    const lista = document.querySelector('.lb-ao-acionar__lista')
    if (!(lista instanceof HTMLElement)) throw new Error('a lista "Ao acionar" não está na tela')
    const nome = (el: Element) => `${el.tagName.toLowerCase()}.${Array.from(el.classList).join('.')} "${(el.textContent ?? '').trim().slice(0, 24)}"`
    const palavrasQuebradas: string[] = []
    for (const texto of Array.from(lista.querySelectorAll('.lb-ao-acionar__texto'))) {
      const andar = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT)
      for (let no = andar.nextNode(); no !== null; no = andar.nextNode()) {
        for (const achada of Array.from((no.textContent ?? '').matchAll(/\S+/g))) {
          const inicio = achada.index ?? 0
          const pedaco = document.createRange()
          pedaco.setStart(no, inicio)
          pedaco.setEnd(no, inicio + achada[0].length)
          const linhas = new Set(Array.from(pedaco.getClientRects()).map((r) => Math.round(r.top)))
          if (linhas.size > 1) palavrasQuebradas.push(achada[0])
        }
      }
    }
    const borda = lista.getBoundingClientRect()
    const cortados: string[] = []
    const passaDaLista: string[] = []
    for (const el of Array.from(lista.querySelectorAll('*'))) {
      if (!(el instanceof HTMLElement) || el.getClientRects().length === 0) continue
      // A dica que vira balão (`lb-field__hint[data-dica]`) sai do fluxo e fica escondida até pairar: não é da lista.
      const estilo = getComputedStyle(el)
      if (estilo.position === 'fixed' || estilo.visibility === 'hidden') continue
      const caixa = el.getBoundingClientRect()
      if (caixa.left < borda.left - 1 || caixa.right > borda.right + 1) passaDaLista.push(nome(el))
      // O campo de digitar rola o texto por dentro (é dele); inline não tem largura própria.
      const deDigitar = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement
      if (!deDigitar && estilo.display !== 'inline' && el.scrollWidth > el.clientWidth + 1) cortados.push(nome(el))
    }
    const rolagemDeLado: string[] = []
    const livro = lista.closest('[role="complementary"]')
    for (let el: HTMLElement | null = lista; el !== null; el = el.parentElement) {
      const estilo = getComputedStyle(el)
      if (estilo.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) rolagemDeLado.push(nome(el))
      if (el === livro) break
    }
    const escolha = lista.querySelector('.lb-ao-acionar__som select')
    const ouvir = Array.from(lista.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Ouvir')
    let onde: MedidaDaLista['ouvir'] = 'sem'
    if (escolha !== null && ouvir !== undefined) {
      const a = escolha.getBoundingClientRect()
      const b = ouvir.getBoundingClientRect()
      if (Math.abs(a.top - b.top) < 4 && b.left >= a.right) onde = 'ao lado'
      else if (b.top >= a.bottom - 1 && Math.abs(b.left - a.left) < 2) onde = 'embaixo, alinhado'
      else onde = 'solto'
    }
    return { palavrasQuebradas, cortados, passaDaLista, rolagemDeLado, ouvir: onde }
  })
}

test('a lista "Ao acionar" cabe na página do livro em 262, 300, 360 e 460 px', async ({ page: mestre }) => {
  test.setTimeout(150_000)
  mestre.setDefaultTimeout(15_000)
  // O servidor de teste frio leva mais que 15 s para servir a primeira página.
  mestre.setDefaultNavigationTimeout(60_000)
  // Larga o bastante para a página chegar a 460 px (o teto depende da janela).
  await mestre.setViewportSize({ width: 1440, height: 900 })
  await abrirAventuraDeMentira(mestre, disco([{ ...AVISO, som: ID_DO_SINO }, RELOGIO]), AVENTURA, 'SINO02')
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(1_500)
  const secao = await abrirAoAcionar(mestre)
  // O "⋯" do relógio aberto: o raro (Depois de, Uma vez só, Tirar) também tem de caber.
  await secao.locator('.lb-ao-acionar__efeito').nth(1).locator('.lb-ao-acionar__lado button[aria-expanded]').click()
  await expect(secao.getByRole('button', { name: 'Ouvir' })).toBeVisible()

  for (const largura of LARGURAS) {
    await puxarPaginaAte(mestre, largura)
    await mestre.waitForTimeout(200)
    const medida = await medirALista(mestre)
    expect.soft(medida.palavrasQuebradas, `${largura} px: palavra quebrada no meio`).toEqual([])
    expect.soft(medida.cortados, `${largura} px: campo cortado`).toEqual([])
    expect.soft(medida.passaDaLista, `${largura} px: passa da lista`).toEqual([])
    expect.soft(medida.rolagemDeLado, `${largura} px: rolagem de lado`).toEqual([])
    expect.soft(medida.ouvir, `${largura} px: o Ouvir`).toBe('ao lado')
    if (PRINTS !== '') {
      await secao.locator('.lb-ao-acionar__lista').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      const livro = await mestre.getByRole('complementary', { name: 'Livro do mestre' }).boundingBox()
      const ate = Math.ceil((livro?.x ?? 0) + (livro?.width ?? 440) + 24)
      await mestre.screenshot({ path: resolve(PRINTS, `ao-acionar-${largura}px.png`), clip: { x: 0, y: 0, width: ate, height: 900 } })
    }
  }
})
