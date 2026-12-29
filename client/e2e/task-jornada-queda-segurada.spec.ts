// JORNADA SÓ POR CLIQUES DA QUEDA QUE SE SEGURA (a peça "De pé", 28/12/2026), em duas lutas:
//
// 1) O mestre monta no editor, pelo modelo "Overload na queda", a técnica com a peça De pé e uma Transformação junto. A
//    jogadora cai, vê "Você caiu. Ativar X?", recarrega a página no meio da pergunta, ativa, paga SP, joga o dado, falha
//    no segundo turno e cai de verdade.
// 2) As fichas já vêm prontas do disco: o "Só abre depois de derrubar 2 inimigos" com a conta subindo até abrir, o NPC que
//    cai e o mestre que responde por ele, e a jogadora sem SP, com o Ativar apagado e o motivo.
//
// O DADO SEM SORTE: um d4 que passa com 1 ou mais e fica 4 mais difícil a cada turno. O primeiro turno sempre passa e o
// segundo (5 num d4) sempre falha: a jornada é a mesma toda vez, sem semente nem setState.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), com o app do mestre e o `player.html` inteiros. Cada quadro vai
// para a pasta de `QUADROS_DA_JORNADA` (ou para a de artefatos do Playwright).
import { test, expect as expectDoPlaywright, type Page } from '@playwright/test'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import type { PecaDaMecanica } from '../src/lib/batalha/mecanica/pecas'
import { guardarMecanica } from '../src/lib/batalha/mecanica/modelos'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA, type IdDoModeloDaQueda } from '../src/lib/batalha/mecanica/modelosDaQueda'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import { SISTEMA_ONE_PIECE } from '../src/lib/sistemaOnePiece'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const CLIENTE = 'c-bia'
const HEROINA = 'Heroína'
const GRADE = 50
const NOTEBOOK = { width: 1366, height: 768 }
const MONITOR = { width: 1920, height: 1080 }
/** Espera de tela comum (mensagem cruzar o fio, o dado rolar e a tela pintar). */
const ESPERA = 20_000
/** O corte do golpe e a faixa da vez passam, e a tela assenta para o quadro. */
const ASSENTA_MS = 2_500
/** O dado 3D cai e mostra o número, antes de a caixa dele sair. */
const DADO_ASSENTA_MS = 1_300
const expect = expectDoPlaywright.configure({ timeout: ESPERA })
/** O que falhar aqui não para a jornada: os quadros saem todos, e o teste reprova no fim. */
const confere = expectDoPlaywright.configure({ timeout: ESPERA, soft: true })

interface Lutador {
  id: string
  tipo: 'jogador' | 'npc'
  nome: string
  casa: { coluna: number; linha: number }
  cor: string
  atributos?: Record<string, number>
  hp: number
  sp: number
  habilidades?: object[]
}

const ATRIBUTOS = { forca: 40, agilidade: 10, percepcao: 20, resistencia: 0, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }

/** O disco de mentira: um mapa liso com as fichas lado a lado. */
function disco(aventura: string, chave: string, lutadores: readonly Lutador[]): Record<string, string> {
  const mapa: MapData = {
    ...createEmptyMap(chave, aventura, 16, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: lutadores.map(({ id, nome, casa, cor }): Token => ({ id: `tok-${id}`, characterId: `p-${id}`, name: nome, x: (casa.coluna + 0.5) * GRADE, y: (casa.linha + 0.5) * GRADE, size: 1, image: null, color: cor })),
  }
  const personagens = lutadores.map(({ id, tipo, nome, atributos, hp, sp, habilidades }) => ({
    id: `p-${id}`,
    tipo,
    nome,
    atributos: { ...ATRIBUTOS, ...atributos },
    recursos: { hp, sp },
    maximos: { hp: Math.max(hp, 300), sp: Math.max(sp, 200) },
    ...(habilidades === undefined ? {} : { abas: { habilidades } }),
  }))
  const cena = { id: `cena_${chave}`, name: aventura, file: 'map.json' }
  const pasta = `C:/appdata/maps/${chave}`
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify({ version: 1, id: `adv_${chave}`, name: aventura, startSceneId: cena.id, scenes: [cena], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

const cartao = (id: string, nome: string, resto: object): object => ({ id, nome, campos: {}, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], ...resto })

/** A peça De pé com o dado sem sorte; as outras peças, como vieram. */
const semSorte = (mecanica: MecanicaV1): MecanicaV1 => ({
  ...mecanica,
  pecas: (mecanica.pecas ?? []).map((peca): PecaDaMecanica => (peca.tipo === 'dePe' ? { ...peca, cadaTurno: { jeito: 'todas', sp: 10, dado: { lados: 4, passa: 1, sobe: 4 } } } : peca)),
})

/**
 * O cartão de um dos dois modelos, com o "Só abre quando" dele; `troca` = o número que a pessoa mexeria no requisito, e
 * `limite` vazio = sem o Overload (que é um só por batalha). Sem os efeitos: o Atordoado tiraria a vez do Chefe, que
 * precisa bater depois.
 */
function doModelo(id: IdDoModeloDaQueda, nome: string, troca: object = {}, limite: MecanicaV1['limite'] = { overload: true }): object {
  const mecanica = guardarMecanica({ ...semSorte(mecanicaDoModeloDaQueda(id, SISTEMA_ONE_PIECE)), efeitos: [], limite })
  const requisitos = (MODELOS_DA_QUEDA.find((modelo) => modelo.id === id)?.requisitos ?? []).map((requisito, i) => ({ id: `r${i}`, ...requisito, ...troca }))
  return cartao(`cart_${id}`, nome, { mecanica, requisitos: { v: 1, usar: { todos: requisitos } } })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

const mesaDo = (mestre: Page) => mestre.getByRole('complementary', { name: 'Mesa da batalha' })
const registroDo = (mestre: Page) => mesaDo(mestre).getByRole('list', { name: /^Registro da batalha/ })
const perguntaNa = (pagina: Page) => pagina.getByRole('list', { name: 'Quem caiu' })

/** O mestre passa a vez (Mesa da batalha) até a de `nome`; passa ao menos uma quando `outra`. */
async function vezDe(mestre: Page, nome: string, outra = false): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  for (let passe = 0; passe < 6; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome) && !(outra && passe === 0)) return
    await mesaDo(mestre).getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** O dado 3D da vez rolando na tela da jogadora, já com o número à vista. */
async function dadoNaTela(jogadora: Page): Promise<void> {
  await expect(jogadora.locator('.dados3d-teste').first()).toBeVisible()
  await jogadora.waitForTimeout(DADO_ASSENTA_MS)
}

type Fotografa = (page: Page, nome: string) => Promise<void>

/** Um quadro por momento, com a tela assentada: `<luta>-<nº>-<nome>.jpg`. */
function fotografa(luta: string, pasta: (arquivo: string) => string): Fotografa {
  let quantas = 0
  return async (page, nome) => {
    quantas += 1
    await page.screenshot({ path: pasta(`${luta}-${String(quantas).padStart(2, '0')}-${nome}.jpg`), type: 'jpeg', quality: 80 })
  }
}

const pastaDosQuadros = (deArtefatos: (arquivo: string) => string) => (arquivo: string): string => {
  const pedida = process.env.QUADROS_DA_JORNADA
  return pedida === undefined ? deArtefatos(arquivo) : `${pedida}/${arquivo}`
}

/** O mestre abre a mesa, a jogadora entra com a ficha dela e a batalha começa, com o registro aberto. */
async function comecar(mestre: Page, mesa: { arquivos: Record<string, string>; aventura: string; codigo: string }, entrar: (rede: RedeDeMentira) => Promise<Page>, quantos: number): Promise<Page> {
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize(MONITOR)
  const jogadora = await entrar(await mestreAbreAMesa(mestre, { ...mesa, guardaAsGravacoes: false }))
  jogadora.setDefaultTimeout(ESPERA)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, HEROINA)
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: new RegExp(`^Iniciar com ${quantos}`) }).click()
  const registro = mesaDo(mestre).getByRole('button', { name: /^Registro/ })
  if ((await registro.getAttribute('aria-expanded')) !== 'true') await registro.click()
  await expect(registroDo(mestre)).toBeVisible()
  return jogadora
}

/** O NPC da vez bate na Heroína; ela não reage, leva o golpe e cai a 0. */
async function bateNaHeroina(mestre: Page, jogadora: Page): Promise<void> {
  await mesaDo(mestre).getByRole('button', { name: new RegExp(`^Lançar .* em ${HEROINA}$`) }).click()
  await jogadora.getByRole('dialog', { name: 'Reação' }).getByRole('button', { name: 'Não reagir' }).click()
  await expect(perguntaNa(jogadora)).toBeVisible()
}

/** Monta a técnica no editor: o modelo, a Transformação junto e o dado da jornada. */
async function montarATecnica(mestre: Page, nome: string, foto: Fotografa): Promise<void> {
  await mesaDo(mestre).getByRole('button', { name: new RegExp(`^${HEROINA} .*: menu da carta$`) }).click()
  await mestre.getByRole('menuitem', { name: /^Abrir a ficha/ }).click()
  const ficha = mestre.getByRole('dialog', { name: HEROINA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('tab', { name: /^Habilidades/ }).click()
  await ficha.getByRole('button', { name: /^\+ Habilidade/ }).click()
  const editor = mestre.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('textbox', { name: 'Nome', exact: true }).fill(nome)
  await editor.getByRole('button', { name: 'Começar de um modelo' }).first().click()
  const modelos = mestre.getByRole('dialog', { name: 'Começar de um modelo' })
  await modelos.getByRole('group', { name: 'Overload que só abre numa hora' }).scrollIntoViewIfNeeded()
  await foto(mestre, 'os-dois-modelos')
  await modelos.getByRole('button', { name: /^Overload na queda/ }).click()
  await editor.getByRole('group', { name: 'Pôr peça' }).getByRole('button', { name: /^Transformação/ }).click()
  const dePe = editor.getByRole('region', { name: 'De pé' })
  await dePe.getByRole('combobox', { name: 'Qual dado a cada turno' }).selectOption({ label: 'd4' })
  await dePe.getByRole('spinbutton', { name: 'A partir de quanto o dado passa a cada turno' }).fill('1')
  await dePe.getByRole('spinbutton', { name: 'Quanto a dificuldade sobe a cada turno' }).fill('4')
  await expect(dePe.getByText('A Transformação desta habilidade liga junto')).toBeVisible()
  await expect(editor.getByText('A duração é a da peça De pé desta habilidade: 3 turnos.')).toHaveCount(1)
  await dePe.scrollIntoViewIfNeeded()
  await foto(mestre, 'a-peca-de-pe')
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()
}

test('a jogadora cai, recarrega no meio da pergunta, ativa, paga SP, joga o dado, falha e cai de verdade', async ({ page: mestre, browser, baseURL }, info) => {
  test.setTimeout(540_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const PIRATA = 'Pirata'
  const TECNICA = 'Última Força'
  const foto = fotografa('1', pastaDosQuadros((arquivo) => info.outputPath(arquivo)))
  const aventura = 'TESTE-CLAUDE Queda'
  // Ela tem 30 de vida e nenhum desvio: o primeiro golpe do Pirata (Força 40) a leva a 0.
  const arquivos = disco(aventura, 'map_queda', [
    { id: 'heroina', tipo: 'jogador', nome: HEROINA, casa: { coluna: 6, linha: 5 }, cor: '#3cff00', hp: 30, sp: 200 },
    { id: 'pirata', tipo: 'npc', nome: PIRATA, casa: { coluna: 7, linha: 5 }, cor: '#ff5533', atributos: { agilidade: 40 }, hp: 2000, sp: 50 },
  ])
  const jogadora = await comecar(mestre, { arquivos, aventura, codigo: 'QUEDA1' }, (rede) => jogadoraEntra(browser, baseURL, rede, { clientId: CLIENTE, nome: BIA, viewport: NOTEBOOK, espera: ESPERA }), 2)
  await montarATecnica(mestre, TECNICA, foto)

  // Com vida, a técnica está fechada: cinza, com o motivo. Com a Transformação junto, ela mora na lista das formas.
  await vezDe(mestre, HEROINA)
  await jogadora.getByRole('list', { name: `Ações de ${HEROINA}` }).getByRole('button', { name: /^Transformação/ }).click()
  await expect(jogadora.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${TECNICA}`) })).toBeDisabled()
  await foto(jogadora, 'fechada-enquanto-tem-vida')

  // O golpe que a leva a 0: a pergunta aparece na hora, na vez do Pirata, com o preço, o dado e os turnos.
  await vezDe(mestre, PIRATA)
  await bateNaHeroina(mestre, jogadora)
  const pergunta = perguntaNa(jogadora)
  await jogadora.waitForTimeout(ASSENTA_MS)
  await foto(jogadora, 'a-pergunta-1366')
  for (const escrito of [`Você caiu. Ativar ${TECNICA}?`, '20 SP', '3 turnos de pé', 'd4']) await confere(pergunta).toContainText(escrito)
  await confere(pergunta.getByRole('button', { name: 'Cair', exact: true })).toBeEnabled()
  await confere(mesaDo(mestre), 'a Mesa diz ao mestre por que ela ainda não caiu').toContainText('Caiu a 0: decidindo se ativa')
  await foto(mestre, 'o-mestre-enquanto-ela-decide')

  // Recarregar no meio: a pergunta mora na mesa do mestre e volta sozinha.
  await mestre.evaluate((clientId) => window.__apEmitirTauri?.('net:peer', { clientId, event: 'disconnected' }), CLIENTE)
  await jogadora.setViewportSize(MONITOR)
  await jogadora.reload()
  await expect(pergunta, 'a pergunta deveria voltar depois de recarregar').toBeVisible({ timeout: 60_000 })
  await jogadora.waitForTimeout(ASSENTA_MS)
  await foto(jogadora, 'a-pergunta-depois-de-recarregar-1920')

  // Ativou: de pé, com o selo e a conta nas duas telas, e a forma ligada junto.
  await pergunta.getByRole('button', { name: `Ativar ${TECNICA}` }).click()
  await confere(pergunta).toHaveCount(0)
  await confere(registroDo(mestre)).toContainText(`${HEROINA} caiu, usa ${TECNICA} e fica 3 turnos de pé`)
  await confere(jogadora.getByText(/De pé/).first()).toBeVisible()
  await jogadora.waitForTimeout(ASSENTA_MS)
  await foto(jogadora, 'de-pe-na-tela-dela')
  await foto(mestre, 'de-pe-na-tela-do-mestre')

  // A vez dela: 10 SP e o dado, que passa.
  await vezDe(mestre, HEROINA)
  await dadoNaTela(jogadora)
  await foto(jogadora, 'o-comeco-da-vez')
  await confere(registroDo(mestre)).toContainText(`${HEROINA} segue de pé (pagou 10 SP; d4`)
  await jogadora.waitForTimeout(ASSENTA_MS)
  await foto(jogadora, 'pagou-e-segue-de-pe')

  // A vez seguinte: 5 num d4 falha, e ela cai de verdade; a forma desliga junto.
  await vezDe(mestre, HEROINA, true)
  await dadoNaTela(jogadora)
  await foto(jogadora, 'o-dado-falha')
  await confere(registroDo(mestre)).toContainText(/não aguentou ficar de pé e caiu.*contra 5: falhou/)
  await jogadora.waitForTimeout(ASSENTA_MS)
  await confere(jogadora.getByRole('list', { name: `Ações de ${HEROINA}` }), 'caída com a vez na mão, ela só encerra').toContainText('Caiu de verdade: agora só dá para encerrar a vez')
  await foto(jogadora, 'caiu-de-verdade')
  await foto(mestre, 'o-registro-do-mestre')
})

test('a conta de derrubados abre a técnica, o mestre responde pelo NPC que caiu, e sem SP o Ativar fica apagado', async ({ page: mestre, browser, baseURL }, info) => {
  test.setTimeout(540_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const CHEFE = 'Chefe'
  const CAPANGAS = ['Capanga A', 'Capanga B']
  const foto = fotografa('2', pastaDosQuadros((arquivo) => info.outputPath(arquivo)))
  const aventura = 'TESTE-CLAUDE Derrubados'
  const soco = cartao('cart_soco', 'Soco', { mecanica: { versao: 1, acao: 'simples', custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], dano: { base: { fixo: 25 } } } })
  const fracos = { agilidade: 2, forca: 5 }
  // 105 de SP: a Fúria custa 100 e sobram 5, menos que os 20 da Segunda Chance (que não é Overload: a Fúria gastaria o dela).
  const arquivos = disco(aventura, 'map_derrubados', [
    { id: 'heroina', tipo: 'jogador', nome: HEROINA, casa: { coluna: 6, linha: 5 }, cor: '#3cff00', atributos: { agilidade: 60 }, hp: 30, sp: 105, habilidades: [soco, doModelo('depoisDeDerrubar', 'Fúria', { n: 2 }), doModelo('segurarAQueda', 'Segunda Chance', {}, {})] },
    { id: 'chefe', tipo: 'npc', nome: CHEFE, casa: { coluna: 7, linha: 5 }, cor: '#ff5533', atributos: { agilidade: 30 }, hp: 100, sp: 100, habilidades: [doModelo('segurarAQueda', 'Teimosia')] },
    { id: 'capanga-a', tipo: 'npc', nome: CAPANGAS[0] ?? '', casa: { coluna: 6, linha: 4 }, cor: '#c0a020', atributos: fracos, hp: 10, sp: 0 },
    { id: 'capanga-b', tipo: 'npc', nome: CAPANGAS[1] ?? '', casa: { coluna: 6, linha: 6 }, cor: '#c0a020', atributos: fracos, hp: 10, sp: 0 },
  ])
  const jogadora = await comecar(mestre, { arquivos, aventura, codigo: 'QUEDA2' }, (rede) => jogadoraEntra(browser, baseURL, rede, { clientId: CLIENTE, nome: BIA, viewport: NOTEBOOK, espera: ESPERA }), 4)

  const abrirHabilidades = async (): Promise<void> => {
    await jogadora.getByRole('list', { name: `Ações de ${HEROINA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  }
  /** Lança a técnica só em `alvo`: marca o dele e desmarca os outros. */
  const lancar = async (tecnica: string, alvo: string): Promise<void> => {
    await jogadora.getByRole('button', { name: new RegExp(`^${tecnica}`) }).first().click()
    const mira = jogadora.locator('form.bt-mira')
    await expect(mira).toBeVisible()
    for (const nome of [CHEFE, ...CAPANGAS]) {
      const caixa = mira.getByRole('checkbox', { name: new RegExp(nome) })
      if ((await caixa.count()) > 0 && (await caixa.isChecked()) !== (nome === alvo)) await caixa.click()
    }
    await mira.getByRole('button', { name: /Enter/ }).click()
  }
  const furia = jogadora.getByRole('button', { name: /^Fúria/ }).first()

  // A conta sobe a cada derrubado: fechada com 0 e com 1, aberta com 2.
  await vezDe(mestre, HEROINA)
  await abrirHabilidades()
  await confere(furia).toBeDisabled()
  await confere(jogadora.getByText(/0 de 2/).first()).toBeVisible()
  await foto(jogadora, 'fechada-0-de-2')
  await lancar('Soco', CAPANGAS[0] ?? '')
  await expect(registroDo(mestre)).toContainText(`${HEROINA} usa Soco em ${CAPANGAS[0]}`)
  await vezDe(mestre, HEROINA, true)
  await abrirHabilidades()
  await confere(jogadora.getByText(/1 de 2/).first()).toBeVisible()
  await foto(jogadora, 'fechada-1-de-2')
  await lancar('Soco', CAPANGAS[1] ?? '')
  await expect(registroDo(mestre)).toContainText(`${HEROINA} usa Soco em ${CAPANGAS[1]}`)
  await vezDe(mestre, HEROINA, true)
  await abrirHabilidades()
  await confere(furia).toBeEnabled()
  await foto(jogadora, 'aberta-com-2')

  // A Fúria derruba o Chefe, que também tem a peça: quem responde é o mestre, no meio do mapa dele.
  await lancar('Fúria', CHEFE)
  const doChefe = perguntaNa(mestre).filter({ hasText: `${CHEFE} caiu. Ativar Teimosia?` })
  await expect(doChefe).toBeVisible()
  await confere(perguntaNa(jogadora), 'a pergunta do NPC é só do mestre').toHaveCount(0)
  await mestre.waitForTimeout(ASSENTA_MS)
  await foto(mestre, 'o-npc-caiu-e-o-mestre-responde')
  await mestre.setViewportSize(NOTEBOOK)
  await mestre.waitForTimeout(600)
  await foto(mestre, 'o-npc-caiu-1366')
  await mestre.setViewportSize(MONITOR)
  await doChefe.getByRole('button', { name: 'Ativar Teimosia' }).click()
  await confere(doChefe).toHaveCount(0)
  await confere(registroDo(mestre)).toContainText(`${CHEFE} caiu, usa Teimosia e fica 3 turnos de pé`)
  await mestre.waitForTimeout(ASSENTA_MS)
  await foto(mestre, 'o-npc-de-pe')

  // O Chefe de pé derruba a Heroína: com 5 de SP, o Ativar fica apagado e diz quanto falta. Ela cai.
  await vezDe(mestre, CHEFE)
  await expect(registroDo(mestre)).toContainText(`${CHEFE} segue de pé`)
  await bateNaHeroina(mestre, jogadora)
  await jogadora.waitForTimeout(ASSENTA_MS)
  await foto(jogadora, 'sem-sp-1366')
  await confere(perguntaNa(jogadora).getByRole('button', { name: 'Ativar Segunda Chance' })).toBeDisabled()
  await confere(perguntaNa(jogadora)).toContainText(/SP insuficiente/)
  await perguntaNa(jogadora).getByRole('button', { name: 'Cair', exact: true }).click()
  await confere(perguntaNa(jogadora)).toHaveCount(0)
  await confere(registroDo(mestre)).toContainText(new RegExp(`${HEROINA} caiu`))
})
