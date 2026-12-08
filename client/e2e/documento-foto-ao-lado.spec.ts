// JORNADA SÓ POR CLIQUES DA FOTO AO LADO DO DOCUMENTO (pedido do dono de 07/12/2026: "nos documentos eu gostaria que
// desse a opção de adicionar tipo uma imagem ao lado no estilo fotografia [...] em preto e branco e em cores"; protótipo
// aprovado docs/design/documentos-foto/prototipo.html). O mestre abre um documento, escolhe a foto, troca para Cores, põe a
// legenda e entrega; a jogadora abre a leitura e vê a foto ao lado do papel, com a legenda; o mestre troca o lado (ela
// relê e vê a foto do outro lado), troca a imagem (a cor, o lado e a legenda ficam), liga o preto e branco e tira a foto.
// Em cada leitura, nenhum texto do papel fica embaixo da foto.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto. Escolher a foto é o `setInputFiles` no campo de arquivo (o gesto de escolher um
// arquivo). A rota `/media/` serve a imagem do teste nas duas telas: no navegador não há a sala do Rust que a serve.
// Nenhum setState, evaluate, dispatchEvent nem store: clique, tecla e texto.
//
// COMO RODAR (vite sem HMR numa porta livre, já de pé; o Edge da máquina):
//   LAB_PORTA=1690 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/documento-foto-ao-lado.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { livroDoMestre } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'FOTO07'
const JOGADORA = 'Tati'
const FICHA = 'Corvo'
const AVENTURA = 'TESTE-CLAUDE Retrato no papel'
const ID_CENA = 'scene_foto'
const CHAVE_DO_MAPA = 'map_foto'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const TITULO = 'Recado do faroleiro'
const LEGENDA = 'Cabo Cinza, a última noite'
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PROVAS = '../docs/design/documentos-foto/provas'
/** Uma imagem que já mora no repositório (a casa do editor), para a foto ter o que mostrar. */
const IMAGEM = 'e2e/task-camadas-golden.spec.ts-snapshots/editor-casa-win32.png'
/** A outra imagem, para TROCAR: em retrato, a foto mais alta que cabe (o pior caso para cobrir o texto do papel). */
const OUTRA_IMAGEM = 'e2e/task-camadas-golden.spec.ts-snapshots/jogador-390-camadas-antigas-win32.png'
const NOME_DA_FOTO = 'Fotografia presa ao documento'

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
  const aventura = { version: 1, id: 'adv_foto', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  // Um documento da versão 1, gravado antes da foto existir: abre sem foto.
  const documento = {
    id: 'doc_farol',
    versao: 1,
    titulo: TITULO,
    papel: 'carta',
    imagemDoPapel: null,
    paginas: [{ texto: 'A lanterna fica apagada até nova ordem.\n\nGuardei a foto da última noite em que ela brilhou.', imagem: null }],
    dicaDe: null,
    extras: { letra: 'mao', tinta: 'sepia', desgaste: { cor: null, manchas: 0, bordaQueimada: false, dobras: false, rasgos: false }, selo: null, assinatura: 'Tomás', brasao: null },
    trechos: {},
    criadoEm: 1_700_000_000_000,
    mudadoEm: 1_700_000_000_000,
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
    'C:/appdata/documentos/documentos.json': JSON.stringify({ versao: 1, documentos: [documento] }, null, 2),
  }
}

/**
 * A mídia da mesa: no navegador não há a sala que serve `/media/<id>`; a rota devolve as imagens do teste na ordem em
 * que as mídias aparecem (a foto escolhida, depois a trocada). O id é o hash do WebP: imagem nova, endereço novo.
 */
async function servirAMidia(page: Page): Promise<void> {
  const vistas: string[] = []
  await page.route('**/media/**', (rota) => {
    const endereco = rota.request().url()
    if (!vistas.includes(endereco)) vistas.push(endereco)
    return rota.fulfill({ path: vistas.indexOf(endereco) === 0 ? IMAGEM : OUTRA_IMAGEM, contentType: 'image/png' })
  })
}

/** Onde a foto está em relação ao papel, na tela: 'direita', 'esquerda' ou 'em cima'. */
async function ladoDaFoto(foto: Locator, papel: Locator): Promise<string> {
  const caixaDaFoto = await foto.boundingBox()
  const caixaDoPapel = await papel.boundingBox()
  if (caixaDaFoto === null || caixaDoPapel === null) return 'sem caixa'
  if (caixaDaFoto.y + caixaDaFoto.height < caixaDoPapel.y + caixaDoPapel.height / 3) return 'em cima'
  return caixaDaFoto.x + caixaDaFoto.width / 2 > caixaDoPapel.x + caixaDoPapel.width ? 'direita' : caixaDaFoto.x + caixaDaFoto.width / 2 < caixaDoPapel.x ? 'esquerda' : 'em cima do papel'
}

/**
 * A letra de mão passa da caixa dela para os lados (o "s" de Tomás, em Segoe Script, saía da caixa e sumia embaixo da
 * foto, com as caixas ainda separadas): a caixa de cada texto cresce isto para cada lado antes de comparar com a da foto.
 */
const TINTA_FORA_DA_CAIXA = 10

/**
 * O texto do papel que fica embaixo da foto: título, parágrafos e assinatura cuja caixa (com a tinta que sai dela) cruza
 * a da foto (a caixa da foto já girada pelo clipe). Vazio = nenhum texto coberto. Espera a imagem carregar: é ela que dá
 * a altura da foto.
 */
async function textoEmbaixoDaFoto(leitura: Locator): Promise<string[]> {
  await expect(leitura.getByRole('img', { name: NOME_DA_FOTO })).toHaveJSProperty('complete', true)
  const caixaDaFoto = await leitura.locator('.foto__papel').boundingBox()
  if (caixaDaFoto === null) return ['sem a caixa da foto']
  const blocos = await leitura.locator('article.papel').locator('.papel__titulo, .papel__texto p, .papel__assinatura').all()
  const cobertos = await Promise.all(
    blocos.map(async (bloco) => {
      const caixa = await bloco.boundingBox()
      if (caixa === null) return null
      const esquerda = caixa.x - TINTA_FORA_DA_CAIXA
      const direita = caixa.x + caixa.width + TINTA_FORA_DA_CAIXA
      const cruza = esquerda < caixaDaFoto.x + caixaDaFoto.width && caixaDaFoto.x < direita && caixa.y < caixaDaFoto.y + caixaDaFoto.height && caixaDaFoto.y < caixa.y + caixa.height
      return cruza ? (await bloco.innerText()).trim() : null
    }),
  )
  return cobertos.filter((texto): texto is string => texto !== null)
}

/** A jogadora abre o documento pela lista (botão Documentos, depois a linha). */
async function jogadoraAbre(jogadora: Page): Promise<Locator> {
  const linha = jogadora.getByRole('button', { name: new RegExp(TITULO) })
  // A gaveta pode ter ficado aberta depois da leitura anterior: o botão Documentos só a abre quando ela está fechada.
  if (!(await linha.isVisible())) await jogadora.getByRole('button', { name: /^Documentos/ }).click()
  await linha.click()
  const leitura = jogadora.getByRole('dialog', { name: TITULO })
  await expect(leitura, 'a leitura deveria abrir').toBeVisible({ timeout: ESPERA })
  return leitura
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre põe a foto ao lado do documento, em cores e com legenda; a jogadora a lê; o lado troca e a foto sai', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await servirAMidia(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: true })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-tati', nome: JOGADORA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await servirAMidia(jogadora)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(JOGADORA)
  await mestreAtribui(mestre, JOGADORA, FICHA)

  // 1. O mestre abre o documento no livro (página DOCS).
  await livroDoMestre(mestre).getByRole('tab', { name: /DOCS/ }).click()
  await mestre.getByRole('button', { name: new RegExp(TITULO) }).click()
  const secao = mestre.getByRole('region', { name: /^Foto ao lado/ })
  await expect(secao, 'a ficha do documento deveria ter a seção "Foto ao lado"').toBeVisible({ timeout: ESPERA })

  // 2. Escolhe a foto (o campo de arquivo atrás do "Escolher a foto").
  await expect(secao.getByRole('button', { name: 'Escolher a foto' })).toBeVisible()
  await secao.locator('input[type="file"]').setInputFiles(IMAGEM)
  await expect(secao.getByRole('button', { name: 'Trocar a foto' }), 'com a foto escolhida, a seção oferece trocar').toBeVisible({ timeout: ESPERA })

  // 3. Cores, a legenda e entrega (o "Dar a todos" grava antes de entregar).
  await secao.getByRole('radiogroup', { name: 'Cor da foto' }).getByRole('radio', { name: 'Cores' }).click()
  const legenda = secao.getByLabel(/Legenda à mão/)
  await legenda.click()
  await legenda.pressSequentially(LEGENDA, { delay: 10 })
  await mestre.getByRole('button', { name: 'Dar a todos' }).click()

  // 4. A jogadora abre a leitura: a foto em cores, à direita do papel, com a legenda.
  const leitura = await jogadoraAbre(jogadora)
  const foto = leitura.getByRole('figure')
  await expect(foto.getByRole('img', { name: NOME_DA_FOTO }), 'a foto deveria aparecer na leitura').toBeVisible({ timeout: ESPERA })
  await expect(foto).toContainText(LEGENDA)
  await expect(foto).toHaveClass(/foto--cores/)
  expect(await ladoDaFoto(foto, leitura.locator('article.papel')), 'na tela larga, a foto fica ao lado do papel, à direita').toBe('direita')
  expect(await textoEmbaixoDaFoto(leitura), 'a foto à direita não cobre texto do papel (a assinatura Tomás inclusive)').toEqual([])
  await jogadora.screenshot({ path: `${PROVAS}/app-1-leitura-cores-a-direita-1280.png`, animations: 'disabled' })
  await jogadora.keyboard.press('Escape')
  await expect(leitura).toHaveCount(0)

  // 5. O mestre troca o lado; ao fechar a ficha, o documento grava. (A prévia do mestre não entra na prova: no Tauri de
  // mentira o `convertFileSrc` devolve o caminho cru do disco, e a imagem do mestre não carrega no navegador.)
  const esquerda = secao.getByRole('radiogroup', { name: 'Lado do papel' }).getByRole('radio', { name: 'Esquerda' })
  await esquerda.click()
  await expect(esquerda).toHaveAttribute('aria-checked', 'true')
  await mestre.getByRole('button', { name: 'Voltar para Documentos' }).click()

  // A jogadora relê: a foto passou para a esquerda.
  const releitura = await jogadoraAbre(jogadora)
  const fotoRelida = releitura.getByRole('figure')
  await expect(fotoRelida.getByRole('img', { name: NOME_DA_FOTO })).toBeVisible({ timeout: ESPERA })
  await expect.poll(() => ladoDaFoto(fotoRelida, releitura.locator('article.papel')), { timeout: ESPERA }).toBe('esquerda')
  expect(await textoEmbaixoDaFoto(releitura), 'a foto à esquerda não cobre texto do papel').toEqual([])
  const imagemDeAntes = await fotoRelida.getByRole('img', { name: NOME_DA_FOTO }).getAttribute('src')
  await jogadora.screenshot({ path: `${PROVAS}/app-2-leitura-a-esquerda-1280.png`, animations: 'disabled' })
  // Na janela estreita (720 px), papel e foto não cabem lado a lado: a foto sobe para cima do papel.
  await jogadora.setViewportSize({ width: 720, height: 860 })
  await expect.poll(() => ladoDaFoto(fotoRelida, releitura.locator('article.papel')), { timeout: ESPERA }).toBe('em cima')
  expect(await textoEmbaixoDaFoto(releitura), 'com a foto em cima, ela não cobre o título').toEqual([])
  await jogadora.screenshot({ path: `${PROVAS}/app-3-leitura-estreita-720.png`, animations: 'disabled' })
  await jogadora.keyboard.press('Escape')
  await expect(releitura).toHaveCount(0)
  await jogadora.setViewportSize(TELA)

  // 6. O mestre TROCA a foto por outra imagem (em retrato, a mais alta): Cores, Esquerda e a legenda ficam. Depois liga o
  // Preto e branco.
  await mestre.getByRole('button', { name: new RegExp(TITULO) }).click()
  const trocar = secao.getByRole('button', { name: 'Trocar a foto' })
  await expect(trocar).toBeVisible({ timeout: ESPERA })
  await secao.locator('input[type="file"]').setInputFiles(OUTRA_IMAGEM)
  await expect(trocar, 'a troca termina e o botão volta').toBeEnabled({ timeout: ESPERA })
  const cor = secao.getByRole('radiogroup', { name: 'Cor da foto' })
  await expect(cor.getByRole('radio', { name: 'Cores' }), 'trocar a imagem guarda a cor').toHaveAttribute('aria-checked', 'true')
  await expect(esquerda, 'trocar a imagem guarda o lado').toHaveAttribute('aria-checked', 'true')
  await expect(legenda, 'trocar a imagem guarda a legenda').toHaveValue(LEGENDA)
  const pretoEBranco = cor.getByRole('radio', { name: 'Preto e branco' })
  await pretoEBranco.click()
  await expect(pretoEBranco).toHaveAttribute('aria-checked', 'true')
  await mestre.getByRole('button', { name: 'Voltar para Documentos' }).click()

  // A jogadora relê: a outra imagem, em preto e branco, ainda à esquerda e com a legenda; nenhum texto embaixo dela.
  const trocada = await jogadoraAbre(jogadora)
  const fotoPb = trocada.getByRole('figure')
  const imagemPb = fotoPb.getByRole('img', { name: NOME_DA_FOTO })
  await expect(imagemPb).toBeVisible({ timeout: ESPERA })
  await expect(imagemPb, 'a leitura mostra a imagem nova').not.toHaveAttribute('src', imagemDeAntes ?? '')
  await expect(fotoPb).toHaveClass(/foto--pb/)
  await expect(imagemPb, 'preto e branco: a imagem sem cor').toHaveCSS('filter', /grayscale\(1\)/)
  await expect(fotoPb).toContainText(LEGENDA)
  await expect.poll(() => ladoDaFoto(fotoPb, trocada.locator('article.papel')), { timeout: ESPERA }).toBe('esquerda')
  expect(await textoEmbaixoDaFoto(trocada), 'a foto mais alta não cobre texto do papel').toEqual([])
  await jogadora.screenshot({ path: `${PROVAS}/app-4-leitura-trocada-a-esquerda-pb.png`, animations: 'disabled' })
  await jogadora.keyboard.press('Escape')
  await expect(trocada).toHaveCount(0)

  // 7. O mestre tira a foto: a seção volta ao vazio, e a jogadora relê o documento sem foto.
  await mestre.getByRole('button', { name: new RegExp(TITULO) }).click()
  await secao.getByRole('button', { name: 'Tirar a foto' }).click()
  await expect(secao.getByRole('button', { name: 'Escolher a foto' }), 'sem foto, a seção oferece escolher de novo').toBeVisible()
  await mestre.getByRole('button', { name: 'Voltar para Documentos' }).click()
  const semFoto = await jogadoraAbre(jogadora)
  await expect(semFoto.getByRole('heading', { name: TITULO })).toBeVisible()
  await expect(semFoto.getByRole('figure'), 'depois de Tirar, a leitura vem sem a foto').toHaveCount(0)
})
