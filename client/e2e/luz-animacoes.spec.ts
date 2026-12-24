// AS ANIMAÇÕES NOVAS DA LUZ (item 12 do goal de 22/12/2026): o mestre escolhe cada uma no painel, e as duas telas a
// mostram. SÓ cliques (a LAN de mentira, helpers/lanDeMentira.ts).
//
// O QUE PROVA, pela cor do chão em volta da luz, de noite, nas duas telas:
//   1. Cada uma das 13, escolhida no painel, fica marcada, entra no mapa e mexe no chão do mestre e no da jogadora.
//   2. A força da animação no começo do deslizante deixa a mesma animação quase parada, nas duas telas.
//   3. Com "menos movimento" no sistema, as 13 ficam paradas: o mesmo chão um segundo depois.
//
// COMO RODAR: npx playwright test e2e/luz-animacoes.spec.ts --workers=1 --trace=off --reporter=line
import { expect, test, type Page } from '@playwright/test'
import { sala } from '../src/lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import type { TipoDeRitmoDaLuz } from '../src/types/mapa/luzes'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { coresNoChao, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Luz animada'
const LARA = 'Lara'
const TELA = { width: 1366, height: 768 }
const LUZ = { x: 650, y: 200, raio: 225 }
/** O chão em volta da luz, fora do marcador dela: a cada lado, porque os fachos e a espiral dão a volta. */
const CHAO = [{ x: 90, y: 0 }, { x: 0, y: 90 }, { x: -64, y: 64 }, { x: 64, y: -64 }].map((p) => ({ x: LUZ.x + p.x, y: LUZ.y + p.y }))
/** De 0 a 255: quanto um canal do chão tem de mudar para a tela estar animada, e quanto ainda é a tela parada. */
const MEXEU = 6
const PARADO = 1.5
const ASSENTAR_MS = 1500
/** Mais de meia volta do arco-íris na velocidade rápida: a cor passa pelos dois lados da roda. */
const MEDIR_MS = 4500
/** Na força de 10%, no máximo esta parte do que o chão mexia com a animação inteira. */
const QUASE_PARADA = 0.35
/** `PROVA_LUZ=<pasta>` guarda a foto das duas telas em cada animação. */
const FOTOS = process.env.PROVA_LUZ

const ANIMACOES: readonly (readonly [nome: string, tipo: TipoDeRitmoDaLuz])[] = [
  ['Vela', 'vela'], ['Tocha', 'tocha'], ['Brasa', 'brasa'], ['Respira', 'respira'], ['Coração', 'coracao'], ['Ondas', 'ondas'], ['Espiral', 'redemoinho'],
  ['Fantasma', 'fantasma'], ['Arco-íris', 'arcoiris'], ['Giratória', 'giratoria'], ['Neon', 'neon'], ['Relâmpago', 'relampago'], ['Música', 'musica'],
]

const lara: Token = { id: 'lara', characterId: null, name: LARA, x: 500, y: 200, size: 1, image: null, color: '#e0c060' }

function mapa(): MapData {
  return {
    ...createEmptyMap(CHAVE, CHAVE, 20, 8, 50),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 500, cy: 200, w: 1000, h: 400 }, op: 'add', modifiers: {} }],
    regions: [sala('galeria', 0, 1000, { fillColor: '#8b8782' })],
    tokens: [lara],
    lights: [{ id: 'lampada', x: LUZ.x, y: LUZ.y, radius: LUZ.raio, color: '#ffb060', intensity: 1 }],
  }
}

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const aventura = { version: 1, id: 'adv_luz_animada', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa()),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O quanto o chão mudou desde a primeira leitura: lê até mexer (o relâmpago espera a hora dele). */
async function mexeu(page: Page, nome: string): Promise<void> {
  const canais = async (): Promise<number[]> => (await coresNoChao(page, CHAO, 8)).flat()
  const antes = await canais()
  await expect.poll(async () => Math.max(...(await canais()).map((canal, i) => Math.abs(canal - (antes[i] ?? 0)))), { message: `${nome}: o chão mexe`, timeout: 15_000, intervals: [120] }).toBeGreaterThan(MEXEU)
}

/** O quanto a cor do chão sobe e desce durante `MEDIR_MS`, de 0 a 255, no canal que mais mexe. */
async function vaivem(page: Page): Promise<number> {
  const lidas: number[][] = []
  const fim = Date.now() + MEDIR_MS
  while (Date.now() < fim) lidas.push((await coresNoChao(page, CHAO, 8)).flat())
  return Math.max(...(lidas[0] ?? []).map((_, i) => Math.max(...lidas.map((l) => l[i] ?? 0)) - Math.min(...lidas.map((l) => l[i] ?? 0))))
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('cada animação escolhida no painel mexe nas duas telas, na força escolhida, e com menos movimento todas ficam paradas', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'LUZANI', guardaAsGravacoes: false })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 10_000 })
  await mestreAtribui(mestre, LARA, LARA)
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.locator('#lb-rail-panel-room').getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: 'Noite' }).click()
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(ASSENTAR_MS)

  const noMapa = await naTela(mestre, LUZ.x, LUZ.y)
  await mestre.mouse.click(noMapa.x, noMapa.y)
  const ritmo = mestre.getByRole('radiogroup', { name: 'Ritmo', exact: true })
  const escolher = async (nome: string): Promise<void> => {
    const opcao = ritmo.getByRole('radio', { name: nome, exact: true })
    await opcao.click()
    await expect(opcao).toHaveAttribute('aria-checked', 'true')
  }

  for (const [nome, tipo] of ANIMACOES) {
    await escolher(nome)
    // A música segue o som: não tem velocidade para escolher.
    if (tipo !== 'musica') await mestre.getByRole('radiogroup', { name: 'Velocidade' }).getByRole('radio', { name: 'Rápida' }).click()
    await expect.poll(() => mestre.evaluate(async () => (await import('/src/stores/mapStore.ts')).useMapStore.getState().map.lights[0]?.ritmo?.tipo)).toBe(tipo)
    await Promise.all([mexeu(mestre, `${nome}, no mestre`), mexeu(tela, `${nome}, na jogadora`)])
    if (FOTOS !== undefined) for (const [page, quem] of [[mestre, 'mestre'], [tela, 'jogadora']] as const) await page.screenshot({ path: `${FOTOS}/${tipo}-${quem}.png` })
  }

  // Cor, e não brilho: o "Brilho mínimo" não a alcança, só a força.
  await escolher('Arco-íris')
  const inteira = await Promise.all([vaivem(mestre), vaivem(tela)])
  const forca = mestre.getByLabel('Força da animação', { exact: true })
  await forca.scrollIntoViewIfNeeded()
  const trilho = await forca.boundingBox()
  if (trilho === null) throw new Error('sem o deslizante da força')
  await mestre.mouse.click(trilho.x + 2, trilho.y + trilho.height / 2)
  await expect(forca).toHaveValue('10')
  await mestre.waitForTimeout(ASSENTAR_MS)
  const fraca = await Promise.all([vaivem(mestre), vaivem(tela)])
  for (const [i, quem] of ['mestre', 'jogadora'].entries()) expect(fraca[i], `${quem}: com pouca força o chão quase não muda de cor (inteira: ${inteira[i]})`).toBeLessThan(QUASE_PARADA * (inteira[i] ?? 0))
  await mestre.mouse.click(trilho.x + trilho.width - 2, trilho.y + trilho.height / 2)
  await expect(forca).toHaveValue('100')

  for (const page of [mestre, tela]) await page.emulateMedia({ reducedMotion: 'reduce' })
  await mestre.waitForTimeout(ASSENTAR_MS)
  for (const [nome] of ANIMACOES) {
    await escolher(nome)
    await mestre.waitForTimeout(700)
    for (const [page, quem] of [[mestre, 'mestre'], [tela, 'jogadora']] as const) {
      const antes = (await coresNoChao(page, CHAO, 8)).flat()
      await page.waitForTimeout(1000)
      const depois = (await coresNoChao(page, CHAO, 8)).flat()
      expect(Math.max(...depois.map((canal, i) => Math.abs(canal - (antes[i] ?? 0)))), `${nome}, ${quem}: parada`).toBeLessThan(PARADO)
    }
  }
})
