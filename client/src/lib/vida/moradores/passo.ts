import type { MapData, Periodo, Prop, Wall } from '../../../types/map'
import { ehRenteAoPiso } from '../../../regras/interior/rentesAoPiso'
import { metaDaHora, naFestaNaHora, naLojaNaHora } from '../../../regras/moradia/agendaDoMorador'
import type { Leito } from '../../../regras/moradia/leitos'
import { meioDaCasinha } from '../../../regras/moradia/espacoDeParedes'
import { pontoNoLugar, type LugarDaCena, type ParteDoLugar } from '../../../regras/moradia/lugares'
import { camasGravadas, chaveDoMorador, moradiaDaCena, repartirAsCamas, type CasaComGente, type LojaComDono } from '../../../regras/moradia/quemMoraOnde'
import type { EventosNasCasas } from '../../../regras/populacao/eventosNaCena'
import type { PessoaDaLoja } from '../../../regras/populacao/loja/pessoas'
import { aguaDoPiso } from '../../../regras/populacao/rua/aguaDoPiso'
import { comOsMoveis } from '../../../regras/populacao/rua/paredesDaRua'
import { comABeiradaDoCeu } from '../../../regras/ceu/beirada'
import { comAsCasasDeParede } from '../../../regras/cidade/paredes'
import { paredesComVaoDasPortas } from '../../../regras/vaoDaPorta'
import { abismosDoMapa } from '../../abismoPintado'
import { ehParedeDoBarranco, paredesParaAndar } from '../../barranco'
import { novoAndarilho, tiqueDoAndarilho } from '../../caminhamento/andarilho'
import type { ConsultaDeCaminho } from '../../caminhamento/busca'
import { distanciaAoTraco, folgaDaParede, type MapaDoCaminho } from '../../caminhamento/malha'
import { primeiraPonte, type PassagemNoCaminho } from '../../caminhamento/passagens'
import { passoNaPonte, pontasLivres, type TravessiaDaPonte } from '../../caminhamento/travessia'
import { passagensDoCaminho } from '../../../regras/relevo/paredes'
import type { MotorDosNpcs, MudancaDePorta } from '../../caminhamento/tiqueDosNpcs'
import { faixaDoBarranco } from '../../caminhamento/faixaDoBarranco'
import { paredesDoNpc } from '../../obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../../pisos'
import { chaoDaGente } from '../assentosDaCena'
import { escadaPara } from '../escadas'
import { festaDoLugar } from '../../../regras/populacao/enfeites/festaViva'
import { alvoDoFazer } from '../gente/fazer'
import { chaveDoFigurante } from '../gente/passo'
import { comOPedaco, salaDaGente, salaDaVida, sortearPontoNaSala } from '../sala'
import { CORPO_DO_FIGURANTE, type Figurante, type Ponto, type Sorte, VELOCIDADE_DO_FIGURANTE, virar } from '../tipos'
import type { EstadoDoMorador, LugarNaLoja, MetaDoMorador, MoradorPreso } from './estado'

/*
 * O PASSO DOS MORADORES (População usa os cômodos, 26/12/2026): de dia cada um anda pela própria casa (abre porta, sobe
 * escada); quem cuida de loja vai ao balcão no horário dela e volta depois; à noite cada um vai para a sua cama e deita.
 * Diferente da gente de fundo (`gente/passo.ts`), que não sai da sala nem abre porta: aqui quem anda é o mesmo andarilho
 * da ficha com rotina (`lib/caminhamento/andarilho.ts`), com a mesma agenda e a mesma malha.
 * Os EVENTOS DA CIDADE (27/12/2026) mudam só o que cada um quer agora: na feira há mais gente na fila das lojas; no toque de recolher
 * ninguém tem loja, então cada um vai para casa (de noite, para a cama); na festa, parte dos que não trabalham vai à sala dela.
 * Os MÓVEIS E A ÁGUA (28/12/2026): ele contorna a mesa, o balcão, a banca e a água como a gente de fundo. Sem outro caminho (o
 * balcão de parede a parede, a cama cercada), passa por eles: indo à cama ou ao balcão, logo; passeando, só se o segundo ponto
 * sorteado também não serviu. O motivo de `preso` sai sempre da tentativa sem os móveis: ele diz porta trancada, e não mesa.
 * A PONTE DO RELEVO (31/12/2026): sem caminho pelo chão, ele vai à ponta dela e atravessa (`caminhamento/travessia.ts`).
 *
 * Puro: entra a cena, saem as pessoas e as portas mexidas. Quem não chega à cama ou ao balcão guarda o motivo (`preso`).
 */

export interface EntradaDosMoradores {
  sceneId: string
  map: MapData
  /** Os moradores do tique anterior (figurantes com `morador`). */
  moradores: readonly Figurante[]
  proximoId: number
  agora: number
  dtMs: number
  periodo: Periodo
  sorte: Sorte
  motor: MotorDosNpcs
  /** O que os eventos da cidade fazem com esta cena agora; `null` ou ausente = nenhum. */
  eventos?: EventosNasCasas | null
}

export interface PassoDosMoradores {
  moradores: Figurante[]
  proximoId: number
  portas: MudancaDePorta[]
}

/** A área que eles levam no `Figurante`: não é área de gente nenhuma. */
export const areaDaCasa = (casaId: string): string => `casa:${casaId}`

/** O deslize entre o lado da cama e ela. */
export const DESLIZE_DA_CAMA_MS = 700
/** Quando a hora muda, cada um sai num momento diferente, até isto depois: a rua não enche num tique só. */
const ESPERA_AO_MUDAR_MS = 9000
/** Parado entre dois passeios pela casa. */
const ESPERA_EM_CASA_MIN_MS = 5000
const ESPERA_EM_CASA_SORTEIO_MS = 14000
/** Quem não achou caminho tenta de novo depois disto. */
const TENTAR_DE_NOVO_MS = 20_000
/** Quanto olha a festa de um lugar antes de ir a outro. */
const ESPERA_NA_FESTA_MIN_MS = 9000
const ESPERA_NA_FESTA_SORTEIO_MS = 12_000
/** O lado da cama: a esta distância da beira dela, em casas. Mais que a folga do corpo, senão a cama que barra o seguraria ali. */
const LADO_DA_CAMA_CASAS = 0.35
/** Quantas vezes seguidas sem caminho até ele passar por cima dos móveis. */
const FALHAS_ATE_PASSAR = { cama: 1, balcao: 1, casa: 2, festa: 2 } as const satisfies Record<MetaDoMorador, number>
const GIRO_POR_SEGUNDO = 7
const TENTATIVAS_DO_PONTO = 8
/** Longe de todo objeto: nenhum é "o que ele está dentro". */
const FORA_DE_TUDO: Ponto = { x: Number.NEGATIVE_INFINITY, y: Number.NEGATIVE_INFINITY }

/** Um destino com o piso dele. */
interface Destino {
  readonly ponto: Ponto
  readonly piso: number
  /** Para onde olha ao chegar; ausente = como chegou. */
  readonly olha?: number
}

/** O que cada morador precisa saber neste tique. */
interface QuemE {
  readonly casa: string
  readonly n: number
  readonly lugar: LugarDaCena
  readonly leito: Leito | null
  readonly loja: LojaComDono | null
  /** Atende, ajuda, vigia ou espera na fila de uma loja (`regras/populacao/loja/pessoas.ts`). */
  readonly naLoja: LugarNaLoja | null
  /** As salas da festa, se ele vai a ela agora; `null` = não vai. */
  readonly festa: readonly string[] | null
}

/** O ponto cai em cima do móvel, com o giro dele. */
function emCimaDe(movel: Prop, p: Ponto): boolean {
  const giro = ((movel.rotation ?? 0) * Math.PI) / 180
  const [dx, dy] = [p.x - movel.x, p.y - movel.y]
  return Math.abs(Math.cos(giro) * dx + Math.sin(giro) * dy) < movel.width / 2 && Math.abs(Math.cos(giro) * dy - Math.sin(giro) * dx) < movel.height / 2
}

/** Uma vez por tique: as paredes de cada piso como o motor as vê. */
class Cena {
  private readonly mapas = new Map<number, MapaDoCaminho>()
  private readonly comMoveis = new Map<number, MapaDoCaminho>()
  private readonly moveis = new Map<number, readonly Prop[]>()
  private readonly pontes = new Map<MapaDoCaminho, readonly PassagemNoCaminho[]>()

  /** Quanto o corpo guarda de toda parede, e da terra do barranco. */
  private readonly folga: number

  constructor(readonly e: EntradaDosMoradores) {
    this.folga = folgaDaParede(CORPO_DO_FIGURANTE * e.map.grid, e.map.grid)
  }

  mapaDoMotor(piso: number): MapaDoCaminho {
    let mapa = this.mapas.get(piso)
    if (mapa === undefined) {
      const { map } = this.e
      // O barranco como na ficha, com o corpo deles: dão a volta, e só a rampa passa.
      const doChao = paredesParaAndar(comAsCasasDeParede(paredesComVaoDasPortas(mapaDoPiso(map, piso).walls), map, piso, null), map, piso, this.folga)
      const walls: Wall[] = comABeiradaDoCeu(paredesDoNpc(doChao, map.props, map.grid, piso, FORA_DE_TUDO, map.carimbos, abismosDoMapa(map)), map, piso, null)
      const barranco = faixaDoBarranco(map, piso, this.folga)
      mapa = { walls, grid: map.grid, width: map.width, height: map.height, ...(barranco === undefined ? {} : { barranco }) }
      this.mapas.set(piso, mapa)
    }
    return mapa
  }

  /** O mesmo com os móveis que a gente contorna: é por aqui que ele tenta primeiro. */
  mapaComMoveis(piso: number): MapaDoCaminho {
    let mapa = this.comMoveis.get(piso)
    if (mapa === undefined) {
      const base = this.mapaDoMotor(piso)
      const walls = comOsMoveis(base.walls, this.e.map, piso)
      mapa = walls === base.walls ? base : { ...base, walls }
      this.comMoveis.set(piso, mapa)
    }
    return mapa
  }

  /** Fora de cima de cama, mesa e balcão, onde ninguém para de pé. O tapete e o que é rente ao piso não contam. */
  foraDosMoveis(piso: number, p: Ponto): boolean {
    let moveis = this.moveis.get(piso)
    if (moveis === undefined) {
      moveis = this.e.map.props.filter((m) => m.mobilia !== undefined && pisoDe(m) === piso && !ehRenteAoPiso(m.mobilia))
      this.moveis.set(piso, moveis)
    }
    return !moveis.some((m) => emCimaDe(m, p))
  }

  /** As pontes do relevo que ligam dois chãos deste piso, com as pontas onde ele cabe. */
  pontesDe(piso: number, mapa: MapaDoCaminho): readonly PassagemNoCaminho[] {
    let pontes = this.pontes.get(mapa)
    if (pontes === undefined) {
      pontes = pontasLivres(passagensDoCaminho(this.e.map, piso), mapa.grid, (p) => this.livre(piso, p, mapa))
      this.pontes.set(mapa, pontes)
    }
    return pontes
  }

  /** O ponto cabe um corpo: longe de toda parede e móvel que barra e da terra do barranco (a linha dele já vem com a folga). */
  livre(piso: number, p: Ponto, mapa: MapaDoCaminho = this.mapaComMoveis(piso)): boolean {
    if (mapa.barranco?.dentro(p) === true) return false
    return mapa.walls.every((w) => !w.blocksMove || ehParedeDoBarranco(w.id) || distanciaAoTraco(p.x, p.y, w.x1, w.y1, w.x2, w.y2) >= this.folga)
  }
}


const metaDe = (quem: QuemE, periodo: Periodo): MetaDoMorador => (quem.festa === null ? metaDaHora(quem, periodo) : 'festa')

/** Ao lado da cama: dentro da casa e longe da parede; cama cercada, deita direto de onde se chega (o meio dela). */
export function ladoDaCama(cena: Cena, quem: QuemE, leito: Leito): Ponto {
  const cama = quem.lugar.camas.find((p) => p.id === leito.propId)
  if (cama === undefined) return { x: leito.x, y: leito.y }
  const { grid } = cena.e.map
  const giro = ((cama.rotation ?? 0) * Math.PI) / 180
  const [meiaL, meiaA] = [cama.width / 2 + LADO_DA_CAMA_CASAS * grid, cama.height / 2 + LADO_DA_CAMA_CASAS * grid]
  // No referencial da cama: os dois lados (o mais perto da vaga primeiro) e depois as pontas.
  const daVaga = Math.cos(giro) * (leito.x - cama.x) + Math.sin(giro) * (leito.y - cama.y) > 0 ? 1 : -1
  const lados: readonly Ponto[] = [{ x: meiaL * daVaga, y: 0 }, { x: -meiaL * daVaga, y: 0 }, { x: 0, y: meiaA }, { x: 0, y: -meiaA }]
  for (const l of lados) {
    const p = { x: cama.x + Math.cos(giro) * l.x - Math.sin(giro) * l.y, y: cama.y + Math.sin(giro) * l.x + Math.cos(giro) * l.y }
    if (pontoNoLugar(quem.lugar, leito.piso, p.x, p.y) && cena.livre(leito.piso, p)) return p
  }
  return { x: leito.x, y: leito.y }
}

function pontoNaParte(cena: Cena, parte: ParteDoLugar): Ponto | null {
  const { map, sorte } = cena.e
  if (parte.tipo === 'sala') {
    const sala = parte.salas[Math.floor(sorte() * parte.salas.length)] ?? parte.raiz
    const [daGente, viva] = [salaDaGente(map, sala.id), salaDaVida(map, sala.id)]
    if (daGente === null || viva === null) return null
    const folga = folgaDaParede(CORPO_DO_FIGURANTE * map.grid, map.grid)
    // Sala tomada de móveis: antes em cima de um do que fora de casa.
    return sortearPontoNaSala(daGente, folga, sorte, (p) => cena.foraDosMoveis(parte.piso, p)) ?? sortearPontoNaSala(viva, folga, sorte)
  }
  const casinhas = [...parte.casinhas]
  let emMovel: Ponto | null = null
  for (let k = 0; k < TENTATIVAS_DO_PONTO; k += 1) {
    const p = meioDaCasinha(parte.espaco, casinhas[Math.floor(sorte() * casinhas.length)] ?? 0)
    if (cena.livre(parte.piso, p) && cena.foraDosMoveis(parte.piso, p)) return p
    if (emMovel === null && cena.livre(parte.piso, p, cena.mapaDoMotor(parte.piso))) emMovel = p
  }
  return emMovel
}

/** Um ponto qualquer da casa: no piso em que ele está ou, com escada, em outro. */
function pontoDaCasa(cena: Cena, quem: QuemE, piso: number, aqui: Ponto): Destino | null {
  const servem = quem.lugar.partes.filter((p) => p.piso === piso || escadaPara(cena.e.map, piso, p.piso, aqui) !== null)
  const parte = servem[Math.floor(cena.e.sorte() * servem.length)] ?? quem.lugar.partes[0]
  const ponto = parte === undefined ? null : pontoNaParte(cena, parte)
  return parte === undefined || ponto === null ? null : { ponto, piso: parte.piso }
}

/** Um lugar na festa (na roda, diante do palco ou, sem enfeites, na frente do que há para ver), onde se chega da porta da sala; `null` = não há. */
function pontoDaFesta(cena: Cena, quem: QuemE): Destino | null {
  const { map, sorte } = cena.e
  const salas = quem.festa ?? []
  const salaId = salas[Math.floor(sorte() * salas.length)] ?? ''
  const chao = chaoDaGente(map, salaId)
  if (chao === null) return null
  const { alcance } = chao
  // A festa num pedaço da Sala fica nele: `zona` é a dela.
  const sala = comOPedaco(chao.sala, map.gente?.find((a) => a.sala === salaId && a.zona === cena.e.eventos?.festa?.zona)?.pedaco)
  const alvo = alvoDoFazer(map, sala, festaDoLugar(map, sala.sala.id) === null ? 'assiste' : 'festa', folgaDaParede(CORPO_DO_FIGURANTE * map.grid, map.grid), sorte, quem.n, (p) => alcance.chega(p) && cena.foraDosMoveis(sala.piso, p))
  return alvo === null ? null : { ponto: alvo.ponto, piso: sala.piso, ...(alvo.olha === undefined ? {} : { olha: alvo.olha }) }
}

function nascer(cena: Cena, quem: QuemE, id: number): Figurante | null {
  const { agora, sorte, periodo } = cena.e
  const meta = metaDe(quem, periodo)
  const comum = { id, area: areaDaCasa(quem.casa), angAlvo: null, vel: VELOCIDADE_DO_FIGURANTE * (0.8 + sorte() * 0.4), alvo: null, caminho: null, proximo: 0, aguardando: false, desisteEm: 0 }
  const estado = { casa: quem.casa, n: quem.n, cama: quem.leito?.chave ?? null, meta, desde: agora, trecho: null }
  if (meta === 'cama' && quem.leito !== null) {
    // A noite já caiu: ele está na cama, e não andando até ela na frente de todos.
    return { ...comum, x: quem.leito.x, y: quem.leito.y, ang: quem.leito.cabeca, esperaAte: 0, morador: { ...estado, piso: quem.leito.piso, fase: 'dorme' } }
  }
  const posto = meta === 'balcao' ? (quem.loja?.posto ?? null) : null
  if (posto !== null) return { ...comum, x: posto.x, y: posto.y, ang: posto.olha, esperaAte: 0, morador: { ...estado, piso: posto.piso, fase: 'atende' } }
  const naFesta = meta === 'festa' ? pontoDaFesta(cena, quem) : null
  if (naFesta !== null) {
    const { ponto, piso, olha } = naFesta
    return { ...comum, x: ponto.x, y: ponto.y, ang: olha ?? sorte() * Math.PI * 2, esperaAte: agora + sorte() * ESPERA_NA_FESTA_SORTEIO_MS, morador: { ...estado, piso, fase: 'anda' } }
  }
  const pisoDele = quem.leito?.piso ?? quem.lugar.pisos[0] ?? 0
  const parte = quem.lugar.partes.find((p) => p.piso === pisoDele) ?? quem.lugar.partes[0]
  const ponto = parte === undefined ? null : pontoNaParte(cena, parte)
  if (parte === undefined || ponto === null) return null
  return { ...comum, x: ponto.x, y: ponto.y, ang: sorte() * Math.PI * 2, esperaAte: agora + sorte() * ESPERA_EM_CASA_SORTEIO_MS, morador: { ...estado, piso: parte.piso, fase: 'anda' } }
}

type Destinar = (m: EstadoDoMorador) => Destino | null

/** Anda um tique rumo ao destino da meta; `chegou` diz que está nele. */
function andar(cena: Cena, parado: Figurante, m: EstadoDoMorador, destinar: Destinar, portas: MudancaDePorta[]): { f: Figurante; m: EstadoDoMorador; chegou: boolean } {
  const { agora, dtMs, motor, map, sceneId } = cena.e
  const { agenda } = motor
  const chave = chaveDoFigurante(sceneId, parado.id)
  const passo = (parado.vel * map.grid * dtMs) / 1000
  if (parado.ponte?.nela === true) return { f: emCimaDaPonte(parado, parado.ponte, passo, dtMs), m, chegou: false }
  const raio = CORPO_DO_FIGURANTE * map.grid
  const desvia = (m.semCaminho ?? 0) < FALHAS_ATE_PASSAR[m.meta]
  const mapa = desvia ? cena.mapaComMoveis(m.piso) : cena.mapaDoMotor(m.piso)
  let f = parado
  let atual = m
  if (atual.trecho === null) {
    const destino = destinar(atual)
    if (destino === null) return { f: { ...f, esperaAte: agora + TENTAR_DE_NOVO_MS }, m: atual, chegou: false }
    f = { ...f, olhaNoAlvo: destino.olha }
    const escada = destino.piso === atual.piso ? null : escadaPara(map, atual.piso, destino.piso, f)
    if (destino.piso !== atual.piso && escada === null) {
      const preso: MoradorPreso | undefined = atual.meta === 'cama' || atual.meta === 'balcao' ? { meta: atual.meta, motivo: 'sem-escada', portas: [] } : undefined
      return { f: { ...f, esperaAte: agora + TENTAR_DE_NOVO_MS }, m: { ...atual, ...(preso === undefined ? {} : { preso }) }, chegou: false }
    }
    const { escadaPara: _velha, deixou = [], ...resto } = atual
    const para = escada?.ponto ?? destino.ponto
    // Do outro lado da garganta: este trecho vai só até a ponta da ponte, e a escada fica para depois dela.
    const ponte = primeiraPonte(agenda.cache.malhaPara(mapa, raio), mapa.walls, cena.pontesDe(atual.piso, mapa), f, para)
    f = ponte === null ? semPonte(f) : { ...f, ponte: { id: ponte.id, sai: ponte.sai, nela: false } }
    atual = { ...resto, trecho: novoAndarilho(ponte?.entra ?? para, f, deixou), ...(escada === null || ponte !== null ? {} : { escadaPara: escada.piso }) }
  }
  const trecho = atual.trecho
  if (trecho === null) return { f, m: atual, chegou: false }
  const falhas = atual.semCaminho ?? 0
  const agua = desvia ? aguaDoPiso(map, atual.piso) : null
  /** Pelo chão seco, enquanto ele desvia. */
  const seco = (pedido: ConsultaDeCaminho): ConsultaDeCaminho => (agua === null ? pedido : { ...pedido, mascara: (x, y) => !agua(Math.floor(x / map.grid), Math.floor(y / map.grid)) })
  const mundo = { aqui: { x: f.x, y: f.y }, agora, passo, malha: agenda.cache.malhaPara(mapa, raio), paredes: mapa.walls, fichas: [] }
  let resposta = trecho.aguardando ? agenda.pegar(chave) : undefined
  const perdido = trecho.aguardando && resposta === undefined && !agenda.pendente(chave)
  let tique = tiqueDoAndarilho(perdido ? { ...trecho, aguardando: false } : trecho, mundo, resposta)
  if (tique.pedido !== null) {
    agenda.pedir(chave, mapa, raio, seco(tique.pedido))
    // O motor sem relógio (teste) responde já; o do app responde nos próximos tiques, no orçamento dele.
    if (motor.orcamentoDoTique === Number.POSITIVE_INFINITY) {
      agenda.rodar(motor.orcamentoDoTique)
      resposta = agenda.pegar(chave)
      if (resposta !== undefined) tique = tiqueDoAndarilho(tique.andarilho, mundo, resposta)
      if (tique.pedido !== null) agenda.pedir(chave, mapa, raio, seco(tique.pedido))
    }
  }
  for (const acao of tique.acoes) portas.push({ wallId: acao.wallId, aberta: acao.tipo === 'abrir' })
  const { para } = tique
  const mexeu = para.x !== f.x || para.y !== f.y
  const rumo = mexeu ? Math.atan2(para.y - f.y, para.x - f.x) : f.ang
  const giro = (GIRO_POR_SEGUNDO * dtMs) / 1000
  const andou: Figurante = { ...f, x: para.x, y: para.y, ang: f.ang + Math.max(-giro, Math.min(giro, virar(f.ang, rumo))) }
  const { fim } = tique.andarilho
  // Os móveis ou a água fecham o caminho: larga o trecho já, e o próximo tique escolhe outro ponto ou passa por cima.
  if (desvia && (fim?.tipo === 'desistiu' || (fim === null && tique.andarilho.falhas > 0))) {
    agenda.cancelar(chave)
    const { escadaPara: _escada, ...semEscada } = atual
    return { f: semPonte(andou), m: { ...semEscada, ...largarTrecho({ trecho: tique.andarilho }), semCaminho: falhas + 1 }, chegou: false }
  }
  if (fim === null) return { f: andou, m: { ...atual, trecho: tique.andarilho }, chegou: false }
  if (fim.tipo === 'desistiu') {
    const semTrecho = { ...semFalhas(atual), ...largarTrecho({ trecho: tique.andarilho }) }
    if (atual.meta === 'casa') return { f: { ...semPonte(andou), esperaAte: agora + ESPERA_EM_CASA_MIN_MS }, m: semTrecho, chegou: false }
    // Não chegar à festa não é problema para o mestre resolver: ele tenta de novo depois.
    if (atual.meta === 'festa') return { f: { ...semPonte(andou), esperaAte: agora + TENTAR_DE_NOVO_MS }, m: semTrecho, chegou: false }
    return { f: { ...semPonte(andou), esperaAte: agora + TENTAR_DE_NOVO_MS }, m: { ...semTrecho, preso: { meta: atual.meta, motivo: fim.motivo, portas: fim.portas } }, chegou: false }
  }
  // Está na ponta da ponte: o próximo tique já é em cima dela.
  if (andou.ponte !== undefined) return { f: { ...andou, ponte: { ...andou.ponte, nela: true } }, m: { ...semFalhas(atual), ...largarTrecho({ trecho: tique.andarilho }) }, chegou: false }
  if (atual.escadaPara !== undefined) {
    // Subiu (ou desceu): no mesmo ponto, no outro piso, como a ficha. O trecho seguinte sai daqui.
    const { escadaPara, ...resto } = atual
    return { f: andou, m: { ...semFalhas(resto), piso: escadaPara, ...largarTrecho({ trecho: tique.andarilho }) }, chegou: false }
  }
  return { f: andou, m: { ...semFalhas(atual), ...largarTrecho({ trecho: tique.andarilho }) }, chegou: true }
}

function semPonte(f: Figurante): Figurante {
  if (f.ponte === undefined) return f
  const { ponte: _passou, ...resto } = f
  return resto
}

/** Em cima da ponte ele vai reto até o outro lado: as paredes do piso são as de quem está embaixo. */
function emCimaDaPonte(f: Figurante, { sai }: TravessiaDaPonte, passo: number, dtMs: number): Figurante {
  const { para, chegou } = passoNaPonte(f, sai, passo)
  const giro = (GIRO_POR_SEGUNDO * dtMs) / 1000
  const ang = f.ang + Math.max(-giro, Math.min(giro, virar(f.ang, Math.atan2(sai.y - f.y, sai.x - f.x))))
  const andou = { ...f, x: para.x, y: para.y, ang }
  return chegou ? semPonte(andou) : andou
}

function semFalhas(m: EstadoDoMorador): EstadoDoMorador {
  if (m.semCaminho === undefined) return m
  const { semCaminho: _falhas, ...resto } = m
  return resto
}

function semPreso(m: EstadoDoMorador): EstadoDoMorador {
  if (m.preso === undefined) return m
  const { preso: _solto, ...resto } = m
  return resto
}

/** Sem trecho, lembrando as portas que ele abriu e ainda não fechou: o trecho seguinte as fecha. */
function largarTrecho(m: Pick<EstadoDoMorador, 'trecho' | 'deixou'>): Pick<EstadoDoMorador, 'trecho' | 'deixou'> {
  const { trecho } = m
  return trecho === null ? { trecho: null, deixou: m.deixou ?? [] } : { trecho: null, deixou: [...new Set([...trecho.fechar, ...trecho.abertas])] }
}

/** Desliza entre `de` e `ate`; `fim` = o deslize acabou. */
function deslizar(f: Figurante, m: EstadoDoMorador, agora: number): { f: Figurante; fim: boolean } {
  const { de, ate } = m
  if (de === undefined || ate === undefined) return { f, fim: true }
  const t = Math.min(1, (agora - m.desde) / DESLIZE_DA_CAMA_MS)
  const suave = t * t * (3 - 2 * t)
  return { f: { ...f, x: de.x + (ate.x - de.x) * suave, y: de.y + (ate.y - de.y) * suave }, fim: t >= 1 }
}

/** Levanta da cama: desliza até o lado dela (a cama que saiu do mapa: levanta onde está). */
function levantar(cena: Cena, f: Figurante, m: EstadoDoMorador, lado: Ponto): Figurante {
  return { ...f, esperaAte: 0, morador: { ...m, fase: 'levanta', desde: cena.e.agora, de: { x: f.x, y: f.y }, ate: lado, trecho: null } }
}

/**
 * A hora mudou o que ele quer: cada um muda num momento seu (`mudaEm`), e até lá segue no que fazia. Trocada a meta, o
 * caminho velho é largado.
 */
function comMetaDaHora(cena: Cena, f: Figurante, m: EstadoDoMorador, quer: MetaDoMorador): { f: Figurante; m: EstadoDoMorador; trocou: boolean } {
  const { agora, sorte, motor, sceneId } = cena.e
  const { mudaEm, ...resto } = m
  if (quer === m.meta) return { f, m: mudaEm === undefined ? m : resto, trocou: false }
  // Quem já foi atendido sai na hora: o de trás anda para o lugar dele.
  const daFila = m.naLoja?.papel === 'fila'
  if (mudaEm === undefined && !daFila) return { f, m: { ...m, mudaEm: agora + sorte() * ESPERA_AO_MUDAR_MS }, trocou: false }
  if (mudaEm !== undefined && agora < mudaEm) return { f, m, trocou: false }
  motor.agenda.cancelar(chaveDoFigurante(sceneId, f.id))
  const { escadaPara: _escada, ...semEscada } = semFalhas(semPreso(resto))
  return { f: { ...f, esperaAte: 0 }, m: { ...semEscada, meta: quer, ...largarTrecho(m) }, trocou: true }
}

/** Um tique de um morador. */
function mover(cena: Cena, antes: Figurante, estado: EstadoDoMorador, quem: QuemE, portas: MudancaDePorta[]): Figurante {
  const { agora, sorte, periodo } = cena.e
  const { leito } = quem
  const camaDele = leito?.chave ?? null
  const mudouDeCama = estado.cama !== camaDele
  const pronto = comMetaDaHora(cena, antes, mudouDeCama ? { ...estado, cama: camaDele, trecho: null } : estado, metaDe(quem, periodo))
  const { f, m } = pronto
  const ficar = (): Figurante => (f === antes && m === antes.morador ? antes : { ...f, morador: m })

  if (m.fase === 'dorme' || m.fase === 'deita') {
    // A cama saiu do mapa ou virou de outro: ele levanta onde está e procura a que tem agora.
    if (mudouDeCama) return levantar(cena, f, m, { x: f.x, y: f.y })
    if (m.meta !== 'cama' || leito === null) return levantar(cena, f, m, leito === null ? { x: f.x, y: f.y } : ladoDaCama(cena, quem, leito))
    // A cama foi arrastada: quem dorme vai junto.
    if (m.fase === 'dorme') return f.x === leito.x && f.y === leito.y && f.ang === leito.cabeca ? ficar() : { ...f, x: leito.x, y: leito.y, ang: leito.cabeca, morador: m }
  }
  if (m.fase === 'deita' || m.fase === 'levanta') {
    const passo = deslizar(f, m, agora)
    if (!passo.fim) return { ...passo.f, morador: m }
    const { de: _de, ate: _ate, ...solto } = m
    return { ...passo.f, morador: { ...solto, fase: m.fase === 'deita' ? 'dorme' : 'anda', desde: agora } }
  }
  const posto = quem.loja?.posto ?? null
  if (m.fase === 'atende' && m.meta === 'balcao' && posto !== null && Math.hypot(posto.x - f.x, posto.y - f.y) < 1) return ficar()
  if (f.esperaAte > agora) return ficar()

  const destinar: Destinar = (dele) => {
    if (dele.meta === 'balcao') return posto === null ? null : { ponto: { x: posto.x, y: posto.y }, piso: posto.piso }
    if (dele.meta === 'cama' && leito !== null) return { ponto: ladoDaCama(cena, quem, leito), piso: leito.piso }
    if (dele.meta === 'festa') return pontoDaFesta(cena, quem)
    return pontoDaCasa(cena, quem, dele.piso, f)
  }
  const andou = andar(cena, f, m.fase === 'anda' ? m : { ...m, fase: 'anda' }, destinar, portas)
  if (!andou.chegou) return { ...andou.f, morador: andou.m }
  const chegou = semPreso(andou.m)
  if (m.meta === 'balcao' && posto !== null) return { ...andou.f, ang: posto.olha, morador: { ...chegou, fase: 'atende', desde: agora } }
  if (m.meta === 'cama' && leito !== null) {
    return { ...andou.f, ang: leito.cabeca, morador: { ...chegou, fase: 'deita', desde: agora, de: { x: andou.f.x, y: andou.f.y }, ate: { x: leito.x, y: leito.y } } }
  }
  if (m.meta === 'festa') return { ...andou.f, ang: andou.f.olhaNoAlvo ?? andou.f.ang, esperaAte: agora + ESPERA_NA_FESTA_MIN_MS + sorte() * ESPERA_NA_FESTA_SORTEIO_MS, morador: chegou }
  return { ...andou.f, esperaAte: agora + ESPERA_EM_CASA_MIN_MS + sorte() * ESPERA_EM_CASA_SORTEIO_MS, morador: chegou }
}

/** A cama de cada um: a gravada no mapa manda; quem ainda não tem uma gravada fica com a que já usava nesta sessão. */
function camasDaCasa({ casa, livres, quem }: CasaComGente, daChave: ReadonlyMap<string, Figurante>): Map<number, Leito> {
  const vagas = new Set(livres.map((l) => l.chave))
  const tinham = new Map([...camasGravadas(casa, quem)].filter(([, cama]) => vagas.has(cama)))
  const tomadas = new Set(tinham.values())
  for (const n of quem) {
    const cama = tinham.has(n) ? null : (daChave.get(chaveDoMorador({ casa: casa.id, n }))?.morador?.cama ?? null)
    if (cama !== null && !tomadas.has(cama)) tinham.set(n, cama)
  }
  return repartirAsCamas(livres, quem, tinham)
}

/**
 * Quem é quem depois de uma mudança na planta. A pessoa é a que dorme naquela cama: a casa que virou duas (ou as duas que
 * viraram uma) troca o número dos moradores, e não as pessoas. Depois vale o número, e por fim quem já está ali dentro.
 */
function reconhecer(moradores: readonly Figurante[], daChave: ReadonlyMap<string, Figurante>, pedidos: readonly QuemE[]): Map<QuemE, Figurante> {
  const daCama = new Map(moradores.flatMap((f) => (f.morador?.cama == null ? [] : [[f.morador.cama, f] as const])))
  const achados = new Map<QuemE, Figurante>()
  const usados = new Set<Figurante>()
  const achar = (qual: (quem: QuemE) => Figurante | undefined): void => {
    for (const quem of pedidos) {
      const f = achados.has(quem) ? undefined : qual(quem)
      if (f === undefined || usados.has(f)) continue
      achados.set(quem, f)
      usados.add(f)
    }
  }
  achar(({ leito }) => (leito === null ? undefined : daCama.get(leito.chave)))
  achar((quem) => daChave.get(chaveDoMorador(quem)))
  if (achados.size < pedidos.length && usados.size < moradores.length) {
    achar(({ lugar }) => moradores.find((f) => !usados.has(f) && f.morador !== undefined && pontoNoLugar(lugar, f.morador.piso, f.x, f.y)))
  }
  return achados
}

/** A mesma pessoa, com a casa e o número que tem agora. */
function comNumero(f: Figurante, morador: EstadoDoMorador, { casa, n }: QuemE): { f: Figurante; m: EstadoDoMorador } {
  if (morador.casa === casa && morador.n === n) return { f, m: morador }
  const m = { ...morador, casa, n }
  return { f: { ...f, area: areaDaCasa(casa), morador: m }, m }
}

const naLojaDe = (p: PessoaDaLoja | undefined): LugarNaLoja | null => (p === undefined ? null : { lojaId: p.lojaId, papel: p.papel, lugar: p.lugar })

/** A pessoa com o que ela faz na loja agora; nada mudou, a MESMA. */
function comLugarNaLoja(f: Figurante, agora: LugarNaLoja | null): Figurante {
  const { morador } = f
  if (morador === undefined) return f
  const { naLoja: antes, ...resto } = morador
  if (agora === null) return antes === undefined ? f : { ...f, morador: resto }
  return antes?.lojaId === agora.lojaId && antes.papel === agora.papel && antes.lugar === agora.lugar ? f : { ...f, morador: { ...resto, naLoja: agora } }
}


/** Um tique dos moradores da cena. Sem casa ligada, ninguém. */
export function passoDosMoradores(e: EntradaDosMoradores): PassoDosMoradores {
  const { casas } = moradiaDaCena(e.map)
  const daChave = new Map<string, Figurante>()
  for (const f of e.moradores) if (f.morador !== undefined) daChave.set(chaveDoMorador(f.morador), f)
  // Quem atende, a equipe e a fila: cada um com o lugar dele no balcão.
  const daLoja = naLojaNaHora(e.map, e.periodo, e.agora, e.eventos ?? null)
  const vao = naFestaNaHora(casas, daLoja, e.periodo, e.eventos ?? null)
  const cena = new Cena(e)
  const moradores: Figurante[] = []
  const portas: MudancaDePorta[] = []
  let proximoId = e.proximoId
  // A casa aberta não tem lugar: os moradores dela ficam guardados no mapa e nascem de novo quando ela fechar.
  const pedidos = casas.flatMap((c) => {
    const { casa, lugar, quem } = c
    if (lugar === null) return []
    const camas = camasDaCasa(c, daChave)
    return quem.map((n): QuemE => {
      const chave = chaveDoMorador({ casa: casa.id, n })
      const pessoa = daLoja.get(chave)
      return { casa: casa.id, n, lugar, leito: camas.get(n) ?? null, loja: pessoa?.loja ?? null, naLoja: naLojaDe(pessoa), festa: vao.has(chave) ? (e.eventos?.festa?.salas ?? null) : null }
    })
  })
  const eram = reconhecer(e.moradores, daChave, pedidos)
  const foram = new Set(e.moradores)
  for (const quem of pedidos) {
    const antes = eram.get(quem)
    if (antes?.morador !== undefined) {
      foram.delete(antes)
      const { f, m } = comNumero(antes, antes.morador, quem)
      moradores.push(comLugarNaLoja(mover(cena, f, m, quem, portas), quem.naLoja))
      continue
    }
    const novo = nascer(cena, quem, proximoId)
    if (novo === null) continue
    moradores.push(comLugarNaLoja(novo, quem.naLoja))
    proximoId += 1
  }
  // Quem não mora mais (a casa saiu, diminuiu) larga o pedido de caminho.
  for (const f of foram) e.motor.agenda.cancelar(chaveDoFigurante(e.sceneId, f.id))
  return { moradores, proximoId, portas }
}
