// O MAPA DE DENTRO DO VEÍCULO (veículos, V1, 26/12/2026), do jeito que o dono joga, só por cliques: o mestre e três jogadoras
// pela LAN de mentira (helpers/lanDeMentira.ts).
//
// O QUE PROVA:
//   1. O mestre marca o navio como veículo, escreve 20 lugares, clica em "Criar mapa de dentro", vai para dentro, desenha o
//      convés e volta.
//   2. A Ana sobe e dirige. A Bia e o Caio tocam a porta do navio, leem "Entrar" e chegam ao convés. A ficha do mestre diz quem
//      vai por fora e quem está dentro.
//   3. A Ana passa pela barra e leva o navio à Ilha. A Bia e o Caio seguem no convés, sem aviso nenhum.
//   4. A Bia cai da rede e volta estando dentro.
//   5. Os dois saem: chegam à Ilha, ao lado do navio, e não ao Porto.
//   6. O mestre manda apagar o navio com a Bia dentro de novo: a pergunta diz quem está lá, e "Tirar todos aqui" a tira antes.
//   7. No fio: quem está dentro não recebe nome nem id das cenas de fora; quem está na rua, nem lotação nem quem está dentro.
// VISTA VERMELHA: VEICULO_SEM_CONSERTO=1 devolve o defeito de antes (o pino preso não atravessa com o veículo): cai no passo 5.
// COMO RODAR: npx playwright test e2e/veiculo-mapa-de-dentro.spec.ts --workers=1 --trace=off
// Fotos (só layout, dados inventados): VEICULO_FOTOS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { PIN_HEAD_OFFSET } from '../src/lib/pins'
import type { MapData, Pin, Token } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(async () => { await fecharAsJogadoras() })

const AVENTURA = 'TESTE Navio'
const FOTOS = process.env.VEICULO_FOTOS ?? ''
const G = 64
const ESPERA = 30_000
const meio = (casa: number): number => casa * G + G / 2

/** Os nomes que só existem de um lado. O do convés sai do nome do navio, que está na rua. */
const PORTO = 'Cais Velho'
const ILHA = 'Ilha do Farol'
const NAVIO = 'Andorinha'
const CONVES = `${NAVIO} por dentro`

function disco(): Record<string, string> {
  const ficha = (id: string, name: string, x: number, y: number, extra: Partial<Token>): Token => ({ id, characterId: null, name, x: meio(x), y: meio(y), size: 1, image: null, ...extra })
  const cena = (id: string, nome: string, tokens: Token[], pins: Pin[]): MapData => ({
    ...createEmptyMap(id, nome, 18, 12, G),
    floor: [{ id: `chao-${id}`, shape: { kind: 'rect', cx: 9 * G, cy: 6 * G, w: 18 * G, h: 12 * G }, op: 'add', modifiers: {} }],
    tokens,
    pins,
  })
  const barra = (id: string, x: number, y: number, description: string, destino: Pin['destino']): Pin => ({ id, x: meio(x), y: meio(y), kind: 'viagem', description, image: null, passagem: 'livre', destino })
  const porto = cena(
    'map_navio',
    PORTO,
    [
      ficha('tok-navio', NAVIO, 8, 5, { size: 4, color: '#7a4a24' }),
      ficha('tok-ana', 'Rute', 5, 6, { color: '#3c8cff' }),
      ficha('tok-bia', 'Lia', 11, 7, { color: '#e0a030' }),
      ficha('tok-caio', 'Tomé', 11, 8, { color: '#3aa860' }),
    ],
    [barra('pino-barra', 5, 7, 'Barra do porto', { sceneId: 's2', pinId: 'pino-farol' })],
  )
  const ilha = cena('map_ilha', ILHA, [], [barra('pino-farol', 6, 6, 'Praia do farol', { sceneId: 's1', pinId: 'pino-barra' })])
  const aventura = {
    version: 1, id: 'adv_navio', name: AVENTURA, startSceneId: 's1',
    scenes: [{ id: 's1', name: PORTO, file: 'map.json' }, { id: 's2', name: ILHA, file: 'ilha.json' }],
  }
  return {
    'C:/appdata/maps/map_navio/map.json': serializeMap(porto),
    'C:/appdata/maps/map_navio/ilha.json': serializeMap(ilha),
    'C:/appdata/maps/map_navio/adventure.json': JSON.stringify(aventura),
  }
}

interface NoMestre {
  /** Onde cada ficha está: nome da ficha → nome da cena. */
  onde: Record<string, string>
  fichas: Record<string, { x: number; y: number }>
  /** Os pinos, pelo texto. */
  pinos: Record<string, { x: number; y: number; cena: string; preso: boolean }>
}

/** Só lê, na máquina do mestre: as fichas e os pinos de todas as cenas. */
const noMestre = (mestre: Page): Promise<NoMestre> => mestre.evaluate(async () => {
  const achar = (caminho: string) => performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === caminho) ?? caminho
  const { useAdventureStore, hostWorldOf } = await import(/* @vite-ignore */ achar('/src/stores/adventureStore.ts'))
  const { useMapStore } = await import(/* @vite-ignore */ achar('/src/stores/mapStore.ts'))
  const mundo = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
  const saida: NoMestre = { onde: {}, fichas: {}, pinos: {} }
  for (const cena of [mundo.open, ...mundo.background]) {
    for (const t of cena.map.tokens) { saida.onde[t.name] = cena.name; saida.fichas[t.name] = { x: t.x, y: t.y } }
    for (const p of cena.map.pins) saida.pinos[p.description] = { x: p.x, y: p.y, cena: cena.name, preso: p.presoA !== undefined }
  }
  return saida
})

async function nasDuasTelas(pagina: Page, nome: string): Promise<void> {
  const antes = pagina.viewportSize()
  if (FOTOS === '' || antes === null) return
  await pagina.bringToFront()
  for (const [largura, altura] of [[1280, 800], [1920, 1080]] as const) {
    await pagina.setViewportSize({ width: largura, height: altura })
    await pagina.waitForTimeout(700)
    await fotoEm(FOTOS, pagina, `${nome}-${largura}`)
  }
  await pagina.setViewportSize(antes)
  await pagina.waitForTimeout(400)
}

test('o mestre cria o convés, dois entram, a piloto leva o navio à ilha, e os dois saem no porto novo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre ${e.message.slice(0, 300)}`))
  await mestre.setViewportSize({ width: 1500, height: 900 })
  if (process.env.VEICULO_SEM_CONSERTO === '1') {
    await mestre.route('**/src/lib/veiculo/pinosQueViajam.ts*', (rota) => rota.fulfill({
      contentType: 'text/javascript',
      body: 'export const pinosQueVaoJunto = () => []; export const semOsPinosQueForam = (map) => map; export const comDestinosAcertados = (map) => map; export const comOsPinosQueChegam = (map) => map;',
    }))
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: PORTO, codigo: 'NAVIO1', guardaAsGravacoes: true })

  const recebido: Record<string, string[]> = { ana: [], bia: [], caio: [] }
  const escutar = (quem: string): void => {
    const ws = rede.sockets.get(`c-${quem}`)
    if (ws === undefined) throw new Error('sem socket')
    const manda = ws.send.bind(ws)
    ws.send = (texto) => { recebido[quem]?.push(typeof texto === 'string' ? texto : texto.toString('utf8')); manda(texto) }
  }
  const entra = async (quem: 'ana' | 'bia' | 'caio', nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${quem}`, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    pagina.on('pageerror', (e) => erros.push(`${quem} ${e.message.slice(0, 300)}`))
    escutar(quem)
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    return pagina
  }
  const ana = await entra('ana', 'Ana', 'Rute')
  const bia = await entra('bia', 'Bia', 'Lia')
  const caio = await entra('caio', 'Caio', 'Tomé')
  await bia.waitForTimeout(2000)

  const tocarNoPino = async (pagina: Page, texto: string): Promise<void> => {
    const pino = (await noMestre(mestre)).pinos[texto]
    if (pino === undefined) throw new Error(`sem o pino ${texto}`)
    const p = await naTela(pagina, pino.x, pino.y - PIN_HEAD_OFFSET)
    await pagina.bringToFront()
    await pagina.mouse.move(p.x, p.y)
    await pagina.mouse.down()
    await pagina.waitForTimeout(120)
    await pagina.mouse.up()
  }
  const abrirVeiculo = async (): Promise<void> => {
    await mestre.bringToFront()
    await pickTool(mestre, 'Selecionar')
    const navio = (await noMestre(mestre)).fichas[NAVIO]
    if (navio === undefined) throw new Error('sem o navio')
    const p = await naTela(mestre, navio.x, navio.y)
    await mestre.mouse.click(p.x, p.y)
    const cartao = mestre.getByRole('button', { name: /^Veículo/ })
    await expect(cartao).toBeVisible()
    if (!(await mestre.getByText('Esta ficha é um veículo').isVisible())) await cartao.click()
  }

  const irACena = async (nome: string): Promise<void> => {
    await mestre.bringToFront()
    await mestre.getByRole('tab', { name: 'Cenas', exact: true }).click()
    await mestre.locator('.lb-cenas__nome').filter({ hasText: nome }).first().click()
    await mestre.waitForTimeout(800)
  }

  // 1. O mestre: veículo, 20 lugares, mapa de dentro, desenha o convés e volta.
  await abrirVeiculo()
  await mestre.getByRole('checkbox', { name: 'Esta ficha é um veículo' }).click()
  const lugares = mestre.getByRole('textbox', { name: 'Lugares do veículo' })
  for (const quantos of ['12', '8', '20']) {
    await lugares.click()
    await lugares.pressSequentially(quantos, { delay: 40 })
    await lugares.press('Enter')
    await expect(lugares).toHaveValue(quantos)
    await lugares.blur()
  }
  await expect(mestre.getByText('20 é o máximo.')).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-1-veiculo')
  await mestre.getByRole('button', { name: 'Criar mapa de dentro' }).click()
  const irParaDentro = mestre.getByRole('button', { name: 'Ir para dentro' })
  await expect(irParaDentro).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-2-com-mapa')
  await irParaDentro.click()
  await expect(mestre.getByText(CONVES).first()).toBeVisible()
  await pickTool(mestre, 'Sala')
  const canto = await naTela(mestre, 4 * G, 2 * G)
  const oposto = await naTela(mestre, 14 * G, 10 * G)
  await mestre.mouse.move(canto.x, canto.y)
  await mestre.mouse.down()
  await mestre.mouse.move(oposto.x, oposto.y, { steps: 12 })
  await mestre.mouse.up()
  await nasDuasTelas(mestre, 'mestre-3-conves')
  await pickTool(mestre, 'Selecionar')
  await irACena(PORTO)
  await expect.poll(async () => (await noMestre(mestre)).pinos.Entrada?.cena).toBe(PORTO)

  // 2. A Ana sobe e dirige; a Bia e o Caio entram pela porta.
  await ana.bringToFront()
  await ana.getByRole('button', { name: 'Subir no veículo' }).click()
  await expect(ana.getByText(/^(Você dirige|No veículo · motorista)$/)).toBeVisible({ timeout: ESPERA })
  for (const [pagina, ficha] of [[bia, 'Lia'], [caio, 'Tomé']] as const) {
    await tocarNoPino(pagina, 'Entrada')
    const entrar = pagina.getByRole('button', { name: 'Entrar', exact: true })
    await expect(entrar).toBeVisible()
    if (ficha === 'Lia') await nasDuasTelas(pagina, 'bia-1-entrar')
    await entrar.click()
    await expect.poll(async () => (await noMestre(mestre)).onde[ficha], { timeout: ESPERA }).toBe(CONVES)
  }
  await bia.waitForTimeout(1500)
  await nasDuasTelas(bia, 'bia-2-dentro')
  await abrirVeiculo()
  await expect(mestre.getByText('3 de 20 lugares ocupados, 2 por dentro.')).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-4-quem-esta-dentro')

  // 3. A piloto leva o navio à Ilha. No convés, nada muda.
  const antesDaViagem = { bia: recebido.bia?.length ?? 0, caio: recebido.caio?.length ?? 0 }
  await tocarNoPino(ana, 'Barra do porto')
  await ana.getByRole('button', { name: 'Passar', exact: true }).click()
  await expect.poll(async () => (await noMestre(mestre)).onde[NAVIO], { timeout: ESPERA }).toBe(ILHA)
  const naIlha = await noMestre(mestre)
  expect(naIlha.onde).toMatchObject({ Rute: ILHA, Lia: CONVES, Tomé: CONVES })
  await ana.waitForTimeout(1500)
  await nasDuasTelas(ana, 'ana-1-na-ilha')
  for (const quem of ['bia', 'caio'] as const) {
    expect((recebido[quem] ?? []).slice(antesDaViagem[quem]).filter((texto) => /scene\.changed|snapshot/.test(texto)), `${quem} no convés não é avisada da viagem`).toEqual([])
  }

  // 4. A Bia cai da rede e volta, estando dentro.
  await bia.bringToFront()
  // A sala avisa o mestre da queda, como a de verdade: sem isso a volta em menos de 6 s cai em "Esta conexão já entrou".
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-bia', event: 'disconnected' }))
  await bia.reload({ waitUntil: 'commit', timeout: 90_000 })
  await expect(bia.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 90_000 })
  escutar('bia')
  await bia.waitForTimeout(1500)
  expect((await noMestre(mestre)).onde.Lia).toBe(CONVES)

  // 5. Os dois saem onde o navio está agora.
  for (const [pagina, ficha] of [[bia, 'Lia'], [caio, 'Tomé']] as const) {
    await tocarNoPino(pagina, 'Saída')
    await pagina.getByRole('button', { name: 'Passar', exact: true }).click()
    await expect.poll(async () => (await noMestre(mestre)).onde[ficha], { timeout: ESPERA, message: `${ficha} sai onde o navio está` }).toBe(ILHA)
    const { fichas } = await noMestre(mestre)
    const dela = fichas[ficha]
    const navio = fichas[NAVIO]
    if (dela === undefined || navio === undefined) throw new Error('sem as fichas')
    expect(Math.max(Math.abs(dela.x - navio.x), Math.abs(dela.y - navio.y)) / G, `${ficha} ao lado do navio`).toBeLessThanOrEqual(4)
  }
  await bia.waitForTimeout(1500)
  await nasDuasTelas(bia, 'bia-3-saiu-na-ilha')

  // 6. A Bia entra de novo, e o mestre manda apagar o navio.
  await tocarNoPino(bia, 'Entrada')
  await bia.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect.poll(async () => (await noMestre(mestre)).onde.Lia, { timeout: ESPERA }).toBe(CONVES)
  await irACena(ILHA)
  await abrirVeiculo()
  await mestre.locator('.lb-editor__canvas canvas').first().hover()
  await mestre.keyboard.press('Delete')
  const pergunta = mestre.getByRole('alertdialog')
  await expect(pergunta).toContainText('1 pessoa está dentro')
  await expect(mestre.getByText('Token apagado'), 'nada saiu ainda').toHaveCount(0)
  await nasDuasTelas(mestre, 'mestre-5-apagar')
  await pergunta.getByRole('button', { name: 'Cancelar' }).click()
  expect((await noMestre(mestre)).onde[NAVIO]).toBe(ILHA)
  await mestre.keyboard.press('Delete')
  await pergunta.getByRole('button', { name: 'Tirar todos aqui' }).click()
  await expect.poll(async () => (await noMestre(mestre)).onde, { timeout: ESPERA }).toEqual({ Rute: ILHA, Lia: ILHA, Tomé: ILHA })

  // 7. O fio, do começo ao fim.
  const doConves = (quem: string): string[] => (recebido[quem] ?? []).filter((texto) => texto.includes('"Saída"'))
  expect(doConves('bia').length, 'a Bia recebeu o convés').toBeGreaterThan(0)
  for (const quem of ['bia', 'caio']) {
    expect(doConves(quem).filter((texto) => [PORTO, ILHA, 'Barra do porto', 'Praia do farol', 'tok-navio', 'tok-ana', 'Rute', 'map_navio', 'map_ilha'].some((isca) => texto.includes(isca))), `dentro, nada de fora para ${quem}`).toEqual([])
  }
  expect((recebido.ana ?? []).filter((texto) => ['lugares', 'passageiros', '"entrada"', CONVES, '"Saída"', 'destino'].some((isca) => texto.includes(isca))), 'na rua, nem lotação nem o convés').toEqual([])
  expect(erros).toEqual([])
})
