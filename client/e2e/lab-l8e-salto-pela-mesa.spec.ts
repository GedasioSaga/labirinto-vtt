// JORNADA SÓ POR CLIQUES DA L8e (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da
// L8c" (b)): no mapa da aventura, o mestre joga a Rosa Guiada (NPC) pela Mesa da batalha contra o Bastião, a Yume colada
// nele e a Sombra a 3 casas. Na vez da Rosa, a Mesa mostra o grupo "1º salto · de Bastião" do Ricochete Guiado, aberto na
// Yume (a mais perto); o mestre clica na Sombra, lança, e o salto cai nela (a principal conta quem cabe, `saltoNoEspelho`
// em batalhaJanela/espelhoOP.ts; a Mesa monta os grupos, `saltosNaMesa`; o pedido leva os `saltos`, e o host confere).
//
// COMO PROVA: clique e o que a tela escreve (o Registro). Nenhum setState, evaluate de store nem store direto. O mestre é
// o app inteiro com o disco de mentira (helpers/lanDeMentira.ts), sem jogadora.
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l8e-salto-pela-mesa.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { bastiao, rosaGuiada, sombra, yume } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'SALTO2'
const AVENTURA = 'TESTE-CLAUDE Salto pela Mesa'
const ID_CENA = 'scene_salto_mesa'
const CHAVE_DO_MAPA = 'map_salto_mesa'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa Guiada'
const GRADE = 50
/** Espera de tela comum (o pedido cruzar a Mesa e o registro pintar). */
const ESPERA = 10_000
/** Onde a jornada guarda o print de layout: só com LAB_PRINTS (sem ele, quem roda não suja os PNG do repo). */
const PROVAS = process.env.LAB_PRINTS ?? ''

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Rosa a 6 do Bastião (no alcance de 8); a Yume colada nele (1 casa) e a Sombra a 3 (cabe no salto, mais longe).
    tokens: [token('tok-rosa', rosaGuiada.ficha.id, ROSA, 2, 5, '#3cff00'), token('tok-bastiao', bastiao.ficha.id, 'Bastião', 8, 5, '#c0392b'), token('tok-yume', yume.ficha.id, 'Yume', 9, 5, '#c0392b'), token('tok-sombra', sombra.ficha.id, 'Sombra', 8, 8, '#8e44ad')],
  }
}

/** A Rosa numa equipe do mestre: os NPCs sem equipe são o outro lado (o salto só vai para o outro lado). */
const EQUIPE_DA_ROSA = { id: 'equipe_rosa', nome: 'Lado da Rosa', cor: '#336699', membros: [rosaGuiada.ficha.id] }

function disco(): Record<string, string> {
  const personagens = [{ ...rosaGuiada.ficha, tipo: 'npc' }, { ...bastiao.ficha, tipo: 'npc' }, { ...yume.ficha, tipo: 'npc' }, { ...sombra.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_salto_mesa', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA, equipes: [EQUIPE_DA_ROSA] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 6; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('pela Mesa da batalha, o mestre escolhe a Sombra para o salto do Ricochete Guiado, e o host salta nela', async ({ page: mestre }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 4/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()

  await vezDe(mestre, ROSA)
  await mesaDaBatalha.getByRole('radio', { name: /^Ricochete Guiado/ }).check()
  // Só o Bastião como alvo (a sugestão pode ter marcado outro).
  for (const nome of ['Bastião', 'Yume', 'Sombra']) {
    const alvo = mesaDaBatalha.getByRole('group', { name: /^Alvo/ }).getByRole('checkbox', { name: new RegExp(nome) })
    if ((await alvo.count()) === 0) continue
    if ((await alvo.isChecked()) !== (nome === 'Bastião')) await alvo.click()
  }
  const umAlvo = mesaDaBatalha.getByRole('group', { name: /^Alvo/ }).getByRole('radio', { name: /Bastião/ })
  if ((await umAlvo.count()) > 0) await umAlvo.check()

  const salto = mesaDaBatalha.getByRole('group', { name: '1º salto · de Bastião' })
  await expect(salto.getByRole('radio', { name: /^Yume · 1 casa/ }), 'a Mesa deveria abrir o 1º salto na Yume, a mais perto').toBeChecked()
  await salto.getByText(/^Sombra · 3 casas/).click()
  await expect(salto.getByRole('radio', { name: /^Sombra/ })).toBeChecked()
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/L8-10-mesa-escolhe-a-sombra-1280.png` })
  await mesaDaBatalha.getByRole('button', { name: /^Lançar Ricochete Guiado/ }).click()

  // O host salta na Sombra que o mestre escolheu na Mesa (sem a escolha no pedido, iria para a Yume).
  await expect.poll(async () => (await mestre.locator('body').textContent()) ?? '', { timeout: ESPERA }).toContain('Ricochete Guiado (1º salto) em Sombra')
  expect((await mestre.locator('body').textContent()) ?? '').not.toContain('Ricochete Guiado (1º salto) em Yume')
})
