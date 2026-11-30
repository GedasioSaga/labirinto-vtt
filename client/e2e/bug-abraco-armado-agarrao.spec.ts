// JORNADA SÓ POR CLIQUES (bugs do dono de 30/11/2026, jogando o Abraço Armado do Juggernaut): na Arena de testes, o
// Juggernaut usa o Abraço Armado (mantido a 20 SP por vez; "Se acertar: Agarrado até tirarem, sai pagando 25 SP ou
// passando em Força CD 12") no Goblin. Na vez do Goblin aparecem as DUAS saídas ("Pagar 25 SP" e o teste); ele paga e
// sai. Na vez seguinte do Juggernaut o lembrete dos 20 SP NÃO aparece e o registro diz que a técnica parou. Nenhum
// setState, evaluate ou store: o disco é de mentira (helpers/mestreDeMentira.ts) com as duas fichas inventadas, o resto
// é clique, arrasto e tecla.
import { test, expect, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { CAMPO_DO_TEMPO } from '../src/lib/batalha/leituraDaFicha'
import type { Efeito } from '../src/lib/batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../src/lib/condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../src/lib/condicoes/modelo'
import { comAs, comDano, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { arrastarFicha, palcoDaArena } from './helpers/laboratorio'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = process.env.PROVAS_DO_AGARRAO ?? ''
const AVENTURA = 'Agarrão do Juggernaut'
const PASTA = 'C:/appdata/maps/map_agarrao'
const ID_CENA = 'scene_agarrao'
const PASTA_DE_MAPAS = 'pasta_agarrao'

const ENRAIZADO = condicaoDaFabrica('enraizado')
const AGARRADO: CondicaoNaHabilidade = {
  nome: 'Agarrado',
  cor: ENRAIZADO?.cor ?? '#888888',
  simbolo: ENRAIZADO?.simbolo ?? 'x',
  tipo: 'negativa',
  pecas: ENRAIZADO?.pecas ?? [],
  prazo: { modo: 'ateTirar', deNovo: 'renova', umAlvo: true },
  saidas: [{ tipo: 'pagar', como: 'ou', paga: 'sp', v: 25, atr: 'forca', cd: 12 }],
}

/** O Juggernaut com o Abraço Armado como o cartão do dono: Completa, 30 SP, mantido a 20 SP por vez, espera 3. */
function juggernaut() {
  const base = ficha('Juggernaut', { forca: 40, agilidade: 60, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  const cartao = tecnica('Abraço Armado', base, (golpe) => ({
    ...golpe,
    acao: 'completa',
    custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }, { recurso: 'sp', quanto: { fixo: 20 }, quando: 'porTurno' }],
    limite: { recarga: 3 },
    dano: comDano(golpe, 60),
    efeitos: [agarra],
  }))
  return comAs(base, [{ ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TEMPO]: '3' } }])
}

function disco(): Record<string, string> {
  const personagens = [juggernaut(), ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 900, sp: 100, escudo: 0 }, {})]
  const aventura = { version: 1, id: 'adv_agarrao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Agarrão' }], mapas: [{ chave: 'map_agarrao', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_agarrao', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

async function foto(page: Page, nome: string): Promise<void> {
  if (PROVAS === '') return
  // O letreiro "Vez de" cobre a tela por uns 2 s.
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${PROVAS}/${nome}.png` })
}

test('na Arena, o Goblin agarrado paga 25 SP e sai, e na vez do Juggernaut o Abraço Armado para sozinho', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'AGA01')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  // Com algo por salvar, o app pergunta; sem nada, vai direto ao início.
  const salvarESair = page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' })
  if (await salvarESair.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await salvarESair.click()
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: 'Pôr Juggernaut no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Goblin no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // O Goblin nasce na borda da direita: o mestre o arrasta para colar no Juggernaut (o Abraço é corpo a corpo).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // 1) O Juggernaut abraça o Goblin; o Goblin não reage e fica Agarrado.
  await vezDe(page, 'Juggernaut')
  await page.getByRole('list', { name: 'Ações de Juggernaut' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Abraço Armado/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Goblin/ })
  if (!(await caixa.isChecked())) await caixa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: /^Não reagir/ }).first().click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Abraço Armado/ }).first()).toBeVisible()

  // 2) Na vez do Goblin: as duas saídas, "Pagar 25 SP" e o teste de Força (CD 12).
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Goblin')
  const pagar = page.getByRole('button', { name: 'Pagar 25 SP' })
  await expect(pagar).toBeVisible()
  await expect(page.getByRole('button', { name: /^Rolar Força \(CD 12\)$/ })).toBeVisible()
  await foto(page, 'agarrao-01-pagar-ou-rolar')
  await pagar.click()
  await expect(registro.getByRole('listitem').filter({ hasText: 'tenta sair de Agarrado: paga 25 SP; Agarrado saiu' })).toBeVisible()

  // 3) Na vez do Juggernaut: o lembrete dos 20 SP não aparece, e o registro diz que o Abraço parou.
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Juggernaut')
  await expect(registro.getByRole('listitem').filter({ hasText: 'Abraço Armado parou: Goblin saiu do Agarrado' })).toBeVisible()
  await expect(page.getByText(/a cada turno: 20 SP/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Manter/ })).toHaveCount(0)
  await foto(page, 'agarrao-02-abraco-parou')
})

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
