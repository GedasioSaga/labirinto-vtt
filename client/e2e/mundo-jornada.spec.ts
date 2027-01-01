// O MAPA DO MUNDO (31/12/2026), só por cliques: o mestre cria o mundo, troca o estilo, desenha terra, abre uma cidade, sorteia outra,
// guarda e volta, traz o grupo e anda; a Bia arrasta o mapa na tela dela e vê só o que o grupo conhece.
// COMO RODAR: npx playwright test e2e/mundo-jornada.spec.ts --workers=1 --trace=off
// Fotos (mundos inventados): MUNDO_FOTOS=<pasta fora do repositório>. Fluidez cobrada: LAB_FLUIDEZ=1 (em máquina cheia, só anota).
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { fotoEm } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { medir } from './helpers/medirNaJornada'

// Cada gesto tem o seu teto: um botão que mudou de lugar reprova em meio minuto, e não na hora do teste inteiro.
test.use({ trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 30_000 })
test.afterEach(async () => { await fecharAsJogadoras() })

const AVENTURA = 'TESTE Mundo', G = 64, ESPERA = 30_000
const FOTOS = process.env.MUNDO_FOTOS ?? '', COBRA_FLUIDEZ = process.env.LAB_FLUIDEZ === '1'
const TELA = { width: 1440, height: 900 }

const disco = (): Record<string, string> => ({
  'C:/appdata/maps/map_estrada/map.json': serializeMap({ ...createEmptyMap('map_estrada', AVENTURA, 14, 8, G), tokens: [{ id: 'tok-lara', characterId: null, name: 'Lara', x: 6.5 * G, y: 4.5 * G, size: 1, image: null }] }),
  'C:/appdata/maps/map_estrada/adventure.json': JSON.stringify({ version: 1, id: 'adv_mundo', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Estrada', file: 'map.json' }] }),
})
const mapa = (p: Page) => p.locator('canvas.lb-mundo-mapa')
const pronto = async (p: Page): Promise<void> => { await expect(p.locator('canvas.lb-mundo-mapa[data-pronto]')).toBeVisible({ timeout: ESPERA }); await p.waitForTimeout(600) }

/** O mapa em miniatura, para saber se o desenho mudou. */
const cara = (p: Page): Promise<string> => mapa(p).evaluate((c) => {
  const mini = document.createElement('canvas')
  mini.width = 64; mini.height = 40
  if (c instanceof HTMLCanvasElement) mini.getContext('2d')?.drawImage(c, 0, 0, 64, 40)
  return mini.toDataURL()
})
/** O estilo novo entra por cima do velho quando fica pintado: espera ele chegar e parar de clarear. */
async function esperarOEstilo(p: Page, antes: string): Promise<void> {
  let ultima = antes
  for (let volta = 0; volta < 40; volta += 1) {
    await p.waitForTimeout(300)
    const agora = await cara(p)
    if (agora !== antes && agora === ultima) return
    ultima = agora
  }
}

const ABRIR_O_MAPA = /^Abrir o mapa des/, ABRIR_A_CIDADE = 'Abrir o mapa desta cidade'
/** Anda com o mouse pelo mapa até o cursor virar mão em cima de um lugar, e clica nele. `pular`: quantos lugares deixar passar. */
async function clicarNumLugar(p: Page, pular = 0, serve: string | RegExp = ABRIR_O_MAPA): Promise<void> {
  let faltam = pular, fora = true
  for (let y = 180; y < 700; y += 22) {
    for (let x = 160; x < 1000; x += 22) {
      await p.mouse.move(x, y)
      const emCima = (await mapa(p).evaluate((c) => (c instanceof HTMLElement ? c.style.cursor : ''))) === 'pointer'
      if (!emCima) { fora = true; continue }
      if (!fora) continue
      fora = false
      if (faltam > 0) { faltam -= 1; continue }
      await p.mouse.click(x, y)
      await p.waitForTimeout(120)
      if (await p.getByRole('button', { name: serve }).isVisible().catch(() => false)) return
    }
  }
  throw new Error('nenhum lugar respondeu ao clique')
}

test('o mestre faz um mundo e o grupo viaja nele, com a jogadora vendo só o que conhece', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'MUND01', guardaAsGravacoes: true })
  const bia = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  await mestreAtribui(mestre, 'Bia', 'Lara')

  await mestre.getByRole('tab', { name: 'Cenas', exact: true }).click()
  const aoCriar = await medir(mestre, 'mundo: o mestre cria o mundo', async () => { await mestre.getByRole('button', { name: '+ Mapa do mundo' }).click(); await pronto(mestre) })
  await fotoEm(FOTOS, mestre, '01-mundo-novo')

  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('button', { name: 'Reinos em paz' }).click()
  await pronto(mestre)
  for (const estilo of ['Pergaminho', 'Atlas', 'Político', 'Reinos temáticos', 'Satélite pintado', 'Ilustrado']) {
    const antes = await cara(mestre)
    await mestre.getByRole('button', { name: estilo, exact: true }).click()
    await esperarOEstilo(mestre, antes)
    await fotoEm(FOTOS, mestre, `02-estilo-${estilo.toLowerCase().replaceAll(' ', '-')}`)
  }

  const ferramentas = mestre.getByRole('toolbar', { name: 'Ferramentas do mundo' })
  await ferramentas.getByRole('button', { name: 'Terra', exact: true }).click()
  await mestre.mouse.move(430, 610)
  await mestre.mouse.down()
  await mestre.mouse.move(980, 640, { steps: 24 })
  await mestre.mouse.up()
  await pronto(mestre)
  await fotoEm(FOTOS, mestre, '03-terra-desenhada')
  await mestre.keyboard.press('Control+z')
  await pronto(mestre)
  await ferramentas.getByRole('button', { name: 'Mover', exact: true }).click()

  const doMestre = await medir(mestre, 'mundo: mestre arrasta e aproxima', async () => {
    for (const x of [420, 700, 520]) { await mestre.mouse.move(600, 460); await mestre.mouse.down(); await mestre.mouse.move(x, 420, { steps: 30 }); await mestre.mouse.up() }
    for (const d of [-240, -240, 240, 240]) { await mestre.mouse.wheel(0, d); await mestre.waitForTimeout(160) }
  })
  await mestre.getByRole('button', { name: 'Folha inteira' }).click()

  await clicarNumLugar(mestre, 0, ABRIR_A_CIDADE)
  await fotoEm(FOTOS, mestre, '04-lugar-escolhido')
  await mestre.getByRole('button', { name: ABRIR_A_CIDADE }).click()
  const sortear = mestre.getByRole('button', { name: 'Sortear outra', exact: true }), guardar = mestre.getByRole('button', { name: 'Guardar esta', exact: true })
  await expect(sortear).toBeEnabled({ timeout: 90_000 })
  await mestre.waitForTimeout(2_000)
  await fotoEm(FOTOS, mestre, '05-cidade-do-lugar')
  await sortear.click()
  await expect(guardar).toBeEnabled({ timeout: 90_000 })
  await guardar.click()
  await expect(mestre.getByRole('button', { name: 'Guardada', exact: true })).toBeVisible()
  await mestre.getByRole('button', { name: 'Voltar ao mundo' }).click()
  await pronto(mestre)

  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('button', { name: 'Trazer o grupo para este mapa' }).click()
  await expect(mapa(bia)).toBeVisible({ timeout: ESPERA })
  await bia.waitForTimeout(4_000)
  await fotoEm(FOTOS, bia, '06-tela-da-jogadora')
  // Ali ela só olha: o painel não oferece o que age no mapa da cena.
  await expect(bia.getByRole('button', { name: 'Sinalizar' })).toHaveCount(0)
  // O mapa fica por baixo dos painéis dela, e o mouse chega nele.
  const arrastando = await medir(bia, 'mundo: a jogadora arrasta e aproxima', async () => {
    await bia.mouse.move(720, 450)
    await bia.mouse.down()
    await bia.mouse.move(560, 380, { steps: 30 })
    expect(await mapa(bia).evaluate((c) => (c instanceof HTMLElement ? c.style.cursor : ''))).toBe('grabbing')
    await bia.mouse.move(720, 450, { steps: 30 })
    await bia.mouse.up()
    for (const d of [-240, -240, 240, 240]) { await bia.mouse.wheel(0, d); await bia.waitForTimeout(160) }
  })

  await clicarNumLugar(mestre, 3)
  await mestre.getByRole('button', { name: 'Levar o grupo', exact: true }).click()
  await expect(mestre.getByRole('button', { name: 'Andar um dia' })).toBeEnabled({ timeout: ESPERA })
  await fotoEm(FOTOS, mestre, '07-viagem-planejada')
  const daBia = await medir(bia, 'mundo: a jogadora vê a viagem', async () => {
    await mestre.getByRole('button', { name: 'Ir até o fim' }).click()
    await bia.waitForTimeout(7_000)
  })
  await fotoEm(FOTOS, mestre, '08-viagem-no-mestre')
  await fotoEm(FOTOS, bia, '09-viagem-na-jogadora')

  if (!COBRA_FLUIDEZ) return
  for (const m of [aoCriar, doMestre, arrastando, daBia]) expect(m.longtaskMaxMs).toBeLessThan(200)
  for (const m of [doMestre, arrastando]) expect(m.frameP95Ms ?? 0).toBeLessThanOrEqual(20)
})
