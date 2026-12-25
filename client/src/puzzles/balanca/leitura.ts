/** O que chega de fora na Balança: o progresso do disco e a vista do fio, campo a campo (o `leitor.ts` já está perto do teto de linhas). */
import { CARGA_DA_BALANCA_MAX, CONTA_DA_BALANCA_MAX, DIFERENCAS_DA_FALSA, FEITOS_NA_BALANCA, LIMITE_DE_PESAGENS_MAX, LUGARES_NA_BALANCA, MATERIAIS_DA_BALANCA, MODOS_DA_BALANCA, NOTAS_DA_BALANCA_MAX, PECAS_DA_BALANCA_MAX, PESO_DA_BALANCA_MAX, PESOS_DA_BALANCA_MAX, PESOS_DA_BALANCA_MIN } from '../tipos'
import type { BalancaNaVista, BalancaNoProgresso, LugarNaBalanca, PesagemFeita, QuemMexe } from '../tipos'

const INCLINACAO_MAX = 3
const NOME_MAX = 60

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function ehInteiro(valor: unknown, min: number, max: number): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max
}

function lugaresLidos(valor: unknown): LugarNaBalanca[] | null {
  if (!Array.isArray(valor) || valor.length < PESOS_DA_BALANCA_MIN || valor.length > PECAS_DA_BALANCA_MAX) return null
  const lugares = valor.map((bruto) => LUGARES_NA_BALANCA.find((lugar) => lugar === bruto))
  return lugares.every((lugar): lugar is LugarNaBalanca => lugar !== undefined) ? lugares : null
}

function indicesLidos(valor: unknown, pecas: number): number[] | null {
  if (!Array.isArray(valor) || valor.length > pecas) return null
  return valor.every((n): n is number => ehInteiro(n, 0, pecas - 1)) ? [...valor] : null
}

function notaLida(valor: unknown, pecas: number): PesagemFeita | null {
  if (!isRecord(valor) || !ehInteiro(valor.desce, -INCLINACAO_MAX, INCLINACAO_MAX)) return null
  const esquerda = indicesLidos(valor.esquerda, pecas)
  const direita = indicesLidos(valor.direita, pecas)
  return esquerda === null || direita === null ? null : { esquerda, direita, desce: valor.desce }
}

function notasLidas(valor: unknown, pecas: number): PesagemFeita[] | null {
  if (!Array.isArray(valor) || valor.length > NOTAS_DA_BALANCA_MAX) return null
  const notas = valor.map((bruta) => notaLida(bruta, pecas))
  return notas.every((nota): nota is PesagemFeita => nota !== null) ? notas : null
}

/** O progresso guardado; `null` = torto (a balança recomeça). O tamanho é conferido depois, com o puzzle de agora. */
export function lerBalancaNoProgresso(valor: unknown, lerQuem: (bruto: unknown) => QuemMexe): BalancaNoProgresso | null {
  if (!isRecord(valor)) return null
  const lugares = lugaresLidos(valor.lugares)
  if (lugares === null) return null
  const conta = (n: unknown): number => (ehInteiro(n, 0, CONTA_DA_BALANCA_MAX) ? n : 0)
  const fez = isRecord(valor.ultima) ? FEITOS_NA_BALANCA.find((nome) => isRecord(valor.ultima) && nome === valor.ultima.fez) : undefined
  return {
    lugares,
    solta: valor.solta === true,
    feitas: conta(valor.feitas),
    notas: notasLidas(valor.notas, lugares.length) ?? [],
    trocas: conta(valor.trocas),
    ultima: fez === undefined || !isRecord(valor.ultima) ? null : { fez, por: lerQuem(valor.ultima.por) },
  }
}

/** A balança como a página a recebe. Torta = `null`, e a vista vem sem ela (o leitor de quem chama avisa). */
export function lerBalancaNaVista(valor: unknown): BalancaNaVista | null {
  if (!isRecord(valor)) return null
  const modo = MODOS_DA_BALANCA.find((nome) => nome === valor.modo)
  const material = MATERIAIS_DA_BALANCA.find((nome) => nome === valor.material)
  const lugares = lugaresLidos(valor.lugares)
  if (modo === undefined || material === undefined || lugares === null) return null
  if (!ehInteiro(valor.desce, -INCLINACAO_MAX, INCLINACAO_MAX) || !ehInteiro(valor.limite, 0, LIMITE_DE_PESAGENS_MAX) || !ehInteiro(valor.feitas, 0, CONTA_DA_BALANCA_MAX)) return null
  const vista: BalancaNaVista = { modo, material, lugares, solta: valor.solta === true, desce: valor.desce, limite: valor.limite, feitas: valor.feitas, ultima: null }
  if (valor.notas !== undefined) {
    const notas = notasLidas(valor.notas, lugares.length)
    if (notas === null) return null
    vista.notas = notas
  }
  if (isRecord(valor.ultima)) {
    const { fez: bruto, por } = valor.ultima
    const fez = FEITOS_NA_BALANCA.find((nome) => nome === bruto)
    if (fez === undefined || typeof por !== 'string') return null
    vista.ultima = { fez, por: por.slice(0, NOME_MAX) }
  }
  if (modo === 'falsa') {
    const diferenca = DIFERENCAS_DA_FALSA.find((nome) => nome === valor.diferenca)
    if (diferenca === undefined) return null
    return { ...vista, diferenca }
  }
  const pesos = Array.isArray(valor.pesos) && valor.pesos.length === lugares.length && valor.pesos.length <= PESOS_DA_BALANCA_MAX && valor.pesos.every((peso): peso is number => ehInteiro(peso, 1, PESO_DA_BALANCA_MAX)) ? [...valor.pesos] : null
  if (pesos === null || (valor.carga !== undefined && !ehInteiro(valor.carga, 1, CARGA_DA_BALANCA_MAX))) return null
  return { ...vista, pesos, doisPratos: valor.doisPratos === true, ...(valor.carga === undefined ? {} : { carga: valor.carga }) }
}
