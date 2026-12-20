/**
 * As fotos do esgoto grande pelo MESMO caminho da T1c (`abrir-esgoto.spec.ts`): o mestre abre a pasta `grande/` no
 * disco de mentira, a mesa online abre, e a câmera vai a cada área pela roda e pelo arrasto do botão do meio. Grava
 * em `docs/design/esgoto-grande/grande/<prefixo>-<nome>.png` (a redução para até 300 KB é feita depois, fora do teste).
 * Só com LAB_PROVAR_ESGOTO=1 e VITE_LAB_SONDA=1 (a câmera é lida da sonda). LAB_FOTOS_ETAPA dá o prefixo (t1b, t2, t3).
 *
 *   cd client; $env:LAB_PROVAR_ESGOTO='1'; $env:VITE_LAB_SONDA='1'; $env:LAB_FOTOS_ETAPA='t1b'; npx playwright test e2e/esgoto/fotos-esgoto.spec.ts
 */
import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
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
  // T3: as 2 da T2 que faltaram (Fornalha e Eclusas), a visão geral nova e os 2 recortes do setor R.
  t3: [
    ['visao-geral', 70, 48, 9],
    ['fornalha', 19, 45, 22],
    ['eclusas', 122, 38, 18],
    ['rio-de-baixo', 65, 82, 20],
    ['obra-velha', 112, 82, 26],
  ],
  // T3c: só as salas que mudaram (puzzles, fechaduras e placas dos painéis).
  t3c: [
    ['juncao-e-cisterna', 73, 42, 20],
    ['mercado', 36, 11, 20],
    ['fornalha', 28, 38, 20],
    ['montante', 104, 9, 22],
    ['gruta-e-casa-do-dreno', 58, 86, 22],
  ],
  // T3d: as salas novas (desafios e cofre dos selos), a janela do escritório, alguns selos e os rótulos afastados
  // (sala das réguas; a casa do dreno sai na foto da margem).
  t3d: [
    ['mercado-cofre-dos-selos-e-escritorio', 31, 12, 20],
    ['centro-despensa-do-gas', 40, 55, 24],
    ['montante-reguas-e-tanque-baixo', 108, 11, 22],
    ['rio-de-baixo-margem-e-fenda', 57, 82, 18],
    ['obra-velha-camara-e-escada', 110, 72, 24],
  ],
  // T3b, rodada 1: as salas que mudaram (junção, manômetros e a grade do bolsão; o cofre, o escritório, o depósito e a
  // enfermaria do Mercado; o portão da Montante; a câmara 1 das Eclusas com a válvula vermelha).
  t3b: [
    ['juncao-manometros-e-grade-do-bolsao', 80, 42, 20],
    ['mercado-cofre-deposito-e-enfermaria', 48, 10, 22],
    ['montante-portao-e-tanque-baixo', 112, 10, 22],
    ['eclusas-camara-1', 118, 26, 26],
  ],
  // T3b, rodada 2: os rótulos da Montante afastados; o poço fundo e o nicho da Linha Norte; as câmaras de ar e o poço
  // da caldeira da Linha Oeste; a água da represa na galeria.
  t3b2: [
    ['montante-portao-e-reguas', 104, 10, 22],
    ['norte-tanques-e-poco-fundo', 126, 8, 24],
    ['fornalha-camaras-e-poco-da-caldeira', 15, 53, 26],
    ['montante-galeria-da-represa', 64, 5, 18],
  ],
  // A 5ª foto da rodada 2: as fechaduras da chave-mestra na porta de ferro e no poço de serviço, depois de afastadas.
  t3b2b: [['centro-porta-de-ferro-e-bueiro', 68, 30, 26]],
}

/**
 * Recolhe a página do livro, se o botão estiver à vista. A T2 parou aqui: o helper `esconderColunaDireita` espera o
 * "Abrir a página" depois do clique e falhou; a foto é do canvas (o recorte da tela), então segue sem esperar.
 */
async function recolherSeDer(page: Page): Promise<void> {
  const recolher = page.getByRole('button', { name: 'Recolher a página' })
  const quantos = await recolher.count()
  console.log(`[fotos] botões "Recolher a página": ${quantos}`)
  // Recolhe todos (a T3 só recolhia o primeiro, e a coluna "Mesa online" ficou nas fotos).
  for (let i = 0; i < quantos; i += 1) {
    const visivel = recolher.first()
    if (!(await visivel.isVisible())) break
    await visivel.click()
    await page.waitForTimeout(300)
  }
  console.log(`[fotos] depois de recolher: ${await recolher.count()} botões "Recolher a página"`)
  await page.waitForTimeout(500)
}

/** Leva o ponto do mundo ao centro da tela e ajusta o zoom pela roda até a casa ter ~`alvo` px (o de `abrir-esgoto`). */
async function olharPara(page: Page, mundo: { x: number; y: number }, alvo: number): Promise<void> {
  const tela = await page.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  // Só a parte do canvas sem painel por cima (a coluna da direita, a barra de baixo, os botões do canto): o arrasto do
  // meio que começava na borda caía num painel e a página do mestre se perdia ("sem a sonda appMestre", T3).
  const livre = { x0: tela.x + tela.width * 0.08, x1: tela.x + tela.width * 0.8, y0: tela.y + tela.height * 0.1, y1: tela.y + tela.height * 0.82 }
  const centro = { x: (livre.x0 + livre.x1) / 2, y: (livre.y0 + livre.y1) / 2 }
  const dentro = (q: { x: number; y: number }): { x: number; y: number } => ({ x: Math.min(Math.max(q.x, livre.x0), livre.x1), y: Math.min(Math.max(q.y, livre.y0), livre.y1) })
  const centrar = async (): Promise<void> => {
    for (let i = 0; i < 10; i += 1) {
      const p = await naTela(page, 'appMestre', mundo.x, mundo.y)
      if (Math.hypot(p.x - centro.x, p.y - centro.y) < 20) break
      const de = dentro(p)
      await arrastar(page, de, dentro({ x: de.x + (centro.x - p.x), y: de.y + (centro.y - p.y) }), 300, 'middle')
      await page.waitForTimeout(200)
    }
  }
  // Centra ANTES do zoom: com o ponto fora da tela, a roda caía fora do canvas e o zoom não mudava (a T3 saiu com 2 fotos iguais).
  await centrar()
  for (let i = 0; i < 80; i += 1) {
    const p = await naTela(page, 'appMestre', mundo.x, mundo.y)
    const casa = CASA * p.escala
    if (Math.abs(casa - alvo) / alvo < 0.12) break
    const onde = dentro(p)
    await page.mouse.move(onde.x, onde.y)
    await page.mouse.wheel(0, casa > alvo ? 100 : -100)
    await page.waitForTimeout(60)
  }
  await centrar()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('fotos do esgoto grande (até 5 por etapa)', async ({ page: mestre }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(480_000)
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
  await recolherSeDer(mestre)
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
