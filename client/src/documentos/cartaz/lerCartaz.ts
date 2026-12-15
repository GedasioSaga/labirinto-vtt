/**
 * A LEITURA DO CARTAZ DE PROCURADO vindo de fora (o índice da biblioteca no
 * disco e o `documento.conteudo` no jogador). Entrada hostil, na regra dos
 * outros leitores (`documentos/leitor.ts`): o campo torto vira o padrão, campo
 * a campo, e o cartaz continua.
 *
 * LEVE como o leitor que o chama: só `tipos` e `regrasDoCartaz.ts`, nada de React nem
 * de desenho (o fecho dos imports da ficha vai até o Worker do Lobby).
 */
import { DIGITOS_DO_VALOR_MAX, MOEDA_DO_CARTAZ_MAX, NOME_DO_CARTAZ_MAX, TEXTO_DO_CARTAZ_MAX, type CartazDoDocumento, type TextoDoCartaz } from '../tipos'
import { cartazPadrao } from './regrasDoCartaz'

const COR = /^#[0-9a-fA-F]{6}$/
const SO_DIGITOS = /^\d+$/

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** Aparado e cortado no teto sem deixar meio emoji no fim (o `cortado` de `documentos/leitor.ts`). Não é texto: vazio. */
function textoAparado(valor: unknown, max: number): string {
  if (typeof valor !== 'string') return ''
  const aparado = valor.trim()
  if (aparado.length <= max) return aparado
  const ultima = aparado.charCodeAt(max - 1)
  return aparado.slice(0, ultima >= 0xd800 && ultima <= 0xdbff ? max - 1 : max)
}

/** Só dígitos, sem zero à esquerda. Acima do teto volta vazio: cortar mudaria a recompensa. */
function valorLido(valor: unknown): string {
  const texto = typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0 ? String(valor) : valor
  if (typeof texto !== 'string' || !SO_DIGITOS.test(texto)) return ''
  const semZeros = texto.replace(/^0+(?=\d)/, '')
  return semZeros.length > DIGITOS_DO_VALOR_MAX ? '' : semZeros
}

function corLida(valor: unknown): string | null {
  return typeof valor === 'string' && COR.test(valor) ? valor.toLowerCase() : null
}

function textoQueLiga(valor: unknown, padrao: TextoDoCartaz, max: number): TextoDoCartaz {
  if (!isRecord(valor)) return { ...padrao }
  return { ligado: typeof valor.ligado === 'boolean' ? valor.ligado : padrao.ligado, texto: textoAparado(valor.texto, max) }
}

/** O cartaz de um documento. Não é objeto: o cartaz novo. */
export function lerCartaz(valor: unknown): CartazDoDocumento {
  const padrao = cartazPadrao()
  if (!isRecord(valor)) return padrao
  return {
    valor: valorLido(valor.valor),
    cor: corLida(valor.cor) ?? padrao.cor,
    nome: textoAparado(valor.nome, NOME_DO_CARTAZ_MAX),
    titulo: textoQueLiga(valor.titulo, padrao.titulo, TEXTO_DO_CARTAZ_MAX),
    rodape: textoQueLiga(valor.rodape, padrao.rodape, TEXTO_DO_CARTAZ_MAX),
    moeda: textoQueLiga(valor.moeda, padrao.moeda, MOEDA_DO_CARTAZ_MAX),
    tinta: corLida(valor.tinta),
  }
}
