// JORNADA DO ESPELHO E DO FUSÍVEL QUE FALTAM, só por cliques (pedido de 29/11/2026).
//
// A FEATURE: na grade dos espelhos e no painel de fios (modo girar), com a opção
// "Está fora: vira um item", uma peça sai do quadro e vira um item do acervo: o
// primeiro espelho que o feixe toca, ou o primeiro cano reto da corrente, que
// vira um fusível. A casa dela fica tracejada; sem ela nada fecha. Só o item
// certo entra (a corda é recusada); posto, conta como peça da grade.
//
// O CAMINHO, só por gestos, na vitrine do jogador (o jogo local roda o mesmo
// motor do host, com a mochila de verdade):
//   1. espelhos (`?puzzle=espelhosEspelhoFora&quase=1`, as outras peças já no
//      giro certo): a jogadora toca a corda e a casa tracejada (recusa), toca o
//      espelho da mochila e a casa (ele assenta), e gira o espelho com toques até
//      todos os olhos acenderem;
//   2. fios (`?puzzle=fiosFusivelFora&quase=1`, os canos já certos): toca o
//      fusível da mochila e o soquete tracejado; a corrente fecha e resolve.
//
// O ROBÔ só LÊ a tela (a casa tracejada, o texto do estado, o aviso) e toca como
// gente: espera ~250 ms com um erro sorteado de semente fixa antes de cada toque.
//
// COMO RODAR (máquina apertada): o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1660 npx vite --config vite.recreate.config.ts --port 1660 --strictPort
// e a jornada reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1660 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-espelho-e-fusivel-que-faltam.spec.ts
// Prints de layout: LAB_PRINTS=1 grava docs/qualidade-de-vida/depois/puzzle-pecafora-0N.png.
import { test, expect, type Page } from '@playwright/test'
import { TEXTO_DA_RECUSA } from '../src/puzzles/tipos'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const VITRINE = '/src/player/puzzle/vitrine/vitrine.html'
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS === '1'
/** A folha de contato do assentar do fusível: LAB_FOLHA=1 grava docs/design/puzzles/folha-pecafora-assentar.png. */
const FOLHA = process.env.LAB_FOLHA === '1'
const PASTA_DOS_PRINTS = '../docs/qualidade-de-vida/depois'

/** O tempo de reação de gente: 250 ms e um erro de até 90 ms para cada lado, de semente fixa. */
function relogioDeGente(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return 250 + ((s % 181) - 90)
  }
}

async function tocar(page: Page, reacao: () => number, alvo: ReturnType<Page['locator']>): Promise<void> {
  await page.waitForTimeout(reacao())
  await alvo.click()
}

const estado = (page: Page) => page.locator('.tpz__estado')
const aviso = (page: Page) => page.locator('.tpz-aviso')
const daMochila = (page: Page, nome: string) => page.locator('.tpz-mochila').getByRole('button', { name: nome, exact: true })

test('o espelho que falta: a corda não entra, o espelho assenta na casa tracejada e girado fecha a grade', async ({ page }) => {
  const reacao = relogioDeGente(2911)
  await page.goto(`${VITRINE}?puzzle=espelhosEspelhoFora&quase=1`)
  const casa = page.locator('.qpz-ep__falta[data-alvo="encaixe"]')
  await expect(casa).toBeVisible({ timeout: ESPERA })
  await expect(estado(page)).toContainText('Falta um espelho')
  // A casa diz onde fica ("linha 3, coluna 4"); o espelho posto é o botão com o mesmo lugar no nome.
  const lugar = /linha [0-9]+, coluna [0-9]+/.exec((await casa.getAttribute('aria-label')) ?? '')?.[0]
  if (lugar === undefined) throw new Error('a casa tracejada não diz onde fica')
  if (PRINTS) await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-pecafora-01.png` })

  // A corda não é o espelho: recusada, e a casa continua tracejada.
  await tocar(page, reacao, daMochila(page, 'Corda de cânhamo'))
  await tocar(page, reacao, casa)
  await expect(aviso(page)).toContainText(TEXTO_DA_RECUSA.nao_encaixa, { timeout: ESPERA })
  await expect(casa).toBeVisible()

  // O espelho da mochila: tocar nele e na casa. Ele sai da mochila e assenta ali.
  await tocar(page, reacao, daMochila(page, 'Espelho de bronze'))
  await expect(daMochila(page, 'Espelho de bronze')).toHaveAttribute('aria-pressed', 'true')
  await tocar(page, reacao, casa)
  await expect(casa).toHaveCount(0, { timeout: ESPERA })
  await expect(daMochila(page, 'Espelho de bronze')).toHaveCount(0)
  await expect(estado(page)).not.toContainText('Falta um espelho')

  // O espelho posto é o botão no mesmo lugar: girar com toques até os olhos acenderem (no máximo uma volta).
  const espelho = page.getByRole('button', { name: new RegExp(`^Espelho [0-9]+, .*${lugar}$`) })
  await expect(espelho, 'o espelho posto aparece na casa que era tracejada').toHaveCount(1)
  for (let giro = 0; giro < 4 && !(await page.locator('.qpz-ep.is-resolvido').isVisible()); giro++) {
    await tocar(page, reacao, espelho)
    await page.waitForTimeout(400)
  }
  await expect(page.locator('.qpz-ep.is-resolvido')).toBeVisible({ timeout: ESPERA })
  await expect(estado(page)).toContainText('Resolvido')
})

test('o fusível que falta: sem ele a corrente para; encaixado no soquete, o painel fecha', async ({ page }) => {
  const reacao = relogioDeGente(6120)
  await page.goto(`${VITRINE}?puzzle=fiosFusivelFora&quase=1`)
  const soquete = page.locator('.qpz-fi__falta[data-alvo="encaixe"]')
  await expect(soquete).toBeVisible({ timeout: ESPERA })
  await expect(estado(page)).toContainText('Falta o fusível')
  // Os canos estão todos certos, e mesmo assim nada fechou: a corrente para no soquete.
  await expect(estado(page)).not.toContainText('Resolvido')
  if (PRINTS) await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-pecafora-02.png` })

  await tocar(page, reacao, daMochila(page, 'Fusível de latão'))
  await tocar(page, reacao, soquete)
  await expect(soquete).toHaveCount(0, { timeout: ESPERA })
  await expect(page.locator('.qpz-fi__peca.is-fusivel')).toBeVisible()
  await expect(estado(page)).toContainText('Resolvido', { timeout: ESPERA })
  if (PRINTS) await page.screenshot({ path: `${PASTA_DOS_PRINTS}/puzzle-pecafora-03.png` })
  if (FOLHA) await folhaDoAssentar(page)
})

/**
 * A folha de contato do assentar (LAB_FOLHA=1): 12 cópias do fusível posto,
 * cada uma parada num instante da animação (atraso negativo e pausada), com o
 * tempo embaixo. Substitui uma dúzia de prints para conferir o ritmo.
 */
async function folhaDoAssentar(page: Page): Promise<void> {
  await page.evaluate(
    ({ quadros, duracao }) => {
      const peca = document.querySelector('.qpz-fi__peca.is-fusivel')
      const raiz = peca?.closest('.qpz-fi')
      if (!(peca instanceof HTMLElement) || !(raiz instanceof HTMLElement)) throw new Error('sem o fusível posto')
      const folha = document.createElement('div')
      folha.className = 'folha-de-contato'
      folha.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;padding:16px;background:#14100c;color:#f3e6c8;font:14px system-ui'
      for (let k = 0; k < quadros; k++) {
        const t = Math.round((duracao * k) / (quadros - 1))
        const celula = document.createElement('div')
        celula.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px'
        const palco = document.createElement('div')
        palco.style.cssText = 'position:relative;width:120px;height:120px;background:#2a221a;border-radius:6px'
        const copia = peca.cloneNode(true) as HTMLElement
        copia.classList.remove('is-assentando')
        copia.style.cssText = `position:absolute;left:10px;top:10px;width:100px;height:100px;animation:fi-assenta ${duracao}ms var(--fi-ease) paused;animation-delay:-${t}ms`
        palco.append(copia)
        const legenda = document.createElement('span')
        legenda.textContent = `${t} ms`
        celula.append(palco, legenda)
        folha.append(celula)
      }
      raiz.append(folha)
    },
    { quadros: 12, duracao: 260 },
  )
  await page.locator('.folha-de-contato').screenshot({ path: '../docs/design/puzzles/folha-pecafora-assentar.png' })
}
