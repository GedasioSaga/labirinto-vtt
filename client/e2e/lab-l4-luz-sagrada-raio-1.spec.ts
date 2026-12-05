// JORNADA SÓ POR CLIQUES DA L4, "Ficou da 9b-EMQ" (e) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md
// §6, L4): na Arena de testes, a Clériga da Luz usa a Luz Sagrada de raio 1 DE VERDADE (3x3 em volta dela, pega todos, não
// erra): o dano só nos inimigos e a cura só nos aliados. A mira já diz
// isso alvo a alvo ("9b-EMQ" (d) e "9b-FOR" (a)): no Bastião, aliado, "sem dano: só nos inimigos" e "cura 40"; no Brakka,
// inimigo, "chega 30" e "sem cura: só nos aliados". Depois de lançar, o registro: o Brakka apanha; o
// Bastião não apanha. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com a prévia por alvo desligada (`ladoDoDano` e `curaNaMira` sem gravar em dadosDoMenu.ts), a linha do
// Bastião não diz "sem dano: só nos inimigos". Bloco 18 (o selo): com o "Pega em" do selo desligado (`seloSoEm` sem ler em
// `seloPegaNoAlvo`, lib/batalha/mecanicasAMao.ts), a carta do Bastião fica com o Ofuscado.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l4-luz-sagrada-raio-1.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const CLERIGA = 'Clériga da Luz'

test('na Arena, a Luz Sagrada de raio 1 fere só o inimigo e cura só o aliado, e a mira diz isso alvo a alvo', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB4L')
  // Lado A em zigue-zague na borda: a Clériga na casa (1,3), o Bastião logo atrás, na (0,3). O Brakka nasce na (10,3).
  await page.getByRole('button', { name: `Pôr ${CLERIGA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // O mestre traz o Brakka para o lado direito da Clériga: os dois ficam no 3x3 dela.
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, CLERIGA)
  await page.getByRole('list', { name: `Ações de ${CLERIGA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Luz Sagrada/ }).first().click()
  const linhaDe = (nome: string) => page.locator('.bt-alvo').filter({ has: page.getByRole('checkbox', { name: new RegExp(nome) }) })
  const doBastiao = linhaDe('Bastião')
  const doBrakka = linhaDe('Brakka')
  await expect(doBastiao.getByRole('checkbox')).toBeChecked()
  await expect(doBrakka.getByRole('checkbox')).toBeChecked()
  await expect(doBastiao, 'a mira prometia o dano no aliado, que o host zera').toContainText('sem dano: só nos inimigos')
  await expect(doBastiao).toContainText('cura 40')
  await expect(doBrakka).toContainText('chega 30')
  await expect(doBrakka).toContainText('sem cura: só nos aliados')
  await page.screenshot({ path: `${PROVAS}/L4-EMQ-01-luz-sagrada-raio-1-mira-1280.png` })

  await page.getByRole('button', { name: /Enter/ }).click()
  const daLuz = registro.getByRole('listitem').filter({ hasText: /Luz Sagrada/ }).first()
  // O Brakka, inimigo, apanha os 30; o Bastião, aliado, não apanha (a cura dele não entra: a vida já estava cheia).
  await expect(daLuz).toContainText('Brakka 30')
  await expect(daLuz).toContainText('Bastião sem reação · vida já cheia, não curou')
  // "Ficou da 9b-FOR/EMQ/ACU" (e), bloco 18: o Ofuscado do selo ("Pega em: só inimigos") aparece como no mapa da batalha,
  // na carta da ordem de quem o tem: o Brakka fica Ofuscado, o Bastião não. A linha do golpe não diz o selo sem teste,
  // nem no mapa (a pílula da carta é o lugar dele).
  const seloNaCarta = (nome: string) => page.locator('.bt-carta').filter({ hasText: nome }).locator('.bt-selo').filter({ hasText: /Ofuscado/ })
  await expect(seloNaCarta('Brakka'), 'o Brakka, inimigo, deveria ficar Ofuscado').toHaveCount(1)
  await expect(seloNaCarta('Bastião'), 'o Bastião, aliado, não pega o Ofuscado').toHaveCount(0)
  // O print mostra o "Ofuscado 2" na carta do Brakka e em cima da ficha dele no palco (a faixa da Luz Sagrada ainda passa).
  await page.screenshot({ path: `${PROVAS}/L4-EMQ-02-luz-sagrada-raio-1-registro-1280.png` })
})

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
