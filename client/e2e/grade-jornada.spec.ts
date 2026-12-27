// A GRADE, A JAULA E O PORTÃO ABREM E FECHAM (ideia 8 do dono, 26/12/2026), do começo ao fim, só pelo mouse, com o mestre e
// duas jogadoras pela LAN de mentira (helpers/lanDeMentira.ts).
//
// O QUE PROVA:
//   1. A Lara está na jaula fechada e não sai; o mestre abre pelo botão direito, e ela sai pela porta.
//   2. O mestre deixa o jogador mover a grade e a tranca: o Teo tenta e lê "Está trancado.".
//   3. O mestre liga a alavanca à grade; o Teo puxa, e a grade sobe nas três telas.
//   4. O Teo entra no vão, o mestre fecha: o Teo é empurrado para o lado, e a Caixa do mestre oferece o dano que ele ligou.
//   5. Nada da tranca, das regras nem da ligação da alavanca passa no socket das jogadoras.
// COMO RODAR: npx playwright test e2e/grade-jornada.spec.ts --workers=1 --trace=off
// Fotos (só layout, dados inventados): GRADE_FOTOS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { GRADES_QUE_ABREM } from '../src/regras/abreEFecha/chave'
import type { MapData, Prop, Token, Wall } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.skip(!GRADES_QUE_ABREM, 'a chave de regras/abreEFecha/chave.ts está desligada')
test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(async () => { await fecharAsJogadoras() })

const AVENTURA = 'TESTE Grade'
const FOTOS = process.env.GRADE_FOTOS ?? ''
const G = 64
const ESPERA = 30_000
const PORTAO = { x: 7 * G, y: 3 * G }
const TORRE = { x: 5.5 * G, y: 3 * G }
const JAULA = { x: 2.5 * G, y: 5.5 * G }
const ALAVANCA = { x: 9.5 * G, y: 4.5 * G }

const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
const pessoa = (id: string, nome: string) => ({ id, tipo: 'jogador', nome, atributos, recursos: { hp: 80, sp: 50 }, maximos: { hp: 80, sp: 50 }, mochila: [] })

function disco(): Record<string, string> {
  const ficha = (id: string, characterId: string, name: string, x: number, y: number, color: string): Token => ({ id, characterId, name, x: x * G, y: y * G, size: 1, image: null, color })
  const parede = (id: string, x1: number, x2: number): Wall => ({ id, x1: x1 * G, y1: 3 * G, x2: x2 * G, y2: 3 * G, blocksLight: false, blocksMove: true, door: null })
  const peca = (id: string, mobilia: Prop['mobilia'], onde: { x: number; y: number }, w: number, h: number): Prop => ({ id, src: '', ...onde, width: w * G, height: h * G, rotation: 0, linkedMapPath: null, mobilia })
  const mapa: MapData = {
    ...createEmptyMap('map_grade', AVENTURA, 14, 9, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 7 * G, cy: 4.5 * G, w: 14 * G, h: 9 * G }, op: 'add', modifiers: {} }],
    walls: [parede('w-1', 0, 5), parede('w-2', 9, 14)],
    tokens: [ficha('tok-lara', 'p-lara', 'Lara', 2.5, 5.5, '#3c8cff'), ficha('tok-teo', 'p-teo', 'Teo', 8.5, 4.5, '#e0a030')],
    props: [
      { ...peca('portao', 'portaoComGradeLevadica', PORTAO, 4, 2), mobiliaVersao: 'fechada', abreEFecha: {} },
      { ...peca('jaula', 'jaulaDeChao', JAULA, 1, 1), mobiliaVersao: 'fechadaVazia', abreEFecha: {} },
      peca('alavanca', 'alavancaDeParede', ALAVANCA, 1, 1),
    ],
  }
  const aventura = {
    version: 1, id: 'adv_grade', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Castelo', file: 'map.json' }], sistemaDeRpg: 'one-piece',
    personagens: [pessoa('p-lara', 'Lara'), pessoa('p-teo', 'Teo')],
  }
  return { 'C:/appdata/maps/map_grade/map.json': serializeMap(mapa), 'C:/appdata/maps/map_grade/adventure.json': JSON.stringify(aventura) }
}

/** Só lê, na máquina do mestre: onde está cada ficha, em casas, e a versão de cada peça. */
const noMapa = (mestre: Page): Promise<{ fichas: Record<string, [number, number]>; pecas: Record<string, string> }> => mestre.evaluate(async (G) => {
  const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
  const { useMapStore }: typeof import('../src/stores/mapStore') = await import(/* @vite-ignore */ url)
  const { map } = useMapStore.getState()
  return {
    fichas: Object.fromEntries(map.tokens.map((t) => [t.name, [Math.round((t.x / G) * 10) / 10, Math.round((t.y / G) * 10) / 10] as [number, number]])),
    pecas: Object.fromEntries(map.props.map((p) => [p.id, p.mobiliaVersao ?? 'primeira'])),
  }
}, G)

async function clicaEm(pagina: Page, onde: { x: number; y: number }, button: 'left' | 'right' = 'left'): Promise<void> {
  const p = await naTela(pagina, onde.x, onde.y)
  await pagina.mouse.click(p.x, p.y, { button })
}

/** A jogadora leva a ficha dela com o mouse, sem pressa, de uma casa à outra. */
async function leva(pagina: Page, de: readonly [number, number], para: readonly [number, number]): Promise<void> {
  const [a, b] = [await naTela(pagina, de[0] * G, de[1] * G), await naTela(pagina, para[0] * G, para[1] * G)]
  await pagina.mouse.move(a.x, a.y)
  await pagina.mouse.down()
  for (let i = 1; i <= 24; i += 1) {
    await pagina.mouse.move(a.x + ((b.x - a.x) * i) / 24, a.y + ((b.y - a.y) * i) / 24)
    await pagina.waitForTimeout(20)
  }
  await pagina.mouse.up()
  await pagina.waitForTimeout(1200)
}

const foto = async (pagina: Page, nome: string): Promise<void> => {
  if (FOTOS !== '') await fotoEm(FOTOS, pagina, nome)
}

test('a jaula prende e solta, a grade trancada recusa a mão, a alavanca a ergue, e quem está embaixo é empurrado', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre ${e.message.slice(0, 300)}`))
  await mestre.setViewportSize({ width: 1500, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'GRADE1', guardaAsGravacoes: true })
  const recebido: string[] = []
  const entra = async (id: string, nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId: id, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    pagina.on('pageerror', (e) => erros.push(`${nome} ${e.message.slice(0, 300)}`))
    const ws = rede.sockets.get(id)
    if (ws === undefined) throw new Error('sem socket')
    const manda = ws.send.bind(ws)
    ws.send = (texto) => { recebido.push(typeof texto === 'string' ? texto : texto.toString('utf8')); manda(texto) }
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    return pagina
  }
  const bia = await entra('c-bia', 'Bia', 'Lara')
  const caio = await entra('c-caio', 'Caio', 'Teo')
  await bia.waitForTimeout(3000)

  // 1. Presa: ela não sai da jaula, nem puxada. O mestre abre pelo botão direito, e ela sai pela porta, ao sul.
  await bia.bringToFront()
  await leva(bia, [2.5, 5.5], [2.5, 7.5])
  expect((await noMapa(mestre)).fichas.Lara, 'a jaula fechada segura').toEqual([2.5, 5.5])
  await foto(bia, 'bia-1-presa')
  await mestre.bringToFront()
  await pickTool(mestre, 'Selecionar')
  await clicaEm(mestre, { x: JAULA.x - 0.46 * G, y: JAULA.y - 0.46 * G })
  await clicaEm(mestre, { x: JAULA.x - 0.46 * G, y: JAULA.y - 0.46 * G }, 'right')
  await foto(mestre, 'mestre-1-menu')
  await mestre.getByRole('menuitem', { name: 'Abrir a jaula' }).click()
  await expect.poll(async () => (await noMapa(mestre)).pecas.jaula).toBe('aberta')
  await bia.bringToFront()
  await bia.waitForTimeout(1300)
  await foto(bia, 'bia-2-aberta')
  await leva(bia, [2.5, 5.5], [2.5, 7.5])
  await expect.poll(async () => (await noMapa(mestre)).fichas.Lara, { message: 'aberta, ela sai' }).toEqual([2.5, 7.5])

  // 2. O mestre deixa a mão do jogador, tranca e liga o dano, na ficha da grade.
  await caio.bringToFront()
  await expect(caio.getByRole('button', { name: 'Abrir a grade' }), 'sem o mestre deixar, nada').toHaveCount(0)
  await mestre.bringToFront()
  await mestre.keyboard.press('Escape')
  await clicaEm(mestre, TORRE)
  const cabeca = mestre.getByRole('button', { name: /^Abre e fecha/ })
  await expect(cabeca).toBeVisible()
  const jogador = mestre.getByRole('checkbox', { name: 'O jogador encostado move' }).or(mestre.getByRole('switch', { name: 'O jogador encostado move' }))
  if (!(await jogador.isVisible())) await cabeca.click()
  await jogador.scrollIntoViewIfNeeded()
  await jogador.click()
  await mestre.getByLabel('Trancada', { exact: true }).click()
  await mestre.getByLabel('Pergunta o dano', { exact: true }).click()
  await foto(mestre, 'mestre-2-ficha')
  await caio.bringToFront()
  await caio.getByRole('button', { name: 'Abrir a grade' }).click()
  await expect(caio.getByText('Está trancado.')).toBeVisible()
  await foto(caio, 'caio-1-trancado')
  expect((await noMapa(mestre)).pecas.portao).toBe('fechada')

  // 3. O mestre liga a alavanca à grade; o Teo puxa.
  await mestre.bringToFront()
  await clicaEm(mestre, ALAVANCA)
  await mestre.getByRole('button', { name: 'Ligar a um evento' }).click()
  await clicaEm(mestre, TORRE)
  const primeira = mestre.getByRole('menu').getByRole('menuitem').first()
  await expect(primeira).toHaveText(/^Abrir/)
  await foto(mestre, 'mestre-3-alavanca')
  await primeira.click()
  await caio.bringToFront()
  await caio.waitForTimeout(800)
  await clicaEm(caio, ALAVANCA)
  await caio.waitForTimeout(500)
  await foto(caio, 'caio-2-subindo')
  await expect.poll(async () => (await noMapa(mestre)).pecas.portao, { message: 'a alavanca ergue a grade', timeout: ESPERA }).toBe('primeira')
  await caio.waitForTimeout(3000)
  await foto(caio, 'caio-3-aberta')

  // 4. O Teo entra no vão; a grade desce, e ele sai para o lado com a pergunta do dano para o mestre.
  await leva(caio, [8.5, 4.5], [7, 4.5])
  await leva(caio, (await noMapa(mestre)).fichas.Teo, [7, 3.2])
  const [xNoVao, yNoVao] = (await noMapa(mestre)).fichas.Teo
  expect(yNoVao, 'entrou no vão').toBeLessThan(4)
  await mestre.bringToFront()
  await mestre.keyboard.press('Escape')
  await clicaEm(mestre, TORRE)
  await clicaEm(mestre, TORRE, 'right')
  await mestre.getByRole('menuitem', { name: 'Fechar a grade' }).click()
  await expect.poll(async () => (await noMapa(mestre)).pecas.portao).toBe('fechada')
  const [, yDepois] = (await noMapa(mestre)).fichas.Teo
  expect(Math.abs(yDepois - yNoVao), `empurrado do vão (${xNoVao}, ${yNoVao})`).toBeGreaterThan(0.4)
  await expect(mestre.getByText('A grade pegou Teo.').first()).toBeVisible()
  await expect(mestre.getByRole('button', { name: 'Dano 5' }).first()).toBeVisible()
  await mestre.waitForTimeout(1500)
  await foto(mestre, 'mestre-4-dano')

  // 5. O segredo do mestre não passa no fio.
  const fio = recebido.join('\n')
  for (const segredo of ['abreEFecha', '"trancado":', '"automacao"', 'naoEmpurra']) expect(fio.includes(segredo), segredo).toBe(false)
  expect(erros).toEqual([])
})
