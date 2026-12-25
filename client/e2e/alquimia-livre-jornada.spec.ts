// A MISTURA LIVRE (25/12/2026, docs/design/alquimia/DESENHO.md), do começo ao fim, só por cliques: o mestre põe a mesa e faz um
// pergaminho; a Bia colhe a flor do chão, mistura, descobre e bebe; o Caio lê a página dela no caderno dele, sem ninguém contar.
//
// O QUE PROVA:
//   1. A mesa ligada hoje nasce Livre, e o caderno do mestre tem todas as páginas; o da jogadora, nenhuma.
//   2. A mistura gasta uma planta e uma água, entrega o frasco, e a página aparece no caderno do Caio com o nome da Bia.
//   3. O frasco cura a ficha dela. O pergaminho dado pelo Acervo é lido na mesa dela. A página que o mestre mostra chega na hora.
//   4. Fluidez: p95 do quadro até 17 ms e nenhuma tarefa de 200 ms na mão da Bia (`LAB_FLUIDEZ=1`; em máquina cheia, só anota).
//   5. O segredo: nenhuma página por descobrir passa no socket de nenhuma das duas.
//   6. Cair no meio da mistura e depois do frasco pronto: ela volta à mesa, e nada se gasta nem se entrega duas vezes.
//   7. Longe da mesa, o caderno se lê em Lugares › Minhas pistas, com a página que chegou agora.
// COMO RODAR: npx playwright test e2e/alquimia-livre-jornada.spec.ts --workers=1 --trace=off
// Fotos (só layout, dados inventados): ALQUIMIA_FOTOS=<pasta fora do repositório>
import { expect, test, type Locator, type Page } from '@playwright/test'
import { itemParaDar } from '../src/lib/itemParaDar'
import { itemDoAcervoNoMapa, objetoDeItem } from '../src/lib/itemNoMapa'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { GESTOS } from '../src/minigames/alquimia/textos'
import { cadernoDoMestre, pergaminhoDe } from '../src/regras/alquimia/livre/caderno'
import { ITENS_DE_FABRICA } from '../src/regras/alquimia/itens'
import type { MapData, Token } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, livroDoMestre } from './helpers/livroDoMestre'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(async () => { await fecharAsJogadoras() })

const AVENTURA = 'TESTE Alquimia'
const FOTOS = process.env.ALQUIMIA_FOTOS ?? ''
const COBRA_FLUIDEZ = process.env.LAB_FLUIDEZ === '1'
const G = 64
const ESPERA = 30_000
const MESA = { x: 6 * G, y: 3.5 * G }
const FLOR = { x: 7.5 * G, y: 4.5 * G }
const PAGINAS = cadernoDoMestre(undefined)
const GAS = PAGINAS.find(({ chave }) => chave === 'e:liana')!
const MOSTRADA = PAGINAS.find(({ chave }) => chave === 'c:pedra')!
const PERGAMINHO = pergaminhoDe(GAS.chave, undefined, null)!

const item = (id: string) => itemParaDar(ITENS_DE_FABRICA.find((um) => um.id === id)!, [])
const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
const pessoa = (id: string, nome: string) => ({ id, tipo: 'jogador', nome, atributos, recursos: { hp: 80, sp: 50 }, maximos: { hp: 400, sp: 50 }, mochila: [{ ...item('alq_agua'), id: `${id}-agua`, quantidade: 3 }] })

function disco(): Record<string, string> {
  const ficha = (id: string, characterId: string, name: string, x: number, color: string): Token => ({ id, characterId, name, x: x * G, y: 4.5 * G, size: 1, image: null, color })
  const mapa: MapData = {
    ...createEmptyMap('map_alq', AVENTURA, 14, 8, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 7 * G, cy: 4 * G, w: 14 * G, h: 8 * G }, op: 'add', modifiers: {} }],
    tokens: [ficha('tok-lara', 'p-lara', 'Lara', 6.5, '#3c8cff'), ficha('tok-teo', 'p-teo', 'Teo', 5.5, '#e0a030')],
    props: [objetoDeItem('flor', FLOR, G * 0.7, itemDoAcervoNoMapa(item('alq_flor_vitalis'))!)],
  }
  const aventura = { version: 1, id: 'adv_alq', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Laboratório', file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [pessoa('p-lara', 'Lara'), pessoa('p-teo', 'Teo')] }
  return {
    'C:/appdata/maps/map_alq/map.json': serializeMap(mapa),
    'C:/appdata/maps/map_alq/adventure.json': JSON.stringify(aventura),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- só lê o motor da bancada pela árvore do React, para a mão do robô */
/** A mão do robô: acha o motor da bancada (só lê) e pergunta ao guia da demonstração onde a mão deve ir. No pilão, a mão é de gente. */
async function porAMao(pagina: Page): Promise<void> {
  await pagina.evaluate(async () => {
    const w = window as any
    const { criarGuia, agir } = await import(/* @vite-ignore */ String('/src/minigames/alquimia/guia.ts'))
    const palco: any = document.querySelector('.alq-palco')
    let f = palco[Object.keys(palco).find((k) => k.startsWith('__reactFiber$'))!]
    let motor: any = null
    while (f && !motor) {
      for (let h = f.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) if (h.memoizedState && typeof h.memoizedState.quadro === 'function') { motor = h.memoizedState; break }
      f = f.return
    }
    if (!motor) throw new Error('sem motor')
    w.__motor = motor; w.__mao = null; w.__q = []; w.__longas = []
    new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__longas.push(Math.round(e.duration)))).observe({ type: 'longtask' })
    const longe = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y)
    const perto = (l: any[], de: any) => l.reduce((m: any, x: any) => (m === null || longe(x, de) < longe(m, de) ? x : m), null)
    let etapa: any = null, guia: any = null, alvo: any = null, antes = performance.now()
    const moendo = (e: any, t: number) => {
      if (alvo === null || alvo.moida >= 1 || !e.pecas.includes(alvo)) alvo = perto(e.pecas.filter((x: any) => x.moida < 1), e.mao)
      if (alvo === null) return { x: e.mao.x, y: e.mao.y, aperta: false }
      const c = perto(e.carocos.filter((x: any) => !x.quebrado), alvo), ha = c === null ? 999 : longe(c, alvo)
      const rumo = c === null ? 0 : Math.atan2(c.y - alvo.y, c.x - alvo.x), recua = Math.max(0, Math.min(34, 66 - ha)), vai = Math.sin(t / 95) * 30, lado = ha > 200 ? 0.35 : rumo + Math.PI / 2
      const rachando = e.carocos.some((x: any) => !x.quebrado && x.racha > 0.35 && longe(x, e.mao) < 60)
      return { x: alvo.x - Math.cos(rumo) * recua + Math.cos(lado) * vai, y: alvo.y - Math.sin(rumo) * recua + Math.sin(lado) * vai, aperta: !rachando }
    }
    const anda = (t: number) => {
      requestAnimationFrame(anda)
      const p = motor.preparo
      if (!p || motor.ler().fase !== 'jogo') { w.__mao = null; antes = t; return }
      w.__q.push(t - antes)
      if (p.etapa !== etapa) { etapa = p.etapa; guia = criarGuia(true) }
      for (let i = Math.min(12, Math.round((t - antes) * 0.12)); i > 0; i -= 1) agir(guia, etapa)
      antes = t
      w.__mao = etapa.tipo === 'moer' ? moendo(etapa, t) : { x: guia.mao.x, y: guia.mao.y, aperta: guia.mao.aperta }
    }
    requestAnimationFrame(anda)
  })
}

async function joga(pagina: Page, bancada: Locator): Promise<string> {
  const c = (await pagina.locator('.alq-palco').boundingBox())!
  let baixo = false
  const fim = Date.now() + 150_000
  while (Date.now() < fim) {
    const { mao, fase, painel } = await pagina.evaluate(() => ({ mao: (window as any).__mao, fase: (window as any).__motor.ler().fase as string, painel: document.querySelector('.alq-painel') !== null }))
    if (fase === 'resultado' || fase === 'bancada') { if (baixo) await pagina.mouse.up(); return fase }
    if (painel) { if (baixo) await pagina.mouse.up(); baixo = false; await bancada.getByRole('button', { name: 'Tentar de novo' }).click(); continue }
    if (mao === null) { if (baixo) await pagina.mouse.up(); baixo = false; await pagina.waitForTimeout(20); continue }
    await pagina.mouse.move(c.x + (mao.x / 960) * c.width, c.y + (mao.y / 600) * c.height)
    if (mao.aperta !== baixo) { if (mao.aperta) await pagina.mouse.down(); else await pagina.mouse.up(); baixo = mao.aperta }
  }
  return 'tempo'
}

const mochilaEVida = (mestre: Page) => mestre.evaluate(async () => {
  const achar = (c: string) => performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === c) ?? c
  const { useAdventureStore } = await import(/* @vite-ignore */ achar('/src/stores/adventureStore.ts'))
  const lara: any = useAdventureStore.getState().adventure?.personagens?.find((x: any) => x.id === 'p-lara')
  return { tem: Object.fromEntries((lara.mochila ?? []).map((v: any) => [v.itemId ?? v.nome, v.quantidade ?? 1])) as Record<string, number>, hp: lara.recursos.hp as number }
})
/* eslint-enable @typescript-eslint/no-explicit-any */

async function abreAMesa(pagina: Page): Promise<Locator> {
  const p = await naTela(pagina, MESA.x, MESA.y)
  await pagina.mouse.click(p.x, p.y)
  await pagina.getByRole('button', { name: 'Usar a mesa' }).click()
  const bancada = pagina.getByRole('dialog', { name: 'Mesa de alquimia' })
  await expect(bancada).toBeVisible()
  return bancada
}

test('o mestre põe a mesa, a Bia colhe, mistura, descobre e bebe, e o Caio lê a página dela', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  // A primeira abertura compila tudo: em máquina cheia passa dos 20 s de um clique.
  mestre.setDefaultNavigationTimeout(90_000)
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre ${e.message.slice(0, 300)}`))
  await mestre.setViewportSize({ width: 1500, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'ALQUI1', guardaAsGravacoes: true })

  // 1. O mestre põe a mesa e liga: nasce Livre. No caderno dele, tudo à vista; de uma página ele faz um pergaminho.
  await pickTool(mestre, 'Objetos')
  await mestre.getByLabel('Procurar objeto').fill('Mesa de alquimia')
  await mestre.getByRole('radio', { name: 'Mesa de alquimia', exact: true }).click()
  const p = await naTela(mestre, MESA.x, MESA.y)
  await mestre.mouse.click(p.x, p.y)
  await mestre.keyboard.press('Escape')
  await pickTool(mestre, 'Selecionar')
  await mestre.mouse.click(p.x, p.y)
  const chave = mestre.getByRole('checkbox', { name: 'Preparar poções nesta mesa' })
  if (!(await chave.isVisible())) await mestre.getByRole('button', { name: /^Alquimia/ }).first().click()
  await chave.scrollIntoViewIfNeeded()
  await chave.click()
  await expect(mestre.getByRole('radio', { name: 'Livre' }), 'a mesa ligada hoje nasce Livre').toBeChecked()
  await fotoEm(FOTOS, mestre, 'mestre-1-ficha-da-mesa.png')
  await mestre.getByRole('button', { name: 'Abrir o caderno de alquimia' }).click()
  const doMestre = mestre.getByRole('dialog', { name: 'Caderno de alquimia' })
  await expect(doMestre).toContainText(`O grupo tem 0 de ${PAGINAS.length}`)
  await doMestre.getByRole('button', { name: GAS.nome, exact: true }).first().click()
  await doMestre.getByRole('button', { name: 'Pôr o pergaminho no Acervo' }).click()
  await expect(mestre.getByText(`${PERGAMINHO.nome} está no Acervo`)).toBeVisible()
  await mestre.waitForTimeout(500)
  await fotoEm(FOTOS, mestre, 'mestre-2-caderno.png')
  await doMestre.getByRole('radio', { name: 'Números e regras' }).click()
  await mestre.waitForTimeout(300)
  await fotoEm(FOTOS, mestre, 'mestre-3-numeros.png')
  await mestre.keyboard.press('Escape')
  await expect(doMestre).toBeHidden()

  // 2. As duas entram. Cada quadro que o mestre manda às páginas fica guardado, para o segredo.
  const recebido = { bia: [] as string[], caio: [] as string[] }
  const entra = async (quem: 'bia' | 'caio', nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${quem}`, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    pagina.on('pageerror', (e) => erros.push(`${quem} ${e.message.slice(0, 300)}`))
    const ws = rede.sockets.get(`c-${quem}`)!
    const manda = ws.send.bind(ws)
    ws.send = (texto) => { recebido[quem].push(typeof texto === 'string' ? texto : texto.toString('utf8')); manda(texto) }
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    return pagina
  }
  const bia = await entra('bia', 'Bia', 'Lara')
  const caio = await entra('caio', 'Caio', 'Teo')
  await bia.waitForTimeout(2500)

  // 3. A Bia colhe a flor do chão e abre a mesa: a flor está na mochila, e o caderno, em branco.
  const flor = await naTela(bia, FLOR.x, FLOR.y)
  await bia.mouse.click(flor.x, flor.y)
  await bia.getByRole('button', { name: 'Pegar', exact: true }).click()
  await expect.poll(async () => (await mochilaEVida(mestre)).tem.alq_flor_vitalis ?? 0, { message: 'a flor entra na mochila', timeout: ESPERA }).toBe(1)
  const bancada = await abreAMesa(bia)
  const caderno = bancada.getByRole('region', { name: 'Caderno do grupo' })
  await expect(caderno).toContainText(`0 de ${PAGINAS.length} páginas`)
  const naMochila = bancada.getByRole('region', { name: 'Mochila' })
  await naMochila.getByRole('button', { name: /^Flor Vitalis/ }).click()
  await naMochila.getByRole('button', { name: /^Água/ }).click()
  const alambique = bancada.getByRole('group', { name: 'Como trabalhar Flor Vitalis' }).getByRole('button', { name: GESTOS.extrair.nome, exact: true })
  await alambique.click()
  await expect(alambique).toHaveAttribute('aria-pressed', 'true')
  await bia.waitForTimeout(500)
  await fotoEm(FOTOS, bia, 'bia-1-bancada.png')

  // O segredo: até aqui nenhuma página do caderno do mestre passou no fio, para nenhuma das duas.
  const vazou = (fio: readonly string[]): string[] => PAGINAS.filter(({ nome, faz }) => fio.some((texto) => texto.includes(faz) || texto.includes(nome))).map(({ nome }) => nome)
  expect(recebido.bia.length).toBeGreaterThan(3)
  expect([vazou(recebido.bia), vazou(recebido.caio)]).toEqual([[], []])

  // 4. Ela prepara com o rato, e descobre. O Caio, com a mesa aberta, vê a página aparecer.
  const doCaio = await abreAMesa(caio)
  await expect(doCaio.getByRole('region', { name: 'Caderno do grupo' })).toContainText(`0 de ${PAGINAS.length}`)
  await bia.bringToFront()
  await porAMao(bia)
  const preparar = bancada.getByRole('button', { name: 'Preparar', exact: true })
  const caiABia = async (): Promise<void> => {
    await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-bia', event: 'disconnected' }))
    await rede.sockets.get('c-bia')?.close()
  }
  // A rede cai no meio: a mesa volta com o que estava nos pratos, e a mochila está inteira.
  await preparar.click()
  await expect(bancada.locator('.alq-etapas')).toBeVisible()
  await bia.waitForTimeout(1500)
  await caiABia()
  await expect(bancada).toContainText('A conexão caiu. Nada foi gasto.', { timeout: ESPERA })
  expect((await mochilaEVida(mestre)).tem, 'a queda no meio não gasta').toMatchObject({ alq_flor_vitalis: 1, alq_agua: 3 })
  await fotoEm(FOTOS, bia, 'bia-1b-voltou-da-queda.png')
  await expect(preparar).toBeEnabled({ timeout: ESPERA })
  await preparar.click()
  expect(await joga(bia, bancada), 'o preparo chega ao frasco').toBe('resultado')
  await expect(bancada.locator('.alq-resultado')).toContainText('Fórmula de Recuperação')
  await expect(bancada.locator('.alq-resultado')).toContainText('Página nova no caderno do grupo')
  await bia.waitForTimeout(900)
  await fotoEm(FOTOS, bia, 'bia-2-frasco.png')
  const quadros = await bia.evaluate(() => { const w = window as unknown as { __q: number[]; __longas: number[] }; const v = [...w.__q].sort((a, b) => a - b); return { quantos: v.length, p95: v[Math.floor(v.length * 0.95)], longas: w.__longas } })
  console.log('fluidez', JSON.stringify(quadros))
  if (COBRA_FLUIDEZ) { expect(quadros.p95).toBeLessThanOrEqual(17); expect(quadros.longas.filter((ms) => ms >= 200)).toEqual([]) }
  await expect(doCaio.getByRole('region', { name: 'Caderno do grupo' }).getByRole('button', { name: /Fórmula de Recuperação/ })).toContainText('Achada por Bia')
  const depois = await mochilaEVida(mestre)
  expect([depois.tem.alq_flor_vitalis ?? 0, depois.tem.alq_agua], 'gastou uma flor e uma água, uma vez só').toEqual([0, 2])
  // Cai de novo com o frasco na tela: o mestre repete o desfecho, e a mochila continua a mesma.
  await caiABia()
  await bia.waitForTimeout(6000)
  expect((await mochilaEVida(mestre)).tem, 'a volta não entrega outro frasco').toEqual(depois.tem)
  await bancada.getByRole('button', { name: 'Fechar', exact: true }).click()

  // 5. Bebe: o frasco sai da mochila e a vida sobe.
  await bia.getByRole('button', { name: 'Abrir o inventário' }).click()
  const inventario = bia.getByRole('dialog', { name: /Inventário/ })
  await inventario.getByLabel(/^Fórmula/).first().click()
  await inventario.getByRole('button', { name: /^Usar/ }).first().click()
  await inventario.getByRole('button', { name: 'Em mim' }).click()
  await expect.poll(async () => (await mochilaEVida(mestre)).hp, { message: 'a Fórmula cura', timeout: ESPERA }).toBeGreaterThan(depois.hp + 100)
  await bia.waitForTimeout(700)
  await fotoEm(FOTOS, bia, 'bia-3-bebeu.png')
  await inventario.getByRole('button', { name: 'Fechar' }).first().click()

  // 6. O pergaminho sai do Acervo para a ficha dela, e ela o lê na mesa. A página que o mestre mostra chega na hora ao Caio.
  await mestre.bringToFront()
  await abrirPaginaDoLivro(mestre, 'Acervo')
  const itens = livroDoMestre(mestre).getByRole('radio', { name: 'Itens' })
  if ((await itens.getAttribute('aria-checked')) !== 'true') await itens.click()
  await mestre.getByRole('button', { name: `Abrir ${PERGAMINHO.nome}` }).click()
  await mestre.getByRole('list', { name: 'Fichas que recebem' }).getByRole('checkbox', { name: /Lara/ }).check()
  await mestre.getByRole('button', { name: 'Dar', exact: true }).click()
  await expect.poll(async () => Object.keys((await mochilaEVida(mestre)).tem), { timeout: ESPERA }).toContain(PERGAMINHO.id)
  await mestre.locator('.lb-item-janela').getByRole('button', { name: 'Fechar', exact: true }).first().click()
  await expect(mestre.locator('.lb-item-janela')).toBeHidden()
  await bia.bringToFront()
  const deNovo = await abreAMesa(bia)
  await expect(deNovo.getByRole('region', { name: 'Caderno do grupo' })).toContainText('Liana da Neblina')
  await bia.waitForTimeout(400)
  await fotoEm(FOTOS, bia, 'bia-4-pergaminho.png')
  await mestre.bringToFront()
  const q = await naTela(mestre, MESA.x, MESA.y)
  await mestre.mouse.click(q.x, q.y)
  const abrir = mestre.getByRole('button', { name: 'Abrir o caderno de alquimia' })
  if (!(await abrir.isVisible())) await mestre.getByRole('button', { name: /^Alquimia/ }).first().click()
  await abrir.click()
  await expect(doMestre).toContainText(`O grupo tem 1 de ${PAGINAS.length}`)
  await doMestre.getByRole('button', { name: MOSTRADA.nome, exact: true }).first().click()
  await doMestre.getByRole('checkbox', { name: 'No caderno do grupo' }).click()
  await expect(doCaio.getByRole('region', { name: 'Caderno do grupo' })).toContainText(`2 de ${PAGINAS.length}`)
  await caio.bringToFront()
  await caio.waitForTimeout(400)
  await fotoEm(FOTOS, caio, 'caio-caderno.png')

  // 7. O Caio fecha a mesa e lê o mesmo caderno em Lugares › Minhas pistas.
  await doCaio.getByRole('button', { name: 'Fechar', exact: true }).click()
  await caio.getByRole('tab', { name: 'Lugares' }).click()
  await caio.getByRole('button', { name: /Misturas do grupo/ }).click()
  const leitura = caio.getByRole('dialog', { name: 'Caderno de alquimia' })
  await expect(leitura.getByRole('article')).toHaveCount(2)
  await expect(leitura).toContainText('Achada por Bia')
  await caio.waitForTimeout(300)
  await fotoEm(FOTOS, caio, 'caio-caderno-longe-da-mesa.png')
  await caio.keyboard.press('Escape')
  await expect(leitura).toBeHidden()
  expect(vazou(recebido.caio).sort(), 'o Caio só recebeu o que se achou e o que o mestre mostrou').toEqual([MOSTRADA.nome, 'Fórmula de Recuperação'].sort())
  expect(erros, 'nenhum erro nas páginas').toEqual([])
})
