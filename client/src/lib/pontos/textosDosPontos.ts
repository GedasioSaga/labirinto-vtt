import { textoDoTamanho } from '../textoDoTamanho'
import type { ListaDePontos, MotivoDoPonto, Ponto } from './ponteDosPontos'

/**
 * AS FRASES DOS PONTOS (Voltar no tempo): a data, a linha da lista e a pergunta,
 * na hora deste PC. Puras: a tela e o aviso da abertura dizem a data do mesmo jeito.
 */

const NUMERO = new Intl.NumberFormat('pt-BR')
const DIA_DA_SEMANA = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })

function doisDigitos(numero: number): string {
  return String(numero).padStart(2, '0')
}

function hora(quando: Date): string {
  return `${quando.getHours()}h${doisDigitos(quando.getMinutes())}`
}

/** "12/12"; de outro ano, "12/12/2025". */
function dia(quando: Date, agora: Date): string {
  const curto = `${doisDigitos(quando.getDate())}/${doisDigitos(quando.getMonth() + 1)}`
  return quando.getFullYear() === agora.getFullYear() ? curto : `${curto}/${quando.getFullYear()}`
}

/** "12/12 às 21h40": sempre a data, e não "hoje", porque a frase também é lida depois. */
export function diaEHora(quandoMs: number, agoraMs: number = Date.now()): string {
  const quando = new Date(quandoMs)
  return `${dia(quando, new Date(agoraMs))} às ${hora(quando)}`
}

/** Dias inteiros entre as duas datas do calendário (0 = o mesmo dia). O arredondamento absorve a hora a mais ou a menos do horário de verão. */
function diasAtras(quando: Date, agora: Date): number {
  const meiaNoite = (data: Date): number => new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime()
  return Math.round((meiaNoite(agora) - meiaNoite(quando)) / 86_400_000)
}

/** "Hoje", "Ontem" ou "sáb., 12/12". */
export function nomeDoDia(quandoMs: number, agoraMs: number): string {
  const quando = new Date(quandoMs)
  const agora = new Date(agoraMs)
  const atras = diasAtras(quando, agora)
  if (atras === 0) return 'Hoje'
  if (atras === 1) return 'Ontem'
  return `${DIA_DA_SEMANA.format(quando)}, ${dia(quando, agora)}`
}

const TEXTO_DO_MOTIVO: Readonly<Record<MotivoDoPonto, string>> = {
  salvar: 'ao salvar',
  abrir: 'ao abrir',
  'antes-de-restaurar': 'guardado antes de voltar',
}

function textoDoQueMudou(mudaram: number): string {
  if (mudaram === 0) return 'nenhum arquivo mudou'
  return mudaram === 1 ? '1 arquivo mudou' : `${NUMERO.format(mudaram)} arquivos mudaram`
}

/** "Hoje, 21h40 · ao salvar · 3 arquivos mudaram". Sem ponto anterior para comparar (o primeiro, e os do Drive), sem a conta. */
export function linhaDoPonto(ponto: Pick<Ponto, 'quando' | 'motivo'> & { mudaram?: number | null }, agoraMs: number): string {
  const partes = [`${nomeDoDia(ponto.quando, agoraMs)}, ${hora(new Date(ponto.quando))}`, TEXTO_DO_MOTIVO[ponto.motivo]]
  if (ponto.mudaram !== undefined && ponto.mudaram !== null) partes.push(textoDoQueMudou(ponto.mudaram))
  return partes.join(' · ')
}

/** A pergunta antes de voltar (§7 do plano). */
export function perguntaDaVolta(quandoMs: number, agoraMs: number): string {
  return (
    `Mapas, aventuras e fichas voltam a ser os de ${diaEHora(quandoMs, agoraMs)}. O de agora fica guardado nesta lista. ` +
    'Mapas criados depois continuam, em Fora das pastas. Ficha de jogador criada depois continua, porque está no Lobby. ' +
    'O Labirinto vai reiniciar. Se houver outro Labirinto aberto, feche antes.'
  )
}

/** O espaço dos pontos e o da lixeira, que guarda o que os pontos trazem de volta. */
export function textoDoEspaco({ bytes, bytesDaLixeira }: Pick<ListaDePontos, 'bytes' | 'bytesDaLixeira'>): string {
  return `As datas ocupam ${textoDoTamanho(bytes)} neste PC. A lixeira, com os mapas, as fotos e os vídeos apagados, ocupa ${textoDoTamanho(bytesDaLixeira)}.`
}

/** Os itens na ordem em que vieram (do mais novo para o mais velho), um grupo por dia. */
export function porDia<T extends Pick<Ponto, 'quando'>>(itens: readonly T[], agoraMs: number): { dia: string; itens: T[] }[] {
  const grupos: { dia: string; itens: T[] }[] = []
  for (const item of itens) {
    const nome = nomeDoDia(item.quando, agoraMs)
    const ultimo = grupos.at(-1)
    if (ultimo?.dia === nome) ultimo.itens.push(item)
    else grupos.push({ dia: nome, itens: [item] })
  }
  return grupos
}
