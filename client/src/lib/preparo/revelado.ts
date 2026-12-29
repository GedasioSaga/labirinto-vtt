import { ARQUIVO_DO_REVELADO, type AlvoDaRevelacao, type Revelacao, type Revelado, type Verbete } from './tipos'

/**
 * O QUE FOI REVELADO, E A QUEM (docs/planos/preludio-2026-11-08.md §2,
 * "Revelação"): `revelado/<campanhaId>.json`, uma revelação por alvo.
 *
 * - Tudo começa oculto: sem revelação, ninguém vê. Ocultar de novo apaga a revelação,
 *   menos na forma mostrada só com o nome e o retrato: ela fica com a lista de quem vê
 *   vazia. É essa lembrança que segura o texto do item do mapa até a forma ir inteira.
 * - Forma e seção carregam o verbete (e a seção, a forma) no alvo: o id delas
 *   só é único dentro do verbete. Alvo sem esse escopo não vale.
 * - Revelação com chave que esta versão não conhece não vale (ela pode trazer
 *   uma regra, como um prazo, que esta versão não saberia cumprir), nem o
 *   arquivo de formato mais novo inteiro: na dúvida, oculto.
 * - A forma pode ir só com o nome e o retrato, e o verbete só com o nome (`so`,
 *   28/12/2026). O arquivo de antes não tem o campo, e o que foi revelado nele
 *   continua inteiro: o que alguém já leu não volta atrás.
 * - O verbete que nasceu de um boneco do mapa pode ter o nome revelado sem cartão
 *   (`semCartao`, 28/12/2026): quem lia o nome no boneco continua lendo, e só isso.
 * - A tela (`preludio/revelar/`) e o pacote do jogador (`pacoteDoJogador.ts`)
 *   leem pelas mesmas funções daqui: o controle mostra o que o pacote faz.
 */

/** Quem vê: o grupo inteiro da campanha, ou só as contas escolhidas. Oculto = sem revelação (`null`). */
export type ParaQuem = 'todos' | readonly string[]

export interface MudancaDeRevelacao {
  readonly alvo: AlvoDaRevelacao
  /** `null` = ocultar. */
  readonly para: ParaQuem | null
  /** Na forma: vai o retrato, e o resumo, a galeria e o nome dela ficam. No verbete: o nome não solta o item dele. Ausente = inteiro. */
  readonly so?: Revelacao['so']
  /** No verbete: o nome só se lê no boneco do mapa, e nenhum cartão nasce dele. A mudança sem ele traz o cartão. */
  readonly semCartao?: true
}

export function reveladoVazio(): Revelado {
  return { formato: ARQUIVO_DO_REVELADO.formato, revelacoes: [] }
}

// ─── Alvos ───────────────────────────────────────────────────────────────────

export function alvoDoVerbete(verbeteId: string): AlvoDaRevelacao {
  return { tipo: 'verbete', id: verbeteId }
}

export function alvoDaForma(verbeteId: string, formaId: string): AlvoDaRevelacao {
  return { tipo: 'forma', id: formaId, verbeteId }
}

export function alvoDaSecao(verbeteId: string, formaId: string, secaoId: string): AlvoDaRevelacao {
  return { tipo: 'secao', id: secaoId, verbeteId, formaId }
}

export function alvoDaLigacao(ligacaoId: string): AlvoDaRevelacao {
  return { tipo: 'ligacao', id: ligacaoId }
}

/**
 * A chave única do alvo (o JSON de uma lista de textos não confunde `a/b` + `c`
 * com `a` + `b/c`). `null` = alvo torto: forma sem verbete, seção sem forma,
 * escopo onde não cabe, chave desconhecida.
 */
export function chaveDoAlvo(alvo: AlvoDaRevelacao): string | null {
  if (alvo.extras !== undefined || alvo.id === '') return null
  switch (alvo.tipo) {
    case 'forma':
      return alvo.verbeteId === undefined || alvo.verbeteId === '' || alvo.formaId !== undefined ? null : JSON.stringify(['forma', alvo.verbeteId, alvo.id])
    case 'secao':
      return alvo.verbeteId === undefined || alvo.verbeteId === '' || alvo.formaId === undefined || alvo.formaId === ''
        ? null
        : JSON.stringify(['secao', alvo.verbeteId, alvo.formaId, alvo.id])
    default:
      return alvo.verbeteId !== undefined || alvo.formaId !== undefined ? null : JSON.stringify([alvo.tipo, alvo.id])
  }
}

// ─── Para quem ───────────────────────────────────────────────────────────────

/** `'todos'`, ou as contas sem repetição e em ordem; lista vazia = oculto (`null`). */
export function paraNormal(para: ParaQuem | null): 'todos' | string[] | null {
  if (para === null) return null
  if (para === 'todos') return 'todos'
  const contas = [...new Set(para.filter((conta) => conta !== ''))].sort()
  return contas.length === 0 ? null : contas
}

/** A conta (`null` = um jogador qualquer, que só vê o revelado a todos) vê o que foi revelado a `para`? */
export function contaVe(para: ParaQuem | null, contaId: string | null): boolean {
  if (para === null) return false
  if (para === 'todos') return true
  return contaId !== null && para.includes(contaId)
}

// ─── Leitura ─────────────────────────────────────────────────────────────────

/**
 * O que vale de cada alvo. Repetido no arquivo (mexido à mão): vale a última. A forma oculta depois de mostrada só com o
 * nome e o retrato vem com `para` vazio: para quem pergunta quem vê (`paraDe`), ela é oculta como as outras.
 */
export function revelacoesPorAlvo(revelado: Revelado | null): ReadonlyMap<string, Revelacao> {
  const porAlvo = new Map<string, Revelacao>()
  if (revelado === null || revelado.formato > ARQUIVO_DO_REVELADO.formato) return porAlvo
  for (const revelacao of revelado.revelacoes) {
    if (revelacao.extras !== undefined) continue
    // Só a forma e o verbete têm o que deixar para depois: em outro alvo não dá para saber o que o campo quer, e ele fica oculto.
    if (revelacao.so !== undefined && revelacao.alvo.tipo !== 'forma' && revelacao.alvo.tipo !== 'verbete') continue
    if (revelacao.semCartao !== undefined && revelacao.alvo.tipo !== 'verbete') continue
    const chave = chaveDoAlvo(revelacao.alvo)
    if (chave === null) continue
    const para = paraNormal(revelacao.para)
    if (para === null && revelacao.so === undefined) {
      porAlvo.delete(chave)
      continue
    }
    porAlvo.set(chave, { ...revelacao, para: para ?? [] })
  }
  return porAlvo
}

/** A quem o alvo foi revelado; `null` = oculto. */
export function paraDe(porAlvo: ReadonlyMap<string, Revelacao>, alvo: AlvoDaRevelacao): ParaQuem | null {
  const chave = chaveDoAlvo(alvo)
  return chave === null ? null : paraNormal(porAlvo.get(chave)?.para ?? null)
}

/** Esta forma está à vista de alguém, só com o nome e o retrato? */
export function soNomeERetrato(porAlvo: ReadonlyMap<string, Revelacao>, alvo: AlvoDaRevelacao): boolean {
  return alvo.tipo === 'forma' && paraDe(porAlvo, alvo) !== null && soDe(porAlvo, alvo) !== undefined
}

/** O que a revelação deste alvo deixou para depois; `undefined` = nada, ou ele nunca foi revelado. */
export function soDe(porAlvo: ReadonlyMap<string, Revelacao>, alvo: AlvoDaRevelacao): Revelacao['so'] {
  const chave = chaveDoAlvo(alvo)
  return chave === null ? undefined : porAlvo.get(chave)?.so
}

/** O nome deste verbete se lê no boneco do mapa, e nenhum cartão nasceu dele: o cartão espera uma forma. */
export function soNoBoneco(porAlvo: ReadonlyMap<string, Revelacao>, verbeteId: string): boolean {
  const alvo = alvoDoVerbete(verbeteId)
  return paraDe(porAlvo, alvo) !== null && porAlvo.get(chaveDoAlvo(alvo) ?? '')?.semCartao === true
}

/**
 * As formas deste verbete mostradas só com o nome e o retrato, e que ainda não foram inteiras a ninguém: também as que o
 * mestre ocultou depois. Enquanto houver uma, o texto do item do mapa é do mestre: ele é a cópia do resumo de uma forma, e
 * a cópia não diz de qual.
 */
export function formasQueEsperam(porAlvo: ReadonlyMap<string, Revelacao>, { id, formas }: Pick<Verbete, 'id' | 'formas'>): ReadonlySet<string> {
  return new Set(formas.filter((forma) => soDe(porAlvo, alvoDaForma(id, forma.id)) !== undefined).map((forma) => forma.id))
}

/** Só quem está nos dois públicos; `null` = ninguém. */
export function deOsDois(um: ParaQuem | null, outro: ParaQuem | null): ParaQuem | null {
  if (um === null || outro === null) return null
  if (um === 'todos') return paraNormal(outro)
  return outro === 'todos' ? paraNormal(um) : paraNormal(um.filter((conta) => outro.includes(conta)))
}

/** Quem está em qualquer um dos dois. */
export function juntarPublicos(um: ParaQuem | null, outro: ParaQuem): ParaQuem {
  if (um === 'todos' || outro === 'todos') return 'todos'
  return paraNormal([...(um ?? []), ...outro]) ?? []
}

/** Todos os que veem `menor` também veem `maior`? */
export function contemPublico(maior: ParaQuem | null, menor: ParaQuem): boolean {
  if (maior === null) return false
  return maior === 'todos' || (menor !== 'todos' && menor.every((conta) => maior.includes(conta)))
}

/** Quem lê este alvo de verdade: quem vê também tudo o que está por cima dele (a seção pede a forma, e a forma, o verbete). */
export function quemLia(porAlvo: ReadonlyMap<string, Revelacao>, alvo: AlvoDaRevelacao): ParaQuem | null {
  const { verbeteId, formaId } = alvo
  const deCima = [...(verbeteId === undefined ? [] : [alvoDoVerbete(verbeteId)]), ...(verbeteId === undefined || formaId === undefined ? [] : [alvoDaForma(verbeteId, formaId)])]
  return deCima.reduce((para, um) => deOsDois(para, paraDe(porAlvo, um)), paraDe(porAlvo, alvo))
}

/**
 * Quem tem o cartão deste verbete. O nome lido só no boneco do mapa não é cartão: aí ele é de quem já vê alguma forma, e
 * tomar o público do nome pelo do cartão diria que todos já receberam a página.
 */
export function quemTemOCartao(porAlvo: ReadonlyMap<string, Revelacao>, { id, formas }: Pick<Verbete, 'id' | 'formas'>): ParaQuem | null {
  if (!soNoBoneco(porAlvo, id)) return paraDe(porAlvo, alvoDoVerbete(id))
  return formas.reduce<ParaQuem | null>((quem, forma) => {
    const daForma = paraDe(porAlvo, alvoDaForma(id, forma.id))
    return daForma === null ? quem : juntarPublicos(quem, daForma)
  }, null)
}

/** Todos os que veem o verbete veem também alguma forma dele? */
function todosVeemForma(porAlvo: ReadonlyMap<string, Revelacao>, { id, formas }: Pick<Verbete, 'id' | 'formas'>, para: ParaQuem): boolean {
  const publicos = formas.map((forma) => paraDe(porAlvo, alvoDaForma(id, forma.id)))
  const contas: readonly (string | null)[] = para === 'todos' ? [null] : para
  return contas.every((conta) => publicos.some((publico) => contaVe(publico, conta)))
}

/**
 * O nome do verbete para `para`, e só ele: o item do verbete espera uma forma (`so`). Vai sem a marca quando alguém já
 * leu o item por inteiro sem ver forma nenhuma, como no arquivo de antes: o que já foi lido não se tira.
 */
export function mudancaDoNome(porAlvo: ReadonlyMap<string, Revelacao>, verbete: Pick<Verbete, 'id' | 'formas'>, para: ParaQuem): MudancaDeRevelacao {
  const alvo = alvoDoVerbete(verbete.id)
  const liam = paraDe(porAlvo, alvo)
  const jaLeuOItem = liam !== null && soDe(porAlvo, alvo) === undefined && !todosVeemForma(porAlvo, verbete, liam)
  return jaLeuOItem ? { alvo, para } : { alvo, para, so: 'nomeERetrato' }
}

// ─── Mudança ─────────────────────────────────────────────────────────────────

/**
 * O arquivo com as mudanças aplicadas em ordem: cada alvo fica com uma
 * revelação só (a nova), ou nenhuma (ocultar; a forma só com o retrato fica com
 * a lista vazia). O resto fica como está, até o que esta versão não entende.
 * Alvo torto lança: é erro de quem chamou.
 */
export function comRevelacoes(revelado: Revelado, mudancas: readonly MudancaDeRevelacao[], quando: string): Revelado {
  let revelacoes = revelado.revelacoes
  for (const { alvo, para, so: pedido, semCartao: pedeSemCartao } of mudancas) {
    const chave = chaveDoAlvo(alvo)
    if (chave === null) throw new Error(`O alvo ${JSON.stringify(alvo)} não serve para revelar.`)
    const doAlvo = (revelacao: Revelacao) => revelacao.extras === undefined && chaveDoAlvo(revelacao.alvo) === chave
    const atuais = revelacoes.filter(doAlvo)
    const normal = paraNormal(para)
    // Ocultar não é soltar o texto: a forma só com o retrato segue marcada, até ir inteira. O verbete não precisa: oculto, nada dele sai.
    const so = normal === null ? (alvo.tipo === 'forma' ? atuais[atuais.length - 1]?.so : undefined) : pedido
    const semCartao = normal !== null && alvo.tipo === 'verbete' && pedeSemCartao === true
    const some = normal === null && so === undefined
    // Já está assim: nada muda (e o `quando` de quando foi revelado fica).
    const atual = atuais.length === 1 ? atuais[0] : undefined
    if (some ? atuais.length === 0 : atual !== undefined && atual.so === so && (atual.semCartao === true) === semCartao && JSON.stringify(paraNormal(atual.para)) === JSON.stringify(normal)) continue
    const resto = revelacoes.filter((revelacao) => !doAlvo(revelacao))
    revelacoes = some ? resto : [...resto, { alvo: { ...alvo }, para: normal ?? [], quando, ...(so === undefined ? {} : { so }), ...(semCartao ? { semCartao } : {}) }]
  }
  return revelacoes === revelado.revelacoes ? revelado : { ...revelado, revelacoes }
}
