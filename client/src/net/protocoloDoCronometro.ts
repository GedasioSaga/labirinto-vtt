/**
 * CRONÔMETRO: a mensagem do mestre ao jogador (docs/planos/mecanicas-novas/PLANO.md, seção 5).
 *
 * `cronometro` leva a LISTA inteira do que este jogador vê agora (até 3). Assim
 * o Parar e a troca de cena não precisam de mensagem própria: a lista nova já
 * não tem o cronômetro. Sai a cada mudança e a cada 10 s; a página conta
 * sozinha a partir do recebimento, sem relógio comum.
 *
 * Nunca viajam as ações ao zerar, a cena, o estado do mundo nem o "Segurar"
 * (lista branca em `cronometroNoHost.ts`). Ao zerar, o jogador recebe só o que
 * perceberia: a frase (`frase`, só depois do zero). O tremor com a frase vem
 * junto dela (`treme`: a página treme o mapa, sem recado próprio); o tremor sem
 * frase chega pelo `abalo` de sempre ("Tudo treme!").
 *
 * Aditiva: a página antiga cai no `default` do despacho e ignora.
 */
import {
  CRONOMETROS_MAX,
  ESTILOS_DO_CRONOMETRO,
  FRASE_DO_CRONOMETRO_MAX,
  ID_DO_CRONOMETRO_MAX,
  ROTULO_DO_CRONOMETRO_MAX,
  TEMPO_DO_CRONOMETRO_MAX_MS,
  type EstiloDoCronometro,
} from '../regras/cronometro'
import { avisarCampoIgnorado, leitorTolerante, lerSoVerdadeiro } from '../lib/fio/leitorTolerante'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'

/** De quanto em quanto o mestre manda de novo a lista a quem tem algo na tela (`cronometroNoHost.ts`). */
export const REENVIO_DO_CRONOMETRO_MS = 10_000
/**
 * Sem reenvio há mais que isso, o mestre parou de mandar (outra cena, sala fechada): a página
 * esconde a lista (`player/pagina/Cronometro.tsx`). Dois reenvios perdidos e mais 5 s de folga.
 */
export const CRONOMETRO_SEM_NOTICIA_MS = 25_000

export interface CronometroNoFio {
  id: string
  rotulo: string
  totalMs: number
  /** O que faltava quando o mestre mandou. */
  restanteMs: number
  rodando: boolean
  estilo: EstiloDoCronometro
  /** Volume do tique dos últimos 10 s (0 a 1). Ausente = sem tique. */
  tique?: number
  /** O pulso vermelho no fim. */
  pulso?: true
  zerado?: true
  /** O que o jogador lê no zero. Só vem depois do zero. */
  frase?: string
  /** A tela treme junto da frase, sem o recado "Tudo treme!" (conselho, volta 4). Só vem com a frase. */
  treme?: true
}

export interface CronometroHostMessage {
  type: 'cronometro'
  lista: CronometroNoFio[]
}

const ROTA = 'cronometro'

function ehEstilo(valor: unknown): valor is EstiloDoCronometro {
  return ESTILOS_DO_CRONOMETRO.some((estilo) => estilo === valor)
}

function ehTempo(valor: unknown): valor is number {
  return ehNumeroFinito(valor) && valor >= 0 && valor <= TEMPO_DO_CRONOMETRO_MAX_MS
}

function lerVolume(valor: unknown): number | null {
  return ehNumeroFinito(valor) && valor >= 0 && valor <= 1 ? valor : null
}

function lerFrase(valor: unknown): string | null {
  return ehTextoAte(valor, 1, FRASE_DO_CRONOMETRO_MAX) ? valor : null
}

/** Um item da lista: os obrigatórios tortos tiram só ele; os opcionais tortos saem sozinhos. */
function lerCronometroNoFio(bruto: unknown): CronometroNoFio | null {
  if (!isRecord(bruto)) return null
  const { id, rotulo, totalMs, restanteMs, rodando } = bruto
  if (!ehTextoAte(id, 1, ID_DO_CRONOMETRO_MAX) || !ehTextoAte(rotulo, 0, ROTULO_DO_CRONOMETRO_MAX)) return null
  if (!ehTempo(totalMs) || !ehTempo(restanteMs) || typeof rodando !== 'boolean') return null
  const ler = leitorTolerante(ROTA)
  const lido: CronometroNoFio = { id, rotulo, totalMs, restanteMs: Math.min(restanteMs, totalMs), rodando, estilo: ehEstilo(bruto.estilo) ? bruto.estilo : 'digital' }
  const tique = ler('tique', bruto.tique, lerVolume)
  if (tique !== undefined) lido.tique = tique
  if (ler('pulso', bruto.pulso, lerSoVerdadeiro) !== undefined) lido.pulso = true
  if (ler('zerado', bruto.zerado, lerSoVerdadeiro) !== undefined) lido.zerado = true
  const frase = ler('frase', bruto.frase, lerFrase)
  if (frase !== undefined) lido.frase = frase
  if (ler('treme', bruto.treme, lerSoVerdadeiro) !== undefined) lido.treme = true
  return lido
}

/** Valida o `cronometro`; `null` se não for ele ou se a lista não for lista. */
export function parseCronometroHostMessage(data: unknown): CronometroHostMessage | null {
  if (!isRecord(data) || data.type !== 'cronometro' || !Array.isArray(data.lista)) return null
  const lista: CronometroNoFio[] = []
  // O mestre manda no máximo os da regra; mais que isso é lixo.
  for (const item of data.lista.slice(0, CRONOMETROS_MAX)) {
    const lido = lerCronometroNoFio(item)
    if (lido === null) avisarCampoIgnorado(ROTA, 'lista[]')
    else lista.push(lido)
  }
  return { type: 'cronometro', lista }
}
