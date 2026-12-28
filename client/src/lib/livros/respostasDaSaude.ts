import { lerInvocacao } from '../batalha/invocacao'
import { ehPerfurante, recursoDoCusto } from '../batalha/leituraDaFicha'
import { cartaoMontado } from '../batalha/mecanica/leitura'
import { lerTipo, modoDaReacao, seloDaReacao, seloSugeridoDaTecnica } from '../batalha/tiposDaHabilidade'
import { normalizar } from '../normalizar'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { ehPalavraVazia, PALAVRAS_DO_CAMPO, pedacosDoTexto, PRAZOS_QUE_NAO_SAO_A_BATALHA, sentidosDe, temRessalva, TOKEN_DO_DADO, TOKEN_DO_NUMERO, TOKEN_DO_PORCENTO, type CartaDoLote, type GrupoDaSaude, type PedacoDoTexto, type Sentido } from './gruposDaSaude'
import { CAMPO_DO_CARTAO, NOME_DA_ACAO, ROTULO_DO_CAMPO, cartaoDaFicha, lerCampo, mudarCartao, type AchadoDaSaude, type CampoDaSaude, type LeituraDoCampo } from './saude'
import { CAMPO_DA_DESCRICAO, SEPARADOR_DE_PARAGRAFO, abaTemCampo, aplicarSugestao, sugestoesPara, type MudancaDoCartao, type RegraDaSugestao } from './sugestoes'

/**
 * CORRIGIR EM LOTE, as RESPOSTAS (Saúde da ficha): o que o mestre pode dizer
 * que um grupo de cartas quer dizer, e como cada carta fica com essa resposta.
 * A resposta é um SIGNIFICADO ("dá para usar N vezes por batalha"), não um
 * texto igual para todas: cada carta continua com o número e o atributo dela.
 * Carta em que não dá para ter certeza fica de fora e diz por quê (leitura
 * errada é pior que vazia). Puro: sem store, sem disco, sem rede.
 */

type AcaoDoLote = keyof typeof NOME_DA_ACAO

export type IdDaOpcao =
  | `regra:${RegraDaSugestao}`
  | 'usos'
  | 'recarga'
  | 'semEspera'
  | 'tempoOverload'
  | `acao:${AcaoDoLote}`
  | 'acaoReacao'
  | 'acaoOverload'
  | 'custoSp'
  | 'custoHp'
  | 'custoPorTurno'
  | 'semCusto'
  | 'semDano'
  | 'aMao'
  | 'escrever'

export interface OpcaoDoLote {
  id: IdDaOpcao
  rotulo: string
  /** A opção fala de N: a tela pergunta se é o número de cada carta ou o mesmo para todas. */
  pedeNumero: boolean
  /** A que já vem marcada. No máximo uma por grupo; nenhuma = o app não tem palpite seguro. */
  recomendada: boolean
  /** Por que ela serve para este texto, em uma frase; ausente = nada no texto aponta para ela. */
  porque?: string
}

export interface RespostaDoLote {
  opcao: IdDaOpcao
  /** O mesmo N para todas; `null` = o número de cada carta. */
  valor: number | null
  /** O texto da carta que a pergunta mostra ("Escrever eu mesmo" ensina por ela). */
  modelo: string
  /** Só no "Escrever eu mesmo": como a carta modelo fica. */
  novo: string
  /** Leva a frase antiga para a Descrição quando sobra nela algo que o texto novo não diz. */
  guardarFrase: boolean
}

/** Como UMA carta fica com a resposta; `semJeito` = a frase do porquê de ela ficar de fora. */
export type ResultadoNaCarta =
  | {
      sugestao: MudancaDoCartao
      /** `null` = o campo ficou vazio, de propósito. */
      leitura: LeituraDoCampo | null
      /** O texto antigo diz algo que o novo não diz, e a Descrição ainda não o tem. */
      sobra: boolean
      /** Esta carta diz outra coisa que a da pergunta, ou a batalha passaria a fazer outra coisa com a troca: ela começa desmarcada. */
      aviso?: string
    }
  | { semJeito: string }

type Unidade = 'vez' | 'turno' | 'sp' | 'hp'
const UNIDADES: ReadonlySet<string> = new Set<Unidade>(['vez', 'turno', 'sp', 'hp'])

const SEM_NUMERO = 'Não achei o número nesta: use o mesmo para todas ou tire.'
const NAO_CASA = 'Os números desta não batem com os da carta que você escreveu.'
const NAO_SEI_QUAL = 'Não dá para saber qual número desta vai em cada lugar.'

// ───────────────────────────────────────────────────────────────────────────
// O que o texto da carta diz
// ───────────────────────────────────────────────────────────────────────────

interface NumeroDaCarta {
  texto: string
  porcento: boolean
}

/** O número colado na unidade ("35 de SP", "SP 35"); `null` = nenhum, ou dois diferentes. */
function numeroColado(pedacos: readonly PedacoDoTexto[], unidade: Unidade): NumeroDaCarta | null {
  const cheios = pedacos.filter((pedaco) => !ehPalavraVazia(pedaco.token))
  const achados = new Map<string, NumeroDaCarta>()
  cheios.forEach((pedaco, i) => {
    if (pedaco.vaga?.tipo !== 'numero') return
    const porcento = cheios[i + 1]?.token === TOKEN_DO_PORCENTO
    const depois = cheios[i + (porcento ? 2 : 1)]?.token
    const dele = depois !== undefined && UNIDADES.has(depois) ? depois : cheios[i - 1]?.token
    if (dele === unidade) achados.set(`${pedaco.vaga.texto}${porcento ? '%' : ''}`, { texto: pedaco.vaga.texto, porcento })
  })
  return achados.size === 1 ? [...achados.values()][0] : null
}

/** O número que a opção usa nesta carta: o colado na unidade dela ou, sem ele, o único do texto. */
function numeroDaCarta(pedacos: readonly PedacoDoTexto[], unidade: Unidade): NumeroDaCarta | null {
  const colado = numeroColado(pedacos, unidade)
  if (colado !== null) return colado
  const numeros = pedacos.flatMap((pedaco, i) => (pedaco.vaga?.tipo === 'numero' ? [{ texto: pedaco.vaga.texto, porcento: pedacos[i + 1]?.token === TOKEN_DO_PORCENTO }] : []))
  return numeros.length === 1 ? numeros[0] : null
}

/** O texto da carta para o indício: as palavras, quantos números e o que ele diz da regra do jogo. */
interface Fala {
  pedacos: readonly PedacoDoTexto[]
  /** As palavras com um espaço em cada ponta, para procurar expressão inteira. */
  corrida: string
  numeros: number
  sentidos: ReadonlySet<Sentido>
  /** Nega, põe condição, fala de uma parte, de um limite, do contrário de gastar...: nenhuma resposta pronta diz isso (`temRessalva`). */
  ressalva: boolean
  tem: (...tokens: string[]) => boolean
  diz: (...sentidos: Sentido[]) => boolean
  /** "10 SP por aliado": o número é por uma coisa, e não o total. */
  porCoisa: boolean
}

function falaDaCarta(texto: string, campo: CampoDaSaude, sistema: SistemaDeRpg): Fala {
  const pedacos = pedacosDoTexto(texto, campo, sistema)
  const tokens = pedacos.map((pedaco) => pedaco.token)
  const sentidos = sentidosDe(tokens, campo)
  const corrida = ` ${tokens.join(' ')} `
  return {
    pedacos,
    corrida,
    numeros: pedacos.filter((pedaco) => pedaco.vaga?.tipo === 'numero').length,
    sentidos,
    ressalva: temRessalva(sentidos),
    tem: (...procurados) => procurados.some((token) => tokens.includes(token)),
    diz: (...procurados) => procurados.some((sentido) => sentidos.has(sentido)),
    porCoisa: [...sentidos].some((sentido) => sentido.startsWith('por ')),
  }
}

/** "Grátis", "Livre", "Sem custo": só a frase curta diz isso; numa comprida a mesma palavra fala de outra coisa. */
const PALAVRAS_DA_FRASE_CURTA = 4
function dizQueNaoTem(fala: Fala, soltas: readonly string[], expressoes: readonly string[] = []): boolean {
  if (fala.numeros > 0 || fala.pedacos.length > PALAVRAS_DA_FRASE_CURTA) return false
  return fala.tem(...soltas) || expressoes.some((expressao) => fala.corrida.includes(` ${expressao} `))
}

/** Um número só e sem negação: com dois ("2 vezes a cada 3 turnos"), escolher um deles calado mudaria a regra. */
const umNumero = (fala: Fala): boolean => fala.numeros === 1 && !fala.diz('nega')

/** "2 vezes" na batalha, e não por dia, por turno ou por aliado, nem "depois de 2 vezes" ou "recarrega 2 vezes". */
function falaDeUsos(fala: Fala): boolean {
  return umNumero(fala) && numeroColado(fala.pedacos, 'vez') !== null && !fala.porCoisa && !fala.diz('espera', 'depois', 'volta', ...PRAZOS_QUE_NAO_SAO_A_BATALHA)
}

/** Com só estas palavras em volta, "3 turnos" no Tempo é a espera ("Só depois de 3 turnos"). */
const SO_O_PRAZO: ReadonlySet<string> = new Set([TOKEN_DO_NUMERO, 'turno', 'tempo', 'depois'])

/** "3 turnos" de espera, e não de duração ("dura 3 turnos", "queima o alvo 3 turnos"): o texto diz que é espera, ou não diz mais nada. */
function falaDeEspera(fala: Fala): boolean {
  if (!umNumero(fala) || numeroColado(fala.pedacos, 'turno') === null || fala.porCoisa || fala.diz('dura', 'alvo', 'aliado', 'inimigo')) return false
  return fala.diz('espera') || fala.pedacos.every(({ token }) => ehPalavraVazia(token) || SO_O_PRAZO.has(token))
}

/** Um número de um recurso só, e não por aliado, por metro... O que varia ("até 30 de SP", "10 SP a mais") é ressalva. */
const umPreco = (fala: Fala, recurso: 'sp' | 'hp'): boolean => umNumero(fala) && numeroColado(fala.pedacos, recurso) !== null && !fala.diz(recurso === 'sp' ? 'hp' : 'sp') && !fala.porCoisa
/** O preço de cada uso, e não por turno, por batalha ou enquanto dura. */
const precoDoUso = (fala: Fala, recurso: 'sp' | 'hp'): boolean => umPreco(fala, recurso) && !fala.diz('combate', 'dura', ...PRAZOS_QUE_NAO_SAO_A_BATALHA)

/** O que se cumpre para usar, e não o que se paga. */
const REQUISITO = ['seguir', 'segue', 'cumprir', 'cumpre', 'obedecer', 'respeitar', 'condicao', 'requisito', 'ritual'] as const
/**
 * "Seguir as condições do ritual": só pede que se cumpra algo, sem falar de SP,
 * de HP nem de gastar. Das outras frases sem número ("metade do SP que sobrou",
 * "O mesmo da outra técnica") o app não sabe se são preço: deixar o Custo vazio
 * faria a técnica sair de graça.
 */
const soPedeRequisito = (fala: Fala): boolean => fala.sentidos.size === 0 && fala.tem(...REQUISITO) && !fala.tem('so', ...PALAVRAS_DO_CAMPO.custo)

// ───────────────────────────────────────────────────────────────────────────
// Os significados
// ───────────────────────────────────────────────────────────────────────────

interface Significado {
  id: IdDaOpcao
  rotulo: string
  /** A opção tem N, contado nesta unidade. */
  unidade?: Unidade
  /** O campo escrito do jeito que a batalha lê; `null` = com este número ela não leria. O "à mão" não muda texto nenhum. */
  texto: (numero: NumeroDaCarta) => string | null
  /** O que o texto novo já diz com outras palavras (não é sobra). */
  dito?: readonly string[]
  indicio: (fala: Fala) => boolean
  porque: string
  aMao?: true
}

const soInteiro = (numero: NumeroDaCarta): boolean => !numero.porcento && /^[1-9]\d*$/.test(numero.texto)
const contado = (numero: NumeroDaCarta, um: string, varios: string): string | null => (soInteiro(numero) ? `${numero.texto} ${numero.texto === '1' ? um : varios}` : null)
const gasto = (numero: NumeroDaCarta, recurso: 'SP' | 'HP'): string => (numero.porcento ? `${numero.texto}% do ${recurso}` : `${numero.texto} ${recurso}`)

const ACOES = ['simples', 'completa', 'bonus', 'livre', 'movimento', 'passiva'] as const satisfies readonly AcaoDoLote[]
const TIPOS_DE_ACAO: readonly Sentido[] = [...ACOES, 'reacao', 'overload']

/** O texto fala desta ação e de nenhuma outra ("simples ou bônus" não aponta para nenhuma das duas), e não da ação de outra pessoa. */
const soDestaAcao = (acao: Sentido) => (fala: Fala) => !fala.diz('nega', 'alvo', 'aliado', 'inimigo') && TIPOS_DE_ACAO.filter((candidata) => fala.diz(candidata)).join() === acao

function significadosDe(campo: CampoDaSaude, sistema: SistemaDeRpg): Significado[] {
  const sp = recursoDoCusto(sistema, 'sp')?.nome ?? 'SP'
  const hp = recursoDoCusto(sistema, 'hp')?.nome ?? 'HP'
  switch (campo) {
    case 'tempo':
      return [
        {
          id: 'usos',
          rotulo: 'Dá para usar N vezes por batalha',
          unidade: 'vez',
          texto: (numero) => contado(numero, 'vez por batalha', 'vezes por batalha'),
          indicio: falaDeUsos,
          porque: 'O texto conta vezes.',
        },
        { id: 'recarga', rotulo: 'Depois de usar, espera N turnos', unidade: 'turno', texto: (numero) => contado(numero, 'turno', 'turnos'), indicio: falaDeEspera, porque: 'O texto conta turnos de espera.' },
        {
          id: 'semEspera',
          rotulo: 'Não tem espera: usa quando quiser',
          texto: () => '',
          dito: ['sem', 'nao', 'tem', 'nenhum', 'nenhuma', 'livre', 'sempre', 'ilimitado'],
          indicio: (fala) => dizQueNaoTem(fala, ['livre', 'sempre', 'ilimitado']),
          porque: 'O texto diz que não há espera.',
        },
        { id: 'tempoOverload', rotulo: 'É OVERLOAD', texto: () => 'OVERLOAD', indicio: (fala) => fala.diz('overload') && !fala.diz('nega', 'antes', 'depois', 'volta') && !fala.tem('cada', 'por') && fala.numeros === 0, porque: 'O texto fala em Overload.' },
      ]
    case 'acao':
      return [
        ...ACOES.map((acao): Significado => ({ id: `acao:${acao}`, rotulo: NOME_DA_ACAO[acao], texto: () => NOME_DA_ACAO[acao], indicio: soDestaAcao(acao), porque: `O texto só fala em ${NOME_DA_ACAO[acao]}.` })),
        { id: 'acaoReacao', rotulo: 'Reação', texto: () => 'Reação', indicio: soDestaAcao('reacao'), porque: 'O texto só fala em Reação.' },
        { id: 'acaoOverload', rotulo: 'OVERLOAD', texto: () => 'OVERLOAD', indicio: soDestaAcao('overload'), porque: 'O texto só fala em Overload.' },
      ]
    case 'custo':
      return [
        { id: 'custoSp', rotulo: `Gasta N de ${sp}`, unidade: 'sp', texto: (numero) => gasto(numero, 'SP'), indicio: (fala) => precoDoUso(fala, 'sp'), porque: `O texto dá um número de ${sp}.` },
        { id: 'custoHp', rotulo: `Gasta N de ${hp}`, unidade: 'hp', texto: (numero) => gasto(numero, 'HP'), indicio: (fala) => precoDoUso(fala, 'hp'), porque: `O texto dá um número de ${hp}.` },
        {
          id: 'custoPorTurno',
          rotulo: `Gasta N de ${sp} por turno`,
          unidade: 'sp',
          texto: (numero) => (numero.porcento ? null : `${gasto(numero, 'SP')} por turno`),
          dito: ['cada', 'toda', 'todo', 'todas', 'todos'],
          indicio: (fala) => umPreco(fala, 'sp') && fala.diz('todo turno'),
          porque: `O texto dá um número de ${sp} a cada turno.`,
        },
        {
          id: 'semCusto',
          rotulo: 'Não gasta nada',
          texto: () => '',
          dito: ['sem', 'nao', 'tem', 'nenhum', 'nada', 'gratis', 'gratuito', 'zero', 'livre'],
          // A negação decide só qual das duas respostas de Custo vazio aparece (`naoGasta`); marcada, só sem ela ("Grátis").
          indicio: (fala) => dizQueNaoTem(fala, ['nenhum', 'nada', 'gratis', 'gratuito', 'zero'], ['sem custo', 'nao gasta', 'nao custa', 'nao consome', 'nao tem']),
          porque: 'O texto diz que não há custo.',
        },
      ]
    case 'dano':
      return [
        {
          id: 'semDano',
          rotulo: 'Não dá dano: é suporte',
          texto: () => '-',
          dito: ['sem', 'nao', 'tem', 'nenhum', 'nada', 'zero', 'suporte'],
          indicio: (fala) => dizQueNaoTem(fala, ['suporte']),
          porque: 'O texto diz que não há dano.',
        },
        { id: 'aMao', rotulo: 'O dano é digitado na hora, à mão', texto: () => null, indicio: (fala) => fala.tem(TOKEN_DO_DADO), porque: 'O app não rola dado: na batalha você rola e digita o número.', aMao: true },
      ]
  }
}

/** As regras de `sugestoes.ts` como resposta de um grupo inteiro. O "Deixar à mão" do dado é o significado `aMao`. */
const ROTULO_DA_REGRA: Readonly<Record<Exclude<RegraDaSugestao, 'dadoAMao'>, string>> = {
  acaoSemA: 'É o tipo de ação: faltou o "A" do começo',
  ignoraEscudo: 'Ignora o escudo: vira Perfurante no Efeito',
  abreviacao: 'É uma conta: pôr o nome inteiro do atributo',
  dadoNaMedia: 'Usar a média do dado, um número fixo',
  custoComFrase: 'Não é preço em número: a frase vai para a Descrição',
}
const REGRAS_DO_LOTE = Object.keys(ROTULO_DA_REGRA) as (keyof typeof ROTULO_DA_REGRA)[]

/** O número da opção sem N ("Não gasta nada"): o texto dela não o usa. */
const SEM_N: NumeroDaCarta = { texto: '', porcento: false }

/**
 * O texto aponta mesmo para este significado: tem o indício, não tem ressalva e
 * não diz mais nada. Palavra que o app não conhece ("Gasta 10 de SP no mar")
 * pode ser justamente a condição, e aí não há palpite.
 */
function apontaPara({ indicio, texto, unidade, dito, aMao }: Significado, fala: Fala, campo: CampoDaSaude, sistema: SistemaDeRpg): boolean {
  if (fala.ressalva || !indicio(fala)) return false
  if (aMao === true) return true
  const numero = unidade === undefined ? SEM_N : numeroDaCarta(fala.pedacos, unidade)
  const novo = numero === null ? null : texto(numero)
  return novo !== null && !temSobra(fala.pedacos, novo, campo, dito ?? [], sistema)
}

/**
 * As respostas que a pergunta do grupo oferece: as regras de sugestão que
 * servem para alguma carta, os significados do campo e "Escrever eu mesmo". A
 * recomendada é a primeira que o texto aponta e que lê em todas as cartas (ou,
 * se nenhuma lê em todas, a que lê em mais). O texto que a pergunta mostra e
 * pelo menos metade das cartas têm de apontar para ela, e nenhuma pode ter
 * ressalva. Sem isso, nenhuma: palpite sem base mudaria a batalha calado.
 */
export function opcoesDoGrupo(grupo: GrupoDaSaude, sistema: SistemaDeRpg): OpcaoDoLote[] {
  const { campo, cartas } = grupo
  const porques = new Map<RegraDaSugestao, string>()
  for (const carta of cartas) for (const sugestao of sugestoesPara(campo, carta.cartao, carta.personagem, sistema)) if (!porques.has(sugestao.regra)) porques.set(sugestao.regra, sugestao.porque)
  const falas = cartas.map((carta) => falaDaCarta(carta.texto, campo, sistema))
  const daPergunta = falaDaCarta(grupo.modelo.texto, campo, sistema)
  const naMaioria = (serve: (fala: Fala) => boolean): boolean => serve(daPergunta) && falas.filter(serve).length * 2 >= falas.length
  const comRessalva = falas.some((fala) => fala.ressalva)
  // As outras regras só existem quando a batalha lê o texto inteiro depois da troca; a do Custo serve para qualquer frase, então precisa de indício.
  const regraAponta = (regra: RegraDaSugestao): boolean => !comRessalva && (regra !== 'custoComFrase' || naMaioria(soPedeRequisito))
  // Frase no Custo: ou ela diz "não custa nada", ou é uma condição que vai para a Descrição. As duas deixam o Custo vazio.
  const semPreco = porques.has('custoComFrase')
  const naoGasta = semPreco && significadosDe(campo, sistema).some((significado) => significado.id === 'semCusto' && naMaioria(significado.indicio))
  const opcoes: OpcaoDoLote[] = [
    ...REGRAS_DO_LOTE.filter((regra) => porques.has(regra) && !(regra === 'custoComFrase' && naoGasta)).map(
      (regra): OpcaoDoLote => ({ id: `regra:${regra}`, rotulo: ROTULO_DA_REGRA[regra], pedeNumero: false, recomendada: false, ...(regraAponta(regra) ? { porque: porques.get(regra) } : {}) }),
    ),
    ...significadosDe(campo, sistema)
      .filter((significado) => significado.id !== 'semCusto' || !semPreco || naoGasta)
      .map(
        (significado): OpcaoDoLote => ({
          id: significado.id,
          rotulo: significado.rotulo,
          pedeNumero: significado.unidade !== undefined,
          recomendada: false,
          ...(!comRessalva && naMaioria((fala) => apontaPara(significado, fala, campo, sistema)) ? { porque: significado.porque } : {}),
        }),
      ),
  ]
  let melhor: OpcaoDoLote | null = null
  let leEm = 0
  for (const opcao of opcoes) {
    if (opcao.porque === undefined) continue
    const quantas = cartas.filter((carta) => podeGravar(respostaNaCarta(respostaPadrao(grupo, opcao.id), carta, sistema))).length
    if (quantas > leEm) {
      melhor = opcao
      leEm = quantas
    }
  }
  if (melhor !== null) melhor.recomendada = true
  return [...opcoes, { id: 'escrever', rotulo: 'Escrever eu mesmo', pedeNumero: false, recomendada: false }]
}

/** A resposta como a tela a abre: o número de cada carta, a frase guardada, e o texto da carta modelo para mexer. */
export function respostaPadrao(grupo: GrupoDaSaude, opcao: IdDaOpcao): RespostaDoLote {
  const modelo = grupo.modelo.texto.trim()
  return { opcao, valor: null, modelo, novo: modelo, guardarFrase: true }
}

// ───────────────────────────────────────────────────────────────────────────
// "Escrever eu mesmo": ensinar por uma carta
// ───────────────────────────────────────────────────────────────────────────

/** A palavra que vem logo depois da vaga: diz de que é o número quando dois são iguais ("2 vezes a cada 2 turnos"). */
function vizinhaDaVaga(pedacos: readonly PedacoDoTexto[], posicao: number): string | undefined {
  return pedacos.slice(posicao + 1).find((pedaco) => !ehPalavraVazia(pedaco.token))?.token
}

/**
 * O texto novo do modelo, passado para outra carta: cada número, atributo ou
 * dado que veio do modelo vira o do mesmo lugar nela; o que o mestre
 * acrescentou fica igual em todas. Na dúvida, não passa: nunca chuta.
 */
export function transpor(modelo: string, novo: string, textoDaCarta: string, campo: CampoDaSaude, sistema: SistemaDeRpg): { texto: string } | { semJeito: string } {
  const escrito = novo.trim()
  if (normalizar(textoDaCarta) === normalizar(modelo)) return { texto: escrito }
  const comVaga = (texto: string) => pedacosDoTexto(texto, campo, sistema)
  const doModelo = comVaga(modelo)
  const vagas = doModelo.flatMap((pedaco, posicao) => (pedaco.vaga === undefined ? [] : [{ ...pedaco.vaga, vizinha: vizinhaDaVaga(doModelo, posicao) }]))
  const daCarta = comVaga(textoDaCarta).flatMap((pedaco) => (pedaco.vaga === undefined ? [] : [pedaco.vaga]))
  if (daCarta.length !== vagas.length || vagas.some((vaga, i) => vaga.tipo !== daCarta[i].tipo)) return { semJeito: NAO_CASA }

  const doNovo = comVaga(escrito)
  const usadas = new Set<number>()
  const trocas: { inicio: number; fim: number; texto: string }[] = []
  let acrescentou = false
  for (const [posicao, { vaga, inicio, fim }] of doNovo.entries()) {
    if (vaga === undefined) continue
    let iguais = vagas.flatMap((candidata, i) => (candidata.tipo === vaga.tipo && candidata.texto === vaga.texto ? [i] : []))
    if (iguais.length === 0) {
      acrescentou = true
      continue
    }
    if (new Set(iguais.map((i) => daCarta[i].texto)).size > 1) {
      const vizinha = vizinhaDaVaga(doNovo, posicao)
      iguais = iguais.filter((i) => vagas[i].vizinha === vizinha)
      if (iguais.length !== 1) return { semJeito: NAO_SEI_QUAL }
    }
    iguais.forEach((i) => usadas.add(i))
    const { texto } = daCarta[iguais[0]]
    if (texto !== vaga.texto) trocas.push({ inicio, fim, texto })
  }
  // Um número novo no lugar de um que sumiu ("2d6" virou "7") pode ser conta feita de cabeça: na outra carta ela daria outro número.
  if (acrescentou && vagas.some((vaga, i) => !usadas.has(i) && vaga.texto !== daCarta[i].texto)) return { semJeito: NAO_SEI_QUAL }
  return { texto: trocas.reduceRight((texto, troca) => texto.slice(0, troca.inicio) + troca.texto + texto.slice(troca.fim), escrito) }
}

// ───────────────────────────────────────────────────────────────────────────
// A resposta em uma carta
// ───────────────────────────────────────────────────────────────────────────

/** O pedaço como se procura no texto novo: o número, o atributo ou o dado de verdade, ou a palavra. */
const conteudo = (pedaco: PedacoDoTexto): string => (pedaco.vaga === undefined ? pedaco.token : normalizar(pedaco.vaga.texto))

/** Fica algo do texto antigo que o novo não diz? */
function temSobra(antigo: readonly PedacoDoTexto[], novo: string, campo: CampoDaSaude, dito: readonly string[], sistema: SistemaDeRpg): boolean {
  const noNovo = new Set(pedacosDoTexto(novo, campo, sistema).map(conteudo))
  return antigo.some((pedaco) => !ehPalavraVazia(pedaco.token) && !noNovo.has(conteudo(pedaco)) && !PALAVRAS_DO_CAMPO[campo].includes(pedaco.token) && !dito.includes(pedaco.token))
}

/** A Descrição com a frase antiga no fim ("Tempo: Só depois de um descanso longo"). */
function descricaoComAFrase(cartao: CartaoDaFicha, campo: CampoDaSaude, texto: string): string {
  const descricao = (cartao.campos[CAMPO_DA_DESCRICAO] ?? '').trimEnd()
  const frase = `${ROTULO_DO_CAMPO[campo]}: ${texto.trim()}`
  return descricao.length === 0 ? frase : `${descricao}${SEPARADOR_DE_PARAGRAFO}${frase}`
}

const comCampos = (cartao: CartaoDaFicha, campos: Readonly<Record<string, string>>): CartaoDaFicha => ({ ...cartao, campos: { ...cartao.campos, ...campos } })

/** O que a batalha tira da invocação, sem o texto que ela só mostra. */
function invocacaoLida(cartao: CartaoDaFicha): string {
  return JSON.stringify(lerInvocacao(cartao)?.opcoes.map(({ texto: _texto, ...lido }) => lido) ?? null)
}

/**
 * A batalha também lê a Descrição (o selo de "por 2 turnos", o que a reação
 * faz, a invocação): a frase antiga guardada lá pode mudar o golpe. E o texto
 * que sai do campo pode ser o que fazia dele Perfurante. `undefined` = nada muda.
 */
function avisoDaBatalha(antes: CartaoDaFicha, depois: CartaoDaFicha, sistema: SistemaDeRpg): string | undefined {
  if (ehPerfurante(antes) && !ehPerfurante(depois)) return 'A batalha deixaria de ler este golpe como Perfurante.'
  const daFicha = antes.campos[CAMPO_DA_DESCRICAO] ?? ''
  if ((depois.campos[CAMPO_DA_DESCRICAO] ?? '') === daFicha) return undefined
  const semAFrase = comCampos(depois, { [CAMPO_DA_DESCRICAO]: daFicha })
  const selo = seloSugeridoDaTecnica(depois, sistema)
  if (JSON.stringify(selo) !== JSON.stringify(seloSugeridoDaTecnica(semAFrase, sistema))) {
    return `Com a frase na Descrição, a batalha passaria a sugerir ${selo === null ? 'outro selo' : `o selo ${selo.nome}${selo.turnos === null ? '' : ` ${selo.turnos}`}`}.`
  }
  const { tipo, tambemReacao } = lerTipo(depois)
  if ((tipo === 'reacao' || tambemReacao) && (modoDaReacao(depois) !== modoDaReacao(semAFrase) || JSON.stringify(seloDaReacao(depois)) !== JSON.stringify(seloDaReacao(semAFrase)))) {
    return 'Com a frase na Descrição, a batalha leria esta reação de outro jeito.'
  }
  return invocacaoLida(depois) === invocacaoLida(semAFrase) ? undefined : 'Com a frase na Descrição, a batalha leria esta invocação de outro jeito.'
}

/** O que cada sentido é na tela ("Esta fala de HP, não de SP."); os outros só têm a frase geral. */
const NOME_DO_SENTIDO: ReadonlyMap<Sentido, string> = new Map<Sentido, string>([
  ['sp', 'SP'],
  ['hp', 'HP'],
  ['turno', 'turno'],
  ['combate', 'batalha'],
  ['dia', 'dia'],
  ['noite', 'noite'],
  ['sessao', 'sessão'],
  ['cena', 'cena'],
  ['hora', 'hora'],
  ['minuto', 'minuto'],
  ['semana', 'semana'],
  ['mes', 'mês'],
  ['espera', 'espera'],
  ['dura', 'duração'],
  ['condicao', 'condição'],
  ['opcional', 'escolha'],
  ['fracao', 'uma parte'],
  ['depende', 'algo que varia'],
  ['devolve', 'devolver'],
  ['recupera', 'recuperar'],
  ['ganha', 'ganhar'],
  ['rouba', 'roubar'],
  ['perde', 'perder'],
  ['aumenta', 'aumentar'],
  ['reduz', 'reduzir'],
  ['alvo', 'alvo'],
  ['aliado', 'aliado'],
  ['inimigo', 'inimigo'],
  ['reacao', 'Reação'],
  ['overload', 'OVERLOAD'],
  ['transformacao', 'Transformação'],
  ...ACOES.map((acao): [Sentido, string] => [acao, NOME_DA_ACAO[acao]]),
])

/** O contrário de gastar: a carta que diz isto não fala "também" disto, fala de outra coisa. */
const CONTRARIOS_DE_GASTAR: ReadonlySet<Sentido> = new Set<Sentido>(['devolve', 'recupera', 'ganha', 'rouba', 'reduz'])

/**
 * O mestre responde pelo texto que a pergunta mostra; a carta cujo próprio
 * texto diz outra coisa ele confere antes de ela entrar. Vale para qualquer
 * resposta, com ou sem indício na pergunta. `undefined` = diz o mesmo, ou ela
 * mesma aponta para a resposta. `significado` ausente = "Escrever eu mesmo".
 */
function avisoDeOutroSentido({ modelo, valor }: RespostaDoLote, significado: Significado | undefined, { campo, texto }: Pick<CartaDoLote, 'campo' | 'texto'>, sistema: SistemaDeRpg): string | undefined {
  if (texto.trim() === modelo) return undefined
  const dela = falaDaCarta(texto, campo, sistema)
  if (significado !== undefined && apontaPara(significado, dela, campo, sistema)) return undefined
  const daPergunta = falaDaCarta(modelo, campo, sistema)
  const soDela = [...dela.sentidos].filter((sentido) => !daPergunta.sentidos.has(sentido))
  const soDaPergunta = [...daPergunta.sentidos].filter((sentido) => !dela.sentidos.has(sentido))
  if (soDela.length + soDaPergunta.length === 0) {
    // "O mesmo para todas": se só faltava o número, o mestre acabou de dar.
    if (valor !== null || significado === undefined || !apontaPara(significado, daPergunta, campo, sistema)) return undefined
  }
  const nomes = (sentidos: readonly Sentido[]): string => sentidos.flatMap((sentido) => NOME_DO_SENTIDO.get(sentido) ?? []).join(' e ')
  const [fala, naoFala] = [nomes(soDela), nomes(soDaPergunta)]
  if (soDela.includes('nega')) return 'Esta tem um "não" que a da pergunta não tem.'
  if (fala !== '' && naoFala !== '') return `Esta fala de ${fala}, não de ${naoFala}.`
  if (soDela.some((sentido) => CONTRARIOS_DE_GASTAR.has(sentido))) return `Esta fala de ${fala}, e a da pergunta não.`
  if (fala !== '') return `Esta também fala de ${fala}.`
  return naoFala === '' ? 'Esta não diz o mesmo que a da pergunta.' : `Esta não fala de ${naoFala}.`
}

/** O texto novo do campo, ou o porquê de não haver um; `dito` = as palavras que ele já diz de outro jeito. */
function textoNovo(resposta: RespostaDoLote, carta: Pick<CartaDoLote, 'campo' | 'texto'>, sistema: SistemaDeRpg): { texto: string; dito: readonly string[]; aviso?: string } | { semJeito: string } {
  if (resposta.opcao === 'escrever') {
    const feito = transpor(resposta.modelo, resposta.novo, carta.texto, carta.campo, sistema)
    return 'semJeito' in feito ? feito : { texto: feito.texto, dito: [], aviso: avisoDeOutroSentido(resposta, undefined, carta, sistema) }
  }
  const significado = significadosDe(carta.campo, sistema).find((candidato) => candidato.id === resposta.opcao)
  if (significado === undefined) return { semJeito: 'Esta resposta não serve para este campo.' }
  const numero = significado.unidade === undefined ? SEM_N : resposta.valor === null ? numeroDaCarta(pedacosDoTexto(carta.texto, carta.campo, sistema), significado.unidade) : { texto: String(resposta.valor), porcento: false }
  const texto = numero === null ? null : significado.texto(numero)
  return texto === null ? { semJeito: SEM_NUMERO } : { texto, dito: significado.dito ?? [], aviso: avisoDeOutroSentido(resposta, significado, carta, sistema) }
}

/** Como a carta fica com a resposta. A mudança sai do cartão DELA, como está agora. */
export function respostaNaCarta(resposta: RespostaDoLote, carta: Pick<CartaDoLote, 'campo' | 'texto' | 'cartao' | 'personagem'>, sistema: SistemaDeRpg): ResultadoNaCarta {
  const { campo, cartao, personagem } = carta
  const campoId = CAMPO_DO_CARTAO[campo]
  const lerDepois = (sugestao: MudancaDoCartao): { depois: CartaoDaFicha; leitura: LeituraDoCampo | null } => {
    const trocado = comCampos(cartao, sugestao.campos)
    const depois = sugestao.aMao === true ? { ...trocado, aMao: true as const } : trocado
    return { depois, leitura: lerCampo(campo, depois.campos[campoId] ?? '', depois, personagem, sistema) }
  }

  if (resposta.opcao === 'aMao') {
    const sugestao: MudancaDoCartao = { campos: {}, aMao: true }
    return { sugestao, leitura: lerDepois(sugestao).leitura, sobra: false }
  }
  if (resposta.opcao.startsWith('regra:')) {
    const daRegra = sugestoesPara(campo, cartao, personagem, sistema).find(({ regra }) => `regra:${regra}` === resposta.opcao)
    if (daRegra === undefined) return { semJeito: 'Esta resposta não serve para o texto desta.' }
    const { depois, leitura } = lerDepois(daRegra)
    const aviso = avisoDaBatalha(cartao, depois, sistema)
    return { sugestao: { campos: daRegra.campos }, leitura, sobra: false, ...(aviso === undefined ? {} : { aviso }) }
  }

  const feito = textoNovo(resposta, carta, sistema)
  if ('semJeito' in feito) return feito
  const jaNaDescricao = normalizar(cartao.campos[CAMPO_DA_DESCRICAO] ?? '').includes(normalizar(carta.texto))
  // A que diz outra coisa guarda sempre a frase dela: "8 de SP" virando "8 SP por turno" não deixa palavra de sobra, mas muda a regra.
  const sobra = !jaNaDescricao && abaTemCampo(sistema, CAMPO_DA_DESCRICAO) && (feito.aviso !== undefined || temSobra(pedacosDoTexto(carta.texto, campo, sistema), feito.texto, campo, feito.dito, sistema))
  const sugestao: MudancaDoCartao = { campos: { [campoId]: feito.texto, ...(sobra && resposta.guardarFrase ? { [CAMPO_DA_DESCRICAO]: descricaoComAFrase(cartao, campo, carta.texto) } : {}) } }
  const { depois, leitura } = lerDepois(sugestao)
  const avisos = [feito.aviso, avisoDaBatalha(cartao, depois, sistema)].filter((aviso) => aviso !== undefined)
  return { sugestao, leitura, sobra, ...(avisos.length === 0 ? {} : { aviso: avisos.join(' ') }) }
}

/** Só se grava o que a batalha passa a ler (ou o campo deixado vazio, ou à mão, de propósito). */
export function podeGravar(resultado: ResultadoNaCarta): resultado is Extract<ResultadoNaCarta, { sugestao: MudancaDoCartao }> {
  return !('semJeito' in resultado) && resultado.leitura?.estado !== 'naoLe'
}

// ───────────────────────────────────────────────────────────────────────────
// Gravar e desfazer (puro: quem põe no disco é stores/correcaoEmLote.ts)
// ───────────────────────────────────────────────────────────────────────────

/** Uma carta marcada, como a tela a mostrou: o texto é a prova de que ela não mudou no meio. */
export type AlvoDoLote = Pick<AchadoDaSaude, 'personagemId' | 'cartaoId' | 'campo' | 'texto'>

/** O que uma carta tinha e o que o lote escreveu nela: o Desfazer só mexe no que ainda está como o lote deixou. */
export interface AntesDaCarta {
  personagemId: string
  cartaoId: string
  /** `undefined` = a carta não tinha o campo. */
  campos: Readonly<Record<string, string | undefined>>
  escrito: Readonly<Record<string, string>>
  /** O lote ligou o "À mão". */
  aMao: boolean
}

/**
 * A resposta posta nas cartas. Cada uma é conferida de novo na lista recebida:
 * se o texto do campo mudou depois que a tela o mostrou, ou se a batalha não
 * leria o novo, ela fica como está.
 */
export function aplicarResposta(personagens: readonly Personagem[], sistema: SistemaDeRpg, cartas: readonly AlvoDoLote[], resposta: RespostaDoLote): { personagens: Personagem[]; antes: AntesDaCarta[] } {
  const porFicha = new Map<string, AlvoDoLote[]>()
  for (const alvo of cartas) porFicha.set(alvo.personagemId, [...(porFicha.get(alvo.personagemId) ?? []), alvo])
  const antes: AntesDaCarta[] = []
  const novos = personagens.map((personagem) =>
    (porFicha.get(personagem.id) ?? []).reduce((ficha, { cartaoId, campo, texto }) => {
      const cartao = cartaoDaFicha(ficha, cartaoId)
      if (cartao === undefined || cartaoMontado(cartao) || (cartao.campos[CAMPO_DO_CARTAO[campo]] ?? '') !== texto) return ficha
      const resultado = respostaNaCarta(resposta, { campo, texto, cartao, personagem: ficha }, sistema)
      if (!podeGravar(resultado)) return ficha
      const { campos, aMao } = resultado.sugestao
      antes.push({ personagemId: ficha.id, cartaoId, campos: Object.fromEntries(Object.keys(campos).map((id) => [id, cartao.campos[id]])), escrito: campos, aMao: aMao === true && cartao.aMao !== true })
      return aplicarSugestao(ficha, cartaoId, resultado.sugestao)
    }, personagem),
  )
  return { personagens: novos, antes }
}

/** O cartão com o que o lote escreveu devolvido ao que era; o MESMO cartão quando não sobrou nada do lote nele. */
function cartaoDeAntes(cartao: CartaoDaFicha, { campos: deAntes, escrito, aMao }: AntesDaCarta): CartaoDaFicha {
  const voltam = Object.keys(escrito).filter((id) => cartao.campos[id] === escrito[id])
  const tirarAMao = aMao && cartao.aMao === true
  if (voltam.length === 0 && !tirarAMao) return cartao
  const campos = { ...cartao.campos }
  for (const id of voltam) {
    const valor = deAntes[id]
    if (valor === undefined) delete campos[id]
    else campos[id] = valor
  }
  if (!tirarAMao) return { ...cartao, campos }
  const { aMao: _marca, ...semMarca } = cartao
  return { ...semMarca, campos }
}

/** O Desfazer do lote. O campo que o mestre mudou depois fica com o texto dele. */
export function desfazerResposta(personagens: readonly Personagem[], antes: readonly AntesDaCarta[]): { personagens: Personagem[]; voltaram: number } {
  let voltaram = 0
  const novos = personagens.map((personagem) =>
    antes
      .filter((deAntes) => deAntes.personagemId === personagem.id)
      .reduce((ficha, deAntes) => {
        const nova = mudarCartao(ficha, deAntes.cartaoId, (cartao) => cartaoDeAntes(cartao, deAntes))
        if (nova !== ficha) voltaram += 1
        return nova
      }, personagem),
  )
  return { personagens: novos, voltaram }
}
