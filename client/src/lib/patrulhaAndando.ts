import type { MapData, ModoDaPatrulha, PassoDaPatrulha, TokenPatrol } from '../types/map'
import { TENTAR_DE_NOVO_MS } from './andarPeloCaminho'
import type { Andarilho } from './caminhamento/andarilho'
import { type AvisoDoNpc, avisoDepoisDeChegar, avisoDoFim, type MotorDosNpcs, motorImediato, type MudancaDePorta, TiqueDosNpcs } from './caminhamento/tiqueDosNpcs'
import { estaCongelada } from './congelar'
import { comEfeitos, olhandoParaOnde, type EfeitosDosPassos, type Execucao, executarPassos, falaAteDepois, falaVencida, segurada, temEfeito } from './etapasDoNpc'
import { passosDoPonto, tokenPatrolOf, VELOCIDADE_PADRAO } from './npcPatrol'
import { PASSO_DA_ROTINA_MS, passoEmPx } from './rotinaAndando'
import { levandoOQueEDelas } from './veiculo/levarJunto'

export { adiarEsperas } from './rotinaAndando'

/**
 * PATRULHA ANDANDO — "Patrulhar sozinha": ligada, a ficha anda pela própria
 * rota de patrulha (`lib/npcPatrol.ts`) casa a casa, como a rotina andando
 * (`lib/rotinaAndando.ts`), e em cada ponto faz a MACRO dele (esperar, olhar,
 * falar, sumir...) antes de seguir, em circuito (1-2-3-1) ou em vai-e-volta
 * (1-2-3-2-1). Até o mestre tocar "Parar".
 *
 * O trecho até o ponto anda pelo motor de caminhos, como a rotina
 * (`lib/caminhamento/`): contorna parede e as outras fichas, abre a porta
 * destrancada diante de si e a fecha atrás, e a ficha NUNCA pula. Sem jeito de
 * chegar (porta trancada, ficha tapando), desiste do ponto com o motivo
 * (`aviso`), espera `TENTAR_DE_NOVO_MS` e segue a ronda sem a macro dele.
 *
 * Diferente da rotina, não depende de aventura nem de estado do mundo: a rota
 * é da ficha, na cena aberta. Por isso o agendador recebe só o MAPA aberto —
 * ficha que saiu dele (removida, cena trocada) para de patrulhar.
 *
 * Aqui só o agendador puro: quem anda, para onde e quando. Aplicar o passo é
 * do editor (`stores/patrulhaAndandoStore.ts`), fora do Ctrl+Z. Quem está
 * andando vive só na memória do editor: o arquivo guarda a rota e a
 * configuração, nunca "ligada" — o mapa reaberto volta com todo mundo parado.
 */

/** O mesmo tique da rotina: emenda no deslize de 240 ms do jogador. */
export const PASSO_DA_PATRULHA_MS = PASSO_DA_ROTINA_MS
/** Parada no ponto de mapa antigo (sem macro): o `PASSO_PADRAO`, em ms. */
export const ESPERA_NO_PONTO_MS = 2000

/** A ficha com a patrulha ligada. */
export interface FichaPatrulhando {
  /** Índice, em `pontos`, do ponto para onde ela anda agora (ou anda ao terminar a macro do ponto). */
  destino: number
  /** No vai-e-volta, para que lado da rota ela segue (1 = rumo ao último). No circuito, sempre 1. */
  sentido: 1 | -1
  /** Parada no ponto (ou depois de desistir de um): não anda antes deste instante. */
  esperaAte: number
  /** O trecho rumo ao ponto, no motor (`lib/caminhamento/andarilho.ts`); o do ponto anterior enquanto ela faz a macro. Ausente: começar no próximo passo. */
  andarilho?: Andarilho
  /** Desistiu de um ponto e por quê (porta trancada, ficha no caminho): para o mestre ver. */
  aviso?: AvisoDoNpc
  /** Fazendo a macro do ponto `ponto`: o próximo passo a fazer é `passo`. Ausente: andando. */
  noPonto?: { ponto: number; passo: number }
  /** Parada no passo "Esperar o mestre": só sai com `seguirPatrulha` ("Seguir" no painel). */
  esperandoMestre?: true
  /** Passo "Velocidade": casas/s só neste trecho; ao chegar ao próximo ponto, volta à da rota. */
  velocidadeDoTrecho?: number
  /** Falou e já saiu andando: a fala fica no balão até este instante (`Execucao.falaAte`). */
  falaAte?: number
}

/** Fichas com a patrulha ligada, por id. */
export type PatrulhasAndando = ReadonlyMap<string, FichaPatrulhando>

/** O passo de uma ficha, aplicado ao mapa por `moverPatrulhas`. */
export interface MovimentoDaPatrulha extends EfeitosDosPassos {
  tokenId: string
  x: number
  y: number
  /** Presente quando ela CHEGOU a um ponto: vira o `atual` da rota. */
  atual?: number
}

/**
 * Os passos que a ficha faz ao chegar ao ponto `indice` da `rota`. O padrão lê
 * a macro gravada no ponto (`passosDoPonto`: ponto de mapa antigo vale
 * [Esperar 2 s]); quem chama pode trocar a fonte.
 */
export type PassosDoPonto = (rota: TokenPatrol, indice: number) => readonly PassoDaPatrulha[]

export const passosDaRota: PassosDoPonto = (rota, indice) => {
  const ponto = rota.pontos[indice]
  return ponto === undefined ? [] : passosDoPonto(ponto)
}

/** O ponto depois de `indice` na ordem da ronda, e o sentido em que se segue dele. */
export function proximoPonto(indice: number, sentido: 1 | -1, total: number, modo: ModoDaPatrulha): { indice: number; sentido: 1 | -1 } {
  if (total < 2) return { indice: 0, sentido: 1 }
  if (modo === 'circuito') return { indice: (indice + 1) % total, sentido: 1 }
  const seguinte = indice + sentido
  // Bateu na ponta: volta pelo mesmo caminho.
  if (seguinte < 0 || seguinte >= total) return { indice: indice - sentido, sentido: sentido === 1 ? -1 : 1 }
  return { indice: seguinte, sentido }
}

function modoDa(rota: TokenPatrol): ModoDaPatrulha {
  return rota.modo ?? 'circuito'
}

/** A rota de patrulha andável da ficha `tokenId` no mapa: com 2 pontos ou mais. */
function rotaAndavel(map: MapData, tokenId: string): { x: number; y: number; fala: string | undefined; congelada: boolean; rota: TokenPatrol } | null {
  const token = map.tokens.find((t) => t.id === tokenId)
  const rota = token === undefined ? null : tokenPatrolOf(token)
  if (token === undefined || rota === null || rota.pontos.length < 2) return null
  return { x: token.x, y: token.y, fala: token.fala, congelada: estaCongelada(token), rota }
}

/** O nome do pedido de caminho da patrulha de `tokenId` na agenda do motor (a rotina usa outro). */
export function chaveDaPatrulha(tokenId: string): string {
  return `patrulha:${tokenId}`
}

/** A patrulha anda só no mapa aberto: é a única cena do tique dela. */
const MAPA_ABERTO = 'aberto'
const MOTOR_IMEDIATO = motorImediato()

/** A ficha rumo ao ponto `seguinte`, com o trecho, o aviso e o tempo da fala que ficam. */
function rumoA(seguinte: { indice: number; sentido: 1 | -1 }, esperaAte: number, andarilho: Andarilho, aviso: AvisoDoNpc | undefined, falaAte: number | undefined): FichaPatrulhando {
  return { destino: seguinte.indice, sentido: seguinte.sentido, esperaAte, andarilho, ...(aviso === undefined ? {} : { aviso }), ...(falaAte === undefined ? {} : { falaAte }) }
}

/**
 * Liga a patrulha de `tokenId`. Em cima de um ponto da rota (o atual primeiro),
 * a ficha sai rumo ao seguinte; fora da rota (o mestre a arrastou), volta antes
 * ao ponto onde parou. Sem rota de 2 pontos, ou ficha fora do mapa: não liga.
 */
export function ligarPatrulha(andando: PatrulhasAndando, map: MapData, tokenId: string, now: number): PatrulhasAndando {
  const achada = rotaAndavel(map, tokenId)
  if (achada === null) return andando
  const { rota } = achada
  const emCima = (i: number) => rota.pontos[i]?.x === achada.x && rota.pontos[i]?.y === achada.y
  const aqui = emCima(rota.atual) ? rota.atual : rota.pontos.findIndex((_, i) => emCima(i))
  const rumo = aqui === -1 ? { indice: rota.atual, sentido: 1 as const } : proximoPonto(aqui, 1, rota.pontos.length, modoDa(rota))
  const next = new Map(andando)
  next.set(tokenId, { destino: rumo.indice, sentido: rumo.sentido, esperaAte: now })
  return next
}

export function desligarPatrulha(andando: PatrulhasAndando, tokenId: string): PatrulhasAndando {
  if (!andando.has(tokenId)) return andando
  const next = new Map(andando)
  next.delete(tokenId)
  return next
}

/** "Seguir" do painel: a ficha parada em "Esperar o mestre" faz o resto da macro e segue. Quem não espera: o mesmo mapa. */
export function seguirPatrulha(andando: PatrulhasAndando, tokenId: string, now: number): PatrulhasAndando {
  const ficha = andando.get(tokenId)
  if (ficha?.esperandoMestre !== true) return andando
  const { esperandoMestre: _parou, ...resto } = ficha
  const next = new Map(andando)
  next.set(tokenId, { ...resto, esperaAte: now })
  return next
}

/** A ficha depois de um pedaço da macro do ponto `ponto`. */
function depoisDosPassos(ficha: FichaPatrulhando, ponto: number, ex: Execucao): FichaPatrulhando {
  const { noPonto: _antes, esperandoMestre: _parou, velocidadeDoTrecho: _velocidade, falaAte, ...resto } = ficha
  const velocidadeDoTrecho = ex.velocidade ?? ficha.velocidadeDoTrecho
  return {
    ...resto,
    esperaAte: ex.esperaAte,
    ...(ex.proximo === null ? {} : { noPonto: { ponto, passo: ex.proximo } }),
    ...(ex.esperandoMestre ? { esperandoMestre: true as const } : {}),
    ...(velocidadeDoTrecho === undefined ? {} : { velocidadeDoTrecho }),
    ...falaAteDepois(falaAte, ex),
  }
}

/**
 * Um tique do relógio: para cada ficha com a patrulha ligada, o resto da macro
 * do ponto onde ela está e/ou um passo rumo ao ponto seguinte, na velocidade do
 * trecho, pelo caminho em grade. Ao chegar, o ponto vira o `atual` e a macro
 * dele começa no mesmo tique (`executarPassos`, com os passos de `passosDe`);
 * acabada a macro, ela segue. A fala acaba quando a ficha volta a andar; a que
 * nenhum passo segurou no ponto fica o tempo de ler (`falaAte`), andando.
 * - sem jeito de chegar ao ponto: desiste dele com o motivo (`aviso`) e, depois
 *   de `TENTAR_DE_NOVO_MS`, segue para o seguinte da ronda;
 * - ficha em `paradas` (um jogador segura, o mestre arrasta), congelada pelo
 *   mestre, esperando ou à espera do mestre: nada;
 * - ficha que saiu do mapa, perdeu a rota ou ficou com menos de 2 pontos: para.
 * `portas`: as que as fichas abriram e fecharam, para aplicar no mapa.
 * `motor`: a agenda de caminhos do editor; sem ele, cada caminho sai no mesmo tique.
 */
export function darPassoDaPatrulha(
  map: MapData,
  andando: PatrulhasAndando,
  now: number,
  paradas: ReadonlySet<string> = new Set(),
  passosDe: PassosDoPonto = passosDaRota,
  motor: MotorDosNpcs = MOTOR_IMEDIATO,
): { movimentos: MovimentoDaPatrulha[]; portas: MudancaDePorta[]; andando: PatrulhasAndando } {
  const movimentos: MovimentoDaPatrulha[] = []
  const next = new Map<string, FichaPatrulhando>()
  const mundo = new TiqueDosNpcs(motor, now)
  for (const [tokenId, ficha] of andando) {
    const achada = rotaAndavel(map, tokenId)
    if (achada === null) {
      motor.agenda.cancelar(chaveDaPatrulha(tokenId))
      continue
    }
    if (paradas.has(tokenId) || achada.congelada) {
      next.set(tokenId, ficha)
      continue
    }
    const { rota } = achada
    const aqui = { x: achada.x, y: achada.y }
    const calada = falaVencida(ficha, now)
    let estado = calada ?? ficha
    let efeitos: EfeitosDosPassos = calada === null ? {} : { fala: null }
    if (segurada(estado, now)) {
      if (temEfeito(efeitos)) movimentos.push({ tokenId, ...aqui, ...efeitos })
      next.set(tokenId, estado)
      continue
    }

    // O resto da macro do ponto onde ela está.
    if (estado.noPonto !== undefined) {
      const { ponto, passo } = estado.noPonto
      const ex = executarPassos(passosDe(rota, ponto), passo, now)
      efeitos = { ...efeitos, ...ex.efeitos }
      estado = depoisDosPassos(estado, ponto, ex)
      if (segurada(estado, now)) {
        if (temEfeito(efeitos)) movimentos.push({ tokenId, ...aqui, ...efeitos })
        next.set(tokenId, estado)
        continue
      }
    }

    // Rota encurtada enquanto ela andava ("Tirar último ponto"): o destino volta para dentro.
    const destino = Math.min(estado.destino, rota.pontos.length - 1)
    const ponto = rota.pontos[destino]
    if (ponto === undefined) continue
    const velocidade = estado.velocidadeDoTrecho ?? rota.velocidade ?? VELOCIDADE_PADRAO
    const tique = mundo.andar(chaveDaPatrulha(tokenId), MAPA_ABERTO, map, tokenId, ponto, estado.andarilho, passoEmPx(map.grid, velocidade))
    if (tique === null) continue
    const { para, andarilho } = tique
    const andou = para.x !== aqui.x || para.y !== aqui.y
    // Voltou a andar: a fala acaba, menos a que ainda tem tempo de leitura.
    if (andou && estado.falaAte === undefined && (achada.fala !== undefined || efeitos.fala !== undefined)) efeitos = { ...efeitos, fala: null }
    const seguinte = proximoPonto(destino, estado.sentido, rota.pontos.length, modoDa(rota))
    if (tique.situacao === 'desistiu') {
      // Não chegou: o ponto não vira o atual nem faz a macro, e a velocidade do trecho acaba com ele.
      if (andou || temEfeito(efeitos)) movimentos.push({ tokenId, x: para.x, y: para.y, ...efeitos })
      next.set(tokenId, rumoA(seguinte, now + TENTAR_DE_NOVO_MS, andarilho, avisoDoFim(andarilho.fim, ponto, now) ?? estado.aviso, estado.falaAte))
      continue
    }
    if (tique.situacao !== 'chegou') {
      if (andou || temEfeito(efeitos)) movimentos.push({ tokenId, x: para.x, y: para.y, ...efeitos })
      next.set(tokenId, { ...estado, destino, andarilho })
      continue
    }

    // Chegou: o ponto vira o atual, a velocidade do trecho acaba e a macro dele começa já.
    const ex = executarPassos(passosDe(rota, destino), 0, now)
    efeitos = { ...efeitos, ...ex.efeitos }
    if (andou || rota.atual !== destino || temEfeito(efeitos)) movimentos.push({ tokenId, x: para.x, y: para.y, atual: destino, ...efeitos })
    next.set(tokenId, depoisDosPassos(rumoA(seguinte, now, andarilho, avisoDepoisDeChegar(estado.aviso, ponto), estado.falaAte), destino, ex))
  }
  return { movimentos, portas: mundo.portas.map(({ wallId, aberta }) => ({ wallId, aberta })), andando: next }
}

/**
 * Os passos aplicados a um mapa: a ficha no lugar novo, na chegada o ponto como
 * `atual` da rota, e o que a macro mudou nela (frente, cone da vigia, fala,
 * oculta). Pura e reaplicável a qualquer versão do mapa (é o `transform` de
 * `applyPlayerChange`, que a repassa ao histórico): ponto que não existe naquela
 * versão não vira `atual`. Mesmo mapa quando nada muda. A carroça em patrulha
 * leva quem vai a bordo, a tocha e a porta (`lib/veiculo/levarJunto.ts`).
 */
export function moverPatrulhas(map: MapData, movimentos: readonly MovimentoDaPatrulha[]): MapData {
  if (movimentos.length === 0) return map
  const porFicha = new Map(movimentos.map((m): [string, MovimentoDaPatrulha] => [m.tokenId, m]))
  let mudou = false
  const tokens = map.tokens.map((token) => {
    const m = porFicha.get(token.id)
    if (m === undefined) return token
    const rota = token.patrulha
    const novoAtual = m.atual !== undefined && rota !== undefined && m.atual < rota.pontos.length && m.atual !== rota.atual ? m.atual : undefined
    let t = comEfeitos(olhandoParaOnde(token, m), m)
    if (t.x !== m.x || t.y !== m.y) t = { ...t, x: m.x, y: m.y }
    if (novoAtual !== undefined && rota !== undefined) t = { ...t, patrulha: { ...rota, atual: novoAtual } }
    if (t !== token) mudou = true
    return t
  })
  return mudou ? levandoOQueEDelas(map, { ...map, tokens }) : map
}

/** A ficha `tokenId` sem a fala ("Parar" no meio de um "Falar"); o MESMO mapa se ela já estava calada. */
export function calarFicha(map: MapData, tokenId: string): MapData {
  const index = map.tokens.findIndex((t) => t.id === tokenId)
  const token = map.tokens[index]
  if (token === undefined || !('fala' in token)) return map
  const tokens = [...map.tokens]
  tokens[index] = comEfeitos(token, { fala: null })
  return { ...map, tokens }
}
