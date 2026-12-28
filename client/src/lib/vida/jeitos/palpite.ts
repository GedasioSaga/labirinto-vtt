import type { MapData, Periodo, Prop, Token } from '../../../types/map'
import type { DiaDaFicha, FazerDoDia, JeitoDaFicha, JeitoSalvo, LinhaDoDia, OndeDoDia, PontoDoDia } from '../../../types/mapa/diaDaFicha'
import { fazDoJeito, rondaDoJeitoSalvo } from '../../../regras/vida/meusJeitos'
import type { VidaDaFicha } from '../../../types/mapa/vida'
import { CAMINHO_DO_PALPITE, linhaDoPeriodo, MOVEIS_TESTADOS, PALPITE_CASAS, PERTO_DO_BICHO_CASAS, RONDA_DE_FABRICA } from '../../../regras/vida/jeitos'
import { acharCaminhoNaMalha } from '../../caminhamento/busca'
import { entradaDaFicha, raioDaFicha } from '../../caminhamento/daFicha'
import { criarMalha, folgaDaParede } from '../../caminhamento/malha'
import { pisoDe } from '../../pisos'
import { pontoLivre, salaDaVida, salaOnde } from '../sala'
import { movelServe, vagasDoMovel } from './moveis'

/**
 * O PALPITE (R2.2 da rotina de NPC): ao receber um jeito, o programa sugere onde a ficha faz cada coisa do dia dela,
 * pelo que o mapa já tem. Como no protótipo (`vida.js`, `palpite` e `rondaPalpite`):
 * - trabalha, atende, conversa e dorme: o móvel que serve mais perto, a até `PALPITE_CASAS` em linha reta, com
 *   caminho livre de até 1,5 vez isso, livre naquela hora; ela fica de pé ao lado dele;
 * - ronda: até 5 pontos espalhados na sala dela, a até 9 casas;
 * - passeia: a sala dela (o bicho: até 6 casas de onde está); fica: onde está.
 * Nunca escolhe sala secreta (a não ser a dela) nem lugar atrás de porta trancada (o caminho não passa). Não achou:
 * fica onde está, e a frase diz o que faltou. Puro e sem sorteio: o mesmo mapa dá o mesmo palpite.
 */

export interface PalpiteDoDia {
  dia: DiaDaFicha
  /** O que ela faz e não achou móvel (fica onde está): a tela diz "Não achei onde dorme". */
  faltou: FazerDoDia[]
}

interface Contexto {
  map: MapData
  token: Token
  piso: number
  aqui: PontoDoDia
  salaDela: string | null
  /** O caminho de onde ela está até `para`, em px; `null` = não passa (parede, porta trancada). */
  caminho: (para: PontoDoDia) => number | null
}

function contextoDe(map: MapData, token: Token): Contexto {
  const piso = pisoDe(token)
  const aqui = { x: token.x, y: token.y }
  const entrada = entradaDaFicha(map, token.id)
  const malha = entrada === null ? null : criarMalha(entrada.mapa, entrada.raio)
  const caminho = (para: PontoDoDia): number | null => {
    if (entrada === null || malha === null) return null
    const r = acharCaminhoNaMalha(malha, entrada.mapa.walls, { de: aqui, para, fichas: [] })
    return r.tipo === 'caminho' ? r.comprimento : null
  }
  return { map, token, piso, aqui, salaDela: salaOnde(map, aqui, piso), caminho }
}

/** A sala do ponto é secreta e não é a dela: o palpite não vai lá. */
function salaProibida(c: Contexto, ponto: PontoDoDia): boolean {
  const sala = salaOnde(c.map, ponto, c.piso)
  if (sala === null || sala === c.salaDela) return false
  return c.map.regions.some((r) => r.id === sala && r.secret === true)
}

/** Os lugares de pé ao lado do móvel (embaixo, em cima, à esquerda, à direita), na mesma sala dele. */
function ladosDoMovel(c: Contexto, prop: Prop): PontoDoDia[] {
  const deitado = Math.abs(((prop.rotation ?? 0) % 180) - 90) < 1
  const meiaL = (deitado ? prop.height : prop.width) / 2
  const meiaA = (deitado ? prop.width : prop.height) / 2
  const folga = c.map.grid * 0.75
  const salaDoMovel = salaOnde(c.map, prop, c.piso)
  return [
    { x: prop.x, y: prop.y + meiaA + folga },
    { x: prop.x, y: prop.y - meiaA - folga },
    { x: prop.x - meiaL - folga, y: prop.y },
    { x: prop.x + meiaL + folga, y: prop.y },
  ].filter((p) => salaOnde(c.map, p, c.piso) === salaDoMovel)
}

/** Quantas fichas com vida já usam o móvel `id` na hora `periodo` (ela mesma não conta). */
function usoDoMovel(c: Contexto, id: string, periodo: Periodo): number {
  let n = 0
  for (const t of c.map.tokens) {
    if (t.id === c.token.id || t.vida?.dia === undefined) continue
    const onde = linhaDoPeriodo(t.vida.dia, periodo).onde
    if (onde.t === 'movel' && onde.id === id) n += 1
  }
  return n
}

function movelPerto(c: Contexto, faz: FazerDoDia, periodo: Periodo, base: PontoDoDia): OndeDoDia | null {
  const limite = PALPITE_CASAS * c.map.grid
  const candidatos = c.map.props
    .filter((p) => (p.piso ?? 0) === c.piso && p.hidden !== true && movelServe(p, faz))
    .map((p) => ({ p, reto: Math.hypot(p.x - base.x, p.y - base.y) }))
    .filter(({ p, reto }) => reto <= limite && !salaProibida(c, p) && usoDoMovel(c, p.id, periodo) < vagasDoMovel(faz))
    .sort((a, b) => a.reto - b.reto)
    .slice(0, MOVEIS_TESTADOS)
  for (const { p } of candidatos) {
    for (const lado of ladosDoMovel(c, p)) {
      const comprimento = c.caminho(lado)
      if (comprimento !== null && comprimento <= limite * CAMINHO_DO_PALPITE) return { t: 'movel', id: p.id, x: Math.round(lado.x), y: Math.round(lado.y) }
    }
  }
  return null
}

/** A ronda de fábrica: o ponto dela e os mais espalhados da sala, em volta (a ordem do relógio). */
function rondaPerto(c: Contexto): OndeDoDia | null {
  const sala = c.salaDela === null ? null : salaDaVida(c.map, c.salaDela)
  if (sala === null) return null
  const g = c.map.grid
  const folga = folgaDaParede(raioDaFicha(c.token, g), g)
  const raio = RONDA_DE_FABRICA.raioCasas
  const livres: PontoDoDia[] = []
  const cx = Math.floor(c.aqui.x / g)
  const cy = Math.floor(c.aqui.y / g)
  for (let y = cy - raio; y <= cy + raio; y += 1) {
    for (let x = cx - raio; x <= cx + raio; x += 1) {
      const p = { x: (x + 0.5) * g, y: (y + 0.5) * g }
      if (Math.hypot(p.x - c.aqui.x, p.y - c.aqui.y) <= raio * g && pontoLivre(sala, p, folga)) livres.push(p)
    }
  }
  const pontos: PontoDoDia[] = [c.aqui]
  const espaco = RONDA_DE_FABRICA.espacoCasas * g
  while (pontos.length < RONDA_DE_FABRICA.pontos) {
    let melhor: PontoDoDia | null = null
    let maior = 0
    for (const p of livres) {
      const d = Math.min(...pontos.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))
      if (d > maior) {
        maior = d
        melhor = p
      }
    }
    if (melhor === null || maior < espaco) break
    const alvo = melhor
    livres.splice(livres.indexOf(alvo), 1)
    if (c.caminho(alvo) !== null) pontos.push(alvo)
  }
  if (pontos.length < 2) return null
  const mx = pontos.reduce((s, p) => s + p.x, 0) / pontos.length
  const my = pontos.reduce((s, p) => s + p.y, 0) / pontos.length
  const emVolta = [...pontos].sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx))
  return { t: 'ronda', pontos: emVolta.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })) }
}

function ondeFaz(c: Contexto, jeito: JeitoDaFicha, faz: FazerDoDia, periodo: Periodo): OndeDoDia | null {
  if (faz === 'fica') return { t: 'ponto', ...c.aqui }
  if (faz === 'ronda') return rondaPerto(c)
  if (faz === 'passeia') {
    if (jeito === 'bicho' || c.salaDela === null) return { t: 'perto', ...c.aqui, raio: PERTO_DO_BICHO_CASAS }
    return { t: 'sala', id: c.salaDela }
  }
  return movelPerto(c, faz, periodo, c.aqui)
}

/**
 * O palpite do dia inteiro da ficha `token` com o jeito `jeito`. Com um jeito de "Meus jeitos" (R2.4), o que faz em
 * cada hora é o dele, e a ronda desenhada anda o mesmo desenho a partir de onde a ficha está, se cada ponto tiver caminho;
 * senão, a ronda do palpite.
 */
export function palpiteDoDia(map: MapData, token: Token, jeito: JeitoDaFicha, salvo?: JeitoSalvo): PalpiteDoDia {
  const c = contextoDe(map, token)
  const faltou: FazerDoDia[] = []
  const fazes = fazDoJeito(jeito, salvo)
  const rondaSalva = salvo === undefined ? null : rondaDoJeitoSalvo(salvo, c.aqui, map.grid)
  const rondaDesenhada: OndeDoDia | null = rondaSalva !== null && rondaSalva.every((p) => c.caminho(p) !== null) ? { t: 'ronda', pontos: rondaSalva, desenhada: true } : null
  const linha = (periodo: Periodo): LinhaDoDia => {
    const faz = fazes[periodo]
    const onde = faz === 'ronda' && rondaDesenhada !== null ? rondaDesenhada : ondeFaz(c, jeito, faz, periodo)
    if (onde === null && !faltou.includes(faz)) faltou.push(faz)
    return { faz, onde: onde ?? { t: 'ponto', ...c.aqui } }
  }
  const dia = linha('dia')
  const tarde = linha('tarde')
  const noite = linha('noite')
  return { dia: salvo?.sempreIgual === true ? { dia, tarde, noite, sempreIgual: true } : { dia, tarde, noite }, faltou }
}

/**
 * A vida da ficha com o jeito novo e o dia do palpite. A sala do R0, o "Cone de visão" e as falas da ficha ficam; a atenção, a cor
 * e o jeito guardado de antes saem (R2.4): o jeito de fábrica volta ao normal, e o de "Meus jeitos" traz os dele.
 */
export function vidaComJeito(map: MapData, token: Token, jeito: JeitoDaFicha, salvo?: JeitoSalvo): { vida: VidaDaFicha; faltou: FazerDoDia[] } {
  const { dia, faltou } = palpiteDoDia(map, token, jeito, salvo)
  const antes = token.vida ?? {}
  const vida: VidaDaFicha = { ...(antes.sala === undefined ? {} : { sala: antes.sala }), jeito, dia, ...(antes.cone === undefined ? {} : { cone: antes.cone }), ...(antes.falas === undefined ? {} : { falas: antes.falas }) }
  if (salvo !== undefined) {
    vida.meuJeito = salvo.id
    if (salvo.atencao !== undefined) vida.atencao = salvo.atencao
    if (salvo.cor !== undefined) vida.cor = salvo.cor
  }
  return { vida, faltou }
}
