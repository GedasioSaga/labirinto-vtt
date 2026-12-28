/**
 * "GUARDAR NO PRELÚDIO", do clique ao fio: o boneco inventado na hora ganha página, e nenhuma jogadora recebe nada além do
 * que já lia. Uma isca no nome, uma na imagem e o id da página são procurados em toda mensagem que sai; Ana e Caio estão ao
 * lado do boneco, Bia longe. O disco é de mentira e os dados, inventados (repositório público).
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { mudancasDoNomeERetrato } from '../../lib/preparo/mostrarOVerbete'
import { revelacoesPorAlvo } from '../../lib/preparo/revelado'
import type { Campanha, Revelado, TextoRico, Verbete } from '../../lib/preparo/tipos'
import { novoPersonagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { createHostSession } from '../../net/hostSession'
import type { Token } from '../../types/map'

vi.setConfig({ testTimeout: 30_000 })

const disco = vi.hoisted(() => ({ campanhas: '[]', verbetes: new Map<string, string>(), revelados: new Map<string, string>() }))
const MIDIA = `midia/${'c'.repeat(64)}.png`
const lido = (guardado: string | undefined) => (guardado === undefined ? { estado: 'novo' } : { estado: 'ok', valor: JSON.parse(guardado), aviso: null })
vi.mock('../../lib/preparo/disco', async (original) => ({
  ...(await original<typeof import('../../lib/preparo/disco')>()),
  lerIndiceDoPreparo: async () => lido(`{"formato":1,"campanhas":${disco.campanhas}}`),
  listarNoPreparo: async () => [...disco.verbetes.keys()],
  lerVerbete: async (id: string) => lido(disco.verbetes.get(id)),
  gravarVerbete: async (verbete: Verbete) => void disco.verbetes.set(verbete.id, JSON.stringify(verbete)),
  lerRevelado: async (campanhaId: string) => lido(disco.revelados.get(campanhaId)),
  gravarRevelado: async (campanhaId: string, revelado: Revelado) => void disco.revelados.set(campanhaId, JSON.stringify(revelado)),
  lerTempo: async () => ({ estado: 'novo' }),
}))
vi.mock('../../lib/preparo/ligacoes', async (original) => ({ ...(await original<typeof import('../../lib/preparo/ligacoes')>()), lerLigacoes: async () => ({ estado: 'novo' }) }))
vi.mock('../../lib/preparo/imagemDoRetrato', () => ({ prepararRetrato: async (blob: Blob) => ({ ok: true, bytes: new Uint8Array(await blob.arrayBuffer()), extensao: 'png' }) }))
vi.mock('../../lib/preparo/quadros', async (original) => ({ ...(await original<typeof import('../../lib/preparo/quadros')>()), gravarMidiaDoQuadro: async () => MIDIA }))
vi.mock('@tauri-apps/plugin-fs', async (original) => ({ ...(await original<typeof import('@tauri-apps/plugin-fs')>()), readFile: async () => new Uint8Array([1, 2, 3]) }))
vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null), urlDaMidia: () => null }))

const { usePreludio } = await import('../estado/preludio')
const { useMapStore } = await import('../../stores/mapStore')
const { useAdventureStore } = await import('../../stores/adventureStore')
const { usePreludioNaMesa } = await import('../../stores/preludioNaMesaStore')
const { contarMapaNaTela } = await import('./mapaNaTela')
const { guardarNoPreludio } = await import('./guardarNoPreludio')

const NOME = 'ISCA Estivador'
const A_ILHA: Campanha = { id: 'camp', nome: 'A Ilha', pastaId: 'pasta-ilha' }
const boneco = (id: string, x: number, y: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...resto })
const npc = () => useMapStore.getState().map.tokens.find(({ id }) => id === 'npc')

/** O mapa aberto com o NPC inventado na hora, e a sala por abrir. */
async function mesaCom(partes: Partial<Token>, campanhas: readonly Campanha[] = [A_ILHA]) {
  disco.campanhas = JSON.stringify(campanhas)
  disco.verbetes.clear()
  disco.revelados.clear()
  const personagens = [{ ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Ficha do estivador'), id: 'pers-npc' }]
  const tokens = [boneco('ana', 225, 225), boneco('caio', 225, 325), boneco('bia', 925, 925), boneco('npc', 325, 275, { name: NOME, characterId: 'pers-npc', image: 'C:/appdata/maps/m/npc.png', ...partes })]
  await useAdventureStore.getState().open({ path: '', map: { ...createEmptyMap('m', 'M', 20, 20, 50), tokens }, adventure: null, adventureDir: null, activeSceneId: null, scenes: [], changedSceneIds: [], adventureChanged: false, legacySources: [] })
  useAdventureStore.setState({ pasta: { chave: 'ilha', pastaId: 'pasta-ilha', nome: 'Ilha', proprio: false, sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens } })
  await usePreludio.getState().carregar()

  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map: useMapStore.getState().map }, background: [] })
  /** Uma sala nova: as três entram, e `ouvir` diz o que cada uma recebe desde a última vez, a entrada incluída. */
  const abrirASala = () => {
    let n = 0
    const sala = createHostSession({ code: 'PR12AB', visionRadius: 200, now: () => (n += 5000), randomId: () => `id-${(n += 1)}`, getPreludio: () => usePreludioNaMesa.getState().mesa })
    let saiu = ['ana', 'caio', 'bia'].flatMap((nome) => {
      const { outbound } = sala.joinWithAccount(`c-${nome}`, { code: 'PR12AB', conta: { id: `conta-${nome}`, nome } }, mundo())
      const welcome = outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      sala.assignToken(welcome.playerId, nome)
      return outbound
    })
    return () => {
      saiu = [...saiu, ...sala.broadcast(mundo()).outbound]
      const de = (nome: string) => {
        const msgs = saiu.filter(({ clientId }) => clientId === `c-${nome}`).map(({ msg }) => msg)
        const mapa = msgs.flatMap((msg) => (msg.type === 'snapshot' ? [msg.map] : [])).at(-1)
        return { doNpc: mapa?.tokens.find(({ id }) => id === 'npc')?.name, cartoes: msgs.filter(({ type }) => type === 'cenario.ler' || type === 'verbetes.revelados'), texto: JSON.stringify(msgs) }
      }
      const cada = { ana: de('ana'), caio: de('caio'), bia: de('bia') }
      saiu = []
      return cada
    }
  }
  return abrirASala
}

async function guardar() {
  const guardado = await guardarNoPreludio('npc')
  if (!guardado.ok) throw new Error(guardado.motivo)
  const pagina = () => usePreludio.getState().verbetes.get(guardado.verbeteId)
  return { ...guardado, pagina }
}

beforeEach(() => {
  contarMapaNaTela(true, 'C:/appdata/maps/m/map.json')
  usePreludio.setState({ carga: { t: 'fechada' } })
})

it('guardar não muda nada para ninguém na mesa, com cada "Nome para os jogadores" e sem campanha', async () => {
  const semPasta = [{ id: 'camp', nome: 'A Ilha' }, { id: 'camp-2', nome: 'Outra' }]
  const casos = [
    { partes: {}, campanhas: [A_ILHA], leem: NOME, elo: 'nomeDoVerbete' },
    { partes: { publicName: 'Homem do cais' }, campanhas: [A_ILHA], leem: 'Homem do cais', elo: 'paginaDoPreludio' },
    { partes: { publicName: null }, campanhas: [A_ILHA], leem: '', elo: 'paginaDoPreludio' },
    { partes: {}, campanhas: semPasta, leem: NOME, elo: 'paginaDoPreludio' },
  ] as const
  for (const { partes, campanhas, leem, elo } of casos) {
    const abrirASala = await mesaCom(partes, campanhas)
    const ouvir = abrirASala()
    const antes = ouvir()
    expect([antes.ana.doNpc, antes.caio.doNpc, antes.bia.doNpc]).toEqual([leem, leem, undefined])

    const { verbeteId, pagina } = await guardar()
    expect(npc()?.[elo]).toBe(verbeteId)
    expect(pagina()).toMatchObject({ titulo: NOME, formas: [{ retrato: MIDIA }], liga: { fichas: [{ pastaId: 'pasta-ilha', personagemId: 'pers-npc' }] }, campanhas: campanhas.length === 1 ? ['camp'] : [] })

    // Quem já estava na sala não recebe cartão nenhum; quem entra agora recebe, letra por letra, o mesmo de antes.
    const depois = ouvir()
    const quemEntra = abrirASala()()
    for (const quem of ['ana', 'caio', 'bia'] as const) {
      expect(depois[quem].cartoes).toEqual([])
      expect(quemEntra[quem].texto).toBe(antes[quem].texto)
      expect(depois[quem].texto + quemEntra[quem].texto).not.toMatch(new RegExp(`${verbeteId}|midia/`))
    }
    expect(depois.bia.texto + quemEntra.bia.texto).not.toMatch(/ISCA|Homem do cais/)
  }
})

it('mostrar a página só a uma não tira o nome do boneco das outras; e o Desfazer nunca apaga o que o mestre fez', async () => {
  let abrirASala = await mesaCom({})
  const antes = abrirASala()()
  const intocada = await guardar()
  expect((await intocada.desfazer()).frase).toContain('Lixeira')
  expect(intocada.pagina()?.lixeira).toBeDefined()
  expect(npc()).not.toHaveProperty('nomeDoVerbete')
  expect(abrirASala()()).toEqual(antes)

  // Com texto escrito nela, a página fica viva, e só o boneco se solta.
  await mesaCom({ publicName: null })
  const escrita = await guardar()
  const texto: TextoRico = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Deve dinheiro ao capitão.' }] }] }
  usePreludio.getState().mudarVerbete(escrita.verbeteId, (verbete) => ({ ...verbete, formas: verbete.formas.map((forma) => ({ ...forma, secoes: forma.secoes.map((secao) => ({ ...secao, texto })) })) }))
  expect((await escrita.desfazer()).frase).toContain('continua em Personagens')
  expect(escrita.pagina()?.lixeira).toBeUndefined()
  expect(disco.verbetes.get(escrita.verbeteId)).toContain('Deve dinheiro ao capitão.')
  expect(npc()).not.toHaveProperty('paginaDoPreludio')

  // "Mostrar nome e retrato" só à Ana: o cartão é dela, e o Caio continua lendo o nome no boneco.
  abrirASala = await mesaCom({})
  const mostrada = await guardar()
  const ouvir = abrirASala()
  ouvir()
  const verbete = mostrada.pagina()
  if (verbete === undefined) throw new Error('a página não nasceu')
  await usePreludio.getState().revelar('camp', mudancasDoNomeERetrato(verbete, {}, revelacoesPorAlvo(usePreludio.getState().revelados.get('camp')?.revelado ?? null), ['conta-ana']))
  const { ana, caio, bia } = ouvir()
  expect(ana.cartoes).not.toEqual([])
  expect([caio.cartoes, bia.cartoes]).toEqual([[], []])
  expect(bia.texto).not.toContain('ISCA')
  const quemEntra = abrirASala()()
  expect([quemEntra.ana.doNpc, quemEntra.caio.doNpc, quemEntra.bia.doNpc]).toEqual([NOME, NOME, undefined])
  await mostrada.desfazer()
  expect(mostrada.pagina()?.lixeira).toBeUndefined()
})
