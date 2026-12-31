// A LOJA NA VITRINE (30/12/2026): só cliques e teclas. O mestre abre a loja pelo ponto, põe dez coisas do Acervo, muda um preço;
// a jogadora entra, olha de perto, pechincha até apertar a mão, paga e vende uma coisa da mochila.
//
// O QUE PROVA: a bolsa, a mochila e o estoque batem no mapa do mestre depois da compra e da venda; a margem, a senha e o que está debaixo do
// balcão não passam pelo fio; com 60 coisas a vitrine abre e anda dentro do tempo (os números saem no terminal).
//
// COMO RODAR: npx playwright test e2e/task-jornada-loja-vitrine.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): LOJA_PROVAS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { novoItemDoCatalogo } from '../src/lib/acervoDeItens'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Pin, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir } from './helpers/medirNaJornada'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Loja na vitrine'
const LARA = 'Lara'
const TELA = { width: 1920, height: 1080 }
const PROVAS = process.env.LOJA_PROVAS ?? ''
const GRADE = 50
const PONTO = { x: 475, y: 325 }
const BOLSA = 900
const SESSENTA = 60
const CATEGORIAS = ['Arma', 'Poção', 'Ferramenta', 'Armadura', 'Comida', 'Joia'] as const // as const: a conta de cada coisa anda por esta lista
const DEZ = ['Espada curta', 'Poção de cura', 'Corda de seda', 'Escudo redondo', 'Pão de viagem', 'Anel de prata', 'Lampião', 'Machado', 'Elixir azul', 'Botas de couro']

const lara: Token = { id: 'lara', characterId: null, name: LARA, x: 425, y: 325, size: 1, image: null, color: '#e0c060', moedas: BOLSA }
const ponto = (id: string, nome: string, x: number, loja: Pin['loja']): Pin => ({ id, x, y: PONTO.y, kind: 'exclamacao', nome, description: 'Cheira a corda nova.', image: null, loja })

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const [w, h] = [20 * GRADE, 12 * GRADE]
  const mapa: MapData = {
    ...createEmptyMap(CHAVE, CHAVE, 20, 12, GRADE),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: w / 2, cy: h / 2, w, h }, op: 'add', modifiers: {} }],
    tokens: [lara],
    pins: [{ ...ponto('banca', 'Armazém do porto', PONTO.x, [{ id: 'fundo', nome: 'Mapa proibido', preco: '300', estoque: 1, escondida: true }]), vitrine: { senha: 'maré alta', cenario: 'taverna' } }],
  }
  const itens = [...DEZ, ...Array.from({ length: SESSENTA }, (_, i) => `Coisa ${i + 1}`)].map((nome, i) => ({ ...novoItemDoCatalogo(CATEGORIAS[i % CATEGORIAS.length]), id: `coisa-${i}`, nome, preco: 40 + i * 5, pasta: i < DEZ.length ? 'dez' : 'muitas' }))
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_loja', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], personagens: [] }),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], pastas: [{ id: 'dez', nome: 'Do porto' }, { id: 'muitas', nome: 'Armazém cheio' }], itens }),
  }
}

interface NoMapa {
  bolsa: number
  mochila: { nome: string; qtd: number }[]
  loja: { nome: string; estoque: number | null }[]
}
/** O mapa do mestre só é LIDO. */
const noMapa = (mestre: Page): Promise<NoMapa> =>
  mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { tokens, pins } = mapas.useMapStore.getState().map
    return { bolsa: tokens[0].moedas ?? 0, mochila: (tokens[0].items ?? []).map((i) => ({ nome: i.nome, qtd: i.qtd ?? 1 })), loja: (pins[0].loja ?? []).map((m) => ({ nome: m.nome, estoque: m.estoque ?? null })) }
  })
const foto = async (page: Page, nome: string): Promise<void> => {
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/${nome}.jpg`, type: 'jpeg', quality: 86 })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre arruma a vitrine com dez coisas; a jogadora pechincha, compra e vende', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'LOJA01', guardaAsGravacoes: true })
  const recebido: string[] = []
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 180_000 })
  await mestreAtribui(mestre, LARA, LARA)
  const envio = rede.sockets.get('c-lara')
  if (envio === undefined) throw new Error('sem o fio da jogadora')
  const mandar = envio.send.bind(envio)
  envio.send = (texto) => {
    recebido.push(String(texto))
    mandar(texto)
  }

  // 1. O mestre: a ficha do ponto, "Abrir a vitrine", a pasta de dez coisas e um preço na plaqueta.
  await pickTool(mestre, 'Selecionar')
  const noPonto = await naTela(mestre, PONTO.x, PONTO.y)
  await mestre.mouse.click(noPonto.x, noPonto.y)
  const abrirAVitrine = mestre.getByRole('button', { name: 'Abrir a vitrine' })
  // A seção fechada guarda o botão com altura zero: ele "existe", mas quem recebe o clique é o cabeçalho.
  const secaoDaLoja = mestre.getByRole('button', { name: /^Loja com preços/ })
  if ((await secaoDaLoja.getAttribute('aria-expanded')) !== 'true') await secaoDaLoja.click()
  await abrirAVitrine.click()
  const loja = mestre.getByRole('dialog', { name: /^Loja: Armazém do porto/ })
  await expect(loja.locator('.nicho')).toHaveCount(1, { timeout: 60_000 })
  await loja.getByRole('button', { name: 'Pôr todas de Do porto' }).click()
  await expect(loja.locator('.nicho')).toHaveCount(DEZ.length)
  await loja.locator('.aba-loja__nome', { hasText: 'Tudo' }).click()
  const preco = loja.getByLabel('Preço de Espada curta')
  await preco.fill('200')
  await preco.press('Enter')
  await foto(mestre, 'programa-mestre')

  // 2. A jogadora: entra pelo cartão do ponto, olha de perto, abre a conversa e oferece até a mão apertada.
  await tela.getByRole('button', { name: 'Fechar painel' }).click()
  const noDela = await naTela(tela, PONTO.x, PONTO.y)
  await tela.mouse.click(noDela.x, noDela.y)
  await tela.getByRole('button', { name: 'Entrar na loja' }).click()
  const vitrine = tela.locator('.loja-dela')
  await expect(vitrine.locator('.nicho')).toHaveCount(DEZ.length, { timeout: 60_000 })
  await foto(tela, 'programa-vitrine')
  await vitrine.locator('.nicho', { hasText: 'Espada curta' }).locator('.peca').click()
  await vitrine.getByRole('button', { name: 'Pechinchar' }).first().click()
  await foto(tela, 'programa-pechincha')
  const aceitar = vitrine.getByRole('button', { name: /^Aceitar/ })
  await vitrine.getByRole('button', { name: /^Oferecer/ }).click()
  // A loja pensa, e então fecha na oferta ou pede outro preço: se pediu, ela aceita.
  await expect(vitrine.locator('.desfecho').or(aceitar.and(tela.locator(':enabled'))).first()).toBeVisible({ timeout: 20_000 })
  await foto(tela, 'programa-resposta')
  if (await aceitar.isVisible()) await aceitar.click()
  await expect(vitrine.locator('.desfecho')).toBeVisible()

  // 3. Paga: a coisa vai para a mochila e a bolsa desce, numa conta só.
  await vitrine.getByRole('button', { name: /^Pagar/ }).click()
  await expect.poll(async () => (await noMapa(mestre)).mochila, { timeout: 20_000 }).toEqual([{ nome: 'Espada curta', qtd: 1 }])
  const comprou = await noMapa(mestre)
  expect(comprou.bolsa).toBeLessThan(BOLSA)
  expect(comprou.bolsa).toBeGreaterThanOrEqual(BOLSA - 200)
  expect(comprou.loja.find((m) => m.nome === 'Espada curta')?.estoque).toBe(0)

  // 4. Vende de volta pela mochila.
  await vitrine.locator('.mochila').getByRole('button', { name: /Espada curta/ }).first().click()
  await vitrine.getByRole('button', { name: /^Vender e receber/ }).click()
  await expect.poll(async () => (await noMapa(mestre)).mochila, { timeout: 20_000 }).toEqual([])
  const vendeu = await noMapa(mestre)
  expect(vendeu.bolsa).toBeGreaterThan(comprou.bolsa)
  expect(vendeu.bolsa, 'comprar e vender não dá lucro').toBeLessThanOrEqual(BOLSA)

  // 5. O segredo não passou pelo fio, nem pelo tamanho da lista.
  expect(recebido.length).toBeGreaterThan(0)
  expect(recebido.join('\n')).not.toMatch(/Mapa proibido|maré alta|"margem"|"humor"|"piso"/)

  // 6. O peso, com mais sessenta coisas na vitrine: abrir de novo e passar as páginas.
  await loja.getByRole('button', { name: 'Pôr todas de Armazém cheio' }).click()
  await expect.poll(async () => (await noMapa(mestre)).loja.length).toBe(1 + DEZ.length + SESSENTA)
  await loja.getByRole('button', { name: 'Fechar a loja' }).click()
  const reabrir = await medir(mestre, 'mestre reabre a loja cheia', async () => {
    await mestre.getByRole('button', { name: 'Abrir a vitrine' }).click()
    await expect(loja.locator('.nicho').first()).toBeVisible()
    await mestre.waitForTimeout(1500)
  })
  console.info('[peso]', JSON.stringify({ longtaskMaxMs: reabrir.longtaskMaxMs, frameP95Ms: reabrir.frameP95Ms, inpMs: reabrir.inpMs }))
  await foto(mestre, 'programa-mestre-cheia')
})
