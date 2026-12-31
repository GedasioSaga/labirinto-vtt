// A LOJA NA VITRINE (30/12/2026): só cliques e teclas. O mestre abre a loja pelo ponto, põe dez coisas do Acervo, muda um preço;
// a jogadora entra, olha de perto, pechincha até apertar a mão, paga, arrasta uma coisa da mochila e a vende. O mestre vê tudo na hora,
// espia a tela dela e desfaz a venda.
//
// O QUE PROVA: a bolsa, a mochila e o estoque batem no mapa do mestre depois da compra, da venda e do desfazer; a margem, a senha e o que
// está debaixo do balcão não passam pelo fio; com 60 imagens a vitrine abre e passa as páginas dentro do tempo, nas duas telas.
//
// COMO RODAR: npx playwright test e2e/task-jornada-loja-vitrine.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): LOJA_PROVAS=<pasta fora do repositório>
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { novoItemDoCatalogo } from '../src/lib/acervoDeItens'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Pin, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS, type Medida } from './helpers/medirNaJornada'
import { midiaDeMentira } from './helpers/midiaDeMentira'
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
/** O quadro e a abertura que o dono pediu para a loja cheia. */
const QUADRO_MS = 20
const ABRIR_MS = 500
const CATEGORIAS = ['Arma', 'Poção', 'Ferramenta', 'Armadura', 'Comida', 'Joia'] as const // as const: a conta de cada coisa anda por esta lista
const DEZ = ['Espada curta', 'Poção de cura', 'Corda de seda', 'Escudo redondo', 'Pão de viagem', 'Anel de prata', 'Lampião', 'Machado', 'Elixir azul', 'Botas de couro']

const idDaImagem = (i: number): string => `${(i + 1).toString(16).padStart(64, '0')}.webp`

/** Sessenta imagens recortadas (fundo transparente, 512 pontos), feitas na hora: a vitrine as abre, mede e pinta como as do mestre. */
async function sessentaImagens(browser: Browser): Promise<{ id: string; bytes: number[] }[]> {
  const pagina = await browser.newPage()
  const bytes = await pagina.evaluate(async (quantas) => {
    const LADO = 512
    const todas: number[][] = []
    for (let i = 0; i < quantas; i++) {
      const c = new OffscreenCanvas(LADO, LADO)
      const g = c.getContext('2d')
      if (g === null) throw new Error('sem canvas')
      const cor = (i * 47) % 360
      g.translate(LADO / 2, LADO / 2)
      g.beginPath()
      const pontas = 5 + (i % 7)
      for (let k = 0; k < pontas * 2; k++) {
        const raio = k % 2 === 0 ? 215 : 120 + (i % 5) * 16
        const a = (k / (pontas * 2)) * Math.PI * 2 - Math.PI / 2
        g.lineTo(Math.cos(a) * raio, Math.sin(a) * raio)
      }
      g.closePath()
      const tinta = g.createRadialGradient(-60, -70, 10, 0, 0, 230)
      tinta.addColorStop(0, `hsl(${cor} 70% 74%)`)
      tinta.addColorStop(1, `hsl(${(cor + 35) % 360} 55% 30%)`)
      g.fillStyle = tinta
      g.fill()
      g.clip()
      for (let k = 0; k < 900; k++) {
        const [x, y] = [((k * 7919 + i * 31) % LADO) - LADO / 2, ((k * 104729 + i * 17) % LADO) - LADO / 2]
        g.fillStyle = `hsl(${(cor + (k % 60)) % 360} 60% ${25 + (k % 50)}% / 0.35)`
        g.fillRect(x, y, 3 + (k % 9), 2 + (k % 5))
      }
      todas.push([...new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.9 })).arrayBuffer())])
    }
    return todas
  }, SESSENTA)
  await pagina.close()
  return bytes.map((b, i) => ({ id: idDaImagem(i), bytes: b }))
}

/** Do clique até `seletor` aparecer, no relógio da página (sem a espera do robô no meio). */
async function tempoAteAparecer(page: Page, seletor: string, clicar: () => Promise<void>): Promise<number> {
  await page.evaluate((s) => {
    Reflect.deleteProperty(window, '__apareceuEm')
    window.addEventListener('click', ({ timeStamp }) => {
      const olhar = (): void => {
        if (document.querySelector(s) === null) requestAnimationFrame(olhar)
        else Reflect.set(window, '__apareceuEm', performance.now() - timeStamp)
      }
      olhar()
    }, { capture: true, once: true })
  }, seletor)
  await clicar()
  const lido = await page.waitForFunction(() => Reflect.get(window, '__apareceuEm') as number | undefined)
  return Math.round(Number(await lido.jsonValue()))
}
/** Todas as peças da página já têm a foto pintada. */
const pintou = (loja: Locator): Promise<void> =>
  expect.poll(() => loja.locator('.nicho canvas').evaluateAll((fotos) => fotos.length > 0 && fotos.every((c) => c instanceof HTMLCanvasElement && (c.width !== 300 || c.height !== 150))), { timeout: 30_000 }).toBe(true)

/** Os limites da loja cheia. O tempo do quadro e a tarefa longa valem para a página inteira, do clique ao fim. */
function cobrar(quem: string, { longtaskMaxMs, frameP95Ms }: Medida, abriuEm?: number): void {
  expect.soft(longtaskMaxMs, `${quem}: nenhuma travada`).toBeLessThan(TAREFA_LONGA_MS)
  expect.soft(frameP95Ms, `${quem}: o quadro`).toBeLessThanOrEqual(QUADRO_MS)
  if (abriuEm !== undefined) expect.soft(abriuEm, `${quem}: abrir`).toBeLessThanOrEqual(ABRIR_MS)
}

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
  const itens = [...DEZ, ...Array.from({ length: SESSENTA }, (_, i) => `Coisa ${i + 1}`)].map((nome, i) => ({ ...novoItemDoCatalogo(CATEGORIAS[i % CATEGORIAS.length]), id: `coisa-${i}`, nome, preco: 40 + i * 5, pasta: i < DEZ.length ? 'dez' : 'muitas', ...(i < DEZ.length ? {} : { imagem: `midia:${idDaImagem(i - DEZ.length)}` }) }))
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
    return { bolsa: tokens[0].moedas ?? 0, mochila: (tokens[0].mochila ?? []).map((i) => ({ nome: i.nome, qtd: i.quantidade ?? 1 })), loja: (pins[0].loja ?? []).map((m) => ({ nome: m.nome, estoque: m.estoque ?? null })) }
  })
const foto = async (page: Page, nome: string): Promise<void> => {
  if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/${nome}.jpg`, type: 'jpeg', quality: 86 })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** O pano do balcão, na tela de 1920 x 1080: é desenho, sem elemento próprio que diga onde ele está. */
const PANO = { x: 960, y: 760 }

/** Leva uma coisa com o mouse, como a mão leva. */
async function arrastar(page: Page, de: Locator, ate: { x: number; y: number }): Promise<void> {
  const a = await de.boundingBox()
  if (a === null) throw new Error('nada para arrastar')
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: 14 })
  await page.mouse.up()
}

test('o mestre arruma a vitrine; a jogadora pechincha, compra e vende; o mestre vê na hora e desfaz; com 60 imagens não pesa', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const midia = await midiaDeMentira(mestre, await sessentaImagens(browser))
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'LOJA01', guardaAsGravacoes: true })
  const recebido: string[] = []
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 180_000 })
  tela.setDefaultTimeout(30_000)
  await mestreAtribui(mestre, LARA, LARA)
  await midia.servir(mestre)
  await midia.servir(tela)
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
  // A pasta vira prateleira; em "Tudo" conta também a que já estava lá, debaixo do balcão.
  await loja.locator('.aba-loja__nome', { hasText: 'Tudo' }).click()
  await expect(loja.locator('.nicho')).toHaveCount(1 + DEZ.length)
  const preco = loja.getByLabel('Preço de Espada curta')
  await preco.fill('200')
  await preco.press('Enter')
  await expect.poll(async () => (await noMapa(mestre)).loja.length).toBe(1 + DEZ.length)
  await pintou(loja)

  // 2. A jogadora: entra pelo cartão do ponto, olha de perto, abre a conversa e oferece até a mão apertada.
  await tela.getByRole('button', { name: 'Fechar painel' }).click()
  const noDela = await naTela(tela, PONTO.x, PONTO.y)
  await tela.mouse.click(noDela.x, noDela.y)
  // O primeiro toque lê o lugar; fechado, o cartão da loja vem atrás dele.
  await tela.getByRole('dialog', { name: 'Armazém do porto' }).getByRole('button', { name: 'Fechar' }).click()
  await tela.getByRole('button', { name: 'Entrar na loja' }).click()
  const vitrine = tela.locator('.loja-dela')
  await expect(vitrine.locator('.nicho')).toHaveCount(DEZ.length, { timeout: 60_000 })
  await pintou(vitrine)
  await foto(tela, 'programa-vitrine')
  await vitrine.locator('.nicho', { hasText: 'Espada curta' }).locator('.peca').click()
  await vitrine.getByRole('button', { name: 'Pôr na bandeja' }).click()
  await vitrine.getByRole('button', { name: 'Pechinchar' }).click()
  await expect(vitrine.getByRole('button', { name: /^Oferecer/ })).toBeEnabled()
  // O mestre vê a conversa enquanto ela acontece, e a tela dela como ela a vê.
  const aoVivo = loja.getByRole('region', { name: 'A loja ao vivo' })
  await expect(aoVivo.locator('.diario li').first()).toContainText('começou a pechinchar')
  await foto(mestre, 'programa-mestre')
  await aoVivo.getByRole('button', { name: `Ver a tela de ${LARA}` }).click()
  const espiada = mestre.getByRole('dialog', { name: `A tela de ${LARA}` })
  await expect(espiada.locator('.loja-dela .nicho').first()).toBeVisible()
  await foto(mestre, 'programa-mestre-ve-a-tela-dela')
  await espiada.getByRole('button', { name: 'Voltar à minha' }).click()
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

  // 4. Arrasta a espada da mochila para a bandeja e vende.
  await arrastar(tela, vitrine.locator('.mochila .coisa').first(), PANO)
  await vitrine.getByRole('button', { name: /^Vender e receber/ }).click()
  await expect.poll(async () => (await noMapa(mestre)).mochila, { timeout: 20_000 }).toEqual([])
  const vendeu = await noMapa(mestre)
  expect(vendeu.bolsa).toBeGreaterThan(comprou.bolsa)
  expect(vendeu.bolsa, 'comprar e vender não dá lucro').toBeLessThanOrEqual(BOLSA)

  // 5. O segredo não passou pelo fio, nem pelo tamanho da lista.
  const daLoja = recebido.filter((x) => x.includes('"type":"loja.'))
  expect(daLoja.length).toBeGreaterThan(0)
  expect(recebido.filter((x) => /Mapa proibido|maré alta/.test(x))).toEqual([])
  // A margem e o piso também são nomes de coisas da cena: estes três só se procuram no que é da loja.
  expect(daLoja.filter((x) => /"margem"|"humor"|"piso"/.test(x))).toEqual([])

  // 6. O diário do mestre conta a história, e desfazer a venda devolve as moedas e a coisa.
  await expect(aoVivo.locator('.diario li', { hasText: 'entrou na loja' })).toHaveCount(1)
  await aoVivo.getByRole('button', { name: /^Desfazer: Lara vendeu/ }).click()
  await expect.poll(async () => (await noMapa(mestre)).mochila).toEqual([{ nome: 'Espada curta', qtd: 1 }])
  expect((await noMapa(mestre)).bolsa).toBe(comprou.bolsa)

  // 7. O peso: mais sessenta coisas, cada uma com a imagem dela, nas duas telas. Reabrir, esperar pintar e passar as páginas.
  await loja.getByRole('button', { name: 'Pôr todas de Armazém cheio' }).click()
  await expect.poll(async () => (await noMapa(mestre)).loja.length).toBe(1 + DEZ.length + SESSENTA)
  await loja.getByRole('button', { name: 'Fechar a loja' }).click()
  await vitrine.getByRole('button', { name: 'Sair', exact: true }).click()
  const passear = async (page: Page, onde: Locator): Promise<void> => {
    await pintou(onde)
    for (let i = 0; i < 2; i++) {
      await onde.getByRole('button', { name: 'Próxima página' }).click()
      await pintou(onde)
      await page.waitForTimeout(400)
    }
  }
  let abriu = 0
  const doMestre = await medir(mestre, 'mestre, loja com 60 imagens', async () => {
    abriu = await tempoAteAparecer(mestre, '.loja-do-mestre .nicho', () => mestre.getByRole('button', { name: 'Abrir a vitrine' }).click())
    await passear(mestre, loja)
  })
  console.info('[peso] mestre abriu em', abriu, 'ms')
  cobrar('mestre', doMestre, abriu)
  await foto(mestre, 'programa-mestre-cheia')

  await tela.mouse.click(noDela.x, noDela.y)
  const dela = await medir(tela, 'jogadora, loja com 60 imagens', async () => {
    abriu = await tempoAteAparecer(tela, '.loja-dela .nicho', () => tela.getByRole('button', { name: 'Entrar na loja' }).click())
    await passear(tela, vitrine)
  })
  console.info('[peso] jogadora abriu em', abriu, 'ms')
  cobrar('jogadora', dela, abriu)
  await foto(tela, 'programa-vitrine-cheia')
})
