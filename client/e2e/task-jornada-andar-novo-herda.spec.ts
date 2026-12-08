// Jornada escrita ANTES do conserto (pedido do dono, 07/12/2026), só de cliques.
//
// DOR: "criei um andar de baixo e ficou com esse grid e esse negocio envolta,
// tem como desabilitar?" O andar que nasce do botão "Criar andar" da escada
// vinha sempre com a grade ligada (mesmo com a do andar de cima desligada) e
// com uma cópia das paredes de fora do prédio.
//
// A RESPOSTA DELE: "Ele herda e pergunta, além de da para desligar nas
// configurações." Esta jornada fixa o "herda" e o "pergunta":
//   - o mestre desliga a grade em Esta cena > Camadas > Mostrar grade;
//   - desenha uma Sala, põe uma escada que desce dentro dela;
//   - na ficha "Para onde leva" da escada, desmarca "Trazer as paredes do
//     prédio" e clica "Criar andar de baixo";
//   - abre o andar novo pela aba Cenas: sem grade, sem paredes, sem a Sala, e
//     com a escada par (Escadas 1).
//
// O disco do app instalado é de mentira (o `__TAURI_INTERNALS__` abaixo), só
// para a aba Cenas existir, como em task-jornada-pino-de-viagem. Nada de
// `evaluate`, `setState` ou store: o mapa é lido pela lista de Camadas.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirOMenuInicial } from './helpers/menuInicial'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { mostrarColunaDireita } from './helpers/colunaDireita'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Os 2 prints da prova (docs/design/andar-novo/provas/). */
const PROVAS = '../docs/design/andar-novo/provas'

const ESPERA = 10_000

type InvokeDoTauri = (cmd: string, args?: unknown, options?: { headers?: Record<string, string> }) => Promise<unknown>

/** Disco do Tauri em memória: liga `isTauri` (a aba Cenas) sem gravar nada fora da página. */
async function discoEmMemoria(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const textos: Record<string, string> = {}
    const binarios: Record<string, number[]> = {}
    const pastas = new Set<string>()
    const semBarraFinal = (p: string): string => p.replace(/[/]+$/, '')
    const todos = (): string[] => Object.keys(textos).concat(Object.keys(binarios), Array.from(pastas))
    const campos = (valor: unknown): Record<string, unknown> => (typeof valor === 'object' && valor !== null ? Object.fromEntries(Object.entries(valor)) : {})
    const invoke: InvokeDoTauri = async (cmd, args, options) => {
      const a = campos(args)
      switch (cmd) {
        case 'plugin:path|resolve_directory':
          return 'C:/appdata'
        case 'plugin:path|join':
          return Array.isArray(a.paths) ? a.paths.map(String).join('/') : ''
        case 'plugin:path|dirname': {
          const p = String(a.path)
          return p.slice(0, Math.max(0, p.lastIndexOf('/')))
        }
        case 'plugin:fs|exists': {
          const c = semBarraFinal(String(a.path))
          return todos().some((p) => p === c || p.indexOf(`${c}/`) === 0)
        }
        case 'plugin:fs|mkdir':
          pastas.add(semBarraFinal(String(a.path)))
          return null
        case 'plugin:fs|write_text_file':
          if (args instanceof Uint8Array) textos[decodeURIComponent(options?.headers?.path ?? '')] = new TextDecoder().decode(args)
          return null
        case 'plugin:fs|read_text_file': {
          const caminho = String(a.path)
          if (!(caminho in textos)) throw new Error(`arquivo não existe: ${caminho}`)
          return Array.from(new TextEncoder().encode(textos[caminho]))
        }
        case 'plugin:fs|write_file':
          if (args instanceof Uint8Array) binarios[decodeURIComponent(options?.headers?.path ?? '')] = Array.from(args)
          return null
        case 'plugin:fs|read_file': {
          const caminho = String(a.path)
          if (caminho in binarios) return binarios[caminho]
          throw new Error(`arquivo não existe: ${caminho}`)
        }
        case 'plugin:fs|read_dir': {
          const prefixo = `${semBarraFinal(String(a.path))}/`
          const filhos = new Map<string, boolean>()
          for (const p of todos()) {
            if (p.indexOf(prefixo) !== 0) continue
            const resto = p.slice(prefixo.length)
            if (resto.length === 0) continue
            const corte = resto.indexOf('/')
            const nome = corte === -1 ? resto : resto.slice(0, corte)
            filhos.set(nome, (filhos.get(nome) ?? false) || corte !== -1 || pastas.has(p))
          }
          return Array.from(filhos.entries()).map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory, isSymlink: false }))
        }
        case 'plugin:event|listen':
          return 1
        default:
          return null
      }
    }
    Reflect.set(window, 'isTauri', true)
    Reflect.set(window, '__TAURI_INTERNALS__', {
      metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
      transformCallback: () => 0,
      convertFileSrc: (caminho: string) => String(caminho),
      invoke,
    })
  })
}

/** Arrasto de gente: aperta, anda em passos, PAUSA apertado e solta (sem a pausa vira clique). */
async function arrastar(page: Page, de: { x: number; y: number }, ate: { x: number; y: number }, passos = 12): Promise<void> {
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  for (let i = 1; i <= passos; i++) await page.mouse.move(de.x + ((ate.x - de.x) * i) / passos, de.y + ((ate.y - de.y) * i) / passos)
  await page.waitForTimeout(160)
  await page.mouse.up()
  await page.waitForTimeout(220)
}

/** A ficha "Camadas" da página Cena, aberta. */
async function abrirCamadas(page: Page): Promise<void> {
  await abrirPaginaDoLivro(page, 'Cena')
  const cabecalho = page.getByRole('button', { name: 'Camadas', exact: true })
  await expect(cabecalho, 'a página Cena deveria ter a ficha "Camadas"').toBeVisible({ timeout: ESPERA })
  if ((await cabecalho.getAttribute('aria-expanded')) === 'false') await cabecalho.click()
  await expect(cabecalho).toHaveAttribute('aria-expanded', 'true')
}

/** A linha da camada `nome` na lista "Camadas do mapa" (texto fechado = nome e contagem). */
function linhaDaCamada(page: Page, nome: string): Locator {
  return page.getByRole('list', { name: 'Camadas do mapa' }).getByRole('listitem').filter({ hasText: new RegExp(`^${nome}\\s*\\d+$`) })
}

/** A seção "Cenas" da coluna da direita, aberta; devolve o corpo dela. */
async function secaoCenas(page: Page): Promise<Locator> {
  await mostrarColunaDireita(page)
  const painel = page.getByRole('region', { name: 'Cenas' })
  const cabecalho = painel.getByRole('button', { name: 'Cenas', exact: true })
  await expect(cabecalho, 'a coluna da direita deveria ter a seção "Cenas"').toBeVisible({ timeout: ESPERA })
  if ((await cabecalho.getAttribute('aria-expanded')) === 'false') await cabecalho.click()
  await expect(cabecalho).toHaveAttribute('aria-expanded', 'true')
  const corpo = await cabecalho.getAttribute('aria-controls')
  return corpo ? page.locator(`[id="${corpo}"]`) : painel
}

async function estaDestacada(entrada: Locator): Promise<boolean> {
  for (const atributo of ['aria-current', 'aria-selected', 'aria-pressed']) {
    const valor = await entrada.getAttribute(atributo)
    if (valor !== null && valor !== 'false') return true
  }
  return false
}

test('andar novo: herda a grade desligada e, sem "Trazer as paredes do prédio", nasce só com a escada', async ({ page }) => {
  test.setTimeout(120_000)
  await discoEmMemoria(page)

  // O mestre cria o mapa (já nasce aventura de uma cena).
  await abrirOMenuInicial(page)
  await page.getByRole('button', { name: 'Criar Mapas' }).click()
  const nome = page.getByLabel('Nome do mapa')
  await nome.click()
  await nome.press('Control+a')
  await nome.pressSequentially('Vila da Colina', { delay: 10 })
  await page.getByRole('button', { name: 'Criar mapa', exact: true }).click()
  await page.waitForSelector('canvas')

  // 1. Desliga a grade em Esta cena > Camadas > Mostrar grade.
  await abrirCamadas(page)
  const grade = page.getByRole('checkbox', { name: 'Mostrar grade' })
  await expect(grade, 'o mapa novo nasce com a grade ligada').toBeChecked()
  await grade.click()
  await expect(grade).not.toBeChecked()

  // 2. Uma Sala e, dentro dela, uma escada que desce.
  const box = await page.locator('canvas').first().boundingBox()
  if (box === null) throw new Error('canvas sem caixa')
  // Entre os dois livros abertos (o do mestre à esquerda, o da mesa à direita): o trecho de task-jornada-varias-cenas.
  await pickTool(page, 'Sala')
  await arrastar(page, { x: box.x + 400, y: box.y + 200 }, { x: box.x + 700, y: box.y + 500 })
  const nomeDaSala = page.getByRole('textbox', { name: 'Nome da sala no mapa' })
  await expect(nomeDaSala, 'a Sala pede nome ao nascer').toBeVisible({ timeout: ESPERA })
  await page.keyboard.type('Casa')
  await page.keyboard.press('Enter')
  await expect(nomeDaSala).toHaveCount(0)
  // Esc tira a Sala recém-criada da seleção (as alças dela não pegam o arrasto da escada).
  await page.keyboard.press('Escape')
  await pickTool(page, 'Escada')
  // Na metade de baixo da Sala, longe do rótulo do meio.
  await arrastar(page, { x: box.x + 460, y: box.y + 430 }, { x: box.x + 660, y: box.y + 430 })
  // Com a ferramenta ainda armada o livro mostra a página dela: Selecionar e um clique no meio do lance abrem a ficha.
  await pickTool(page, 'Selecionar')
  await page.mouse.click(box.x + 560, box.y + 430)
  await expect(page.getByRole('heading', { name: 'Escada', exact: true }).first(), 'clicar na escada abre a ficha dela').toBeVisible({ timeout: ESPERA })
  await page.getByRole('radiogroup', { name: 'Sentido da escada' }).getByRole('radio', { name: 'Desce' }).click()

  // 3. Na ficha "Para onde leva": desmarca "Trazer as paredes do prédio" e cria o andar de baixo.
  const paraOndeLeva = page.getByRole('button', { name: /^Para onde leva/ })
  if ((await paraOndeLeva.getAttribute('aria-expanded')) === 'false') await paraOndeLeva.click()
  const criar = page.getByRole('button', { name: 'Criar andar de baixo', exact: true })
  await expect(criar).toBeVisible({ timeout: ESPERA })
  const trazerParedes = page.getByRole('checkbox', { name: 'Trazer as paredes do prédio' })
  await expect(trazerParedes, 'junto do botão, a escolha "Trazer as paredes do prédio", ligada de fábrica').toBeChecked({ timeout: ESPERA })
  await trazerParedes.click()
  await expect(trazerParedes).not.toBeChecked()
  await page.screenshot({ path: `${PROVAS}/1-painel-da-escada.png` })
  await criar.click()

  // O aviso diz o nome do andar novo e onde ele está.
  const aviso = page.getByText(/Andar criado: .+\. Ele está na aba Cenas\./).first()
  await expect(aviso).toBeVisible({ timeout: ESPERA })
  const casou = /Andar criado: (.+)\. Ele está na aba Cenas\./.exec((await aviso.textContent()) ?? '')
  if (casou === null) throw new Error('o aviso não disse o nome do andar')
  const andar = casou[1]

  // 4. Abre o andar novo pela aba Cenas.
  const lista = await secaoCenas(page)
  const entrada = lista.getByRole('button', { name: andar, exact: true })
  await entrada.click()
  await expect.poll(() => estaDestacada(entrada), { message: `clicar em "${andar}" deveria abri-lo`, timeout: ESPERA }).toBe(true)

  // Sem grade (herdou a de cima), sem paredes nem Sala, com a escada par.
  await abrirCamadas(page)
  await expect(page.getByRole('checkbox', { name: 'Mostrar grade' }), 'o andar novo herda a grade desligada').not.toBeChecked({ timeout: ESPERA })
  await expect(linhaDaCamada(page, 'Paredes'), 'sem "Trazer as paredes do prédio", o andar nasce sem paredes').toHaveText(/^Paredes\s*0$/, { timeout: ESPERA })
  await expect(linhaDaCamada(page, 'Salas'), 'nem a Sala do prédio vem junto').toHaveText(/^Salas\s*0$/)
  await expect(linhaDaCamada(page, 'Escadas'), 'a escada par liga os andares e fica').toHaveText(/^Escadas\s*1$/)
  await page.screenshot({ path: `${PROVAS}/2-andar-novo.png` })
})
