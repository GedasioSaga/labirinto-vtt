import { LUGAR_INTEIRO, type LigacaoComVerbete } from '../../regras/reveladoNoPino'
import { imagemDaForma } from './doVerbeteParaOMapa'
import { estaNaLixeira } from './lixeira'
import { formaDaImagem, montarPacoteDoJogador, temImagem, textoDoPacoteEmLinhas, type SecaoDoPacote, type VerbeteDoPacote } from './pacoteDoJogador'
import { leNoPacote, mudancasParaRevelar, oQueOMestreGuarda } from './preludioDaMesa'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, chaveDoAlvo, comRevelacoes, deOsDois, formasQueEsperam, paraDe, paraNormal, quemLia, quemTemOCartao, revelacoesPorAlvo, reveladoVazio, soDe, soNoBoneco, type MudancaDeRevelacao, type ParaQuem } from './revelado'
import { alvosParaRevelar, formaParaRevelar } from './sessoes'
import type { ParaRevelar, Revelacao, Revelado, Verbete } from './tipos'

/**
 * MOSTRAR UM VERBETE NA HORA (28/12/2026): os dois jeitos do "Revelar hoje", só
 * o nome e o retrato ou tudo, e a linha que diz antes do clique o que vai em
 * cada um. A linha não tem conta própria: ela lê o mesmo pacote que segue para a
 * jogadora (`pacoteDoJogador.ts`), montado com a mudança que o botão faria, e por
 * isso não promete nem mais nem menos do que vai. O item do mapa e da mochila sai por outra
 * porta, com a mesma regra dela (`oQueOMestreGuarda`). Os botões do mapa e do "Pôr
 * no mapa" usam a mesma linha (`oQueVaiATodos`), e "Mostrar esta parte" também (`paraMostrarAParte`). Puro.
 */

type FormaDoItem = Pick<ParaRevelar, 'formaId'>
/** A forma e o público que o item pede. */
export type ItemParaMostrar = FormaDoItem & { readonly para: ParaQuem }
type PorAlvo = ReadonlyMap<string, Revelacao>

/**
 * O nome que todos já leem no boneco do mapa (`semCartao`) fica como está, vá a página a quem for: quem recebe a forma ganha
 * o cartão do mesmo jeito. Trocar o público dele tiraria o nome do boneco na tela dos outros; perder a marca, mesmo indo a
 * todos, faria o "Ocultar" de depois tirá-lo de todos.
 */
function semTirarDoBoneco(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[]): MudancaDeRevelacao[] {
  const nomeFica = soNoBoneco(porAlvo, verbete.id)
  return mudancas.filter(({ alvo }) => !nomeFica || alvo.tipo !== 'verbete')
}

/**
 * O nome do verbete e o retrato da forma. O que deste verbete já estava revelado e só esperava o nome sair (o mestre
 * ocultou a página e deixou as seções) volta a ficar oculto: senão este botão levaria o texto antigo junto.
 */
export function mudancasDoNomeERetrato(verbete: Verbete, item: FormaDoItem, porAlvo: PorAlvo, para: ParaQuem): MudancaDeRevelacao[] {
  const forma = formaParaRevelar(verbete, item)
  const doRetrato = forma === undefined ? null : alvoDaForma(verbete.id, forma.id)
  const chaveDoRetrato = doRetrato === null ? null : chaveDoAlvo(doRetrato)
  const mudancas: MudancaDeRevelacao[] = [{ alvo: alvoDoVerbete(verbete.id), para }]
  if (doRetrato !== null) mudancas.push({ alvo: doRetrato, para, so: 'nomeERetrato' })
  for (const [chave, { alvo }] of porAlvo) if (alvo.verbeteId === verbete.id && chave !== chaveDoRetrato) mudancas.push({ alvo, para: null })
  return semTirarDoBoneco(verbete, porAlvo, mudancas)
}

/** O verbete, a forma inteira e as seções comuns dela. Seção de segredo nunca. */
export function mudancasDeTudo(verbete: Verbete, item: FormaDoItem, porAlvo: PorAlvo, para: ParaQuem): MudancaDeRevelacao[] {
  return semTirarDoBoneco(
    verbete,
    porAlvo,
    alvosParaRevelar(verbete, item).map((alvo) => ({ alvo, para })),
  )
}

/** Ocultar o item. O nome que já se lia no boneco do mapa fica: o que some é o cartão, com tudo o que foi mostrado da página. */
export function mudancasDeOcultar(verbete: Verbete, item: FormaDoItem, porAlvo: PorAlvo): MudancaDeRevelacao[] {
  const alvos = soNoBoneco(porAlvo, verbete.id) ? [...porAlvo.values()].map(({ alvo }) => alvo).filter(({ verbeteId }) => verbeteId === verbete.id) : alvosParaRevelar(verbete, item)
  return alvos.map((alvo) => ({ alvo, para: null }))
}

/** Só troca quem vê o que já foi revelado: o que está oculto continua oculto, e o que foi só com o nome ou o retrato continua assim. */
export function mudancasDoPublico(verbete: Verbete, item: FormaDoItem, porAlvo: PorAlvo, para: ParaQuem): MudancaDeRevelacao[] {
  const mudancas = alvosParaRevelar(verbete, item).flatMap((alvo): MudancaDeRevelacao[] => {
    if (paraDe(porAlvo, alvo) === null) return []
    const so = soDe(porAlvo, alvo)
    return [so === undefined ? { alvo, para } : { alvo, para, so }]
  })
  return semTirarDoBoneco(verbete, porAlvo, mudancas)
}

// ─── A linha do que vai ──────────────────────────────────────────────────────

/** Um pedaço do verbete que chega a alguém. */
export interface ParteQueChega {
  /** A mesma parte tem a mesma chave antes e depois da mudança. */
  readonly chave: string
  /** Vazio na parte que é o próprio nome da forma. */
  readonly nome: string
  /** O nome da forma, quando ele também vai e não é só o título repetido. */
  readonly forma?: string
  /** A imagem desta forma não aparece no cartão, que mostra a de outra: só o "!" do mapa, que copiou esta, a leva. */
  readonly soNoPino?: true
}

/** O que o item do Acervo diz e o verbete não: a cura, o dano, a nota que o mestre escreveu nele. */
const DO_ITEM: ParteQueChega = { chave: 'item', nome: 'o que o item faz' }
/** O mesmo, com uma forma fora da vista, ou com a imagem fora do cartão: o que saiu dela chega só por ele, e a linha o diz aqui. */
const DO_ITEM_INTEIRO: ParteQueChega = { ...DO_ITEM, nome: 'a descrição, a imagem e o que o item faz' }
/** O texto dele ainda é do mestre, mas a imagem vai, e o cartão pode estar mostrando a de outra forma. */
const A_IMAGEM_DO_ITEM: ParteQueChega = { chave: 'item/imagem', nome: 'a imagem do item' }

/** A campanha postiça da cópia: a linha vale também para quem ainda está fora da campanha, ou na Lixeira. */
const CAMPANHA_DA_PREVIA = 'previa'

/** O cartão da jogadora só lê texto: a seção que tem uma imagem e mais nada ainda não leva nada. */
function semTexto({ texto }: SecaoDoPacote): boolean {
  return textoDoPacoteEmLinhas(texto).trim() === ''
}

/** `noPino`: o "!" posto no mapa a partir desta forma mostra a imagem dela? */
function partesDoPacote(verbete: VerbeteDoPacote, temOutraForma: boolean, noPino: (formaId: string) => boolean): ParteQueChega[] {
  const partes: ParteQueChega[] = [{ chave: 'nome', nome: verbete.tipo === 'pagina' ? 'título' : 'nome' }]
  const doCartao = formaDaImagem(verbete.formas)
  for (const daVez of verbete.formas) {
    const { id, nome, retrato, resumo, secoes } = daVez
    // A mesma conta do cabeçalho do "Ver como jogador": o nome da forma só aparece quando diz algo a mais.
    const forma = nome.trim() !== '' && (temOutraForma || nome !== verbete.titulo) ? nome.trim() : undefined
    const por = (chave: string, parte: string, mais: Pick<ParteQueChega, 'soNoPino'> = {}) => partes.push({ chave: `${id}/${chave}`, nome: parte, ...(forma === undefined ? {} : { forma }), ...mais })
    const noCartao = daVez === doCartao
    if (forma !== undefined) por('nome', '')
    if (noCartao && retrato !== undefined) por('retrato', 'retrato')
    if (resumo.trim() !== '') por('resumo', 'resumo')
    if (noCartao && retrato === undefined) por('galeria', '1 imagem da galeria')
    // Com a chave de quando está no cartão: a imagem que ela já via não volta como novidade quando a de outra toma o lugar.
    if (!noCartao && temImagem(daVez) && noPino(id)) por(retrato === undefined ? 'galeria' : 'retrato', 'imagem só no "!" do mapa', { soNoPino: true })
    const vazias = secoes.filter(semTexto).length
    for (const secao of secoes) if (!semTexto(secao)) por(`secao/${secao.id}`, secao.titulo.trim() || 'texto sem título')
    // A seção revelada e ainda sem texto leva o que o mestre escrever nela depois: ele precisa saber antes.
    if (vazias > 0) por(`vazias/${vazias}`, vazias === 1 ? '1 seção ainda sem texto' : `${vazias} seções ainda sem texto`)
  }
  return partes
}

/** O que vai pelo próprio item, no mapa e na mochila, que não passam pelo pacote. `null` = nada além do cartão. */
function parteDoItem(doPacote: VerbeteDoPacote, verbete: Verbete, esperam: ReadonlySet<string>, soONome: boolean): ParteQueChega | null {
  const guarda = oQueOMestreGuarda(doPacote, verbete, esperam, soONome)
  if (guarda === 'textoEImagem') return null
  // O item não diz de qual forma saiu, e o cartão mostra a imagem de uma só: havendo outra, pode ser a que vai por ele.
  const outraImagem = verbete.formas.filter((forma) => imagemDaForma(forma) !== null).length > 1
  if (guarda === 'texto') return outraImagem ? A_IMAGEM_DO_ITEM : null
  return outraImagem || doPacote.formas.length < verbete.formas.length ? DO_ITEM_INTEIRO : DO_ITEM
}

/** As revelações deste verbete, com as `mudancas` já feitas. */
function comoFica(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[]): Revelado {
  const deste = [...porAlvo.values()].filter(({ alvo }) => (alvo.verbeteId ?? alvo.id) === verbete.id)
  return comRevelacoes({ ...reveladoVazio(), revelacoes: deste }, mudancas, '')
}

/** As partes deste verbete que chegam a alguma destas contas. */
function chegaA(verbete: Verbete, revelado: Revelado, contas: Iterable<string | null>): ParteQueChega[] {
  const { lixeira: _guardado, ...copia } = { ...verbete, campanhas: [CAMPANHA_DA_PREVIA] }
  const porAlvo = revelacoesPorAlvo(revelado)
  const esperam = formasQueEsperam(porAlvo, verbete)
  const soONome = soDe(porAlvo, alvoDoVerbete(verbete.id)) !== undefined
  const partes = new Map<string, ParteQueChega>()
  let doItem: ParteQueChega | null = null
  for (const contaId of contas) {
    const pacote = montarPacoteDoJogador({ campanhaId: CAMPANHA_DA_PREVIA, contaId, verbetes: [copia], revelado })
    const [doPacote] = pacote.verbetes
    if (doPacote === undefined) continue
    const noPino = (formaId: string) => verbete.tipo === 'lugar' && leNoPacote(pacote, { verbeteId: verbete.id, formaId, secaoId: LUGAR_INTEIRO }, verbete, esperam, soONome).imagem
    for (const parte of partesDoPacote(doPacote, verbete.formas.length > 1, noPino)) {
      const antes = partes.get(parte.chave)
      // A imagem que uma conta só tem no "!" pode estar no cartão de outra, que vê menos formas: vale a do cartão.
      if (antes === undefined || (antes.soNoPino === true && parte.soNoPino !== true)) partes.set(parte.chave, parte)
    }
    const doItemDela = verbete.tipo === 'item' ? parteDoItem(doPacote, verbete, esperam, soONome) : null
    if (doItem === null || doItemDela === DO_ITEM_INTEIRO) doItem = doItemDela
  }
  return doItem === null ? [...partes.values()] : [...partes.values(), doItem]
}

/** Um jogador qualquer (`null`) e as contas que estas revelações nomeiam. */
function contasDe({ revelacoes }: Revelado): Set<string | null> {
  const contas = new Set<string | null>([null])
  for (const { para } of revelacoes) if (para !== 'todos') for (const conta of para) contas.add(conta)
  return contas
}

/** O que deste verbete chega a alguém, com as `mudancas` já feitas; sem elas, o que chega agora. Vazio = nada. */
export function oQueChega(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[] = []): ParteQueChega[] {
  const revelado = comoFica(verbete, porAlvo, mudancas)
  // Cada conta escolhida pode receber partes diferentes: a linha junta o que chega a qualquer uma delas.
  return chegaA(verbete, revelado, contasDe(revelado))
}

/** O que chega depois e ainda não chega agora. */
export function oQueFaltaChegar(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[]): ParteQueChega[] {
  const agora = new Set(oQueChega(verbete, porAlvo).map(({ chave }) => chave))
  return oQueChega(verbete, porAlvo, mudancas).filter(({ chave }) => !agora.has(chave))
}

/** O que alguma destas contas passa a ler e ainda não lia, conta por conta: o que uma já via é novidade para a outra. */
function oQuePassaAChegar(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[], contas: Iterable<string | null>): ParteQueChega[] {
  const [antes, depois] = [comoFica(verbete, porAlvo, []), comoFica(verbete, porAlvo, mudancas)]
  const partes = new Map<string, ParteQueChega>()
  for (const conta of contas) {
    const tinha = new Set(chegaA(verbete, antes, [conta]).map(({ chave }) => chave))
    for (const parte of chegaA(verbete, depois, [conta])) if (!tinha.has(parte.chave) && !partes.has(parte.chave)) partes.set(parte.chave, parte)
  }
  return [...partes.values()]
}

/** Quem está fora de `para` passaria a ler alguma coisa? */
function sobraParaOutros(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[], para: ParaQuem): boolean {
  if (para === 'todos') return false
  const deFora = [...contasDe(comoFica(verbete, porAlvo, []))].filter((conta) => conta === null || !para.includes(conta))
  return oQuePassaAChegar(verbete, porAlvo, mudancas, deFora).length > 0
}

// ─── Uma parte só ────────────────────────────────────────────────────────────

export interface ParteParaMostrar {
  /** Quem passa a ler: do público do item, quem já vê o cartão; se nenhum deles vê, o público inteiro. */
  readonly para: ParaQuem
  /** Vazias se o clique está preso. */
  readonly mudancas: readonly MudancaDeRevelacao[]
  /**
   * O clique mandaria algo também a quem não está em `para`: o botão fica parado e diz por quê. Acontece no resumo do cartão
   * que outros já veem sem ele: a forma guarda uma marca só, que vale para todos.
   */
  readonly presa: boolean
  /** O que o clique leva, com o nome e o retrato de quem ainda está oculto. */
  readonly vai: readonly ParteQueChega[]
  /** A própria parte está no que vai? `false`: já chegou a eles, ou não há nela o que o jogador leia. */
  readonly leva: boolean
  /** Quem já lê esta parte; `null` = ninguém. */
  readonly quemLe: ParaQuem | null
}

/**
 * MOSTRAR UMA PARTE do cartão: a seção `secaoId`, ou o resumo (`LUGAR_INTEIRO`, que no mapa também é a forma com o resumo
 * dela). Vai o mesmo que o "Revelar" de uma seção no mapa, para o público do item. `null` = não há como: a parte não
 * existe, ou é de segredo.
 */
export function paraMostrarAParte(verbete: Verbete, item: ItemParaMostrar, secaoId: string, porAlvo: PorAlvo): ParteParaMostrar | null {
  const forma = formaParaRevelar(verbete, item)
  if (forma === undefined) return null
  const doResumo = secaoId === LUGAR_INTEIRO
  if (!doResumo && forma.secoes.find((secao) => secao.id === secaoId)?.segredo !== false) return null
  const alvo = doResumo ? alvoDaForma(verbete.id, forma.id) : alvoDaSecao(verbete.id, forma.id, secaoId)
  const para = deOsDois(quemTemOCartao(porAlvo, verbete), item.para) ?? paraNormal(item.para) ?? []
  const mudancas = mudancasParaRevelar([{ verbeteId: verbete.id, formaId: forma.id, secaoId }], porAlvo, new Map([[verbete.id, verbete]]), para)
  const vai = oQuePassaAChegar(verbete, porAlvo, mudancas, para === 'todos' ? [null] : para)
  const presa = sobraParaOutros(verbete, porAlvo, mudancas, para)
  const chave = doResumo ? `${forma.id}/resumo` : `${forma.id}/secao/${secaoId}`
  // A forma só com o nome e o retrato está à vista, mas o resumo dela não.
  const quemLe = doResumo && soDe(porAlvo, alvo) !== undefined ? null : quemLia(porAlvo, alvo)
  return { para, mudancas: presa ? [] : mudancas, presa, vai, leva: vai.some((parte) => parte.chave === chave), quemLe }
}

export function temRetrato(partes: readonly ParteQueChega[]): boolean {
  return partes.some(({ chave }) => chave.endsWith('/retrato'))
}

/** "nome, retrato, resumo"; com mais de uma forma, "nome, forma Dia (retrato, resumo)". */
export function partesEmTexto(partes: readonly ParteQueChega[]): string {
  const porForma = new Map<string, string[]>()
  const soltas: string[] = []
  for (const { nome, forma } of partes) {
    if (forma === undefined) {
      soltas.push(nome)
      continue
    }
    const daForma = porForma.get(forma) ?? []
    if (nome !== '') daForma.push(nome)
    porForma.set(forma, daForma)
  }
  return [...soltas, ...[...porForma].map(([forma, nomes]) => (nomes.length === 0 ? `forma ${forma}` : `forma ${forma} (${nomes.join(', ')})`))].join(', ')
}

/**
 * O que todo jogador passa a ler se o mestre revelar estas fontes: "nome, retrato, História"; de mais de um verbete, "Guarda
 * (nome, retrato); Porto (nome, resumo)". Vazio = nada, como o que está na Lixeira. `porAlvoDe`: as revelações da campanha
 * em que cada verbete se revela; `null` = em nenhuma.
 */
export function oQueVaiATodos(fontes: readonly LigacaoComVerbete[], porAlvoDe: (verbete: Verbete) => PorAlvo | null, verbetes: ReadonlyMap<string, Verbete>): string {
  const vao = [...new Set(fontes.map(({ verbeteId }) => verbeteId))].flatMap((id) => {
    const verbete = verbetes.get(id)
    const porAlvo = verbete === undefined || estaNaLixeira(verbete) ? null : porAlvoDe(verbete)
    if (verbete === undefined || porAlvo === null) return []
    const deste = fontes.filter(({ verbeteId }) => verbeteId === id)
    const partes = partesEmTexto(chegaA(verbete, comoFica(verbete, porAlvo, mudancasParaRevelar(deste, porAlvo, verbetes)), [null]))
    return partes === '' ? [] : [{ titulo: verbete.titulo.trim() || 'Sem nome', partes }]
  })
  const [unico] = vao
  return vao.length === 1 && unico !== undefined ? unico.partes : vao.map(({ titulo, partes }) => `${titulo} (${partes})`).join('; ')
}
