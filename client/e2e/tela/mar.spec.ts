// As obras do mar e a costa de uma cidade costeira que ja estava no mapa.
import { test } from '@playwright/test'
import { pickTool } from '../helpers/tools'
import { cidadeErguida, COSTEIRA } from '../../src/regras/cidade/mar/mar.testkit'
import { abrirDoMapa } from '../../src/regras/construtor/combinar'
import { linhaDaRua } from '../../src/regras/construtor/lugares'
import { ateOFim } from '../../src/regras/construtor/prontas'
import { abre, arrasta, barrinha, cabeca, camera, chegaPerto, clica, comACidadeNaMao, dizer, ficha, foto, le, naGaveta, passo, pronto, puxa, px, registro, resumo, solta, umDesfazer, ver, type P } from './comum'

const CHAVE = 'TESTE-CLAUDE Costa'
/* eslint-disable @typescript-eslint/no-explicit-any */
test('obras do mar e costa', async ({ page }) => {
  test.setTimeout(1_500_000)
  const map = cidadeErguida(COSTEIRA, 5)
  const G = map.grid
  const t = ateOFim(abrirDoMapa(map)).cidade.mesa.t
  const obras = [...t.obras.values()]
  const quebra = obras.find((o) => o.feitio === 'quebramar')
  if (quebra === undefined) throw new Error('sem quebra-mar')
  dizer('mapa', map.width, map.height, 'obras', obras.map((o) => `${o.feitio}:${o.p.length}`))
  await comACidadeNaMao(page, CHAVE, 'COSTA1', { largura: map.width, altura: map.height, grade: G }, map)
  await pronto(page)
  await foto(page, '0-cidade')
  dizer('camera', await camera(page), resumo(await le(page)))
  const linha = linhaDaRua(quebra)
  const meio = linha[Math.floor(linha.length / 2)]
  const [x0, y0, x1, y1] = [Math.min(...linha.map((p) => p[0])), Math.min(...linha.map((p) => p[1])), Math.max(...linha.map((p) => p[0])), Math.max(...linha.map((p) => p[1]))]
  const centro: P = [(x0 + x1) / 2, (y0 + y1) / 2]
  const zoom = Math.min(20, 700 / Math.max(x1 - x0, y1 - y0))
  const obra = async (): Promise<any> => (await registro(page, 'obras')).find((o) => o.id === quebra.id) ?? quebra

  await passo('1 escolher', page, async () => {
    await chegaPerto(page, centro, G, zoom)
    await abre(page, 'Selecionar'); await solta(page)
    await clica(page, meio, G)
    await page.waitForTimeout(400)
    ver('clicar no quebra-mar abre a ficha dele', (await cabeca(page)).startsWith('Quebra-mar'), await cabeca(page))
    await pronto(page); await foto(page, '1-quebra-mar-escolhido')
  })
  await passo('2 puxar a ponta', page, async () => {
    const antes = await le(page)
    const k = quebra.p.length - 1
    const [a, b] = [quebra.p[k], quebra.p[k - 1]]
    const d = Math.hypot(a[0] - b[0], a[1] - b[1])
    const para: P = [a[0] + ((a[0] - b[0]) / d) * 5, a[1] + ((a[1] - b[1]) / d) * 5]
    await puxa(page, a, para, G, '2-puxando-a-ponta')
    const depois = await le(page)
    await page.waitForTimeout(600); await pronto(page); await foto(page, '2-ponta-puxada')
    ver('a ponta foi', depois.mapa !== antes.mapa, resumo(depois))
    await umDesfazer(page, antes, depois, 'ponta')
  })
  await passo('3 losango e tirar ponto', page, async () => {
    const o = await obra()
    const antes = await le(page)
    const [a, b] = [o.p[0], o.p[1]]
    const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const l = linhaDaRua(o)
    const perto = l.reduce((melhor: P, p: P) => (Math.hypot(p[0] - m[0], p[1] - m[1]) < Math.hypot(melhor[0] - m[0], melhor[1] - m[1]) ? p : melhor), l[0])
    await foto(page, '3-antes-do-losango')
    const n = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [nx, ny] = [-(b[1] - a[1]) / n, (b[0] - a[0]) / n]
    const alvo: P = [perto[0] + nx * 5, perto[1] + ny * 5]
    await puxa(page, perto, alvo, G, '3-losango')
    const depois = await le(page)
    const novo = await obra()
    ver('o losango virou ponto', novo.p.length === o.p.length + 1, `${o.p.length} -> ${novo.p.length}`)
    await page.waitForTimeout(500); await foto(page, '3-com-mais-um-ponto')
    await umDesfazer(page, antes, depois, 'losango')
    const k = (await obra()).p.findIndex((p: P) => Math.hypot(p[0] - alvo[0], p[1] - alvo[1]) < 1.5)
    if (k >= 0) await clica(page, (await obra()).p[k], G, 2)
    ver('dois cliques tiram o ponto', (await obra()).p.length === o.p.length, (await obra()).p.length)
  })
  await passo('4 largura, chao e cadeado', page, async () => {
    const antes = await le(page)
    const larga = ficha(page).getByRole('slider', { name: /^Largura/ })
    await larga.focus(); for (let k = 0; k < 10; k += 1) await page.keyboard.press('ArrowRight')
    const depois = await le(page)
    ver('alargou', (await obra()).largura > quebra.largura + 1, `${quebra.largura} -> ${(await obra()).largura}`)
    await umDesfazer(page, antes, depois, 'dez toques na largura')
    await ficha(page).getByLabel('Feito de').selectOption({ label: 'Terra' })
    await le(page); await page.waitForTimeout(700); await pronto(page); await foto(page, '4-largo-de-terra')
    await ficha(page).getByLabel('Feito de').selectOption({ label: 'Lajota' })
    await le(page); await page.waitForTimeout(700); await foto(page, '4-de-lajota')
    await page.keyboard.press('Control+z'); await le(page)
    await page.keyboard.press('Control+z'); await le(page)
    await barrinha(page, /^Trancar/).or(ficha(page).getByRole('button', { name: /^Trancar/ })).first().click()
    await le(page)
    const n = (await registro(page, 'obras')).length
    await page.mouse.move(1000, 300); await page.keyboard.press('Delete')
    await le(page); await foto(page, '4-trancado')
    ver('trancado nao se apaga', (await registro(page, 'obras')).length === n, `${n}`)
    await ficha(page).getByRole('button', { name: /^Destrancar/ }).click(); await le(page)
  })
  await passo('5 copiar e apagar', page, async () => {
    const antes = await le(page)
    const n = (await registro(page, 'obras')).length
    await page.keyboard.press('Control+d')
    const copiado = await le(page)
    ver('copiou', (await registro(page, 'obras')).length === n + 1, resumo(copiado))
    await page.waitForTimeout(600); await foto(page, '5-copia')
    await page.keyboard.press('Delete')
    await le(page)
    ver('apagou so a copia', (await registro(page, 'obras')).length === n)
    await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await le(page)
    void antes
  })
  await passo('6 pier e cais', page, async () => {
    for (const feitio of ['pier', 'cais'] as const) {
      const o = obras.find((v) => v.feitio === feitio)
      if (o === undefined) { dizer('sem', feitio); continue }
      const l = linhaDaRua(o)
      await solta(page)
      await chegaPerto(page, l[Math.floor(l.length / 2)], G, 22)
      const a = l[Math.floor(l.length / 2)]; const b = l[Math.max(0, Math.floor(l.length / 2) - 1)]
      await clica(page, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], G)
      await page.waitForTimeout(400); await pronto(page)
      dizer(feitio, await cabeca(page))
      await foto(page, `6-${feitio}`)
    }
  })
  await passo('7 pier novo ponto a ponto', page, async () => {
    await solta(page)
    await chegaPerto(page, centro, G, zoom)
    const antes = await le(page)
    await abre(page, 'Água e muros')
    await page.waitForTimeout(400); await foto(page, '7-gaveta')
    await naGaveta(page, 'Píer').click()
    await naGaveta(page, 'Curva').click()
    const pontos: P[] = [[centro[0] - 8, centro[1] - 6], [centro[0], centro[1] - 2], [centro[0] + 2, centro[1] + 7]]
    for (const p of pontos) await clica(page, p, G)
    await page.keyboard.press('Enter')
    const depois = await le(page)
    ver('o pier nasceu sem nome', (await registro(page, 'obras')).length === antes.tabelas.obras?.length + 1 || depois.mapa !== antes.mapa, JSON.stringify((await registro(page, 'obras')).at(-1)))
    await page.waitForTimeout(600); await pronto(page); await foto(page, '7-pier-novo')
    await umDesfazer(page, antes, depois, 'pier novo')
  })
  await passo('8 costa', page, async () => {
    await abre(page, 'Selecionar'); await solta(page)
    const terras = [...t.aguas.values()].filter((a) => a.faz === 'terra').sort((a, b) => b.p.length - a.p.length)
    dizer('terras', terras.map((a) => `${a.p.length} pontos`))
    const terra = terras[0]
    const dentro = terra.p.filter(([x, y]) => x > 10 && y > 10 && x < map.width - 10 && y < map.height - 10)
    const alvo = dentro.sort((a, b) => Math.hypot(a[0] - centro[0], a[1] - centro[1]) - Math.hypot(b[0] - centro[0], b[1] - centro[1]))[Math.min(2, dentro.length - 1)]
    await chegaPerto(page, alvo, G, 14)
    await foto(page, '8-antes')
    await clica(page, [alvo[0] + 0.3, alvo[1] + 0.3], G)
    await page.waitForTimeout(500)
    dizer('clique na praia', await cabeca(page))
    await foto(page, '8-praia-escolhida')
    const antes = await le(page)
    const rumo = Math.atan2(centro[1] - alvo[1], centro[0] - alvo[0])
    await puxa(page, alvo, [alvo[0] + Math.cos(rumo) * 7, alvo[1] + Math.sin(rumo) * 7], G, '8-puxando')
    await page.waitForTimeout(1500)
    const depois = await le(page)
    await pronto(page); await page.waitForTimeout(1500); await foto(page, '8-puxada')
    ver('a praia andou', depois.mapa !== antes.mapa, resumo(depois))
    dizer('obras depois da costa', (await registro(page, 'obras')).length, 'de', obras.length)
    await page.keyboard.press('Control+z'); ver('a costa volta com um Ctrl+Z', (await le(page)).mapa === antes.mapa)
  })
  await passo('9 pela seta', page, async () => {
    await solta(page); await page.keyboard.press('Escape')
    await chegaPerto(page, centro, G, zoom)
    await pickTool(page, 'Selecionar')
    await clica(page, meio, G)
    await page.waitForTimeout(600); await foto(page, '9-seta')
    await page.getByRole('button', { name: 'Editar na Cidade' }).click()
    await page.locator('.lb-ctr-pe').waitFor(); await page.waitForTimeout(1500)
    ver('abre com ele escolhido', (await cabeca(page)).startsWith('Quebra-mar'), await cabeca(page))
    await foto(page, '9-pela-seta')
  })
  void arrasta; void px
})
