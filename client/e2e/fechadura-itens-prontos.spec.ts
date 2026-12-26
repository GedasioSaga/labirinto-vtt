// OS ITENS QUE AS PORTAS PEDEM, PRONTOS NO ACERVO (pedido de 01/12/2026: "os itens que as portas pedem devem existir
// prontos no Acervo, que nem no puzzle"). Jornada só por cliques, ponta a ponta, na mesma porta e na mesma mesa:
//   1. o MESTRE escolhe a porta trancada na lista "Neste mapa" do livro dele e põe a fechadura Lock pick: o item entra
//      SOZINHO no Acervo, com desenho (a nota diz, e o cartão do Acervo mostra a imagem);
//   2. troca para Mecanismo, liga "Falta uma peça" e ESCOLHE a Mola de aço na lista de peças prontas (ela entra no
//      Acervo, na aba Puzzles);
//   3. nessa aba, abre a Mola de aço e a DÁ à ficha da jogadora;
//   4. a JOGADORA da LAN de mentira toca "Tentar abrir", vê a miniatura da mola no encaixe tracejado, monta as
//      engrenagens olhando a placa, encaixa a mola da mochila, puxa a alavanca: o host confere pelo item e a porta abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como fechadura-mecanismo-abrir.spec.ts e a integração dos 6
// tipos. A montagem sai do que a tela MOSTRA (atributos), resolvida pelo acharSolucao da lógica. O único evaluate lê
// se a imagem CARREGOU (complete e naturalWidth), sem tocar o estado do app; a mídia de mentira (abaixo) é o disco e a
// rota `/media` que a LAN de mentira não tem.
// Os prints de layout (1280 x 800) vão para docs/qualidade-de-vida/depois/ só com LAB_FOLHA=1.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1470 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-itens-prontos.spec.ts --workers=1
import { test, expect, type Locator, type Page, type Route } from '@playwright/test'
import { acharSolucao, type Eixo, type QuadroVisivel, type Sentido, type Tamanho } from '../src/fechaduras/mecanismo/logica'
import { NOME_DA_FECHADURA } from '../src/lib/fechaduras/tipos'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, acharAPecaDePuzzle, livroDoMestre } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ITEM01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Itens das portas'
const ID_CENA = 'scene_itens_das_portas'
const CHAVE_DO_MAPA = 'map_itens_das_portas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PECA = 'Mola de aço'
const PROVAS = '../docs/qualidade-de-vida/depois'
const GRAVA_PROVAS = process.env.LAB_FOLHA === '1'

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      // Trancada e SEM fechadura: quem põe a fechadura (e a peça) é o mestre, na jornada.
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal' }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      mochila: [],
    },
  ]
  // A mochila mora na ficha (a aventura migrada): o "Dar" do Acervo entrega à ficha, e o boneco a espelha.
  const aventura = { version: 1, id: 'adv_itens_das_portas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A placa como a jogadora a vê: os atributos dos eixos, da manivela, da trava, da bandeja e do encaixe. */
async function lerAPlaca(moldura: Locator): Promise<QuadroVisivel> {
  const caixa = moldura.locator('.fch-mec__placa-caixa')
  const numero = async (nome: string) => Number(await caixa.getAttribute(nome))
  const colunas = await numero('data-colunas')
  const eixos: Eixo[] = []
  for (const botao of await moldura.locator('.fch-mec__alvo').all()) {
    eixos.push({ id: String(await botao.getAttribute('data-eixo')), col: Number(await botao.getAttribute('data-col')), lin: Number(await botao.getAttribute('data-lin')) })
  }
  const pecas = []
  for (const [i, botao] of (await moldura.locator('.fch-mec__peca').all()).entries()) pecas.push({ id: `p${i}`, tamanho: Number(await botao.getAttribute('data-peca-tamanho')) as Tamanho })
  const encaixeId = await caixa.getAttribute('data-encaixe-eixo')
  const [col, lin] = (encaixeId ?? '0-0').split('-').map(Number)
  return {
    colunas,
    linhas: await numero('data-linhas'),
    eixos,
    manivela: { eixo: { id: 'manivela', col: 0, lin: await numero('data-manivela-lin') }, tamanho: (await numero('data-manivela-tamanho')) as Tamanho },
    trava: { eixo: { id: 'trava', col: colunas - 1, lin: await numero('data-trava-lin') }, tamanho: (await numero('data-trava-tamanho')) as Tamanho, sentido: (await numero('data-trava-sentido')) as Sentido },
    pecas,
    encaixe: encaixeId === null ? null : { eixo: { id: encaixeId, col, lin }, tamanho: (await numero('data-encaixe-tamanho')) as Tamanho, nome: '' },
  }
}

/** Toca a engrenagem na bandeja e depois o eixo, para cada peça da montagem. */
async function montar(moldura: Locator, montagem: Readonly<Record<string, number>>): Promise<void> {
  for (const [eixo, tamanho] of Object.entries(montagem)) {
    await moldura.locator(`.fch-mec__peca[data-peca-tamanho="${tamanho}"]`).first().click()
    await moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`).click()
    await expect(moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`)).toHaveAttribute('data-ocupado', '')
  }
}

/** A imagem do cartão carregou de verdade (o PNG gravado na mídia), não só o elemento. */
async function imagemCarregada(imagem: Locator): Promise<boolean> {
  return imagem.evaluate((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0)
}

/**
 * A MÍDIA DE MENTIRA: o disco de mentira da LAN (helpers/lanDeMentira.ts) não guarda bytes e devolve o caminho cru
 * no `convertFileSrc`, então nenhuma imagem do Acervo carregaria. Aqui o PNG que o app grava em
 * `<appData>/midia/<id>` vem para o lado do teste (e o `exists` passa a achá-lo), e as duas telas o recebem por URL:
 * o mestre pela ponte de arquivos (como o `asset:` do Tauri), a jogadora por `/media/<id>` (como a rota do host em
 * Rust). Só o encanamento do disco e da rota: nada do estado do app é tocado.
 */
type CorpoDaRota = NonNullable<Parameters<Route['fulfill']>[0]>['body']

async function midiaDeMentira(mestre: Page): Promise<(pagina: Page, rota: string) => Promise<void>> {
  // O Buffer do Node, pelo tipo que o fulfill do Playwright pede (o tsconfig das jornadas não traz os tipos do Node).
  const NoNode = Reflect.get(globalThis, 'Buffer') as { from: (bytes: number[]) => CorpoDaRota }
  const guardadas = new Map<string, CorpoDaRota>()
  await mestre.exposeFunction('__guardaMidiaDeMentira', (id: string, bytes: number[]) => {
    guardadas.set(id, NoNode.from(bytes))
  })
  await mestre.addInitScript(() => {
    type Invocar = (cmd: string, args?: unknown, opcoes?: { headers?: Record<string, string> }) => Promise<unknown>
    type Ponte = { invoke: Invocar; convertFileSrc: (caminho: string) => string }
    const marca = '/midia/'
    const noDisco = new Set<string>()
    let ponte: Ponte | undefined
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      get: () => ponte,
      set: (original: Ponte) => {
        const caminhoDe = (args: unknown, opcoes?: { headers?: Record<string, string> }): string =>
          decodeURIComponent(opcoes?.headers?.path ?? '') || String(typeof args === 'object' && args !== null ? Reflect.get(args, 'path') : '')
        ponte = {
          ...original,
          convertFileSrc: (caminho: string) => (caminho.includes(marca) ? `${location.origin}/__midia__/${caminho.slice(caminho.indexOf(marca) + marca.length)}` : original.convertFileSrc(caminho)),
          invoke: async (cmd, args, opcoes) => {
            const caminho = caminhoDe(args, opcoes)
            if (cmd === 'plugin:fs|write_file' && caminho.includes(marca) && args instanceof Uint8Array) {
              const id = caminho.slice(caminho.indexOf(marca) + marca.length)
              noDisco.add(caminho)
              const guardar = Reflect.get(window, '__guardaMidiaDeMentira') as (id: string, bytes: number[]) => Promise<void>
              await guardar(id, Array.from(args))
              return null
            }
            if (cmd === 'plugin:fs|exists' && noDisco.has(caminho)) return true
            return original.invoke(cmd, args, opcoes)
          },
        }
      },
    })
  })
  // A rota de cada tela serve o PNG guardado; o que não está lá é 404, como no host.
  return async (pagina, rota) => {
    await pagina.route(`**/${rota}/*`, async (pedido) => {
      const id = decodeURIComponent(new URL(pedido.request().url()).pathname.split('/').pop() ?? '')
      const bytes = guardadas.get(id)
      await (bytes === undefined ? pedido.fulfill({ status: 404 }) : pedido.fulfill({ status: 200, contentType: 'image/png', body: bytes }))
    })
  }
}

async function escolherNaFicha(mestre: Page, nome: string): Promise<void> {
  await mestre.getByRole('combobox', { name: 'Fechadura', exact: true }).selectOption({ label: nome })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o Lock pick entra sozinho no Acervo; a peça pronta do Mecanismo, escolhida na lista e dada à jogadora, encaixa e abre a porta, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const servirMidia = await midiaDeMentira(mestre)
  await servirMidia(mestre, '__midia__')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await servirMidia(jogadora, 'media')
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // O mestre escolhe a porta na lista "Neste mapa" do livro dele: a ficha da porta abre, com a parte "Fechadura".
  await livroDoMestre(mestre).getByRole('button', { name: /Porta/ }).filter({ hasText: 'Porta trancada' }).click()
  const fichaDaFechadura = mestre.getByRole('button', { name: /^Fechadura/ })
  await expect(fichaDaFechadura, 'escolher a porta deveria abrir a ficha da porta, com a parte "Fechadura"').toBeVisible({ timeout: ESPERA })
  if ((await fichaDaFechadura.getAttribute('aria-expanded')) !== 'true') await fichaDaFechadura.click()

  // 1. LOCK PICK: escolher o tipo põe o item no Acervo sozinho; não há botão para apertar.
  await escolherNaFicha(mestre, NOME_DA_FECHADURA.lockpick)
  await expect(mestre.getByText('O Lock pick está no Acervo: dê ao jogador como qualquer item.'), 'o Lock pick deveria entrar sozinho no Acervo').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByRole('button', { name: 'Pôr o Lock pick no Acervo' })).toHaveCount(0)

  // 2. MECANISMO: "Falta uma peça" e a escolha na lista de peças prontas.
  await escolherNaFicha(mestre, NOME_DA_FECHADURA.mecanismo)
  const falta = mestre.getByRole('checkbox', { name: 'Falta uma peça' })
  await falta.click()
  await expect(falta).toBeChecked()
  const lista = mestre.getByRole('group', { name: 'Qual peça (o item que o jogador precisa ter)' })
  await expect(lista, 'ligar "Falta uma peça" deveria mostrar a lista de peças').toBeVisible({ timeout: ESPERA })
  await lista.getByRole('button', { name: new RegExp(`^${PECA}`) }).click()
  await expect(lista.getByRole('button', { name: PECA, exact: true }), 'a mola escolhida entra no Acervo e fica marcada na lista').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })
  const escolhida = mestre.locator('.lb-escolha-da-peca__escolhida')
  await expect(escolhida).toContainText(PECA)
  await expect(escolhida).toContainText('Está no Acervo: dê ao jogador como qualquer item.')
  await mestre.getByRole('textbox', { name: 'Onde ela está (só você vê)' }).fill('Na gaveta da oficina')
  if (GRAVA_PROVAS) await mestre.screenshot({ path: `${PROVAS}/fechadura-01-editor-pecas-prontas-1280.png` })

  // 3. O ACERVO: o Lock pick e a mola estão lá, com desenho; a mola vai para a ficha da Lara.
  await abrirPaginaDoLivro(mestre, 'Acervo')
  const itens = livroDoMestre(mestre).getByRole('radio', { name: 'Itens' })
  if ((await itens.getAttribute('aria-checked')) !== 'true') await itens.click()
  const cartaoDoLockPick = mestre.getByRole('button', { name: 'Abrir Lock pick' })
  await expect(cartaoDoLockPick, 'o Lock pick deveria estar no Acervo').toBeVisible({ timeout: ESPERA })
  await expect.poll(() => imagemCarregada(cartaoDoLockPick.locator('img').first()), { message: 'o Lock pick deveria ter o desenho no Acervo', timeout: ESPERA }).toBe(true)
  await expect(mestre.getByRole('group', { name: 'Ferramentas' }), 'o Lock pick mora na pasta Ferramentas').toContainText('Lock pick')
  const cartaoDaMola = await acharAPecaDePuzzle(mestre, PECA)
  await expect(cartaoDaMola, 'a mola escolhida deveria estar no Acervo, na aba Puzzles').toBeVisible({ timeout: ESPERA })
  await expect.poll(() => imagemCarregada(cartaoDaMola.locator('img').first()), { message: 'a mola deveria ter o desenho no Acervo', timeout: ESPERA }).toBe(true)
  if (GRAVA_PROVAS) await mestre.screenshot({ path: `${PROVAS}/fechadura-02-acervo-lockpick-e-pecas-1280.png` })
  await cartaoDaMola.click()
  const fichasQueRecebem = mestre.getByRole('list', { name: 'Fichas que recebem' })
  await fichasQueRecebem.getByRole('checkbox', { name: new RegExp(FICHA) }).check()
  await mestre.getByRole('button', { name: 'Dar', exact: true }).click()

  // 4. A JOGADORA: a miniatura da mola no encaixe, a mola na mochila, a montagem, o encaixe e a porta aberta.
  await jogadora.getByRole('button', { name: 'Tentar abrir' }).click({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Mecanismo')
  await expect(moldura.locator('.fch-mec__falta'), 'o encaixe tracejado diz qual peça falta').toHaveText(`falta: ${PECA}`, { timeout: ESPERA })
  await expect.poll(() => imagemCarregada(moldura.locator('.fch-mec__falta-miniatura')), { message: 'a miniatura da mola deveria aparecer no encaixe tracejado', timeout: ESPERA }).toBe(true)
  await expect(moldura, 'a mola dada pelo Acervo deveria estar na mochila dela').toContainText(`${PECA} está na sua mochila.`, { timeout: ESPERA })
  if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS}/fechadura-03-jogadora-miniatura-no-encaixe-1280.png` })

  const montagem = acharSolucao(await lerAPlaca(moldura))
  expect(montagem, 'a placa que a jogadora vê deveria ter uma montagem que abre').not.toBeNull()
  await montar(moldura, montagem ?? {})
  const encaixar = moldura.getByRole('button', { name: `Encaixar ${PECA} (da mochila)` })
  await expect(encaixar).toBeEnabled()
  await encaixar.click()
  await moldura.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect(moldura, 'o host deveria conferir a mola pelo item do Acervo e a porta abrir').toContainText('A porta abriu', { timeout: ESPERA })
  await expect(mestre.getByText(new RegExp(`${PECA} ficou no mecanismo`)).first(), 'o mestre lê que a mola saiu da mochila e ficou no mecanismo').toBeVisible({ timeout: ESPERA })
})
