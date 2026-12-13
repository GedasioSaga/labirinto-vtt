/**
 * NOMES PARA O JOGADOR (0.6.39, vazamento 1): a linha do registro nasce com o nome de TRABALHO da ficha ("Capataz
 * traidor"), que é o que o mestre e o replay leem. O jogador só pode ler o nome que a tela dele mostra ("Capataz"), ou
 * "alguém fora da vista". O texto já chega pronto do motor (e da batalha salva de antes), então a troca é no recorte:
 * o nome da carta não muda depois que ela entra na ordem, e por isso ainda se acha no texto.
 *
 * Serve às duas batalhas: a One Piece (`registroParaJogador`) e a Dragon Ball (`lib/dbt/batalha/vista.ts`).
 * Puro, sem import: o site do Lobby passa pelos dois.
 */

/** A ficha que a tela dele não tem. */
export const ALGUEM_FORA_DA_VISTA = 'alguém fora da vista'
/** A ficha que a tela dele mostra sem nome, ou o nome de trabalho que duas fichas dividem e a linha não diz de qual é. */
export const ALGUEM_SEM_NOME = 'alguém'

/** Um nome que os textos da batalha usam para uma ficha. A mesma ficha pode ter mais de um (o do token e o da ficha de personagem). */
export interface NomeDeTrabalho {
  tokenId: string
  nome: string
}

/** O texto com os nomes da tela do jogador; `envolvidos` = as fichas da linha, que desempatam nome repetido. */
export type TrocaDeNomes = (texto: string, envolvidos: readonly string[]) => string

const RETICENCIAS = '…'
const LETRA_OU_NUMERO = /[\p{L}\p{N}]/u
/** Nome feito só de número não é trocado: mexeria no dano, na rodada e no custo que a linha conta. */
const SO_NUMERO = /^\p{N}+$/u
/** O que vem antes de um começo de frase. */
const FIM_DE_FRASE = /[.!?·]$/u
const ESPECIAIS_DO_REGEX = /[\\^$.*+?()[\]{}|]/g

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1)
}

/**
 * A linha comprida termina cortada em "…", às vezes no meio de um nome ("Capataz tra…"): a busca pelo nome inteiro não
 * acha o pedaço, e ele já entrega. Sai o maior pedaço final que é começo de um nome que ele não lê.
 */
function semNomeCortado(texto: string, secretos: readonly string[]): string {
  if (!texto.endsWith(RETICENCIAS)) return texto
  const corpo = texto.slice(0, -RETICENCIAS.length)
  let pedaco = 0
  for (const nome of secretos) {
    for (let tamanho = Math.min(nome.length - 1, corpo.length); tamanho > pedaco; tamanho -= 1) {
      const antes = corpo.charAt(corpo.length - tamanho - 1)
      if (corpo.endsWith(nome.slice(0, tamanho)) && !LETRA_OU_NUMERO.test(antes)) pedaco = tamanho
    }
  }
  return pedaco === 0 ? texto : `${corpo.slice(0, corpo.length - pedaco).trimEnd()}${RETICENCIAS}`
}

/**
 * A troca para uma tela: `deTrabalho` são os nomes que os textos desta batalha usam; `nomesNaTela`, tokenId → o nome que
 * a tela dele mostra (vazio = ficha sem nome; ausente = fora da vista). Nenhum nome diferente = o texto volta igual.
 */
export function trocaDeNomes(deTrabalho: Iterable<NomeDeTrabalho>, nomesNaTela: ReadonlyMap<string, string>): TrocaDeNomes {
  const fichasDoNome = new Map<string, Set<string>>()
  const secretos = new Set<string>()
  for (const { tokenId, nome } of deTrabalho) {
    const limpo = nome.trim()
    if (limpo === '' || SO_NUMERO.test(limpo)) continue
    const fichas = fichasDoNome.get(limpo)
    if (fichas === undefined) fichasDoNome.set(limpo, new Set([tokenId]))
    else fichas.add(tokenId)
    if (nomesNaTela.get(tokenId)?.trim() !== limpo) secretos.add(limpo)
  }
  if (secretos.size === 0) return (texto) => texto

  const nomeNaTela = (tokenId: string): string => {
    const nome = nomesNaTela.get(tokenId)
    return nome === undefined ? ALGUEM_FORA_DA_VISTA : nome.trim() || ALGUEM_SEM_NOME
  }
  const nomeNovo = (nome: string, envolvidos: readonly string[]): string => {
    const fichas = [...(fichasDoNome.get(nome) ?? [])]
    const daLinha = fichas.filter((tokenId) => envolvidos.includes(tokenId))
    const [unico, ...outros] = new Set((daLinha.length > 0 ? daLinha : fichas).map(nomeNaTela))
    return unico !== undefined && outros.length === 0 ? unico : ALGUEM_SEM_NOME
  }
  // Todos os nomes entram na busca, do mais comprido ao mais curto, e não só os que mudam: "Guarda" não pode mexer no
  // meio de "Guarda Real". Uma passada só: o nome da tela que entrou não é trocado de novo.
  const alternativas = [...fichasDoNome.keys()].sort((a, b) => b.length - a.length).map((nome) => nome.replace(ESPECIAIS_DO_REGEX, '\\$&'))
  const busca = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternativas.join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  const cortados = [...secretos]
  return (texto, envolvidos) =>
    semNomeCortado(texto, cortados).replace(busca, (achado: string, inicio: number, inteiro: string) => {
      const novo = nomeNovo(achado, envolvidos)
      if (novo !== ALGUEM_FORA_DA_VISTA && novo !== ALGUEM_SEM_NOME) return novo
      const antes = inteiro.slice(0, inicio).trimEnd()
      return antes === '' || FIM_DE_FRASE.test(antes) ? comMaiuscula(novo) : novo
    })
}
