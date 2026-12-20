/**
 * As fotos do esgoto grande pelo MESMO caminho da T1c (`abrir-esgoto.spec.ts`): o mestre abre a pasta `grande/` no
 * disco de mentira, a mesa online abre, e a câmera vai a cada área pela roda e pelo arrasto do botão do meio. Grava
 * em `docs/design/esgoto-grande/grande/<prefixo>-<nome>.png` (a redução para até 300 KB é feita depois, fora do teste).
 * Só com LAB_PROVAR_ESGOTO=1 e VITE_LAB_SONDA=1 (a câmera é lida da sonda). LAB_FOTOS_ETAPA dá o prefixo (t1b, t2).
 *
 *   cd client; $env:LAB_PROVAR_ESGOTO='1'; $env:VITE_LAB_SONDA='1'; $env:LAB_FOTOS_ETAPA='t1b'; npx playwright test e2e/esgoto/fotos-esgoto.spec.ts
 */
import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { esconderColunaDireita } from '../helpers/colunaDireita'
import { fecharAsJogadoras, mestreAbreAMesa } from '../helpers/lanDeMentira'
import { arrastar, naTela } from './medir'

const PASTA = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/design/esgoto-grande/grande')
const ID = 'map_esgoto_grande'
const CASA = 64

/** As áreas de cada etapa: nome, centro em casas e quantos px de tela por casa. */
const AREAS: Record<string, ReadonlyArray<readonly [string, number, number, number]>> = {
  t1b: [
    ['visao-geral', 70, 48, 9],
    ['parte-1-eixo-e-engrenagens', 47, 33, 24],
    ['cofre-e-trancas', 54, 27, 17],
  ],
  t2: [
    ['visao-geral', 70, 48, 9],
    ['fornalha', 19, 45, 22],
    ['eclusas', 122, 38, 18],
  ],
}

/** Leva o ponto do mundo ao centro da tela e ajusta o zoom pela roda até a casa ter ~`alvo` px (o de `abrir-esgoto`). */
async function olharPara(page: Page, mundo: { x: number; y: number }, alvo: number): Promise<void> {
  const tela = await page.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  const centro = { x: tela.x + tela.width / 2, y: tela.y + tela.height / 2 }
  for (let i = 0; i < 80; i += 1) {
    const p = await naTela(page, 'appMestre', mundo.x, mundo.y)
    const casa = CASA * p.escala
    if (Math.abs(casa - alvo) / alvo < 0.12) break
    await page.mouse.move(p.x, p.y)
    await page.mouse.wheel(0, casa > alvo ? 100 : -100)
    await page.waitForTimeout(60)
  }
  for (let i = 0; i < 6; i += 1) {
    const p = await naTela(page, 'appMestre', mundo.x, mundo.y)
    if (Math.hypot(p.x - centro.x, p.y - centro.y) < 20) break
    const dentro = (q: { x: number; y: number }): { x: number; y: number } => ({ x: Math.min(Math.max(q.x, tela.x + 10), tela.x + tela.width - 10), y: Math.min(Math.max(q.y, tela.y + 10), tela.y + tela.height - 10) })
    const de = dentro(p)
    await arrastar(page, de, dentro({ x: de.x + (centro.x - p.x), y: de.y + (centro.y - p.y) }), 300, 'middle')
    await page.waitForTimeout(200)
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('fotos do esgoto grande (até 3 por etapa)', async ({ page: mestre }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(180_000)
  const etapa = process.env.LAB_FOTOS_ETAPA ?? 't1b'
  const areas = AREAS[etapa]
  if (areas === undefined) throw new Error(`etapa sem áreas: ${etapa}`)
  await mestre.setViewportSize({ width: 1920, height: 1080 })
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(e.message))
  const disco = { [`C:/appdata/maps/${ID}/map.json`]: readFileSync(resolve(PASTA, 'map.json'), 'utf8'), [`C:/appdata/maps/${ID}/adventure.json`]: readFileSync(resolve(PASTA, 'adventure.json'), 'utf8') }
  await mestreAbreAMesa(mestre, { arquivos: disco, aventura: 'Esgoto: o grande', codigo: 'FOTOS1', guardaAsGravacoes: false })
  await esconderColunaDireita(mestre)
  await expect(mestre.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 30_000 })
  await mestre.waitForTimeout(2_500)
  const tela = await mestre.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  for (const [nome, x, y, zoom] of areas) {
    await olharPara(mestre, { x: x * CASA, y: y * CASA }, zoom)
    await mestre.waitForTimeout(1_500)
    await mestre.screenshot({ path: resolve(PASTA, `${etapa}-${nome}.png`), clip: tela })
    console.log(`[fotos] ${etapa}-${nome}.png: centro (${x}, ${y}), ${zoom} px por casa`)
  }
  console.log(`[fotos] erros de página: ${erros.length === 0 ? 0 : erros.join(' | ')}`)
  expect(erros).toEqual([])
})
