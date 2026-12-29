import { afterEach, describe, expect, it, vi } from 'vitest'
import { mulberry32 } from '../lib/dados3d/acaso'
import { novaCarta } from '../lib/batalha/turnos'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { travessiaDaFicha } from '../lib/travessiaDaFicha'
import { comMotorista, driverOf, passengerIdsOf } from '../lib/vehicle'
import { criarBatalhaStore } from '../stores/batalhaFabrica'
import type { MapData, Pin, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostSessionOptions, type HostWorld } from './hostSession'
import { createPlayerChanges } from './playerChanges'
import { criarVolanteNaPonte } from './ponte/volanteNaPonte'
import type { HostBridgeDeps } from './ponte/tiposDaPonte'
import type { VolanteDela, VolantePlayerMessage } from './protocoloDoVolante'

/**
 * O VOLANTE na sessão e na ponte (V2 dos veículos, 26/12/2026): um motorista só, aconteça o que acontecer, e o que cada tela
 * lê dele. As mudanças passam pelas funções de verdade (a travessia, o embarque), sobre um mundo guardado aqui.
 */

const CODE = 'AB12CD'
const PORTO = 'cena-porto'
const CONVES = 'cena-conves'
const CASA = 50
const NAVIO = 'navio'

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome de ${id}`, x, y, size: 1, image: null, ...extra })
const pino = (id: string, x: number, y: number, destino: Pin['destino'], extra: Partial<Pin> = {}): Pin => ({ id, x, y, kind: 'viagem', description: '', image: null, passagem: 'livre', destino, ...extra })
const timao: Prop = { id: 'o-timao', src: '', x: 725, y: 225, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'timao', comando: true }

/** O navio no porto com o Tomé (NPC) por fora, e as fichas de `fora` com ele; no convés, encostadas no timão, as de `dentro`; na rua, a Gil. */
function mundo({ dentro, fora = [], tome = {}, semMapa }: { dentro: readonly string[]; fora?: readonly string[]; tome?: Partial<Token>; semMapa?: true }): HostWorld {
  const porto: MapData = {
    ...createEmptyMap('mapa-porto', 'Porto', 2000, 2000, CASA),
    tokens: [
      ficha(NAVIO, 1000, 1000, { size: 6, veiculo: { lugares: 20, passageiros: ['tome', ...fora, ...(semMapa ? dentro : [])], motorista: 'tome', ...(semMapa ? {} : { entrada: 'porta' }) } }),
      ficha('tome', 975, 975, tome),
      ...fora.map((id, i) => ficha(id, 925 + 50 * i, 1025, { playerCharacter: true })),
      ...(semMapa ? dentro.map((id, i) => ficha(id, 875 + 50 * i, 1075, { playerCharacter: true })) : []),
      ficha('gil', 825, 975, { playerCharacter: true }),
    ],
    pins: semMapa ? [] : [pino('porta', 1105, 1105, { sceneId: CONVES, pinId: 'saida' }, { presoA: NAVIO })],
  }
  const conves: MapData = {
    ...createEmptyMap('mapa-conves', 'Convés', 1500, 1000, CASA),
    tokens: semMapa ? [] : dentro.map((id, i) => ficha(id, 675 + 50 * (i % 3), i < 3 ? 175 : 275, { playerCharacter: true })),
    pins: [pino('saida', 725, 725, { sceneId: PORTO, pinId: 'porta' })],
    props: [timao],
  }
  return { open: { sceneId: PORTO, name: 'Porto', map: porto }, background: [{ sceneId: CONVES, name: 'Convés', map: conves }] }
}

type Mensagens = HostResult['outbound']

function mesa(inicio: HostWorld, nomes: readonly string[], ponteDaBatalha?: HostSessionOptions['ponteDaBatalha']) {
  let w = inicio
  let agora = 1_000_000
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 300, now: () => agora, randomId: () => `id-${(n += 1)}`, ponteDaBatalha })
  const fio: Mensagens = []
  const sabe = new Map<string, VolanteDela | null>()
  const bilhete = new Map<string, string>()
  const conexao = new Map<string, string>()
  const linhas = new Map<string, { texto: string; botoes: Map<string, () => void> }>()

  const mapaDe = (sceneId: string | undefined): MapData => (sceneId === undefined ? w.open.map : (w.background.find((c) => c.sceneId === sceneId)?.map ?? w.open.map))
  const gravar = (sceneId: string | null | undefined, map: MapData): void => {
    w = sceneId === undefined || sceneId === w.open.sceneId ? { ...w, open: { ...w.open, map } } : { ...w, background: w.background.map((c) => (c.sceneId === sceneId ? { ...c, map } : c)) }
  }
  const mudancas = createPlayerChanges({ aplicar: (sceneId, mudar) => gravar(sceneId, mudar(mapaDe(sceneId))), cenaComMarca: () => null, salvarPersonagem: () => undefined, salvarPersonagens: () => true })
  const receber = (mensagens: Mensagens): void => {
    fio.push(...mensagens)
    for (const { clientId, msg } of mensagens) if (msg.type === 'volante.estado') sabe.set(clientId, msg.volante)
  }
  const dispatch = async (r: HostResult): Promise<void> => receber(r.outbound)
  const broadcastNow = (): void => receber(s.broadcast(w).outbound)
  const deps = { applyVehicle: mudancas.applyVehicle } as HostBridgeDeps // só o que `volanteNaPonte.ts` lê; o resto da ponte não entra aqui
  const ponte = criarVolanteNaPonte({
    deps,
    toastSink: {
      push: (_tipo, texto, _ms, opcoes) => {
        const id = `aviso-${(n += 1)}`
        linhas.set(id, { texto, botoes: new Map((typeof opcoes === 'object' ? (opcoes.actions ?? []) : []).map((a): [string, () => void] => [a.label, () => a.run('')])) })
        return id
      },
      dismiss: (id) => void linhas.delete(id),
      toasts: () => [],
    },
    lerSessao: () => s,
    world: () => w,
    clock: () => agora,
    dispatch,
    broadcastNow,
    applyTransferAlong: ({ tokenId, fromSceneId, toSceneId, x, y, piso }) => {
      const passou = travessiaDaFicha({ map: mapaDe(fromSceneId), past: [], future: [] }, { map: mapaDe(toSceneId), past: [], future: [] }, { tokenId, x, y, piso }, (id) => `${id}-novo`)
      if (passou === null) return false
      gravar(fromSceneId, passou.origem.map)
      gravar(toSceneId, passou.destino.map)
      return true
    },
    pruneTravelToasts: () => undefined,
    notifyPlayersIfChanged: () => undefined,
  })

  const entrar = (nome: string): void => {
    const clientId = `c-${nome}-${(n += 1)}`
    const resume = bilhete.get(nome)
    const r = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome, ...(resume === undefined ? {} : { resume }) }, w)
    const oi = r.outbound[0]?.msg
    if (oi?.type !== 'welcome') throw new Error('esperava welcome')
    bilhete.set(nome, oi.resumeToken)
    conexao.set(nome, clientId)
    if (resume === undefined) s.assignToken(oi.playerId, nome)
    receber(r.outbound)
    // A volta não manda tela a ninguém: numa mesa parada, só o acerto do volante conta aos colegas quem voltou.
    if (resume === undefined) broadcastNow()
    else ponte.atualizarVolante()
  }
  for (const nome of nomes) entrar(nome)

  return {
    s, fio, linhas, ponte, entrar, broadcastNow, gravar, conexao,
    mundo: () => w,
    passar: (ms: number) => {
      agora += ms
    },
    sabe: (nome: string) => sabe.get(conexao.get(nome) ?? '') ?? null,
    /** O pedido inteiro, como a ponte o atende: a resposta, as mudanças e a tela, antes do próximo. */
    diz: (nome: string, msg: VolantePlayerMessage): string | null => {
      const clientId = conexao.get(nome)
      if (clientId === undefined) return null
      const r = s.handleMessage(clientId, msg, w)
      if (r.volante === undefined) receber(r.outbound)
      else ponte.concluirVolante(r, r.volante)
      ponte.acertarVolante()
      const nao = r.outbound.find((o) => o.clientId === clientId && o.msg.type === 'volante.nao')?.msg
      return nao?.type === 'volante.nao' ? nao.motivo : null
    },
    cair: (nome: string): void => {
      const clientId = conexao.get(nome)
      if (clientId === undefined) return
      conexao.delete(nome)
      receber(s.disconnect(clientId).outbound)
      ponte.atualizarVolante()
    },
    motorista: () => driverOf(w.open.map, NAVIO),
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('o volante do veículo', () => {
  it('120 mesas sorteadas: nunca dois motoristas, quem dirige está por fora, cada tela lê a verdade, quem cai libera na hora, e nenhum pedido passa de 30 s', () => {
    vi.useFakeTimers()
    const erros: string[] = []
    let duplos = 0
    let quedas = 0
    let vencidos = 0
    let trocas = 0
    for (let semente = 0; semente < 120; semente++) {
      const sorte = mulberry32(900 + semente)
      const nomes = ['ana', 'bia', 'caio', 'duda']
      const um = <T,>(lista: readonly T[]): T | undefined => lista[Math.floor(sorte() * lista.length)]
      const m = mesa(mundo({ dentro: nomes, ...(semente % 3 === 0 ? { semMapa: true } : {}) }), nomes)
      const pediuEm = new Map<string, number>()
      let relogio = 0
      const avancar = (ms: number): void => {
        relogio += ms
        m.passar(ms)
        vi.advanceTimersByTime(ms)
      }
      const conferir = (o: string): void => {
        const w = m.mundo()
        const dirige = m.motorista()
        const naMesa = nomes.filter((nome) => m.conexao.has(nome))
        if (dirige !== null && !passengerIdsOf(w.open.map, NAVIO).includes(dirige)) erros.push(`${semente} ${o}: ${dirige} dirige sem estar por fora`)
        for (const nome of nomes) {
          const cenas = [w.open, ...w.background].filter((c) => c.map.tokens.some((t) => t.id === nome)).length
          if (cenas !== 1) erros.push(`${semente} ${o}: ${nome} em ${cenas} cenas`)
        }
        const euDirijo = naMesa.filter((nome) => m.sabe(nome)?.leme === 'eu')
        const deVerdade = dirige !== null && naMesa.includes(dirige) ? [dirige] : []
        if (JSON.stringify(euDirijo) !== JSON.stringify(deVerdade)) erros.push(`${semente} ${o}: leem "eu" ${euDirijo.join()}, dirige ${dirige}`)
        // Quem caiu com o volante na mão: para os outros ele está vago.
        const vago = dirige === null || (nomes.includes(dirige) && !naMesa.includes(dirige))
        for (const nome of naMesa) {
          const leme = m.sabe(nome)?.leme
          if ((leme === 'vago') !== vago) erros.push(`${semente} ${o}: ${nome} lê ${leme}, dirige ${dirige}, na mesa ${naMesa.join()}`)
          if (m.sabe(nome)?.pedi === undefined) pediuEm.delete(nome)
          else if (!pediuEm.has(nome)) pediuEm.set(nome, relogio)
          else if (relogio - (pediuEm.get(nome) ?? 0) > 30_000) erros.push(`${semente} ${o}: o pedido de ${nome} passou de 30 s`)
        }
      }
      conferir('começo')
      for (let passo = 0; passo < 24; passo++) {
        const antes = m.motorista()
        const quem = um(nomes.filter((nome) => m.conexao.has(nome))) ?? 'ana'
        const outro = um(nomes.filter((nome) => m.conexao.has(nome) && nome !== quem)) ?? 'bia'
        const jogada = Math.floor(sorte() * 11) % 10
        let o = ''
        if (jogada === 0) {
          // O mestre larga o volante, e duas pessoas o pegam no mesmo instante.
          o = `${quem} e ${outro} juntos`
          m.gravar(PORTO, comMotorista(m.mundo().open.map, NAVIO, null))
          m.broadcastNow()
          const alcancam = [quem, outro].filter((nome) => m.sabe(nome)?.lugar === 'fora' || m.sabe(nome)?.alcanca === true)
          if (quem !== outro && alcancam.length === 2 && m.sabe(quem)?.leme === 'vago') {
            duplos += 1
            const respostas = [m.diz(quem, { type: 'volante.dirigir' }), m.diz(outro, { type: 'volante.dirigir' })]
            if (JSON.stringify(respostas) !== '[null,"ocupado"]' || m.motorista() !== quem) erros.push(`${semente} ${o}: ${JSON.stringify(respostas)}, dirige ${m.motorista()}`)
          }
        } else if (jogada === 1) {
          o = `${quem} cai`
          if (m.motorista() === quem) quedas += 1
          m.cair(quem)
        } else if (jogada === 2) {
          const fora = um(nomes.filter((nome) => !m.conexao.has(nome)))
          o = `${fora} volta`
          if (fora !== undefined) m.entrar(fora)
        } else if (jogada <= 4) {
          o = `${quem} pede`
          m.diz(quem, { type: 'volante.pedir' })
        } else if (jogada === 5) {
          const { passar = [], oferecer } = m.sabe(quem) ?? {}
          o = `${quem} passa`
          const para = um(passar)
          if (para !== undefined && (oferecer !== true || sorte() < 0.5)) m.diz(quem, { type: 'volante.passar', para: para.id })
          else if (oferecer === true) m.diz(quem, { type: 'volante.passar' })
        } else if (jogada === 6) {
          o = `${quem} larga`
          m.diz(quem, { type: 'volante.largar' })
        } else if (jogada === 7) {
          o = 'respondem'
          const linha = um([...m.linhas.values()])
          linha?.botoes.get(sorte() < 0.7 ? 'Deixar' : 'Recusar')?.()
          for (const nome of nomes) {
            const recebi = m.sabe(nome)?.recebi
            if (recebi !== undefined) m.diz(nome, { type: 'volante.responder', pedidoId: recebi.id, aceita: sorte() < 0.7 })
          }
        } else if (jogada === 8) {
          o = '31 s'
          const pedindo = nomes.filter((nome) => m.conexao.has(nome) && m.sabe(nome)?.pedi !== undefined)
          const lidas = m.fio.length
          avancar(31_000)
          for (const nome of pedindo) {
            vencidos += 1
            const leu = m.fio.slice(lidas).some(({ clientId, msg }) => clientId === m.conexao.get(nome) && msg.type === 'volante.nao' && msg.motivo === 'semResposta')
            if (!leu) erros.push(`${semente} ${o}: ${nome} não leu que ninguém respondeu`)
          }
          if (m.linhas.size > 0) erros.push(`${semente} ${o}: sobrou linha na Caixa`)
        } else {
          o = 'o mestre põe o Tomé'
          m.gravar(PORTO, comMotorista(m.mundo().open.map, NAVIO, 'tome'))
          m.broadcastNow()
        }
        avancar(1_000)
        if (m.motorista() !== antes) trocas += 1
        conferir(o)
      }
    }
    expect(erros.slice(0, 12)).toEqual([])
    // O sorteio passou mesmo pelo que o teste diz conferir.
    expect(duplos, 'dois no mesmo instante').toBeGreaterThan(100)
    expect(quedas, 'quedas de quem dirige').toBeGreaterThan(30)
    expect(vencidos, 'pedidos vencidos').toBeGreaterThan(30)
    expect(trocas, 'trocas de motorista').toBeGreaterThan(300)
  }, 90_000)

  it('a ficha tirada de quem dirigia larga o volante também no mapa do mestre; quem só caiu, e o NPC emprestado que volta a ele, seguem no lugar', () => {
    const m = mesa(mundo({ dentro: ['ana', 'bia'] }), ['ana', 'bia'])
    const tirar = (nome: string, tokenId: string): void => {
      const playerId = m.s.listPlayers().find((p) => p.name === nome)?.playerId ?? ''
      m.s.unassignToken(playerId, tokenId)
      m.broadcastNow()
      m.ponte.atualizarVolante()
    }
    m.gravar(PORTO, comMotorista(m.mundo().open.map, NAVIO, null))
    m.broadcastNow()
    m.diz('ana', { type: 'volante.dirigir' })
    expect([m.motorista(), m.sabe('bia')?.leme]).toEqual(['ana', 'alguem'])
    m.cair('ana')
    expect([m.motorista(), m.sabe('bia')?.leme], 'caiu: o mapa guarda o lugar dela').toEqual(['ana', 'vago'])
    m.entrar('ana')
    expect(m.sabe('ana')?.leme).toBe('eu')
    tirar('ana', 'ana')
    expect([m.motorista(), m.sabe('bia')?.leme], 'tirada: as duas telas dizem ninguém').toEqual([null, 'vago'])

    // O Tomé, NPC, nas mãos da Bia: devolvido ao mestre, segue dirigindo como NPC.
    const bia = m.s.listPlayers().find((p) => p.name === 'bia')?.playerId ?? ''
    m.gravar(PORTO, comMotorista(m.mundo().open.map, NAVIO, 'tome'))
    m.s.assignToken(bia, 'tome')
    m.broadcastNow()
    tirar('bia', 'tome')
    expect([m.motorista(), m.sabe('bia')?.leme]).toEqual(['tome', 'alguem'])
  })

  it('quem deixa o volante volta para onde estava antes de pegar: por fora quem veio de fora, ao lado do timão quem veio de dentro, também com a mesa reaberta no meio', () => {
    type Mesa = ReturnType<typeof mesa>
    const reaberta = ({ open, background }: HostWorld): HostWorld => {
      const doDisco = (map: MapData): MapData => deserializeMap(serializeMap(map))
      return { ...mundo({ dentro: [] }), open: { ...open, map: doDisco(open.map) }, background: background.map((c) => ({ ...c, map: doDisco(c.map) })) }
    }
    const saidas: Record<string, (m: Mesa, eu: string) => void> = {
      larga: (m, eu) => void m.diz(eu, { type: 'volante.largar' }),
      'passa ao colega': (m, eu) => void m.diz(eu, { type: 'volante.passar', para: 'caio' }),
      'oferece, e quem está lá dentro aceita': (m, eu) => {
        m.diz(eu, { type: 'volante.passar' })
        m.diz('duda', { type: 'volante.responder', pedidoId: m.sabe('duda')?.recebi?.id ?? '', aceita: true })
      },
      'deixa para quem pediu': (m, eu) => {
        m.diz('caio', { type: 'volante.pedir' })
        m.diz(eu, { type: 'volante.responder', pedidoId: m.sabe(eu)?.recebi?.id ?? '', aceita: true })
      },
      'cai, e outra pessoa pega': (m, eu) => {
        m.cair(eu)
        m.diz('caio', { type: 'volante.dirigir' })
      },
      'é expulsa': (m, eu) => {
        m.s.kick(m.conexao.get(eu) ?? '')
        m.conexao.delete(eu)
        m.broadcastNow()
        m.ponte.atualizarVolante()
      },
    }
    const erros: string[] = []
    for (const eu of ['ana', 'bia']) {
      for (const [como, deixar] of Object.entries(saidas)) {
        for (const reabre of [false, true]) {
          let m = mesa(mundo({ fora: ['ana', 'caio'], dentro: ['bia', 'duda'] }), ['ana', 'bia', 'caio', 'duda'])
          m.gravar(PORTO, comMotorista(m.mundo().open.map, NAVIO, null))
          m.broadcastNow()
          m.diz(eu, { type: 'volante.dirigir' })
          if (reabre) m = mesa(reaberta(m.mundo()), ['ana', 'bia', 'caio', 'duda'])
          const onde = `${eu}, ${como}${reabre ? ', com a mesa reaberta' : ''}`
          if (m.motorista() !== eu) erros.push(`${onde}: nem chegou a dirigir`)
          if (m.sabe(eu)?.volta !== (eu === 'bia' ? true : undefined)) erros.push(`${onde}: o botão promete o lugar errado`)
          deixar(m, eu)
          const { open, background } = m.mundo()
          const conves = background[0]?.map
          const aBordo = passengerIdsOf(open.map, NAVIO).includes(eu)
          const dela = conves?.tokens.find((t) => t.id === eu)
          const pertoDoTimao = dela !== undefined && Math.max(Math.abs(dela.x - timao.x), Math.abs(dela.y - timao.y)) <= 2 * CASA
          if (m.motorista() === eu) erros.push(`${onde}: ainda dirige`)
          if (eu === 'ana' ? !aBordo || dela !== undefined : aBordo || !pertoDoTimao) erros.push(`${onde}: por fora ${aBordo}, lá dentro ${dela !== undefined}`)
        }
      }
    }
    expect(erros).toEqual([])
  }, 60_000)

  it('na luta, quem saiu da ordem por ir para dentro do veículo lê isso na linha do leme; quem está na ordem, e quem nunca lutou, não', () => {
    const loja = criarBatalhaStore(criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: LIA, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }])), { rolarD20: () => 10, outraBatalhaLigada: () => false })
    // A Bia lutava por fora e entrou no navio; o Caio estava lá dentro quando a luta começou.
    loja.getState().ligar(PORTO, {}, { combatentes: ['ana', 'bia', 'gil'].map((id) => novaCarta(id, null, id)), regras: null, desempate: 'd20' })
    const ponteDaBatalha = { ...loja.getState(), cena: (chave: string) => loja.getState().cenas[chave] ?? null, agirComInvocado: () => false }
    const m = mesa(mundo({ fora: ['ana'], dentro: ['bia', 'caio'] }), ['ana', 'bia', 'caio'], ponteDaBatalha)
    /** O que a faixa do mestre faz quando o mapa muda, e a tela que sai depois. */
    const faixa = (): (true | undefined)[] => {
      loja.getState().normalizarCena(PORTO, new Set(m.mundo().open.map.tokens.map((t) => t.id)))
      m.broadcastNow()
      return ['ana', 'bia', 'caio'].map((nome) => m.sabe(nome)?.foraDaOrdem)
    }
    expect(faixa()).toEqual([undefined, true, undefined])
    m.gravar(PORTO, comMotorista(m.mundo().open.map, NAVIO, null))
    m.broadcastNow()
    m.diz('bia', { type: 'volante.dirigir' })
    expect(faixa(), 'no leme, por fora, ela voltou à ordem').toEqual([undefined, undefined, undefined])
    expect(loja.getState().cenas[PORTO]?.turnos.cartas.map((carta) => carta.tokenId).sort()).toEqual(['ana', 'bia', 'gil'])
  })

  it('o fio: o NPC secreto no volante é "alguém", nem o pedido nem a resposta o contam, e quem está na rua não recebe nada do volante', () => {
    const estado = (m: ReturnType<typeof mesa>, nome: string): unknown => m.sabe(nome)
    const SECRETO = 'Isca do Capitão Secreto'
    for (const escondido of [{ secret: true }, { hidden: true }] as const) {
      const m = mesa(mundo({ dentro: ['ana', 'bia'], tome: { name: SECRETO, ...escondido } }), ['ana', 'bia', 'gil'])
      expect(estado(m, 'ana')).toEqual({ lugar: 'dentro', leme: 'alguem', timao: true, alcanca: true })
      m.diz('ana', { type: 'volante.pedir' })
      const [linha] = [...m.linhas.values()]
      expect(linha?.texto, 'o mestre lê quem é').toBe(`ana quer o lugar de ${SECRETO} na direção de nome de navio`)
      linha?.botoes.get('Deixar')?.()
      expect(m.motorista()).toBe('ana')
      // A Bia nunca viu a Tomé, mas conhece a Ana do convés; a Ana, por fora, não recebe quem está a bordo com ela às escondidas.
      expect(estado(m, 'bia')).toMatchObject({ leme: 'alguem', nome: 'nome de ana' })
      expect(estado(m, 'ana')).toEqual({ lugar: 'fora', leme: 'eu', timao: true, oferecer: true, volta: true, passar: [] })
      // Quem pilota não sabe quem está lá dentro, nem se há alguém: a oferta não diz a quem foi, e o "não" não volta a ela.
      m.diz('ana', { type: 'volante.passar' })
      const oferta = m.sabe('bia')?.recebi
      expect(oferta).toMatchObject({ tipo: 'oferecer', nome: 'nome de ana' })
      const antesDoNao = m.fio.length
      m.diz('bia', { type: 'volante.responder', pedidoId: oferta?.id ?? '', aceita: false })
      expect(m.sabe('bia')?.recebi, 'o cartão sai da tela de quem disse não').toBeUndefined()
      const daAna = (desde: number) => m.fio.slice(desde).filter(({ clientId, msg }) => clientId === m.conexao.get('ana') && msg.type.startsWith('volante.'))
      expect(daAna(antesDoNao)).toEqual([])
      expect(JSON.stringify(daAna(0)).match(/"(?:nome de )?bia"/g), 'nem nome nem id de quem está lá dentro').toBeNull()
      m.diz('ana', { type: 'volante.largar' })
      expect(estado(m, 'ana')).toMatchObject({ lugar: 'dentro', leme: 'vago', alcanca: true })
      expect(JSON.stringify(m.fio).includes('Isca do'), 'o nome secreto não sai em mensagem nenhuma').toBe(false)
      expect(JSON.stringify(m.fio).match(/"tome"/), 'nem o id').toBeNull()
      const daGil = m.fio.filter(({ clientId }) => clientId === m.conexao.get('gil'))
      expect(daGil.some(({ msg }) => msg.type === 'snapshot'), 'a Gil está na mesa e vê o porto').toBe(true)
      expect(daGil.filter(({ msg }) => msg.type.startsWith('volante.'))).toEqual([])
    }
    // Quem ela nunca viu também é "alguém", mesmo sem segredo nenhum: o nome só sai do que a tela dela mostrou.
    expect(estado(mesa(mundo({ dentro: ['ana'], tome: { name: 'Tomé' } }), ['ana']), 'ana')).toEqual({ lugar: 'dentro', leme: 'alguem', timao: true, alcanca: true })
    // Quem ela viu com nome continua com nome; ficando secreto, some.
    const conhecido = mesa(mundo({ dentro: ['ana'], semMapa: true, tome: { name: 'Tomé' } }), ['ana'])
    expect(estado(conhecido, 'ana')).toEqual({ lugar: 'fora', leme: 'alguem', nome: 'Tomé' })
    conhecido.gravar(PORTO, { ...conhecido.mundo().open.map, tokens: conhecido.mundo().open.map.tokens.map((t) => (t.id === 'tome' ? { ...t, secret: true } : t)) })
    conhecido.broadcastNow()
    expect(estado(conhecido, 'ana')).toEqual({ lugar: 'fora', leme: 'alguem' })
  })
})
