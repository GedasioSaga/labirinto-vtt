import type { Ajuste } from '../ajusteDaFicha'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { gastarAcao, motivoDaTecnica, type AcoesDaVez } from './acoes'
import {
  BLOCOS_DO_INVOCADO_MAX,
  CARGA_MAX,
  combateVazio,
  DANO_MAX,
  INVOCACOES_PENDENTES_MAX,
  INVOCADOS_MAX,
  MODIFICADOR_DA_REACAO_MAX,
  NOME_DO_INVOCADO_MAX,
  type AcaoDaTecnica,
  type CombateDoPersonagem,
  type InvocacaoPendente,
  type InvocadoNaBatalha,
  type NumerosDoInvocado,
  type PedidoDeInvocacao,
} from './combate'
import { lerFormula, normalizar } from './formula'
import { modificadorDoTeste } from './marca'
import type { NumeroSimples } from './mecanica/modelo'
import { invocacaoDaPeca as invocacaoAMaoDaPeca } from './mecanica/leitura'
import type { CondicaoDaPeca, DesvioDoInvocado, DuracaoDoInvocado, MoldeDoInvocado, NumeroDaInvocacao, PecaInvocacao, TamanhoDoInvocado } from './mecanica/pecas'
import { ajustesDoCusto, depoisDaTecnica } from './golpe'
import { CAMPO_DO_EFEITO, tecnicaPorId, type LeituraDoCusto, type LeituraDoTempo } from './leituraDaFicha'
import { leituraDaTecnica } from './leituraDaTecnica'
import { mecanicaDoCartao, type InvocacaoAMao } from './mecanicasAMao'
import { lerTipo } from './tiposDaHabilidade'
import { cartaDaVez, inserirCarta, removerCarta, type AutorDaAcao, type CartaDaOrdem, type CartaNoLugar, type GastoDaVez, type TurnosDaCena } from './turnos'

/**
 * INVOCAÇÃO, F1 (docs/planos/batalha-invocacao-plano.md, com as decisões do
 * usuário): a técnica de Tipo Invocação (Chamado do Lobo) põe um invocado no
 * mapa. Aqui mora a parte pura:
 *  - a leitura do texto: HP, blocos, dano, máximo em campo, "concentração
 *    Nx" e "só pode ter 1" (decisão 1). Os extras que dizem números viram as
 *    OPÇÕES ("LOBOS COMUNS", "ULTRA LOBO"); sem nenhum, a própria técnica é a
 *    opção única. Leitura de texto erra: tudo é sugestão, e o mestre ajusta
 *    os números ao colocar;
 *  - o Ultra (decisão 10): exige a carga de Concentrar e gasta toda ela; sem
 *    números próprios, sugere a soma dos comuns + 1 ("mais forte que os 3
 *    juntos": 3 x 40 + 1 = 121 HP, 3 x 30 + 1 = 91 de dano); ao entrar, os
 *    comuns do mesmo dono saem (`comunsQueSaem`);
 *  - o motivo de recusa (`motivoDaInvocacao`) e o pedido aceito
 *    (`pedirInvocacao`): 1 invocado por uso (decisão 4), o máximo conta os
 *    colocados e os pendentes;
 *  - a carta do BANDO (decisão 3): uma por dono, logo depois da carta dele,
 *    id fixo `bando_<tokenId do dono>` (some e volta com o mesmo id). Os
 *    invocados não têm carta própria: agem na vez do bando, cada um com o
 *    gasto dele (`chaveDoGastoDoInvocado`) e o movimento fixo do texto.
 *
 * Puro: sem store, sem rede.
 */

/** A chave da opção única (a técnica sem extras de opção). */
export const OPCAO_PRINCIPAL = 'principal'
/** O prefixo do id (e do tokenId) da carta do bando: não é token do mapa. */
export const PREFIXO_DO_BANDO = 'bando_'

/** Uma opção da invocação, como o menu a mostra e o pedido a escolhe (`chave`). */
export interface OpcaoDaInvocacao {
  /** O nome do extra normalizado ("lobos comuns"); `OPCAO_PRINCIPAL` na opção única. */
  chave: string
  /** O nome do extra como está na ficha ("LOBOS COMUNS"); na opção única, o nome da técnica. */
  rotulo: string
  /** O nome do invocado no mapa ("Lobo", "Ultra Lobo"). */
  nome: string
  /** A opção forte (decisão 10): no máximo 1 (se o texto não diz outro), e ao entrar os comuns do mesmo dono saem. */
  ultra: boolean
  /** `null` = o texto não diz HP e dano (o mestre digita ao colocar). */
  numeros: NumerosDoInvocado | null
  /** Os números são a sugestão do Ultra (soma dos comuns + 1), não lidos. */
  sugeridos: boolean
  /** Quantos deste tipo o dono pode ter em campo (colocados + pendentes); `null` = o texto não limita. */
  maximo: number | null
  /** A carga de Concentrar exigida (e gasta inteira); 0 = nenhuma. */
  carga: number
  texto: string
  /** L2 (peça v8): `false` = a carga exigida não é gasta. Ausente = gasta toda (o de antes). */
  gastaCarga?: false
  /** L2: quantos nascem por uso (2 a 6); ausente = 1. */
  porUso?: number
  /** L2: o lado do token (2x2, 3x3); ausente = 1x1. */
  tamanho?: 2 | 3
  /** L2: a imagem própria (`data:image/...`); ausente = a do cartão (`LeituraDaInvocacao.imagem`). */
  imagem?: string
  /** L2: desvia sozinho com d20 + N (G1: com molde e `atributo`, o N sai da ficha do molde no Colocar); ausente = não reage. */
  reage?: DesvioDoInvocado
  /** L2: as condições que ganha ao nascer. */
  aoNascer?: readonly CondicaoDaPeca[]
  /** L2: o bando sai quando o dono cai. */
  someComODono?: true
  /** L2 (só o Ultra): `false` = ao entrar, os comuns ficam. Ausente = saem (decisão 10). */
  tiraComuns?: false
  /** L2: a ficha do invocado (NPC do bestiário ou cópia de quem invoca) e as técnicas dela que ele leva (ausente = todas). */
  molde?: MoldeDoInvocado
  tecnicas?: readonly string[]
  /** L2: o jogador dono joga a vez do bando (LAN). */
  comanda?: 'dono'
  /** L2: nasce colado no dono, sem o Colocar (a mesa que sabe onde: `MesaDaBatalha.casaAoLadoDoDono`). */
  nasce?: 'colado'
  /** L2: N vezes do dono, ou enquanto a técnica estiver ligada. */
  dura?: DuracaoDoInvocado
  /** M3b (D4): o dano do 1º golpe de cada um, já lido na ficha de quem invoca (só a comum); depois, o dano dos `numeros`. */
  primeiroDano?: number
}

/**
 * L2 (§3.2, "Força"): a ficha de quem invoca, para as fórmulas da peça. Lidas na hora do Invocar e congeladas na
 * pendência (o mestre ainda ajusta no Colocar). Sem ela (o menu, o Desfazer), o número com fórmula fica `null`.
 */
export interface FichaDeQuemInvoca {
  personagem: Personagem
  sistema: SistemaDeRpg
  /** A carga de Concentrar de agora (o Número "por carga" lê a dela). */
  carga: number
}

export interface LeituraDaInvocacao {
  cartaoId: string
  nome: string
  /** A imagem do cartão (`midia:` ou embutida); `null` = disco de iniciais (decisão 6). */
  imagem: string | null
  opcoes: OpcaoDaInvocacao[]
}

/** O que um texto diz (normalizado). `null` = não diz. */
interface LidoDoTexto {
  hp: number | null
  dano: number | null
  blocos: number | null
  maximo: number | null
  carga: number
  /** "os 3 lobos juntos" = 3. */
  juntos: number | null
  maisForte: boolean
}

const NUMERO_POR_EXTENSO: Readonly<Record<string, number>> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 }

const SINAIS_DO_HP: readonly RegExp[] = [/(\d+)\s*(?:de\s+)?(?:hp|vida|pv)\b/, /\b(?:hp|vida|pv)\s*(?:de\s+)?(\d+)/]
const SINAIS_DO_DANO: readonly RegExp[] = [/(\d+)\s*(?:de\s+)?dano\b/, /\bdano\s*(?:de\s+)?(\d+)/]
const SINAIS_DOS_BLOCOS: readonly RegExp[] = [/(\d+)\s*(?:blocos?|casas?|quadrados?)\b/]
const SINAIS_DO_MAXIMO: readonly RegExp[] = [
  // "no máximo 3", "máximo de 3" e o "máximo 3" da ficha (decisão 1); "máximo 40 de HP" não é quantos em campo.
  /\b(?:no\s+)?maximo\s+(?:de\s+)?(\d+|um|uma|dois|duas|tres|quatro|cinco|seis)\b(?!\s*(?:de\s+)?(?:hp|vida|pv|dano|blocos?|casas?|quadrados?)\b)/,
  /\b(?:so|apenas|somente)\s+(?:pode\s+(?:ter|haver|existir)\s+)?(\d+|um|uma|dois|duas|tres|quatro|cinco|seis)\b/,
]
const SINAIS_DA_CARGA: readonly RegExp[] = [/concentra\w*\s+(?:de\s+)?(\d)\s*(?:x|vezes)?\b/, /\b(\d)\s*x\s+(?:de\s+)?concentra/, /\bcarga\s+(?:de\s+)?(\d)\b/]
const SINAL_DOS_JUNTOS = /\b(\d+)\s+[a-z]+\s+juntos\b/
const SINAL_DO_MAIS_FORTE = /\bmais\s+forte/
const SINAL_DO_ULTRA = /\bultra\b/

function numeroDe(texto: string | undefined): number | null {
  if (texto === undefined) return null
  const porExtenso = NUMERO_POR_EXTENSO[texto]
  if (porExtenso !== undefined) return porExtenso
  const numero = Number.parseInt(texto, 10)
  return Number.isFinite(numero) ? numero : null
}

/** O primeiro sinal que bate, com o número dele. */
function primeiroNumero(normal: string, sinais: readonly RegExp[]): number | null {
  for (const sinal of sinais) {
    const numero = numeroDe(sinal.exec(normal)?.[1])
    if (numero !== null) return numero
  }
  return null
}

function lerTexto(texto: string): LidoDoTexto {
  const normal = normalizar(texto)
  const carga = primeiroNumero(normal, SINAIS_DA_CARGA)
  return {
    hp: primeiroNumero(normal, SINAIS_DO_HP),
    dano: primeiroNumero(normal, SINAIS_DO_DANO),
    blocos: primeiroNumero(normal, SINAIS_DOS_BLOCOS),
    maximo: primeiroNumero(normal, SINAIS_DO_MAXIMO),
    carga: carga === null ? 0 : Math.min(CARGA_MAX, Math.max(1, carga)),
    juntos: numeroDe(SINAL_DOS_JUNTOS.exec(normal)?.[1]),
    maisForte: SINAL_DO_MAIS_FORTE.test(normal),
  }
}

/** As palavras do nome do grupo que não entram no nome do invocado ("LOBOS COMUNS" = "Lobo"). */
const PALAVRAS_DO_GRUPO = new Set(['comum', 'comuns', 'normal', 'normais', 'basico', 'basicos'])

/** "Lobos" = "Lobo", "Leões" = "Leão", "Animais" = "Animal". Palavra curta fica. */
function singular(palavra: string): string {
  const normal = normalizar(palavra)
  if (normal.length <= 3 || !normal.endsWith('s') || normal.endsWith('ss')) return palavra
  if (normal.endsWith('oes') || normal.endsWith('aes')) return `${palavra.slice(0, -3)}ão`
  if (normal.endsWith('ais')) return `${palavra.slice(0, -2)}l`
  if (normal.endsWith('eis')) return `${palavra.slice(0, -3)}el`
  return palavra.slice(0, -1)
}

function comMaiuscula(palavra: string): string {
  const minuscula = palavra.toLocaleLowerCase('pt-BR')
  return minuscula.charAt(0).toLocaleUpperCase('pt-BR') + minuscula.slice(1)
}

/** O nome do invocado tirado do nome da opção ("LOBOS COMUNS" = "Lobo", "ULTRA LOBO" = "Ultra Lobo"); vazio = não deu. */
function nomeDoRotulo(rotulo: string): string {
  return rotulo
    .trim()
    .split(/\s+/)
    .filter((palavra) => palavra.length > 0 && !PALAVRAS_DO_GRUPO.has(normalizar(palavra)))
    .map((palavra) => comMaiuscula(singular(palavra)))
    .join(' ')
}

/** "Transforma um objeto ... em um lobo." = "Lobo"; vazio = o texto não diz. */
function nomeDaDescricao(texto: string): string {
  const achado = /\bem\s+(?:um|uma)\s+([A-Za-zÀ-ÿ]+)/i.exec(texto)?.[1]
  return achado === undefined ? '' : comMaiuscula(achado)
}

function noTetoDoNome(nome: string, reserva: string): string {
  const limpo = nome.trim() || reserva.trim() || 'Invocado'
  return limpo.slice(0, NOME_DO_INVOCADO_MAX)
}

/** A chave do extra, única na técnica ("lobos comuns", "lobos comuns 2"). */
function chaveUnica(nome: string, usadas: Set<string>): string {
  const base = normalizar(nome) || 'opcao'
  let chave = base
  for (let n = 2; usadas.has(chave); n += 1) chave = `${base} ${n}`
  usadas.add(chave)
  return chave
}

/** Os números completos (HP e dano lidos); `blocos` ausente vem de `blocosReserva`. */
function numerosLidos(lido: LidoDoTexto, blocosReserva: number | null): NumerosDoInvocado | null {
  if (lido.hp === null || lido.dano === null) return null
  return { hp: lido.hp, dano: lido.dano, blocos: lido.blocos ?? blocosReserva ?? 0 }
}

/**
 * A sugestão do Ultra (decisão 10): os `quantos` comuns juntos + 1. Ex.: 3
 * lobos de 40 HP e 30 de dano = 121 HP e 91 de dano; anda o mesmo que o comum.
 */
export function sugestaoDoUltra(comum: NumerosDoInvocado, quantos: number): NumerosDoInvocado {
  const n = Math.max(1, Math.trunc(quantos))
  return { hp: comum.hp * n + 1, dano: comum.dano * n + 1, blocos: comum.blocos }
}

/** A técnica é de Tipo Invocação. */
export function ehInvocacao(cartao: Pick<CartaoDaFicha, 'campos'> & Partial<Pick<CartaoDaFicha, 'id' | 'mecanica'>>): boolean {
  // Rework das habilidades (PLANO.md D3, E5): a técnica montada com a peça Invocação também é invocação.
  return invocacaoDaPeca(cartao) !== null || lerTipo(cartao).tipo === 'invocacao'
}

/** E5: a peça Invocação do cartão montado (a linha das peças, D3); `null` = cartão de texto ou sem a peça. */
function invocacaoDaPeca(cartao: Partial<Pick<CartaoDaFicha, 'id' | 'mecanica'>>): InvocacaoAMao | null {
  if (cartao.id === undefined || cartao.mecanica === undefined) return null
  return mecanicaDoCartao({ id: cartao.id, mecanica: cartao.mecanica })?.invocacao ?? null
}

/** A chave da opção Ultra da peça Invocação. */
const CHAVE_DO_ULTRA_DA_PECA = 'ultra'

/** L2: o número da carga 0 a 3 do Número "por carga". */
function naCarga(porCarga: readonly [NumeroSimples, NumeroSimples, NumeroSimples, NumeroSimples], carga: number): NumeroSimples {
  const [zero, um, dois, tres] = porCarga
  return carga >= 3 ? tres : carga === 2 ? dois : carga === 1 ? um : zero
}

/**
 * L2: o número da peça na ficha de quem invoca (inteiro, para baixo). `null` = fórmula sem ficha, ou que não fecha
 * com ela: o mestre digita ao colocar, como na técnica de texto que não diz o número.
 */
export function numeroNaFicha(numero: NumeroDaInvocacao, ficha: FichaDeQuemInvoca | undefined): number | null {
  if (typeof numero === 'number') return numero
  const simples = 'porCarga' in numero ? naCarga(numero.porCarga, Math.min(CARGA_MAX, Math.max(0, Math.trunc(ficha?.carga ?? 0)))) : numero
  if ('fixo' in simples) return simples.fixo
  if (ficha === undefined) return null
  const lido = lerFormula(simples.formula, { personagem: ficha.personagem, sistema: ficha.sistema, arma: null, vidaDoAlvo: null })
  return lido.tipo === 'valor' && Number.isFinite(lido.valor) ? Math.trunc(lido.valor) : null
}

/**
 * L2 parte 2 (laboratório §3.1): a prévia do editor, ao lado dos números ("Ultra: 450 de vida, 150 de dano"): o comum e
 * o Ultra da peça na ficha aberta, pela mesma conta do Invocar (`numerosNaFicha` e `numerosDoUltra`). `null` no lugar
 * de um deles = a fórmula não fecha nesta ficha (ou a peça não tem Ultra).
 */
export function previaDaInvocacao(peca: PecaInvocacao, ficha: FichaDeQuemInvoca): { comum: NumerosDoInvocado | null; ultra: NumerosDoInvocado | null } {
  const aMao = invocacaoAMaoDaPeca(peca)
  const comum = numerosNaFicha(aMao.vida, aMao.dano, aMao.casas, ficha)
  return { comum, ultra: aMao.ultra === undefined ? null : numerosDoUltra(aMao, comum, aMao.max > 0 ? aMao.max : null, ficha) }
}

/** L2: os números da peça na ficha, no teto do motor (a fórmula alta demais não some: fica no teto). */
/** M3b (D4): o dano do 1º golpe na ficha de quem invoca, no teto do dano; sem o campo (ou a fórmula sem ficha), nada. */
function primeiroDanoNaFicha(numero: NumeroDaInvocacao | undefined, ficha: FichaDeQuemInvoca | undefined): { primeiroDano?: number } {
  const lido = numero === undefined ? null : numeroNaFicha(numero, ficha)
  return lido === null ? {} : { primeiroDano: Math.min(DANO_MAX, Math.max(0, lido)) }
}

function numerosNaFicha(vida: NumeroDaInvocacao, dano: NumeroDaInvocacao, casas: number, ficha: FichaDeQuemInvoca | undefined): NumerosDoInvocado | null {
  const hp = numeroNaFicha(vida, ficha)
  const golpe = numeroNaFicha(dano, ficha)
  if (hp === null || golpe === null) return null
  return numerosValidos({ hp: Math.min(DANO_MAX, Math.max(1, hp)), dano: Math.min(DANO_MAX, Math.max(0, golpe)), blocos: Math.min(BLOCOS_DO_INVOCADO_MAX, Math.max(0, casas)) })
}

/**
 * L2 (§3.1, frase 6): os números do Ultra. Sem força = a sugestão de sempre (os comuns juntos + 1, decisão 10); "N
 * vezes o comum" = a vida e o dano do comum vezes N (anda o mesmo que o comum, como a sugestão); os números próprios =
 * os da peça, na ficha de quem invoca.
 */
function numerosDoUltra(peca: InvocacaoAMao, comum: NumerosDoInvocado | null, maximo: number | null, ficha: FichaDeQuemInvoca | undefined): NumerosDoInvocado | null {
  const forca = peca.ultra?.forca
  if (forca !== undefined && !('vezes' in forca)) return numerosNaFicha(forca.vida, forca.dano, forca.casas, ficha)
  if (comum === null) return null
  if (forca === undefined) return numerosValidos(sugestaoDoUltra(comum, maximo ?? 1))
  return numerosValidos({ hp: Math.min(DANO_MAX, comum.hp * forca.vezes), dano: Math.min(DANO_MAX, comum.dano * forca.vezes), blocos: comum.blocos })
}

/** L2: o lado do token sem o 1x1 (ausente = 1x1). */
function ladoMaiorQueUm(lado: TamanhoDoInvocado | undefined): { tamanho?: 2 | 3 } {
  return lado === 2 || lado === 3 ? { tamanho: lado } : {}
}

/**
 * L2: o que a peça v8 diz e vale para o comum e para o Ultra (o desvio, as condições ao nascer, o "some com o dono", o
 * molde e as técnicas dele, quem comanda, onde nasce e quanto dura).
 */
function doBandoDaPeca(peca: InvocacaoAMao): Pick<OpcaoDaInvocacao, 'reage' | 'aoNascer' | 'someComODono' | 'molde' | 'tecnicas' | 'comanda' | 'nasce' | 'dura'> {
  return {
    ...(peca.reage === undefined ? {} : { reage: peca.reage.atributo === undefined ? { mod: peca.reage.mod } : { mod: peca.reage.mod, atributo: peca.reage.atributo } }),
    ...(peca.aoNascer === undefined || peca.aoNascer.length === 0 ? {} : { aoNascer: peca.aoNascer }),
    ...(peca.someComODono === true ? { someComODono: true as const } : {}),
    ...(peca.molde === undefined ? {} : { molde: peca.molde }),
    ...(peca.molde === undefined || peca.tecnicas === undefined ? {} : { tecnicas: peca.tecnicas }),
    ...(peca.comanda === 'dono' ? { comanda: 'dono' as const } : {}),
    ...(peca.nasce === 'colado' ? { nasce: 'colado' as const } : {}),
    ...(peca.dura === undefined ? {} : { dura: peca.dura }),
  }
}

/**
 * E5 ("Invocação lida da peça antes do texto"): as opções que a peça dá. A comum, com a vida, o dano, as
 * casas, o teto de quantas e a Concentração; com Ultra, a opção forte (1 só, com a sugestão de números do
 * Ultra, decisão 10) e a carga dela.
 */
function leituraDaPeca(cartao: CartaoDaFicha, peca: InvocacaoAMao, ficha: FichaDeQuemInvoca | undefined): LeituraDaInvocacao {
  const nomeDaTecnica = cartao.nome.trim()
  const texto = (cartao.campos.descricao ?? '').trim()
  const nome = noTetoDoNome(peca.nome.trim(), nomeDaTecnica)
  // L2: a vida e o dano podem ser fórmula da ficha de quem invoca (lida aqui, na hora do Invocar).
  const numeros = numerosNaFicha(peca.vida, peca.dano, peca.casas, ficha)
  const maximo = peca.max > 0 ? peca.max : null
  const doBando = doBandoDaPeca(peca)
  const comum: OpcaoDaInvocacao = {
    chave: OPCAO_PRINCIPAL,
    rotulo: nomeDaTecnica || 'Invocação',
    nome,
    ultra: false,
    numeros,
    sugeridos: false,
    maximo,
    carga: Math.min(CARGA_MAX, Math.max(0, peca.concentracao)),
    texto,
    ...(peca.gastaCarga === false ? { gastaCarga: false as const } : {}),
    ...(peca.porUso === undefined || peca.porUso < 2 ? {} : { porUso: peca.porUso }),
    ...ladoMaiorQueUm(peca.tamanho),
    ...(peca.imagem === undefined ? {} : { imagem: peca.imagem }),
    ...doBando,
    ...primeiroDanoNaFicha(peca.primeiroDano, ficha),
  }
  const opcoes: OpcaoDaInvocacao[] = [comum]
  const { ultra } = peca
  if (ultra !== undefined) {
    const doUltra = numerosDoUltra(peca, numeros, maximo, ficha)
    const nomeDoUltra = noTetoDoNome(ultra.nome ?? `Ultra ${nome}`, nomeDaTecnica)
    const imagem = ultra.imagem ?? peca.imagem
    opcoes.push({
      chave: CHAVE_DO_ULTRA_DA_PECA,
      // O rótulo sem nome próprio fica o de sempre (v7: "Ultra <nome>" inteiro, sem o teto do nome).
      rotulo: ultra.nome === undefined ? `Ultra ${nome}` : nomeDoUltra,
      nome: nomeDoUltra,
      ultra: true,
      numeros: doUltra,
      // Só a sugestão de sempre (os comuns juntos + 1) é "sugerida"; a força da peça é a conta dela.
      sugeridos: doUltra !== null && ultra.forca === undefined,
      maximo: 1,
      carga: Math.min(CARGA_MAX, Math.max(0, ultra.carga)),
      texto,
      ...(ultra.gastaCarga === false ? { gastaCarga: false as const } : {}),
      ...ladoMaiorQueUm(ultra.tamanho ?? peca.tamanho),
      ...(imagem === undefined ? {} : { imagem }),
      ...(ultra.tiraComuns === false ? { tiraComuns: false as const } : {}),
      ...doBando,
    })
  }
  return { cartaoId: cartao.id, nome: nomeDaTecnica, imagem: cartao.imagem, opcoes }
}

interface Candidata {
  nome: string
  texto: string
  lido: LidoDoTexto
  ultra: boolean
}

/**
 * A leitura da técnica de Tipo Invocação; `null` = não é invocação. Os
 * extras com HP, dano ou blocos (ou que falam de Ultra / "mais forte") são as
 * opções, na ordem da ficha; sem nenhum, a opção única sai do Efeito (ou da
 * Descrição). Ex.: Chamado do Lobo = [LOBOS COMUNS (Lobo, 40 HP, 3 blocos,
 * 30 de dano, máximo 3), ULTRA LOBO (Ultra Lobo, carga 3, máximo 1, sugere
 * 121 HP e 91 de dano)].
 */
export function lerInvocacao(cartao: CartaoDaFicha, ficha?: FichaDeQuemInvoca): LeituraDaInvocacao | null {
  // E5: a peça Invocação vale antes do texto (os números vêm dela, não da leitura do Efeito).
  const daPeca = invocacaoDaPeca(cartao)
  if (daPeca !== null) return leituraDaPeca(cartao, daPeca, ficha)
  if (!ehInvocacao(cartao)) return null
  const descricao = cartao.campos.descricao ?? ''
  const candidatas: Candidata[] = []
  for (const extra of cartao.extras) {
    const texto = extra.valor.trim()
    if (texto.length === 0) continue
    const lido = lerTexto(texto)
    const ultra = SINAL_DO_ULTRA.test(normalizar(extra.nome)) || lido.maisForte
    if (!ultra && lido.hp === null && lido.dano === null && lido.blocos === null) continue
    candidatas.push({ nome: extra.nome.trim(), texto, lido, ultra })
  }
  const nomeDaTecnica = cartao.nome.trim()
  if (candidatas.length === 0) {
    const texto = (cartao.campos[CAMPO_DO_EFEITO] ?? '').trim() || descricao.trim()
    const lido = lerTexto(texto)
    const opcao: OpcaoDaInvocacao = {
      chave: OPCAO_PRINCIPAL,
      rotulo: nomeDaTecnica || 'Invocação',
      nome: noTetoDoNome(nomeDaDescricao(descricao) || nomeDaDescricao(texto), nomeDaTecnica),
      ultra: false,
      numeros: numerosLidos(lido, null),
      sugeridos: false,
      maximo: lido.maximo,
      carga: lido.carga,
      texto,
    }
    return { cartaoId: cartao.id, nome: nomeDaTecnica, imagem: cartao.imagem, opcoes: [opcao] }
  }
  const usadas = new Set<string>()
  const comuns = candidatas.filter((candidata) => !candidata.ultra)
  const primeiroComum = comuns.map((candidata) => ({ candidata, numeros: numerosLidos(candidata.lido, null) })).find(({ numeros }) => numeros !== null)
  const opcoes = candidatas.map((candidata): OpcaoDaInvocacao => {
    const { lido } = candidata
    const proprios = numerosLidos(lido, primeiroComum?.numeros?.blocos ?? null)
    let numeros = proprios
    let sugeridos = false
    if (numeros === null && candidata.ultra && primeiroComum?.numeros !== undefined && primeiroComum.numeros !== null) {
      numeros = sugestaoDoUltra(primeiroComum.numeros, lido.juntos ?? primeiroComum.candidata.lido.maximo ?? 1)
      sugeridos = true
    }
    const nome = nomeDoRotulo(candidata.nome) || nomeDaDescricao(descricao)
    return {
      chave: chaveUnica(candidata.nome, usadas),
      rotulo: candidata.nome || nomeDaTecnica,
      nome: noTetoDoNome(nome, nomeDaTecnica),
      ultra: candidata.ultra,
      numeros,
      sugeridos,
      // O Ultra é um só quando o texto não diz outro número (decisão 10).
      maximo: lido.maximo ?? (candidata.ultra ? 1 : null),
      carga: lido.carga,
      texto: candidata.texto,
    }
  })
  return { cartaoId: cartao.id, nome: nomeDaTecnica, imagem: cartao.imagem, opcoes }
}

/** A opção do pedido, pela chave exata; `null` = não é opção desta técnica. */
export function opcaoDaInvocacao(leitura: LeituraDaInvocacao, chave: string): OpcaoDaInvocacao | null {
  return leitura.opcoes.find((opcao) => opcao.chave === chave) ?? null
}

// ───────────────────────────────────────────────────────────────────────────
// Quem está em campo
// ───────────────────────────────────────────────────────────────────────────

const SEM_INVOCADOS: readonly InvocadoNaBatalha[] = []
const SEM_PENDENTES: readonly InvocacaoPendente[] = []

/** O invocado do token; `null` = o token não é invocado (ou já saiu). */
export function invocadoDoToken(turnos: Pick<TurnosDaCena, 'invocados'>, tokenId: string): InvocadoNaBatalha | null {
  return (turnos.invocados ?? SEM_INVOCADOS).find((invocado) => invocado.tokenId === tokenId) ?? null
}

/** O token é de um invocado em campo (não reage, decisão 8). */
export function ehInvocado(turnos: Pick<TurnosDaCena, 'invocados'>, tokenId: string): boolean {
  return invocadoDoToken(turnos, tokenId) !== null
}

/** A pendência pelo id; `null` = não existe (já posta, cancelada ou desfeita). */
export function pendenciaPorId(turnos: Pick<TurnosDaCena, 'invocacoes'>, id: string): InvocacaoPendente | null {
  return (turnos.invocacoes ?? SEM_PENDENTES).find((pendente) => pendente.id === id) ?? null
}

/** Quantos desta opção o dono tem em campo: colocados + pendentes (decisão do plano). */
export function quantosNoCampo(turnos: Pick<TurnosDaCena, 'invocados' | 'invocacoes'>, donoPersonagemId: string, cartaoId: string, opcao: string): number {
  const mesma = (de: { donoPersonagemId: string; cartaoId: string; opcao: string }): boolean => de.donoPersonagemId === donoPersonagemId && de.cartaoId === cartaoId && de.opcao === opcao
  return (turnos.invocados ?? SEM_INVOCADOS).filter(mesma).length + (turnos.invocacoes ?? SEM_PENDENTES).filter(mesma).length
}

/** Ultra entrando: os comuns (não-Ultra) do MESMO dono e da MESMA técnica, que saem (decisão 10). Comum entrando: nenhum. */
export function comunsQueSaem(turnos: Pick<TurnosDaCena, 'invocados'>, pendente: Pick<InvocacaoPendente, 'ultra' | 'donoPersonagemId' | 'cartaoId' | 'tiraComuns'>): InvocadoNaBatalha[] {
  // L2: o Ultra com "os comuns ficam" (`tiraComuns: false`) entra ao lado deles.
  if (!pendente.ultra || pendente.tiraComuns === false) return []
  return (turnos.invocados ?? SEM_INVOCADOS).filter((invocado) => !invocado.ultra && invocado.donoPersonagemId === pendente.donoPersonagemId && invocado.cartaoId === pendente.cartaoId)
}

/**
 * O Ultra do MESMO dono e da MESMA técnica está em campo: o comum não entra
 * ao lado dele (decisão 10: o Ultra tira os comuns; o comum pendente de antes
 * não volta por trás). Ultra entrando: sempre `false`.
 */
export function ultraEmCampo(turnos: Pick<TurnosDaCena, 'invocados'>, de: Pick<InvocacaoPendente, 'ultra' | 'donoPersonagemId' | 'cartaoId'>): boolean {
  if (de.ultra) return false
  // L2: o Ultra que deixa os comuns ficarem não trava o comum novo.
  return (turnos.invocados ?? SEM_INVOCADOS).some((invocado) => invocado.ultra && invocado.tiraComuns !== false && invocado.donoPersonagemId === de.donoPersonagemId && invocado.cartaoId === de.cartaoId)
}

/**
 * Os personagens TEMPORÁRIOS nascidos na batalha `sceneKey` (a marca
 * `invocadoNaCena` de `fichaDoInvocado`): os que o fim da batalha tira e os
 * que sobram de um app fechado no meio. Uma leitura só para toda mesa (a
 * aventura, a arena) e para a store, que confere as sobras ao ligar.
 */
export function temporariosDaCena(personagens: readonly Personagem[], sceneKey: string): Personagem[] {
  return personagens.filter((personagem) => personagem.combate?.invocadoNaCena === sceneKey)
}

/** O motivo de recusar o comum com o Ultra em campo (a store recusa colocar; a regra do pedido, pedir). */
export const MOTIVO_DO_COMUM_COM_O_ULTRA = 'Com o Ultra em campo, os comuns não entram'

/** O espaço do número no fim do nome (" 61": os números não passam de `INVOCADOS_MAX` + 1). */
const SUFIXO_DO_NUMERO_MAX = 4

/** "Lobo 2" com a base "Lobo" = 2; outro nome, ou sem número no fim, `null`. */
function numeroNoFim(nome: string, base: string): number | null {
  if (!nome.startsWith(`${base} `)) return null
  const resto = nome.slice(base.length + 1)
  return /^\d{1,3}$/.test(resto) ? Number.parseInt(resto, 10) : null
}

/**
 * O nome do invocado no mapa com o número dele entre os do MESMO dono e do
 * mesmo nome ("Lobo 1", "Lobo 2", "Lobo 3"): o menor número livre, para a
 * lista "Quem age" e o mapa dizerem qual é qual. O Ultra (um só, decisão 10)
 * só ganha número se outro do dono já tem o mesmo nome. No teto do nome.
 */
export function nomeNumerado(turnos: Pick<TurnosDaCena, 'invocados'>, de: Pick<InvocacaoPendente, 'ultra' | 'donoTokenId'>, nome: string): string {
  const base = nome.length + SUFIXO_DO_NUMERO_MAX > NOME_DO_INVOCADO_MAX ? nome.slice(0, NOME_DO_INVOCADO_MAX - SUFIXO_DO_NUMERO_MAX).trimEnd() : nome
  const usados = new Set<number>()
  let mesmoNome = false
  for (const invocado of turnos.invocados ?? SEM_INVOCADOS) {
    if (invocado.donoTokenId !== de.donoTokenId) continue
    if (invocado.nome === nome) mesmoNome = true
    const numero = numeroNoFim(invocado.nome, base)
    if (numero !== null) usados.add(numero)
  }
  if (de.ultra && !mesmoNome && usados.size === 0) return nome
  let numero = 1
  while (usados.has(numero)) numero += 1
  return `${base} ${numero}`
}

// ───────────────────────────────────────────────────────────────────────────
// O pedido (o jogador pede, o mestre pede pelo NPC dele)
// ───────────────────────────────────────────────────────────────────────────

/** O que a regra do pedido precisa saber. */
export interface ContextoDaInvocacao {
  /** O personagem da ficha do dono. */
  personagem: Personagem | null
  sistema: SistemaDeRpg | null
  turnos: TurnosDaCena
  /** As ações da carta da vez (que é do dono); `null` = sem vez. */
  acoes: AcoesDaVez | null
}

interface TecnicaDaInvocacao {
  cartao: CartaoDaFicha
  custo: LeituraDoCusto
  acao: AcaoDaTecnica | 'passiva' | null
  tempo: LeituraDoTempo
  overload: boolean
  transformacao: boolean
}

/** A técnica do pedido com o que a tela confirmou (custo e ação), como `tecnicaPedida` do golpe. */
function tecnicaDoPedido(personagem: Personagem, sistema: SistemaDeRpg, pedido: PedidoDeInvocacao, evoluidas: readonly string[] | undefined): TecnicaDaInvocacao | null {
  const achada = tecnicaPorId(personagem, sistema, pedido.cartaoId)
  if (achada === null) return null
  const { cartao } = achada
  // F2 (fatia A): a leitura única, com o custo confirmado na tela.
  const lida = leituraDaTecnica(cartao, { personagem, sistema, evoluidas, custoDaTela: pedido.custo })
  return {
    cartao,
    custo: lida.custo,
    acao: lida.acaoDaFicha.acao ?? pedido.acao,
    tempo: lida.tempo,
    overload: lida.overload,
    transformacao: lida.transformacao,
  }
}

/** O combate do personagem na batalha (vazio se ainda não agiu). */
function combateDo(turnos: TurnosDaCena, personagemId: string): CombateDoPersonagem {
  return turnos.combate?.[personagemId] ?? combateVazio()
}

/**
 * Por que o pedido não vale, ou `null` (pode). Mesma regra no mestre e no
 * jogador: na vez de uma carta do personagem; técnica dele, de Tipo
 * Invocação, com a opção pedida; teto de pendências e de invocados; máximo
 * da opção (colocados + pendentes); a carga de Concentrar que a opção exige;
 * e a regra de toda técnica (recarga, usos, Overload, ação, SP), pela
 * `motivoDaTecnica`. A carga NÃO vira Completa aqui: na invocação ela é
 * exigência, não o "Atenção 3" do golpe.
 */
export function motivoDaInvocacao(ctx: ContextoDaInvocacao, pedido: PedidoDeInvocacao): string | null {
  const { personagem, sistema, turnos } = ctx
  if (personagem === null || sistema === null) return 'Ficha sem personagem não invoca'
  const daVez = cartaDaVez(turnos)
  if (daVez === null || daVez.personagemId !== personagem.id) return 'Só na vez de quem invoca'
  const combate = combateDo(turnos, personagem.id)
  const tecnica = tecnicaDoPedido(personagem, sistema, pedido, combate.evoluidas)
  if (tecnica === null) return 'Técnica não encontrada na ficha'
  // L2: as fórmulas da peça na ficha de quem invoca (a mesma leitura do `pedirInvocacao`).
  const leitura = lerInvocacao(tecnica.cartao, { personagem, sistema, carga: combate.carga })
  if (leitura === null) return 'A técnica não é de Tipo Invocação'
  const opcao = opcaoDaInvocacao(leitura, pedido.opcao)
  if (opcao === null) return 'Opção não encontrada na técnica'
  if ((turnos.invocacoes?.length ?? 0) >= INVOCACOES_PENDENTES_MAX) return 'Invocações demais esperando o mestre'
  if ((turnos.invocados?.length ?? 0) + (turnos.invocacoes?.length ?? 0) >= INVOCADOS_MAX) return 'Invocados demais em campo'
  if (opcao.maximo !== null && quantosNoCampo(turnos, personagem.id, tecnica.cartao.id, opcao.chave) >= opcao.maximo) return `No máximo ${opcao.maximo} em campo`
  // Decisão 10: o comum pedido com o Ultra em campo pagaria por uma pendência que nunca entra.
  if (ultraEmCampo(turnos, { ultra: opcao.ultra, donoPersonagemId: personagem.id, cartaoId: tecnica.cartao.id })) return MOTIVO_DO_COMUM_COM_O_ULTRA
  if (combate.carga < opcao.carga) return `Precisa de concentração ${opcao.carga} (tem ${combate.carga})`
  if (tecnica.acao === null) return 'Escolha a ação da técnica'
  if (tecnica.custo.tipo === 'pergunta') return 'Confirme o custo'
  return motivoDaTecnica(tecnica, personagem, sistema, { ...combate, carga: 0 }, ctx.acoes, false, true)
}

/** O pedido aceito, para a store aplicar (o custo pela aventura, o resto nos turnos). */
export interface InvocacaoPedida {
  /** L2: as pendências que nascem deste uso (1, ou o "N por uso" da peça que ainda cabe no máximo e no teto). */
  pendentes: readonly InvocacaoPendente[]
  /** L2: quantas do "N por uso" não nasceram (o máximo ou o teto cheios), para o aviso da linha. */
  foraDoMaximo: number
  /** O combate do dono depois: recarga, usos, Overload e a carga gasta (a opção que exige concentração gasta TODA a carga). */
  combate: CombateDoPersonagem
  /** O gasto novo da carta da vez. */
  gasto: GastoDaVez
  /** O custo (SP ou HP), para `aplicarAjustes`. */
  custo: readonly Ajuste[]
  /** O que foi cobrado, para o texto da linha; `null` = técnica sem custo. */
  pago: { recurso: 'sp' | 'hp'; valor: number } | null
  acao: AcaoDaTecnica
  opcao: OpcaoDaInvocacao
  /** O nome da técnica (para a linha). */
  tecnica: string
}

const GASTO_ZERO: GastoDaVez = { simples: 0, movimento: 0, bonus: 0, blocos: 0 }

/**
 * L2 (§3.2, "Nascer"): quantas do uso cabem: o "N por uso" da opção (ausente = 1), no que sobra do máximo dela
 * (colocados + pendentes) e dos tetos da cena. `motivoDaInvocacao` já garantiu que ao menos 1 cabe.
 */
function quantasCabem(turnos: TurnosDaCena, donoPersonagemId: string, cartaoId: string, opcao: OpcaoDaInvocacao): { nascem: number; fora: number } {
  const pedidas = Math.max(1, opcao.porUso ?? 1)
  const doMaximo = opcao.maximo === null ? pedidas : opcao.maximo - quantosNoCampo(turnos, donoPersonagemId, cartaoId, opcao.chave)
  const doTetoDasPendencias = INVOCACOES_PENDENTES_MAX - (turnos.invocacoes?.length ?? 0)
  const doTetoDosInvocados = INVOCADOS_MAX - (turnos.invocados?.length ?? 0) - (turnos.invocacoes?.length ?? 0)
  const nascem = Math.max(0, Math.min(pedidas, doMaximo, doTetoDasPendencias, doTetoDosInvocados))
  return { nascem, fora: pedidas - nascem }
}

/** A pendência de uma opção (o pedido do menu e o do ataque da forma, M3): quem pediu, de qual técnica, e o que a peça disse. */
function pendenteDaOpcao(de: { linha: string; rodada: number; autor: AutorDaAcao; donoTokenId: string; donoPersonagemId: string; cartaoId: string }, opcao: OpcaoDaInvocacao, imagem: InvocacaoPendente['imagem']): Omit<InvocacaoPendente, 'id'> {
  return {
    linhaId: de.linha,
    rodada: de.rodada,
    autor: de.autor,
    donoTokenId: de.donoTokenId,
    donoPersonagemId: de.donoPersonagemId,
    cartaoId: de.cartaoId,
    opcao: opcao.chave,
    rotulo: opcao.rotulo,
    ultra: opcao.ultra,
    nome: opcao.nome,
    numeros: opcao.numeros,
    sugeridos: opcao.sugeridos,
    imagem,
    ...(opcao.tamanho === undefined ? {} : { tamanho: opcao.tamanho }),
    ...(opcao.reage === undefined ? {} : { reage: opcao.reage }),
    ...(opcao.aoNascer === undefined ? {} : { aoNascer: opcao.aoNascer }),
    ...(opcao.someComODono === true ? { someComODono: true as const } : {}),
    ...(opcao.tiraComuns === false ? { tiraComuns: false as const } : {}),
    ...(opcao.molde === undefined ? {} : { molde: opcao.molde }),
    ...(opcao.tecnicas === undefined ? {} : { tecnicas: opcao.tecnicas }),
    ...(opcao.comanda === 'dono' ? { comanda: 'dono' as const } : {}),
    ...(opcao.dura === undefined ? {} : { dura: opcao.dura }),
    ...(opcao.primeiroDano === undefined ? {} : { primeiroDano: opcao.primeiroDano }),
  }
}

/**
 * Transformações (M3, D4): o invocado que o ataque do dono chama com a forma ligada (`formaCartao`, a peça Invocação "a
 * cada ataque" da mesma mecânica): um por ataque, até o máximo da peça (contando os pendentes), sem gastar ação, custo, usos
 * nem carga (quem paga é a forma). `null` = a forma não chama por ataque, ou já está no máximo.
 */
export function pedirInvocadoDoAtaque(
  ctx: { personagem: Personagem; sistema: SistemaDeRpg; turnos: TurnosDaCena; autor: AutorDaAcao; donoTokenId: string },
  formaCartao: CartaoDaFicha,
  ids: { pendente: () => string; linha: string },
): InvocacaoPendente | null {
  const daPeca = invocacaoDaPeca(formaCartao)
  if (daPeca === null || daPeca.porAtaque !== true) return null
  const { personagem, sistema, turnos } = ctx
  const leitura = lerInvocacao(formaCartao, { personagem, sistema, carga: combateDo(turnos, personagem.id).carga })
  const opcao = leitura?.opcoes.find((candidata) => !candidata.ultra)
  if (leitura === null || opcao === undefined) return null
  const { nascem } = quantasCabem(turnos, personagem.id, formaCartao.id, { ...opcao, porUso: 1 })
  if (nascem === 0) return null
  const base = { linha: ids.linha, rodada: turnos.rodada, autor: ctx.autor, donoTokenId: ctx.donoTokenId, donoPersonagemId: personagem.id, cartaoId: formaCartao.id }
  return { ...pendenteDaOpcao(base, opcao, opcao.imagem ?? leitura.imagem), id: ids.pendente() }
}

/**
 * O pedido aceito. Só depois de `motivoDaInvocacao` devolver `null` (aqui
 * não se confere de novo; `null` = o mesmo que recusa).
 */
export function pedirInvocacao(
  ctx: ContextoDaInvocacao & { autor: AutorDaAcao; donoTokenId: string },
  pedido: PedidoDeInvocacao,
  ids: { pendente: () => string; linha: string },
): InvocacaoPedida | null {
  const { personagem, sistema, turnos } = ctx
  const daVez = cartaDaVez(turnos)
  if (personagem === null || sistema === null || daVez === null) return null
  const combateAntes = combateDo(turnos, personagem.id)
  const tecnica = tecnicaDoPedido(personagem, sistema, pedido, combateAntes.evoluidas)
  // L2: a fórmula da peça lê a ficha e a carga de ANTES do gasto (o Número "por carga" é o da carga que tinha).
  const leitura = tecnica === null ? null : lerInvocacao(tecnica.cartao, { personagem, sistema, carga: combateAntes.carga })
  const opcao = leitura === null ? null : opcaoDaInvocacao(leitura, pedido.opcao)
  if (tecnica === null || leitura === null || opcao === null || tecnica.acao === null || tecnica.acao === 'passiva') return null
  const { nascem, fora } = quantasCabem(turnos, personagem.id, tecnica.cartao.id, opcao)
  if (nascem === 0) return null
  let combate = depoisDaTecnica(combateAntes, tecnica)
  // L2: "gasta toda" é o padrão; a peça pode só exigir a carga (`gastaCarga: false`).
  if (opcao.carga > 0 && opcao.gastaCarga !== false && combate.carga !== 0) combate = { ...combate, carga: 0 }
  const pendente = pendenteDaOpcao({ linha: ids.linha, rodada: turnos.rodada, autor: ctx.autor, donoTokenId: ctx.donoTokenId, donoPersonagemId: personagem.id, cartaoId: tecnica.cartao.id }, opcao, opcao.imagem ?? leitura.imagem)
  const pendentes = Array.from({ length: nascem }, (): InvocacaoPendente => ({ ...pendente, id: ids.pendente() }))
  return {
    pendentes,
    foraDoMaximo: fora,
    combate,
    gasto: gastarAcao(turnos.gastos[daVez.id] ?? GASTO_ZERO, tecnica.acao),
    custo: ajustesDoCusto(personagem, sistema, tecnica.custo),
    pago: tecnica.custo.tipo === 'valor' && tecnica.custo.valor > 0 ? { recurso: tecnica.custo.recurso, valor: tecnica.custo.valor } : null,
    acao: tecnica.acao,
    opcao,
    tecnica: leitura.nome || 'a técnica',
  }
}

export function novoIdDeInvocacao(): string {
  return `invocacao_${crypto.randomUUID()}`
}

// ───────────────────────────────────────────────────────────────────────────
// Colocar no mapa (o mestre)
// ───────────────────────────────────────────────────────────────────────────

/** Os números no teto: HP de 1 a `DANO_MAX`, dano de 0 a `DANO_MAX`, blocos de 0 a `BLOCOS_DO_INVOCADO_MAX`, todos inteiros. `null` = torto. */
export function numerosValidos(numeros: NumerosDoInvocado): NumerosDoInvocado | null {
  const { hp, dano, blocos } = numeros
  if (!Number.isInteger(hp) || hp < 1 || hp > DANO_MAX) return null
  if (!Number.isInteger(dano) || dano < 0 || dano > DANO_MAX) return null
  if (!Number.isInteger(blocos) || blocos < 0 || blocos > BLOCOS_DO_INVOCADO_MAX) return null
  return { hp, dano, blocos }
}

/** O nome que o mestre digitou ao colocar (no teto) ou o da pendência. */
export function nomeDaColocacao(pendente: Pick<InvocacaoPendente, 'nome'>, digitado: string | undefined): string {
  return noTetoDoNome(digitado ?? '', pendente.nome)
}

/**
 * L2 (§3.1, "Molde"): a ficha de onde o invocado nasce no Colocar. A do NPC do bestiário (nunca um temporário, nem a de
 * quem invoca por engano de id), ou a de quem invoca. `null` = sem molde, ou a ficha não está mais na mesa (apagada, ou a
 * luta de teste, que só leva as fichas da luta): nasce a criatura simples.
 */
export function moldeDaPendencia(pendente: Pick<InvocacaoPendente, 'molde' | 'donoPersonagemId'>, personagens: readonly Personagem[]): Personagem | null {
  const { molde } = pendente
  if (molde === undefined) return null
  const id = 'copia' in molde ? pendente.donoPersonagemId : molde.bestiario
  return personagens.find((personagem) => personagem.id === id && personagem.combate?.invocadoPor === undefined) ?? null
}

/** L2: a técnica do molde que o invocado leva: as escolhidas (ausente = todas), nunca outra invocação (o invocado não chama outro). */
export function ficaNoMolde(tecnicas: readonly string[] | undefined): (cartao: CartaoDaFicha) => boolean {
  return (cartao) => !ehInvocacao(cartao) && (tecnicas === undefined || tecnicas.includes(cartao.id))
}

/** O invocado que nasce da pendência. */
export function invocadoDaPendencia(
  pendente: InvocacaoPendente,
  feito: { tokenId: string; personagemId: string; linhaId: string; nome: string; numeros: NumerosDoInvocado; rodada: number; vezesDoDono: number; reage: { mod: number } | undefined },
): InvocadoNaBatalha {
  const { dura } = pendente
  return {
    tokenId: feito.tokenId,
    personagemId: feito.personagemId,
    donoTokenId: pendente.donoTokenId,
    donoPersonagemId: pendente.donoPersonagemId,
    cartaoId: pendente.cartaoId,
    opcao: pendente.opcao,
    ultra: pendente.ultra,
    nome: feito.nome,
    blocos: feito.numeros.blocos,
    dano: feito.numeros.dano,
    pedidoId: pendente.id,
    linhaDoPedido: pendente.linhaId,
    linhaId: feito.linhaId,
    // L2: o que a peça v8 disse e o invocado leva para a batalha (o desvio, o "some com o dono", o Ultra que deixa os comuns).
    ...(pendente.tamanho === undefined ? {} : { tamanho: pendente.tamanho }),
    ...(feito.reage === undefined ? {} : { reage: feito.reage }),
    ...(pendente.someComODono === true ? { someComODono: true as const } : {}),
    ...(pendente.tiraComuns === false ? { tiraComuns: false as const } : {}),
    ...(pendente.comanda === 'dono' ? { comanda: 'dono' as const } : {}),
    // M3b (D4): nasce com o Golpe no 1º dano; o 1º golpe troca para o `dano` e marca `jaBateu`.
    ...(pendente.primeiroDano === undefined ? {} : { jaBateu: false }),
    // "N vezes do dono" conta da rodada em que ele entrou no mapa (o Colocar), não da do pedido.
    ...(dura === undefined ? {} : { dura: dura === 'ligada' || dura === 'forma' ? dura : { vezes: dura.vezes, desde: feito.rodada, desdeAVez: feito.vezesDoDono } }),
  }
}

/**
 * L2 (§3.2, "Saída"): o tempo do invocado acabou. "Enquanto ligada" = a técnica de onde ele veio não está mais mantida
 * no dono (parou, ou ele não pagou); "N vezes do dono" só se lê no começo da vez do dono (`naVezDoDono`): G1, as vezes
 * dele desde o Colocar (`vezesDoDono` menos `desdeAVez`, a carta extra conta) chegaram a `vezes`; o de antes, sem
 * `desdeAVez`, pela rodada (`desde + vezes`). Sem duração, nunca. `ligadosDoDono` = os cartões ligados na ficha do dono
 * (`Personagem.cartoesAtivos`; a ficha que não existe mais = nenhum).
 */
export function tempoDoInvocadoAcabou(
  invocado: Pick<InvocadoNaBatalha, 'dura' | 'cartaoId' | 'donoPersonagemId'>,
  turnos: Pick<TurnosDaCena, 'rodada' | 'combate'>,
  naVezDoDono: boolean,
  ligadosDoDono: readonly string[],
): boolean {
  const { dura } = invocado
  if (dura === undefined) return false
  if (dura === 'ligada') return !(turnos.combate?.[invocado.donoPersonagemId]?.mantidas ?? []).includes(invocado.cartaoId)
  // M3 (D4): a rede de segurança do "enquanto a forma" (quem tira na hora é o `desligarAForma`): a forma dele não está ligada.
  // Rodada 2 (motor-3): ligada = na ficha do dono; `turnos.formas` guarda só a última forma ligada (a da imagem na carta), e
  // duas formas de grupos diferentes ficam ligadas juntas.
  if (dura === 'forma') return !ligadosDoDono.includes(invocado.cartaoId)
  if (!naVezDoDono) return false
  if (dura.desdeAVez === undefined) return turnos.rodada >= dura.desde + dura.vezes
  return (turnos.combate?.[invocado.donoPersonagemId]?.vezesDoDono ?? 0) - dura.desdeAVez >= dura.vezes
}

/**
 * G1 (L2, "N vezes do dono"): a vez do dono que começa (`entra`, a carta dele ou a extra; nunca a do bando) sobe a conta
 * `vezesDoDono`, só quando ele tem invocado de "N vezes" em campo. Quem chama grava no combate da linha "Vez" (o Desfazer
 * da vez devolve). Nada a contar = os mesmos turnos.
 */
export function comAVezDoDonoContada(turnos: TurnosDaCena, entra: Pick<CartaDaOrdem, 'bando' | 'personagemId'> | null): TurnosDaCena {
  const dono = entra === null || entra.bando !== undefined ? null : entra.personagemId
  if (dono === null) return turnos
  const comTempo = (turnos.invocados ?? []).some((invocado) => invocado.donoPersonagemId === dono && invocado.dura !== undefined && invocado.dura !== 'ligada' && invocado.dura !== 'forma')
  const atual = turnos.combate?.[dono]
  if (!comTempo || atual === undefined) return turnos
  return { ...turnos, combate: { ...turnos.combate, [dono]: { ...atual, vezesDoDono: (atual.vezesDoDono ?? 0) + 1 } } }
}

/**
 * G1 (L2, "Reação" com molde): o desvio que o invocado leva ao nascer. Com `atributo` e molde, o N é o modificador do
 * atributo na ficha do molde (`modificadorDoTeste`, a regra do teste da Marca), no teto da reação; sem molde, ou sem o
 * atributo, o `mod` da peça. `undefined` = não reage.
 */
export function desvioAoNascer(reage: DesvioDoInvocado | undefined, molde: Personagem | null, sistema: SistemaDeRpg): { mod: number } | undefined {
  if (reage === undefined) return undefined
  if (reage.atributo === undefined || molde === null) return { mod: reage.mod }
  return { mod: Math.max(-MODIFICADOR_DA_REACAO_MAX, Math.min(MODIFICADOR_DA_REACAO_MAX, modificadorDoTeste(molde, sistema, reage.atributo))) }
}

// ───────────────────────────────────────────────────────────────────────────
// A carta do bando (decisão 3)
// ───────────────────────────────────────────────────────────────────────────

/** O id fixo (e o tokenId) da carta do bando de um dono. */
export function idDoBando(donoTokenId: string): string {
  return `${PREFIXO_DO_BANDO}${donoTokenId}`
}

/** Os invocados que agem na carta do bando; carta que não é de bando = nenhum. */
export function membrosDoBando(turnos: Pick<TurnosDaCena, 'invocados'>, carta: Pick<CartaDaOrdem, 'bando'>): InvocadoNaBatalha[] {
  const { bando } = carta
  if (bando === undefined) return []
  return (turnos.invocados ?? SEM_INVOCADOS).filter((invocado) => invocado.donoTokenId === bando.donoTokenId)
}

/**
 * A ordem com os bandos em dia: cada dono com invocado em campo tem UMA
 * carta de bando, logo depois das cartas dele (a original e as extras; sem
 * carta, no fim); a de dono sem invocado sai, MENOS a que está com a vez: o
 * último membro que cai na vez do próprio bando não anda a vez sem linha (o
 * Desfazer não a traria de volta); ela sai quando a vez passar
 * (`semBandosVazios`). O id é fixo, então a carta que sai e volta é a mesma.
 * `nomeDoBando` = o texto da carta ("Bando de Ryoko"). Nada a mudar = o MESMO objeto.
 */
export function comBandosEmDia(turnos: TurnosDaCena, nomeDoBando: (donoTokenId: string) => string): TurnosDaCena {
  // L6f: o erguido entra e sai do bando antes (a carta do bando dele nasce ou some logo abaixo, como a do invocado).
  let novos = comErguidosEmDia(turnos)
  const donos = [...new Set((novos.invocados ?? SEM_INVOCADOS).map((invocado) => invocado.donoTokenId))]
  for (const carta of novos.cartas) {
    if (carta.bando === undefined || donos.includes(carta.bando.donoTokenId) || carta.id === turnos.vez) continue
    novos = removerCarta(novos, carta.id)?.turnos ?? novos
  }
  for (const donoTokenId of donos) {
    const id = idDoBando(donoTokenId)
    if (novos.cartas.some((carta) => carta.id === id)) continue
    const carta: CartaDaOrdem = { id, tokenId: id, personagemId: null, nome: nomeDoBando(donoTokenId), bando: { donoTokenId } }
    let depoisDoDono = -1
    novos.cartas.forEach((candidata, indice) => {
      if (candidata.tokenId === donoTokenId) depoisDoDono = indice + 1
    })
    novos = inserirCarta(novos, carta, depoisDoDono < 0 ? undefined : depoisDoDono)
  }
  return novos
}

/**
 * L6f (LAD, o Erguer): os erguidos em dia com os selos. O selo marcado (`SeloDaBatalha.erguido`) com quem pôs na ordem =
 * as cartas próprias da ficha saem (guardadas, com o lugar) e ela entra em `invocados`, no bando de quem pôs; o selo fora
 * (ou sem a marca) = ela sai do bando e as cartas voltam ao lugar. Com uma carta dela com a vez, espera a vez passar.
 * Chamada só por `comBandosEmDia`, que cuida da carta do bando. Nada a mudar = o MESMO objeto.
 */
export function comErguidosEmDia(turnos: TurnosDaCena): TurnosDaCena {
  let novos = turnos
  for (const invocado of turnos.invocados ?? SEM_INVOCADOS) {
    const { erguido } = invocado
    if (erguido === undefined || (turnos.selos ?? []).some((selo) => selo.id === erguido.seloId && selo.erguido !== undefined)) continue
    novos = { ...novos, invocados: (novos.invocados ?? SEM_INVOCADOS).filter((candidato) => candidato.tokenId !== invocado.tokenId) }
    for (const lugar of erguido.cartas) novos = inserirCarta(novos, lugar.carta, indiceContandoSoAsDeFicha(novos.cartas, lugar.indice))
  }
  for (const selo of turnos.selos ?? []) {
    const { erguido, posPor } = selo
    if (erguido === undefined || posPor === undefined || (novos.invocados ?? SEM_INVOCADOS).some((invocado) => invocado.tokenId === selo.tokenId)) continue
    const dono = novos.cartas.find((carta) => carta.personagemId === posPor && carta.bando === undefined)
    const proprias = novos.cartas.filter((carta) => carta.tokenId === selo.tokenId && carta.bando === undefined)
    const primeira = proprias[0]
    if (dono === undefined || primeira === undefined || primeira.personagemId === null || proprias.some((carta) => carta.id === novos.vez)) continue
    const cartas: CartaNoLugar[] = proprias.map((carta) => ({ carta, indice: novos.cartas.filter((outra) => outra.bando === undefined).findIndex((outra) => outra.id === carta.id) }))
    for (const carta of proprias) novos = removerCarta(novos, carta.id)?.turnos ?? novos
    const membro: InvocadoNaBatalha = {
      tokenId: selo.tokenId,
      personagemId: primeira.personagemId,
      donoTokenId: dono.tokenId,
      donoPersonagemId: posPor,
      cartaoId: selo.cartaoId ?? '',
      opcao: '',
      ultra: false,
      nome: primeira.nome ?? '',
      blocos: erguido.blocos,
      // O dano do invocado é o da ficha temporária; o erguido joga com as técnicas da própria ficha (`membroNaVez`).
      dano: 0,
      pedidoId: '',
      linhaDoPedido: '',
      linhaId: '',
      // Quem comanda quem pôs comanda o erguido (o jogador do PJ que ergueu; o mestre, no NPC), como no "Luta por quem pôs".
      comanda: 'dono',
      erguido: { seloId: selo.id, cartas },
    }
    novos = { ...novos, invocados: [...(novos.invocados ?? SEM_INVOCADOS), membro] }
  }
  return novos
}

/** L6f: o índice em `cartas` que deixa `indice` cartas que não são de bando antes (a carta do bando nasce e some no meio). */
function indiceContandoSoAsDeFicha(cartas: readonly CartaDaOrdem[], indice: number): number {
  let deFicha = 0
  for (let posicao = 0; posicao < cartas.length; posicao++) {
    if (deFicha >= indice) return posicao
    if (cartas[posicao]?.bando === undefined) deFicha++
  }
  return cartas.length
}

/**
 * Depois de a vez andar (passar ou dar a vez): as cartas de bando sem
 * ninguém que não estão com a vez saem (a que `comBandosEmDia` guardou
 * enquanto era a vez dela), cada uma com o lugar que tinha em `antes` (a
 * ordem de antes de a vez andar), para a reversão "vez" pô-las de volta no
 * mesmo lugar. Nenhuma = os MESMOS turnos.
 */
export function semBandosVazios(turnos: TurnosDaCena, antes: readonly CartaDaOrdem[]): { turnos: TurnosDaCena; removidas: CartaNoLugar[] } {
  const donos = new Set((turnos.invocados ?? SEM_INVOCADOS).map((invocado) => invocado.donoTokenId))
  const removidas: CartaNoLugar[] = []
  let novos = turnos
  for (const carta of turnos.cartas) {
    if (carta.bando === undefined || donos.has(carta.bando.donoTokenId) || carta.id === turnos.vez) continue
    const feito = removerCarta(novos, carta.id)
    if (feito === null) continue
    novos = feito.turnos
    const indice = antes.findIndex((candidata) => candidata.id === carta.id)
    removidas.push({ carta, indice: indice < 0 ? feito.removida.indice : indice })
  }
  return { turnos: novos, removidas }
}

/** A chave do gasto de um invocado na vez do bando (`TurnosDaCena.gastos`): cada um tem a Simples e o movimento dele. */
export function chaveDoGastoDoInvocado(cartaId: string, tokenId: string): string {
  return `${cartaId}|${tokenId}`
}

/**
 * As ações de um invocado na vez do bando: 1 Simples (o golpe), 1 Movimento
 * e o limite de blocos FIXO do texto (decisão 3; conta e não trava, como o
 * "Mov 2/4" de sempre).
 */
export function acoesDoInvocado(turnos: Pick<TurnosDaCena, 'gastos'>, cartaId: string, invocado: Pick<InvocadoNaBatalha, 'tokenId' | 'blocos'>): AcoesDaVez {
  const gasto = turnos.gastos[chaveDoGastoDoInvocado(cartaId, invocado.tokenId)] ?? GASTO_ZERO
  return {
    simples: { usadas: gasto.simples, total: 1 },
    movimento: { usadas: gasto.movimento, total: 1 },
    bonus: { usadas: gasto.bonus, total: 0 },
    blocos: { andados: gasto.blocos, limite: invocado.blocos },
  }
}
