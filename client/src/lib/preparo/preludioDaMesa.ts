import { LUGAR_INTEIRO, type LeitorDoPreludio, type LigacaoComVerbete, type OQueElaLe, type PreludioDaMesa, type VerbeteRevelado } from '../../regras/reveladoNoPino'
import { imagemDaForma } from './doVerbeteParaOMapa'
import { formaDaImagem, montarPacoteDoJogador, textoDoPacoteEmLinhas, type FormaDoPacote, type PacoteDoJogador, type VerbeteDoPacote } from './pacoteDoJogador'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, chaveDoAlvo, contemPublico, formasQueEsperam, juntarPublicos, mudancaDoNome, paraDe, paraNormal, quemLia, revelacoesPorAlvo, soDe, soNoBoneco, soNomeERetrato, type MudancaDeRevelacao, type ParaQuem } from './revelado'
import type { AlvoDaRevelacao, Campanha, Revelacao, Revelado, Verbete } from './tipos'

/**
 * O PRELÚDIO VISTO PELA MESA (24/12/2026): quem responde "o que ESTA jogadora
 * pode ler" para a regra de `regras/reveladoNoPino.ts`. Não tem filtro próprio:
 * lê o pacote do jogador (`pacoteDoJogador.ts`), o mesmo do "Ver como jogador".
 * O que não está no pacote dela não existe para ela. Puro.
 */

/** Os cartões que uma jogadora guarda: os revelados por último. */
export const VERBETES_DA_JOGADORA_MAX = 40
/** O teto do texto de um cartão no fio; abaixo do do protocolo (`VERBETE_TEXTO_MAX_LENGTH`). */
export const TEXTO_DO_VERBETE_MAX = 4000

const NADA: OQueElaLe = { nome: false, texto: false, imagem: false }

export interface EntradaDaMesa {
  /** A campanha do mapa aberto (`campanhaDaMesa`); `null` = não dá para saber. */
  readonly campanhaId: string | null
  readonly verbetes: ReadonlyMap<string, Verbete>
  /** Por campanha; `null` = o arquivo não abriu, e nada dela é revelado. */
  readonly revelados: ReadonlyMap<string, { readonly revelado: Revelado | null }>
  /** O retrato já pronto para o fio; `null` = não há; `undefined` = ainda sendo lido. */
  readonly imagemDe: (midia: string) => string | null | undefined
}

/**
 * A CAMPANHA DA MESA: a da pasta do mapa aberto; sem ela, a da sessão em jogo;
 * sem ela, a única que existe. Duas campanhas na mesma pasta, ou nenhuma pista:
 * `null`, e nenhum cartão sai (revelar a um grupo não pode chegar a outro).
 */
export function campanhaDaMesa(pastaId: string | null, sessaoEmJogo: Pick<Verbete, 'campanhas'> | null, campanhas: readonly Campanha[]): string | null {
  const umaSo = (lista: readonly string[]): string | null => (lista.length === 1 ? (lista[0] ?? null) : null)
  const daSessao = campanhas.filter((uma) => sessaoEmJogo?.campanhas.includes(uma.id) === true).map((uma) => uma.id)
  if (pastaId !== null) {
    const daPasta = campanhas.filter((uma) => uma.pastaId === pastaId).map((uma) => uma.id)
    if (daPasta.length > 0) return umaSo(daPasta) ?? umaSo(daPasta.filter((id) => daSessao.includes(id)))
  }
  return umaSo(daSessao) ?? umaSo(campanhas.map((uma) => uma.id))
}

/** A campanha em que ESTE verbete se revela na mesa: a do mapa; se ele não está nela, a única dele. `null` = não dá para revelar. */
export function campanhaDoVerbeteNaMesa(verbete: Pick<Verbete, 'campanhas'> | undefined, daMesa: string | null): string | null {
  if (verbete === undefined) return null
  if (daMesa !== null && verbete.campanhas.includes(daMesa)) return daMesa
  return verbete.campanhas.length === 1 ? (verbete.campanhas[0] ?? null) : null
}

type PorAlvo = ReadonlyMap<string, Revelacao>

/**
 * Revelar estas fontes a `para` (a todos, no mapa), e só elas. Só o nome (`soONome`) leva o nome; o lugar inteiro, a forma toda (o texto dele é
 * o resumo); uma seção, o nome, o retrato e a seção, com o resumo e o resto da forma à espera. O que estava revelado e só
 * esperava o verbete, ou a forma, sair não pega carona: fica com quem já o lia. Nada do que alguém já leu se tira: quem já
 * lia continua, junto com `para`.
 */
export function mudancasParaRevelar(fontes: Iterable<LigacaoComVerbete>, porAlvo: PorAlvo, verbetes: ReadonlyMap<string, Verbete>, para: ParaQuem = 'todos'): MudancaDeRevelacao[] {
  const porVerbete = new Map<string, LigacaoComVerbete[]>()
  for (const fonte of fontes) porVerbete.set(fonte.verbeteId, [...(porVerbete.get(fonte.verbeteId) ?? []), fonte])
  return [...porVerbete].flatMap(([id, dele]) => {
    const verbete = verbetes.get(id)
    return verbete === undefined ? [] : mudancasDoVerbete(verbete, dele, porAlvo, para)
  })
}

function mudancasDoVerbete(verbete: Verbete, fontes: readonly LigacaoComVerbete[], porAlvo: PorAlvo, para: ParaQuem): MudancaDeRevelacao[] {
  const pedidas = new Map<string, MudancaDeRevelacao>()
  const pedir = (mudanca: MudancaDeRevelacao) => {
    const chave = chaveDoAlvo(mudanca.alvo)
    if (chave !== null) pedidas.set(chave, mudanca)
  }
  const comQuemLia = (alvo: AlvoDaRevelacao): ParaQuem => juntarPublicos(quemLia(porAlvo, alvo), para)
  const doVerbete = alvoDoVerbete(verbete.id)
  if (!contemPublico(paraDe(porAlvo, doVerbete), para)) pedir(mudancaDoNome(porAlvo, verbete, comQuemLia(doVerbete)))
  const inteiras = new Set(fontes.filter(({ secaoId }) => secaoId === LUGAR_INTEIRO).map(({ formaId }) => formaId))
  for (const { formaId, secaoId } of fontes) {
    if (formaId === '') continue
    const alvo = alvoDaForma(verbete.id, formaId)
    const daForma = { alvo, para: comQuemLia(alvo) }
    pedir(inteiras.has(formaId) || jaVaiInteira(verbete, alvo, porAlvo) ? daForma : { ...daForma, so: 'nomeERetrato' })
    if (secaoId === LUGAR_INTEIRO) continue
    const daSecao = alvoDaSecao(verbete.id, formaId, secaoId)
    pedir({ alvo: daSecao, para: comQuemLia(daSecao) })
  }
  const abreAMais = (alvo: AlvoDaRevelacao): boolean => {
    const pedida = pedidas.get(chaveDoAlvo(alvo) ?? '')
    return pedida !== undefined && !contemPublico(paraDe(porAlvo, alvo), pedida.para ?? [])
  }
  for (const [chave, { alvo, so }] of porAlvo) {
    if (alvo.verbeteId !== verbete.id || pedidas.has(chave)) continue
    if (!abreAMais(doVerbete) && (alvo.formaId === undefined || !abreAMais(alvoDaForma(verbete.id, alvo.formaId)))) continue
    pedir({ alvo, para: quemLia(porAlvo, alvo), ...(so === undefined ? {} : { so }) })
  }
  return [...pedidas.values()].filter(({ alvo, para, so }) => JSON.stringify([paraNormal(para), so]) !== JSON.stringify([paraDe(porAlvo, alvo), soDe(porAlvo, alvo)]))
}

/** A forma já é de alguém por inteiro, ou o item do verbete já anda solto: uma forma à espera agora tiraria dele o que alguém já leu. */
function jaVaiInteira(verbete: Verbete, alvo: AlvoDaRevelacao, porAlvo: PorAlvo): boolean {
  const lidaInteira = (forma: AlvoDaRevelacao): boolean => soDe(porAlvo, forma) === undefined && quemLia(porAlvo, forma) !== null
  if (lidaInteira(alvo)) return true
  const doVerbete = alvoDoVerbete(verbete.id)
  if (verbete.tipo !== 'item' || paraDe(porAlvo, doVerbete) === null || formasQueEsperam(porAlvo, verbete).size > 0) return false
  return soDe(porAlvo, doVerbete) === undefined || verbete.formas.some((forma) => lidaInteira(alvoDaForma(verbete.id, forma.id)))
}

function textoDaSecao(secao: FormaDoPacote['secoes'][number]): string {
  return textoDoPacoteEmLinhas(secao.texto).trim()
}

/**
 * Ela vê, no retrato desta forma, a imagem que o item e o "!" do mapa copiaram? O retrato trocado depois não serve de
 * prova: a cópia pode ser a do de antes. A marca é do verbete do mestre, e nunca do pacote.
 */
function veACopia(forma: FormaDoPacote, doMestre: Pick<Verbete, 'formas'>): boolean {
  return forma.retrato !== undefined && doMestre.formas.find((uma) => uma.id === forma.id)?.retratoTrocado !== true
}

/**
 * O que o mestre ainda guarda do item deste verbete; `undefined` = nada: nenhuma forma espera (`formasQueEsperam`) e, se o
 * verbete foi revelado só com o nome (`soONome`), ela já vê alguma. Ver outra forma inteira não solta: o texto do item pode
 * ser o da que espera. A imagem dele só vai se ela já vê o retrato de todas as que esperam (`veACopia`), porque pode ser o
 * de uma ocultada ou, sem retrato, uma foto da galeria.
 */
export function oQueOMestreGuarda({ formas }: VerbeteDoPacote, doMestre: Pick<Verbete, 'formas'>, esperam: ReadonlySet<string>, soONome: boolean): OQueElaLe['guarda'] {
  if (esperam.size === 0) return soONome && formas.length === 0 ? 'textoEImagem' : undefined
  return [...esperam].every((id) => formas.some((forma) => forma.id === id && veACopia(forma, doMestre))) ? 'texto' : 'textoEImagem'
}

export function leNoPacote(pacote: PacoteDoJogador, { verbeteId, formaId, secaoId }: LigacaoComVerbete, doMestre: Verbete, esperam: ReadonlySet<string>, soONome: boolean): OQueElaLe {
  const verbete = pacote.verbetes.find((um) => um.id === verbeteId)
  if (verbete === undefined) return NADA
  const forma = verbete.formas.find((uma) => uma.id === formaId)
  if (forma === undefined) {
    const guarda = oQueOMestreGuarda(verbete, doMestre, esperam, soONome)
    return { nome: true, titulo: verbete.titulo, texto: false, imagem: false, ...(guarda === undefined ? {} : { guarda }) }
  }
  if (secaoId !== LUGAR_INTEIRO) {
    const secao = forma.secoes.find((uma) => uma.id === secaoId)
    // O texto sai do pacote dela, e não da cópia do pino: a cópia é do mestre e traz o nome de quem ela não conhece.
    return secao === undefined ? { nome: true, texto: false, imagem: false } : { nome: true, texto: true, textoDela: textoDoPacoteEmLinhas(secao.texto), imagem: true }
  }
  // O lugar inteiro: o resumo da forma; sem ele, a primeira seção QUE ELA VÊ (a do mestre pode ser outra).
  const primeira = forma.secoes[0]
  // Só o nome e o retrato: o cartão do verbete leva o rosto, e o "!" fica com o nome até haver o que ler.
  if (esperam.has(forma.id)) return primeira === undefined ? { nome: true, texto: false, imagem: false } : { nome: true, texto: true, textoDela: textoDaSecao(primeira), imagem: veACopia(forma, doMestre) }
  const textoDela = forma.resumo.trim() || (primeira === undefined ? '' : textoDaSecao(primeira))
  return { nome: true, texto: true, textoDela, imagem: true }
}

/** O texto do cartão: de cada forma revelada, o nome (quando há mais de uma), o resumo e as seções com o título. */
function textoDoCartao(verbete: VerbeteDoPacote): string {
  const partes: string[] = []
  for (const forma of verbete.formas) {
    if (verbete.formas.length > 1 && forma.nome.trim() !== '') partes.push(forma.nome.trim())
    if (forma.resumo.trim() !== '') partes.push(forma.resumo.trim())
    for (const secao of forma.secoes) {
      const texto = textoDaSecao(secao)
      if (texto !== '') partes.push(secao.titulo.trim() === '' ? texto : `${secao.titulo.trim()}\n${texto}`)
    }
  }
  return partes.join('\n\n').slice(0, TEXTO_DO_VERBETE_MAX).trim()
}

export function montarPreludioDaMesa({ campanhaId, verbetes, revelados, imagemDe }: EntradaDaMesa): PreludioDaMesa {
  const pacotes = new Map<string, PacoteDoJogador>()
  const pacoteDe = (campanha: string, contaId: string | null): PacoteDoJogador => {
    const chave = JSON.stringify([campanha, contaId])
    const pronto = pacotes.get(chave)
    if (pronto !== undefined) return pronto
    const novo = montarPacoteDoJogador({ campanhaId: campanha, contaId, verbetes: verbetes.values(), revelado: revelados.get(campanha)?.revelado ?? null })
    pacotes.set(chave, novo)
    return novo
  }
  const lidas = new Map<string, ReadonlyMap<string, Revelacao>>()
  const revelacoesDe = (campanha: string): ReadonlyMap<string, Revelacao> => {
    const prontas = lidas.get(campanha)
    if (prontas !== undefined) return prontas
    const novas = revelacoesPorAlvo(revelados.get(campanha)?.revelado ?? null)
    lidas.set(campanha, novas)
    return novas
  }
  // Cada item e cada pino pergunta de novo, por jogadora: a conta é uma por verbete, que na mesa tem uma campanha só.
  const esperam = new Map<string, ReadonlySet<string>>()
  const queEsperam = (campanha: string, verbete: Verbete): ReadonlySet<string> => {
    const prontas = esperam.get(verbete.id)
    if (prontas !== undefined) return prontas
    const novas = formasQueEsperam(revelacoesDe(campanha), verbete)
    esperam.set(verbete.id, novas)
    return novas
  }
  const leitores = new Map<string | null, LeitorDoPreludio>()
  const leitorDe = (contaId: string | null): LeitorDoPreludio => {
    const pronto = leitores.get(contaId)
    if (pronto !== undefined) return pronto
    const leitor: LeitorDoPreludio = (fonte) => {
      const verbete = verbetes.get(fonte.verbeteId)
      const campanha = campanhaDoVerbeteNaMesa(verbete, campanhaId)
      if (verbete === undefined || campanha === null) return NADA
      return leNoPacote(pacoteDe(campanha, contaId), fonte, verbete, queEsperam(campanha, verbete), soDe(revelacoesDe(campanha), alvoDoVerbete(verbete.id)) !== undefined)
    }
    leitores.set(contaId, leitor)
    return leitor
  }

  return {
    campanhaId,
    leitorDe,
    quemLe(fonte) {
      const campanha = campanhaDoVerbeteNaMesa(verbetes.get(fonte.verbeteId), campanhaId)
      if (campanha === null) return 'sem-campanha'
      // Fonte só do nome (`soONome`): basta o verbete revelado.
      const le = (contaId: string | null): boolean => (fonte.formaId === '' ? leitorDe(contaId)(fonte).nome : leitorDe(contaId)(fonte).texto)
      if (le(null)) return 'todos'
      const contas = new Set<string>()
      for (const { alvo, para } of revelacoesDe(campanha).values()) {
        if (para !== 'todos' && (alvo.id === fonte.verbeteId || alvo.verbeteId === fonte.verbeteId)) for (const conta of para) contas.add(conta)
      }
      return [...contas].some(le) ? 'alguns' : 'ninguem'
    },
    reveladosPara(contaId) {
      if (campanhaId === null) return []
      const porAlvo = revelacoesDe(campanhaId)
      const reveladoEm = (alvo: AlvoDaRevelacao) => porAlvo.get(chaveDoAlvo(alvo) ?? '')?.quando ?? ''
      // Com o nome já lido no boneco, o cartão é de quando a forma foi mostrada: pela hora do nome, o de agora seria dos primeiros a cair do teto.
      const quando = ({ id, formas }: VerbeteDoPacote) => (soNoBoneco(porAlvo, id) ? formas.map((forma) => reveladoEm(alvoDaForma(id, forma.id))).sort().at(-1) ?? '' : reveladoEm(alvoDoVerbete(id)))
      // O nome que ela lê no boneco do mapa não é um cartão: só o que o mestre mostrar da página traz um.
      const comCartao = pacoteDe(campanhaId, contaId).verbetes.filter(({ id, formas }) => formas.length > 0 || !soNoBoneco(porAlvo, id))
      return comCartao
        .sort((a, b) => quando(a).localeCompare(quando(b)))
        .slice(-VERBETES_DA_JOGADORA_MAX)
        .map((verbete): VerbeteRevelado => {
          const comImagem = formaDaImagem(verbete.formas)
          const midia = comImagem?.retrato ?? comImagem?.imagens[0]?.midia
          return {
            id: verbete.id,
            nome: verbete.titulo.trim(),
            texto: textoDoCartao(verbete),
            imagem: midia === undefined ? null : imagemDe(midia),
            // A forma só com o rosto conta como outra parte: quando o resto dela chega, o cartão abre de novo.
            partes: verbete.formas.flatMap((forma) => [soNomeERetrato(porAlvo, alvoDaForma(verbete.id, forma.id)) ? `retrato:${forma.id}` : forma.id, ...forma.secoes.map((secao) => `${forma.id}/${secao.id}`)]),
          }
        })
    },
  }
}

/** Os retratos que os cartões desta campanha podem pedir: os dos verbetes com alguma revelação. */
export function retratosDaMesa(campanhaId: string | null, verbetes: ReadonlyMap<string, Verbete>, revelados: EntradaDaMesa['revelados']): string[] {
  if (campanhaId === null) return []
  const midias = new Set<string>()
  for (const { alvo } of revelacoesPorAlvo(revelados.get(campanhaId)?.revelado ?? null).values()) {
    if (alvo.tipo !== 'forma' || alvo.verbeteId === undefined) continue
    const forma = verbetes.get(alvo.verbeteId)?.formas.find((uma) => uma.id === alvo.id)
    const midia = forma === undefined ? null : imagemDaForma(forma)
    if (midia !== null) midias.add(midia)
  }
  return [...midias]
}
