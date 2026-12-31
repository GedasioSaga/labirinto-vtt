import { semOEscrito } from '../cenario/lugares/escolhas'
import type { FalaDoPino } from '../types/cenarioEFalas'
import type { FonteNoPreludio, LojaItem, Pin } from '../types/map'
import { cleanItemName } from '../lib/leituraDoItem'
import { esperaPreco, mercadoriaDeAgora, precoEmMoedas } from '../lib/loja'
import { PIN_NOME_MAX_LENGTH } from '../lib/pins'
import { verbeteDoItemDoAcervo } from './idDoVerbeteNoAcervo'
import { pinoComPrecosDeHoje } from './loja/precosDeHoje'
import { CONTA_ATE } from './loja/pechincha'
import { coisaSemOTexto, ITEM_DESCONHECIDO, itemEmDia, type RumoDoNome } from './nomeDoVerbete'

/**
 * UMA REGRA SÓ PARA MOSTRAR AO JOGADOR (24/12/2026): o que é do Prelúdio (o
 * pino ligado, a entrada ligada do "?", o cartão do verbete) só vai a uma
 * jogadora se foi REVELADO A ELA, a todos ou à conta dela. Pura: quem sabe o
 * que foi revelado é o `LeitorDoPreludio`, que o Prelúdio monta
 * (`lib/preparo/preludioDaMesa.ts`) e a sessão usa em toda porta por onde um
 * pino sai: o recorte, o "Ler agora", o "Mostrar agora", o "Dizer" e o caderno.
 *
 * FECHA POR PADRÃO: sem leitor (o Prelúdio ainda não foi lido, a chave está
 * desligada), o pino ligado chega sem nome, sem texto e sem imagem. O marcador
 * continua no mapa, como o "?" sem nada dito (pedido de 16/11/2026).
 */

/** O que uma jogadora pode ler de uma fonte. */
export interface OQueElaLe {
  /** O nome do verbete: basta o verbete revelado. */
  readonly nome: boolean
  /** O título de agora, quando só o nome foi perguntado (`soONome`) e ela pode lê-lo. */
  readonly titulo?: string
  /** O texto da fonte: verbete, forma e seção revelados. */
  readonly texto: boolean
  /** O texto DELA, quando não é a cópia do pino (o lugar inteiro sem resumo: a primeira seção que ela vê). */
  readonly textoDela?: string
  /** A imagem do pino: a da forma no lugar inteiro; a que o mestre pôs à mão, junto do texto da seção. */
  readonly imagem: boolean
  /**
   * Quando só o nome foi perguntado: só ele foi revelado, ou uma forma do verbete foi mostrada só com o nome e o retrato, e
   * o que o item dele é ou faz ainda é do mestre, mesmo com ela oculta de novo (a imagem do item também, se ela não vê o
   * retrato dessa forma). Ausente = nada guardado.
   */
  readonly guarda?: 'texto' | 'textoEImagem'
}

export type LigacaoComVerbete = Pick<FonteNoPreludio, 'verbeteId' | 'formaId' | 'secaoId'>

/** O que UMA jogadora lê de cada fonte. */
export type LeitorDoPreludio = (fonte: LigacaoComVerbete) => OQueElaLe

/** O cartão de um verbete revelado, como vai a uma jogadora. */
export interface VerbeteRevelado {
  readonly id: string
  readonly nome: string
  readonly texto: string
  /** Data URL pequena; `null` = sem retrato; `undefined` = ainda sendo lida do disco (quem envia espera). */
  readonly imagem: string | null | undefined
  /** As partes reveladas (formas e seções). Só do mestre: diz se a revelação CRESCEU; nunca vai no fio. */
  readonly partes: readonly string[]
}

/** O Prelúdio visto pela mesa aberta. Objeto novo a cada mudança: a troca de referência refaz o recorte. */
export interface PreludioDaMesa {
  /** A campanha do mapa aberto; outra campanha é outra lista de cartões. */
  readonly campanhaId: string | null
  /** `null` = a tela da mesa, ou jogadora sem conta: só o revelado a todos. A mesma função enquanto o objeto for o mesmo. */
  leitorDe(contaId: string | null): LeitorDoPreludio
  /** Os cartões dela, do revelado há mais tempo ao mais novo. */
  reveladosPara(contaId: string | null): readonly VerbeteRevelado[]
  /** Para o mestre: quem lê o texto desta fonte (o nome, em `soONome`). `sem-campanha` = não há onde revelar (ou o verbete foi apagado). */
  quemLe(fonte: LigacaoComVerbete): QuemLe
}

export type QuemLe = 'todos' | 'alguns' | 'ninguem' | 'sem-campanha'

/**
 * O "!" DE UM LUGAR INTEIRO: a fonte dele não é uma seção, é a forma toda (o
 * resumo e a imagem). Um app antigo procura a seção "*", não acha, e mostra a
 * cópia do pino, como faz com a seção apagada.
 */
export const LUGAR_INTEIRO = '*'

const NADA: OQueElaLe = { nome: false, texto: false, imagem: false }

export function leituraDaFonte(leitor: LeitorDoPreludio | undefined, fonte: LigacaoComVerbete): OQueElaLe {
  return leitor === undefined ? NADA : leitor(fonte)
}

/** Só o nome do verbete, sem forma nem seção: o que se pergunta, e se revela, de quem só tem o nome no mapa. */
export function soONome(verbeteId: string): LigacaoComVerbete {
  return { verbeteId, formaId: '', secaoId: '' }
}

/** A linha do que vai aos jogadores (`oQueVaiATodos`) diz o nome (na página, o título) e mais nada? */
export function soVaiONome(partes: string): boolean {
  return partes === 'nome' || partes === 'título'
}

/** O nome deste verbete já foi revelado a ela? (quem diz uma entrada do "?") */
export function leONomeDe(leitor: LeitorDoPreludio | undefined, verbeteId: string): boolean {
  return leituraDaFonte(leitor, soONome(verbeteId)).nome
}

/** O que ela lê do item deste verbete: `fica` = o nome ainda não é dela, e o item segue como está. */
export function rumoDoItemParaEla(leitor: LeitorDoPreludio | undefined, verbeteId: string): RumoDoNome {
  const { nome, guarda } = leituraDaFonte(leitor, soONome(verbeteId))
  if (!nome) return 'fica'
  if (guarda === undefined) return 'mostra'
  return guarda === 'texto' ? 'semTexto' : 'soNome'
}

/**
 * O verbete dono do nome deste pino, e o título de onde o nome saiu; `null` = o nome é do mestre. O "?" posto
 * antes de 24/12/2026 não guardava de onde veio o nome: é do verbete quando é
 * igual ao nome dele, na cópia que a entrada ligada (ou quem a diz) carrega.
 */
export function donoDoNome(pin: PinoComNome): { readonly verbeteId: string; readonly copia: string } | null {
  if (pin.fonte !== undefined) return { verbeteId: pin.fonte.verbeteId, copia: pin.fonte.verbete }
  if (pin.nomeDoVerbete !== undefined) return { verbeteId: pin.nomeDoVerbete, copia: pin.tituloCopiado ?? pin.nome ?? '' }
  const nome = pin.nome?.trim().toLocaleLowerCase('pt-BR') ?? ''
  if (nome === '' || !Array.isArray(pin.falas)) return null
  const ehEste = (copia: string | undefined): boolean => copia !== undefined && copia.slice(0, PIN_NOME_MAX_LENGTH).trim().toLocaleLowerCase('pt-BR') === nome
  for (const fala of pin.falas) {
    if (fala.fonte !== undefined && ehEste(fala.fonte.verbete)) return { verbeteId: fala.fonte.verbeteId, copia: fala.fonte.verbete }
    if (fala.quemVerbeteId !== undefined && ehEste(fala.quem)) return { verbeteId: fala.quemVerbeteId, copia: fala.quem ?? '' }
  }
  return null
}

type PinoComNome = Pick<Pin, 'nome' | 'fonte' | 'nomeDoVerbete' | 'tituloCopiado' | 'falas'>

export function verbeteDoNome(pin: PinoComNome): string | null {
  return donoDoNome(pin)?.verbeteId ?? null
}

/**
 * O que muda no pino quando o mestre escreve o nome à mão: o nome novo é dele, e
 * vai às jogadoras. O que ainda é um pedaço do nome do verbete (apagar letra por
 * letra) continua do verbete, senão cada letra apagada iria no fio.
 */
export function nomeEscritoPeloMestre(pin: Pin, nome: string): Pick<Pin, 'nome' | 'nomeDoVerbete' | 'tituloCopiado'> {
  const dono = pin.fonte === undefined ? donoDoNome(pin) : null
  if (dono === null) return { nome: nome === '' ? undefined : nome }
  const [antes, agora] = [(pin.nome ?? '').toLocaleLowerCase('pt-BR'), nome.toLocaleLowerCase('pt-BR')]
  const aindaDele = nome !== '' && (antes.includes(agora) || agora.includes(antes))
  return { nome: nome === '' ? undefined : nome, nomeDoVerbete: aindaDele ? dono.verbeteId : undefined, tituloCopiado: aindaDele ? dono.copia : undefined }
}

/** A entrada do "?" como ela a lê: a mesma, sem quem disse (Personagem oculto), ou `null` (texto oculto). */
export function falaComoElaLe(fala: FalaDoPino, leitor: LeitorDoPreludio | undefined): FalaDoPino | null {
  let texto = fala.texto
  if (fala.fonte !== undefined) {
    const le = leituraDaFonte(leitor, fala.fonte)
    if (!le.texto) return null
    texto = le.textoDela ?? texto
  }
  const calaQuem = fala.quemVerbeteId !== undefined && fala.quem !== undefined && !leONomeDe(leitor, fala.quemVerbeteId)
  if (texto === fala.texto && !calaQuem) return fala
  const nova: FalaDoPino = { ...fala, texto }
  if (calaQuem) delete nova.quem
  return nova
}

/**
 * O pino como UMA jogadora o lê. Pino sem nada do Prelúdio volta o MESMO. O que
 * ela não pode ler sai do pino antes de qualquer outra regra (perto, "Ao
 * chegar", falas): elas só TIRAM do que passou por aqui.
 */
export function pinoComoElaLe(bruto: Pin, leitor: LeitorDoPreludio | undefined): Pin {
  // O item de um verbete revelado só a ela: o nome aparece para ela. A todos, ele já está no próprio item.
  const item = bruto.item === undefined ? undefined : itemEmDia(bruto.item, (id) => rumoDoItemParaEla(leitor, id))
  const pin = comABancaDela(item === bruto.item ? bruto : { ...bruto, item }, leitor)
  const comFalas = comONomeDela(comAsFalasDela(pin, leitor), pin, leitor)
  if (pin.fonte === undefined) return comFalas
  const le = leituraDaFonte(leitor, pin.fonte)
  const novo: Pin = { ...comFalas, description: le.texto ? (le.textoDela ?? pin.description) : '' }
  if (!le.imagem) {
    novo.image = null
    delete novo.cenario
  } else if (!le.texto && novo.cenario?.lugar !== undefined) {
    // A linha embaixo do nome é texto do lugar: oculta junto com ele.
    novo.cenario = { ...novo.cenario, lugar: semOEscrito(novo.cenario.lugar) }
  }
  return novo
}

/**
 * A BANCA (26/12/2026): a coisa do Acervo que nasceu de um verbete tem o nome de verdade, e só o id diz de qual. A do mestre
 * não muda. A coisa do Acervo de agora entra AQUI, antes de sair o que ela não pode ler (B17, 28/12/2026).
 */
function comABancaDela(pin: Pin, leitor: LeitorDoPreludio | undefined): Pin {
  const { loja } = pin
  if (!Array.isArray(loja)) return pin
  // A LOJA (30/12/2026): a etiqueta de hoje, e a conta do estoque só até `CONTA_ATE`, como na vitrine.
  const deHoje = pinoComPrecosDeHoje(pin).loja ?? loja
  // A sem preço sai antes de o Prelúdio esconder a coisa: sem ela, o preço que falta viraria um "grátis".
  const dela = deHoje.filter((mercadoria) => !esperaPreco(pin, mercadoria)).map((mercadoria) => semOEstoqueInteiro(mercadoriaComoElaLe(mercadoriaDeAgora(mercadoria), leitor)))
  return dela.length === loja.length && dela.every((mercadoria, indice) => mercadoria === loja[indice]) ? pin : { ...pin, loja: dela }
}

function semOEstoqueInteiro(mercadoria: LojaItem): LojaItem {
  if (mercadoria.estoque === undefined || mercadoria.estoque <= CONTA_ATE) return mercadoria
  const { estoque: _doMestre, ...resto } = mercadoria
  return resto
}

/** Oculta, vai sem o nome e sem a coisa, pelo mesmo preço (é a coisa que o sabia, e a venda cobra por ele). Revelada, com o título de agora. */
function mercadoriaComoElaLe(mercadoria: LojaItem, leitor: LeitorDoPreludio | undefined): LojaItem {
  const verbeteId = verbeteDoItemDoAcervo(mercadoria.acervo?.itemId ?? '')
  if (verbeteId === null) return mercadoria
  const { nome, titulo, guarda } = leituraDaFonte(leitor, soONome(verbeteId))
  const deAgora = cleanItemName(titulo ?? '')
  if (nome) {
    const dela = guarda === undefined ? mercadoria : semOQueOMestreGuarda(mercadoria, guarda)
    return deAgora === '' || deAgora === dela.nome ? dela : { ...dela, nome: deAgora }
  }
  const { acervo: _coisa, ...resto } = mercadoria
  const preco = precoEmMoedas(mercadoria)
  return { ...resto, nome: ITEM_DESCONHECIDO, ...(preco === null ? {} : { preco: String(preco) }) }
}

/** Mostrada só com o nome e o retrato: a coisa vai à banca com o preço, sem o que ela é ou faz. */
function semOQueOMestreGuarda(mercadoria: LojaItem, guarda: NonNullable<OQueElaLe['guarda']>): LojaItem {
  return mercadoria.acervo === undefined ? mercadoria : { ...mercadoria, acervo: coisaSemOTexto(mercadoria.acervo, guarda === 'texto') }
}

/** O nome do verbete que ela não conhece sai, venha ele do pino ligado ou do "?". `doMestre`: o pino inteiro, com as cópias de nome. */
function comONomeDela(pin: Pin, doMestre: Pin, leitor: LeitorDoPreludio | undefined): Pin {
  if (pin.nome === undefined) return pin
  const dono = verbeteDoNome(doMestre)
  if (dono === null || leONomeDe(leitor, dono)) return pin
  const { nome: _oculto, ...semNome } = pin
  return semNome
}

function comAsFalasDela(pin: Pin, leitor: LeitorDoPreludio | undefined): Pin {
  if (!Array.isArray(pin.falas)) return pin
  const falas = pin.falas.flatMap((fala) => falaComoElaLe(fala, leitor) ?? [])
  const iguais = falas.length === pin.falas.length && falas.every((fala, indice) => fala === pin.falas?.[indice])
  return iguais ? pin : { ...pin, falas }
}

/** O texto deste pino está escondido dela pelo Prelúdio? (o aviso do mestre, e a pista que sai do caderno) */
export function preludioEsconde(pin: Pin, leitor: LeitorDoPreludio | undefined): boolean {
  return pin.fonte !== undefined && !leituraDaFonte(leitor, pin.fonte).texto
}
