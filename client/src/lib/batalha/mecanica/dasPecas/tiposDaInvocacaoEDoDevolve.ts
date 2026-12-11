import type { Numero } from '../modelo'
import type { SoSe } from '../../requisitos/soSe'
import type { SaidaDaTecnica } from '../../combate'
import type { CategoriaDoTeste, CondicaoDaPeca, FamiliaDaPeca, ModDaForma, PecaDiminui, PecaGatilho, PecaImbuir, PecaMarca, PecaPergunta, PecaRaca, PecaSeloPelasRespostas, PecaStatus, PecaTransformacao } from './tipos'

/**
 * Os tipos das peças do Valor, da Invocação, do Devolve, do Resiste, da Ligada e do Reage como sempre,
 * mais a união `PecaDaMecanica` (parte de `pecas.ts`, que reexporta tudo).
 */


/** Kit magnético (PLANO.md D8): um valor da ficha, pelo nome que as fórmulas, o alcance e a área leem. */
export interface ValorDaPeca {
  nome: string
  n: number
}

/** Os valores da ficha ("Campo 2"): qualquer uso, uma por técnica; lidos na hora na ficha de quem usa (`valoresDaFicha`). */
export interface PecaValor {
  tipo: 'valor'
  valores: readonly ValorDaPeca[]
}

/**
 * L2 (laboratório de mecânicas §3.5, versão 8): um número da invocação. O número puro é o fixo de antes (v7); o
 * Número da v8 é a fórmula da ficha de quem invoca ("Espírito x 5") ou por carga, lido na hora do Invocar
 * (`lib/batalha/invocacao.ts`). O `{ fixo }` volta número puro na leitura: o fixo mora num lugar só.
 */
export type NumeroDaInvocacao = number | Numero

/** L2: o tamanho do token do invocado, em casas por lado (1 = 1x1, o de antes). */
export type TamanhoDoInvocado = 1 | 2 | 3
export const TAMANHOS_DO_INVOCADO: readonly TamanhoDoInvocado[] = [1, 2, 3]

/**
 * L2: a força do Ultra. Ausente = os comuns juntos + 1 (decisão 10, o de antes); `vezes` = N vezes o comum (vida,
 * dano e anda); os números próprios = vida, dano e anda do Ultra, sem conta.
 */
export type ForcaDoUltra = { vezes: number } | { vida: NumeroDaInvocacao; dano: NumeroDaInvocacao; casas: number }

/**
 * L2 (§3.1, frase 1): a ficha do invocado. `bestiario` = a de um NPC da aventura (o id dele); `copia` = a de quem
 * invoca. Com molde, a vida da peça é a vida dele e as técnicas são as do molde (`tecnicas`); a ficha que não está mais
 * na mesa nasce a criatura simples de sempre (só o Golpe).
 */
export type MoldeDoInvocado = { bestiario: string } | { copia: true }

/**
 * L2 (§3.2, "Reação"): o desvio sozinho, d20 + N. `mod` = o N da peça. G1 (sobra da L2): com `atributo` e molde, o N é o
 * modificador desse atributo na ficha do molde (metade do rank, a regra do teste da Marca: `modificadorDoTeste`), lido no
 * Colocar e congelado no invocado; sem molde (a criatura simples), vale o `mod`. Sem `atributo`, o de sempre: o `mod`.
 */
export interface DesvioDoInvocado {
  mod: number
  atributo?: string
}

/** O teto do id do atributo do desvio (os ids do sistema são curtos: "agilidade"). */
export const ATRIBUTO_DO_DESVIO_MAX = 40

/**
 * L2 (§3.1, frase 5): quanto dura. `vezes` = N vezes do dono depois da vez em que nasceu (contadas como a duração da
 * forma); `'ligada'` = enquanto a técnica "Ligar e manter" estiver ligada. Ausente = até o fim da batalha.
 * Transformações (M3, D4, mecânica 15): `'forma'` = enquanto a forma da mesma mecânica estiver ligada (somem todos quando ela acaba).
 */
export type DuracaoDoInvocado = { vezes: number } | 'ligada' | 'forma'

/** L2: teto do movimento do invocado (o `BLOCOS_DO_INVOCADO_MAX` do motor). */
export const CASAS_DO_INVOCADO_MAX = 99
/** L2: quantos nascem por uso e o teto do "N vezes o comum". */
export const POR_USO_MAX = 6
export const VEZES_DO_ULTRA_MAX = 6
/** L2: as condições "ao nascer". */
export const CONDICOES_AO_NASCER_MAX = 3
/** L2: o N do "desvia sozinho, d20 + N". */
export const MOD_DO_DESVIO_MAX = 30
/** L2: as técnicas do molde que o invocado leva ("só estas, até 3"). */
export const TECNICAS_DO_MOLDE_MAX = 3
/** L2: o N do "dura N vezes do dono" (o teto dos turnos das peças). */
export const VEZES_DO_INVOCADO_MAX = 20
/** L2: o teto do id do NPC do molde e das técnicas escolhidas (o id gravado na ficha). */
export const ID_DO_MOLDE_MAX = 120
/**
 * L2: teto da imagem própria (`data:image/...`), o mesmo da foto que sai na rede (`TOKEN_PHOTO_SEND_MAX_CHARS`,
 * lib/tokenPhoto.ts; não importado aqui porque esta pasta vai embutida no Worker).
 */
export const IMAGEM_DA_PECA_MAX = 48_000
export const IMAGEM_DA_PECA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/
/** L2: teto da fórmula de um número da invocação (o `FORMULA_MAX` de modelo.ts). */
export const FORMULA_DA_INVOCACAO_MAX = 200

/**
 * Chama uma criatura com vida, dano e limite de quantas. L2 (versão 8, toda chave nova é opcional e ausente = o de
 * antes, §3.4): a imagem e o tamanho do token, quantas nascem por uso, o desvio sozinho, as condições ao nascer, o
 * "some quando o dono cai" e a força, o nome, a imagem e o tamanho do Ultra.
 */
export interface PecaInvocacao {
  tipo: 'invocacao'
  nome: string
  vida: NumeroDaInvocacao
  dano: NumeroDaInvocacao
  /** O MOVIMENTO por vez do bando, de 0 a 99 (0 = fica parado). A v7 dizia "blocos que ocupa", e o motor sempre leu como movimento. */
  casas: number
  max: number
  /** Concentração (×); 0 = não usa. A v7 aceita até 5 e o motor lê no máximo 3 (`CARGA_MAX`). */
  concentracao: number
  ultra: boolean
  carga: number
  /** v8: a imagem do token (`data:image/...`); ausente = a do cartão. */
  imagem?: string
  /** v8: ocupa 2x2 ou 3x3; ausente = 1x1. */
  tamanho?: 2 | 3
  /** v8: quantos nascem por uso, de 2 a 6; ausente = 1. Os que passam do máximo não nascem. */
  porUso?: number
  /** v8: a carga exigida NÃO é gasta; ausente = gasta toda (o de antes). */
  gastaCarga?: false
  /** v8: desvia sozinho com d20 + N (o host rola na hora); ausente = não reage (a pílula "Não reage"). */
  reage?: DesvioDoInvocado
  /** v8: as condições que ganha ao nascer (até 3). */
  aoNascer?: readonly CondicaoDaPeca[]
  /** v8: o bando sai quando o dono cai. */
  someComODono?: true
  /** v8: a força do Ultra; ausente = os comuns juntos + 1. */
  ultraForca?: ForcaDoUltra
  /** v8: o nome do Ultra; ausente = "Ultra <nome>". */
  ultraNome?: string
  /** v8: a imagem do Ultra; ausente = a do comum. */
  ultraImagem?: string
  /** v8: o tamanho do Ultra; ausente = o do comum. */
  ultraTamanho?: TamanhoDoInvocado
  /** v8: ao entrar, o Ultra NÃO tira os comuns; ausente = tira (o de antes). */
  ultraTiraComuns?: false
  /** v8: a carga do Ultra NÃO é gasta; ausente = gasta toda (o de antes). */
  ultraGastaCarga?: false
  /** v8: a ficha do invocado (NPC do bestiário ou cópia de quem invoca); ausente = a criatura simples (só o Golpe). */
  molde?: MoldeDoInvocado
  /** v8 (só com molde): as técnicas do molde que ele leva, pelo id (até 3; vazia = nenhuma, só o Atacar); ausente = todas. */
  tecnicas?: readonly string[]
  /** v8: o jogador dono de quem invoca joga a vez do bando (na LAN); ausente = o mestre. */
  comanda?: 'dono'
  /** v8: nasce colado no dono, sem o clique do Colocar; ausente = onde o mestre clicar. */
  nasce?: 'colado'
  /** v8: N vezes do dono ou enquanto a técnica estiver ligada (só na "Ligar e manter"); ausente = até o fim. */
  dura?: DuracaoDoInvocado
  /**
   * Transformações (M3, D4, mecânica 15): só com a peça Transformação na mesma mecânica: cada ataque do dono com a forma
   * ligada chama um (até o `max`), em vez de nascer ao usar. Ausente = nasce ao usar, como antes.
   */
  porAtaque?: true
  /**
   * Transformações (M3b, D4, mecânica 15): o dano do 1º golpe de cada um (o Lobo da Caçada: a Percepção de quem invoca);
   * depois dele, o `dano`. Ausente = o `dano` desde o 1º golpe, como antes.
   */
  primeiroDano?: NumeroDaInvocacao
}

/** L3 (o Devolve combinável): de que parte sai o que volta: o golpe inteiro, o que quem reage tomou, ou o que a defesa segurou. */
export type DeOndeVolta = 'golpe' | 'tomou' | 'segurou'
export const DE_ONDE_VOLTA: readonly DeOndeVolta[] = ['golpe', 'tomou', 'segurou']
/** L3: só se a defesa anular o golpe (desviou: o d20 passou, ou a defesa "Anula"), ou só se não anular. */
export type QuandoVolta = 'desviou' | 'naoDesviou'
export const QUANDO_VOLTA: readonly QuandoVolta[] = ['desviou', 'naoDesviou']
/** L3: a parte que volta, em %. */
export const PORCENTO_DO_DEVOLVE_MAX = 100

/**
 * Na reação: devolve dano em quem bateu (o dano recebido ÷ `divide`, mais o atributo `soma`). A parte
 * que a reação segura mora em `reacao.defesa` da mecânica; com `escolha`, o jogador escolhe na hora entre
 * defender e devolver.
 *
 * L3 (o Devolve combinável, versão 10 da mecânica): com `porcento`, `de`, `quando` ou `revida`, a peça é a nova
 * (`devolveCombinavel`): volta N% do golpe inteiro, do que tomou ou do que a defesa segurou (mais a `soma`), ou "revida
 * com um golpe"; só quando o `quando` deixa; e a `escolha` vira "só defender, ou defender e devolver". Sem nenhuma das
 * quatro, a peça é a de antes e lê igual (o "Devolver" toma o golpe inteiro e devolve o que ficou ÷ `divide`).
 */
export interface PecaDevolve {
  tipo: 'devolve'
  escolha: boolean
  divide: number
  /** O atributo de quem reage somado ao que volta; '' = nada. */
  soma: string
  /** L3: volta esta parte (1 a 100%) de `de`, no lugar do ÷ `divide`; ausente = o ÷ de antes. */
  porcento?: number
  /** L3: de onde sai o que volta; ausente = o que quem reage tomou (o de antes). */
  de?: DeOndeVolta
  /** L3: ausente = sempre. */
  quando?: QuandoVolta
  /** L3: no lugar do dano, revida com um golpe (o contra-ataque de hoje: uma ação a mais na hora, e quem atacou reage). */
  revida?: true
  /**
   * L5f (DEV (a), versão 13): a parte em % volta como um golpe de quem reagiu em quem atacou, que espera a reação dele
   * (como o golpe do contra-ataque); ausente = volta direto, sem reação. Só com `porcento` e sem `revida`.
   */
  comReacao?: true
  /**
   * Migração das habilidades (P10, versão 15): o REBATE. Na saída Contra, quem reage não toma o golpe e o dano que chegou,
   * mais a `soma` (o atributo de quem reage), volta em quem atacou (a linha `rebate` da tabela à mão). `perto`: a área em
   * volta de quem reage onde o golpe Overload em QUALQUER alvo também pergunta a ele (o "sim" anula o golpe naquele alvo).
   * Não junta com as outras voltas (`porcento`, `de`, `quando`, `revida`) nem com a defesa da Reação; `escolha` e `divide`
   * não valem nele. Ausente = a peça de antes.
   */
  doQueChega?: RebateDaPeca
}

/** P10: a área do "perto" do rebate: o quadrado de lado N à frente de quem reage, ou o raio de N casas em volta. */
export type PertoDoRebate = { tipo: 'frente'; lado: number } | { tipo: 'raio'; casas: number }
/** P10: o rebate da peça Devolve; sem `perto`, só quando o golpe é em quem reage. */
export interface RebateDaPeca {
  perto?: PertoDoRebate
}
/** P10: o teto do lado (ou do raio) do "perto". */
export const PERTO_DO_REBATE_MAX = 15

/**
 * L3 (laboratório, o Devolve o golpe combinável): o que volta em quem atacou depois da defesa. `porcento` (1 a 100) de
 * `de`, ou, sem ele, `de` ÷ `divididoPor`; mais o atributo `soma` de quem reage (lido na ficha dele). Com `revida`, no
 * lugar do dano, quem reage ganha o golpe fora da vez (o contra-ataque de hoje; quem atacou reage a ele). Só quando o
 * `quando` deixa: `desviou` = a defesa anulou o golpe (o d20 passou, ou "Anula").
 */
export interface VoltaDoGolpe {
  porcento?: number
  divididoPor: number
  de: DeOndeVolta
  quando: QuandoVolta | 'sempre'
  revida: boolean
  soma?: string
  /** L5f (DEV (a)): o que volta vira um golpe em quem atacou, que reage a ele; ausente = direto, sem reação. */
  comReacao?: true
}

/** L3: o que volta em palavras, para o botão da caixa REAÇÃO e o resumo: "devolve o golpe inteiro + Força (só se desviar)". */
export function textoDaVolta(volta: VoltaDoGolpe): string {
  const quando = volta.quando === 'desviou' ? ' (só se desviar)' : volta.quando === 'naoDesviou' ? ' (só se não desviar)' : ''
  if (volta.revida) return `revida com um golpe${quando}`
  const soma = volta.soma === undefined ? '' : ` + ${volta.soma}`
  const deQue = volta.de === 'golpe' ? 'do golpe' : volta.de === 'segurou' ? 'do que segurou' : 'do que tomou'
  const reage = volta.comReacao === true ? ' (quem atacou reage)' : ''
  if (reage !== '') return `devolve ${volta.porcento === PORCENTO_DO_DEVOLVE_MAX && volta.de === 'golpe' ? 'o golpe inteiro' : `${volta.porcento ?? 0}% ${deQue}`}${soma}${reage}${quando}`
  if (volta.porcento === undefined) return `devolve ${volta.de === 'golpe' ? 'o golpe' : volta.de === 'segurou' ? 'o que segurou' : 'o que tomou'} ÷ ${volta.divididoPor}${soma}${quando}`
  if (volta.porcento === PORCENTO_DO_DEVOLVE_MAX && volta.de === 'golpe') return `devolve o golpe inteiro${soma}${quando}`
  return `devolve ${volta.porcento}% ${deQue}${soma}${quando}`
}

/** L3: a peça Devolve nova (alguma das quatro opções da versão 10); sem elas, a de antes. */
export function devolveCombinavel(peca: PecaDevolve): boolean {
  return peca.porcento !== undefined || peca.de !== undefined || peca.quando !== undefined || peca.revida === true
}

/** O acumulador da ficha (o id, ou o nome quando a peça veio do catálogo), como nos requisitos. */
export interface AcumuladorDaPeca {
  id?: string
  nome: string
}

/**
 * Kit magnético (PLANO.md D7, E3): só na passiva. Nos testes contra as categorias de `contra`, quem tem a passiva rola
 * com vantagem (`vantagem`) ou passa sem rolar (`imune`). `enquanto` = só com o acumulador da ficha no nível ou acima (a
 * Âncora Magnética: Carga 1 ou mais); `testaSempre` = até o deslocamento sem teste pede um teste a ela (o atributo
 * contra a CD fixa; passou, não é movida).
 */
export interface PecaResiste {
  tipo: 'resiste'
  contra: readonly CategoriaDoTeste[]
  como: 'vantagem' | 'imune'
  enquanto?: { acumulador: AcumuladorDaPeca; nivel: number }
  testaSempre?: { atributo: string; cd: number }
  /**
   * L4 (SOS 1, versão 10): o "Enquanto" com os estados do dono (o mesmo componente do "Só se"). O `enquanto` de antes
   * continua gravado igual e é lido como o estado "contador" deste mesmo componente (`leitura.ts`). Ausente = sempre.
   */
  soSe?: SoSe
}

/** Migração das habilidades (rodada 2, M2): o teto das opções do Ativar, do "a partir da rodada N" e do HP/SP a cada vez. */
export const OPCOES_DA_LIGADA_MAX = 3
export const RODADA_DA_LIGADA_MAX = 99
export const RECURSO_A_CADA_VEZ_MAX = 999

/** M2: uma opção do Ativar além da principal: o selo leva só os mods dela e a marca da opção (o nome é a chave do pedido). */
export interface OpcaoDaLigada {
  nome: string
  mods: readonly ModDaForma[]
}

/** M2: o que o Aplicar faz no começo de cada vez do dono, enquanto a passiva está ligada: HP e SP (negativo tira) e os mods. */
export interface ACadaVezDaLigada {
  hp: number
  sp: number
  /** Somam no MESMO selo da passiva a cada Aplicar, sem fim (Força +5, +5, +5 = +15), em vez de um selo novo por vez. */
  mods: readonly ModDaForma[]
}

/**
 * Migração das habilidades (rodada 2, M2): "Liga à mão", a passiva que o dono ATIVA (como a passiva de texto de hoje):
 * o Ativar vale em qualquer rodada, cobra o custo e conta os usos da mecânica e põe UM selo da passiva até desligar
 * (natureza passiva), no dono (alvo "si") ou no oponente escolhido. O nome e os mods do selo principal vêm do 1º selo
 * dos Efeitos (sem ele, o nome da passiva). Tudo opcional: `lembra` = o lembrete do Ativar ("a partir da rodada N" ou
 * "vida abaixo de N%"; ausente = só à mão); `aCadaVez` = o Aplicar do começo da vez; `opcoes` = as opções do Ativar.
 * Não junta com o Dispara sozinha nem com a Marca (cada uma tem o próprio Ativar). Versão 15.
 */
export interface PecaLigada {
  tipo: 'ligada'
  lembra?: { quando: 'rodada' | 'vidaAbaixo'; n: number }
  aCadaVez?: ACadaVezDaLigada
  opcoes?: readonly OpcaoDaLigada[]
}

/**
 * Migração das habilidades (rodada 2, M3): "Reage como sempre", a técnica de reação SEM defesa própria (a "Reação/Ação
 * Simples" de texto de hoje): na caixa REAÇÃO ela dá as saídas de partida de toda técnica de reação (o d20, esquivar,
 * defender, contra-atacar, tomar cheio), pagando o custo e a recarga da mecânica, e o efeito dela não roda na reação.
 * `sugerida` = a saída que já vem marcada no botão (e a que o robô usa); ausente = nenhuma marcada (quem reage escolhe).
 * Só na técnica "no lugar da reação" (ou na vez e no lugar da reação), sem a defesa montada nem o Devolve. Versão 15.
 */
export interface PecaReageComoSempre {
  tipo: 'reageComoSempre'
  sugerida?: SaidaDaTecnica
}

export type PecaDaMecanica = PecaPergunta | PecaImbuir | PecaGatilho | PecaRaca | PecaTransformacao | PecaStatus | PecaDiminui | PecaMarca | PecaInvocacao | PecaDevolve | PecaValor | PecaResiste | PecaSeloPelasRespostas | PecaLigada | PecaReageComoSempre

/** A peça de uma família. */
export type PecaDa<F extends FamiliaDaPeca> = Extract<PecaDaMecanica, { tipo: F }>
