/**
 * A LEITURA DA BARRA DE ATALHOS do `adventure.json` (22/12/2026, item 45): casa torta sai sozinha; na casa repetida vale a
 * última; a lista volta na ordem da barra. Alvo que não existe mais fica: a tela o mostra cinza, com o motivo. Pura.
 */
import { textoAparado } from '../../documentos/leituraBasica'
import { DICE_FORMULA_MAX } from '../dice'
import { ehTextoAte, isRecord } from '../fio/validar'
import { CASAS_DA_PAGINA, NOME_DA_CASA_MAX, PAGINAS_DA_BARRA, type AcaoDaBarra, type CasaDaBarra } from './tipos'

const ID_MAX = 200
const PECAS = ['ficha', 'objeto', 'pino'] as const
const COM_AUTOMACAO = ['objeto', 'pino'] as const

const ehId = (valor: unknown): valor is string => ehTextoAte(valor, 1, ID_MAX)
const ehPosicao = (valor: unknown, quantas: number): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor < quantas

export function lerAcaoDaBarra(valor: unknown): AcaoDaBarra | null {
  if (!isRecord(valor)) return null
  switch (valor.tipo) {
    case 'som':
      return ehId(valor.somId) ? { tipo: 'som', somId: valor.somId } : null
    case 'cena':
      return ehId(valor.cenaId) ? { tipo: 'cena', cenaId: valor.cenaId } : null
    case 'personagem':
      return ehId(valor.personagemId) ? { tipo: 'personagem', personagemId: valor.personagemId } : null
    case 'peca': {
      const peca = PECAS.find((p) => p === valor.peca)
      return peca !== undefined && ehId(valor.cenaId) && ehId(valor.id) ? { tipo: 'peca', cenaId: valor.cenaId, peca, id: valor.id } : null
    }
    case 'automacao': {
      const onde = COM_AUTOMACAO.find((o) => o === valor.onde)
      return onde !== undefined && ehId(valor.cenaId) && ehId(valor.id) ? { tipo: 'automacao', cenaId: valor.cenaId, onde, id: valor.id } : null
    }
    case 'rolagem': {
      const formula = textoAparado(valor.formula, DICE_FORMULA_MAX)
      return formula === '' ? null : { tipo: 'rolagem', formula, ...(valor.escondida === true ? { escondida: true } : {}) }
    }
    default:
      return null
  }
}

export function lerCasaDaBarra(valor: unknown): CasaDaBarra | null {
  if (!isRecord(valor) || !ehPosicao(valor.pagina, PAGINAS_DA_BARRA) || !ehPosicao(valor.casa, CASAS_DA_PAGINA)) return null
  const acao = lerAcaoDaBarra(valor.acao)
  return acao === null ? null : { pagina: valor.pagina, casa: valor.casa, nome: textoAparado(valor.nome, NOME_DA_CASA_MAX), acao }
}

/** `Adventure.barra`; nenhuma casa boa = `undefined`. */
export function lerBarra(valor: unknown): CasaDaBarra[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const porLugar = new Map<number, CasaDaBarra>()
  for (const bruta of valor) {
    const lida = lerCasaDaBarra(bruta)
    if (lida !== null) porLugar.set(lida.pagina * CASAS_DA_PAGINA + lida.casa, lida)
  }
  return porLugar.size === 0 ? undefined : [...porLugar].sort(([a], [b]) => a - b).map(([, casa]) => casa)
}
