// JORNADA SÓ POR CLIQUES (pedidos do dono de 30/11/2026: o "Agarrão completo", parte 1, e o "Dano e cura" em número). Na
// Arena de testes, o Juggernaut (Força 40) usa o Abraço Armado no Goblin; o Agarrado diz "no fim de cada vez dele, perde
// vida igual à Força de quem pôs" e "toma +10 de dano por golpe". No fim da vez do Goblin, o registro mostra os 40 que a
// Força do Juggernaut tirou; o Soco seguinte do Juggernaut nele leva os +10 ("Agarrado +10"). Nenhum setState, evaluate
// ou store: o disco é de mentira (helpers/mestreDeMentira.ts) com as duas fichas inventadas, o resto é clique e arrasto.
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
const AVENTURA = 'Agarrão completo'
const PASTA = 'C:/appdata/maps/map_agarraoc'
const ID_CENA = 'scene_agarraoc'
const PASTA_DE_MAPAS = 'pasta_agarraoc'

const ENRAIZADO = condicaoDaFabrica('enraizado')

const AGARRADO: CondicaoNaHabilidade = {
  nome: 'Agarrado',
  cor: ENRAIZADO?.cor ?? '#888888',
  simbolo: ENRAIZADO?.simbolo ?? 'x',
  tipo: 'negativa',
  pecas: [
    { tipo: 'vez', quando: 'fim', faz: 'tira', v: 1, conta: 'atributo', atr: 'forca', recurso: 'vida' },
    { tipo: 'danoCura', recV: 10, emNumero: { recV: true } },
  ],
  prazo: { modo: 'ateTirar', deNovo: 'renova' },
  saidas: [],
}

/** O Juggernaut com o Abraço Armado (põe o Agarrado) e um Soco simples para o golpe seguinte. */
function juggernaut() {
  const base = ficha('Juggernaut', { forca: 40, agilidade: 60, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  const abraco = tecnica('Abraço Armado', base, (golpe) => ({
    ...golpe,
    acao: 'completa',
    custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }],
    limite: { recarga: 3 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 60),
    efeitos: [agarra],
  }))
  const soco = tecnica('Soco', base, (golpe) => ({ ...golpe, acao: 'simples', teste: { tipo: 'naoErra' }, dano: comDano(golpe, 50) }))
  return comAs(base, [{ ...abraco, campos: { ...abraco.campos, [CAMPO_DO_TEMPO]: '3' } }, soco])
}

function disco(): Record<string, string> {
  const personagens = [juggernaut(), ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 900, sp: 100, escudo: 0 }, {})]
  const aventura = { version: 1, id: 'adv_agarraoc', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Testes do laboratório' }], mapas: [{ chave: 'map_agarraoc', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_agarraoc', AVENTURA, 16, 10, 50)),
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

test('na Arena, o Agarrado tira a Força do Juggernaut por vez e o golpe seguinte no Goblin leva os +10', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'AGC01')
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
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
  await usar(page, 'Abraço Armado')
  await expect(registro.getByRole('listitem').filter({ hasText: /Abraço Armado/ }).first()).toBeVisible()

  // 2) No fim da vez do Goblin, o Agarrado tira 40 (a Força do Juggernaut).
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Goblin')
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Agarrado em Goblin: .*\b40\b/ })).toBeVisible()

  // 3) O Soco do Juggernaut no Goblin agarrado leva os +10 do Agarrado.
  await vezDe(page, 'Juggernaut')
  await usar(page, 'Soco')
  await expect(registro.getByRole('listitem').filter({ hasText: 'Agarrado +10' })).toBeVisible()
  await foto(page, 'P2-AGC-01-forca-por-vez-e-mais-10-1280')
})

/** Habilidades no menu do Juggernaut, a técnica, o Goblin marcado na mira, o Lançar; o Goblin não reage. */
async function usar(page: Page, nome: string): Promise<void> {
  await page.getByRole('list', { name: 'Ações de Juggernaut' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Goblin/ })
  if (!(await caixa.isChecked())) await caixa.check()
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
