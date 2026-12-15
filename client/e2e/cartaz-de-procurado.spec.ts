// JORNADA DO CARTAZ DE PROCURADO (pedido do dono de 14/12/2026, PEDIDOS.md "Ideias novas aceitas", item 6: "fácil de
// fazer, só colocar o valor, a imagem e mudar a cor"; plano docs/planos/mecanicas-novas/PLANO.md §4; voltas 1 e 2 do
// conselho). Antes, uma carta comum: a jogadora a abre pela tecla D com o selo de novos e de novo sem ele. Depois o mestre
// abre "Novo cartaz" (a 1ª tela inteira no topo, sem rolar: prévia, cores, imagem, valor), COLA uma imagem (Ctrl+V) e
// ARRASTA o retrato para a área, digita o valor, troca a cor e põe o nome, e dá a todos. A jogadora abre o cartaz pela
// lista: a lista fecha, o selo baixa, e ela vê o retrato, o nome e o valor dentro da moldura; a prévia do mestre tem a
// mesma mancha que ela (print 7, lado a lado; volta 5 do conselho). Por fim, um cartaz sem
// nome, na cor Areia, aparece na lista dela como "Procurado: 250.000".
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto. O Ctrl+V é a tecla de verdade, com a imagem posta antes na área de transferência
// do navegador. O arrastar de um arquivo do sistema o Playwright não faz: o soltar leva um `DataTransfer` com o arquivo de
// verdade aos eventos dragover e drop da área (o mesmo que o navegador entrega). A rota `/media/` serve as imagens do teste
// nas duas telas (no navegador não há a sala do Rust), na ordem em que aparecem: a colada e depois a arrastada. No mestre,
// o `convertFileSrc` do Tauri de mentira devolve o caminho do disco; o script de abertura o troca pela rota `/media/`.
//
// COMO RODAR (o Chromium do Playwright da máquina, numa porta livre):
//   LAB_PORTA=1697 LAB_NAVEGADOR=<chromium-1243/chrome-win64/chrome.exe> npx playwright test e2e/cartaz-de-procurado.spec.ts --workers=1 --trace=off --reporter=line
import { readFileSync } from 'node:fs'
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
const NOME = 'Ruivo das Docas'
/** Com nome, o documento se chama assim (o título segue o cartaz). */
const TITULO = `Procurado: ${NOME}`
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PROVAS = '../docs/design/mecanicas/cartaz'
/**
 * O retrato: a arte de ficha do Juiz que mora no próprio repositório (o site do Lobby, 128 px, fundo escuro). O
 * repositório é público: nenhuma imagem do acervo pessoal do dono entra na jornada nem nos prints (volta 3 do conselho).
 */
const RETRATO = 'public-lobby/judge-retrato.webp'
const TIPO_DO_RETRATO = 'image/webp'
/** A imagem colada primeiro (PNG: é o que a área de transferência do navegador aceita), trocada depois pelo retrato. */
const COLADA = 'e2e/task-camadas-golden.spec.ts-snapshots/editor-casa-win32.png'
/** A cor "Sálvia" das 6 prontas (`documentos/cartaz/regrasDoCartaz.ts`), como o navegador a devolve. */
const SALVIA = 'rgb(188, 195, 159)'
/** A "Areia", a cor com que o cartaz nasce. */
const AREIA = 'rgb(230, 214, 171)'
/** A carta comum, que abre pela tecla D com e sem o selo de novos. */
const CARTA = 'Carta do porto'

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

/** A ordem das mídias, comum às duas telas: a 1ª que aparece é a colada; a 2ª, o retrato arrastado. */
const midiasVistas: string[] = []
async function servirAMidia(page: Page): Promise<void> {
  await page.route('**/media/**', (rota) => {
    const endereco = new URL(rota.request().url()).pathname
    if (!midiasVistas.includes(endereco)) midiasVistas.push(endereco)
    const segunda = midiasVistas.indexOf(endereco) >= 1
    return rota.fulfill({ path: segunda ? RETRATO : COLADA, contentType: segunda ? TIPO_DO_RETRATO : 'image/png' })
  })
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

/** O retrato carregou de verdade (não é a imagem quebrada); devolve o endereço dele. */
async function retratoCarregado(cartaz: Locator): Promise<string> {
  const retrato = cartaz.getByRole('img', { name: 'Retrato do procurado' })
  await expect(retrato).toHaveJSProperty('complete', true, { timeout: ESPERA })
  await expect(retrato, 'o retrato deveria ter carregado (a imagem quebrada tem largura 0)').not.toHaveJSProperty('naturalWidth', 0)
  return (await retrato.getAttribute('src')) ?? ''
}

/** A caixa de dentro cabe na de fora (com meio pixel de folga do arredondamento). */
async function cabeDentro(dentro: Locator, fora: Locator): Promise<boolean> {
  const a = await dentro.boundingBox()
  const b = await fora.boundingBox()
  if (a === null || b === null) return false
  return a.x >= b.x - 0.5 && a.y >= b.y - 0.5 && a.x + a.width <= b.x + b.width + 0.5 && a.y + a.height <= b.y + b.height + 0.5
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** O selo de novos do "Documentos" da jogadora (o número, ou nenhum). */
function seloDosNovos(jogadora: Page): Locator {
  return jogadora.locator('.pp-docs-btn__novo')
}

/** A jogadora abre a lista pela tecla D, abre o documento pela linha e o fecha pelo Esc. */
async function lerPelaTeclaD(jogadora: Page, titulo: string): Promise<Locator> {
  await jogadora.keyboard.press('d')
  const gaveta = jogadora.locator('.pp-docs-gaveta')
  await expect(gaveta, 'a tecla D abre a lista de documentos').toBeVisible({ timeout: ESPERA })
  await gaveta.getByRole('button', { name: new RegExp(titulo) }).click()
  const leitura = jogadora.getByRole('dialog', { name: titulo })
  await expect(leitura, `a leitura de "${titulo}" deveria abrir`).toBeVisible({ timeout: ESPERA })
  await expect(gaveta, 'a lista fecha ao abrir o documento').toHaveCount(0)
  return leitura
}

test('carta comum pela tecla D; o mestre faz o cartaz na 1ª tela e dá a todos; a jogadora o lê; o cartaz sem nome entra na lista', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  await servirAMidia(mestre)
  await midiaDoMestrePelaRota(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: true })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-tati', nome: JOGADORA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await servirAMidia(jogadora)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(JOGADORA)
  await mestreAtribui(mestre, JOGADORA, FICHA)
  const voltar = mestre.getByRole('button', { name: 'Voltar para Documentos' })

  // 1. Uma carta comum, dada a todos. A jogadora a abre pela tecla D com o selo "1"; ao abrir, o selo baixa; e a tecla D
  //    abre a lista de novo sem selo.
  await livroDoMestre(mestre).getByRole('tab', { name: /DOCS/ }).click()
  await mestre.getByRole('button', { name: 'Novo documento' }).click()
  await mestre.getByRole('textbox', { name: 'Título' }).fill(CARTA)
  await mestre.getByRole('button', { name: 'Dar a todos' }).click()
  await expect(mestre.getByRole('region', { name: /^Quem tem/ })).toContainText('1 de 1', { timeout: ESPERA })
  await voltar.click()
  await expect(seloDosNovos(jogadora), 'a carta nova acende o selo').toHaveText('1', { timeout: ESPERA })
  await lerPelaTeclaD(jogadora, CARTA)
  await expect(seloDosNovos(jogadora), 'o selo baixa ao abrir o documento').toHaveCount(0, { timeout: ESPERA })
  await jogadora.keyboard.press('Escape')
  await expect(jogadora.getByRole('dialog', { name: CARTA })).toHaveCount(0)
  await lerPelaTeclaD(jogadora, CARTA)
  await jogadora.keyboard.press('Escape')

  // 2. "Novo cartaz": a 1ª tela inteira no topo do painel, sem rolar. Prévia (papel velho: mancha, dobras e borda
  //    gasta), as 6 cores e "Outra" logo abaixo dela, a imagem e o valor; "Mais opções" fechado.
  await mestre.getByRole('button', { name: 'Novo cartaz' }).click()
  const secao = mestre.getByRole('region', { name: /^Cartaz/ })
  await expect(secao, 'o "Novo cartaz" deveria abrir a ficha do cartaz').toBeVisible({ timeout: ESPERA })
  await expect(secao.getByRole('switch', { name: 'Rodapé' }), '"Mais opções" começa fechado').toBeHidden()
  const previa = secao.getByRole('group', { name: 'Prévia do cartaz' }).locator('.cartaz')
  await expect(previa.locator('.papel__manchas'), 'o papel do cartaz novo nasce manchado').toHaveCount(1)
  await expect(previa.locator('.papel__dobras'), 'com dobras').toHaveCount(1)
  await expect(previa.locator('.papel__queima'), 'e com a borda gasta').toHaveCount(1)
  await expect(previa).toHaveCSS('background-color', AREIA)
  const cores = secao.getByRole('radiogroup', { name: 'Cor do papel' })
  await expect(cores.getByRole('radio', { name: 'Areia' }), 'a cor com que nasce vem marcada').toHaveAttribute('aria-checked', 'true')

  // 3. COLA uma imagem (Ctrl+V com o foco na área da imagem): ela vai para a prévia, e o mapa não cola itens.
  const zona = secao.locator('.doc-cartaz__imagem')
  const colada = readFileSync(COLADA).toString('base64')
  await mestre.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0))
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([bytes], { type: 'image/png' }) })])
  }, colada)
  await zona.getByRole('button', { name: 'Escolher a imagem' }).focus()
  await mestre.keyboard.press('Control+V')
  await expect(zona.getByRole('button', { name: 'Trocar a imagem' }), 'a imagem colada deveria entrar').toBeVisible({ timeout: ESPERA })
  const daColada = await retratoCarregado(previa)
  await expect(mestre.getByText(/Nada copiado ainda/), 'o Ctrl+V da imagem não cola itens do mapa').toHaveCount(0)

  // 4. ARRASTA o retrato para a área: ele troca a imagem colada na prévia.
  const retrato = await mestre.evaluateHandle(
    ({ base64, tipo }) => {
      const bytes = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0))
      const transferencia = new DataTransfer()
      transferencia.items.add(new File([bytes], 'retrato', { type: tipo }))
      return transferencia
    },
    { base64: readFileSync(RETRATO).toString('base64'), tipo: TIPO_DO_RETRATO },
  )
  await zona.dispatchEvent('dragover', { dataTransfer: retrato })
  await expect(zona, 'a área acende enquanto o arquivo passa por cima').toHaveClass(/doc-cartaz__imagem--arrastando/)
  await zona.dispatchEvent('drop', { dataTransfer: retrato })
  await expect.poll(() => retratoCarregado(previa), { timeout: ESPERA, message: 'o retrato arrastado deveria trocar a imagem colada' }).not.toBe(daColada)

  // 5. O valor longo. A 1ª tela continua inteira no topo do painel: o voltar, a prévia, as cores, a imagem e o valor.
  const valor = secao.getByRole('textbox', { name: 'Valor' })
  await valor.click()
  await valor.pressSequentially('1500000000', { delay: 15 })
  await expect(valor, 'o valor ganha o ponto de milhar enquanto ele digita').toHaveValue('1.500.000.000')
  const numero = previa.locator('.cartaz__numero')
  await expect(numero).toHaveText('1.500.000.000')
  const primeiraTela: ReadonlyArray<[Locator, string]> = [
    [voltar, 'o topo do painel'],
    [secao.getByRole('group', { name: 'Prévia do cartaz' }), 'a prévia inteira'],
    [cores, 'as 6 cores'],
    [secao.locator('.doc-cartaz__outra'), 'a "Outra"'],
    [zona, 'a área da imagem'],
    [valor, 'o campo do valor'],
  ]
  for (const [parte, nome] of primeiraTela) {
    await expect(parte, `${nome} na 1ª tela, sem rolar`).toBeInViewport({ ratio: 1 })
  }
  expect(await cabeDentro(numero, previa.locator('.cartaz__moldura')), 'o valor de 13 letras cabe na moldura').toBe(true)
  await mestre.screenshot({ path: `${PROVAS}/1-mestre-novo-cartaz.png`, animations: 'disabled' })

  // 6. A cor e o nome; a prévia e o valor dela continuam à vista enquanto ele preenche.
  const salvia = cores.getByRole('radio', { name: 'Sálvia' })
  await salvia.click()
  await expect(salvia).toHaveAttribute('aria-checked', 'true')
  await expect(previa).toHaveCSS('background-color', SALVIA)
  const nome = secao.getByRole('textbox', { name: 'Nome (opcional)' })
  await nome.click()
  await nome.pressSequentially(NOME, { delay: 10 })
  await expect(previa).toContainText(NOME)
  await expect(numero, 'o valor da prévia à vista enquanto ele digita o nome').toBeInViewport({ ratio: 1 })
  await expect(previa).toContainText('PROCURADO')
  await expect(previa).toContainText('VIVO OU MORTO')

  // 7. Dá a todos: a lista "Quem tem" ganha a ficha dela.
  await mestre.getByRole('button', { name: 'Dar a todos' }).click()
  await expect(mestre.getByRole('region', { name: /^Quem tem/ }), 'a ficha dela passa a ter o cartaz').toContainText('1 de 1', { timeout: ESPERA })
  await mestre.screenshot({ path: `${PROVAS}/2-cartaz-pronto-e-entregue.png`, animations: 'disabled' })

  // 8. A jogadora abre o cartaz pela tecla D com o selo "1": a lista fecha e o selo baixa com ele aberto.
  await expect(seloDosNovos(jogadora)).toHaveText('1', { timeout: ESPERA })
  const larguraComSelo = (await jogadora.locator('.pp-docs-btn').boundingBox())?.width
  const leitura = await lerPelaTeclaD(jogadora, TITULO)
  await expect(seloDosNovos(jogadora), 'o selo baixa ao abrir o cartaz').toHaveCount(0, { timeout: ESPERA })
  const cartaz = leitura.locator('.cartaz')
  await expect(cartaz).toHaveCSS('background-color', SALVIA)
  await expect(cartaz.locator('.papel__queima'), 'o papel velho chega na jogadora').toHaveCount(1)
  await expect(cartaz).toContainText(NOME)
  await expect(cartaz.locator('.cartaz__numero')).toHaveText('1.500.000.000')
  expect(await cabeDentro(cartaz.locator('.cartaz__numero'), cartaz.locator('.cartaz__moldura')), 'na jogadora o valor também cabe na moldura').toBe(true)
  await retratoCarregado(cartaz)
  // A semente das manchas (do id do documento) e o nível com que o cartaz nasce vão no nome do print.
  const semente = await cartaz.getAttribute('data-semente')
  await jogadora.screenshot({ path: `${PROVAS}/3-jogadora-ve-o-cartaz-semente-${semente}-nivel-1.png`, animations: 'disabled' })
  // A prévia do mestre tem a mesma mancha da jogadora: o mesmo desenho (mesma semente, mesmo nível), lado a lado.
  const manchasDe = (alvo: Locator): Promise<string | null> => alvo.locator('.papel__manchas').getAttribute('style')
  const manchasDaJogadora = await manchasDe(cartaz)
  expect(manchasDaJogadora, 'o cartaz da jogadora tem manchas').not.toBeNull()
  expect(await manchasDe(previa), 'a prévia do mestre mostra a mesma mancha da jogadora').toBe(manchasDaJogadora)
  const fotoDaPrevia = (await previa.screenshot({ animations: 'disabled' })).toString('base64')
  const fotoDaJogadora = (await cartaz.screenshot({ animations: 'disabled' })).toString('base64')
  const ladoALado = await browser.newPage({ viewport: { width: 720, height: 700 } })
  await ladoALado.setContent(
    `<body style="margin:0;padding:16px;background:#121214;color:#ddd;font:14px 'Segoe UI',sans-serif;display:flex;gap:24px;align-items:flex-start">` +
      `<figure style="margin:0"><img src="data:image/png;base64,${fotoDaPrevia}"><figcaption>Prévia do mestre (semente ${semente}, nível 1)</figcaption></figure>` +
      `<figure style="margin:0"><img src="data:image/png;base64,${fotoDaJogadora}"><figcaption>A jogadora (semente ${semente}, nível 1)</figcaption></figure></body>`,
  )
  await ladoALado.screenshot({ path: `${PROVAS}/7-previa-do-mestre-e-jogadora-semente-${semente}-nivel-1.png`, fullPage: true })
  await ladoALado.close()
  await jogadora.keyboard.press('Escape')
  await expect(leitura).toHaveCount(0)
  await expect(seloDosNovos(jogadora), 'fechado, o "Documentos" fica sem selo').toHaveCount(0)
  const larguraSemSelo = (await jogadora.locator('.pp-docs-btn').boundingBox())?.width
  expect(larguraSemSelo, 'o "Documentos" tem a mesma largura com o selo "1" e com a tecla "D"').toBe(larguraComSelo)
  await jogadora.screenshot({ path: `${PROVAS}/4-jogadora-depois-de-fechar-sem-selo.png`, animations: 'disabled' })

  // 9. Um cartaz sem nome, na cor com que nasce (Areia), só com o valor: na lista dela, "Procurado: 250.000".
  await voltar.click()
  await mestre.getByRole('button', { name: 'Novo cartaz' }).click()
  const valorDoSegundo = mestre.getByRole('region', { name: /^Cartaz/ }).getByRole('textbox', { name: 'Valor' })
  await valorDoSegundo.click()
  await valorDoSegundo.pressSequentially('250000', { delay: 15 })
  await mestre.getByRole('button', { name: 'Dar a todos' }).click()
  await expect(mestre.getByRole('region', { name: /^Quem tem/ })).toContainText('1 de 1', { timeout: ESPERA })
  await expect(seloDosNovos(jogadora)).toHaveText('1', { timeout: ESPERA })
  await jogadora.keyboard.press('d')
  const gaveta = jogadora.locator('.pp-docs-gaveta')
  const semNome = gaveta.getByRole('button', { name: /Procurado: 250\.000/ })
  await expect(semNome, 'o cartaz sem nome entra na lista pelo valor').toBeVisible({ timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/5-lista-com-cartaz-sem-nome.png`, animations: 'disabled' })
  await semNome.click()
  const areia = jogadora.getByRole('dialog', { name: 'Procurado: 250.000' }).locator('.cartaz')
  await expect(areia).toHaveCSS('background-color', AREIA)
  await expect(areia.locator('.cartaz__numero')).toHaveText('250.000')
  await jogadora.screenshot({ path: `${PROVAS}/6-cartaz-areia-sem-nome-semente-${await areia.getAttribute('data-semente')}-nivel-1.png`, animations: 'disabled' })
})
