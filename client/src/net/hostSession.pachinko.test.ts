import { beforeEach, describe, expect, it, vi } from 'vitest'
import { idNoAcervoDoVerbete } from '../regras/idDoVerbeteNoAcervo'
import { criarSorteio } from '../lib/jogosDeMesa/sorteio'
import { cassinoDaPeca } from '../minigames/cassino/tipos'
import { contaDaFicha, quintosDaConta } from '../regras/cassino/fichas'
import { comecarTrecho, conferencia, PARADAS, passosDoTrecho, portaoAberto, SUSPENSE, umPasso, vazia, type EstadoDaMaquina, type EventoDaMaquina } from '../regras/cassino/pachinko/maquina'
import type { OpcoesDoPachinko } from '../regras/cassino/pachinko/opcoes'
import type { MapData, Prop, Token } from '../types/map'
import type { HostResult } from './hostSession'
import { parsePachinkoHostMessage } from './protocoloDoPachinko'

/**
 * O PACHINKO, da força ao mapa do mestre (`docs/planos/cassino-2026-12-26.md`, K4), com a store de verdade e o relógio na mão do
 * teste. A `pagina` só sabe o que veio pelo fio: roda a mesma física e tem de chegar à mesma soma em cada trecho.
 */
vi.mock('../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { applyItemsInScene, useAdventureStore } = await import('../stores/adventureStore')
const { useMapStore } = await import('../stores/mapStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { novoDesafio } = await import('../lib/desafios')
const { createHostSession } = await import('./hostSession')

const SALDO = 1_000
const SALDO_DA_BIA = 424_242
const APOSTA = 10
const RITMO_MS = 600
const PREMIO_SECRETO = 'Coroa do Rei Afogado'
/** O verbete é oculto: ela recebe o item sem o nome de verdade, que nunca sai no fio. */
const PREMIO_NA_MOCHILA = 'Item desconhecido'
const PREMIO_ID = idNoAcervoDoVerbete('v-coroa')

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 225, size: 1, image: null })
const objeto = (id: string, x: number, mobilia: Prop['mobilia']): Prop => ({ id, src: '', x, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia })

function salao(pachinko?: OpcoesDoPachinko): MapData {
  return {
    ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
    tokens: [ficha('ana', 225), ficha('bia', 275)],
    props: [objeto('maquina', 225, 'maquinaDePachinko'), objeto('painel', 275, 'painelDeKeno')],
    desafios: [
      { ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'maquina' }), minigame: { ...cassinoDaPeca('pachinko'), nivel: 'impiedoso', apostaMinima: APOSTA, premioItemId: PREMIO_ID, ...(pachinko === undefined ? {} : { pachinko }) } },
      { ...novoDesafio('d2', 'cassino', { tipo: 'objeto', propId: 'painel' }), minigame: cassinoDaPeca('keno') },
    ],
    cassino: { contas: [{ de: 'ana', nome: 'ana', mentira: SALDO }, { de: 'bia', nome: 'bia', mentira: SALDO_DA_BIA }] },
  }
}

function sala(mapa: MapData) {
  useMapStore.getState().loadMap(mapa)
  let ids = 0
  let relogio = 1_000_000
  let naBatalha = false
  let mapaRecusa = false
  const semente = criarSorteio(2812)
  let dado = semente
  const fio: { para: string; texto: string }[] = []
  const s = createHostSession({
    code: 'PR12AB', visionRadius: 900, now: () => relogio, randomId: () => `id-${(ids += 1)}`, sorteioDoCassino: () => dado(), getBatalha: () => naBatalha,
    pecaDoAcervo: () => ({ nome: PREMIO_SECRETO }),
  })
  const mundo = () => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] })
  const vale = (r: HostResult) => {
    const gravou = r.applyItems === undefined || (!mapaRecusa && applyItemsInScene(r.applyItems))
    const outbound = gravou ? r.outbound : (r.seNaoGravar?.() ?? [])
    fio.push(...outbound.map(({ clientId, msg }) => ({ para: clientId, texto: JSON.stringify(msg) })))
    return outbound.map(({ clientId, msg }) => ({ para: clientId, msg }))
  }
  type Saida = ReturnType<typeof vale>[number]
  /** Como o relógio da ponte (`minijogosNaPonte.ts`): acorda na hora que a sessão pede, até passar `ms`. */
  const corre = (ms: number): Saida[] => {
    const fim = relogio + ms
    const saidas: Saida[] = []
    for (let passos = 0; ; passos++) {
      expect(passos, 'o relógio não pode rodar em falso').toBeLessThan(100)
      const espera = s.esperaDoPachinko()
      if (espera === null || relogio + espera > fim) break
      relogio += espera
      saidas.push(...vale(s.passoDoPachinko(mundo())))
    }
    relogio = fim
    return saidas
  }
  const manda = (conexao: string, msg: Record<string, unknown>) => vale(s.handleMessage(conexao, JSON.stringify(msg), mundo()))
  const entra = (quem: string, conexao = quem) => {
    const saidas = vale(s.joinWithAccount(conexao, { code: 'PR12AB', conta: { id: `conta-${quem}`, nome: quem } }, mundo()))
    const [welcome] = saidas
    if (welcome?.msg.type !== 'welcome') throw new Error('esperava welcome')
    vale(s.assignToken(welcome.msg.playerId, quem))
    return saidas
  }

  /** O navegador dela: o estado é só o que as mensagens deram. */
  const pagina = (quem: string) => {
    let [estado, sessao, conexao, vez]: [EstadoDaMaquina | null, string, string, number] = [null, '', quem, 0]
    const eventos: EventoDaMaquina[] = []
    const ouve = (saidas: readonly Saida[]): Saida[] => {
      const minhas = saidas.filter(({ para }) => para === conexao)
      for (const { msg: crua } of minhas) {
        if (crua.type === 'cassino.maquina') sessao = crua.sessao
        const msg = parsePachinkoHostMessage(JSON.parse(JSON.stringify(crua)))
        if (msg?.type === 'pachinko.mesa') estado = msg.estado
        if (msg?.type !== 'pachinko.trecho' || estado === null || msg.n !== estado.n + 1) continue
        const numeros = [...msg.numeros]
        const sorte = comecarTrecho(estado, msg, (evento) => eventos.push(evento))
        for (let passo = passosDoTrecho(estado.regras); passo > 0; passo--) umPasso(estado, sorte, () => numeros.shift() ?? -1, (evento) => eventos.push(evento), msg.festaEspera === true)
        expect(numeros, 'nenhum número antes da hora dele').toEqual([])
        expect(conferencia(estado), `trecho ${msg.n}`).toBe(msg.soma)
      }
      return minhas
    }
    const mesa = (): EstadoDaMaquina => {
      if (estado === null) throw new Error('sem foto da mesa')
      return estado
    }
    const pede = (forca: number | null, { n = mesa().n + 1, valor = APOSTA } = {}) => ouve(manda(conexao, { type: 'pachinko.andar', sessao, pinId: 'd1', tokenId: quem, n, forca, valor }))
    return {
      eventos, mesa, pede, ouve,
      abre: () => ouve(manda(conexao, { type: 'cassino.pedir', pinId: 'd1' })),
      sai: () => ouve(manda(conexao, { type: 'cassino.sair', sessao })),
      /** Aceita o convite (`voltar`), ou pega outra pilha (`pilha`). */
      gesto: (qual: 'voltar' | 'pilha') => ouve(manda(conexao, { type: `cassino.${qual}`, sessao, vez: (vez += 1), pinId: 'd1', tokenId: quem })),
      volta: (outra: string) => {
        conexao = outra
        return ouve(entra(quem, outra))
      },
      /** Lança `bolas`, uma por trecho, no ritmo da máquina; `ate` para antes. */
      joga: (bolas: number, forca: number | null = 52, ate: () => boolean = () => false) => {
        for (let i = 0; i < bolas && !ate(); i++) {
          pede(forca)
          ouve(corre(RITMO_MS))
        }
      },
      acaba: () => {
        for (let i = 0; i < 400 && !vazia(mesa()); i++) {
          pede(null)
          ouve(corre(RITMO_MS))
        }
        ouve(corre(2_000))
      },
    }
  }
  for (const { id } of mapa.tokens) entra(id)
  vale(s.broadcast(mundo()))
  return {
    s, fio, corre, manda, pagina,
    recusaDe: (saidas: readonly Saida[]) => saidas.flatMap(({ msg }) => (msg.type === 'cassino.recusado' ? [msg.motivo] : [])).at(-1),
    difunde: () => vale(s.broadcast(mundo())),
    cai: (conexao: string) => vale(s.disconnect(conexao)),
    batalha: (vale_: boolean) => (naBatalha = vale_),
    pausar: (pausada: boolean) => vale(s.setScenePaused('s', pausada, mundo())),
    /** "Chamar", no painel do mestre. */
    chamar: () => vale(s.chamarParaOCassino('d1', mundo())),
    recusarNoMapa: (recusa: boolean) => (mapaRecusa = recusa),
    /** O próximo giro sai 777, com qualquer nível. */
    sorteGrande: (ligada: boolean) => (dado = ligada ? () => 0 : semente),
  }
}

const cassino = () => useMapStore.getState().map.cassino
const contaDe = (de: string) => contaDaFicha(cassino(), { id: de, characterId: null, name: de })
const quintosDe = (de: string): number => quintosDaConta(cassino(), contaDe(de))
/** O mestre mexe nas fichas de alguém no meio do jogo. */
const darFichas = (de: string, para: (fichas: number) => number) =>
  useMapStore.setState(({ map }) => ({ map: { ...map, cassino: { ...map.cassino, contas: map.cassino?.contas?.map((conta) => (conta.de === de ? { ...conta, mentira: para(conta.mentira ?? 0) } : conta)) } } }))
/** O mestre muda os números da máquina, ou a apaga do mapa (`null`), com ela jogando. */
const mexerNaMaquina = (pachinko: OpcoesDoPachinko | null) =>
  useMapStore.setState(({ map }) => ({
    map: {
      ...map,
      props: map.props.filter(({ id }) => pachinko !== null || id !== 'maquina'),
      desafios: map.desafios?.flatMap((desafio) => (desafio.id !== 'd1' || desafio.minigame?.jogo !== 'cassino' ? [desafio] : pachinko === null ? [] : [{ ...desafio, minigame: { ...desafio.minigame, pachinko } }])),
    },
  }))
const mochilaDe = (id: string) => (useMapStore.getState().map.tokens.find((token) => token.id === id)?.mochila ?? []).map(({ nome }) => nome)

beforeEach(() => useAdventureStore.getState().reset())

describe('o pachinko no fio e no mapa', () => {
  it('em 200 bolas, a página e o mestre chegam ao mesmo lugar em cada trecho, e o mapa fica com as fichas que ela vê', () => {
    const m = sala(salao())
    const ana = m.pagina('ana')
    ana.abre()
    expect(ana.mesa()).toMatchObject({ n: 0, quintos: SALDO * 5, bolas: [] })
    expect(m.s.esperaDoPachinko(), 'parada, nada corre').toBeNull()
    ana.joga(200)
    expect(ana.mesa().n).toBe(200)
    ana.acaba()

    const contar = (tipo: EventoDaMaquina['tipo']) => ana.eventos.filter((evento) => evento.tipo === tipo).length
    const ganhou = ana.eventos.reduce((soma, evento) => (evento.tipo === 'entrou' ? soma + evento.ganhou : soma), 0)
    expect(contar('soltou')).toBe(200)
    expect(contar('girou'), 'a boca do meio girou os números').toBeGreaterThan(10)
    expect(ana.mesa().quintos).toBe(SALDO * 5 - 200 * APOSTA + ganhou)
    expect([quintosDe('ana'), quintosDe('bia')]).toEqual([ana.mesa().quintos, SALDO_DA_BIA * 5])
    expect(m.difunde().filter(({ msg }) => msg.type === 'cassino.conta' || msg.type === 'pachinko.mesa'), 'nada a dizer de novo').toEqual([])
    const antes = quintosDe('ana')
    useMapStore.getState().undo()
    expect(quintosDe('ana'), 'Ctrl+Z do mestre').toBe(antes)

    const fio = m.fio.map(({ texto }) => texto).join('\n')
    for (const segredo of [PREMIO_SECRETO, 'impiedoso', String(SALDO_DA_BIA), 'sorteado', 'chance']) expect(fio.includes(segredo), segredo).toBe(false)
    expect(m.fio.some(({ para, texto }) => para === 'bia' && texto.includes('pachinko.')), 'Bia não ouve a máquina de Ana').toBe(false)
  })

  it('pressa, número pulado, pedido repetido, força de mentira e aposta trocada com bola no ar não rendem nada', () => {
    const m = sala(salao())
    const ana = m.pagina('ana')
    ana.abre()
    const [primeiro] = ana.pede(40)
    const depois = ana.mesa().quintos
    expect(ana.pede(90, { n: 1 }).map(({ msg }) => msg), 'repetido: a mesma resposta, sem cobrar').toEqual([primeiro.msg])
    expect(ana.mesa().quintos).toBe(depois)
    expect(ana.pede(40, { n: 9 }).map(({ msg }) => msg.type), 'pulado: só a foto').toEqual(['pachinko.mesa'])
    expect(m.manda('ana', { type: 'pachinko.andar', sessao: 'x', pinId: 'd1', tokenId: 'ana', n: 2, forca: 999, valor: APOSTA })[0]?.msg).toMatchObject({ type: 'error', reason: 'invalid_message' })
    const trocada = ana.pede(40, { valor: APOSTA * 10 })[0]?.msg
    expect(trocada, 'com bola no ar vale a aposta com que ela saiu').toMatchObject({ type: 'pachinko.trecho', valor: APOSTA })
    for (let i = 0; i < 20; i++) ana.pede(40)
    expect(ana.mesa().n, 'só três trechos à frente do relógio').toBeLessThanOrEqual(5)
    ana.acaba()
    expect(m.recusaDe(ana.pede(40, { valor: 7 })), 'aposta que a máquina não tem').toBe('aposta')
    expect(quintosDe('ana')).toBe(ana.mesa().quintos)
  })

  it('quem cai acha a máquina como deixou; quem sai com bola no ar tem a conta feita pelo mestre; a mesa reaberta volta com o mapa', () => {
    const m = sala(salao())
    const ana = m.pagina('ana')
    ana.abre()
    ana.joga(12)
    const [congelada, noAr] = [conferencia(ana.mesa()), ana.mesa().bolas.length]
    expect(noAr).toBeGreaterThan(0)
    m.cai('ana')
    m.corre(60_000)
    expect(quintosDe('ana'), 'a bola no ar não foi cobrada nem paga').toBe(ana.mesa().quintos + noAr * APOSTA)
    ana.volta('ana-2')
    expect(conferencia(ana.mesa())).toBe(congelada)
    ana.joga(8)

    const quando = ana.mesa()
    const [pior, melhor] = [quando.quintos, quando.quintos + quando.bolas.length * APOSTA * 7]
    ana.sai()
    expect(m.recusaDe(m.manda('ana-2', { type: 'cassino.pedir', pinId: 'd2' })), 'as fichas ainda correm').toBe('rodada')
    m.corre(10)
    expect(quintosDe('ana')).toBeGreaterThanOrEqual(pior)
    expect(quintosDe('ana')).toBeLessThanOrEqual(melhor)
    expect(m.recusaDe(m.manda('ana-2', { type: 'cassino.pedir', pinId: 'd2' })), 'livres outra vez').toBeUndefined()

    const outra = sala(structuredClone(useMapStore.getState().map))
    const reaberta = outra.pagina('ana')
    reaberta.ouve(outra.manda('ana', { type: 'pachinko.andar', sessao: 'de-antes', pinId: 'd1', tokenId: 'ana', n: 77, forca: 50, valor: APOSTA }))
    expect(reaberta.mesa()).toMatchObject({ n: 0, bolas: [], quintos: quintosDe('ana') })
    reaberta.joga(5)
    expect(reaberta.mesa().n, 'e joga de novo').toBe(5)
  })

  it('o 777 só aparece número por número; a festa e o prêmio ficam no mapa, e ela volta à festa de onde parou', () => {
    const m = sala(salao())
    const ana = m.pagina('ana')
    ana.abre()
    m.sorteGrande(true)
    ana.joga(120, 52, () => ana.mesa().giro?.numeros.length === 2)
    expect(ana.mesa().giro?.numeros, 'dois parados, e o terceiro ainda gira').toEqual([7, 7])
    const ultimoTrecho = m.fio.filter(({ texto }) => texto.includes('pachinko.trecho')).at(-1)
    const foto = m.manda('ana', { type: 'pachinko.andar', sessao: JSON.parse(ultimoTrecho?.texto ?? '{}').sessao, pinId: 'd1', tokenId: 'ana', n: 1, forca: null, valor: APOSTA })
    expect(foto.map(({ msg }) => (msg.type === 'pachinko.mesa' ? msg.estado.giro?.numeros : [])), 'nem na foto').toEqual([[7, 7]])
    expect([mochilaDe('ana'), contaDe('ana').pachinko?.mentira?.festa], 'o mapa do mestre também não conta').toEqual([[], undefined])

    // Falta um trecho para o terceiro 7, e a gravação de rotina vence logo depois dele: ela espera a festa aparecer na tela.
    ana.ouve(m.corre(7_000))
    ana.joga(20, 52, () => (ana.mesa().giro?.passo ?? 0) + passosDoTrecho(ana.mesa().regras) >= PARADAS[2] + SUSPENSE)
    const rotina = m.s.esperaDoPachinko() ?? 0
    expect(rotina, 'há bola por gravar').toBeGreaterThan(100)
    m.corre(rotina - 100)
    ana.pede(null)
    expect(ana.mesa().festa, 'o terceiro 7').not.toBeNull()
    ana.ouve(m.corre(1_400))
    expect([mochilaDe('ana'), contaDe('ana').pachinko?.mentira?.festa], 'a tela dela pode ainda não ter mostrado').toEqual([[], undefined])
    m.recusarNoMapa(true)
    ana.ouve(m.corre(200))
    expect(mochilaDe('ana'), 'o mapa não aceitou').toEqual([])
    m.recusarNoMapa(false)
    ana.ouve(m.corre(7_000))
    expect(mochilaDe('ana'), 'uma vez só').toEqual([PREMIO_NA_MOCHILA])
    expect(contaDe('ana').pachinko?.mentira?.festa).toMatchObject({ tipo: 'grande', aberturas: 6, valor: APOSTA })

    m.sorteGrande(false)
    ana.joga(12)
    const [saiuCom, festa] = [ana.mesa().quintos, ana.mesa().festa]
    expect(ana.eventos.some((evento) => evento.tipo === 'entrou' && evento.boca === 'portao'), 'o portão paga').toBe(true)
    ana.sai()
    m.corre(3_000)
    expect(quintosDe('ana')).toBeGreaterThanOrEqual(saiuCom)
    ana.abre()
    expect(ana.mesa()).toMatchObject({ n: 0, quintos: quintosDe('ana'), valor: APOSTA })
    expect(ana.mesa().festa?.aberturas).toBeLessThanOrEqual(festa?.aberturas ?? 0)
    ana.joga(400, 52, () => ana.mesa().festa === null)
    ana.acaba()
    expect(contaDe('ana').pachinko?.mentira?.festa, 'a festa acabou').toBeUndefined()
    expect([quintosDe('ana'), mochilaDe('ana')]).toEqual([ana.mesa().quintos, [PREMIO_NA_MOCHILA]])
  })

  it('a festa que volta é a mesma: quantas vezes o portão ia abrir, o que já rendeu e a conta inteira no fim, mesmo com o mestre mudando o número no meio', () => {
    const m = sala(salao({ aberturas: 12 }))
    const ana = m.pagina('ana')
    ana.abre()
    m.sorteGrande(true)
    ana.joga(140, 52, () => ana.mesa().festa !== null)
    m.sorteGrande(false)
    ana.joga(300, 52, () => (ana.mesa().festa?.aberturas ?? 0) <= 9)
    ana.joga(40, null, () => ana.mesa().bolas.length === 0)
    const antes = structuredClone(ana.mesa().festa)
    expect([antes?.tipo, antes?.aberturas, (antes?.ganhou ?? 0) > 0]).toEqual(['grande', 9, true])
    ana.sai()
    m.corre(3_000)
    mexerNaMaquina({ aberturas: 6 })

    ana.abre()
    expect([ana.mesa().regras.aberturas, ana.mesa().festa]).toEqual([6, expect.objectContaining({ de: 12, aberturas: 9, ganhou: antes?.ganhou })])
    expect(m.s.esperaDoPachinko(), 'só voltar não grava nada').toBeNull()
    ana.joga(900, 52, () => ana.mesa().festa === null)
    ana.acaba()
    const noPortao = ana.eventos.reduce((soma, evento) => (evento.tipo === 'entrou' && evento.boca === 'portao' ? soma + evento.ganhou : soma), 0)
    expect(ana.eventos.find(({ tipo }) => tipo === 'fim'), 'a soma do fim conta desde o começo').toEqual({ tipo: 'fim', festa: 'grande', ganhou: noPortao })
    expect(quintosDe('ana')).toBe(ana.mesa().quintos)

    // A festa que uma versão antiga guardou não diz de quantas era: conta do que falta, e abrir a máquina não a regrava.
    const festa = { tipo: 'curta', aberturas: 4, entraram: 2, valor: APOSTA } as const
    const antiga = sala({ ...salao(), cassino: { contas: [{ de: 'ana', nome: 'ana', mentira: SALDO, pachinko: { mentira: { festa } } }] } })
    const deAntes = antiga.pagina('ana')
    deAntes.abre()
    expect([deAntes.mesa().festa, antiga.s.esperaDoPachinko()]).toEqual([expect.objectContaining({ ...festa, de: 4, ganhou: 0 }), null])
  })

  it('a festa espera por quem não pode lançar: na pausa, sem fichas para uma bola, e com o convite do mestre ainda na tela', () => {
    const m = sala(salao())
    const ana = m.pagina('ana')
    ana.abre()
    m.sorteGrande(true)
    ana.joga(140, 52, () => ana.mesa().festa !== null)
    m.sorteGrande(false)
    ana.joga(60, 52, () => portaoAberto(ana.mesa()) && ana.mesa().reservas > 0 && ana.mesa().bolas.length > 2)
    const festa = () => structuredClone(ana.mesa().festa)

    m.pausar(true)
    expect(m.recusaDe(ana.pede(52)), 'na pausa ela não lança').toBe('pausa')
    const [naPausa, noAr] = [festa(), ana.mesa().bolas.length]
    expect(noAr).toBeGreaterThan(2)
    ana.joga(200, null)
    expect(ana.mesa().bolas, 'o que estava no ar acabou de cair').toEqual([])
    expect(festa(), 'dois minutos de pausa não gastam o portão').toMatchObject({ aberturas: naPausa?.aberturas, passo: naPausa?.passo })
    expect(m.recusaDe(ana.pede(null)), 'só com a festa na mesa, nada anda').toBe('pausa')
    m.pausar(false)
    ana.joga(2)
    expect(festa()?.passo, 'voltou a lançar: o portão corre').toBeGreaterThan(naPausa?.passo ?? Infinity)

    m.batalha(true)
    ana.joga(40, null, () => ana.mesa().bolas.length === 0)
    m.batalha(false)
    ana.ouve(m.corre(7_000))
    darFichas('ana', () => 0)
    ana.ouve(m.difunde())
    expect(ana.mesa().quintos, 'nem uma bola').toBeLessThan(APOSTA)
    const [semNada, esperam] = [festa(), ana.mesa().reservas]
    expect(esperam, 'giros esperando atrás da festa').toBeGreaterThan(0)
    ana.joga(200, null)
    expect(festa()).toMatchObject({ aberturas: semNada?.aberturas, entraram: semNada?.entraram })
    expect(m.recusaDe(ana.gesto('pilha')), 'a festa que espera não prende as fichas').toBeUndefined()
    ana.ouve(m.difunde())
    expect(ana.mesa().quintos).toBeGreaterThanOrEqual(500)
    expect([festa()?.ganhou, festa()?.aberturas, ana.mesa().reservas], 'a mesma mesa, com fichas').toEqual([semNada?.ganhou, semNada?.aberturas, esperam])
    ana.joga(1)
    expect(ana.mesa().bolas).toHaveLength(1)

    ana.sai()
    m.corre(3_000)
    ana.ouve(m.chamar())
    expect(festa(), 'a festa guardada, no convite').not.toBeNull()
    const status = () => m.s.cassino().find(({ nome }) => nome === 'ana')?.status
    expect([m.recusaDe(ana.pede(null)), m.recusaDe(ana.pede(52)), status(), ana.mesa().n]).toEqual(['indisponivel', 'indisponivel', 'convidada', 0])
    ana.gesto('voltar')
    ana.pede(52)
    expect([status(), ana.mesa().n]).toEqual(['jogando', 1])
  })

  it('na batalha ela não lança, e a bola que já saiu acaba de cair; as fichas que o mestre põe no meio entram na mesa', () => {
    const m = sala(salao({ portao: 30 }))
    const ana = m.pagina('ana')
    ana.abre()
    expect(ana.mesa().regras.portao, 'o número da ficha do mestre').toBe(30)
    ana.joga(6)
    m.batalha(true)
    expect(m.recusaDe(ana.pede(52))).toBe('batalha')
    const antes = ana.mesa().quintos
    darFichas('ana', (fichas) => fichas + 100)
    ana.pede(null)
    expect(ana.mesa().quintos).toBeGreaterThanOrEqual(antes + 500)
    ana.acaba()
    expect(quintosDe('ana')).toBe(ana.mesa().quintos)

    // Apagada com bola no ar e giro na espera: o mestre acaba a conta na hora, e a mesa dela fica vazia.
    m.batalha(false)
    ana.joga(40, 52, () => ana.mesa().bolas.length > 1 && ana.mesa().giro !== null)
    expect([ana.mesa().bolas.length > 1, ana.mesa().giro !== null]).toEqual([true, true])
    mexerNaMaquina(null)
    expect(m.recusaDe(ana.pede(null)), 'com bola ou sem bola').toBe('sumiu')
    expect(vazia(ana.mesa()), 'nada mais corre').toBe(true)
    ana.ouve(m.corre(10))
    expect([quintosDe('ana'), m.s.esperaDoPachinko()]).toEqual([ana.mesa().quintos, null])

    // Apagada com a mesa vazia, a página não pede nada: o mestre avisa sozinho, uma vez, e a manopla dela se apaga.
    const outra = sala(salao())
    const parada = outra.pagina('ana')
    parada.abre()
    const avisos = () => outra.difunde().flatMap(({ para, msg }) => (msg.type === 'cassino.recusado' ? [`${para}: ${msg.motivo}`] : []))
    expect(avisos()).toEqual([])
    mexerNaMaquina(null)
    expect([avisos(), avisos()], 'só a ela, e uma vez').toEqual([['ana: sumiu'], []])
    expect(outra.recusaDe(parada.pede(52)), 'e todo pedido segue ouvindo por quê').toBe('sumiu')
  })
})
