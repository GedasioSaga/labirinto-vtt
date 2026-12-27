// O OBJETO QUE VIRA VEÍCULO (veículos, V3, 26/12/2026), do jeito que o dono joga, só por cliques: o mestre e duas jogadoras pela
// LAN de mentira (helpers/lanDeMentira.ts).
//
// O QUE PROVA:
//   1. O mestre clica no carro que já está no mapa e em "Virar veículo"; faz o mesmo com o bote que está na água.
//   2. A Bia sobe e dirige: o carro vira para onde ela anda, nas telas das duas, e o corpo inteiro bate na parede (o vão de uma
//      casa, por onde ela passa a pé, segura o carro). Com o carro ainda na mão, ele inteiro já está embaixo dela, virado.
//   3. O Caio sobe no bote e anda na água. Encosta na margem; mandado para a rua, o bote fica e o Caio lê por quê; "Descer" o
//      põe em terra. O mestre solta o bote na chave "Só anda na água".
//   4. A Bia desce ao lado. "Virar objeto de novo" devolve o carro parado onde está; Ctrl+Z o faz veículo outra vez.
// VISTA VERMELHA: CARRO_SEM_GIRO=1 faz o corpo andar sem virar: cai no passo 2.
// COMO RODAR: npx playwright test e2e/veiculo-objeto-vira.spec.ts --workers=1 --trace=off
// Fotos (só layout, dados inventados): VIRA_FOTOS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token, Wall } from '../src/types/map'
import { coresNoChao, fotoEm, naTela, type Cor } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(async () => { await fecharAsJogadoras() })

const FOTOS = process.env.VIRA_FOTOS ?? ''
const G = 64
const ESPERA = 30_000
const meio = (casa: number): number => casa * G + G / 2

const RUA = 'Rua do Cais'
const CARRO = { x: 4, y: 2 }
const BOTE = { x: 4, y: 10 }

function disco(): Record<string, string> {
  const ficha = (id: string, name: string, x: number, y: number, color: string): Token => ({ id, characterId: null, name, x: meio(x), y: meio(y), size: 1, image: null, color })
  const objeto = (id: string, mobilia: Prop['mobilia'], onde: { x: number; y: number }): Prop => ({ id, src: '', x: meio(onde.x), y: meio(onde.y), width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia })
  const muro = (id: string, y1: number, y2: number): Wall => ({ id, x1: 13 * G, y1: y1 * G, x2: 13 * G, y2: y2 * G, blocksLight: false, blocksMove: true, door: null })
  const rua: MapData = {
    ...createEmptyMap('map_rua', RUA, 18, 12, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 9 * G, cy: 6 * G, w: 18 * G, h: 12 * G }, op: 'add', modifiers: {} }],
    aguas: [{ id: 'mar', tipo: 'lago', reto: true, cor: '#2f6f8f', barra: true, pontos: [{ x: 0, y: 9 * G }, { x: 12 * G, y: 9 * G }, { x: 12 * G, y: 12 * G }, { x: 0, y: 12 * G }] }],
    // Um vão de uma casa na linha do carro (y = 5): a pé passa, o carro não.
    walls: [muro('m1', 0, 5), muro('m2', 6, 12)],
    props: [objeto('obj-carro', 'carroModerno', CARRO), objeto('obj-bote', 'bote', BOTE)],
    tokens: [ficha('tok-bia', 'Lia', 4, 4, '#e0a030'), ficha('tok-caio', 'Tomé', 4, 8, '#3aa860')],
  }
  const aventura = { version: 1, id: 'adv_rua', name: 'TESTE Rua', startSceneId: 's1', scenes: [{ id: 's1', name: RUA, file: 'map.json' }] }
  return { 'C:/appdata/maps/map_rua/map.json': serializeMap(rua), 'C:/appdata/maps/map_rua/adventure.json': JSON.stringify(aventura) }
}

interface NoMestre {
  fichas: Record<string, { x: number; y: number; rotation: number; corpo: boolean; aBordo: number; soNaAgua: boolean }>
  objetos: Record<string, { x: number; y: number; rotation: number; width: number; height: number }>
}

/** Só lê, na máquina do mestre: as fichas e os objetos da cena aberta. */
const noMestre = (mestre: Page): Promise<NoMestre> => mestre.evaluate(async () => {
  const achar = (caminho: string) => performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === caminho) ?? caminho
  const { useMapStore } = await import(/* @vite-ignore */ achar('/src/stores/mapStore.ts'))
  const { map } = useMapStore.getState()
  const saida: NoMestre = { fichas: {}, objetos: {} }
  for (const t of map.tokens) saida.fichas[t.name] = { x: t.x, y: t.y, rotation: t.rotation ?? 0, corpo: t.corpo !== undefined, aBordo: t.veiculo?.passageiros?.length ?? 0, soNaAgua: t.veiculo?.soNaAgua === true }
  for (const p of map.props) saida.objetos[p.id] = { x: p.x, y: p.y, rotation: p.rotation ?? 0, width: p.width, height: p.height }
  return saida
})

const tocar = async (pagina: Page, x: number, y: number): Promise<void> => {
  const p = await naTela(pagina, x, y)
  await pagina.bringToFront()
  await pagina.mouse.move(p.x, p.y)
  await pagina.mouse.down()
  await pagina.waitForTimeout(120)
  await pagina.mouse.up()
}
/** Arrasta a ficha até a casa, com o mouse. `naMao`: o que se confere antes de soltar. */
const levar = async (mestre: Page, pagina: Page, ficha: string, casa: { x: number; y: number }, naMao?: () => Promise<void>): Promise<void> => {
  const onde = (await noMestre(mestre)).fichas[ficha]
  if (onde === undefined) throw new Error(`sem ${ficha}`)
  await pagina.bringToFront()
  const de = await naTela(pagina, onde.x, onde.y)
  const ate = await naTela(pagina, meio(casa.x), meio(casa.y))
  await pagina.mouse.move(de.x, de.y)
  await pagina.mouse.down()
  await pagina.waitForTimeout(150)
  await pagina.mouse.move(ate.x, ate.y, { steps: 14 })
  await pagina.waitForTimeout(150)
  await naMao?.()
  await pagina.mouse.up()
}
const diferenca = (a: Cor | undefined, b: Cor | undefined): number => Math.max(...[0, 1, 2].map((c) => Math.abs((a?.[c] ?? 0) - (b?.[c] ?? 255))))
const foto = async (pagina: Page, nome: string): Promise<void> => {
  if (FOTOS === '') return
  await pagina.bringToFront()
  await pagina.waitForTimeout(500)
  await fotoEm(FOTOS, pagina, nome)
}

test('o carro e o bote do mapa viram veículo; as jogadoras sobem e dirigem, e o carro volta a ser objeto', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre ${e.message.slice(0, 300)}`))
  await mestre.setViewportSize({ width: 1500, height: 900 })
  if (process.env.CARRO_SEM_GIRO === '1') {
    await mestre.route('**/src/regras/veiculo/passoDoCorpo.ts*', async (rota) => {
      const resposta = await rota.fetch()
      const antes = await resposta.text()
      const depois = antes.replace(/(export function rotacaoNoDestino\([^)]*\)[^{]*\{)/, '$1 return veiculo.rotation ?? 0;')
      if (depois === antes) throw new Error('a vista vermelha não achou o trecho')
      await rota.fulfill({ response: resposta, body: depois })
    })
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: RUA, codigo: 'CARRO1', guardaAsGravacoes: true })

  // 1. O mestre converte os dois, pela ficha do objeto.
  const converter = async (onde: { x: number; y: number }, passo: string): Promise<void> => {
    await pickTool(mestre, 'Selecionar')
    await tocar(mestre, meio(onde.x), meio(onde.y))
    const virar = mestre.getByRole('button', { name: 'Virar veículo', exact: true })
    const secao = mestre.getByRole('button', { name: /^Veículo/ })
    await expect(virar.or(secao).first()).toBeVisible()
    if (!(await virar.isVisible())) await secao.first().click()
    await virar.scrollIntoViewIfNeeded()
    await foto(mestre, `${passo}-antes`)
    await virar.click()
    const voltar = mestre.getByRole('button', { name: 'Virar objeto de novo', exact: true })
    await expect(voltar.or(secao).first()).toBeVisible()
    if (!(await voltar.isVisible())) await secao.first().click()
    await expect(voltar).toBeVisible()
    await foto(mestre, `${passo}-depois`)
  }
  await converter(CARRO, 'mestre-1-carro')
  await converter(BOTE, 'mestre-2-bote')
  const convertidos = await noMestre(mestre)
  expect(convertidos.objetos).toEqual({})
  expect(convertidos.fichas['Carro moderno']).toMatchObject({ x: meio(CARRO.x), y: meio(CARRO.y), rotation: 90, corpo: true })

  // 2. A Bia sobe e dirige.
  const entra = async (quem: 'bia' | 'caio', nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${quem}`, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    pagina.on('pageerror', (e) => erros.push(`${quem} ${e.message.slice(0, 300)}`))
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    return pagina
  }
  /** Sobe e fica no volante: o primeiro a subir num carro vazio já o tem, ou o pega. */
  const sobeEDirige = async (pagina: Page): Promise<void> => {
    await pagina.bringToFront()
    await pagina.getByRole('button', { name: 'Subir no veículo' }).click()
    const vago = pagina.getByRole('button', { name: 'Dirigir', exact: true })
    const dirigindo = pagina.getByText('Você dirige')
    await expect(vago.or(dirigindo).first()).toBeVisible({ timeout: ESPERA })
    if (await vago.isVisible()) await vago.click()
    await expect(dirigindo.first()).toBeVisible({ timeout: ESPERA })
    await pagina.waitForTimeout(800)
  }
  const bia = await entra('bia', 'Bia', 'Lia')
  const caio = await entra('caio', 'Caio', 'Tomé')
  await bia.waitForTimeout(2000)
  await foto(bia, 'bia-1-perto')
  await sobeEDirige(bia)
  await foto(bia, 'bia-2-no-volante')
  const doCarro = async () => (await noMestre(mestre)).fichas['Carro moderno']
  expect(await doCarro()).toMatchObject({ x: meio(CARRO.x), y: meio(CARRO.y), aBordo: 1 })

  await levar(mestre, bia, 'Lia', { x: CARRO.x, y: 5 }, async () => {
    await foto(bia, 'bia-3a-na-mao')
    // O para-choque de antes virou rua, e o capô de agora está à frente dela, antes de qualquer resposta do mestre.
    const [deAntes, rua, capo] = await coresNoChao(bia, [{ x: 3.3 * G, y: 2.5 * G }, { x: 8.5 * G, y: 4.5 * G }, { x: 4.5 * G, y: 6.6 * G }], 6)
    expect(diferenca(deAntes, rua), 'o carro saiu do lugar com ela').toBeLessThan(25)
    expect(diferenca(capo, rua), 'e já aponta para baixo na mão').toBeGreaterThan(40)
    expect(await doCarro(), 'no mestre, nada andou').toMatchObject({ x: meio(CARRO.x), y: meio(CARRO.y), rotation: 90 })
  })
  await foto(bia, 'bia-3b-logo-que-soltou')
  /** O carro chegou onde a mão soltou, com a frente para onde ela ia: a curva do volante chega a uns poucos graus dela. */
  const chegou = async (x: number, y: number, rotation: number): Promise<boolean> => {
    const c = await doCarro()
    return c !== undefined && Math.hypot(c.x - meio(x), c.y - meio(y)) <= 3 && Math.abs((((c.rotation ?? 0) - rotation + 540) % 360) - 180) < 8
  }
  await expect.poll(() => chegou(CARRO.x, 5, 180), { timeout: ESPERA, message: 'desceu a rua e o desenho aponta para baixo' }).toBe(true)
  await foto(bia, 'bia-3-para-baixo')
  await foto(caio, 'caio-1-ve-o-carro')
  await levar(mestre, bia, 'Lia', { x: 9, y: 5 })
  await expect.poll(() => chegou(9, 5, 90), { timeout: ESPERA }).toBe(true)
  await foto(bia, 'bia-4-para-a-direita')
  await levar(mestre, bia, 'Lia', { x: 15, y: 5 })
  await bia.waitForTimeout(2500)
  const naParede = await doCarro()
  // O para-choque encosta: a parede segura 92% da pegada (`PARTE_QUE_BATE`, em `regras/veiculo/passoDoCorpo.ts`).
  expect((naParede?.x ?? 0) + 1.5 * G * 0.92, 'o carro para na parede').toBeLessThanOrEqual(13 * G + 1)
  expect((naParede?.x ?? 0) + 1.5 * G, 'encostado nela, e não de volta ao começo').toBeGreaterThan(12.5 * G)
  await foto(bia, 'bia-5-no-vao')

  // 3. O Caio leva o bote pela água.
  await sobeEDirige(caio)
  await levar(mestre, caio, 'Tomé', { x: 8, y: BOTE.y })
  await expect.poll(async () => Math.round(((await noMestre(mestre)).fichas.Bote?.x ?? 0) / G - 0.5), { timeout: ESPERA }).toBe(8)
  expect(Math.abs(((await noMestre(mestre)).fichas.Bote?.rotation ?? 0) - 90), 'a proa segue apontando para onde ele rema').toBeLessThan(3)
  await foto(caio, 'caio-2-no-bote')
  await foto(mestre, 'mestre-3-os-dois-andando')
  const doBote = async () => (await noMestre(mestre)).fichas.Bote
  await levar(mestre, caio, 'Tomé', { x: 8, y: 9 })
  await expect.poll(async () => Math.abs(((await doBote())?.y ?? 0) - meio(9)) <= 3, { timeout: ESPERA, message: 'encostou na margem' }).toBe(true)
  await caio.waitForTimeout(600)
  // A mão passa da margem, o bote fica, e ela lê por quê; ao soltar ele continua onde parou.
  await levar(mestre, caio, 'Tomé', { x: 8, y: 6 }, async () => {
    await expect(caio.getByText('O bote não sai da água')).toBeVisible()
    await foto(caio, 'caio-3-nao-sai-da-agua')
  })
  await caio.waitForTimeout(1200)
  const naMargem = await doBote()
  expect(naMargem).toMatchObject({ soNaAgua: true })
  expect((naMargem?.y ?? 0) / G, 'encostado na margem').toBeGreaterThan(8.4)
  await caio.getByRole('button', { name: 'Descer do veículo' }).click()
  await expect.poll(async () => (await doBote())?.aBordo, { timeout: ESPERA }).toBe(0)
  expect((await noMestre(mestre)).fichas['Tomé']?.y, 'em terra firme').toBeLessThan(9 * G)
  await foto(caio, 'caio-4-em-terra')
  await mestre.bringToFront()
  await pickTool(mestre, 'Selecionar')
  await tocar(mestre, naMargem?.x ?? 0, naMargem?.y ?? 0)
  const presoNaAgua = mestre.getByRole('checkbox', { name: 'Só anda na água' })
  if (!(await presoNaAgua.isVisible())) await mestre.getByRole('button', { name: /^Veículo/ }).first().click()
  await expect(presoNaAgua).toBeChecked()
  await presoNaAgua.scrollIntoViewIfNeeded()
  await foto(mestre, 'mestre-3b-a-chave')
  await presoNaAgua.click()
  await expect.poll(async () => (await doBote())?.soNaAgua).toBe(false)

  // 4. A Bia desce, e o mestre devolve o objeto.
  await bia.bringToFront()
  await bia.getByRole('button', { name: 'Descer do veículo' }).click()
  await expect.poll(async () => (await doCarro())?.aBordo, { timeout: ESPERA }).toBe(0)
  const aPe = (await noMestre(mestre)).fichas.Lia
  expect(Math.abs((aPe?.y ?? 0) - meio(5)), 'desceu para o lado, fora do carro').toBeGreaterThanOrEqual(0.75 * G)
  await foto(bia, 'bia-6-desceu')
  const parado = await doCarro()
  await mestre.bringToFront()
  await pickTool(mestre, 'Selecionar')
  await tocar(mestre, (parado?.x ?? 0) - G, parado?.y ?? 0)
  const voltar = mestre.getByRole('button', { name: 'Virar objeto de novo', exact: true })
  if (!(await voltar.isVisible())) await mestre.getByRole('button', { name: /^Veículo/ }).first().click()
  await voltar.click()
  // O giro é o de quem dirigiu: o desenho do carro aponta para a direita (90 graus) quando o objeto está em 0.
  const giro = Math.round(((parado?.rotation ?? 0) + 270) * 10) / 10 % 360
  await expect.poll(async () => (await noMestre(mestre)).objetos['obj-carro']).toEqual({ x: parado?.x, y: parado?.y, rotation: expect.closeTo(giro, 1), width: 3 * G, height: 1.5 * G })
  expect(await doCarro()).toBeUndefined()
  await foto(mestre, 'mestre-4-objeto-de-novo')
  await mestre.keyboard.press('Control+z')
  await expect.poll(async () => (await doCarro())?.corpo).toBe(true)
  expect(erros).toEqual([])
})
