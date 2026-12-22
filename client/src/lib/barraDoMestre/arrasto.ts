/**
 * ARRASTAR ALGO PARA A BARRA (22/12/2026, item 45): o pacote do arrasto nativo. Quem sai de uma lista escreve o próprio
 * tipo; a barra também aceita a linha de "Objetos do mapa", que já se arrastava até as camadas (`lib/camadas/arrastoDeItem.ts`).
 * O que vem de fora do programa é lido com desconfiança: torto, não põe nada.
 */
import { lerArrasto, temArrastoDeItem } from '../camadas/arrastoDeItem'
import { isRecord } from '../fio/validar'
import { textoAparado } from '../../documentos/leituraBasica'
import { lerAcaoDaBarra } from './leitor'
import { CASAS_DA_PAGINA, NOME_DA_CASA_MAX, PAGINAS_DA_BARRA, type AcaoDaBarra, type LugarNaBarra } from './tipos'

export const TIPO_DO_ARRASTO_DA_BARRA = 'application/x-labirinto-barra'
/** Uma casa da própria barra mudando de lugar. */
export const TIPO_DA_CASA_ARRASTADA = 'application/x-labirinto-barra-casa'

/** Teto do pacote: nome, dois ids e sobra. */
const PACOTE_MAX = 1000

export interface ItemDaBarra {
  nome: string
  acao: AcaoDaBarra
}

export type ArrastoLido = { tipo: 'item'; item: ItemDaBarra } | { tipo: 'casa'; de: LugarNaBarra } | { tipo: 'recusa'; aviso: string }

export function escreverArrastoDaBarra(dados: DataTransfer, item: ItemDaBarra): void {
  dados.setData(TIPO_DO_ARRASTO_DA_BARRA, JSON.stringify(item))
  dados.effectAllowed = 'copy'
}

export function escreverCasaArrastada(dados: DataTransfer, { pagina, casa }: LugarNaBarra): void {
  dados.setData(TIPO_DA_CASA_ARRASTADA, JSON.stringify({ pagina, casa }))
  dados.effectAllowed = 'move'
}

/** Durante o arrasto o navegador só mostra os tipos: basta para a barra se acender. */
export function temArrastoDaBarra(dados: DataTransfer): boolean {
  const tipos = Array.from(dados.types)
  return tipos.includes(TIPO_DO_ARRASTO_DA_BARRA) || tipos.includes(TIPO_DA_CASA_ARRASTADA) || temArrastoDeItem(dados)
}

function lerPacote(dados: DataTransfer, tipo: string): Record<string, unknown> | null {
  const bruto = dados.getData(tipo)
  if (bruto === '' || bruto.length > PACOTE_MAX) return null
  try {
    const lido: unknown = JSON.parse(bruto)
    return isRecord(lido) ? lido : null
  } catch {
    return null
  }
}

/** A alavanca de um mapa que ainda não é aventura sai sem cena: vale a que a barra acabou de criar. */
export function comACena(acao: AcaoDaBarra, cenaId: string): AcaoDaBarra {
  return 'cenaId' in acao && acao.cenaId === '' ? { ...acao, cenaId } : acao
}

const inteiroAte = (valor: unknown, quantos: number): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor < quantos

/** O que foi solto na barra. `cenaId` = a cena aberta, a da linha de "Objetos do mapa". `null` = nada nosso. */
export function lerArrastoDaBarra(dados: DataTransfer, cenaId: string): ArrastoLido | null {
  const casa = lerPacote(dados, TIPO_DA_CASA_ARRASTADA)
  if (casa !== null) return inteiroAte(casa.pagina, PAGINAS_DA_BARRA) && inteiroAte(casa.casa, CASAS_DA_PAGINA) ? { tipo: 'casa', de: { pagina: casa.pagina, casa: casa.casa } } : null
  const pacote = lerPacote(dados, TIPO_DO_ARRASTO_DA_BARRA)
  if (pacote !== null) {
    const bruta = isRecord(pacote.acao) && pacote.acao.cenaId === '' ? { ...pacote.acao, cenaId } : pacote.acao
    const acao = lerAcaoDaBarra(bruta)
    return acao === null ? null : { tipo: 'item', item: { nome: textoAparado(pacote.nome, NOME_DA_CASA_MAX), acao } }
  }
  const doMapa = lerArrasto(dados)
  if (doMapa === null) return null
  const { tipo: peca, id } = doMapa
  // A linha de "Objetos do mapa" não leva o nome: quem põe na casa pergunta ao mapa.
  if (peca === 'ficha' || peca === 'objeto' || peca === 'pino') return { tipo: 'item', item: { nome: '', acao: { tipo: 'peca', cenaId, peca, id } } }
  return { tipo: 'recusa', aviso: 'Na barra cabem fichas, objetos e pinos do mapa. Sala, porta, escada e texto, não.' }
}
