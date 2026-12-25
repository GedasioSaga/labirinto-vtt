/**
 * O que chega de fora no Cada um vê uma parte: o progresso do disco e a vista
 * do fio, campo a campo. Fica aqui porque o `leitor.ts` e o
 * `net/protocoloDoPuzzle.ts` já estão perto do teto de linhas.
 */
import { CORES_DOS_OLHARES, EMBARALHOS_MAX, ETAPAS_MAX, MARCAS_MAX, MATERIAIS_DOS_OLHARES, PEDACOS_DOS_OLHARES, SIMBOLOS_DOS_OLHARES, TAMANHOS_DOS_OLHARES } from '../tipos'
import type { CorDosOlhares, EtapaNaVista, OlharesNaVista, OlharesNoProgresso, QuemMexe, TeclaNaVista } from '../tipos'

const TECLAS_MAX = Math.max(...TAMANHOS_DOS_OLHARES)
/** Quantos nomes cabem num pedaço (a mesa toda no mesmo puzzle ainda é menos que isto). */
const NOMES_POR_PEDACO_MAX = 12
const NOME_MAX = 60

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function ehInteiro(valor: unknown, min: number, max: number): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max
}

function listaDeInteiros(valor: unknown, min: number, max: number, tamanhoMax: number): number[] | null {
  if (!Array.isArray(valor) || valor.length > tamanhoMax) return null
  return valor.every((n): n is number => ehInteiro(n, min, max)) ? [...valor] : null
}

/** O progresso guardado; `null` = torto (o painel recomeça). O tamanho é conferido depois, com o puzzle de agora. */
export function lerOlharesNoProgresso(valor: unknown, lerQuem: (bruto: unknown) => QuemMexe): OlharesNoProgresso | null {
  if (!isRecord(valor)) return null
  const arranjo = listaDeInteiros(valor.arranjo, 0, TECLAS_MAX - 1, TECLAS_MAX)
  const feitos = listaDeInteiros(valor.feitos, -1, TECLAS_MAX - 1, ETAPAS_MAX)
  if (arranjo === null || feitos === null) return null
  const ultima = isRecord(valor.ultima) && ehInteiro(valor.ultima.tecla, 0, TECLAS_MAX - 1) ? { tecla: valor.ultima.tecla, certa: valor.ultima.certa === true, por: lerQuem(valor.ultima.por) } : null
  return { arranjo, feitos, embaralhos: ehInteiro(valor.embaralhos, 0, EMBARALHOS_MAX) ? valor.embaralhos : 0, ultima }
}

function parLido(valor: Record<string, unknown>): { cor?: CorDosOlhares; marcas?: number } | null {
  const cor = CORES_DOS_OLHARES.find((nome) => nome === valor.cor)
  if (valor.cor !== undefined && cor === undefined) return null
  if (valor.marcas !== undefined && !ehInteiro(valor.marcas, 1, MARCAS_MAX)) return null
  return { ...(cor === undefined ? {} : { cor }), ...(valor.marcas === undefined ? {} : { marcas: valor.marcas }) }
}

function teclaDoFio(valor: unknown): TeclaNaVista | null {
  if (!isRecord(valor) || typeof valor.acesa !== 'boolean') return null
  const simbolo = SIMBOLOS_DOS_OLHARES.find((nome) => nome === valor.simbolo)
  const par = parLido(valor)
  return simbolo === undefined || par === null ? null : { simbolo, acesa: valor.acesa, ...par }
}

function etapaDoFio(valor: unknown): EtapaNaVista | null {
  if (!isRecord(valor) || typeof valor.feita !== 'boolean') return null
  const par = parLido(valor)
  return par === null ? null : { feita: valor.feita, ...par }
}

function cheia<T>(lista: readonly (T | null)[]): lista is readonly T[] {
  return lista.every((item) => item !== null)
}

function nomesDoFio(valor: unknown, pedacos: number): string[][] | null {
  if (!Array.isArray(valor) || valor.length !== pedacos) return null
  const nomes = valor.map((lista): string[] | null => (Array.isArray(lista) && lista.length <= NOMES_POR_PEDACO_MAX && lista.every((nome): nome is string => typeof nome === 'string' && nome.length <= NOME_MAX) ? [...lista] : null))
  return cheia(nomes) ? [...nomes] : null
}

/** O painel como a página o recebe. Torto = `null`, e a vista vem sem ele (o leitor de quem chama avisa). */
export function lerOlharesNaVista(valor: unknown): OlharesNaVista | null {
  if (!isRecord(valor)) return null
  const material = MATERIAIS_DOS_OLHARES.find((nome) => nome === valor.material)
  const pedacos = PEDACOS_DOS_OLHARES.find((n) => n === valor.pedacos)
  if (material === undefined || pedacos === undefined) return null
  if (!Array.isArray(valor.teclas) || !TAMANHOS_DOS_OLHARES.includes(valor.teclas.length)) return null
  if (!Array.isArray(valor.placa) || valor.placa.length === 0 || valor.placa.length > ETAPAS_MAX) return null
  const teclas = valor.teclas.map(teclaDoFio)
  const placa = valor.placa.map(etapaDoFio)
  const vejo = listaDeInteiros(valor.vejo, 0, pedacos - 1, pedacos)
  const livres = listaDeInteiros(valor.livres, 0, pedacos - 1, pedacos)
  if (!cheia(teclas) || !cheia(placa) || vejo === null || livres === null) return null
  if (valor.meu !== null && !ehInteiro(valor.meu, 0, pedacos - 1)) return null
  const quem = valor.quem === undefined ? undefined : nomesDoFio(valor.quem, pedacos)
  if (quem === null) return null
  const ultima = valor.ultima
  if (ultima !== null && !(isRecord(ultima) && ehInteiro(ultima.tecla, 0, teclas.length - 1) && typeof ultima.certa === 'boolean' && typeof ultima.por === 'string')) return null
  const vista: OlharesNaVista = {
    material,
    pedacos,
    meu: valor.meu,
    vejo,
    livres,
    teclas: [...teclas],
    placa: [...placa],
    naOrdem: valor.naOrdem !== false,
    embaralha: valor.embaralha === true,
    embaralhos: ehInteiro(valor.embaralhos, 0, EMBARALHOS_MAX) ? valor.embaralhos : 0,
    ultima: ultima === null ? null : { tecla: Number(ultima.tecla), certa: ultima.certa === true, por: String(ultima.por).slice(0, NOME_MAX) },
  }
  if (quem !== undefined) vista.quem = quem
  return vista
}
