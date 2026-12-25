// CADA UM VÊ UMA PARTE (24/12/2026), só por cliques, do editor do mestre ao desfecho das duas jogadoras.
//
// 1. O mestre cria um puzzle na página Jogos, abre o editor, escolhe a mecânica, o painel de fábrica da Dupla e salva a
//    cópia do lugar.
// 2. A Ana e a Bia entram pela LAN de mentira, tocam o selo e cada uma recebe a parte dela. A tela de cada uma é lida como
//    uma pessoa lê: nenhuma mostra a parte da outra. Elas erram uma vez (as teclas viram) e depois "conversam": o teste
//    junta o que cada tela diz e aperta a tecla certa, uma vez em cada tela.
// 3. A porta abre nas duas, o cartão chega e o mestre lê quem resolveu.
//
// COMO RODAR: LAB_FOTOS=<pasta> grava as fotos; LAB_MEDIR=1 cobra o quadro (p95) e nenhuma tarefa longa.
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const ESPERA = 15_000
const FOTOS = process.env.LAB_FOTOS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** Um quadro de 60 Hz e a folga do relógio. */
const QUADRO_LISO_MS = 17.5
/** A porta inteira e a folga até o cartão. */
const PORTA_MS = 2200

const GRADE = 50
const AVENTURA = 'TESTE-CLAUDE Cada um ve uma parte'
const CHAVE_DO_MAPA = 'map_olhares'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
/** A cabeça do selo fica acima do ponto (`PIN_HEAD_OFFSET`). */
const CABECA_DO_SELO = 20
const casa = (coluna: number, linha: number) => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
const COFRE = casa(8, 4)
const JOGADORAS = [
  { nome: 'Ana', ficha: 'Lara', id: 'p-lara', lugar: casa(7, 5), cor: '#3cff00' },
  { nome: 'Bia', ficha: 'Nora', id: 'p-nora', lugar: casa(9, 5), cor: '#00c8ff' },
] as const

function mapa(): MapData {
  const tokens: Token[] = JOGADORAS.map(({ ficha, id, lugar, cor }) => ({ id: `tok-${id}`, characterId: id, name: ficha, ...lugar, size: 1, image: null, color: cor }))
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens,
  }
}

function disco(): Record<string, string> {
  const personagens = JOGADORAS.map(({ ficha, id }) => ({ id, tipo: 'jogador', nome: ficha, recursos: { hp: 100 }, maximos: { hp: 100 }, mochila: [] }))
  const aventura = { version: 1, id: 'adv_olhares', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura) }
}

/** O que uma pessoa lê na tela dela, em voz alta: as teclas e a placa, com só o que está à vista. */
interface Leitura {
  teclas: { cor: string | null; marcas: number; acesa: boolean }[]
  placa: { cor: string | null; marcas: number; feita: boolean }[]
}

async function ler(page: Page): Promise<Leitura> {
  return page.locator('.tpz .qpz-ol').evaluate((painel) => {
    const corDe = (el: Element, peca: string): string | null => {
      const nome = new RegExp(`${peca}-(vermelho|azul|verde|amarelo)`).exec(el.querySelector<HTMLImageElement>(peca === 'tecla' ? '.qpz-ol__tampa > img' : ':scope > img')?.src ?? '')
      return nome === null ? null : nome[1]
    }
    const marcasDe = (el: Element, dentro: string): number => el.querySelectorAll(`${dentro} > .qpz-ol__marcas > img`).length
    return {
      teclas: Array.from(painel.querySelectorAll('.qpz-ol__tecla'), (el) => ({ cor: corDe(el, 'tecla'), marcas: marcasDe(el, '.qpz-ol__tampa'), acesa: el.classList.contains('is-acesa') })),
      placa: Array.from(painel.querySelectorAll('.qpz-ol__etapa'), (el) => ({ cor: corDe(el, 'etapa'), marcas: marcasDe(el, ':scope'), feita: el.classList.contains('is-feita') })),
    }
  })
}

/** A conversa: juntando o que as duas leem, qual tecla é a da vez. */
function daVez(a: Leitura, b: Leitura): number {
  const etapa = a.placa.findIndex((cada) => !cada.feita)
  const cor = a.placa[etapa].cor ?? b.placa[etapa].cor
  const marcas = a.placa[etapa].marcas || b.placa[etapa].marcas
  return a.teclas.findIndex((tecla, i) => !tecla.acesa && (tecla.cor ?? b.teclas[i].cor) === cor && (tecla.marcas || b.teclas[i].marcas) === marcas)
}

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS !== '') await page.screenshot({ path: `${FOTOS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre monta a Dupla no editor, a Ana e a Bia veem partes diferentes e abrem o cofre conversando', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize({ width: 1440, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'OLH001', guardaAsGravacoes: true })

  // ---------------------------------------------------------------- o mestre monta
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('tab', { name: 'Jogos' }).click()
  await livro.getByRole('tab', { name: /^Puzzles/ }).click()
  await livro.getByRole('button', { name: 'Novo puzzle neste mapa' }).click()
  await livro.getByRole('radiogroup', { name: 'Onde fica' }).getByRole('radio', { name: 'Ponto' }).click()
  const alvo = await naTela(mestre, COFRE.x, COFRE.y)
  await mestre.mouse.click(alvo.x, alvo.y)
  await mestre.getByRole('button', { name: 'Abrir editor' }).click()
  const editor = mestre.locator('.pze')
  await editor.getByRole('radiogroup', { name: 'Mecânica do puzzle' }).getByRole('radio', { name: 'Cada um vê uma parte' }).click()
  await expect(editor.locator('.qpz-ol'), 'o quadro do editor deveria virar o painel de teclas').toBeVisible({ timeout: ESPERA })
  await editor.getByRole('button', { name: 'Dupla', exact: true }).click()
  await expect(editor.locator('.qpz-ol__tecla')).toHaveCount(9)
  await foto(mestre, 'mestre-editor')
  await editor.getByRole('button', { name: 'Salvar a cópia deste lugar' }).click()
  await expect(editor.getByText('Tudo salvo')).toBeVisible({ timeout: ESPERA })
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click()

  // ---------------------------------------------------------------- as duas entram
  const telas: Page[] = []
  for (const { nome, ficha } of JOGADORAS) {
    const page = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${nome.toLowerCase()}`, nome, viewport: { width: 1280, height: 800 }, espera: 60_000 })
    page.setDefaultTimeout(ESPERA)
    await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(nome)
    await mestreAtribui(mestre, nome, ficha)
    await expect(page.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    const fecharPainel = page.getByRole('button', { name: 'Fechar painel', exact: true })
    if (await fecharPainel.isVisible().catch(() => false)) await fecharPainel.click()
    await page.waitForTimeout(1200)
    const selo = await naTela(page, COFRE.x, COFRE.y - CABECA_DO_SELO)
    await page.mouse.click(selo.x, selo.y)
    await page.getByRole('button', { name: /^Examinar/ }).click()
    await expect(page.locator('.tpz .qpz-ol__tecla').first(), `${nome} deveria ver o painel`).toBeVisible({ timeout: 120_000 })
    // Ler o texto não basta: em 25/12 o painel abriu sem as imagens e a jornada passou.
    const semImagem = () => page.locator('.tpz .qpz-ol img').evaluateAll((todas) => todas.filter((img) => !(img instanceof HTMLImageElement) || img.naturalWidth === 0).length)
    expect(await page.locator('.tpz .qpz-ol img').count(), 'o painel é feito de imagens').toBeGreaterThan(5)
    expect(await semImagem(), `${nome} abriu o painel sem alguma imagem`).toBe(0)
    telas.push(page)
  }
  const [ana, bia] = telas

  // ---------------------------------------------------------------- cada uma vê uma parte, e nunca a da outra
  const daAna = await ler(ana)
  const daBia = await ler(bia)
  expect(daAna.teclas.every((t) => t.cor !== null && t.marcas === 0), 'a Ana vê a cor das teclas e nunca as marcas').toBe(true)
  expect(daAna.placa.every((p) => p.cor === null && p.marcas > 0), 'a Ana vê as marcas da placa e nunca a cor').toBe(true)
  expect(daBia.teclas.every((t) => t.cor === null && t.marcas > 0), 'a Bia vê as marcas das teclas e nunca a cor').toBe(true)
  expect(daBia.placa.every((p) => p.cor !== null && p.marcas === 0), 'a Bia vê a cor da placa e nunca as marcas').toBe(true)
  await expect(ana.locator('.qpz-ol__visor').nth(1), 'o nome é o da ficha').toContainText('Nora')
  await expect(bia.locator('.qpz-ol__visor').nth(0)).toContainText('Lara')
  // O mestre sai da página deste puzzle para a lista, onde fica o "Ao vivo".
  await livro.getByRole('button', { name: 'Voltar para Jogos' }).click()
  await expect(mestre.locator('.mg-olhares'), 'o mestre lê quem está com cada parte').toContainText('Ana')
  await foto(ana, 'ana-1-aberto')
  await foto(bia, 'bia-1-aberto')
  await foto(mestre, 'mestre-quem-ve')

  // ---------------------------------------------------------------- o chute: as teclas viram nas duas telas
  const reacao = relogioDeGente(2512)
  const certa = daVez(daAna, daBia)
  const chute = daAna.teclas.findIndex((tecla, i) => i !== certa && tecla.cor !== daAna.teclas[certa].cor)
  const doErro = await medir(ana, 'erro com as teclas virando', async () => {
    await ana.waitForTimeout(reacao())
    await ana.locator(`.qpz-ol__tecla[data-tecla="${chute}"]`).click()
    await ana.waitForTimeout(1200)
  })
  expect((await ler(ana)).teclas.map((t) => t.cor).join(), 'o erro deveria trocar as cores de tecla').not.toBe(daAna.teclas.map((t) => t.cor).join())
  await expect(bia.locator(`.qpz-ol__tecla[data-tecla="${chute}"] .qpz-ol__quem`), 'a Bia deveria ler quem apertou').toHaveText('Lara')
  await foto(bia, 'bia-2-erro-da-ana')

  // ---------------------------------------------------------------- a conversa, uma tecla em cada tela
  const etapas = daAna.placa.length
  let doFim: Awaited<ReturnType<typeof medir>> | null = null
  for (let i = 0; i < etapas; i += 1) {
    const quem = telas[i % telas.length]
    await quem.waitForTimeout(reacao())
    const tecla = quem.locator(`.qpz-ol__tecla[data-tecla="${daVez(await ler(ana), await ler(bia))}"]`)
    if (i < etapas - 1) {
      // Metade no teclado: a tecla com foco, Enter.
      if (i % 2 === 0) await tecla.click()
      else {
        await tecla.focus()
        await quem.keyboard.press('Enter')
      }
      for (const page of telas) await expect(page.locator('.qpz-ol__tecla.is-acesa')).toHaveCount(i + 1, { timeout: ESPERA })
      if (i === 1) await foto(ana, 'ana-3-meio')
      continue
    }
    doFim = await medir(quem, 'a última tecla e a porta', async () => {
      await tecla.click()
      await quem.waitForTimeout(PORTA_MS)
    })
  }

  // ---------------------------------------------------------------- o desfecho nas duas, e o mestre lê
  for (const page of telas) {
    await expect(page.locator('.tpz .qpz')).toHaveClass(/is-resolvido/, { timeout: ESPERA })
    await expect(page.locator('.tpz .tpz-cartao'), 'o cartão deveria chegar depois da porta').toBeVisible({ timeout: ESPERA })
  }
  await foto(ana, 'ana-4-resolvido')
  await expect(mestre.getByText(/(Ana|Bia|Lara|Nora) resolveu/).first(), 'o mestre deveria ler quem resolveu').toBeVisible({ timeout: ESPERA })
  if (!MEDIR || doFim === null) return
  for (const [nome, medida] of [['erro', doErro], ['fim', doFim]] as const) {
    expect(medida.longtaskMaxMs, `${nome}: tarefa longa`).toBeLessThan(TAREFA_LONGA_MS)
    expect(medida.frameP95Ms ?? 0, `${nome}: p95 do quadro`).toBeLessThanOrEqual(QUADRO_LISO_MS)
  }
})
