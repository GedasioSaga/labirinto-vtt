import { DIFICULDADES_DA_FECHADURA, TIPOS_DE_FECHADURA, type DificuldadeDaFechadura, type TipoDeFechadura } from './tipos'

/**
 * O REGISTRO DAS TENTATIVAS NAS FECHADURAS (PLANO das fechaduras, pendência do
 * núcleo): cada tentativa que o host confere (abriu, não abriu, quebrou o lock
 * pick, senha errada, travou, barulho) vira uma linha que o mestre lê na
 * página Jogos, depois que o aviso some. Só tipos e as contas puras: o host
 * (`net/fechaduraNoHost.ts`) monta a linha, a loja guarda, a página mostra.
 */

export type ResultadoDaTentativa = 'abriu' | 'nao_abriu' | 'quebrou' | 'senha_errada' | 'travou' | 'barulho'

export interface TentativaNaFechadura {
  /** Hora do host (ms). */
  quando: number
  /** O nome do jogador. */
  jogador: string
  /** O nome da ficha que tentou. */
  ficha: string
  /** A cena onde fica a porta. */
  cena: string
  wallId: string
  tipo: TipoDeFechadura
  dificuldade: DificuldadeDaFechadura
  resultado: ResultadoDaTentativa
  /** O que aconteceu, em uma linha ("A porta aguentou."). */
  texto: string
}

/** As mais novas primeiro; acima disso a mais velha sai (a mesa de uma noite cabe com folga). */
export const TENTATIVAS_MAX = 200

export const NOME_DO_RESULTADO: Readonly<Record<ResultadoDaTentativa, string>> = {
  abriu: 'Abriu',
  nao_abriu: 'Não abriu',
  quebrou: 'Quebrou o lock pick',
  senha_errada: 'Senha errada',
  travou: 'Travou',
  barulho: 'Barulho',
}

/** A lista com a tentativa nova no começo, cortada no teto. */
export function comMaisUmaTentativa(lista: readonly TentativaNaFechadura[], nova: TentativaNaFechadura): TentativaNaFechadura[] {
  return [nova, ...lista].slice(0, TENTATIVAS_MAX)
}

// ------------------------------------------------------------------ no disco (G3: por aventura)

/** O arquivo na pasta da aventura, ao lado do `adventure.json` (como o `condicoes.json`). */
export const ARQUIVO_DAS_TENTATIVAS = 'tentativas-nas-fechaduras.json'

const VERSAO_DAS_TENTATIVAS = 1
/** O texto mais longo de uma linha (nome, cena, o que aconteceu): o que passa disso não é linha do app. */
const TEXTO_DA_LINHA_MAX = 400

const RESULTADOS: readonly ResultadoDaTentativa[] = ['abriu', 'nao_abriu', 'quebrou', 'senha_errada', 'travou', 'barulho']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | null {
  return lista.find((item) => item === valor) ?? null
}

function textoCurto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.length <= TEXTO_DA_LINHA_MAX ? valor : null
}

/** Uma linha do disco, campo a campo; torta = `null` (sai sem derrubar as outras). */
function tentativaLida(value: unknown): TentativaNaFechadura | null {
  if (!isRecord(value) || typeof value.quando !== 'number' || !Number.isFinite(value.quando)) return null
  const tipo = umDaLista(TIPOS_DE_FECHADURA, value.tipo)
  const dificuldade = umDaLista(DIFICULDADES_DA_FECHADURA, value.dificuldade)
  const resultado = umDaLista(RESULTADOS, value.resultado)
  const [jogador, ficha, cena, wallId, texto] = [value.jogador, value.ficha, value.cena, value.wallId, value.texto].map(textoCurto)
  if (tipo === null || dificuldade === null || resultado === null || jogador === null || ficha === null || cena === null || wallId === null || texto === null) return null
  return { quando: value.quando, jogador, ficha, cena, wallId, tipo, dificuldade, resultado, texto }
}

export function textoDasTentativas(lista: readonly TentativaNaFechadura[]): string {
  return `${JSON.stringify({ versao: VERSAO_DAS_TENTATIVAS, tentativas: lista.slice(0, TENTATIVAS_MAX) }, null, 2)}\n`
}

/** A lista do arquivo; `null` = não é a lista (ilegível, ou de uma versão mais nova do app). */
export function tentativasDoTexto(texto: string): TentativaNaFechadura[] | null {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return null
  }
  if (!isRecord(bruto) || !Array.isArray(bruto.tentativas)) return null
  if (typeof bruto.versao !== 'number' || bruto.versao > VERSAO_DAS_TENTATIVAS) return null
  return bruto.tentativas.flatMap((linha) => {
    const lida = tentativaLida(linha)
    return lida === null ? [] : [lida]
  }).slice(0, TENTATIVAS_MAX)
}
