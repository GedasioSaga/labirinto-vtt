/**
 * A VIDA DO CONVITE, em tabela (goal de 22/12): cada coisa que acontece a quem foi chamada para um minijogo, nos sete
 * minijogos de convite, com o que o mestre tem de achar dela e o que a tela dela tem de mostrar. A regra é uma só
 * (`regras/convite/vidaDoConvite.ts`); minijogo novo com convite entra em `JOGOS`, e ganha a tabela inteira.
 * Mestre e página de verdade dos dois lados (`mesaComQueda.fixture.ts`).
 */
import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildPin, createEmptyMap } from '../../lib/mapFactory'
import { minigamePadrao } from '../../lib/pins'
import { MINIGAME_ALQUIMIA_PADRAO } from '../../minigames/alquimia/tipos'
import { AlavancaOverlay } from '../../minigames/alavanca/tela/AlavancaOverlay'
import { BolhaOverlay } from '../../minigames/bolha/tela/BolhaOverlay'
import { DancaOverlay } from '../../minigames/danca/tela/DancaOverlay'
import { FogoOverlay } from '../../minigames/fogo/tela/FogoOverlay'
import { PescaOverlay } from '../../minigames/pesca/tela/PescaOverlay'
import { TiroOverlay } from '../../minigames/tiro/tela/TiroOverlay'
import { MINIGAME_ALAVANCA_PADRAO } from '../../minigames/alavanca/tipos'
import { MINIGAME_BOLHA_PADRAO } from '../../minigames/bolha/tipos'
import { MINIGAME_FOGO_PADRAO } from '../../minigames/fogo/tipos'
import { MINIGAME_PESCA_PADRAO } from '../../minigames/pesca/tipos'
import { MINIGAME_TIRO_PADRAO } from '../../minigames/tiro/tipos'
import type { MinigameDoPino } from '../../minigames/tipos'
import type { HostWorld } from '../../net/hostSession'
import type { FogoAlturaNoPlacar, FogoPlacar } from '../../net/protocoloDoFogo'
import { INGREDIENTES, RECEITAS } from '../../regras/alquimia/tabela'
import type { Token } from '../../types/map'
import { AvisoDeViagem } from '../AvisoDeViagem'
import { estaNaMesa } from '../pagina/tipos'
import { mesaComQueda, type PaginaDaMesa } from './mesaComQueda.fixture'

const PINO = 'pino-jogo'
type Mesa = ReturnType<typeof mesaComQueda>
type Nome = 'Ana' | 'Bia'
const NOMES: readonly Nome[] = ['Ana', 'Bia']

/** O que o mestre acha dela, numa palavra só para os seis jogos. `fora da mesa`: recusou, saiu ou nem está mais na lista. */
type NoMestre = 'convidada' | 'pronta' | 'jogando' | 'terminou' | 'fora da mesa'
/** `parada`: o convite na tela, mas a pausa do mestre não deixa apertar o Pronto. */
type NaTela = 'fechada' | 'convite' | 'pronta' | 'jogo' | 'fim' | 'parada'

interface Jogo {
  nome: string
  /** A tela de verdade, com o que a página dela tem agora. A mesa de alquimia não é convite: ela mesma abriu, e fecha no Fechar. */
  mostra?(quem: PaginaDaMesa): ReactElement | null
  /** O Pronto espera o mestre começar. Na pesca e no tiro não: cada uma joga no seu tempo, e o Pronto já é o jogo. */
  esperaComecar: boolean
  /** Um por vez na mesa: para chamar de novo, o mestre encerra o de agora. */
  umPorVez: boolean
  /** Como ela fica no mestre, e o que a tela mostra, na volta de uma queda no meio do jogo. */
  voltaDoMeio: [NoMestre, NaTela]
  /** A mesa de alquimia é de quem encosta: o mestre não chama, não pausa e não encerra. No lugar do "mestre chama", cada uma pede no pino. */
  semOMestre?: true
  /** O desfecho da mesa espera todas acabarem: quem saiu não pode ser esperada. */
  mesaEspera: boolean
  minigame(entrada: 'mestre' | 'pino'): MinigameDoPino
  chama(m: Mesa, ids: string[]): void
  pede?(ana: PaginaDaMesa): boolean
  pronto(quem: PaginaDaMesa): boolean
  comeca(m: Mesa): void
  /** Ela joga até o fim. */
  joga(m: Mesa, quem: Nome): void
  fecha(quem: PaginaDaMesa): void
  encerra(m: Mesa): void
  lista(m: Mesa): { fase: string; participantes: readonly { nome: string; status: string }[] } | null
  tela(quem: PaginaDaMesa): NaTela
}

const PALAVRAS: Readonly<Record<string, NoMestre>> = {
  convidado: 'convidada',
  convidada: 'convidada',
  preparando: 'jogando',
  pronto: 'pronta',
  pescando: 'jogando',
  atirando: 'jogando',
  dancando: 'jogando',
  jogando: 'jogando',
  girando: 'jogando',
  terminou: 'terminou',
}

const ALTURA: FogoAlturaNoPlacar = { viva: 80, inicial: 10, vivasNoFim: 8, queimadas: 2 }
const placarDoFogo = (ids: string[]): FogoPlacar => ({
  vitoria: true,
  motivo: 'apagado',
  modo: 'equipe',
  contam: ['rasteiro', 'tronco', 'copa'],
  pontos: 100,
  estrelas: 2,
  florestaViva: 80,
  alturas: { rasteiro: { ...ALTURA }, tronco: { ...ALTURA }, copa: { ...ALTURA } },
  casas: 3,
  tempoS: 40,
  porJogador: ids.map((id) => ({ id, ferramenta: 'areia', pontos: 50, fogoCerto: 1000 })),
})
/** Chamando de novo, a sessão velha do pino pode ainda estar na lista: vale a aberta. */
const doPino = <T extends { pinId: string; fase: string }>(sessoes: readonly T[]): T | null => {
  const minhas = sessoes.filter((s) => s.pinId === PINO)
  return minhas.find((s) => s.fase !== 'encerrada') ?? minhas.at(-1) ?? null
}
const naTela = (t: { fim: boolean; jogo: boolean; pronta: boolean } | null): NaTela => {
  if (t === null) return 'fechada'
  if (t.fim) return 'fim'
  if (t.jogo) return 'jogo'
  return t.pronta ? 'pronta' : 'convite'
}

const JOGOS: Jogo[] = [
  {
    nome: 'dança',
    mostra: ({ conexao, estado }) => {
      const danca = estado().danca
      return danca === undefined ? null : <DancaOverlay danca={danca} playerId={estado().playerId} acoes={conexao} />
    },
    esperaComecar: true,
    umPorVez: true,
    voltaDoMeio: ['fora da mesa', 'fim'],
    mesaEspera: true,
    minigame: () => minigamePadrao(),
    chama: (m, ids) => m.entrega(m.s.convidarParaDanca(PINO, ids, m.mundo)),
    pronto: ({ conexao }) => conexao.dancaPronto('expert'),
    comeca: (m) => m.entrega(m.s.comecarDanca()),
    joga: (m, quem) => void m.pagina(quem).conexao.dancaFim({ precisao: 0.9, letra: 'A', falhou: false, perfeito: 50, bom: 8, ok: 2, errou: 1, comboMax: 40, segOk: 0, segTotal: 0 }),
    fecha: ({ conexao }) => conexao.fecharDanca(),
    encerra: (m) => m.entrega(m.s.encerrarDanca()),
    lista: (m) => m.s.danca(),
    tela: (quem) => {
      const d = quem.estado().danca
      return naTela(d === undefined ? null : { fim: d.encerrada !== undefined || d.desfecho !== undefined || d.fimEnviado, jogo: d.comecar !== undefined, pronta: d.pronto !== undefined })
    },
  },
  {
    nome: 'tiro',
    mostra: ({ conexao, estado }) => {
      const tiro = estado().tiro
      return tiro === undefined ? null : <TiroOverlay tiro={tiro} playerId={estado().playerId} acoes={conexao} />
    },
    esperaComecar: false,
    umPorVez: false,
    voltaDoMeio: ['convidada', 'convite'],
    mesaEspera: false,
    minigame: (entrada) => ({ ...MINIGAME_TIRO_PADRAO, entrada, permitida: 'escolha', tentativas: 3 }),
    chama: (m, ids) => m.entrega(m.s.convidarParaTiro(PINO, ids, m.mundo)),
    pede: ({ conexao }) => conexao.pedirTiro(PINO),
    pronto: ({ conexao }) => conexao.prontoTiro('normal'),
    comeca: () => undefined,
    joga: (m, quem) => {
      const pagina = m.pagina(quem)
      // Só acaba quando gasta as tentativas todas.
      for (let vez = 0; vez < 3; vez += 1) {
        if (vez > 0) pagina.conexao.prontoTiro('normal')
        m.escoa()
        pagina.conexao.fimTiro({ desfecho: 'desistiu', t: 0, pontos: 0, tiros: 0, acertos: 0, comboMax: 0, derrubados: 0, proibidos: 0, secos: 0, recargas: 0 })
        m.escoa()
      }
    },
    fecha: ({ conexao }) => conexao.fecharTiro(),
    encerra: (m) => m.entrega(m.s.encerrarTiro(PINO)),
    lista: (m) => doPino(m.s.tiro()),
    tela: (quem) => {
      const t = quem.estado().tiro
      const tela = naTela(t === undefined ? null : { fim: t.encerrada !== undefined || (t.rodada === undefined && t.usadas >= t.convite.tentativas), jogo: t.rodada !== undefined, pronta: t.pedindo !== undefined })
      return tela === 'convite' && t?.pausada === true ? 'parada' : tela
    },
  },
  {
    nome: 'pesca',
    mostra: ({ conexao, estado }) => {
      const pesca = estado().pesca
      return pesca === undefined ? null : <PescaOverlay pesca={pesca} playerId={estado().playerId} acoes={conexao} />
    },
    esperaComecar: false,
    umPorVez: false,
    voltaDoMeio: ['fora da mesa', 'fim'],
    mesaEspera: false,
    minigame: (entrada) => ({ ...MINIGAME_PESCA_PADRAO, entrada }),
    chama: (m, ids) => m.entrega(m.s.convidarParaPesca(PINO, ids, m.mundo)),
    pede: ({ conexao }) => conexao.pedirPesca(PINO),
    pronto: ({ conexao }) => conexao.prontoPesca('normal'),
    comeca: () => undefined,
    joga: (m, quem) => void m.pagina(quem).conexao.fimPesca(),
    fecha: ({ conexao }) => conexao.fecharPesca(),
    encerra: (m) => m.entrega(m.s.encerrarPesca(PINO)),
    lista: (m) => doPino(m.s.pesca()),
    tela: (quem) => {
      const p = quem.estado().pesca
      const tela = naTela(p === undefined ? null : { fim: p.encerrada !== undefined || p.fimEnviado, jogo: p.pronto !== undefined, pronta: false })
      return tela === 'convite' && p?.pausada === true ? 'parada' : tela
    },
  },
  {
    nome: 'fogo',
    mostra: ({ conexao, estado }) => {
      const fogo = estado().fogo
      return fogo === undefined ? null : <FogoOverlay fogo={fogo} playerId={estado().playerId} acoes={conexao} />
    },
    esperaComecar: true,
    umPorVez: true,
    voltaDoMeio: ['fora da mesa', 'fim'],
    mesaEspera: true,
    minigame: () => ({ ...MINIGAME_FOGO_PADRAO }),
    chama: (m, ids) => m.entrega(m.s.convidarParaFogo(PINO, ids.map((playerId) => ({ playerId, ferramenta: 'areia' })), 'equipe', m.mundo)),
    pede: ({ conexao }) => conexao.pedirFogo(PINO),
    pronto: ({ conexao }) => conexao.prontoFogo('areia', 'normal'),
    comeca: (m) => m.entrega(m.s.comecarFogo('normal')),
    joga: (m, quem) => void m.pagina(quem).conexao.fimFogo(353, 7, placarDoFogo((m.s.fogo()?.participantes ?? []).filter((p) => p.status !== 'fora').map((p) => p.playerId))),
    fecha: ({ conexao }) => conexao.fecharFogo(),
    encerra: (m) => m.entrega(m.s.encerrarFogo()),
    lista: (m) => m.s.fogo(),
    tela: (quem) => {
      const f = quem.estado().fogo
      return naTela(f === undefined ? null : { fim: f.encerrada !== undefined || f.desfecho !== undefined || f.fimEnviado, jogo: f.comecar !== undefined, pronta: f.pronto !== undefined })
    },
  },
  {
    nome: 'bolha',
    mostra: ({ conexao, estado }) => {
      const bolha = estado().bolha
      return bolha === undefined ? null : <BolhaOverlay bolha={bolha} playerId={estado().playerId} acoes={conexao} />
    },
    esperaComecar: true,
    umPorVez: true,
    voltaDoMeio: ['fora da mesa', 'fim'],
    mesaEspera: true,
    minigame: (entrada) => ({ ...MINIGAME_BOLHA_PADRAO, entrada, permitida: 'escolha' }),
    chama: (m, ids) => m.entrega(m.s.convidarParaBolha(PINO, ids, 'equipe', m.mundo)),
    pede: ({ conexao }) => conexao.pedirBolha(PINO),
    pronto: ({ conexao }) => conexao.prontoBolha('normal'),
    comeca: (m) => m.entrega(m.s.comecarBolha('normal')),
    joga: (m, quem) => {
      const pagina = m.pagina(quem)
      const comecar = pagina.estado().bolha?.comecar
      if (comecar === undefined) return
      const { cenario, dificuldade, semente, modo } = comecar
      pagina.conexao.fimBolha({ vitoria: false, motivo: 'tomou', cenario, dificuldade, semente, modo, tempoS: 41, bolhas: 30, acertos: 24, precisao: 80, focosApagados: 5, focosQuePegaram: 1, fogoNoFim: 35, pontos: 280, estrelas: 0 })
    },
    fecha: ({ conexao }) => conexao.fecharBolha(),
    encerra: (m) => m.entrega(m.s.encerrarBolha()),
    lista: (m) => m.s.bolha(),
    tela: (quem) => {
      const b = quem.estado().bolha
      return naTela(b === undefined ? null : { fim: b.encerrada !== undefined || b.desfecho !== undefined || b.fimEnviado, jogo: b.comecar !== undefined, pronta: b.pronto })
    },
  },
  {
    nome: 'alavanca',
    mostra: ({ conexao, estado }) => {
      const alavanca = estado().alavanca
      return alavanca === undefined ? null : <AlavancaOverlay alavanca={alavanca} playerId={estado().playerId} acoes={conexao} />
    },
    esperaComecar: true,
    umPorVez: true,
    // Quem cai continua na rodada: a ponte segue de onde está, e ela volta a girar.
    voltaDoMeio: ['jogando', 'jogo'],
    mesaEspera: false,
    minigame: (entrada) => ({ ...MINIGAME_ALAVANCA_PADRAO, entrada }),
    chama: (m, ids) => m.entrega(m.s.convidarParaAlavanca(PINO, ids, m.mundo)),
    pede: ({ conexao }) => conexao.pedirAlavanca(PINO),
    pronto: ({ conexao }) => conexao.prontoAlavanca(),
    // Com todas prontas ela já começou sozinha (e aqui não acontece nada); com alguém fora do ar, é o mestre que começa.
    comeca: (m) => m.entrega(m.s.comecarAlavanca()),
    // A rodada é da mesa toda: acaba para as duas quando o tempo acaba.
    joga: (m) => {
      vi.setSystemTime(Date.now() + 60_000)
      m.entrega(m.s.repassarAlavanca())
    },
    fecha: ({ conexao }) => conexao.fecharAlavanca(),
    encerra: (m) => m.entrega(m.s.encerrarAlavanca()),
    lista: (m) => m.s.alavanca(),
    tela: (quem) => {
      const a = quem.estado().alavanca
      return naTela(a === undefined ? null : { fim: a.encerrada !== undefined || a.fim !== undefined, jogo: a.comecar !== undefined, pronta: a.pronto })
    },
  },
  {
    nome: 'alquimia',
    esperaComecar: false,
    umPorVez: false,
    semOMestre: true,
    // O preparo do meio se perde sem gastar nada, e a bancada espera a volta.
    voltaDoMeio: ['convidada', 'convite'],
    mesaEspera: false,
    minigame: () => ({ ...MINIGAME_ALQUIMIA_PADRAO }),
    chama: (m, ids) => {
      for (const nome of NOMES) if (ids.includes(m.idDe(nome))) m.pagina(nome).conexao.pedirAlquimia(PINO)
      m.escoa()
    },
    pede: ({ conexao }) => conexao.pedirAlquimia(PINO),
    pronto: ({ conexao }) => conexao.prepararAlquimia({ receita: RECEITAS[0].id }),
    comeca: () => undefined,
    joga: (m, quem) => {
      // O mestre não aceita notas que chegam antes de dar tempo de jogar.
      vi.setSystemTime(Date.now() + 60_000)
      m.pagina(quem).conexao.fimAlquimia(RECEITAS[0].preparo.map(() => 1))
    },
    fecha: ({ conexao }) => conexao.fecharAlquimia(),
    encerra: () => undefined,
    lista: (m) => ({
      fase: 'aberta',
      participantes: m.s.alquimia().filter((b) => b.pinId === PINO).map((b) => ({ nome: NOMES.find((nome) => m.idDe(nome) === b.playerId) ?? '', status: b.status })),
    }),
    tela: (quem) => {
      const a = quem.estado().alquimia
      return naTela(a === undefined ? null : { fim: a.frasco !== undefined && a.preparo === undefined, jogo: a.preparo !== undefined, pronta: false })
    },
  },
]

/** Só a mesa de alquimia olha a mochila: um pouco de cada ingrediente. */
const INGREDIENTES_NA_MOCHILA = INGREDIENTES.map(({ id, itemId, nome }) => ({ id: `vaga-${id}`, itemId, nome, quantidade: 5 }))
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null, mochila: INGREDIENTES_NA_MOCHILA })
const salao = (minigame: MinigameDoPino): HostWorld => ({
  open: {
    sceneId: 's-salao',
    name: 'Salão',
    map: {
      ...createEmptyMap('m-salao', 'Salão', 30, 10, 50),
      floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
      tokens: [ficha('t-ana', 180), ficha('t-bia', 220)],
      pins: [{ ...buildPin(PINO, { x: 200, y: 230 }, 'minigame'), minigame }],
    },
  },
  background: [],
})

/** A mesa com a Ana e a Bia, e os gestos que as linhas da tabela juntam. */
function cenaDoJogo(jogo: Jogo, entrada: 'mestre' | 'pino') {
  const m = mesaComQueda(salao(jogo.minigame(entrada)), { Ana: 't-ana', Bia: 't-bia' })
  const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
  const chama = (...nomes: Nome[]): void => jogo.chama(m, nomes.map((nome) => m.idDe(nome)))
  const pronta = (...nomes: Nome[]): void => {
    for (const nome of nomes) if (!jogo.pronto(m.pagina(nome))) throw new Error(`o Pronto de ${nome} não saiu`)
    m.escoa()
  }
  const vida = (nome: Nome): NoMestre => PALAVRAS[jogo.lista(m)?.participantes.find((p) => p.nome === nome)?.status ?? ''] ?? 'fora da mesa'
  return {
    m,
    jogo,
    ana,
    bia,
    chama,
    pronta,
    vida,
    pede(): void {
      if (jogo.pede?.(ana) !== true) throw new Error('o pedido no pino não saiu')
      m.escoa()
    },
    fecha(): void {
      jogo.fecha(ana)
      m.escoa()
    },
    comeca: () => jogo.comeca(m),
    encerra: () => jogo.encerra(m),
    joga(...nomes: Nome[]): void {
      for (const nome of nomes) {
        jogo.joga(m, nome)
        m.escoa()
      }
    },
    /** As duas no meio do jogo. */
    noMeio(): void {
      chama('Ana', 'Bia')
      pronta('Ana', 'Bia')
      jogo.comeca(m)
      expect([vida('Ana'), jogo.tela(ana)]).toEqual(['jogando', 'jogo'])
    },
    /** O mestre chama a Ana outra vez: onde só cabe um jogo na mesa, encerra o de agora antes. */
    chamaDeNovo(): void {
      if (jogo.umPorVez) jogo.encerra(m)
      chama('Ana')
    },
  }
}
type Cena = ReturnType<typeof cenaDoJogo>

interface Linha {
  evento: string
  /** Os jogos em que a linha existe. Ausente = todos. */
  em?: (jogo: Jogo) => boolean
  entrada?: 'pino'
  acontece(cena: Cena): void
  /** O que o mestre acha dela (`null`: tanto faz) e o que a tela mostra. */
  fica(jogo: Jogo): [NoMestre | null, NaTela]
  /** E dali o Pronto dela ainda chega ao mestre. */
  apronta?: true
  /** E dali o mestre começa, e ela joga. */
  comeca?: true
  /** E a Bia, que ficou, joga até o fim: a mesa acaba sem esperar pela Ana. */
  aMesaAcaba?: true
}

const NO_CONVITE = (): [NoMestre, NaTela] => ['convidada', 'convite']
const FORA = (): [NoMestre, NaTela] => ['fora da mesa', 'fechada']
const PRONTA = (jogo: Jogo): [NoMestre, NaTela] => (jogo.esperaComecar ? ['pronta', 'pronta'] : ['jogando', 'jogo'])
const esperaComecar = (jogo: Jogo): boolean => jogo.esperaComecar
const temPedido = (jogo: Jogo): boolean => jogo.pede !== undefined
const oMestreManda = (jogo: Jogo): boolean => jogo.semOMestre !== true

const LINHAS: Linha[] = [
  { evento: 'o mestre chama', acontece: (c) => c.chama('Ana', 'Bia'), fica: NO_CONVITE, apronta: true },
  { evento: 'ela pede no pino', em: temPedido, entrada: 'pino', acontece: (c) => c.pede(), fica: NO_CONVITE, apronta: true },
  {
    evento: 'diz "Agora não"',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.fecha()
    },
    fica: FORA,
  },
  {
    evento: 'diz "Agora não", e o mestre chama de novo',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.fecha()
      c.chamaDeNovo()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'diz "Agora não", a rede cai sem o mestre ver, ele chama de novo, e ela volta',
    em: oMestreManda,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.fecha()
      c.ana.cai({ mestreViu: false })
      c.chamaDeNovo()
      c.ana.volta()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'diz "Agora não", e pede de novo no pino',
    em: temPedido,
    entrada: 'pino',
    acontece: (c) => {
      c.pede()
      c.fecha()
      c.pede()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'fica pronta',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
    },
    fica: PRONTA,
  },
  {
    evento: 'fica pronta, e fecha a tela',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.fecha()
    },
    fica: FORA,
  },
  {
    evento: 'fica pronta, fecha a tela, e o jogo começa',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.fecha()
      c.pronta('Bia')
      c.comeca()
      expect(c.vida('Bia')).toBe('jogando')
    },
    fica: FORA,
    aMesaAcaba: true,
  },
  { evento: 'o jogo começa', acontece: (c) => c.noMeio(), fica: () => ['jogando', 'jogo'] },
  {
    evento: 'fecha a tela no meio do jogo',
    acontece: (c) => {
      c.noMeio()
      c.fecha()
    },
    // Na pesca o cesto que ela tem já é o fim dela.
    fica: (jogo) => [jogo.nome === 'pesca' ? 'terminou' : 'fora da mesa', 'fechada'],
    aMesaAcaba: true,
  },
  {
    evento: 'cai no convite, e volta',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.ana.cai()
      c.ana.volta()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'cai no convite que pediu no pino, e volta',
    em: temPedido,
    entrada: 'pino',
    acontece: (c) => {
      c.pede()
      c.ana.cai()
      c.ana.volta()
    },
    // Onde só cabe um jogo na mesa, o convite que ela pediu fecha com ela fora: o pino não fica preso.
    fica: (jogo) => (jogo.umPorVez ? [null, 'fim'] : ['convidada', 'convite']),
  },
  {
    evento: 'o Pronto se perde na queda, e ela volta',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      expect(c.jogo.pronto(c.ana)).toBe(true)
      c.ana.cai()
      c.ana.volta()
    },
    // No tiro cada Pronto gasta uma tentativa: a tela volta ao convite, e ela decide.
    fica: (jogo) => (jogo.nome === 'tiro' ? ['convidada', 'convite'] : PRONTA(jogo)),
  },
  {
    evento: 'cai já pronta, e volta',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.ana.cai()
      c.ana.volta()
    },
    fica: PRONTA,
    comeca: true,
  },
  {
    evento: 'o "Agora não" se perde na queda, e ela volta',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.jogo.fecha(c.ana)
      c.ana.cai()
      c.ana.volta()
    },
    fica: FORA,
  },
  {
    evento: 'cai já pronta, fecha a tela fora do ar, e volta',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.ana.cai()
      c.jogo.fecha(c.ana)
      c.ana.volta()
    },
    fica: FORA,
  },
  {
    evento: 'cai no meio do jogo, e volta',
    acontece: (c) => {
      c.noMeio()
      c.ana.cai()
      c.ana.volta()
    },
    fica: (jogo) => jogo.voltaDoMeio,
  },
  {
    evento: 'cai no convite, e só volta depois de o jogo começar',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.ana.cai()
      c.pronta('Bia')
      c.comeca()
      c.ana.volta()
    },
    fica: () => ['fora da mesa', 'fim'],
    aMesaAcaba: true,
  },
  {
    evento: 'cai já pronta, e só volta depois de o jogo começar',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.ana.cai()
      c.pronta('Bia')
      c.comeca()
      c.ana.volta()
    },
    fica: () => ['fora da mesa', 'fim'],
    aMesaAcaba: true,
  },
  {
    evento: 'cai, o mestre encerra, e ela volta',
    em: oMestreManda,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.ana.cai()
      c.encerra()
      c.ana.volta()
    },
    fica: () => [null, 'fim'],
  },
  {
    evento: 'cai no convite, o mestre pausa e retoma com ela fora, e ela volta',
    // Só onde cada uma joga no seu tempo há pausa com gente ainda no convite.
    em: (jogo) => !jogo.esperaComecar && oMestreManda(jogo),
    acontece: (c) => {
      const pausa = (): void => c.m.entrega(c.jogo.nome === 'tiro' ? c.m.s.pausarTiro(PINO) : c.m.s.pausarPesca(PINO))
      const retoma = (): void => c.m.entrega(c.jogo.nome === 'tiro' ? c.m.s.retomarTiro(PINO) : c.m.s.retomarPesca(PINO))
      c.chama('Ana', 'Bia')
      pausa()
      c.ana.cai()
      retoma()
      c.ana.volta()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'recarrega a página no convite',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.ana.recarrega()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'recarrega a página já pronta',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.ana.recarrega()
    },
    fica: PRONTA,
    comeca: true,
  },
  {
    evento: 'recarrega a página no meio do jogo',
    acontece: (c) => {
      c.noMeio()
      c.ana.recarrega()
    },
    // Quem saiu não tem mais tela nenhuma para fechar: a página nova abre no mapa.
    fica: ({ voltaDoMeio: [mestre, tela] }) => [mestre, tela === 'fim' ? 'fechada' : tela],
  },
  {
    evento: 'diz "Agora não", e recarrega a página',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.fecha()
      c.ana.recarrega()
    },
    fica: FORA,
  },
  {
    evento: 'fica pronta, fecha a tela, e recarrega a página',
    em: esperaComecar,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.pronta('Ana')
      c.fecha()
      c.ana.recarrega()
    },
    fica: FORA,
  },
  {
    evento: 'é expulsa no convite',
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.m.entrega(c.m.s.kick('c-Ana-1'))
    },
    fica: FORA,
  },
  {
    evento: 'é expulsa no meio do jogo',
    acontece: (c) => {
      c.noMeio()
      c.m.entrega(c.m.s.kick('c-Ana-1'))
    },
    fica: FORA,
    aMesaAcaba: true,
  },
  {
    evento: 'o mestre encerra no convite',
    em: oMestreManda,
    acontece: (c) => {
      c.chama('Ana', 'Bia')
      c.encerra()
    },
    fica: () => [null, 'fim'],
  },
  {
    evento: 'o mestre encerra no meio do jogo',
    em: oMestreManda,
    acontece: (c) => {
      c.noMeio()
      c.encerra()
    },
    fica: () => [null, 'fim'],
  },
  {
    evento: 'termina, e o mestre chama de novo com o fim ainda na tela',
    acontece: (c) => {
      c.noMeio()
      c.joga('Ana')
      expect(c.jogo.tela(c.ana)).toBe('fim')
      c.chamaDeNovo()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
  {
    evento: 'cai no meio do jogo, volta, e o mestre chama de novo',
    acontece: (c) => {
      c.noMeio()
      c.ana.cai()
      c.ana.volta()
      c.chamaDeNovo()
    },
    fica: NO_CONVITE,
    apronta: true,
  },
]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
})
afterEach(() => {
  vi.useRealTimers()
})

describe.each(JOGOS)('a vida do convite: $nome', (jogo) => {
  it.each(LINHAS.filter((linha) => linha.em?.(jogo) ?? true))('$evento', (linha) => {
    const cena = cenaDoJogo(jogo, linha.entrada ?? 'mestre')
    linha.acontece(cena)
    const [mestre, tela] = linha.fica(jogo)
    expect({ mestre: mestre === null ? null : cena.vida('Ana'), tela: jogo.tela(cena.ana) }).toEqual({ mestre, tela })
    if (linha.apronta === true) {
      cena.pronta('Ana')
      expect(['pronta', 'jogando']).toContain(cena.vida('Ana'))
    }
    if (linha.comeca === true) {
      cena.pronta('Bia')
      cena.comeca()
      expect([cena.vida('Ana'), jogo.tela(cena.ana)]).toEqual(['jogando', 'jogo'])
    }
    if (linha.aMesaAcaba === true && jogo.mesaEspera) {
      cena.joga('Bia')
      expect(jogo.lista(cena.m)?.fase).toBe('fim')
    }
  })
})

/**
 * NENHUM CONVITE PRENDE: na tela de verdade de cada um, o "Agora não" e o Esc fecham, e o mestre vê que ela não vem.
 * O da pesca não tinha nem um nem outro, e a jogadora ficava com a tela por cima do mapa até o mestre encerrar.
 */
describe.each(JOGOS.filter((jogo) => jogo.mostra !== undefined))('a tela do convite recusa: $nome', (jogo) => {
  it.each(['Agora não', 'Esc'])('%s', (gesto) => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const cena = cenaDoJogo(jogo, 'mestre')
    cena.chama('Ana', 'Bia')
    const caixa = document.body.appendChild(document.createElement('div'))
    const raiz = createRoot(caixa)
    act(() => raiz.render(jogo.mostra?.(cena.ana) ?? null))
    const esc = (): void => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', cancelable: true })))
    // A tela sai com um fade curto antes de avisar a conexão.
    const espera = (): void => {
      act(() => void vi.advanceTimersByTime(1000))
      cena.m.escoa()
    }
    if (gesto === 'Esc') {
      // Com o "Ver como é" aberto por cima, o Esc é dele: o convite fica.
      const janela = document.body.appendChild(document.createElement('div'))
      janela.className = 'vce-janela'
      esc()
      espera()
      expect(jogo.tela(cena.ana)).toBe('convite')
      janela.remove()
      esc()
    } else {
      const botao = [...document.querySelectorAll('button')].find((b) => b.textContent === gesto)
      act(() => botao?.click())
    }
    espera()
    expect({ ana: cena.vida('Ana'), telaDaAna: jogo.tela(cena.ana), bia: cena.vida('Bia') }).toEqual({ ana: 'fora da mesa', telaDaAna: 'fechada', bia: 'convidada' })
    act(() => raiz.unmount())
    caixa.remove()
    vi.restoreAllMocks()
  })
})

/** O que a tela do jogo diz a quem está fora dela, com o jogo aberto na página de verdade. */
describe.each(JOGOS.filter((jogo) => ['fogo', 'bolha', 'pesca'].includes(jogo.nome)))('o jogo aberto e a página: $nome', (jogo) => {
  it('avisa que o motor liga (o mestre espera mais), e o aviso da viagem não cobre o placar', () => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const cena = cenaDoJogo(jogo, 'mestre')
    cena.chama('Ana', 'Bia')
    const motor = vi.spyOn(cena.ana.conexao, 'motorCarregando')
    const estado = cena.ana.estado()
    if (!estaNaMesa(estado)) throw new Error('a Ana deveria estar na mesa')
    const caixa = document.body.appendChild(document.createElement('div'))
    const raiz = createRoot(caixa)
    act(() =>
      raiz.render(
        <>
          {jogo.mostra?.(cena.ana)}
          <AvisoDeViagem state={estado} travel={{ id: 1, phase: 'moved' }} onDesistir={() => undefined} />
        </>,
      ),
    )
    // O fogo e a bolha ligam um motor que trava a página por segundos; a pesca não.
    expect(motor.mock.lastCall?.[0]).toBe(jogo.nome === 'pesca' ? undefined : true)
    // Só a bolha tem placar no meio do alto.
    expect(document.querySelector('.pp-notice--por-cima')?.classList.contains('pp-notice--abaixo-do-placar')).toBe(jogo.nome === 'bolha')
    act(() => raiz.unmount())
    expect(motor.mock.lastCall?.[0]).toBe(jogo.nome === 'pesca' ? undefined : false)
    caixa.remove()
    vi.restoreAllMocks()
  })
})
