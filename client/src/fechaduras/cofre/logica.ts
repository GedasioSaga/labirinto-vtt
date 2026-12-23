import { TETO_DO_ALARGAR } from '../../lib/fechaduras/atributo'
import { geradorDaSemente, METAS_COM_RELOGIO } from '../../lib/fechaduras/roboDeGente'
import { NUMEROS_DO_COFRE_ESCOLHIDOS, NUMEROS_NO_DISCO_DO_COFRE, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import type { MetasDoTipo } from '../tipos'

/**
 * COFRE DE DISCO (docs/design/fechaduras/PLANO.md, tipo 4; porta de cofre): a
 * regra pura do jogo, determinística pela semente (sem DOM).
 *
 * O disco tem 40 números. A combinação (3 números; 4 no Difícil) sai da
 * semente e se gira ALTERNANDO o sentido, como num cofre de verdade: o 1º para
 * a direita (horário), o 2º para a esquerda, o 3º para a direita...
 *
 * Enquanto o jogador SEGURA (seta, botão ou a mão arrastando o disco), o disco
 * gira só no sentido da vez (a catraca trava o outro lado). Depois de MEIA
 * VOLTA sem soltar, a roda de dentro pega; daí em diante, ao passar pelo
 * número da vez, o disco dá um clique e abre uma janela curta (em TEMPO, igual
 * em qualquer velocidade). Soltar dentro da janela encaixa o número. Soltar
 * antes do clique não custa nada, mas a roda solta e pede meia volta de novo
 * (é isso que impede achar o número a toquinhos). Segurar além da janela deixa
 * o número escapar e gasta uma folga; quem continua segurando ouve o clique de
 * novo na volta seguinte. Sem folga, ou sem tempo, a tentativa falha. O
 * relógio começa no primeiro giro.
 *
 * SEM O CLIQUE (pedido de 21/12/2026, `Fechadura.clique === false`, só com a
 * combinação do mestre): gira igual, a roda pega igual, mas nada avisa o
 * número. O jogador para o disco no número da dica e solta: perto o bastante
 * (`tolerancia`), encaixa e assenta; longe, "errou", gasta uma folga e a roda
 * solta. Não há escapar segurando: quem aperta é o relógio. O motor anda mais
 * devagar (`velocidadeSemClique`), senão parar num número exato pede reflexo
 * de máquina. O mestre também escolhe se a sorteada tem 2 ou 3 números
 * (`numerosDoCofre`); a combinação escrita manda no tamanho.
 *
 * ÀS CEGAS (23/12/2026, o cofre do mapa com senha): a página não sabe a combinação, só quantos números tem, e quem
 * confere é o mestre. O disco gira igual e a roda pega igual; soltar com a roda pega GRAVA o número da marca. Cheia, a
 * partida fica `pronta` e a tela manda a combinação inteira; nada erra, nada gasta folga e não há relógio, porque aqui
 * o que se prova é saber a combinação. `apagarOUltimo` conserta a mão que passou do número.
 */

export const METAS: MetasDoTipo = METAS_COM_RELOGIO

/** Números no disco (0 a 39). */
export const NUMEROS_NO_DISCO = NUMEROS_NO_DISCO_DO_COFRE
/** Velocidade do disco com o motor (setas e botões), em números por segundo: uma volta em 2,5 s. */
export const VELOCIDADE = 16
/** Quanto girar sem soltar até a roda pegar: meia volta. */
export const EMBALO = NUMEROS_NO_DISCO / 2
/** O maior giro que a mão faz de uma vez (um puxão não atravessa o disco). */
export const GIRO_MAX_DA_MAO = 10
/** O passo interno do relógio: os eventos acontecem no instante certo mesmo num quadro longo. */
const SUBPASSO_MS = 5

export interface ConfigDoCofre {
  /** Quantos números tem a combinação. */
  numeros: number
  /** Quanto tempo a janela do clique fica aberta: o instante para soltar. */
  janelaMs: number
  /** Folgas: deixar o número escapar tantas vezes falha a tentativa. */
  escapadasMax: number
  /** O relógio da tentativa (o mesmo "em até" das metas do plano). */
  limiteMs: number
  /** Sem o clique: a que distância do número (em números do disco) soltar ainda encaixa. 0,5 = o número que o mostrador diz. */
  tolerancia: number
  /** Sem o clique: a velocidade do motor, em números por segundo (com o clique é a `VELOCIDADE`). */
  velocidadeSemClique: number
}

/** Os números de cada dificuldade, ajustados pelo robô que joga como gente (logica.test.ts). */
export const CONFIG_DO_COFRE: Readonly<Record<DificuldadeDaFechadura, ConfigDoCofre>> = {
  facil: { numeros: 3, janelaMs: 440, escapadasMax: 3, limiteMs: 45_000, tolerancia: 1.5, velocidadeSemClique: 8 },
  normal: { numeros: 3, janelaMs: 275, escapadasMax: 2, limiteMs: 60_000, tolerancia: 0.5, velocidadeSemClique: 6 },
  dificil: { numeros: 4, janelaMs: 225, escapadasMax: 3, limiteMs: 90_000, tolerancia: 0.5, velocidadeSemClique: 10 },
}

/** Quantos números tem a combinação sorteada desta porta: o que o mestre escolheu, ou o da dificuldade. */
export function numerosDaSorteada(fechadura: Pick<Fechadura, 'dificuldade' | 'numerosDoCofre'>): number {
  // O valor vem do fio sem revalidar (`isMapShape` é raso): só o 2 e o 3 cortam o sorteio.
  const escolhido = NUMEROS_DO_COFRE_ESCOLHIDOS.find((n) => n === fechadura.numerosDoCofre)
  return escolhido ?? CONFIG_DO_COFRE[fechadura.dificuldade].numeros
}

export type Sentido = 'horario' | 'anti'

/** Com o que o jogador gira: o motor (seta, botão) anda sozinho; a mão anda o que arrasta. */
export type ModoDeGirar = 'motor' | 'mao'

/** `pronta`: só às cegas, com todos os números gravados, à espera de mandar. */
export type FaseDoCofre = 'parado' | 'girando' | 'pronta' | 'aberta' | 'falhou'

export interface PartidaDoCofre {
  config: ConfigDoCofre
  combinacao: readonly number[]
  /** O disco clica no número da vez (o jogo de sempre); `false` = o jogador para no número da dica e solta. */
  clica: boolean
  /** A combinação é a que o jogador está gravando: ninguém aqui sabe a certa. */
  cega: boolean
  /** Quantos números já encaixaram (o da vez é `combinacao[atual]`). */
  atual: number
  /** O número sob a marca do disco, contínuo de 0 a 40 (sobe no horário). */
  posicao: number
  /** Onde o disco começou: `inicio + giroTotal` é o giro contínuo que a tela desenha (sem o salto do 39 para o 0). */
  inicio: number
  /** Todo o giro desde o começo, com sinal (horário +): a prova da catraca. Só o assentar do encaixe volta o disco. */
  giroTotal: number
  segurando: ModoDeGirar | null
  /** Quanto girou sem soltar nesta pegada (a roda pega em EMBALO). */
  embalo: number
  /** A janela do clique: `null` = fechada; número = quanto falta, em ms. */
  janelaMs: number | null
  escapadas: number
  tempoMs: number
  comecou: boolean
  fase: FaseDoCofre
  /** Quantas vezes o jogador começou a girar. */
  toques: number
  motivo: 'escapadas' | 'tempo' | null
}

/** `errou`: sem o clique, soltou com a roda pega longe do número da vez (gasta uma folga). */
/** `gravou`: às cegas, o número da marca entrou na combinação. */
export type EventoDoCofre = 'gravou' | 'girou' | 'contramao' | 'pegou' | 'clique' | 'encaixou' | 'soltou' | 'escapou' | 'errou' | 'abriu' | 'falhou'

export interface PassoDoCofre {
  partida: PartidaDoCofre
  eventos: EventoDoCofre[]
}

const modulo = (n: number): number => ((n % NUMEROS_NO_DISCO) + NUMEROS_NO_DISCO) % NUMEROS_NO_DISCO

/** O teto do alargar (a ficha atenta): no máximo 25% a mais de janela, como no Lock pick e no Arrombar. */
export const ALARGAR_MAX = TETO_DO_ALARGAR

export interface OpcoesDaPartida {
  /** A ficha atenta (Percepção, `lib/fechaduras/atributo.ts`): fração a mais na janela do clique, ou na margem no número sem o clique (0 a ALARGAR_MAX). */
  alargar?: number
  /** Às cegas: quantos números o jogador grava. Ausente = a partida de sempre. */
  asCegas?: number
}

export function criarPartida(fechadura: Fechadura, semente: number, opcoes: OpcoesDaPartida = {}): PartidaDoCofre {
  const alargar = 1 + Math.min(ALARGAR_MAX, Math.max(0, opcoes.alargar ?? 0))
  const base = CONFIG_DO_COFRE[fechadura.dificuldade]
  const sortear = geradorDaSemente(semente)
  // O sorteio tira sempre os números da dificuldade e corta para os que o mestre escolheu (2 e 3 nunca
  // passam de 3 ou 4): o disco começa no mesmo número de antes.
  const daSemente = Array.from({ length: base.numeros }, () => Math.floor(sortear() * NUMEROS_NO_DISCO)).slice(0, numerosDaSorteada(fechadura))
  // A combinação do mestre (`Fechadura.combinacao`) vale no lugar da semente, no tamanho dela.
  const cega = opcoes.asCegas !== undefined
  const combinacao = opcoes.asCegas !== undefined ? Array.from({ length: opcoes.asCegas }, () => 0) : (fechadura.combinacao ?? daSemente)
  // Sem a combinação do mestre o disco clica: a sorteada muda a cada tentativa e ninguém pode dar a dica dela.
  const clica = !cega && (fechadura.clique !== false || fechadura.combinacao === undefined)
  const numeros = combinacao.length
  // O alargar vale na margem que está em jogo: a janela com o clique, a tolerância sem ele.
  const config = alargar === 1 && numeros === base.numeros && !cega ? base : { ...base, numeros, limiteMs: cega ? Number.POSITIVE_INFINITY : base.limiteMs, janelaMs: base.janelaMs * alargar, tolerancia: base.tolerancia * alargar }
  // O disco começa num número qualquer, também da semente.
  const posicao = Math.floor(sortear() * NUMEROS_NO_DISCO)
  return { config, combinacao, clica, cega, atual: 0, posicao, inicio: posicao, giroTotal: 0, segurando: null, embalo: 0, janelaMs: null, escapadas: 0, tempoMs: 0, comecou: false, fase: 'parado', toques: 0, motivo: null }
}

export function terminou(partida: PartidaDoCofre): boolean {
  return partida.fase === 'aberta' || partida.fase === 'falhou'
}

/** O 1º número gira para a direita (horário), o 2º para a esquerda, e assim por diante. */
export function sentidoDaVez(partida: PartidaDoCofre): Sentido {
  return partida.atual % 2 === 0 ? 'horario' : 'anti'
}

/** Quanto o disco ainda gira, no sentido da vez, até passar pelo `numero` (o da vez, se não vier; 0 vira uma volta inteira). */
function distanciaAte(p: PartidaDoCofre, numero: number = p.combinacao[p.atual]): number {
  const d = sentidoDaVez(p) === 'horario' ? modulo(numero - p.posicao) : modulo(p.posicao - numero)
  return d === 0 ? NUMEROS_NO_DISCO : d
}

/** Começa a girar no sentido pedido. Na contramão a catraca não deixa: nada se mexe e o relógio não começa. */
export function segurar(partida: PartidaDoCofre, sentido: Sentido, modo: ModoDeGirar = 'motor'): PassoDoCofre {
  if (terminou(partida) || partida.fase === 'pronta' || partida.segurando !== null) return { partida, eventos: [] }
  if (sentido !== sentidoDaVez(partida)) return { partida, eventos: ['contramao'] }
  return {
    partida: { ...partida, segurando: modo, embalo: 0, janelaMs: null, fase: 'girando', comecou: true, toques: partida.toques + 1 },
    eventos: ['girou'],
  }
}

/** Gira o disco `numeros` no sentido da vez: a roda pega na meia volta e o número da vez clica ao passar (sem o clique, passa calado). */
function mover(p: PartidaDoCofre, numeros: number, eventos: EventoDoCofre[]): void {
  const sinal = sentidoDaVez(p) === 'horario' ? 1 : -1
  let resta = numeros
  while (resta > 1e-12) {
    let passo = resta
    let clicou = false
    if (p.embalo < EMBALO) {
      passo = Math.min(resta, EMBALO - p.embalo)
    } else if (p.clica && p.janelaMs === null) {
      const ate = distanciaAte(p)
      if (ate <= resta) {
        passo = ate
        clicou = true
      }
    }
    // O clique crava o disco exatamente no número (sem resto de ponto flutuante).
    p.posicao = clicou ? p.combinacao[p.atual] : modulo(p.posicao + sinal * passo)
    p.giroTotal += sinal * passo
    const antes = p.embalo
    p.embalo = Math.min(EMBALO, p.embalo + passo)
    if (antes < EMBALO && p.embalo >= EMBALO) eventos.push('pegou')
    if (clicou) {
      p.janelaMs = p.config.janelaMs
      eventos.push('clique')
    }
    resta -= passo
  }
}

/** A mão arrastando o disco: anda só o que girou (já filtrado pela catraca da tela), até GIRO_MAX_DA_MAO por vez. */
export function girar(partida: PartidaDoCofre, numeros: number): PassoDoCofre {
  if (terminou(partida) || partida.segurando !== 'mao' || numeros <= 0) return { partida, eventos: [] }
  const p: PartidaDoCofre = { ...partida }
  const eventos: EventoDoCofre[] = []
  mover(p, Math.min(GIRO_MAX_DA_MAO, numeros), eventos)
  return { partida: p, eventos }
}

/**
 * Solta: com a janela aberta, encaixa o número; antes do clique, a roda solta (meia volta de novo).
 * O encaixe ASSENTA o disco no número (o dente da roda puxa o disco de volta o que ele andou depois do
 * clique): o número escrito na combinação é o que fica sob a marca.
 */
export function soltar(partida: PartidaDoCofre): PassoDoCofre {
  if (partida.segurando === null || terminou(partida)) return { partida, eventos: [] }
  const parado: PartidaDoCofre = { ...partida, segurando: null, embalo: 0, janelaMs: null, fase: 'parado' }
  if (partida.cega) return gravarNumero(partida, parado)
  if (!partida.clica) return soltarSemClique(partida, parado)
  if (partida.janelaMs === null) return { partida: parado, eventos: ['soltou'] }
  const alvo = partida.combinacao[partida.atual]
  const horario = sentidoDaVez(partida) === 'horario'
  const passou = horario ? modulo(partida.posicao - alvo) : modulo(alvo - partida.posicao)
  return encaixar(parado, alvo, partida.giroTotal - (horario ? passou : -passou))
}

/** O número da vez encaixa: o disco assenta nele (`giroTotal` acompanha) e o próximo gira para o outro lado. */
function encaixar(parado: PartidaDoCofre, alvo: number, giroTotal: number): PassoDoCofre {
  const assentado: PartidaDoCofre = { ...parado, posicao: alvo, giroTotal, atual: parado.atual + 1 }
  if (assentado.atual >= assentado.combinacao.length) return { partida: { ...assentado, fase: 'aberta', motivo: null }, eventos: ['encaixou', 'abriu'] }
  return { partida: assentado, eventos: ['encaixou'] }
}

/**
 * Sem o clique: antes de a roda pegar, soltar não custa nada (meia volta de novo). Com a roda pega,
 * soltar confere a marca: até `tolerancia` do número da vez, encaixa e assenta; mais longe, errou e
 * gasta uma folga (a roda solta). Sem folga, trava.
 */
function soltarSemClique(partida: PartidaDoCofre, parado: PartidaDoCofre): PassoDoCofre {
  if (partida.embalo < EMBALO) return { partida: parado, eventos: ['soltou'] }
  const alvo = partida.combinacao[partida.atual]
  // O desvio com sinal da marca ao número, pelo caminho mais curto (de -20 a 20).
  const adiante = modulo(partida.posicao - alvo)
  const desvio = adiante > NUMEROS_NO_DISCO / 2 ? adiante - NUMEROS_NO_DISCO : adiante
  if (Math.abs(desvio) <= partida.config.tolerancia) return encaixar(parado, alvo, partida.giroTotal - desvio)
  const escapadas = partida.escapadas + 1
  if (escapadas >= partida.config.escapadasMax) return { partida: { ...parado, escapadas, fase: 'falhou', motivo: 'escapadas' }, eventos: ['errou', 'falhou'] }
  return { partida: { ...parado, escapadas }, eventos: ['errou'] }
}

/** Às cegas: com a roda pega, o número da marca entra na casa da vez e o disco assenta nele. */
function gravarNumero(partida: PartidaDoCofre, parado: PartidaDoCofre): PassoDoCofre {
  if (partida.embalo < EMBALO) return { partida: parado, eventos: ['soltou'] }
  const inteiro = Math.round(partida.posicao)
  const numero = modulo(inteiro)
  const combinacao = partida.combinacao.map((n, i) => (i === partida.atual ? numero : n))
  const atual = partida.atual + 1
  const fase = atual >= combinacao.length ? 'pronta' : 'parado'
  return { partida: { ...parado, combinacao, atual, fase, posicao: numero, giroTotal: partida.giroTotal - (partida.posicao - inteiro) }, eventos: ['gravou'] }
}

/** Às cegas: tira o último número gravado; o disco fica onde está e o sentido volta a ser o dele. */
export function apagarOUltimo(partida: PartidaDoCofre): PartidaDoCofre {
  if (!partida.cega || partida.atual === 0 || partida.segurando !== null || terminou(partida)) return partida
  return { ...partida, atual: partida.atual - 1, fase: 'parado' }
}

/** Às cegas: a combinação não abriu. O disco fica onde está e tudo se grava de novo. */
export function recomecarAsCegas(partida: PartidaDoCofre): PartidaDoCofre {
  return partida.cega ? { ...partida, atual: 0, fase: 'parado', segurando: null, embalo: 0 } : partida
}

/** Anda `ms` no tempo do jogo: o motor gira o disco e a janela do clique corre (com o motor ou com a mão parada). */
export function avancar(partida: PartidaDoCofre, ms: number): PassoDoCofre {
  if (terminou(partida) || ms <= 0 || !partida.comecou) return { partida, eventos: [] }
  const p: PartidaDoCofre = { ...partida }
  const eventos: EventoDoCofre[] = []
  const limite = p.config.limiteMs
  let resta = Math.min(ms, limite - p.tempoMs)
  while (resta > 0 && !terminou(p)) {
    const dt = Math.min(SUBPASSO_MS, resta)
    resta -= dt
    p.tempoMs += dt
    if (p.segurando === null) continue
    // A janela que já estava aberta corre primeiro: o clique deste subpasso só começa a contar no próximo.
    if (p.janelaMs !== null) {
      p.janelaMs -= dt
      if (p.janelaMs <= 0) {
        p.janelaMs = null
        p.escapadas += 1
        eventos.push('escapou')
        if (p.escapadas >= p.config.escapadasMax) {
          p.fase = 'falhou'
          p.motivo = 'escapadas'
          p.segurando = null
          eventos.push('falhou')
          break
        }
      }
    }
    if (p.segurando === 'motor') mover(p, (velocidadeDoMotor(p) * dt) / 1000, eventos)
  }
  if (!terminou(p) && p.tempoMs >= limite) {
    p.fase = 'falhou'
    p.motivo = 'tempo'
    p.segurando = null
    p.janelaMs = null
    eventos.push('falhou')
  }
  return { partida: p, eventos }
}

/** Com o motor, quantos ms até o próximo clique (a roda pegando no caminho). `null` = sem o clique, parado, mão ou janela aberta. */
export function msAteOClique(partida: PartidaDoCofre): number | null {
  if (!partida.clica || partida.segurando !== 'motor' || partida.janelaMs !== null || terminou(partida)) return null
  return msAte(partida, partida.combinacao[partida.atual], VELOCIDADE)
}

/**
 * Sem o clique, com o motor: quantos ms até a marca passar pelo `numero` (o da vez, se não vier), a roda
 * pegando no caminho; em cima dele, uma volta. `null` = com o clique, parado, mão ou fim. O robô mira por aqui.
 */
export function msAteONumero(partida: PartidaDoCofre, numero: number = partida.combinacao[partida.atual]): number | null {
  if (partida.clica || partida.segurando !== 'motor' || terminou(partida)) return null
  return msAte(partida, numero, partida.config.velocidadeSemClique)
}

/** A velocidade do motor nesta partida: mais devagar sem o clique. */
function velocidadeDoMotor(p: PartidaDoCofre): number {
  return p.clica ? VELOCIDADE : p.config.velocidadeSemClique
}

function msAte(partida: PartidaDoCofre, numero: number, velocidade: number): number {
  const falta = Math.max(0, EMBALO - partida.embalo)
  const naPega = falta === 0 ? partida : { ...partida, posicao: modulo(partida.posicao + (sentidoDaVez(partida) === 'horario' ? falta : -falta)) }
  return ((falta + distanciaAte(naPega, numero)) / velocidade) * 1000
}
