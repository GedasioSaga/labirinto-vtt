/** ACHAR: a busca da lista de pinos. Entende sem acento e no meio da palavra, e põe na frente o nome que começa pelo que se escreveu. */
import { semAcento } from '../../lib/semAcento'
import type { Pin } from '../../types/map'
import type { GrupoDePinos, IntencaoDoPino } from '../../types/mapa/pinosDeIntencao'
import { INTENCOES } from './intencoes'
import { estadoDoMestre, grupoDoPino, type PalavraDoEstado } from './quemVe'

export interface FiltroDosPinos {
  texto?: string
  intencao?: IntencaoDoPino | null
  estado?: PalavraDoEstado | null
  grupo?: GrupoDePinos | null
}

function pesoDaPalavra(palavra: string, nome: string, resto: string): number {
  if (nome.startsWith(palavra)) return 3
  if (nome.includes(` ${palavra}`)) return 2
  if (nome.includes(palavra)) return 1.5
  return resto.includes(palavra) ? 0.5 : -Infinity
}

/** `nomeDe`: como a lista chama cada pino (o de antes tem o resumo dele). */
export function procurarPinos<T extends Pin>(pins: readonly T[], { texto = '', intencao = null, estado = null, grupo = null }: FiltroDosPinos, nomeDe: (pin: T) => string): T[] {
  const palavras = semAcento(texto).split(' ').filter((p) => p !== '')
  const achados = pins.flatMap((pin): { peso: number; pin: T; nome: string }[] => {
    if (intencao !== null && pin.estilo?.intencao !== intencao) return []
    if (grupo !== null && (pin.estilo === undefined || grupoDoPino(pin) !== grupo)) return []
    if (estado !== null && (pin.estilo === undefined || estadoDoMestre(pin).palavra !== estado)) return []
    const nome = nomeDe(pin)
    const resto = semAcento(`${pin.regra?.lembrete ?? ''} ${pin.description} ${pin.estilo === undefined ? '' : INTENCOES[pin.estilo.intencao].nome}`)
    const peso = palavras.reduce((soma, p) => soma + pesoDaPalavra(p, semAcento(nome), resto), 0)
    return peso >= 0 ? [{ peso, pin, nome }] : []
  })
  return achados.sort((a, b) => b.peso - a.peso || a.nome.localeCompare(b.nome, 'pt-BR')).map(({ pin }) => pin)
}
