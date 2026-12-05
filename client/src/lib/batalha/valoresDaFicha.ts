import type { CartaoDaFicha, Personagem } from '../personagem'
import { normalizar } from './formula'
import { CASAS_MAX, lerMecanica, type AlvoDaMecanica, type FormaDoAlvo } from './mecanica/modelo'
import { pecasDo } from './mecanica/pecas'

/**
 * OS VALORES DA FICHA (kit magnético, docs/design/kit-magnetico/PLANO.md D8): a peça "Valores da ficha"
 * de uma técnica dá nomes a números da ficha ("Campo 2", "Proficiência em Fruta 1"), e as fórmulas (CD,
 * dano, cura), o alcance e o tamanho da área os leem NA HORA, na ficha de quem usa. Mudar o Campo de 2
 * para 3 muda toda técnica que o usa, sem editar nenhuma.
 *
 * Lidos das técnicas montadas da ficha (só da mecânica válida, pelo mesmo leitor do motor). Nome repetido:
 * vale o primeiro, na ordem das abas e dos cartões (o editor avisa o repetido). O atributo vence o valor
 * de mesmo nome (a fórmula procura o atributo primeiro).
 *
 * Puro: sem store, sem rede; memo por ficha (a ficha é trocada inteira a cada mudança).
 */

/** Um valor da ficha pronto para a fórmula: o nome, o número e as palavras do nome sem acento nem caixa. */
export interface ValorDaFicha {
  nome: string
  n: number
  /** As palavras do nome como a fórmula as lê ("Proficiência em Fruta" = proficiencia, em, fruta). */
  palavras: readonly string[]
}

/** As palavras de um nome, como a gramática da fórmula as corta (só letras, sem acento nem caixa). */
export function palavrasDoValor(nome: string): string[] {
  return (nome.match(/\p{L}+/gu) ?? []).map(normalizar)
}

const MEMO = new WeakMap<object, readonly ValorDaFicha[]>()

function valoresDoCartao(cartao: CartaoDaFicha, achados: ValorDaFicha[], vistos: Set<string>): void {
  const lida = cartao.mecanica === undefined ? null : lerMecanica(cartao.mecanica)
  if (lida !== null && lida.tipo === 'pecas') {
    for (const peca of pecasDo(lida.mecanica.pecas, 'valor')) {
      for (const valor of peca.valores) {
        const palavras = palavrasDoValor(valor.nome)
        const chave = palavras.join(' ')
        if (palavras.length === 0 || vistos.has(chave)) continue
        vistos.add(chave)
        achados.push({ nome: valor.nome.trim(), n: valor.n, palavras })
      }
    }
  }
  for (const sub of cartao.subcartoes ?? []) valoresDoCartao(sub, achados, vistos)
}

/**
 * Os valores da ficha, o nome mais comprido primeiro (a fórmula casa "Proficiência em Fruta" antes de um
 * "Proficiência" sozinho). Sem ficha = nenhum.
 */
export function valoresDaFicha(personagem: Pick<Personagem, 'abas'> | null): readonly ValorDaFicha[] {
  if (personagem === null) return []
  // 13c (f), otimização das personas: a memória é pelas ABAS (a conta só lê elas), não pela ficha. A vida e os recursos
  // trocam o objeto da ficha a cada golpe e mantêm as abas, e a releitura de todos os cartões era 3% das 100 lutas 6x6.
  const guardado = MEMO.get(personagem.abas)
  if (guardado !== undefined) return guardado
  const achados: ValorDaFicha[] = []
  const vistos = new Set<string>()
  for (const cartoes of Object.values(personagem.abas)) for (const cartao of cartoes) valoresDoCartao(cartao, achados, vistos)
  const ordenados = [...achados].sort((a, b) => b.palavras.length - a.palavras.length)
  MEMO.set(personagem.abas, ordenados)
  return ordenados
}

/** O valor da ficha pelo nome (sem acento nem caixa); `null` = a ficha não tem. */
export function valorDaFicha(valores: readonly ValorDaFicha[], nome: string): ValorDaFicha | null {
  const chave = palavrasDoValor(nome).join(' ')
  return valores.find((valor) => valor.palavras.join(' ') === chave) ?? null
}

/** O número do valor nas casas (o alcance e a área): de 1 a `CASAS_MAX`. */
function emCasas(n: number): number {
  return Math.min(CASAS_MAX, Math.max(1, Math.round(n)))
}

/** A forma com o tamanho trocado (só as que têm `casas`: raio, linha, cruz e leque). */
function formaComAsCasas(forma: FormaDoAlvo, casas: number): FormaDoAlvo {
  switch (forma.tipo) {
    case 'raio':
    case 'linha':
    case 'cruz':
    case 'leque':
      return { ...forma, casas }
    default:
      return forma
  }
}

/**
 * O alvo com o alcance e o tamanho da área "do valor" trocados pelo valor da ficha de quem usa (D8). A
 * técnica guarda o nome e o número de reserva: sem o valor na ficha (a técnica copiada para outra), vale
 * a reserva. UMA função para o host, a mira e a conferência do alcance. Nada a trocar = o MESMO alvo.
 */
export function alvoComOsValores(alvo: AlvoDaMecanica, valores: readonly ValorDaFicha[]): AlvoDaMecanica {
  if (alvo.alcanceDoValor === undefined && alvo.areaDoValor === undefined) return alvo
  const doAlcance = alvo.alcanceDoValor === undefined ? null : valorDaFicha(valores, alvo.alcanceDoValor)
  const daArea = alvo.areaDoValor === undefined ? null : valorDaFicha(valores, alvo.areaDoValor)
  if (doAlcance === null && daArea === null) return alvo
  return {
    ...alvo,
    ...(doAlcance === null || alvo.alcance === undefined ? {} : { alcance: emCasas(doAlcance.n) }),
    ...(daArea === null ? {} : { forma: formaComAsCasas(alvo.forma, emCasas(daArea.n)) }),
  }
}

/**
 * Kit magnético (PLANO.md D8; achado no teste de batalha do kit, 28/11/2026): o cartão com o alcance e a área "do
 * valor" já trocados pelos valores da ficha de quem usa. Quem chama é a lista das técnicas que valem agora
 * (`tecnicasComForma`, leituraDaFicha.ts), então o host, a mira e a zona leem o mesmo número; o cartão guardado na
 * ficha não muda. Nada a trocar (sem valores, sem mecânica, sem "do valor") = o MESMO cartão.
 */
export function cartaoComOsValores(cartao: CartaoDaFicha, valores: readonly ValorDaFicha[]): CartaoDaFicha {
  if (valores.length === 0 || cartao.mecanica === undefined) return cartao
  const lida = lerMecanica(cartao.mecanica)
  if (lida.tipo !== 'pecas') return cartao
  const alvo = alvoComOsValores(lida.mecanica.alvo, valores)
  return alvo === lida.mecanica.alvo ? cartao : { ...cartao, mecanica: { ...cartao.mecanica, alvo } }
}
