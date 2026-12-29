import { compararTitulos, ordemDe } from './enciclopedia'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, contemPublico, paraDe, paraNormal, quemTemOCartao, soNoBoneco, soNomeERetrato, type ParaQuem } from './revelado'
import { ARQUIVO_DO_TEMPO, LIGA_CENA, LIGA_FICHA, PECAS_DO_TEXTO } from './tipos'
import type { Acontecimento, AlvoDaRevelacao, DadosDaSessao, Evento, Forma, LigaCena, LigaFicha, ParaRevelar, Revelacao, Tempo, TextoRico, Verbete } from './tipos'

/**
 * AS SESSÕES (plano §1, F4), sem tela: a ordem, o "Revelar hoje", o "O que
 * aconteceu" que vira evento da linha do tempo e os links do roteiro para a
 * mesa (cena, pino e ficha). Funções puras: a tela e o Livro do mestre usam as
 * mesmas.
 */

// ─── Ordem ───────────────────────────────────────────────────────────────────

const SEM_DADOS: DadosDaSessao = Object.freeze({ revelarHoje: [], aconteceu: [] }) as DadosDaSessao

export function dadosDaSessao(sessao: Verbete): DadosDaSessao {
  return sessao.sessao ?? SEM_DADOS
}

/**
 * A régua das sessões: a ordem gravada (a sessão nova grava a hora em que
 * nasceu, `ordemDaProximaSessao`), senão a data de criação que veio do Grimório
 * (`extras.criadoEm`), em ms. Nunca o nome: renomear não muda a ordem.
 */
export function ordemDaSessao(sessao: Verbete): number | undefined {
  const gravada = ordemDe(sessao)
  if (gravada !== undefined) return gravada
  const criadoEm = sessao.extras?.criadoEm
  const ms = typeof criadoEm === 'number' ? criadoEm : typeof criadoEm === 'string' ? Date.parse(criadoEm) : Number.NaN
  return Number.isFinite(ms) ? ms : undefined
}

/**
 * As sessões da primeira à última, pela régua de `ordemDaSessao`. As que não
 * têm nenhuma das duas vêm antes, pelo nome ("Sessão 2" antes de "Sessão 10"):
 * são as mais antigas (do Grimório sem data, ou de antes da régua), e a sessão
 * nova, que sempre tem, fica no fim. `campanhaId` nulo = de todas.
 */
export function sessoesEmOrdem(verbetes: Iterable<Verbete>, campanhaId: string | null): Verbete[] {
  const sessoes: Verbete[] = []
  for (const verbete of verbetes) if (verbete.tipo === 'sessao' && (campanhaId === null || verbete.campanhas.includes(campanhaId))) sessoes.push(verbete)
  return sessoes.sort((a, b) => (ordemDaSessao(a) ?? -Infinity) - (ordemDaSessao(b) ?? -Infinity) || compararTitulos(a.titulo, b.titulo))
}

/** A ordem da sessão nova: a hora de agora, e sempre depois de todas as sessões que já existem, de qualquer campanha. */
export function ordemDaProximaSessao(verbetes: Iterable<Verbete>, agora: number): number {
  let maior = -Infinity
  for (const verbete of verbetes) {
    if (verbete.tipo !== 'sessao') continue
    const ordem = ordemDaSessao(verbete)
    if (ordem !== undefined && ordem > maior) maior = ordem
  }
  return Math.max(agora, maior + 1)
}

/**
 * As réguas de uma lista já em ordem, crescentes e sem repetir: a que falta
 * (sessão do Grimório sem data, sempre no começo) nasce logo antes da primeira
 * que existe; a repetida anda 1 ms para frente. A ordem que se vê não muda.
 */
function reguasCrescentes(valores: readonly (number | undefined)[]): number[] {
  const primeira = valores.findIndex((valor) => valor !== undefined)
  const inicio = primeira === -1 ? 1 : (valores[primeira] ?? 0) - primeira
  const reguas: number[] = []
  for (const [indice, valor] of valores.entries()) {
    const anterior = reguas[indice - 1]
    const candidata = valor ?? (anterior === undefined ? inicio : anterior + 1)
    reguas.push(anterior === undefined ? candidata : Math.max(candidata, anterior + 1))
  }
  return reguas
}

/**
 * O mestre leva a sessão da posição `de` para `para` na lista que vê (pedido de
 * 16/11: "quero poder organizar eu mesmo"). As sessões da lista trocam de lugar
 * entre si usando as réguas que já tinham: com o filtro numa campanha, as de
 * outra não mudam de posição em relação a elas, e a última da lista continua
 * sendo a "Mais recente". Devolve só as que precisam gravar `extras.ordem`.
 */
export function ordensAoMover(sessoes: readonly Verbete[], de: number, para: number): Map<string, number> {
  const novas = new Map<string, number>()
  const levada = sessoes[de]
  if (levada === undefined || para < 0 || para >= sessoes.length || de === para) return novas
  const reguas = reguasCrescentes(sessoes.map(ordemDaSessao))
  const movidas = sessoes.filter((_, indice) => indice !== de)
  movidas.splice(para, 0, levada)
  for (const [indice, sessao] of movidas.entries()) {
    const regua = reguas[indice]
    if (regua !== undefined && ordemDe(sessao) !== regua) novas.set(sessao.id, regua)
  }
  return novas
}

/** A sessão com a ordem gravada em `extras.ordem` (o resto dos extras fica como estava). */
export function comOrdem(sessao: Verbete, ordem: number): Verbete {
  return ordemDe(sessao) === ordem ? sessao : { ...sessao, extras: { ...sessao.extras, ordem } }
}

/** "Sessão 4" quando já há 3: o nome da próxima. */
export function nomeDaProximaSessao(sessoes: readonly Verbete[]): string {
  return `Sessão ${sessoes.length + 1}`
}

/** As páginas de dentro da sessão, na ordem (o roteiro que veio do Grimório mora nelas). */
export function paginasDaSessao(sessao: Verbete, verbetes: ReadonlyMap<string, Verbete>): Verbete[] {
  const paginas: Verbete[] = []
  for (const verbete of verbetes.values()) if (verbete.paiId === sessao.id && verbete.tipo === 'pagina') paginas.push(verbete)
  return paginas.sort((a, b) => (ordemDe(a) ?? Infinity) - (ordemDe(b) ?? Infinity) || compararTitulos(a.titulo, b.titulo))
}

// ─── Revelar hoje ────────────────────────────────────────────────────────────

/** A forma que o Revelar usa: a escolhida no item, senão a ativa. */
export function formaParaRevelar(verbete: Verbete, item: Pick<ParaRevelar, 'formaId'>): Forma | undefined {
  return verbete.formas.find((forma) => forma.id === item.formaId) ?? verbete.formas.find((forma) => forma.id === verbete.formaAtivaId) ?? verbete.formas[0]
}

/** O que o Revelar de um item muda de uma vez: o verbete, a forma e as seções comuns dela. Seção de segredo nunca. */
export function alvosParaRevelar(verbete: Verbete, item: Pick<ParaRevelar, 'formaId'>): AlvoDaRevelacao[] {
  const forma = formaParaRevelar(verbete, item)
  const alvos = [alvoDoVerbete(verbete.id)]
  if (forma === undefined) return alvos
  alvos.push(alvoDaForma(verbete.id, forma.id))
  for (const secao of forma.secoes) if (!secao.segredo) alvos.push(alvoDaSecao(verbete.id, forma.id, secao.id))
  return alvos
}

export type SituacaoDoItem =
  /** O verbete está oculto: nada do item chega ao jogador. `noBoneco`: só o nome, que ele já lê no boneco do mapa (`semCartao`). */
  | { readonly t: 'oculto'; readonly noBoneco?: true }
  /** O verbete e tudo o que o item revela, para o público do item. */
  | { readonly t: 'revelado'; readonly para: ParaQuem }
  /** O verbete foi revelado ao público do item, mas a forma ou alguma seção comum ainda não, ou a forma foi só com o nome e o retrato: `faltam` (o "Revelar o resto"). */
  | { readonly t: 'parte'; readonly para: ParaQuem; readonly faltam: readonly AlvoDaRevelacao[] }
  /**
   * Já chega a alguém, mas não ao público do item: o verbete ou uma parte foi
   * revelado a outros jogadores (no próprio verbete, F2c). `para` é o público
   * de tudo o que foi revelado, ou `null` quando cada parte está com um.
   * `estreita`: dar ao item o público dele tira o acesso de quem vê hoje.
   */
  | { readonly t: 'outro'; readonly para: ParaQuem | null; readonly emParte: boolean; readonly estreita: boolean }

function mesmoPublico(a: ParaQuem, b: ParaQuem): boolean {
  return JSON.stringify(paraNormal(a)) === JSON.stringify(paraNormal(b))
}

/**
 * Onde o item está, comparando o público de cada parte com o do item: só os
 * dois "Mostrar" e o "Revelar o resto" seguem sem perguntar, porque não mudam o
 * público de nada que já foi revelado. Público diferente vira `outro`, com
 * botão próprio na tela.
 */
export function situacaoDoItem(verbete: Verbete, item: Pick<ParaRevelar, 'formaId' | 'para'>, porAlvo: ReadonlyMap<string, Revelacao>): SituacaoDoItem {
  const alvos = alvosParaRevelar(verbete, item)
  const doVerbete = quemTemOCartao(porAlvo, verbete)
  if (doVerbete === null) return soNoBoneco(porAlvo, verbete.id) ? { t: 'oculto', noBoneco: true } : { t: 'oculto' }
  const publicos = alvos.map((alvo) => (alvo.tipo === 'verbete' ? doVerbete : paraDe(porAlvo, alvo)))
  const revelados = publicos.filter((para): para is ParaQuem => para !== null)
  const faltam = alvos.filter((alvo, indice) => publicos[indice] === null || soNomeERetrato(porAlvo, alvo))
  const doItem = paraNormal(item.para)
  if (doItem !== null && revelados.every((para) => mesmoPublico(para, doItem))) return faltam.length === 0 ? { t: 'revelado', para: doVerbete } : { t: 'parte', para: doVerbete, faltam }
  return {
    t: 'outro',
    para: revelados.every((para) => mesmoPublico(para, doVerbete)) ? doVerbete : null,
    emParte: faltam.length > 0,
    estreita: doItem !== null && revelados.some((para) => !contemPublico(doItem, para)),
  }
}

/** Põe um verbete no fim da lista (ele já estando, nada muda). */
export function comParaRevelar(dados: DadosDaSessao, verbeteId: string): DadosDaSessao {
  if (dados.revelarHoje.some((item) => item.verbeteId === verbeteId)) return dados
  return { ...dados, revelarHoje: [...dados.revelarHoje, { verbeteId, para: 'todos' }] }
}

// ─── O que aconteceu ─────────────────────────────────────────────────────────

/**
 * O evento que a linha "O que aconteceu" vira, com o mesmo id dela. Ele nasce
 * sem data (era vazia, ano 0), com o nome da sessão no rótulo, e na campanha
 * da sessão: espera na bandeja da linha do tempo dessa campanha (E3c) até o
 * mestre dar a data.
 */
export function eventoDoAcontecimento(acontecimento: Acontecimento, sessao: Verbete): Evento {
  const campanhaId = sessao.campanhas[0]
  return {
    id: acontecimento.id,
    titulo: acontecimento.texto.trim(),
    quando: { era: '', ano: 0, rotulo: sessao.titulo.trim() || 'Sessão sem nome' },
    verbetes: [],
    resumo: '',
    segredo: false,
    sessaoId: sessao.id,
    ...(campanhaId === undefined ? {} : { campanhaId }),
  }
}

export function tempoVazio(): Tempo {
  return { formato: ARQUIVO_DO_TEMPO.formato, eras: [], faixas: [], eventos: [] }
}

/** O tempo com o evento (o de mesmo id é trocado, no mesmo lugar). */
export function comEvento(tempo: Tempo, evento: Evento): Tempo {
  const existe = tempo.eventos.some((outro) => outro.id === evento.id)
  return { ...tempo, eventos: existe ? tempo.eventos.map((outro) => (outro.id === evento.id ? evento : outro)) : [...tempo.eventos, evento] }
}

export function semEvento(tempo: Tempo, eventoId: string): Tempo {
  return tempo.eventos.some((evento) => evento.id === eventoId) ? { ...tempo, eventos: tempo.eventos.filter((evento) => evento.id !== eventoId) } : tempo
}

// ─── Links para a mesa ───────────────────────────────────────────────────────

/**
 * Para onde aponta um link do roteiro (o nó `ligacaoMesa`): a cena ou o pino de
 * um mapa (`sceneId` vazio = mapa sem cenas), ou a ficha de uma pasta. Sempre
 * por id: o que sumiu aparece como "não existe mais", nunca como erro.
 */
export type AlvoNaMesa = ({ readonly tipo: 'cena' } & LigaCena) | ({ readonly tipo: 'ficha' } & LigaFicha)

/** Lê o `attrs.alvo` de um nó; o que não é cena nem ficha vira `null`. */
export function alvoDaMesa(bruto: unknown): AlvoNaMesa | null {
  const cena = LIGA_CENA.ler(bruto, 'alvo')
  if (cena.ok) {
    const { chave, sceneId, pinoId } = cena.valor
    return pinoId === undefined || pinoId === '' ? { tipo: 'cena', chave, sceneId } : { tipo: 'cena', chave, sceneId, pinoId }
  }
  const ficha = LIGA_FICHA.ler(bruto, 'alvo')
  return ficha.ok ? { tipo: 'ficha', pastaId: ficha.valor.pastaId, personagemId: ficha.valor.personagemId } : null
}

/** O que vai para `attrs.alvo`: só os campos da cena ou da ficha. */
export function alvoParaGravar(alvo: AlvoNaMesa): LigaCena | LigaFicha {
  if (alvo.tipo === 'ficha') return { pastaId: alvo.pastaId, personagemId: alvo.personagemId }
  return alvo.pinoId === undefined ? { chave: alvo.chave, sceneId: alvo.sceneId } : { chave: alvo.chave, sceneId: alvo.sceneId, pinoId: alvo.pinoId }
}

/** Os links para a mesa de um texto, em ordem, sem repetir. */
export function ligacoesDaMesa(texto: TextoRico | null | undefined): AlvoNaMesa[] {
  const achados = new Map<string, AlvoNaMesa>()
  const andar = (no: unknown): void => {
    if (typeof no !== 'object' || no === null) return
    const registro = no as { type?: unknown; attrs?: { alvo?: unknown }; content?: unknown }
    if (registro.type === PECAS_DO_TEXTO.ligacaoMesa) {
      const alvo = alvoDaMesa(registro.attrs?.alvo)
      if (alvo !== null) achados.set(JSON.stringify(alvoParaGravar(alvo)), alvo)
      return
    }
    if (Array.isArray(registro.content)) for (const filho of registro.content) andar(filho)
  }
  andar(texto)
  return [...achados.values()]
}
