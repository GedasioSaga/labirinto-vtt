// O VOLANTE DO VEÍCULO (veículos, V2, 26/12/2026), do jeito que o dono joga, só por cliques: o mestre e três jogadoras pela LAN
// de mentira (helpers/lanDeMentira.ts).
//
// O QUE PROVA:
//   1. O mestre liga "Daqui se pilota" no timão do convés, e a ficha do navio diz que quem dirige é o NPC.
//   2. A Bia e o Caio entram e leem quem está no leme. A Bia vai até o timão e pede o lugar; o pedido chega na Caixa do mestre.
//   3. Ele deixa: a Bia vai para fora, no leme, e leva o navio. No convés, o Caio lê o nome dela.
//   4. A Bia oferece o leme a quem estiver lá dentro, sem saber quem é; o Caio aceita: ele vai para fora, e ela volta para o lado
//      do timão.
//   5. O Caio cai: em até 1 segundo a Bia lê que não há ninguém no leme, e o pega. O Caio volta e lê o nome dela.
//   6. A Bia larga e volta para o convés, ao lado do timão.
//   7. No fio: a Ana, que ficou na rua, não recebe nada do volante.
// Outra mesa, em batalha: na vez de quem dirige, os botões do leme ficam na linha de baixo do menu da vez, e nada dele fica
// coberto a 1280 x 720, 1280 x 800 e 1920 x 1080, com a lista de "Passar" aberta e com o painel aberto. (LEME_EM_COLUNA=1 devolve
// a coluna de antes: vista vermelha.)
// Terceira mesa: quem pilota leva o navio pelo pino a outra cena e volta; ela e o capitão chegam no mesmo lugar do casco, também
// com o cais em volta. Com a cena em pausa, a linha do leme diz que o jogo está em pausa. (VOLANTE_FORA_DO_CASCO=1 devolve a
// chegada de antes, ao lado do casco: vista vermelha.)
// Quarta mesa, em batalha: quem pegou o leme por fora e o passa segue no casco e na ordem da luta; quem o pegou lá de dentro volta
// para o lado do timão. Quem vai para dentro lê que saiu da ordem e quando volta, e o mestre também. (VOLANTE_SEMPRE_PARA_DENTRO=1
// devolve a regra de antes, todos para dentro: vista vermelha.)
// VISTA VERMELHA: VOLANTE_SEM_CONSERTO=1 faz quem caiu continuar segurando o leme: cai no passo 5.
// COMO RODAR: npx playwright test e2e/veiculo-volante.spec.ts --workers=1 --trace=off
// Fotos (só layout, dados inventados): VOLANTE_FOTOS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { PIN_HEAD_OFFSET } from '../src/lib/pins'
import type { MapData, Pin, Prop, Token, Wall } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(async () => { await fecharAsJogadoras() })

const FOTOS = process.env.VOLANTE_FOTOS ?? ''
const G = 64
const ESPERA = 30_000
const meio = (casa: number): number => casa * G + G / 2

const MAR = 'Cais Velho'
const CONVES = 'Convés'
const ILHA = 'Ilha do Farol'
const NAVIO = 'Andorinha'
const CAPITAO = 'Capitão Brás'
const TIMAO = { x: 12, y: 6 }

/**
 * Para a luta: o timão já ligado, ninguém a bordo, e a Lia e o Tomé com ficha de personagem (os que entram na batalha).
 * Para a viagem: a Lia já no leme, com o capitão a bordo, e a barra do cais que leva à ilha.
 */
function disco(mesa: 'volante' | 'luta' | 'viagem' = 'volante'): Record<string, string> {
  const [luta, viagem] = [mesa === 'luta', mesa === 'viagem']
  const ficha = (id: string, name: string, x: number, y: number, extra: Partial<Token>): Token => ({ id, characterId: null, name, x: meio(x), y: meio(y), size: 1, image: null, ...extra })
  const pino = (id: string, x: number, y: number, description: string, destino: Pin['destino'], extra: Partial<Pin> = {}): Pin => ({ id, x: meio(x), y: meio(y), kind: 'viagem', description, image: null, passagem: 'livre', destino, ...extra })
  const cena = (id: string, nome: string, resto: Partial<MapData>): MapData => ({
    ...createEmptyMap(id, nome, 18, 12, G),
    floor: [{ id: `chao-${id}`, shape: { kind: 'rect', cx: 9 * G, cy: 6 * G, w: 18 * G, h: 12 * G }, op: 'add', modifiers: {} }],
    ...resto,
  })
  const mar = cena('map_mar', MAR, {
    tokens: [
      { ...ficha('tok-navio', NAVIO, 8.5, 5.5, { size: 4, color: '#7a4a24', veiculo: { lugares: 8, entrada: 'pino-entrada', ...(luta ? {} : { passageiros: ['tok-bras', ...(viagem ? ['tok-bia'] : [])] }), ...(viagem ? { motorista: 'tok-bia' } : {}) } }) },
      ficha('tok-bras', CAPITAO, 8, 5, { color: '#a03838' }),
      ficha('tok-ana', 'Rute', 5, 9, { color: '#3c8cff' }),
      ficha('tok-bia', 'Lia', viagem ? 10 : 11, viagem ? 5 : 7, { color: '#e0a030', ...(luta ? { characterId: 'p-bia' } : {}) }),
      ficha('tok-caio', 'Tomé', 11, 8, { color: '#3aa860', ...(luta ? { characterId: 'p-caio' } : {}) }),
    ],
    pins: [pino('pino-entrada', 9, 7, 'Entrada', { sceneId: 's2', pinId: 'pino-saida' }, { presoA: 'tok-navio' }), ...(viagem ? [pino('barra', 12, 6, 'Barra do cais', { sceneId: 's3', pinId: 'farol' })] : [])],
  })
  const muro = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null })
  const ilha = cena('map_ilha', ILHA, { pins: [pino('farol', 9, 6, 'Praia do farol', { sceneId: 's1', pinId: 'barra' })], walls: [muro('n', 4, 2, 14, 2), muro('l', 14, 2, 14, 10), muro('s', 14, 10, 4, 10)] })
  const timao: Prop = { id: 'obj-timao', src: '', x: meio(TIMAO.x), y: meio(TIMAO.y), width: G, height: G, rotation: 0, linkedMapPath: null, mobilia: 'timao', ...(luta || viagem ? { comando: true } : {}) }
  const conves = cena('map_conves', CONVES, { pins: [pino('pino-saida', 6, 6, 'Saída', { sceneId: 's1', pinId: 'pino-entrada' })], props: [timao] })
  const aventura = {
    version: 1, id: 'adv_volante', name: 'TESTE Volante', startSceneId: 's1',
    scenes: [{ id: 's1', name: MAR, file: 'map.json' }, { id: 's2', name: CONVES, file: 'conves.json' }, ...(viagem ? [{ id: 's3', name: ILHA, file: 'ilha.json' }] : [])],
    ...(luta ? { sistemaDeRpg: 'one-piece', personagens: [['p-bia', 'Lia'], ['p-caio', 'Tomé']].map(([id, nome]) => ({ id, tipo: 'jogador', nome, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 80, sp: 50 }, maximos: { hp: 400, sp: 50 }, mochila: [] })) } : {}),
  }
  return {
    'C:/appdata/maps/map_mar/map.json': serializeMap(mar),
    'C:/appdata/maps/map_mar/conves.json': serializeMap(conves),
    ...(viagem ? { 'C:/appdata/maps/map_mar/ilha.json': serializeMap(ilha) } : {}),
    'C:/appdata/maps/map_mar/adventure.json': JSON.stringify(aventura),
  }
}

interface NoMestre {
  onde: Record<string, string>
  fichas: Record<string, { x: number; y: number }>
}

/** Só lê, na máquina do mestre: em que cena e em que ponto está cada ficha. */
const noMestre = (mestre: Page): Promise<NoMestre> => mestre.evaluate(async () => {
  const achar = (caminho: string) => performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === caminho) ?? caminho
  const { useAdventureStore, hostWorldOf } = await import(/* @vite-ignore */ achar('/src/stores/adventureStore.ts'))
  const { useMapStore } = await import(/* @vite-ignore */ achar('/src/stores/mapStore.ts'))
  const mundo = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
  const saida: NoMestre = { onde: {}, fichas: {} }
  for (const cena of [mundo.open, ...mundo.background]) for (const t of cena.map.tokens) { saida.onde[t.name] = cena.name; saida.fichas[t.name] = { x: t.x, y: t.y } }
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
/** Arrasta a ficha até a casa, com o mouse. */
const levar = async (mestre: Page, pagina: Page, ficha: string, casa: { x: number; y: number }): Promise<void> => {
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
  await pagina.mouse.up()
}

async function nasDuasTelas(pagina: Page, nome: string): Promise<void> {
  const antes = pagina.viewportSize()
  if (FOTOS === '' || antes === null) return
  await pagina.bringToFront()
  for (const [largura, altura] of [[1280, 800], [1920, 1080]] as const) {
    await pagina.setViewportSize({ width: largura, height: altura })
    await pagina.waitForTimeout(500)
    await fotoEm(FOTOS, pagina, `${nome}-${largura}`)
  }
  await pagina.setViewportSize(antes)
  await pagina.waitForTimeout(300)
}

test('o NPC está no leme; a Bia pede, o mestre deixa, ela pilota, passa ao Caio, ele cai, ela o pega e volta ao convés', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre ${e.message.slice(0, 300)}`))
  await mestre.setViewportSize({ width: 1500, height: 900 })
  if (process.env.VOLANTE_SEM_CONSERTO === '1') {
    await mestre.route('**/src/net/sessao/volanteNaSessao.ts*', async (rota) => {
      const resposta = await rota.fetch()
      const antes = await resposta.text()
      const depois = antes.replace('return presente(dono) ?', 'return true ?')
      if (depois === antes) throw new Error('a vista vermelha não achou o trecho')
      await rota.fulfill({ response: resposta, body: depois })
    })
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: MAR, codigo: 'LEME01', guardaAsGravacoes: true })

  const recebido: Record<string, string[]> = { ana: [], bia: [], caio: [] }
  const entra = async (quem: 'ana' | 'bia' | 'caio', nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${quem}`, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    pagina.on('pageerror', (e) => erros.push(`${quem} ${e.message.slice(0, 300)}`))
    const ws = rede.sockets.get(`c-${quem}`)
    if (ws === undefined) throw new Error('sem socket')
    const manda = ws.send.bind(ws)
    ws.send = (texto) => { recebido[quem]?.push(typeof texto === 'string' ? texto : texto.toString('utf8')); manda(texto) }
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    return pagina
  }

  const irACena = async (nome: string): Promise<void> => {
    await mestre.bringToFront()
    await mestre.getByRole('tab', { name: 'Cenas', exact: true }).click()
    await mestre.locator('.lb-cenas__nome').filter({ hasText: nome }).first().click()
    await mestre.waitForTimeout(800)
  }
  // 1. O mestre liga o timão e confere quem dirige.
  await irACena(CONVES)
  await pickTool(mestre, 'Selecionar')
  await tocar(mestre, meio(TIMAO.x), meio(TIMAO.y))
  const pilotar = mestre.getByRole('checkbox', { name: 'Daqui se pilota' })
  await expect(pilotar).toBeVisible()
  await pilotar.click()
  await expect(pilotar).toBeChecked()
  await nasDuasTelas(mestre, 'mestre-1-timao')
  await irACena(MAR)
  await pickTool(mestre, 'Selecionar')
  await tocar(mestre, 9 * G, 6 * G - 1.6 * G)
  const quemDirige = mestre.getByRole('combobox', { name: 'Quem dirige' })
  if (!(await quemDirige.isVisible())) await mestre.getByRole('button', { name: /^Veículo/ }).click()
  await expect(quemDirige).toHaveValue('tok-bras')
  await quemDirige.scrollIntoViewIfNeeded()
  await nasDuasTelas(mestre, 'mestre-2-quem-dirige')

  // 2. As três entram; a Bia e o Caio vão para o convés, e a Bia pede o lugar do NPC.
  const ana = await entra('ana', 'Ana', 'Rute')
  const bia = await entra('bia', 'Bia', 'Lia')
  const caio = await entra('caio', 'Caio', 'Tomé')
  await bia.waitForTimeout(2000)
  for (const [pagina, ficha] of [[bia, 'Lia'], [caio, 'Tomé']] as const) {
    await tocar(pagina, meio(9), meio(7) - PIN_HEAD_OFFSET)
    await pagina.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect.poll(async () => (await noMestre(mestre)).onde[ficha], { timeout: ESPERA }).toBe(CONVES)
    await expect(pagina.getByText(`${CAPITAO} no leme`)).toBeVisible({ timeout: ESPERA })
  }
  const pedirOLeme = bia.getByRole('button', { name: 'Pedir o leme' })
  await expect(pedirOLeme, 'longe do timão, nenhum botão').toHaveCount(0)
  await expect(bia.getByText('Chegue perto do timão para pedir o leme'), 'e a dica do que fazer').toBeVisible()
  await bia.waitForTimeout(1200)
  await levar(mestre, bia, 'Lia', { x: TIMAO.x - 1, y: TIMAO.y })
  await expect(pedirOLeme).toBeVisible({ timeout: ESPERA })
  await nasDuasTelas(bia, 'bia-1-no-timao')
  await pedirOLeme.click()
  await expect(bia.getByText(/Pedido feito, esperando resposta/)).toBeVisible()

  // 3. A Caixa do mestre; ele deixa, e ela pilota.
  await mestre.bringToFront()
  await expect(mestre.getByText(`Bia quer o lugar de ${CAPITAO} na direção de ${NAVIO}`)).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-3-pedido')
  await mestre.getByRole('button', { name: 'Deixar', exact: true }).click()
  await expect(bia.getByText('Você no leme')).toBeVisible({ timeout: ESPERA })
  await expect(caio.getByText('Lia no leme')).toBeVisible({ timeout: ESPERA })
  expect((await noMestre(mestre)).onde).toMatchObject({ Lia: MAR, Tomé: CONVES, [CAPITAO]: MAR })
  await expect(quemDirige, 'a ficha do navio, na tela do mestre, já diz a Lia').toHaveValue('tok-bia')
  await bia.waitForTimeout(1500)
  await nasDuasTelas(bia, 'bia-2-no-leme')
  await nasDuasTelas(caio, 'caio-1-no-conves')
  const antesDeAndar = (await noMestre(mestre)).fichas
  const dela = antesDeAndar.Lia
  if (dela === undefined) throw new Error('sem a Lia')
  await levar(mestre, bia, 'Lia', { x: Math.floor(dela.x / G) + 1, y: Math.floor(dela.y / G) })
  await expect.poll(async () => ((await noMestre(mestre)).fichas[NAVIO]?.x ?? 0) - (antesDeAndar[NAVIO]?.x ?? 0), { timeout: ESPERA, message: 'o navio anda com ela' }).toBe(G)

  // 4. Ela oferece a quem estiver lá dentro, sem saber quem é: o Caio aceita.
  await bia.bringToFront()
  await bia.getByRole('button', { name: /^Passar o leme para/ }).click()
  const laDentro = bia.getByRole('button', { name: /^Quem estiver lá dentro/ })
  await expect(laDentro).toBeVisible()
  await expect(bia.getByRole('button', { name: /^Tomé/ }), 'quem pilota não sabe quem está lá dentro').toHaveCount(0)
  await nasDuasTelas(bia, 'bia-3-passar')
  await laDentro.click()
  await expect(bia.getByText(/Leme oferecido, esperando alguém aceitar/)).toBeVisible()
  await expect(caio.getByText(/Lia quer passar o leme para você/)).toBeVisible({ timeout: ESPERA })
  await nasDuasTelas(caio, 'caio-2-oferta')
  await caio.getByRole('button', { name: 'Pegar', exact: true }).click()
  await expect(caio.getByText('Você no leme')).toBeVisible({ timeout: ESPERA })
  await expect(bia.getByText('Tomé no leme')).toBeVisible({ timeout: ESPERA })
  const trocados = await noMestre(mestre)
  expect(trocados.onde).toMatchObject({ Lia: CONVES, Tomé: MAR })
  expect(Math.max(Math.abs((trocados.fichas.Lia?.x ?? 0) - meio(TIMAO.x)), Math.abs((trocados.fichas.Lia?.y ?? 0) - meio(TIMAO.y))) / G, 'de volta ao lado do timão').toBeLessThanOrEqual(1)
  await bia.waitForTimeout(1500)
  await nasDuasTelas(bia, 'bia-4-de-volta')

  // 5. O Caio cai: o leme fica livre na hora, e a Bia o pega. Ele volta e lê quem está lá.
  await caio.bringToFront()
  const caiu = Date.now()
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-caio', event: 'disconnected' }))
  await rede.sockets.get('c-caio')?.close()
  await expect(bia.getByText('Ninguém no leme'), 'livre em até 1 segundo').toBeVisible({ timeout: 1000 })
  test.info().annotations.push({ type: 'leme livre depois da queda', description: `${Date.now() - caiu} ms` })
  await bia.bringToFront()
  await bia.getByRole('button', { name: 'Pegar o leme' }).click()
  await expect(bia.getByText('Você no leme')).toBeVisible({ timeout: ESPERA })
  await expect(caio.getByText('Lia no leme'), 'ele voltou sozinho, e ela segue no leme').toBeVisible({ timeout: 60_000 })
  await nasDuasTelas(caio, 'caio-3-voltou')

  // 6. Ela larga.
  await bia.bringToFront()
  await bia.getByRole('button', { name: /^Largar o leme/ }).click()
  await expect.poll(async () => (await noMestre(mestre)).onde.Lia, { timeout: ESPERA }).toBe(CONVES)
  await expect(bia.getByText('Ninguém no leme')).toBeVisible({ timeout: ESPERA })

  // 7. O fio de quem ficou na rua.
  expect((recebido.ana ?? []).some((texto) => texto.includes('tok-navio')), 'a Ana vê o navio').toBe(true)
  expect((recebido.ana ?? []).filter((texto) => /volante|passageiros|"motorista|"entrada"/.test(texto)), 'e nada do volante').toEqual([])
  await nasDuasTelas(ana, 'ana-1-na-rua')
  expect(erros).toEqual([])
})

/** Quanto de cada controle do menu da vez e do leme o ponteiro alcança, em %, e o que está por cima. */
const cobertos = (pagina: Page): Promise<string[]> => pagina.evaluate(() => {
  const achados = [...document.querySelectorAll<HTMLElement>('.pp-batalha-menu button, .pp-lugar button')].flatMap((botao) => {
    const c = botao.getBoundingClientRect()
    const rola = botao.closest('.bt-vez')?.getBoundingClientRect()
    let livres = 0
    let pontos = 0
    const porCima = new Set<string>()
    for (let i = 1; i < 10; i++) for (let j = 1; j < 6; j++) {
      const [x, y] = [c.left + (c.width * i) / 10, c.top + (c.height * j) / 6]
      const noTopo = document.elementFromPoint(x, y)
      // O que só está rolado para fora do menu não conta: conta o que o leme cobre.
      if (rola !== undefined && (y < rola.top || y > rola.bottom)) continue
      pontos += 1
      if (noTopo?.closest('.pp-lugar') == null || botao.contains(noTopo)) livres += 1
      else porCima.add((noTopo.textContent ?? '').slice(0, 30))
    }
    return pontos === 0 || livres === pontos ? [] : [`${botao.textContent?.slice(0, 24)}: ${Math.round((livres / pontos) * 100)}% livre, sob ${[...porCima].join(' e ')}`]
  })
  return achados
})

test('na batalha, na vez de quem dirige, os botões do leme não cobrem o menu da vez', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  await mestre.setViewportSize({ width: 1700, height: 1000 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco('luta'), aventura: MAR, codigo: 'LEME02', guardaAsGravacoes: true })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: { width: 1280, height: 800 }, espera: ESPERA })
  bia.setDefaultTimeout(20_000)
  await mestreAtribui(mestre, 'Bia', 'Lia')
  await bia.getByRole('button', { name: 'Subir no veículo' }).click()
  const vago = bia.getByRole('button', { name: 'Pegar o leme' })
  const passar = bia.getByRole('button', { name: /^Passar o leme para/ })
  await expect(vago.or(passar)).toBeVisible({ timeout: ESPERA })
  if (await vago.isVisible()) await vago.click()
  await expect(passar).toBeVisible({ timeout: ESPERA })

  // O mestre tira a ficha dela: o cartão do navio também passa a dizer que ninguém dirige. Devolvida, ela pega o leme de novo.
  await pickTool(mestre, 'Selecionar')
  const navio = await naTela(mestre, 9 * G, 6 * G - 1.6 * G)
  await mestre.mouse.click(navio.x, navio.y)
  const quemDirige = mestre.getByRole('combobox', { name: 'Quem dirige' })
  const abreVeiculo = mestre.getByRole('button', { name: /^Veículo/ })
  await expect(quemDirige.or(abreVeiculo).first()).toBeVisible()
  if (!(await quemDirige.isVisible())) await abreVeiculo.click()
  await expect(quemDirige).toHaveValue('tok-bia')
  const cartaoDaBia = mestre.locator('#lb-rail-panel-room .lb-field').filter({ hasText: 'Bia —' })
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await cartaoDaBia.getByRole('button', { name: 'Remover Lia' }).click()
  await expect(quemDirige, 'a ficha sem jogador larga o leme no mapa do mestre').toHaveValue('')
  await mestreAtribui(mestre, 'Bia', 'Lia')
  await vago.click()
  await expect(quemDirige).toHaveValue('tok-bia')

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com / }).click()
  const suaVez = bia.locator('.bt-faixa__estado', { hasText: 'Sua vez' })
  await bia.waitForTimeout(3500)
  for (let i = 0; i < 6 && !(await suaVez.isVisible()); i++) {
    await mestre.getByRole('button', { name: 'Passar a vez' }).first().click()
    await mestre.waitForTimeout(1500)
  }
  await expect(suaVez).toBeVisible()
  await expect(bia.getByRole('button', { name: 'Recolher' })).toBeVisible()
  if (process.env.LEME_EM_COLUNA === '1') await bia.addStyleTag({ content: '.lb-volante-dela { display: flex !important } .lb-volante-dela > * { position: static !important }' })

  const painel = async (nome: 'Fechar painel' | 'Painel'): Promise<void> => {
    const botao = bia.getByRole('button', { name: nome === 'Painel' ? /^Painel/ : nome }).first()
    if (await botao.isVisible()) await botao.click()
    await bia.waitForTimeout(500)
  }
  const achados: string[] = []
  for (const comPainel of [false, true]) {
    await painel(comPainel ? 'Painel' : 'Fechar painel')
    for (const [largura, altura] of [[1280, 720], [1280, 800], [1920, 1080]] as const) {
      await bia.setViewportSize({ width: largura, height: altura })
      await bia.waitForTimeout(700)
      for (const lista of [false, true]) {
        if (lista) await passar.click()
        await bia.waitForTimeout(300)
        const caso = `${largura}x${altura}${comPainel ? ' com painel' : ''}${lista ? ' com a lista' : ''}`
        achados.push(...(await cobertos(bia)).map((linha) => `${caso}: ${linha}`))
        if (FOTOS !== '') await fotoEm(FOTOS, bia, `batalha-${caso.replaceAll(' ', '-')}`)
        if (lista) await passar.click()
      }
    }
  }
  expect(achados).toEqual([])
  await bia.getByRole('button', { name: /Encerrar vez/i }).first().click()
  await expect(suaVez).toHaveCount(0)
})

test('quem pilota leva o navio pelo pino e volta: ela e o capitão chegam no mesmo lugar do casco; na pausa, a linha do leme diz por que parou', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  await mestre.setViewportSize({ width: 1500, height: 900 })
  if (process.env.VOLANTE_FORA_DO_CASCO === '1') {
    await mestre.route('**/src/lib/gatherParty.ts*', async (rota) => {
      const resposta = await rota.fetch()
      const antes = await resposta.text()
      const depois = antes.replace('noCasco: true', '')
      if (depois === antes) throw new Error('a vista vermelha não achou o trecho')
      await rota.fulfill({ response: resposta, body: depois })
    })
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco('viagem'), aventura: MAR, codigo: 'LEME03', guardaAsGravacoes: true })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: { width: 1280, height: 800 }, espera: ESPERA })
  bia.setDefaultTimeout(20_000)
  await mestreAtribui(mestre, 'Bia', 'Lia')
  const noLeme = bia.getByText('Você no leme')
  await expect(noLeme).toBeVisible({ timeout: ESPERA })
  await bia.getByRole('button', { name: 'Fechar painel' }).click()
  await bia.waitForTimeout(1500)

  /** Onde a Lia e o capitão estão no casco, em casas a partir do meio dele. */
  const noCasco = async (): Promise<Record<string, number[]>> => {
    const { fichas } = await noMestre(mestre)
    const casco = fichas[NAVIO]
    if (casco === undefined) throw new Error('sem o navio')
    return Object.fromEntries(['Lia', CAPITAO].map((nome) => [nome, [((fichas[nome]?.x ?? 0) - casco.x) / G, ((fichas[nome]?.y ?? 0) - casco.y) / G]]))
  }
  const passar = async (pino: { x: number; y: number }, destino: string): Promise<void> => {
    await tocar(bia, meio(pino.x), meio(pino.y) - PIN_HEAD_OFFSET)
    await bia.getByRole('button', { name: /^(Passar|Entrar|Ir)$/ }).last().click()
    await expect.poll(async () => (await noMestre(mestre)).onde, { timeout: ESPERA }).toMatchObject({ Lia: destino, [NAVIO]: destino, [CAPITAO]: destino })
    await expect(noLeme).toBeVisible({ timeout: ESPERA })
    await bia.waitForTimeout(1500)
  }
  /** Ela leva o navio até a ficha dela ficar na casa: o pino se alcança com a ficha, não com o casco. */
  const pilotar = async (x: number, y: number): Promise<void> => {
    await levar(mestre, bia, 'Lia', { x, y })
    await expect.poll(async () => (await noMestre(mestre)).fichas.Lia, { timeout: ESPERA, message: 'o navio anda com ela' }).toEqual({ x: meio(x), y: meio(y) })
    await bia.waitForTimeout(800)
  }

  const saida = { Lia: [1.5, -0.5], [CAPITAO]: [-0.5, -0.5] }
  expect(await noCasco()).toEqual(saida)
  await pilotar(11, 5)
  await passar({ x: 12, y: 6 }, ILHA)
  expect(await noCasco(), 'na ida, cada um no lugar do casco em que saiu').toEqual(saida)
  await nasDuasTelas(bia, 'viagem-1-na-ilha')
  await pilotar(8, 6)
  expect(await noCasco(), 'e o navio segue levando os dois').toEqual(saida)
  await passar({ x: 9, y: 6 }, MAR)
  expect(await noCasco(), 'na volta também').toEqual(saida)
  await nasDuasTelas(bia, 'viagem-2-de-volta')

  await mestre.bringToFront()
  await mestre.getByRole('tab', { name: 'Cenas', exact: true }).click()
  await mestre.getByRole('button', { name: `Pausar ${MAR}`, exact: true }).click()
  await expect(bia.getByText('O jogo está em pausa: espere para pilotar')).toBeVisible({ timeout: ESPERA })
  await expect(noLeme, 'e o leme continua dela').toBeVisible()
  await nasDuasTelas(bia, 'viagem-3-em-pausa')
})

test('na luta, quem veio de fora e deixa o leme segue no casco e na ordem; quem veio de dentro volta ao timão e lê que saiu da ordem', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  await mestre.setViewportSize({ width: 1700, height: 1000 })
  if (process.env.VOLANTE_SEMPRE_PARA_DENTRO === '1') {
    await mestre.route('**/src/lib/veiculo/comando.ts*', async (rota) => {
      const resposta = await rota.fetch()
      const antes = await resposta.text()
      const depois = antes.replace(/if [(]usado === (?:undefined|void 0)[)] return null/, '')
      if (depois === antes) throw new Error('a vista vermelha não achou o trecho')
      await rota.fulfill({ response: resposta, body: depois })
    })
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco('luta'), aventura: MAR, codigo: 'LEME04', guardaAsGravacoes: true })
  const entra = async (clientId: string, nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    await pagina.getByRole('button', { name: 'Fechar painel' }).click()
    return pagina
  }
  const bia = await entra('c-bia', 'Bia', 'Lia')
  const caio = await entra('c-caio', 'Caio', 'Tomé')
  /** Só lê, na máquina do mestre: quem está na ordem da luta. */
  const ordem = (): Promise<string[]> => mestre.evaluate(async () => {
    const achar = (caminho: string) => performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === caminho) ?? caminho
    const { useBatalhaStore } = await import(/* @vite-ignore */ achar('/src/stores/batalhaStore.ts'))
    const cenas: { turnos: { cartas: { nome?: string }[] } }[] = Object.values(useBatalhaStore.getState().cenas)
    return cenas.flatMap((cena) => cena.turnos.cartas.map((carta) => carta.nome ?? '')).sort()
  })
  const onde = async (): Promise<Record<string, string>> => (await noMestre(mestre)).onde
  const vaoFicar = async (lugares: Record<string, string>, naOrdem: readonly string[], quando: string): Promise<void> => {
    await expect.poll(onde, { timeout: ESPERA, message: quando }).toMatchObject(lugares)
    await expect.poll(ordem, { timeout: ESPERA, message: `${quando}: a ordem` }).toEqual(naOrdem)
  }
  const pegar = (pagina: Page) => pagina.getByRole('button', { name: 'Pegar o leme' })
  const largar = (pagina: Page) => pagina.getByRole('button', { name: /^Largar o leme/ })
  const saiuDaOrdem = caio.getByText('Você saiu da ordem da luta. Volta à ordem ao sair do veículo')

  // A Lia sobe por fora e pega o leme; a luta começa com os dois.
  await bia.bringToFront()
  await bia.getByRole('button', { name: 'Subir no veículo' }).click()
  await expect(pegar(bia).or(largar(bia))).toBeVisible({ timeout: ESPERA })
  if (await pegar(bia).isVisible()) await pegar(bia).click()
  await expect(largar(bia)).toBeVisible({ timeout: ESPERA })
  await mestre.bringToFront()
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com / }).click()
  await vaoFicar({ Lia: MAR, Tomé: MAR }, ['Lia', 'Tomé'], 'a luta começou')
  await mestre.waitForTimeout(3500)

  // O Tomé entra no navio: sai da ordem, e os dois leem isso.
  await tocar(caio, meio(9), meio(7) - PIN_HEAD_OFFSET)
  await caio.getByRole('button', { name: 'Entrar', exact: true }).click()
  await vaoFicar({ Lia: MAR, Tomé: CONVES }, ['Lia'], 'o Tomé entrou')
  await expect(saiuDaOrdem).toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(`Tomé foi para dentro de ${NAVIO} e saiu da ordem da luta. Volta à ordem ao sair.`)).toBeVisible()
  await nasDuasTelas(mestre, 'luta-1-mestre-avisado')
  await nasDuasTelas(caio, 'luta-2-fora-da-ordem')

  // A Lia passa o leme a quem está lá dentro: ela veio de fora, e segue no casco e na ordem.
  await bia.bringToFront()
  await bia.getByRole('button', { name: /^Passar o leme para/ }).click()
  await bia.getByRole('button', { name: /^Quem estiver lá dentro/ }).click()
  await caio.bringToFront()
  await caio.getByRole('button', { name: 'Pegar', exact: true }).click()
  await vaoFicar({ Lia: MAR, Tomé: MAR }, ['Lia', 'Tomé'], 'a Lia passou o leme')
  await expect(bia.getByText('Tomé no leme')).toBeVisible({ timeout: ESPERA })
  await expect(saiuDaOrdem, 'por fora, ele voltou à ordem').toHaveCount(0)
  await nasDuasTelas(bia, 'luta-3-passou-e-segue-no-casco')

  // O Tomé larga: ele veio de dentro, e volta para o lado do timão.
  await caio.bringToFront()
  await caio.getByRole('button', { name: 'Largar o leme e voltar para dentro' }).click()
  await vaoFicar({ Lia: MAR, Tomé: CONVES }, ['Lia'], 'o Tomé largou')
  const { fichas } = await noMestre(mestre)
  expect(Math.max(Math.abs((fichas['Tomé']?.x ?? 0) - meio(TIMAO.x)), Math.abs((fichas['Tomé']?.y ?? 0) - meio(TIMAO.y))) / G, 'ao lado do timão').toBeLessThanOrEqual(1)
  await expect(saiuDaOrdem).toBeVisible({ timeout: ESPERA })

  // A Lia pega e larga: o botão não promete ir para dentro, e ela não vai.
  await bia.bringToFront()
  await pegar(bia).click()
  await bia.getByRole('button', { name: 'Largar o leme', exact: true }).click()
  await expect(pegar(bia)).toBeVisible({ timeout: ESPERA })
  await vaoFicar({ Lia: MAR, Tomé: CONVES }, ['Lia'], 'a Lia largou')
  await nasDuasTelas(bia, 'luta-4-largou-e-segue-no-casco')
})
