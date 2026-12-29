import type { MapData, Token } from '../../types/map'
import type { AoFlagrar } from '../../types/mapa/vida'
import { estaCongelada } from '../../regras/congelado'
import { atravessaOBarranco } from '../../regras/movimento/jeito'
import type { VistaDoJuiz } from '../../regras/vida/juiz'
import { segmentsIntersect } from '../collision'
import { faixaDoBarranco } from '../caminhamento/faixaDoBarranco'
import type { TiqueDosNpcs } from '../caminhamento/tiqueDosNpcs'
import { pisoDe } from '../pisos'
import { ALARME } from '../../regras/vida/alarme'
import { furtividadeDe } from '../../regras/vida/furtividade'
import { alarmeDoMapa, alarmeMaisPerto } from './alarmes'
import { segmentosDoPiso } from './cones'
import type { FichaComVida, FichasComVida, MovimentoDaVida } from './fichas'
import { salaDaVida, salaOnde, sortearPontoNaSala } from './sala'
import { SUSPEITA, type SuspeitaDeUm } from './suspeita'
import { type AvisosDaCena, MARCA_DURA_MS, type MarcaDaVida } from './tiro'
import { MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_VIDA_MS, type Ponto, type Sorte, virar } from './tipos'
import { separadasPeloMorro } from '../../regras/ferrovia/naCena'

/**
 * O GUARDA, DO COMEÇO AO FIM (R4.1 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §4; a tabela é a lei):
 *
 * | Estado | Faz | Sai |
 * |---|---|---|
 * | Na rotina | o dia dele, 2 casas/s | suspeita 30 ou barulho |
 * | Estranhou "?" | para e vira por 2,5 s | passou de 60 ou ouviu claro: vai ver |
 * | Vai ver "?" | 2,5 casas/s até o ponto, olha em volta | 100: flagrou. Nada: volta |
 * | Flagrou "!" | para 2 s e grita | o "Ao flagrar" escolhido |
 * | Corre atrás "!" | 4 casas/s, no máximo 20 s | a 1,5 casa: alcançou. 2 s sem ver: procura |
 * | Procura "?" | 20 s, até 3 pontos num raio de 5 casas | viu: flagrou. Nada: volta |
 * | Alcançou | para e chama o mestre; a partida espera | resposta do mestre |
 * | Prendeu a ficha | fica com ela, que não anda | "Soltar a Cris" |
 * | Volta | vai para a rotina da hora | chegou |
 *
 * O passo é o mesmo de todo NPC (`TiqueDosNpcs` de `lib/caminhamento/`, o do R0 e do R2): respeita parede e porta, abre
 * a destrancada, fecha atrás de si e não fecha a porta com alguém no vão. Um guarda basta por ficha. Nada aqui começa
 * luta nem causa dano: "Abrir batalha" só deixa o guarda com ela e a tela abre a batalha que já existe.
 *
 * Puro: o estado de cada guarda mora na `FichaComVida` (da sessão, nunca no arquivo nem no jogador); quem roda o
 * relógio é `stores/vidaStore.ts`, e a prova das 200 perseguições é `perseguicoes.test.ts`.
 */

/** Os números da tabela. "Todo efeito é opção com valor": quem quiser outro número passa o seu `AjusteDoGuarda`. */
export const GUARDA = {
  estranhouMs: 2500,
  /** Estranhou e a suspeita passou disto: vai ver. */
  vaiVerAcima: 60,
  flagrouMs: 2000,
  corre: 4,
  correMaxMs: 20_000,
  /** Alcança a tantas casas, com a linha livre. */
  alcanceCasas: 1.5,
  semVerMs: 2000,
  procuraMs: 20_000,
  procuraPontos: 3,
  procuraRaioCasas: 5,
  /** Procura a isto (casas/s; o `guarda.procura` do protótipo). */
  procura: 3,
  /** Em cada ponto da procura olha os 4 lados, tanto em cada um. */
  olharCadaLadoMs: 700,
  /** Solto, deixado passar: por tanto tempo nenhum guarda estranha essa ficha. */
  folgaMs: 30_000,
  /** "Me pergunta": sem resposta e sem ver a ficha por tanto, volta. */
  perguntaMs: 15_000,
  /** "Só me avisa": a linha do cartão dura isto. */
  avisoMs: 10_000,
  /** Alcançada, a ficha que ficou mais longe que isto (o mestre a moveu) faz o guarda correr de novo. */
  soltaLongeCasas: 3,
  /** Conversando, a ficha que se afastou mais que isto encerra a conversa. */
  conversaLongeCasas: 4,
  /** Volta: chega à rotina ou, passado isto, já conta como de volta. */
  voltaMaxMs: 30_000,
  /** R4.3, "Vai ao alarme": leva isto para tocar, já no alarme. */
  puxaMs: ALARME.puxaMs,
  /** R4.3: só corre a um alarme a até isto (casas, em linha reta). */
  alarmeLongeCasas: ALARME.longeCasas,
  /** R4.3: tantos pontos perto do alarme sem caminho e ele desiste e corre atrás. */
  alarmeTentativas: 6,
  /**
   * R5, o `olharEmVolta` do protótipo (`vida.js`): parado no ponto da ronda (ou no lugar do "fica"), o olhar balança
   * tanto (radianos, ~31°) para cada lado da direção em que chegou. 0 = desligado (o cone fica fixo).
   */
  olharEmVoltaRad: 0.55,
  /** ...nesta rapidez (radianos da onda por segundo: uma ida e volta em ~7 s). */
  olharEmVoltaPorS: 0.9,
  /**
   * R5, o `limiar` do protótipo: já estranhou e a suspeita subiu tanto acima de quando estranhou (na rotina ou na
   * volta): estranha de novo ("?", para e vira). 0 = desligado (estranha de novo só depois de baixar de 12).
   */
  estranhaDeNovoPasso: 20,
  /** O ponto do "estranha de novo" não passa disto. */
  estranhaDeNovoTeto: 95,
  /** Vai ver e não há caminho até lá (outra ficha no vão, porta trancada): passado isto na fase, volta (o `tempo > 4` do protótipo). */
  vaiVerSemCaminhoMs: 4000,
  /**
   * Corre e não sai do lugar por isto (outra ficha no vão da porta, nenhum caminho até ela): larga a caçada e volta,
   * a saída do vai ver sem caminho levada à corrida. Sem ela, o Tomé ficava preso atrás do Bento na porta do Comando
   * vendo a Ana pelo vão (o "sem ver" nunca vencia). 0 = desligado.
   */
  correParadoMs: 4000,
  /** A mesma frase do guarda só volta ao balão passado isto (`falaDoGuarda.ts`). */
  falaDeNovoMs: 15_000,
  /** Quem largou a caçada assim não liga para ela por isto (ms): outro guarda, que chega, fica com ela. */
  correParadoFolgaMs: 10_000,
  /**
   * O GIRO, o `girar` do protótipo (`vida.js`, 6,5 rad/s): de um tique ao outro, o olhar de cada ficha com vida vira
   * no máximo isto (radianos por segundo); estranhar, ir ver ou olhar em volta não viram o cone de uma vez. 0 = desligado.
   */
  giroRadPorS: 6.5,
  /**
   * O CANTO DO OLHO: quem está no cone mas a mais que isto (graus) do meio do olhar enche a suspeita mais devagar
   * (`cantoDoOlho`); encostado (1,1 casa) não conta. 0 = desligado (o cone vê igual de ponta a ponta).
   */
  cantoDoOlhoGraus: 20,
  /** ...multiplicada por isto (entra com o devagar, o escuro e a gente, antes do teto de 0,1 a 2). */
  cantoDoOlho: 0.3,
} as const
/** Andar menos que isto (casas) não conta como sair do lugar na corrida (`correParadoMs`). */
const PARADO_NA_CORRIDA_CASAS = 0.25
export type AjusteDoGuarda = { readonly [K in keyof typeof GUARDA]: number }

export type FaseDoGuarda = 'estranhou' | 'vaiVer' | 'flagrou' | 'corre' | 'procura' | 'alcancou' | 'prendeu' | 'pergunta' | 'conversa' | 'luta' | 'aoAlarme' | 'tocando' | 'volta'

/** O guarda fora da rotina. Ausente na `FichaComVida` = na rotina. */
export interface GuardaAtivo {
  readonly fase: FaseDoGuarda
  /** Desde quando está nesta fase (ms do relógio dos NPCs). */
  readonly desde: number
  /** A ficha de jogador de quem ele cuida. */
  readonly alvo?: string
  /** Onde a viu por último (px): de onde a procura parte. */
  readonly foco?: Ponto
  /** Quando a viu por último (ms): até `semVerMs` depois, quem corre vai aonde ela ESTÁ, não aonde estava. */
  readonly vistaEm?: number
  readonly semVerDesde?: number
  /** Corre: quantos pontos perto dela já não deram caminho (o próximo tenta outro). */
  readonly tentativa?: number
  /** Corre: onde ele está parado e desde quando (ms), para o `correParadoMs`. */
  readonly paradoEm?: { readonly x: number; readonly y: number; readonly desde: number }
  /** Procura: os pontos e o da vez. */
  readonly pontos?: readonly Ponto[]
  readonly iPonto?: number
  /** Procura: chegou ao ponto e olha os 4 lados desde isto, a partir deste ângulo. */
  readonly olhandoDesde?: number
  readonly angBase?: number
  /** R4.3, "Vai ao alarme": o objeto e o ponto livre colado nele para onde corre. */
  readonly alarme?: string
  readonly pontoDoAlarme?: Ponto
}

/** Fases em que o guarda está com a ficha (um guarda basta: os outros não a disputam). */
const COM_A_FICHA: ReadonlySet<FaseDoGuarda> = new Set(['flagrou', 'corre', 'alcancou', 'prendeu', 'pergunta', 'conversa', 'luta'])
/** Fases em que o passo do guarda é deste módulo (o resto anda pelo dia, ou pelo "vai ver" de `fichas.ts`). */
const ANDA_POR_AQUI: ReadonlySet<FaseDoGuarda> = new Set(['estranhou', 'flagrou', 'corre', 'procura', 'alcancou', 'prendeu', 'pergunta', 'conversa', 'luta', 'aoAlarme', 'tocando'])
/** R4.3: indo ao alarme ou tocando, ele não flagra de novo (mas outro guarda pode correr atrás dela). */
const OCUPADO: ReadonlySet<FaseDoGuarda> = new Set([...COM_A_FICHA, 'aoAlarme', 'tocando'])
/** Fases que contam como "longe da rotina" para o cartão e o "Todos esquecem". */
export const FASES_ATIVAS: ReadonlySet<FaseDoGuarda> = new Set(['vaiVer', 'flagrou', 'corre', 'procura', 'alcancou', 'prendeu', 'pergunta', 'conversa', 'luta', 'aoAlarme', 'tocando'])

export const ehGuarda = (t: Token): boolean => t.vida?.jeito === 'guarda'
const aoFlagrarDe = (t: Token): AoFlagrar => t.vida?.aoFlagrar ?? 'corre'

/** O passo deste módulo vale para a ficha agora? (`fichas.ts` pergunta antes do dia dela.) */
export function guardaAndaSozinho(estado: FichaComVida): boolean {
  return estado.guarda !== undefined && ANDA_POR_AQUI.has(estado.guarda.fase)
}

/** A fase da onda do olhar de cada ficha (0 a 2π), estável pelo id: dois guardas parados não balançam juntos (o `hx` do protótipo). */
function faseDoOlhar(tokenId: string): number {
  let h = 0
  for (let i = 0; i < tokenId.length; i += 1) h = (h * 31 + tokenId.charCodeAt(i)) % 6283
  return h / 1000
}

/** O olhar que balança parado (`olharEmVolta` do protótipo): o ângulo agora, em volta da `base` (radianos). */
export function olharEmVolta(base: number, tokenId: string, agora: number, ajuste: AjusteDoGuarda = GUARDA): number {
  return base + Math.sin((agora / 1000) * ajuste.olharEmVoltaPorS + faseDoOlhar(tokenId)) * ajuste.olharEmVoltaRad
}

/**
 * O multiplicador do canto do olho de um guarda em `guarda` (olhar `ang`) sobre quem está em `jogador`, a `dCasas`
 * casas no cone (null = não vê): `ajuste.cantoDoOlho` fora de ±`cantoDoOlhoGraus` do meio, 1 no miolo, encostado ou desligado.
 */
export function cantoDoOlho(guarda: Ponto, ang: number, jogador: Ponto, dCasas: number | null, ajuste: AjusteDoGuarda = GUARDA): number {
  if (ajuste.cantoDoOlhoGraus <= 0 || dCasas === null || dCasas <= SUSPEITA.encostadoCasas) return 1
  const fora = Math.abs(virar(ang, Math.atan2(jogador.y - guarda.y, jogador.x - guarda.x)))
  return fora > (ajuste.cantoDoOlhoGraus * Math.PI) / 180 ? ajuste.cantoDoOlho : 1
}

/**
 * O giro do olhar (`GUARDA.giroRadPorS`, o `girar` do protótipo): o ângulo de cada ficha de `depois` que já estava
 * em `antes` anda no máximo o giro de `dtMs`. Quem roda o tique chama depois da cabeça dos guardas.
 */
export function comGiroDoOlhar(antes: FichasComVida, depois: FichasComVida, dtMs: number, ajuste: AjusteDoGuarda = GUARDA): Map<string, FichaComVida> {
  const saida = new Map(depois)
  if (ajuste.giroRadPorS <= 0) return saida
  const teto = (ajuste.giroRadPorS * dtMs) / 1000
  for (const [id, ficha] of depois) {
    const de = antes.get(id)?.ang
    if (de === undefined) continue
    const d = virar(de, ficha.ang ?? 0)
    if (Math.abs(d) > teto) saida.set(id, { ...ficha, ang: de + Math.sign(d) * teto })
  }
  return saida
}

/** Estranhou com a suspeita em `valor`: estranha de novo ao chegar a `valor + passo`, até o teto. Passo 0: desligado. */
export function estranhaDeNovoEm(valor: number, ajuste: AjusteDoGuarda = GUARDA): number | undefined {
  return ajuste.estranhaDeNovoPasso > 0 ? Math.min(ajuste.estranhaDeNovoTeto, valor + ajuste.estranhaDeNovoPasso) : undefined
}

/** Parado de propósito agora (para a prova do guarda preso): o mestre o parou, ou a fase é ficar. */
export function paradoDeProposito(estado: FichaComVida, agora: number): boolean {
  if (estado.parado !== undefined || agora < estado.esperaAte || estado.noLugar === true) return true
  const g = estado.guarda
  if (g === undefined) return false
  if (g.fase === 'procura') return g.olhandoDesde !== undefined
  return g.fase !== 'corre' && g.fase !== 'vaiVer' && g.fase !== 'volta' && g.fase !== 'aoAlarme'
}

/** Ao chegar à rotina, quem voltava está na rotina de novo. */
export function semVolta(estado: FichaComVida): FichaComVida {
  if (estado.guarda?.fase !== 'volta') return estado
  const { guarda: _volta, ...resto } = estado
  return resto
}

/** O guarda larga tudo e volta para o que a hora pede (`fichas.ts` refaz a linha do dia e anda até ela). */
export function emVolta(estado: FichaComVida, agora: number): FichaComVida {
  const { vaiVer: _ponto, linha: _linha, guarda: _antes, ...resto } = estado
  return { ...resto, alvo: null, noLugar: false, esperaAte: 0, guarda: { fase: 'volta', desde: agora } }
}

// ------------------------------------------------------------------------------------------------ o passo

export interface PassoDoGuarda {
  map: MapData
  sceneId: string
  agora: number
  dtMs: number
  chave: string
}

/** Quem corre: onde está e o jeito de andar (quem escala ou voa passa por cima do barranco). */
type QuemVem = Ponto & Pick<Token, 'movimento'>

/** Os lados do alvo a que se chega: do mesmo lado da terra que ele e, se der, sem encostar nela. */
function ladosForaDoBarranco(map: MapData, lados: Ponto[], alvo: Ponto, de: QuemVem, piso: number): Ponto[] {
  const faixa = atravessaOBarranco(de) ? undefined : faixaDoBarranco(map, piso, map.grid / 2)
  if (faixa === undefined) return lados
  const doLadoDele = lados.filter((p) => !faixa.naTerra(p) && !faixa.cruzaATerra(p, alvo))
  const folgados = doLadoDele.filter((p) => !faixa.dentro(p))
  return folgados.length > 0 ? folgados : doLadoDele
}

/** A terra do barranco está no meio dos dois: a visão passa por cima dela, o braço não. */
function barrancoEntre(map: MapData, guarda: Token, ela: Ponto): boolean {
  return !atravessaOBarranco(guarda) && faixaDoBarranco(map, pisoDe(guarda), map.grid / 2)?.cruzaATerra(guarda, ela) === true
}

/** Um ponto livre colado na ficha `alvo`, do lado de quem vem de `de`: o destino de quem corre (a ficha em si barra). */
export function pontoPertoDoAlvo(map: MapData, alvo: Ponto, de: QuemVem, piso: number, tentativa: number): Ponto {
  const g = map.grid
  const segmentos = segmentosDoPiso(map, piso)
  const livre = (a: Ponto, b: Ponto): boolean => !segmentos.some((s) => segmentsIntersect(a, b, { x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }))
  // Ponto com outra ficha em cima (fora quem anda) não serve: o caminho até ele diria "ocupado".
  const ocupado = (p: Ponto): boolean => map.tokens.some((t) => (t.x !== de.x || t.y !== de.y) && Math.hypot(t.x - p.x, t.y - p.y) < g * 0.8)
  // A 1 casa dela, nas 8 direções, e sem parede até 1,45 casa (o ponto não cola na parede): dali ela está ao alcance (1,5).
  const emVoltaDele: Ponto[] = []
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4
    const p = { x: alvo.x + Math.cos(a) * g, y: alvo.y + Math.sin(a) * g }
    if (p.x > 0 && p.y > 0 && livre(alvo, { x: alvo.x + Math.cos(a) * g * 1.45, y: alvo.y + Math.sin(a) * g * 1.45 }) && !ocupado(p)) emVoltaDele.push(p)
  }
  const lados = ladosForaDoBarranco(map, emVoltaDele, alvo, de, piso)
  const centro = { x: (Math.floor(alvo.x / g) + 0.5) * g, y: (Math.floor(alvo.y / g) + 0.5) * g }
  if (lados.length === 0) return centro
  lados.sort((a, b) => Math.hypot(a.x - de.x, a.y - de.y) - Math.hypot(b.x - de.x, b.y - de.y))
  return lados[tentativa % lados.length] ?? centro
}

const LADOS = [0, -Math.PI / 2, Math.PI / 2, Math.PI] as const

/**
 * Para onde quem corre vai (`DESENHO.md` §4, "Corre atrás"): enquanto a vê, ou a viu há menos de `semVerMs`, aonde ela
 * está AGORA (refeito a cada tique); senão, onde a viu por último. Correr ao ponto antigo deixava fugir quem só deu
 * uns passos para fora do cone durante o grito. A que entrou no túnel do trem ele não segue por cima do morro.
 */
function rumoDaCorrida(map: MapData, token: Token, g: GuardaAtivo, agora: number, ajuste: AjusteDoGuarda): Ponto | undefined {
  const ela = g.alvo === undefined ? undefined : map.tokens.find((t) => t.id === g.alvo)
  const lembra = g.vistaEm !== undefined && agora - g.vistaEm < ajuste.semVerMs
  if (ela !== undefined && lembra && pisoDe(ela) === pisoDe(token) && !separadasPeloMorro(map, ela, token)) return { x: ela.x, y: ela.y }
  return g.foco
}

/** Um tique do guarda numa fase deste módulo: corre, procura ou fica (encarando a ficha). */
export function passoDoGuardaAtivo(p: PassoDoGuarda, mundo: TiqueDosNpcs, token: Token, estado: FichaComVida, ajuste: AjusteDoGuarda = GUARDA): { estado: FichaComVida; movimento: MovimentoDaVida | null } {
  const g = estado.guarda
  if (g === undefined) return { estado, movimento: null }
  const andar = (destino: Ponto, casasPorS: number) => {
    const passo = (p.map.grid * casasPorS * Math.min(Math.max(p.dtMs, PASSO_DA_VIDA_MS), MAIOR_PASSO_DA_VIDA_MS)) / 1000
    const tique = mundo.andar(p.chave, p.sceneId, p.map, token.id, destino, estado.andarilho, passo)
    if (tique === null) return null
    const andou = tique.para.x !== token.x || tique.para.y !== token.y
    return {
      situacao: tique.situacao,
      estado: { ...estado, andarilho: tique.andarilho, ang: andou ? Math.atan2(tique.para.y - token.y, tique.para.x - token.x) : estado.ang },
      movimento: andou ? { tokenId: token.id, x: tique.para.x, y: tique.para.y } : null,
    }
  }
  const rumo = g.fase === 'corre' ? rumoDaCorrida(p.map, token, g, p.agora, ajuste) : undefined
  if (g.fase === 'corre' && rumo !== undefined) {
    const r = andar(pontoPertoDoAlvo(p.map, rumo, token, pisoDe(token), g.tentativa ?? 0), ajuste.corre)
    if (r === null) return { estado, movimento: null }
    const tentativa = r.situacao === 'desistiu' ? (g.tentativa ?? 0) + 1 : g.tentativa
    // Parado (chegou perto dela, ou de onde a viu), olha para lá.
    const ang = r.movimento === null && (rumo.x !== token.x || rumo.y !== token.y) ? Math.atan2(rumo.y - token.y, rumo.x - token.x) : r.estado.ang
    return { estado: { ...r.estado, ...(ang === undefined ? {} : { ang }), guarda: { ...g, ...(tentativa === undefined ? {} : { tentativa }) } }, movimento: r.movimento }
  }
  if (g.fase === 'luta' && g.alvo === undefined && g.foco !== undefined && Math.hypot(g.foco.x - token.x, g.foco.y - token.y) > p.map.grid * ajuste.alcanceCasas) {
    // R4.4: o mestre disse "Entram": ele corre à luta e fica nela.
    const r = andar(pontoPertoDoAlvo(p.map, g.foco, token, pisoDe(token), g.tentativa ?? 0), ajuste.corre)
    if (r === null) return { estado, movimento: null }
    return r.situacao === 'desistiu' ? { estado: { ...r.estado, guarda: { ...g, tentativa: (g.tentativa ?? 0) + 1 } }, movimento: r.movimento } : r
  }
  if (g.fase === 'aoAlarme' && g.pontoDoAlarme !== undefined) {
    // R4.3: corre ao alarme pelo caminho (o mesmo motor); chegou, começa a tocar.
    const r = andar(g.pontoDoAlarme, ajuste.corre)
    if (r === null) return { estado, movimento: null }
    if (r.situacao === 'chegou') return { estado: { ...r.estado, guarda: { ...g, fase: 'tocando', desde: p.agora } }, movimento: r.movimento }
    if (r.situacao === 'desistiu') return { estado: { ...r.estado, guarda: { ...g, tentativa: (g.tentativa ?? 0) + 1 } }, movimento: r.movimento }
    return r
  }
  if (g.fase === 'procura' && g.pontos !== undefined) {
    if (g.olhandoDesde !== undefined) {
      const k = Math.min(3, Math.floor((p.agora - g.olhandoDesde) / ajuste.olharCadaLadoMs))
      return { estado: { ...estado, ang: (g.angBase ?? 0) + LADOS[k] }, movimento: null }
    }
    const ponto = g.pontos[g.iPonto ?? 0]
    if (ponto === undefined) return { estado, movimento: null }
    const r = andar(ponto, ajuste.procura)
    if (r === null) return { estado, movimento: null }
    if (r.situacao === 'chegou') return { estado: { ...r.estado, guarda: { ...g, olhandoDesde: p.agora, angBase: r.estado.ang ?? 0 } }, movimento: r.movimento }
    if (r.situacao === 'desistiu') return { estado: { ...r.estado, guarda: { ...g, iPonto: (g.iPonto ?? 0) + 1 } }, movimento: r.movimento }
    return r
  }
  return { estado, movimento: null }
}

// ------------------------------------------------------------------------------------------------ a cabeça

export interface EntradaDosGuardas {
  map: MapData
  fichas: FichasComVida
  /** A suspeita de cada guarda sobre cada ficha de jogador (`olhosNaCena`). */
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
  /** A que distância (casas) cada guarda vê cada ficha neste tique; ausente = não vê. */
  vendo: ReadonlyMap<string, ReadonlyMap<string, number>>
  /** Os pares que acabaram de estranhar (`olhosNaCena`). */
  estranharam: ReadonlyArray<{ guarda: string; ficha: string }>
  agora: number
  avisos: AvisosDaCena
  sorte: Sorte
  ajuste?: AjusteDoGuarda
  /** R4.3: as cordas cortadas da cena (ids de objeto) e se algum alarme já toca. Ausente = nenhuma, nenhum. */
  alarmes?: { readonly cortadas: ReadonlySet<string>; readonly tocando: boolean }
}

export type TipoDoEvento = 'flagrou' | 'viu' | 'pergunta' | 'alcancou' | 'procura' | 'voltou' | 'aoAlarme' | 'tocou' | 'corda'

/** O que aconteceu neste tique, para o cartão do mestre e para a prova. */
export interface EventoDoGuarda {
  tipo: TipoDoEvento
  guarda: string
  ficha?: string
  /** R4.3: o alarme (id do objeto) de 'aoAlarme', 'tocou' e 'corda'. */
  objeto?: string
  em: number
}

export interface GuardasNaCena {
  fichas: Map<string, FichaComVida>
  avisos: AvisosDaCena
  eventos: EventoDoGuarda[]
}

/** Outro guarda já está com esta ficha (um guarda basta). */
function comQuem(fichas: FichasComVida, guarda: string, ficha: string): string | null {
  for (const [id, f] of fichas) if (id !== guarda && f.guarda?.alvo === ficha && COM_A_FICHA.has(f.guarda.fase)) return id
  return null
}

/** O centro da casa de `p`: ponto de chegada que não cola na parede. */
function centroDaCasa(p: Ponto, grid: number): Ponto {
  return { x: (Math.floor(p.x / grid) + 0.5) * grid, y: (Math.floor(p.y / grid) + 0.5) * grid }
}

/** Até 3 pontos num raio de 5 casas do último lugar onde a viu: perto dele e outros sorteados na sala dele. */
function pontosDaProcura(map: MapData, foco: Ponto, de: QuemVem, piso: number, sorte: Sorte, ajuste: AjusteDoGuarda): Ponto[] {
  const pontos: Ponto[] = [pontoPertoDoAlvo(map, foco, de, piso, 0)]
  const salaId = salaOnde(map, foco, piso)
  const sala = salaId === null ? null : salaDaVida(map, salaId)
  if (sala === null) return pontos
  const raio = ajuste.procuraRaioCasas * map.grid
  for (let i = 0; i < 12 && pontos.length < ajuste.procuraPontos; i += 1) {
    const sorteado = sortearPontoNaSala(sala, map.grid * 0.5, sorte)
    const p = sorteado === null ? null : centroDaCasa(sorteado, map.grid)
    const longeDeTodos = p !== null && map.tokens.every((t) => Math.hypot(t.x - p.x, t.y - p.y) >= map.grid)
    if (p !== null && longeDeTodos && Math.hypot(p.x - foco.x, p.y - foco.y) <= raio && !pontos.some((q) => q.x === p.x && q.y === p.y)) pontos.push(p)
  }
  return pontos
}

/**
 * Um tique da cabeça de todos os guardas da cena, depois do passo e dos olhos: quem muda de estado, as marcas "?" e "!"
 * e os eventos. O passo de cada fase é de `passoDoGuardaAtivo` (no próximo tique).
 */
export function guardasNaCena(e: EntradaDosGuardas): GuardasNaCena {
  const { map, agora } = e
  const ajuste = e.ajuste ?? GUARDA
  const grid = map.grid
  // R5.1: com a Furtividade desligada na cena, o guarda que flagra só avisa (`DESENHO.md` §4) e não vai ver pela suspeita.
  const furtiva = furtividadeDe(map.vidaDaCena?.furtividade).ligada
  const fichas = new Map(e.fichas)
  const eventos: EventoDoGuarda[] = []
  const novas: MarcaDaVida[] = []
  const marcar = (tokenId: string, sinal: '?' | '!', ficha?: string) => novas.push({ tokenId, sinal, ate: agora + MARCA_DURA_MS, ...(ficha === undefined ? {} : { causa: { tipo: 'ficha', tokenId: ficha } as const }) })
  const porId = new Map(map.tokens.map((t): [string, Token] => [t.id, t]))
  const estranhou = new Map(e.estranharam.map((p): [string, string] => [p.guarda, p.ficha]))
  for (const token of map.tokens) {
    if (!ehGuarda(token) || estaCongelada(token)) continue
    const antes = fichas.get(token.id)
    if (antes === undefined || antes.parado !== undefined) continue
    let estado: FichaComVida = antes
    const g = antes.guarda
    const tempo = g === undefined ? 0 : agora - g.desde
    const dele = e.suspeitas.get(token.id)
    const vendo = e.vendo.get(token.id)
    let maior: string | null = null
    let mv = 0
    if (dele !== undefined) for (const [ficha, s] of dele) if (s.valor > mv) { mv = s.valor; maior = ficha }
    const ignorada = (ficha: string): boolean => (antes.ignora?.[ficha] ?? 0) > agora
    const encarar = (ficha: string | undefined): FichaComVida => {
      const t = ficha === undefined ? undefined : porId.get(ficha)
      return t === undefined ? estado : { ...estado, ang: Math.atan2(t.y - token.y, t.x - token.x) }
    }
    const ir = (fase: FaseDoGuarda, extra: Partial<GuardaAtivo> = {}): void => {
      const { vaiVer: _v, ...resto } = estado
      estado = { ...resto, guarda: { fase, desde: agora, ...(g?.alvo === undefined ? {} : { alvo: g.alvo }), ...(g?.foco === undefined ? {} : { foco: g.foco }), ...extra } }
    }
    const voltar = (): void => {
      estado = emVolta(estado, agora)
      eventos.push({ tipo: 'voltou', guarda: token.id, em: agora })
    }
    // Flagrou: 100 de suspeita, fora de uma perseguição, e nenhum outro guarda com ela.
    const podeFlagrar = maior !== null && mv >= 100 && (g === undefined || !OCUPADO.has(g.fase)) && !ignorada(maior) && comQuem(fichas, token.id, maior) === null
    if (podeFlagrar && maior !== null) {
      const ela = porId.get(maior)
      const foco = ela === undefined ? undefined : { x: ela.x, y: ela.y }
      const modo = furtiva ? aoFlagrarDe(token) : 'avisa'
      if (modo === 'avisa') {
        // "Só me avisa": encara um instante, avisa o mestre e segue; 30 s sem estranhá-la.
        ir('estranhou', { alvo: maior, ...(foco === undefined ? {} : { foco }) })
        estado = { ...encarar(maior), esperaAte: agora + ajuste.estranhouMs, ignora: { ...antes.ignora, [maior]: agora + ajuste.folgaMs } }
        marcar(token.id, '!', maior)
        eventos.push({ tipo: 'viu', guarda: token.id, ficha: maior, em: agora })
      } else {
        ir('flagrou', { alvo: maior, ...(foco === undefined ? {} : { foco }), ...(vendo?.has(maior) === true ? { vistaEm: agora } : {}) })
        estado = encarar(maior)
        marcar(token.id, '!', maior)
        eventos.push({ tipo: 'flagrou', guarda: token.id, ficha: maior, em: agora })
      }
      fichas.set(token.id, estado)
      continue
    }
    const alvo = g?.alvo
    const ela = alvo === undefined ? undefined : porId.get(alvo)
    const veEla = alvo !== undefined && vendo?.has(alvo) === true
    const casasAte = ela === undefined ? Infinity : Math.hypot(ela.x - token.x, ela.y - token.y) / grid
    // Quando a viu por último: quem corre vai aonde ela está até 2 s depois disso (`rumoDaCorrida`).
    const vistaEm = veEla ? agora : g?.vistaEm
    const comVista = vistaEm === undefined ? {} : { vistaEm }
    switch (g?.fase) {
      case undefined:
      case 'volta': {
        const ficha = estranhou.get(token.id)
        // O "?" e a parada de 2,5 s já vieram dos olhos (`olhosNaCena`); aqui ele passa a lembrar de quem e onde.
        if (ficha !== undefined) {
          const t = porId.get(ficha)
          ir('estranhou', { alvo: ficha, ...(t === undefined ? {} : { foco: { x: t.x, y: t.y } }) })
        } else if (g?.fase === 'volta' && tempo > ajuste.voltaMaxMs) {
          estado = semVolta(estado)
        }
        break
      }
      case 'estranhou': {
        if (veEla && ela !== undefined) estado = { ...encarar(alvo), guarda: { ...g, foco: { x: ela.x, y: ela.y } } }
        if (tempo < ajuste.estranhouMs) break
        const suspeita = alvo === undefined ? 0 : (dele?.get(alvo)?.valor ?? 0)
        const foco = estado.guarda?.foco
        if (furtiva && suspeita > ajuste.vaiVerAcima && foco !== undefined) {
          ir('vaiVer')
          // Vai até perto de onde a viu (a ficha em si barra o caminho).
          estado = { ...estado, vaiVer: pontoPertoDoAlvo(map, foco, token, pisoDe(token), 0) }
          marcar(token.id, '?', alvo)
        } else voltar()
        break
      }
      case 'vaiVer': {
        // O protótipo (`vida.js`, vaiver): sem caminho até lá (outra ficha no vão, porta trancada), passado isto ele volta.
        const semCaminho = estado.andarilho !== undefined && estado.andarilho.pontos === null && estado.andarilho.falhas > 0
        if (semCaminho && tempo > ajuste.vaiVerSemCaminhoMs) voltar()
        // Vê de novo enquanto vai: o ponto acompanha. Chegou e olhou em volta (o "vai ver" de `fichas.ts` larga o ponto): volta.
        else if (veEla && ela !== undefined && estado.vaiVer !== undefined) estado = { ...estado, vaiVer: pontoPertoDoAlvo(map, ela, token, pisoDe(token), 0) }
        else if ((estado.vaiVer === undefined && agora >= estado.esperaAte) || tempo > ajuste.voltaMaxMs) voltar()
        break
      }
      case 'flagrou': {
        // Parado, ele a segue com os olhos: onde a vê por último é de onde a corrida parte.
        if (veEla && ela !== undefined) estado = { ...estado, guarda: { ...g, foco: { x: ela.x, y: ela.y }, ...comVista } }
        estado = encarar(alvo)
        if (tempo < ajuste.flagrouMs) break
        const focoAgora = estado.guarda?.foco
        const alarme = aoFlagrarDe(token) === 'alarme' && e.alarmes?.tocando !== true ? alarmeMaisPerto(map, token, antes.sabeCorda ?? [], ajuste.alarmeLongeCasas) : null
        if (aoFlagrarDe(token) === 'pergunta') {
          ir('pergunta')
          eventos.push({ tipo: 'pergunta', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), em: agora })
        } else if (alarme !== null) {
          // R4.3, "Vai ao alarme": corre até o alarme mais perto (sem alarme perto, ou já tocando, corre atrás dela).
          ir('aoAlarme', { alarme: alarme.id, pontoDoAlarme: pontoPertoDoAlvo(map, alarme.centro, token, pisoDe(token), 0), tentativa: 0 })
          eventos.push({ tipo: 'aoAlarme', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), objeto: alarme.id, em: agora })
        } else ir('corre', { semVerDesde: agora, ...comVista, ...(focoAgora === undefined ? {} : { foco: focoAgora }) })
        break
      }
      case 'aoAlarme': {
        // Sem caminho até o alarme, demorando demais ou com outro alarme já tocando: corre atrás dela.
        if ((g.tentativa ?? 0) >= ajuste.alarmeTentativas || tempo > ajuste.correMaxMs || e.alarmes?.tocando === true) ir('corre', { semVerDesde: agora })
        else if ((g.tentativa ?? 0) > 0 && g.alarme !== undefined) {
          // O ponto colado no alarme não deu caminho: tenta outro lado dele.
          const a = alarmeDoMapa(map, g.alarme)
          if (a !== null) estado = { ...estado, guarda: { ...g, pontoDoAlarme: pontoPertoDoAlvo(map, a.centro, token, pisoDe(token), g.tentativa ?? 0) } }
        }
        break
      }
      case 'tocando': {
        const objeto = g.alarme
        if (objeto !== undefined && e.alarmes?.cortadas.has(objeto) === true) {
          // A corda foi cortada antes do toque: ele vê, lembra e corre atrás.
          ir('corre', { semVerDesde: agora })
          estado = { ...estado, sabeCorda: [...(estado.sabeCorda ?? []).filter((id) => id !== objeto), objeto] }
          eventos.push({ tipo: 'corda', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), objeto, em: agora })
        } else if (tempo >= ajuste.puxaMs) {
          ir('corre', { semVerDesde: agora })
          if (objeto !== undefined) eventos.push({ tipo: 'tocou', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), objeto, em: agora })
        }
        break
      }
      case 'corre': {
        if (ela === undefined || pisoDe(ela) !== pisoDe(token)) {
          ir('procura', { pontos: pontosDaProcura(map, g.foco ?? token, token, pisoDe(token), e.sorte, ajuste), iPonto: 0 })
          eventos.push({ tipo: 'procura', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), em: agora })
          break
        }
        const semVerDesde = veEla ? agora : (g.semVerDesde ?? g.desde)
        const foco = veEla ? { x: ela.x, y: ela.y } : (g.foco ?? { x: ela.x, y: ela.y })
        const p0 = g.paradoEm
        const paradoEm = p0 !== undefined && Math.hypot(p0.x - token.x, p0.y - token.y) < PARADO_NA_CORRIDA_CASAS * grid ? p0 : { x: token.x, y: token.y, desde: agora }
        estado = { ...estado, guarda: { ...g, semVerDesde, foco, paradoEm, ...comVista } }
        if (veEla && casasAte <= ajuste.alcanceCasas && !barrancoEntre(map, token, ela)) {
          ir('alcancou', { foco, ...comVista })
          estado = encarar(alvo)
          eventos.push({ tipo: 'alcancou', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), em: agora })
        } else if (ajuste.correParadoMs > 0 && agora - paradoEm.desde > ajuste.correParadoMs && alvo !== undefined) {
          // Não chega até ela (outra ficha no vão, nenhum caminho) e a vê pelo vão: larga a caçada e volta, sem ligar
          // para ela por um tempo (outro guarda, que chega, fica com ela). O "vai ver sem caminho" do protótipo.
          voltar()
          estado = { ...estado, ignora: { ...estado.ignora, [alvo]: agora + ajuste.correParadoFolgaMs } }
        } else if (tempo > ajuste.correMaxMs || agora - semVerDesde > ajuste.semVerMs) {
          ir('procura', { foco, pontos: pontosDaProcura(map, foco, token, pisoDe(token), e.sorte, ajuste), iPonto: 0 })
          marcar(token.id, '?', alvo)
          eventos.push({ tipo: 'procura', guarda: token.id, ...(alvo === undefined ? {} : { ficha: alvo }), em: agora })
        }
        break
      }
      case 'procura': {
        const pontos = g.pontos ?? []
        if (g.olhandoDesde !== undefined && agora - g.olhandoDesde >= 4 * ajuste.olharCadaLadoMs) {
          const { olhandoDesde: _o, angBase: _a, ...resto } = g
          estado = { ...estado, guarda: { ...resto, iPonto: (g.iPonto ?? 0) + 1 } }
        }
        if (tempo > ajuste.procuraMs || (estado.guarda?.iPonto ?? 0) >= pontos.length) voltar()
        break
      }
      case 'alcancou': {
        estado = encarar(alvo)
        // O mestre (ou outra coisa) tirou a ficha de perto: ele corre de novo.
        if (ela === undefined || pisoDe(ela) !== pisoDe(token) || casasAte > ajuste.soltaLongeCasas) ir('corre', { semVerDesde: agora, ...comVista })
        break
      }
      case 'pergunta': {
        estado = encarar(alvo)
        if (tempo > ajuste.perguntaMs && !veEla) voltar()
        break
      }
      case 'conversa': {
        estado = encarar(alvo)
        if (casasAte > ajuste.conversaLongeCasas) {
          voltar()
          if (alvo !== undefined) estado = { ...estado, ignora: { ...estado.ignora, [alvo]: agora + ajuste.folgaMs } }
        }
        break
      }
      case 'prendeu':
        estado = encarar(alvo)
        break
      case 'luta':
        // R4.4: quem entrou na luta pelo mestre corre ao ponto dela (`foco`); com a ficha, encara a ficha.
        if (alvo !== undefined) estado = encarar(alvo)
        break
    }
    fichas.set(token.id, estado)
  }
  if (novas.length === 0) return { fichas, avisos: e.avisos, eventos }
  const marcas = [...e.avisos.marcas.filter((m) => !novas.some((n) => n.tokenId === m.tokenId)), ...novas]
  return { fichas, avisos: { marcas, ondas: e.avisos.ondas }, eventos }
}

// ------------------------------------------------------------------------------------------------ a mão do mestre

type Fichas = ReadonlyMap<string, FichaComVida>

/** O guarda `id` muda por `mudar`; sem ele, as mesmas fichas. */
function comOGuarda(fichas: Fichas, id: string, mudar: (f: FichaComVida) => FichaComVida | null): Map<string, FichaComVida> {
  const depois = new Map(fichas)
  const f = fichas.get(id)
  const novo = f === undefined ? null : mudar(f)
  if (novo !== null) depois.set(id, novo)
  return depois
}

/** Solto por um, solto por todos: por 30 s nenhum guarda estranha essa ficha. */
export function comFolga(fichas: Fichas, ficha: string, agora: number, ajuste: AjusteDoGuarda = GUARDA): Map<string, FichaComVida> {
  const depois = new Map(fichas)
  for (const [id, f] of fichas) depois.set(id, { ...f, ignora: { ...f.ignora, [ficha]: agora + ajuste.folgaMs } })
  return depois
}

const naFase = (f: FichaComVida, ...fases: FaseDoGuarda[]): boolean => f.guarda !== undefined && fases.includes(f.guarda.fase)

/** "Prender a Cris": só do alcance. */
export function prender(fichas: Fichas, guarda: string, agora: number): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => (f.guarda !== undefined && naFase(f, 'alcancou') ? { ...f, guarda: { ...f.guarda, fase: 'prendeu', desde: agora } } : null))
}

/** "Conversar": ele fica falando com ela; a partida segue. */
export function conversar(fichas: Fichas, guarda: string, agora: number): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => (f.guarda !== undefined && naFase(f, 'alcancou') ? { ...f, guarda: { ...f.guarda, fase: 'conversa', desde: agora } } : null))
}

/** "Abrir batalha": ele fica com ela; quem liga a luta é a batalha que já existe. */
export function paraALuta(fichas: Fichas, guarda: string, agora: number): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => (f.guarda !== undefined && naFase(f, 'alcancou', 'conversa') ? { ...f, guarda: { ...f.guarda, fase: 'luta', desde: agora } } : null))
}

/** "Correr atrás" (de "Me pergunta") e "Mandar atrás" (de "Só me avisa"). */
export function correrAtras(fichas: Fichas, guarda: string, agora: number, ficha?: string, onde?: Ponto): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => {
    const alvo = ficha ?? f.guarda?.alvo
    const foco = onde ?? f.guarda?.foco
    if (alvo === undefined || foco === undefined) return null
    const { vaiVer: _v, ...resto } = f
    return { ...resto, esperaAte: 0, guarda: { fase: 'corre', desde: agora, alvo, foco, semVerDesde: agora } }
  })
}

/** "Deixar escapar" e "Deixar passar": ele volta, e a ficha ganha folga. */
export function deixarPassar(fichas: Fichas, guarda: string, agora: number, ajuste: AjusteDoGuarda = GUARDA): Map<string, FichaComVida> {
  const alvo = fichas.get(guarda)?.guarda?.alvo
  const comVolta = comOGuarda(fichas, guarda, (f) => (f.guarda === undefined ? null : emVolta(f, agora)))
  return alvo === undefined ? comVolta : comFolga(comVolta, alvo, agora, ajuste)
}

/** "Soltar a Cris": quem a prendeu volta, e ela ganha folga. */
export function soltar(fichas: Fichas, ficha: string, agora: number, ajuste: AjusteDoGuarda = GUARDA): Map<string, FichaComVida> {
  let depois = new Map(fichas)
  for (const [id, f] of fichas) if (f.guarda?.alvo === ficha && naFase(f, 'prendeu', 'conversa', 'luta')) depois.set(id, emVolta(f, agora))
  depois = comFolga(depois, ficha, agora, ajuste)
  return depois
}

/** "Tomé esquece": larga tudo (inclusive a ficha que prendeu) e volta. */
export function esquecer(fichas: Fichas, guarda: string, agora: number): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => {
    const { ignora: _i, ...resto } = f
    return resto.guarda === undefined ? (f.ignora === undefined ? null : resto) : emVolta(resto, agora)
  })
}

/**
 * "Todos esquecem": todos voltam e as presas ficam soltas (com folga). `so` = as fichas de uma cena: os guardas e as
 * presas das outras ficam como estavam (sem ele, o clique soltava, sem avisar, quem estava preso noutra cena).
 */
export function todosEsquecem(fichas: Fichas, agora: number, so?: ReadonlySet<string>, ajuste: AjusteDoGuarda = GUARDA): Map<string, FichaComVida> {
  const vale = (id: string): boolean => so === undefined || so.has(id)
  const presas = [...presasDe(fichas)].flatMap(([presa, guarda]) => (vale(guarda) ? [presa] : []))
  let depois = new Map<string, FichaComVida>()
  for (const [id, f] of fichas) {
    if (!vale(id)) {
      depois.set(id, f)
      continue
    }
    const { ignora: _i, ...resto } = f
    depois.set(id, resto.guarda === undefined || resto.guarda.fase === 'volta' ? resto : emVolta(resto, agora))
  }
  for (const ficha of presas) depois = comFolga(depois, ficha, agora, ajuste)
  return depois
}

/** "Parar o Tomé": congela onde está, com todos os prazos. */
export function parar(fichas: Fichas, guarda: string, agora: number): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => (f.parado !== undefined ? null : { ...f, parado: { desde: agora } }))
}

/** "Fazer o Tomé andar": segue de onde parou; os prazos andam o tempo parado. */
export function fazerAndar(fichas: Fichas, guarda: string, agora: number): Map<string, FichaComVida> {
  return comOGuarda(fichas, guarda, (f) => {
    if (f.parado === undefined) return null
    const { parado: _p, ...resto } = f
    return adiarFicha(resto, Math.max(agora - f.parado.desde, 0))
  })
}

/**
 * Os prazos de uma ficha andam `ms`: a espera, a fase do guarda, a folga, a fala e o "parado desde". O "Fazer andar" e a PAUSA
 * (R4.4: o relógio dos NPCs parou; o da mesa, não) usam o mesmo empurrão, e nada vence no tempo parado.
 */
export function adiarFicha(f: FichaComVida, ms: number): FichaComVida {
  if (ms <= 0) return f
  const g = f.guarda
  const guarda = g === undefined ? undefined : { ...g, desde: g.desde + ms, ...(g.semVerDesde === undefined ? {} : { semVerDesde: g.semVerDesde + ms }), ...(g.vistaEm === undefined ? {} : { vistaEm: g.vistaEm + ms }), ...(g.olhandoDesde === undefined ? {} : { olhandoDesde: g.olhandoDesde + ms }), ...(g.paradoEm === undefined ? {} : { paradoEm: { ...g.paradoEm, desde: g.paradoEm.desde + ms } }) }
  const fala = f.fala === undefined ? undefined : { ...f.fala, ...(f.fala.ate === undefined ? {} : { ate: f.fala.ate + ms }), ditas: Object.fromEntries(Object.entries(f.fala.ditas).map(([hora, em]): [string, number] => [hora, em + ms])) }
  const ignora = f.ignora === undefined ? undefined : Object.fromEntries(Object.entries(f.ignora).map(([id, ate]): [string, number] => [id, ate + ms]))
  return {
    ...f,
    esperaAte: f.esperaAte + ms,
    ...(f.olhaEmVolta === undefined ? {} : { olhaEmVolta: { ...f.olhaEmVolta, ate: f.olhaEmVolta.ate + ms } }),
    ...(guarda === undefined ? {} : { guarda }),
    ...(ignora === undefined ? {} : { ignora }),
    ...(fala === undefined ? {} : { fala }),
    ...(f.parado === undefined ? {} : { parado: { desde: f.parado.desde + ms } }),
  }
}

/** As fichas presas agora e quem prendeu cada uma. */
export function presasDe(fichas: Fichas): Map<string, string> {
  const presas = new Map<string, string>()
  for (const [id, f] of fichas) if (f.guarda?.fase === 'prendeu' && f.guarda.alvo !== undefined) presas.set(f.guarda.alvo, id)
  return presas
}

/** O que o juiz lê de uma ficha: quem a alcançou e espera o mestre, quem a prendeu, quem foi à luta com ela. */
export function vistaDoJuiz(fichas: Fichas, ficha: string): VistaDoJuiz {
  let alcancadaPor: string | null = null
  let presaPor: string | null = null
  let emLutaCom: string | null = null
  for (const [id, f] of fichas) {
    if (f.guarda?.alvo !== ficha) continue
    if (f.guarda.fase === 'alcancou') alcancadaPor = id
    if (f.guarda.fase === 'prendeu') presaPor = id
    if (f.guarda.fase === 'luta') emLutaCom = id
  }
  return { alcancadaPor, presaPor, emLutaCom }
}
