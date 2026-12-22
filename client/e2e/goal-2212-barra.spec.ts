// A BARRA DE ATALHOS DO MESTRE (item 45), SÓ POR GESTO: com a barra desligada, o mestre arrasta um som, uma cena, uma
// ficha, uma alavanca e uma rolagem para o pé do mapa, e usa cada uma com Shift+número. A jogadora ouve o som, vê a
// comporta abrir (com o mestre em outra cena) e lê a rolagem; nada da barra vai ao fio dela. Sair e reabrir mantém.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). Nenhum setState: o fio da Ana é lido no socket dela.
//
// COMO RODAR: cd client; npx playwright test e2e/goal-2212-barra.spec.ts
import { expect, test, type Locator, type Page } from '@playwright/test'
import { abrirPaginaDaMesa, livroDaMesa } from './helpers/colunaDireita'
import { AVENTURA_DA_BARRA, JOGADORA, discoDaBarra } from './helpers/campanhaDaBarra'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, escolherNoArquivo } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(fecharAsJogadoras)

const TELA = { width: 1280, height: 800 }
/** Fotos do caminho (pasta vazia = não tira). */
const PRINTS = process.env.LAB_PRINTS ?? ''
/** Os nomes que só o mestre lê. */
const SEGREDOS = ['Farol apagado', 'Trovão perto', 'Chuva no convés', 'Capitã Severa', 'p-severa', '"barra"', '"somId"', '"cenaId"']

const casaDa = (mestre: Page, casa: number): Locator => mestre.locator(`[data-casa-da-barra="${casa}"]`)

async function meioDe(alvo: Locator): Promise<{ x: number; y: number }> {
  const caixa = await alvo.boundingBox()
  if (caixa === null) throw new Error('sem lugar na tela')
  return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }
}

/** O meio do elemento depois que a página do livro (ou o acordeão) parou de andar. */
async function parado(alvo: Locator): Promise<{ x: number; y: number }> {
  let antes = await meioDe(alvo)
  for (;;) {
    await alvo.page().waitForTimeout(150)
    const agora = await meioDe(alvo)
    if (agora.x === antes.x && agora.y === antes.y) return agora
    antes = agora
  }
}

/** O gesto inteiro com o mouse: pega, leva ao pé do mapa (onde a barra desligada aparece), acende a casa e solta. */
async function arrastarABarra(mestre: Page, origem: Locator, casa: number): Promise<void> {
  await origem.hover()
  const de = await parado(origem)
  await mestre.mouse.move(de.x, de.y)
  await mestre.mouse.down()
  await mestre.mouse.move(de.x + 12, de.y + 6, { steps: 4 })
  await mestre.mouse.move(TELA.width / 2, TELA.height - 40, { steps: 10 })
  await expect(casaDa(mestre, casa)).toBeVisible()
  const para = await meioDe(casaDa(mestre, casa))
  await mestre.mouse.move(para.x - 4, para.y, { steps: 6 })
  // Ao entrar noutro elemento o navegador manda só o `dragenter`; o `dragover`, que acende a casa, vem no movimento seguinte.
  await mestre.mouse.move(para.x, para.y, { steps: 3 })
  await expect(casaDa(mestre, casa)).toHaveAttribute('data-sobre', '')
  await mestre.mouse.up()
}

test('o mestre arrasta cinco coisas para a barra e usa cada uma pelo teclado; a mesa recebe só o efeito', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(20_000)
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { ...discoDaBarra(), aventura: AVENTURA_DA_BARRA, codigo: 'BARRA1', guardaAsGravacoes: true })
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: 'c-ana', nome: JOGADORA, viewport: TELA, espera: 20_000 })
  /** Tudo que chegou à Ana, para procurar segredo; `fio` é zerado a cada passo. */
  const tudo: string[] = []
  const fio: string[] = []
  const socket = rede.sockets.get('c-ana')
  if (socket === undefined) throw new Error('a Ana não tem socket')
  const mandar = socket.send.bind(socket)
  socket.send = (texto) => {
    fio.push(String(texto))
    tudo.push(String(texto))
    mandar(texto)
  }
  await mestreAtribui(mestre, JOGADORA, JOGADORA)
  const foto = async (quem: Page, nome: string) => {
    if (PRINTS !== '') await quem.screenshot({ path: `${PRINTS}/${nome}.png` })
  }

  // Desligada, a barra não ocupa o pé do mapa.
  const barra = mestre.getByRole('group', { name: 'Barra de atalhos' })
  await expect(barra).toHaveCount(0)

  await livroDaMesa(mestre).getByRole('tab', { name: 'Sons', exact: true }).click()
  await mestre.getByRole('tab', { name: /^Efeitos/ }).click()
  await arrastarABarra(mestre, mestre.locator('.lb-efeito__tocar').filter({ hasText: 'Trovão perto' }), 0)
  await expect(barra.getByRole('button', { name: /^Trovão perto/ })).toBeVisible()

  await abrirPaginaDaMesa(mestre, 'Cenas')
  await arrastarABarra(mestre, livroDaMesa(mestre).getByRole('button', { name: 'Farol apagado', exact: true }), 1)
  await expect(casaDa(mestre, 1).getByRole('button', { name: /^Farol apagado/ })).toBeVisible()

  await abrirPaginaDaMesa(mestre, 'Grupo')
  await livroDaMesa(mestre).getByRole('button', { name: /^Jogadores/ }).click()
  await arrastarABarra(mestre, livroDaMesa(mestre).locator('.lb-rpg__abrir').filter({ hasText: 'Ana da Proa' }), 2)
  await expect(casaDa(mestre, 2).getByRole('button', { name: /^Ana da Proa/ })).toBeVisible()

  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('button', { name: /^Alavancas do mapa/ }).click()
  await arrastarABarra(mestre, mestre.getByRole('list', { name: 'Alavancas do mapa' }).getByRole('button'), 3)
  await expect(casaDa(mestre, 3).getByRole('button', { name: /Acionar$/ })).toBeVisible()

  await mestre.getByRole('button', { name: 'Dados', exact: true }).click()
  await arrastarABarra(mestre, mestre.getByRole('button', { name: 'Levar à barra' }), 4)
  await expect(casaDa(mestre, 4).getByRole('button', { name: /^1d20/ })).toBeVisible()
  await mestre.keyboard.press('Escape')
  await foto(mestre, 'j1-mestre-cinco-casas')

  // O teclado: Shift+número usa a casa, e o número sem Shift segue dos Sons (a chuva é a tecla 1).
  await mestre.locator('canvas').first().hover()
  fio.length = 0
  await mestre.keyboard.press('Shift+Digit1')
  await expect(casaDa(mestre, 0).locator('[data-tocando]')).toBeVisible()
  await expect.poll(() => fio.filter((m) => m.includes('"som.tocar"')).length).toBe(1)
  await mestre.keyboard.press('Digit1')
  await expect.poll(() => fio.filter((m) => m.includes('"som.tocar"') && m.includes('"loop":true')).length).toBe(1)

  // A cena troca só para o mestre, e a alavanca da doca funciona de lá: a comporta abre na tela da Ana.
  await mestre.keyboard.press('Shift+Digit2')
  await expect(mestre.getByRole('group', { name: 'Cena aberta' })).toContainText('Farol apagado')
  fio.length = 0
  await mestre.keyboard.press('Shift+Digit4')
  await expect(mestre.getByText(/^Abriu a porta/).first()).toBeVisible()
  await expect.poll(() => fio.some((m) => m.includes('"open":true'))).toBe(true)

  await mestre.keyboard.press('Shift+Digit5')
  await expect.poll(() => fio.some((m) => m.includes('"dice.rolled"'))).toBe(true)
  await ana.getByRole('tab', { name: 'Dados', exact: true }).click()
  await expect(ana.getByRole('log', { name: 'Rolagens' }).getByText('1d20').first()).toBeVisible()
  await foto(ana, 'j2-ana-porta-e-rolagem')

  await mestre.keyboard.press('Shift+Digit3')
  await expect(mestre.getByText('Ana da Proa').last()).toBeVisible()
  await foto(mestre, 'j3-mestre-ficha')

  for (const segredo of SEGREDOS) expect(tudo.join('\n'), `vazou ${segredo}`).not.toContain(segredo)

  // Sair e voltar: a barra segue ligada, com as cinco casas no lugar.
  await mestre.keyboard.press('Escape')
  await escolherNoArquivo(mestre, 'Voltar ao início')
  const salvar = mestre.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' })
  await salvar.click()
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(AVENTURA_DA_BARRA) }).click()
  await expect(casaDa(mestre, 0).getByRole('button', { name: /^Trovão perto/ })).toBeVisible()
  await expect(barra.getByRole('button', { name: /^(Trovão|Farol|Ana da Proa|Alavanca|1d20)/ })).toHaveCount(5)
})
