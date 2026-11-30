// JORNADA SÓ POR CLIQUES (L4 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L4, ACU; o
// pedido do dono de 27-28/11: "coloque uma opção de perguntar na batalha pois um jogador queria que só subisse quando ele
// acertasse o golpe e o personagem tivesse algo magnético"). Na Arena de testes, o Vagn (o Soco Magnético leva a Carga
// Magnética, que sobe ao acertar só com Sim em "O alvo tem algo magnético?") contra o Bastião. A mira pergunta, com o
// padrão Não já marcado; com Sim a Carga sobe 1 (o chip do teto: "1/1 nesta rodada"), e com Não, na rodada seguinte (sem o
// teto segurando), o medidor segue em 1 e o registro diz que não subiu. Nenhum setState: o disco é de
// mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const PERGUNTA = /O alvo tem algo magnético\? \(Carga Magnética\)/
/** A 1280, uma linha do título da tira mede perto de 28 px; duas passam de 45 (o "TRANSFORMAÇÃ / O" media 60). */
const UMA_LINHA_DO_TITULO_MAX_PX = 45

test('na Arena, o Soco Magnético pergunta "O alvo tem algo magnético?": com Sim a Carga sobe, com Não não sobe', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB04')
  await page.getByRole('button', { name: 'Pôr Vagn no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Vagn')
  // 1º Soco: a mira pergunta, com o padrão (Não) marcado; o mestre responde Sim.
  await mirarOSoco(page)
  const pergunta = page.getByRole('group', { name: PERGUNTA })
  await expect(pergunta).toBeVisible()
  await expect(pergunta.getByRole('radio', { name: 'Não' })).toBeChecked()
  await pergunta.getByText('Sim', { exact: true }).click()
  await expect(pergunta.getByRole('radio', { name: 'Sim' })).toBeChecked()
  await page.waitForTimeout(600)
  // Achado 4 do auditor do bloco 5 (print L4-ACU-01): a 1280 x 800, com o Registro aberto e a pergunta na mira, a linha
  // do Bastião cabe inteira no corpo da mira (antes o corpo rolava e a cortava embaixo, acima do pé).
  const corpoDaMira = await page.locator('.bt-mira__corpo').boundingBox()
  const linhaDoBastiao = await page.locator('.bt-mira .bt-alvo', { hasText: 'Bastião' }).boundingBox()
  expect(pxCortadosEmbaixo(corpoDaMira, linhaDoBastiao)).toBeLessThanOrEqual(0)
  await page.screenshot({ path: `${PROVAS}/L4-ACU-01-mira-pergunta-1280.png` })
  await lancar(page)
  await expect(registro.getByRole('listitem').filter({ hasText: /Carga Magnética \+1 \(«O alvo tem algo magnético\?» Sim\)/ })).toBeVisible()
  // O medidor do topo do menu em 1 de 3, com o teto da regra ao lado (a sobra do kit: "1/1 nesta rodada").
  const medidor = page.locator('.bt-vez__economia').first()
  await expect(medidor).toHaveAttribute('aria-label', /Carga Magnética 1 de 3, subiu 1 de 1 nesta rodada/)
  await expect(page.locator('.bt-pip--teto').first()).toHaveText('1/1 nesta rodada')

  // 2º Soco numa rodada nova (achado 6 do auditor do bloco 4: na mesma rodada, o teto de 1 segura a Carga de qualquer
  // jeito, e o medidor não provava o Não). Fica no Não do padrão: a Carga segue em 1, "subiu 0 de 1" (um Não que subisse
  // daria "2 de 3, subiu 1 de 1"), e o registro diz por quê. O medidor só é lido depois que a linha do 2º Soco chega ao registro.
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Vagn')
  await mirarOSoco(page)
  await expect(page.getByRole('group', { name: PERGUNTA }).getByRole('radio', { name: 'Não' })).toBeChecked()
  await lancar(page)
  await expect(registro.getByRole('listitem').filter({ hasText: /^R2 · .*Soco Magnético/ }).first()).toBeVisible()
  await expect(medidor).toHaveAttribute('aria-label', /Carga Magnética 1 de 3, subiu 0 de 1 nesta rodada/)
  await expect(registro.getByRole('listitem').filter({ hasText: /Carga Magnética não sobe: «O alvo tem algo magnético\?» Não/ })).toBeVisible()
  // Sobra da L3 (fila nº 7c): a 1280 x 800, o título "Transformação" do menu da vez cabe numa linha (quebrava em
  // "TRANSFORMAÇÃ / O": 60 px de altura; numa linha, 28).
  const titulo = await page.locator('.bt-tira__nome', { hasText: 'Transformação' }).first().boundingBox()
  expect(titulo?.height ?? Infinity).toBeLessThan(UMA_LINHA_DO_TITULO_MAX_PX)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${PROVAS}/L4-ACU-02-registro-sim-e-nao-1280.png` })
})

type Caixa = { y: number; height: number } | null

/** Quantos px da `linha` passam do fundo da caixa que a mostra (`dentro`); 0 ou menos = cabe. Sem caixa = não cabe. */
function pxCortadosEmbaixo(dentro: Caixa, linha: Caixa): number {
  if (dentro === null || linha === null) return Infinity
  return linha.y + linha.height - (dentro.y + dentro.height)
}

/** Habilidades no menu do Vagn, o Soco Magnético e o Bastião marcado na mira. */
async function mirarOSoco(page: Page): Promise<void> {
  await page.getByRole('list', { name: 'Ações de Vagn' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Soco Magnético/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Bastião/ })
  if (!(await caixa.isChecked())) await caixa.check()
}

/** O Lançar; o Soco não erra, mas se a caixa de reação do Bastião abrir, o mestre a dispensa. */
async function lancar(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Enter/ }).click()
  const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
  if (await naoReagir.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await naoReagir.click()
}

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 3; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
