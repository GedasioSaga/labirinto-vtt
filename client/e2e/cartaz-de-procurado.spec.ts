// JORNADA SÓ POR CLIQUES DO CARTAZ DE PROCURADO (pedido do dono de 14/12/2026, PEDIDOS.md "Ideias novas aceitas", item 6:
// "fácil de fazer, só colocar o valor, a imagem e mudar a cor"; plano docs/planos/mecanicas-novas/PLANO.md §4). O mestre
// abre Documentos → "Novo cartaz", escolhe a imagem, digita o valor e troca a cor (só isso: o nome é opcional e o resto
// fica em "Mais opções", fechado) e dá a todos; a jogadora abre o cartaz pela lista e vê o retrato, o valor com ponto e a
// cor do papel.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto. Escolher a imagem é o `setInputFiles` no campo de arquivo (o gesto de escolher
// um arquivo). A rota `/media/` serve a imagem do teste nas duas telas: no navegador não há a sala do Rust que a serve.
// No mestre, o Tauri de mentira devolve o caminho cru do disco no `convertFileSrc`; o script de abertura abaixo o troca
// pela mesma rota `/media/`, para a prévia do mestre mostrar o retrato no print. Nenhum setState, evaluate, dispatchEvent
// nem store: clique, tecla e texto.
//
// COMO RODAR (o Chromium do Playwright da máquina):
//   LAB_NAVEGADOR=<chromium-1243/chrome-win64/chrome.exe> npx playwright test e2e/cartaz-de-procurado.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { livroDoMestre } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CARTZ1'
const JOGADORA = 'Tati'
const FICHA = 'Corvo'
const AVENTURA = 'TESTE-CLAUDE Cartaz de procurado'
const ID_CENA = 'scene_cartaz'
const CHAVE_DO_MAPA = 'map_cartaz'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
/** Sem nome, o documento se chama assim (o título segue o nome do cartaz). */
const TITULO = 'Cartaz de procurado'
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PROVAS = '../docs/design/mecanicas/cartaz'
/** Uma imagem que já mora no repositório, para o retrato ter o que mostrar. */
const IMAGEM = 'e2e/task-camadas-golden.spec.ts-snapshots/editor-casa-win32.png'
/** A cor "Pardo" das 6 prontas (`documentos/cartaz/cartaz.ts`), como o navegador a devolve. */
const PARDO = 'rgb(194, 159, 116)'

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, 50)
  const corvo: Token = { id: 'tok-corvo', characterId: 'p-corvo', name: FICHA, x: 225, y: 225, size: 1, image: null, color: '#3cff00' }
  return { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 400, cy: 250, w: 780, h: 480 }, op: 'add', modifiers: {} }], tokens: [corvo] }
}

function disco(): Record<string, string> {
  const personagens = [
    {
      id: 'p-corvo',
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      mochila: [],
    },
  ]
  const aventura = { version: 1, id: 'adv_cartaz', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  // A biblioteca de documentos começa vazia (sem o arquivo): o "Novo cartaz" é o primeiro.
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** No navegador não há a sala que serve `/media/<id>`: a rota devolve a imagem do teste. */
async function servirAMidia(page: Page): Promise<void> {
  await page.route('**/media/**', (rota) => rota.fulfill({ path: IMAGEM, contentType: 'image/png' }))
}

/**
 * O `convertFileSrc` do Tauri de mentira devolve o caminho do disco, que o navegador não abre. Antes da página, este
 * script prende a troca do `__TAURI_INTERNALS__` e põe no lugar o caminho `/media/<arquivo>`, que `servirAMidia` serve.
 */
async function midiaDoMestrePelaRota(mestre: Page): Promise<void> {
  await mestre.addInitScript(() => {
    let atual: unknown
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      get: () => atual,
      set: (valor: unknown) => {
        if (typeof valor === 'object' && valor !== null) {
          Reflect.set(valor, 'convertFileSrc', (caminho: string) => `/media/${String(caminho).split('/').pop() ?? ''}`)
        }
        atual = valor
      },
    })
  })
}

/** O retrato carregou de verdade (não é a imagem quebrada). */
async function retratoCarregado(cartaz: Locator): Promise<void> {
  const retrato = cartaz.getByRole('img', { name: 'Retrato do procurado' })
  await expect(retrato).toHaveJSProperty('complete', true, { timeout: ESPERA })
  await expect(retrato, 'o retrato deveria ter carregado (a imagem quebrada tem largura 0)').not.toHaveJSProperty('naturalWidth', 0)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre faz um cartaz só com imagem, valor e cor e dá a todos; a jogadora o vê', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await servirAMidia(mestre)
  await midiaDoMestrePelaRota(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: true })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-tati', nome: JOGADORA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await servirAMidia(jogadora)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(JOGADORA)
  await mestreAtribui(mestre, JOGADORA, FICHA)

  // 1. Documentos → "Novo cartaz": a 1ª tela tem a imagem, o valor, a cor e o nome opcional; o resto está fechado.
  await livroDoMestre(mestre).getByRole('tab', { name: /DOCS/ }).click()
  await mestre.getByRole('button', { name: 'Novo cartaz' }).click()
  const secao = mestre.getByRole('region', { name: /^Cartaz/ })
  await expect(secao, 'o "Novo cartaz" deveria abrir a ficha do cartaz').toBeVisible({ timeout: ESPERA })
  await expect(secao.getByRole('switch', { name: 'Rodapé' }), '"Mais opções" começa fechado').toBeHidden()
  await expect(mestre.getByRole('textbox', { name: /Texto da página/ }), 'o cartaz não tem páginas de texto').toHaveCount(0)

  // 2. A imagem (o campo de arquivo atrás do "Escolher a imagem"), o valor e a cor.
  await expect(secao.getByRole('button', { name: 'Escolher a imagem' })).toBeVisible()
  await secao.locator('input[type="file"]').setInputFiles(IMAGEM)
  await expect(secao.getByRole('button', { name: 'Trocar a imagem' }), 'com a imagem escolhida, a seção oferece trocar').toBeVisible({ timeout: ESPERA })
  const valor = secao.getByRole('textbox', { name: 'Valor' })
  await valor.click()
  await valor.pressSequentially('1500000', { delay: 15 })
  await expect(valor, 'o valor ganha o ponto de milhar enquanto ele digita').toHaveValue('1.500.000')
  const pardo = secao.getByRole('radiogroup', { name: 'Cor do papel' }).getByRole('radio', { name: 'Pardo' })
  await pardo.click()
  await expect(pardo).toHaveAttribute('aria-checked', 'true')

  // A prévia ao vivo: o cartaz pardo, com o título, o rodapé de sempre, o valor e o retrato.
  const previa = secao.locator('.cartaz')
  await expect(previa).toHaveCSS('background-color', PARDO)
  await expect(previa).toContainText('PROCURADO')
  await expect(previa).toContainText('VIVO OU MORTO')
  await expect(previa).toContainText('1.500.000')
  await retratoCarregado(previa)
  await mestre.screenshot({ path: `${PROVAS}/1-mestre-novo-cartaz.png`, animations: 'disabled' })

  // 3. Dá a todos (os botões de hoje): a lista "Quem tem" ganha a ficha dela.
  await mestre.getByRole('button', { name: 'Dar a todos' }).click()
  await expect(mestre.getByRole('region', { name: /^Quem tem/ }), 'a ficha dela passa a ter o cartaz').toContainText('1 de 1', { timeout: ESPERA })
  await previa.scrollIntoViewIfNeeded()
  await mestre.screenshot({ path: `${PROVAS}/2-cartaz-pronto-e-entregue.png`, animations: 'disabled' })

  // 4. A jogadora abre pela lista Documentos: o mesmo cartaz, com o retrato, o valor com ponto e a cor do papel.
  const linha = jogadora.getByRole('button', { name: new RegExp(TITULO) })
  if (!(await linha.isVisible())) await jogadora.getByRole('button', { name: /^Documentos/ }).click()
  await linha.click()
  const leitura = jogadora.getByRole('dialog', { name: TITULO })
  await expect(leitura, 'a leitura do cartaz deveria abrir').toBeVisible({ timeout: ESPERA })
  const cartaz = leitura.locator('.cartaz')
  await expect(cartaz).toHaveCSS('background-color', PARDO)
  await expect(cartaz).toContainText('PROCURADO')
  await expect(cartaz).toContainText('1.500.000')
  await retratoCarregado(cartaz)
  await jogadora.screenshot({ path: `${PROVAS}/3-jogadora-ve-o-cartaz.png`, animations: 'disabled' })
})
