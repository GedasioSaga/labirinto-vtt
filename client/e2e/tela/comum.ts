/* eslint-disable @typescript-eslint/no-explicit-any */
import { appendFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../../src/lib/mapFactory'
import { serializeMap } from '../../src/lib/mapFile'
import { mestreAbreAMesa } from '../helpers/lanDeMentira'
import { pickTool } from '../helpers/tools'
import type { MapData, Token } from '../../src/types/map'
export const AQUI = 'e2e/tela/saida'
const RODADA = process.env.RODADA ?? 'x'
let t0 = Date.now()
export const dizer = (...a: unknown[]): void => { const t = `${((Date.now() - t0) / 1000).toFixed(1)}s ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}`; console.log(t); appendFileSync(`${AQUI}/registro-${RODADA}.txt`, t + '\n') }
export const zerar = (): void => { t0 = Date.now() }
export const ver = (oque: string, ok: boolean, d: unknown = ''): void => dizer(ok ? 'SIM' : 'NAO', oque, d)
export const foto = async (p: Page, n: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> => { await p.screenshot({ path: `${AQUI}/fotos/${RODADA}-${n}.jpg`, type: 'jpeg', quality: 80, ...(clip === undefined ? {} : { clip }) }).catch((e) => dizer('foto falhou', String(e).slice(0, 90))) }
const SO = (process.env.PARTES ?? '').split(',').filter((x) => x !== '')
export async function passo(nome: string, p: Page, fn: () => Promise<void>): Promise<void> {
  if (SO.length > 0 && !SO.some((s) => nome.startsWith(s))) return
  dizer(`== ${nome}`)
  try { await fn() } catch (e) { dizer(`!! PAROU ${nome}: ${String((e as Error).message ?? e).split('\n').slice(0, 5).join(' | ').slice(0, 420)}`); await foto(p, `parou-${nome.slice(0, 14).replace(/\W+/g, '_')}`); await solta(p).catch(() => undefined) }
}
/** Larga o que esta escolhido, sem largar a ferramenta: Esc sem nada na mao sai dela. */
export async function solta(p: Page): Promise<void> {
  const tem = (): Promise<boolean> => p.evaluate(() => { const c = (window as any).__ctr; const m = (window as any).__mao; if (c === undefined || m === undefined) return false; const s = c.getState().selecao; return s.itens.length > 0 || s.quarteirao !== null || m.getState().pedido !== null })
  for (let k = 0; k < 5 && (await tem()); k += 1) { await p.keyboard.press('Escape'); await p.waitForTimeout(120) }
  if ((await p.evaluate(() => (window as any).__ctr !== undefined)) && (await p.locator('.lb-ctr-pe').count()) === 0) { dizer('  (a ferramenta tinha saido da mao)'); await pickTool(p, 'Cidade'); await p.locator('.lb-ctr-pe').waitFor() }
}
export function disco(chave: string, { largura, altura, grade, fichas = [] }: { largura: number; altura: number; grade: number; fichas?: Token[] }, feito?: MapData): Record<string, string> {
  const pasta = `C:/appdata/maps/${chave}`
  const [w, h] = [largura * grade, altura * grade]
  const mapa: MapData = feito ?? { ...createEmptyMap(chave, chave, largura, altura, grade), externa: true, floor: [{ id: 'chao', shape: { kind: 'rect', cx: w / 2, cy: h / 2, w, h }, op: 'add', modifiers: {} }], tokens: fichas }
  const aventura = { version: 1, id: 'adv_construtor', name: chave, startSceneId: 'cena', scenes: [{ id: 'cena', name: chave, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return { [`${pasta}/map.json`]: serializeMap(mapa), [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }) }
}
/** As lojas da pagina: a mesma instancia que o app usa. */
export async function prepara(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const achar = async (caminho: string): Promise<unknown> => { const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => new URL(n).pathname === caminho) ?? caminho; return import(/* @vite-ignore */ url) }
    const mapas = (await achar('/src/stores/mapStore.ts')) as { useMapStore: unknown }
    Object.assign(window, { __mapas: mapas.useMapStore })
  })
}
export async function preparaConstrutor(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const achar = async (caminho: string): Promise<unknown> => { const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => new URL(n).pathname === caminho) ?? caminho; return import(/* @vite-ignore */ url) }
    const c = (await achar('/src/stores/construtor/construtorStore.ts')) as { useConstrutorStore: unknown }
    const m = (await achar('/src/stores/construtor/maoDoConstrutor.ts')) as { useMaoDoConstrutor: unknown }
    Object.assign(window, { __ctr: c.useConstrutorStore, __mao: m.useMaoDoConstrutor })
  })
}
export interface Lido { casas: number; zonas: number; ruas: number; areas: number; plantas: number; passado: number; recado: string | null; escolha: string; mapa: string; casasNoMapa: number; pecasDoChao: number; tabelas: any }
/** Espera a conta acabar e le o que ha. */
export async function le(page: Page, espera = 60_000): Promise<Lido> {
  await page.waitForTimeout(120)
  await page.waitForFunction(() => { const s = (window as any).__ctr.getState(); return s.esperando.length === 0 && !s.abrindo }, undefined, { timeout: espera })
  return page.evaluate(() => {
    const w = window as any
    const { map, past } = w.__mapas.getState()
    const t = map.cidade?.construtor?.dados.tabelas ?? { casas: [], zonas: [], ruas: [], areas: [], plantas: [] }
    const { construtor: _c, ...cidade } = map.cidade ?? {}
    const s = w.__ctr.getState()
    const texto = JSON.stringify({ ...map, cidade: map.cidade === undefined ? null : cidade, updatedAt: 0 })
    let h = 0
    for (let i = 0; i < texto.length; i += 1) h = (h * 31 + texto.charCodeAt(i)) | 0
    return { casas: t.casas.length, zonas: t.zonas.length, ruas: t.ruas.length, areas: t.areas.length, plantas: t.plantas.length, passado: past.length, recado: s.recado?.frase ?? null, escolha: JSON.stringify(s.selecao), mapa: `${h}`, casasNoMapa: map.cidade?.casas.length ?? 0, pecasDoChao: map.floor.length, tabelas: t }
  })
}
export const resumo = (l: Lido): string => `casas ${l.casas}/${l.casasNoMapa} zonas ${l.zonas} ruas ${l.ruas} areas ${l.areas} plantas ${l.plantas} passado ${l.passado} recado ${l.recado ?? '-'} escolha ${l.escolha.slice(0, 90)}`
export type P = readonly [number, number]
export async function camera(page: Page): Promise<{ x: number; y: number; e: number }> {
  return page.evaluate(() => { const c = document.querySelector<HTMLElement>('.lb-editor__canvas canvas[data-camera]'); const [x, y, e] = (c?.dataset.camera ?? '').split(' ').map(Number); const r = c?.getBoundingClientRect(); return { x: x + (r?.left ?? 0), y: y + (r?.top ?? 0), e } })
}
/** Casa da grade -> pixel da tela. */
export async function px(page: Page, [x, y]: P, grade: number): Promise<P> { const c = await camera(page); return [c.x + x * grade * c.e, c.y + y * grade * c.e] }
export async function arrasta(page: Page, pontos: readonly P[], passos = 6): Promise<void> {
  await page.mouse.move(...pontos[0]); await page.mouse.down()
  for (const p of pontos.slice(1)) await page.mouse.move(p[0], p[1], { steps: passos })
  await page.mouse.up()
}
export const gaveta = (page: Page, nome: string) => page.getByRole('toolbar', { name: 'Construtor de cidade' }).getByRole('button', { name: nome, exact: true })
export const abre = async (page: Page, nome: string): Promise<void> => { await page.evaluate(() => undefined); const b = gaveta(page, nome); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click(); else if ((await page.locator('.lb-ctr-gaveta').count()) === 0) await b.click() }
export const naGaveta = (page: Page, nome: string) => page.locator('.lb-ctr-gaveta').getByRole('radio', { name: nome, exact: true })
export const ficha = (page: Page) => page.locator('.lb-ctr-ficha')
export const barrinha = (page: Page, nome: string | RegExp) => page.locator('.lb-ctr-barrinha').getByRole('button', typeof nome === 'string' ? { name: nome, exact: true } : { name: nome })
export async function aproxima(page: Page, em: P, passos: number): Promise<void> { await page.mouse.move(...em); for (let k = 0; k < Math.abs(passos); k += 1) { await page.mouse.wheel(0, passos > 0 ? -120 : 120); await page.waitForTimeout(40) } await page.waitForTimeout(500) }
/** Desfaz um e confere que voltou ao resumo de antes. */
export async function umDesfazer(page: Page, antes: Lido, depois: Lido, oque: string): Promise<void> {
  ver(`${oque}: um passo so no desfazer`, depois.passado === antes.passado + 1, `${antes.passado} -> ${depois.passado}`)
  await page.keyboard.press('Control+z')
  const volta = await le(page)
  ver(`${oque}: desfazer volta igual`, volta.mapa === antes.mapa, volta.mapa === antes.mapa ? '' : resumo(volta))
  await page.keyboard.press('Control+y')
  const refeito = await le(page)
  ver(`${oque}: refazer volta igual`, refeito.mapa === depois.mapa)
}
export async function pronto(page: Page, teto = 40_000): Promise<number> {
  const t = Date.now()
  await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-cidade-faltam]')?.dataset.cidadeFaltam === '0', undefined, { timeout: teto }).catch(() => dizer('   ainda faltava desenho'))
  return Date.now() - t
}
export function ouvirErros(page: Page, quem: string): void { page.on('pageerror', (e) => dizer(`ERRO na tela ${quem}: ${String(e.stack ?? e).replaceAll(String.fromCharCode(10), ' | ').slice(0, 900)}`)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404|ERR_|Not allowed to load local|status of 500/.test(m.text())) dizer(`console ${quem}: ${m.text().slice(0, 200)}`) }) }
export { expect }
/** O mestre com este mapa aberto e a Cidade na mao. */
export async function comACidadeNaMao(page: Page, chave: string, codigo: string, medida: { largura: number; altura: number; grade: number; fichas?: Token[] }, feito?: MapData): Promise<Awaited<ReturnType<typeof mestreAbreAMesa>>> {
  page.setDefaultTimeout(60_000)
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1920, height: 1080 })
  ouvirErros(page, 'mestre')
  const rede = await mestreAbreAMesa(page, { arquivos: disco(chave, medida), aventura: chave, codigo, guardaAsGravacoes: true })
  await prepara(page)
  // A placa do computador do GitHub e' de mentira: a cidade grande demora a pintar a primeira vez.
  page.setDefaultTimeout(60_000)
  await pickTool(page, 'Cidade')
  await page.locator('.lb-ctr-pe').waitFor({ timeout: 240_000 }).catch(async (e) => { await foto(page, 'parou-sem-pe'); dizer('ctr', await page.evaluate(() => { const s = (window as any).__ctr?.getState?.(); return s === undefined ? 'sem store' : JSON.stringify(Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== 'function' && typeof v !== 'object'))) })); throw e })
  page.setDefaultTimeout(60_000)
  await preparaConstrutor(page)
  if (feito !== undefined) {
    // O servidor de desenvolvimento trava se as contas em segundo plano sobem junto com a tela: o mapa pronto entra depois dela.
    // Uma rua no mapa vazio acorda o pedreiro primeiro e os pintores depois, um de cada vez.
    await abre(page, 'Ruas'); await page.waitForTimeout(300); await naGaveta(page, 'Reta').click()
    const [m, n] = [medida.largura / 2, medida.altura / 2]
    const [da, ate] = [await px(page, [m - 30, n], medida.grade), await px(page, [m + 30, n], medida.grade)]
    await arrasta(page, [da, ate])
    const aquecida = await le(page, 120_000)
    dizer('aquecida', resumo(aquecida), await pronto(page, 150_000), 'ms'); await foto(page, '0-aquecida')
    await page.evaluate((texto) => { const st = (window as any).__mapas; const atual = st.getState().map; st.setState({ map: { ...JSON.parse(texto), id: atual.id, name: atual.name }, past: [], future: [] }) }, JSON.stringify(feito))
    await page.waitForTimeout(3000)
    await page.waitForFunction(() => (window as any).__ctr.getState().abrindo === false, undefined, { timeout: 150_000 })
    dizer('a cidade pronta entrou', await pronto(page, 240_000), 'ms de pintura'); await foto(page, '0-cidade-pronta')
  }
  zerar()
  return rede
}
/** Chega perto deste ponto, com a casa a pelo menos tantos pixels, e o deixa perto do meio. */
export async function chegaPerto(page: Page, em: P, grade: number, casa: number): Promise<void> {
  for (let k = 0; k < 60; k += 1) {
    const c = await camera(page)
    const falta = casa / (grade * c.e)
    if (falta < 1.12 && falta > 0.88) break
    await page.mouse.move(...(await px(page, em, grade)))
    await page.mouse.wheel(0, falta > 1 ? -120 : 120)
    await page.waitForTimeout(50)
  }
  await page.mouse.move(960, 540)
  for (let k = 0; k < 3; k += 1) {
    const [x, y] = await px(page, em, grade)
    if (Math.hypot(x - 900, y - 560) < 60) break
    await page.mouse.move(900, 560); await page.mouse.down({ button: 'middle' }); await page.mouse.move(900 + (900 - x), 560 + (560 - y), { steps: 8 }); await page.mouse.up({ button: 'middle' }); await page.waitForTimeout(150)
  }
  await page.waitForTimeout(500)
}
/** Arrasta na casa, com uma foto antes de soltar. */
export async function puxa(page: Page, de: P, para: P, grade: number, fotoNoMeio?: string): Promise<void> {
  const [a, b] = [await px(page, de, grade), await px(page, para, grade)]
  await page.mouse.move(a[0] - 3, a[1]); await page.mouse.move(...a); await page.waitForTimeout(120); await page.mouse.down()
  await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 8 }); await page.mouse.move(...b, { steps: 8 }); await page.waitForTimeout(150)
  if (fotoNoMeio !== undefined) await foto(page, fotoNoMeio)
  await page.mouse.up()
}
export const clica = async (page: Page, em: P, grade: number, vezes: 1 | 2 = 1): Promise<void> => { const [x, y] = await px(page, em, grade); await page.mouse.move(x - 3, y); await page.mouse.move(x, y); await page.waitForTimeout(80); if (vezes === 2) await page.mouse.dblclick(x, y); else await page.mouse.click(x, y); await page.waitForTimeout(120) }
export const cabeca = async (page: Page): Promise<string> => ((await ficha(page).count()) === 0 ? '(sem ficha)' : (await ficha(page).innerText()).split('\n').slice(0, 2).join(' / '))
/** Os registros do Construtor como estao agora na loja. */
export const registro = async (page: Page, tabela: string): Promise<any[]> => ((await le(page)).tabelas as any)[tabela] ?? []
