// JORNADA SÓ POR CLIQUES (pedidos do dono de 30/11/2026: o "Agarrão completo", partes 2 a 5, e a espera da técnica
// mantida). Na Arena de testes, o Juggernaut usa o Abraço Armado no Goblin: o Goblin fica Agarrado e o Juggernaut,
// Segurando (as duas ligadas). O Abraço é mantido com "a espera começa ao usar": no menu, ele já está em recarga. Na vez
// do Goblin, ele tenta sair rolando a Força contra a Força de quem pôs. O Juggernaut anda e arrasta o Goblin junto. O
// Goblin acerta a Pancada (150) no Juggernaut, que solta: o Agarrado sai e o Segurando sai junto, e o "Tentar sair" do
// Goblin some da faixa (bug da 0.6.20, print AGR-01: ficava com o botão até o fim da vez). Nenhum setState, evaluate ou
// store: o disco é de mentira (helpers/mestreDeMentira.ts) com as duas fichas inventadas e o d20 fixo (`fixarOD20`), o
// resto é clique e arrasto.
import { test, expect, type Locator, type Page } from '@playwright/test'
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
const AVENTURA = 'Agarrão ligado'
const PASTA = 'C:/appdata/maps/map_agarraol'
const ID_CENA = 'scene_agarraol'
const PASTA_DE_MAPAS = 'pasta_agarraol'

const ENRAIZADO = condicaoDaFabrica('enraizado')

/** O Agarrado com o Agarrão (Segurando, arrasta, solta com 100 num golpe) e a saída pagando OU Força contra Força. */
const AGARRADO: CondicaoNaHabilidade = {
  nome: 'Agarrado',
  cor: ENRAIZADO?.cor ?? '#888888',
  simbolo: ENRAIZADO?.simbolo ?? 'x',
  tipo: 'negativa',
  pecas: [{ tipo: 'agarra', segura: 'Segurando', arrasta: true, soltaComDano: 100 }],
  prazo: { modo: 'ateTirar', deNovo: 'renova' },
  saidas: [{ tipo: 'pagar', como: 'ou', paga: 'sp', v: 999, atr: 'forca', cd: 15, contra: 'forca' }],
}

/**
 * O Juggernaut (Força 300: só +2 no teste, o modificador é por faixa) com o Abraço Armado mantido e a espera que começa
 * ao usar. Com o d20 fixo para os dois, o Goblin (+0) rola 10 contra 12 e não passa.
 */
function juggernaut() {
  const base = ficha('Juggernaut', { forca: 300, agilidade: 60, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  const abraco = tecnica('Abraço Armado', base, (golpe) => ({
    ...golpe,
    acao: 'completa',
    custos: [
      { recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' },
      { recurso: 'sp', quanto: { fixo: 10 }, quando: 'porTurno', paraComACondicao: true, esperaAoUsar: true },
    ],
    limite: { recarga: 3 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 60),
    efeitos: [agarra],
  }))
  return comAs(base, [{ ...abraco, campos: { ...abraco.campos, [CAMPO_DO_TEMPO]: '3' } }])
}

/** O Goblin (Força 1: +0) com a Pancada que não erra: 150 de dano, o bastante para o Juggernaut soltar. */
function goblin() {
  const base = ficha('Goblin', { forca: 1, agilidade: 10, resistencia: 10 }, { hp: 900, sp: 100, escudo: 0 }, {})
  const pancada = tecnica('Pancada', base, (golpe) => ({ ...golpe, acao: 'simples', teste: { tipo: 'naoErra' }, dano: comDano(golpe, 150) }))
  return comAs(base, [pancada])
}

function disco(): Record<string, string> {
  const personagens = [juggernaut(), goblin()]
  const aventura = { version: 1, id: 'adv_agarraol', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Testes do laboratório' }], mapas: [{ chave: 'map_agarraol', pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_agarraol', AVENTURA, 16, 10, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
  }
}

/** O d20 de todas as rolagens da jornada: o Goblin rola 10 + 0 contra 10 + 2 do Juggernaut. */
const D20 = 10

/**
 * O d20 de mentira, como na jornada do Revide (lab-l3-devolve.spec.ts): o app rola com `secureRollDie`
 * (`src/lib/dice.ts`), um `Uint32Array(1)` do `crypto` do navegador (`(valor % 20) + 1`), e a Arena não tem caminho de
 * dado fixo; a jornada troca esse sorteio antes de o app carregar. Os outros pedidos ao `crypto` seguem com o de verdade.
 */
async function fixarOD20(page: Page, d20: number): Promise<void> {
  await page.addInitScript((valor: number) => {
    const original = crypto.getRandomValues.bind(crypto)
    function sorteioFixo<T extends ArrayBufferView | null>(matriz: T): T {
      if (matriz instanceof Uint32Array && matriz.length === 1) {
        matriz[0] = valor
        return matriz
      }
      return original(matriz)
    }
    crypto.getRandomValues = sorteioFixo
  }, d20 - 1)
}

async function foto(page: Page, nome: string): Promise<void> {
  if (PROVAS === '') return
  // O letreiro "Vez de" cobre a tela por uns 2 s.
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${PROVAS}/${nome}.png` })
}

test('na Arena, o Juggernaut agarra, o Goblin tenta sair pela Força, o Juggernaut arrasta, toma 150 e solta', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await fixarOD20(page, D20)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'AGL01')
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
  const linha = (texto: string | RegExp) => registro.getByRole('listitem').filter({ hasText: texto }).first()

  // 1) O Juggernaut abraça o Goblin: o Goblin fica Agarrado e o Juggernaut, Segurando (na mesma linha).
  await vezDe(page, 'Juggernaut')
  await usar(page, 'Juggernaut', 'Abraço Armado', 'Goblin')
  await expect(linha(/Abraço Armado.*Juggernaut fica Segurando/)).toBeVisible()

  // 2) A espera começa ao usar: o Abraço já está em recarga no menu, com ele mantido.
  await page.getByRole('list', { name: 'Ações de Juggernaut' }).getByRole('button', { name: /^Habilidades/ }).click()
  await expect(page.getByRole('button', { name: /^Abraço Armado/ }).first()).toContainText(/Recarga/)
  await page.keyboard.press('Escape')

  // 3) Na vez do Goblin, ele tenta sair: a Força dele contra a Força de quem pôs (o Juggernaut), e não passa. A faixa
  //    do "Tentar sair" fica ao lado do Registro aberto, sem cobrir a 1ª linha dele (print AGR-01).
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Goblin')
  const rolar = page.getByRole('button', { name: /^Rolar Força/ }).first()
  await expect(rolar).toBeVisible()
  await foto(page, 'AGR-02-tentar-sair-ao-lado-do-registro-1280')
  const faixa = page.getByRole('region', { name: 'Lembretes de passiva' })
  await expect(semCobrir(faixa, registro)).resolves.toBe(true)
  // Na faixa estreita, o "Agora não" desce para a linha de baixo em vez de sair cortado pela borda dela.
  await expect(dentro(faixa.getByRole('button', { name: 'Agora não' }), faixa)).resolves.toBe(true)
  await rolar.click()
  await expect(linha(`Goblin tenta sair de Agarrado: rola ${D20} + 0 = ${D20} contra Força de Juggernaut ${D20} + 2 = ${D20 + 2}, não passou`)).toBeVisible()

  // 4) Na vez do Juggernaut, ele mantém o Abraço, anda duas casas para baixo e arrasta o Goblin junto.
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Juggernaut')
  const manter = page.getByRole('button', { name: /^Manter/ }).first()
  if (await manter.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await manter.click()
  await arrastarFicha(page, { col: 1, row: 3 }, { col: 1, row: 5 })
  await expect(linha('Juggernaut arrastou Goblin')).toBeVisible()
  // R0 (auditor do bloco 6, print AGR-01): o arrasto levou os dois para baixo do Judge árbitro; ele sai da frente, e não
  // tapa ficha nem nome de ninguém (o corpo, a capa e a faixa do nome, `casasQueOJudgeTapa`).
  await expect(palcoDaArena(page)).toHaveAttribute('data-judge-tapa', '')
  await judgeDesenhadoSemCobrir(page)

  // 5) O Goblin acerta a Pancada (150) no Juggernaut, que solta: o Agarrado sai e o Segurando sai junto.
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  await vezDe(page, 'Goblin')
  await usar(page, 'Goblin', 'Pancada', 'Juggernaut')
  await expect(linha(/soltou Goblin \(Agarrado saiu: \d+ de dano\).*Segurando saiu de Juggernaut \(o par saiu\)/)).toBeVisible()

  // 6) Bug da 0.6.20 (print AGR-01): com o Agarrado fora, o "Tentar sair" do Goblin some da faixa, sem o botão.
  await expect(page.getByText('tentar sair nesta vez')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^(Tentar sair|Rolar Força)/ })).toHaveCount(0)
  await expect(palcoDaArena(page)).toHaveAttribute('data-judge-tapa', '')
  await judgeDesenhadoSemCobrir(page)
  await foto(page, 'AGR-01-agarrao-ligado-arrasta-e-solta-1280')
})

/**
 * L11 (S0 do auditor do bloco 7): o `data-judge-tapa` sai da mesma regra que move o Judge, então só confere a regra. Aqui
 * o desenho: o palco mede no Pixi a caixa do sprite do Judge contra a caixa desenhada de cada ficha (`medirOJudge`, em
 * `pixi/palcoDaArena.ts`). Ele tem de estar desenhado (caixa com tamanho) e não cruzar ficha nenhuma.
 */
async function judgeDesenhadoSemCobrir(page: Page): Promise<void> {
  await expect(palcoDaArena(page)).toHaveAttribute('data-judge-caixa', /^-?\d+ -?\d+ [1-9]\d* [1-9]\d*$/)
  // Vermelha na L11 (01/12) com defeito de verdade: depois do arrasto, o sprite do Judge cobre as pílulas SEGURANDO e
  // AGARRADO das fichas logo abaixo dos pés dele (a regra não conta a fileira de baixo; print L11-01). O conserto é na
  // regra (`casasQueOJudgeTapa`, lib/batalha/judge.ts), escrito na L11 do PLANO do laboratório com dono.
  await expect(palcoDaArena(page)).toHaveAttribute('data-judge-cobre', '')
}

/** As duas caixas não se cruzam na tela (uma acaba antes de a outra começar, na largura ou na altura). */
async function semCobrir(de: Locator, sobre: Locator): Promise<boolean> {
  const [a, b] = await Promise.all([de.boundingBox(), sobre.boundingBox()])
  if (a === null || b === null) return false
  return a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
}

/** A caixa de `de` cabe inteira na largura de `em` (nada sai cortado pela borda da direita). */
async function dentro(de: Locator, em: Locator): Promise<boolean> {
  const [a, b] = await Promise.all([de.boundingBox(), em.boundingBox()])
  if (a === null || b === null) return false
  return a.x >= b.x && a.x + a.width <= b.x + b.width
}

/** Habilidades no menu de quem usa, a técnica, o alvo marcado na mira, o Lançar; o alvo não reage. */
async function usar(page: Page, quem: string, nome: string, alvo: string): Promise<void> {
  await page.getByRole('list', { name: `Ações de ${quem}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
  const caixa = page.getByRole('checkbox', { name: new RegExp(alvo) })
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
