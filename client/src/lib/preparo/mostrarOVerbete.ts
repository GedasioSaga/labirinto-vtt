import { montarPacoteDoJogador, textoDoPacoteEmLinhas, type NoDoPacote, type SecaoDoPacote, type VerbeteDoPacote } from './pacoteDoJogador'
import { alvoDaForma, alvoDoVerbete, chaveDoAlvo, comRevelacoes, formasQueEsperam, paraDe, revelacoesPorAlvo, reveladoVazio, soNomeERetrato, type MudancaDeRevelacao, type ParaQuem } from './revelado'
import { alvosParaRevelar, formaParaRevelar } from './sessoes'
import type { ParaRevelar, Revelacao, Verbete } from './tipos'

/**
 * MOSTRAR UM VERBETE NA HORA (28/12/2026): os dois jeitos do "Revelar hoje", só
 * o nome e o retrato ou tudo, e a linha que diz antes do clique o que vai em
 * cada um. A linha não tem conta própria: ela lê o mesmo pacote que segue para a
 * jogadora (`pacoteDoJogador.ts`), montado com a mudança que o botão faria, e por
 * isso nunca promete menos do que vai. O item do mapa e da mochila sai por outra
 * porta, com a mesma regra dela (`formasQueEsperam`). Puro.
 */

type FormaDoItem = Pick<ParaRevelar, 'formaId'>
type PorAlvo = ReadonlyMap<string, Revelacao>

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
  return mudancas
}

/** O verbete, a forma inteira e as seções comuns dela. Seção de segredo nunca. */
export function mudancasDeTudo(verbete: Verbete, item: FormaDoItem, para: ParaQuem): MudancaDeRevelacao[] {
  return alvosParaRevelar(verbete, item).map((alvo) => ({ alvo, para }))
}

/** Só troca quem vê o que já foi revelado: o que está oculto continua oculto, e a forma só com o retrato continua assim. */
export function mudancasDoPublico(verbete: Verbete, item: FormaDoItem, porAlvo: PorAlvo, para: ParaQuem): MudancaDeRevelacao[] {
  return alvosParaRevelar(verbete, item).flatMap((alvo): MudancaDeRevelacao[] => {
    if (paraDe(porAlvo, alvo) === null) return []
    return [soNomeERetrato(porAlvo, alvo) ? { alvo, para, so: 'nomeERetrato' } : { alvo, para }]
  })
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
}

/** O que o item do Acervo diz e o verbete não: a cura, o dano, a nota que o mestre escreveu nele. */
const DO_ITEM: ParteQueChega = { chave: 'item', nome: 'o que o item faz' }

/** A campanha postiça da cópia: a linha vale também para quem ainda está fora da campanha, ou na Lixeira. */
const CAMPANHA_DA_PREVIA = 'previa'

function temImagem(no: NoDoPacote): boolean {
  return no.type === 'image' || ('content' in no && no.content.some(temImagem))
}

function estaVazia({ texto }: SecaoDoPacote): boolean {
  return textoDoPacoteEmLinhas(texto).trim() === '' && !texto.content.some(temImagem)
}

function partesDoPacote(verbete: VerbeteDoPacote, temOutraForma: boolean): ParteQueChega[] {
  const partes: ParteQueChega[] = [{ chave: 'nome', nome: verbete.tipo === 'pagina' ? 'título' : 'nome' }]
  for (const { id, nome, retrato, resumo, imagens, secoes } of verbete.formas) {
    // A mesma conta do cabeçalho do "Ver como jogador": o nome da forma só aparece quando diz algo a mais.
    const forma = nome.trim() !== '' && (temOutraForma || nome !== verbete.titulo) ? nome.trim() : undefined
    const por = (chave: string, parte: string) => partes.push({ chave: `${id}/${chave}`, nome: parte, ...(forma === undefined ? {} : { forma }) })
    if (forma !== undefined) por('nome', '')
    if (retrato !== undefined) por('retrato', 'retrato')
    if (resumo.trim() !== '') por('resumo', 'resumo')
    if (imagens.length > 0) por('galeria', imagens.length === 1 ? '1 imagem da galeria' : `${imagens.length} imagens da galeria`)
    const vazias = secoes.filter(estaVazia).length
    for (const secao of secoes) if (!estaVazia(secao)) por(`secao/${secao.id}`, secao.titulo.trim() || 'texto sem título')
    // A seção revelada e ainda sem texto leva o que o mestre escrever nela depois: ele precisa saber antes.
    if (vazias > 0) por(`vazias/${vazias}`, vazias === 1 ? '1 seção ainda vazia' : `${vazias} seções ainda vazias`)
  }
  return partes
}

/** O que deste verbete chega a alguém, com as `mudancas` já feitas; sem elas, o que chega agora. Vazio = nada. */
export function oQueChega(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[] = []): ParteQueChega[] {
  const deste = [...porAlvo.values()].filter(({ alvo }) => (alvo.verbeteId ?? alvo.id) === verbete.id)
  const revelado = comRevelacoes({ ...reveladoVazio(), revelacoes: deste }, mudancas, '')
  const { lixeira: _guardado, ...copia } = { ...verbete, campanhas: [CAMPANHA_DA_PREVIA] }
  // Cada conta escolhida pode receber partes diferentes: a linha junta o que chega a qualquer uma delas.
  const contas = new Set<string | null>([null])
  for (const { para } of revelado.revelacoes) if (para !== 'todos') for (const conta of para) contas.add(conta)
  const partes = new Map<string, ParteQueChega>()
  for (const contaId of contas) {
    const [doPacote] = montarPacoteDoJogador({ campanhaId: CAMPANHA_DA_PREVIA, contaId, verbetes: [copia], revelado }).verbetes
    if (doPacote === undefined) continue
    for (const parte of partesDoPacote(doPacote, verbete.formas.length > 1)) if (!partes.has(parte.chave)) partes.set(parte.chave, parte)
  }
  // O item do mapa e da mochila não passa pelo pacote: com o nome à vista e nenhuma forma à espera, ele vai com tudo o que é dele.
  if (partes.size > 0 && verbete.tipo === 'item' && formasQueEsperam(revelacoesPorAlvo(revelado), verbete).size === 0) partes.set(DO_ITEM.chave, DO_ITEM)
  return [...partes.values()]
}

/** O que chega depois e ainda não chega agora. */
export function oQueFaltaChegar(verbete: Verbete, porAlvo: PorAlvo, mudancas: readonly MudancaDeRevelacao[]): ParteQueChega[] {
  const agora = new Set(oQueChega(verbete, porAlvo).map(({ chave }) => chave))
  return oQueChega(verbete, porAlvo, mudancas).filter(({ chave }) => !agora.has(chave))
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
