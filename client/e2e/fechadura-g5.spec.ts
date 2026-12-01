// G5 DAS FECHADURAS (docs/design/fechaduras/PLANO.md, seção "G5"): a trava da Senha "por N rodadas" numa batalha de
// verdade, só com cliques. O mestre inicia a batalha; a Bia, pela LAN de mentira, erra a senha e a porta trava por 1
// rodada; tentar de novo na mesma rodada é recusado; o mestre passa a vez (a rodada anda) e a porta destrava: a senha
// certa abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto: o que conta é o que as duas telas mostram. Vista VERMELHA com a costura da rodada desligada
// em `net/hostSession.ts` (o host sem a rodada da batalha): a linha da falha está no PLANO das fechaduras, seção G5.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1470 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-g5.spec.ts --workers=1
import { test, expect, type Locator } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Fechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'FG5R01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Fechaduras G5'
const ID_CENA = 'scene_g5'
const CHAVE_DO_MAPA = 'map_g5'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const SENHA_CERTA = '4271'
/** A porta de tecnologia: trava no 1º erro, por 1 rodada da batalha. */
const FECHADURA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: SENHA_CERTA, travaApos: 1, travaRodadas: 1 }

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: FECHADURA }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
    },
  ]
  const aventura = { version: 1, id: 'adv_g5', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Clica as teclas do painel, uma por uma, e confirma. */
async function digitarEConfirmar(moldura: Locator, texto: string): Promise<void> {
  for (const tecla of texto) await moldura.getByRole('button', { name: tecla, exact: true }).click()
  await moldura.getByRole('button', { name: 'Confirmar a senha' }).click()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('G5: na batalha, a Senha errada trava a porta por 1 rodada; o mestre passa a vez e a senha certa abre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // 1) O mestre inicia a batalha com a Lara.
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 1/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()
  await expect(mesaDaBatalha).toContainText('Rodada 1')

  // 2) A Bia erra a senha: a porta trava por 1 rodada da batalha.
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.getByRole('button', { name: '1', exact: true })).toBeVisible({ timeout: ESPERA })
  await digitarEConfirmar(moldura, '1111')
  await expect(moldura, 'na batalha, o erro deveria travar a porta por 1 rodada').toContainText('Senha errada. A fechadura travou por 1 rodada.', { timeout: ESPERA })
  await expect(mestre.getByText('A fechadura travou por 1 rodada').first(), 'o mestre deveria ler por quanto tempo a porta travou').toBeVisible({ timeout: ESPERA })

  // 3) Na mesma rodada, a porta recusa a tentativa.
  await moldura.getByRole('button', { name: 'Desistir' }).click()
  await tentarAbrir.click()
  await expect(moldura.getByText('Não dá agora', { exact: true }), 'na mesma rodada a porta travada deveria recusar').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura travou por algumas rodadas. Espere a batalha andar e tente de novo.')
  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()

  // 4) O mestre passa a vez: a rodada anda e a porta destrava; a senha certa abre.
  await mesaDaBatalha.getByRole('button', { name: 'Passar a vez' }).click()
  await expect(mesaDaBatalha).toContainText('Rodada 2', { timeout: ESPERA })
  await tentarAbrir.click()
  await expect(moldura.getByRole('button', { name: '1', exact: true }), 'passada a rodada, a porta deveria aceitar a tentativa').toBeVisible({ timeout: ESPERA })
  await digitarEConfirmar(moldura, SENHA_CERTA)
  await expect(moldura.getByText('A porta abriu', { exact: true }), 'com a senha certa a porta deveria abrir').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Senha, Normal\./).first()).toBeVisible({ timeout: ESPERA })
})
