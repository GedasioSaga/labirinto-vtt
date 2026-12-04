import type { EscopoDoAlcance, MudancaDoAlcance } from '../batalha/alcance/condicoes'
import { anulaTudo, textoDaExcecao } from '../batalha/anulaODano'
import type { AuraDoSelo, ContraDoSelo, ModDoSelo, QuedaDoSelo, RegrasDoSelo, SeloDoGolpe } from '../batalha/combate'
import { fraseDoValeEm } from '../batalha/requisitos/frases'
import { nomeDoAtributoDaPeca } from '../batalha/mecanica/pecas'
import type { PecaDoGatilho } from '../itens/modelo'
import { ehDaFabrica, ehDeHoje, LISTA_DA_FABRICA } from './fabrica'
import { alvoNoMotor } from './traducao'
import {
  A_PARTIR_DO_TURNO_PADRAO,
  ATRIBUTOS_DA_CONDICAO_MAX,
  AURA_DESTA_MESMA,
  BLOQUEIOS_DA_CONDICAO,
  ACOES_DA_VEZ_DA_CONDICAO,
  type AcaoDaVezDaCondicao,
  chaveDaCondicao,
  linhaEmNumero,
  MULT_DA_MARCA_MIN,
  NOMES_DOS_TIPOS_DE_DANO,
  PECAS_DA_CONDICAO_MAX,
  pilhasMultiplicamDo,
  SAIDAS_DA_CONDICAO_MAX,
  TETO_DE_PILHAS_PADRAO,
  turnosDoPrazo,
  type AgarraDaCondicao,
  type BloqueioDaCondicao,
  type CondicaoMontada,
  type FamiliaDaPecaDaCondicao,
  type FamiliaQueAsPilhasMultiplicam,
  type GuardaDaCondicao,
  type PecaDaCondicao,
  type LinhaDoDanoCura,
  type PecaDaCondicaoDa,
  type PrazoDaCondicao,
  type SaidaDaCondicao,
  type TipoDeDano,
  type CriticoDaPecaDaCondicao,
} from './modelo'

/**
 * O CARTÃO SE ESCREVE SOZINHO (rework das condições, PLANO.md §2, E1; `frasePeca`, `fraseSaida`,
 * `frasePrazo`, `quemApaga`, `quemCita`, `frasesDe`, `naBatalha` e `avisosDe` do protótipo,
 * prototipo.html:713-856). Tudo o que se lê de uma condição sai das peças, do prazo e das saídas: nada
 * é digitado nem guardado duas vezes.
 *
 * A frase sai em PEDAÇOS (`PedacoDaFrase`), não em HTML: a tela pinta cada pedaço pela `tinta` (dano,
 * cura, gasto, o nome de outra condição) com o próprio componente, sem `innerHTML`; `textoDaFrase` dá o
 * texto corrido (o leitor de tela, a frase curta dos seletores, o título da técnica).
 *
 * Os nomes das condições que uma peça cita (a Aura, a Contra-condição) vêm do catálogo do `contexto`
 * (as de fábrica e as criadas, já montadas); sem ele, só as de fábrica.
 *
 * Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md D3, E1): a frase cita só o que está
 * ligado e diz o que executa: o "Não desvia" de uma reação só nomeia a reação, o "Não pode ser alvo" diz se a área ou
 * a ajuda também não pegam, a Marca x1 sem vantagem não fala em vezes o dano (e o cartão avisa quando ela não faz
 * nada), o "(vezes as pilhas)" segue o `pilhasMultiplicam` do prazo, o "até o próximo golpe" diz se vale o de ajuda,
 * e a Nota diz que só lembra.
 *
 * Puro: sem store, sem Tauri, sem DOM.
 *
 * API pública (estável para E4, E6 e E7): `TintaDaFrase`, `PedacoDaFrase`, `FraseDaCondicao`,
 * `ContextoDasFrases`, `LinhaDoCartao`, `AvisoDaCondicao`, `CitacaoDaCondicao`, `FRASE_DO_BLOQUEIO`,
 * `textoDaFrase`, `frasePeca`, `fraseSaida`, `frasePrazo`, `prazoCurto`, `quemApaga`, `quemCita`,
 * `frasesDoCartao`, `fraseCurta`, `naBatalha`, `avisosDe`, `temAvisoQueImpede`; da E4, `ContextoDoSelo`, `FraseDoSelo`, `fraseDoSelo` e
 * `textoDoSeloResultante` (a frase do selo resultante, D3).
 */

/** A cor de um pedaço: o que tira (dano), o que dá (cura), o que se paga ou prende (gasto), o nome de outra condição (selo). */
export type TintaDaFrase = 'dano' | 'cura' | 'gasto' | 'selo'

/** Um pedaço da frase; sem `tinta` = o texto corrido. */
export interface PedacoDaFrase {
  readonly texto: string
  readonly tinta?: TintaDaFrase
}

export type FraseDaCondicao = readonly PedacoDaFrase[]

/** O catálogo em volta: as condições (de fábrica e criadas, montadas) que dão os nomes e o "quem apaga". Ausente = as 35 de fábrica. */
export interface ContextoDasFrases {
  todas?: readonly CondicaoMontada[]
}

/** O que quem está com o bloqueio não pode fazer, na frase (`FRASE_DO_BLOQUEIO` do protótipo). */
export const FRASE_DO_BLOQUEIO: Readonly<Record<BloqueioDaCondicao, string>> = {
  perdeVez: 'perde a vez',
  naoReage: 'não pode reagir',
  reageDesv: 'reage com desvantagem',
  naoDesvia: 'não pode desviar',
  naoMove: 'não pode se mover',
  naoTecnica: 'não pode usar técnica',
  soSimples: 'só usa ação simples',
  naoAlvo: 'não pode ser alvo de golpe',
  soMiraQuemPos: 'só mira quem pôs (golpe de alvo escolhido)',
  lutaPorQuemPos: 'luta do lado de quem pôs',
}

const SEM_NOME = 'condição apagada'
/** O "metade da cura" da frase (o −50% da Cura reduzida). */
const METADE = -50
/** "O que aparece na batalha" mostra no máximo estas linhas. */
const NA_BATALHA_MAX = 4

// ─── Pedaços ───────────────────────────────────────────────────────────────

function corrido(texto: string): PedacoDaFrase {
  return { texto }
}

function pintado(texto: string, tinta: TintaDaFrase): PedacoDaFrase {
  return { texto, tinta }
}

/** O texto corrido da frase (sem as cores). */
export function textoDaFrase(frase: FraseDaCondicao): string {
  return frase.map((pedaco) => pedaco.texto).join('')
}

const plural = (n: number, um: string, varios: string): string => (Math.abs(n) === 1 ? um : varios)

/** "+25", "−20", "0" (o menos tipográfico, como no protótipo). */
const sinal = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')

const deTipo = (tipo: TipoDeDano | undefined): string => (tipo === undefined || tipo === 'qualquer' ? '' : ` de ${NOMES_DOS_TIPOS_DE_DANO[tipo]}`)

/** "a, b e c" com as frases. */
function juntar(lista: readonly FraseDaCondicao[], e = 'e'): PedacoDaFrase[] {
  const cheias = lista.filter((frase) => frase.length > 0)
  const juntas: PedacoDaFrase[] = []
  cheias.forEach((frase, indice) => {
    if (indice > 0) juntas.push(corrido(indice === cheias.length - 1 ? ` ${e} ` : ', '))
    juntas.push(...frase)
  })
  return juntas
}

/** A frase com a 1ª letra maiúscula. */
function comMaiuscula(frase: readonly PedacoDaFrase[]): PedacoDaFrase[] {
  const [primeiro, ...resto] = frase
  if (primeiro === undefined || primeiro.texto === '') return [...frase]
  const texto = `${primeiro.texto.charAt(0).toLocaleUpperCase('pt-BR')}${primeiro.texto.slice(1)}`
  return [primeiro.tinta === undefined ? corrido(texto) : pintado(texto, primeiro.tinta), ...resto]
}

function nomeDaCondicao(id: string, contexto: ContextoDasFrases): string {
  return (contexto.todas ?? LISTA_DA_FABRICA).find((condicao) => condicao.id === id)?.nome ?? LISTA_DA_FABRICA.find((condicao) => condicao.id === id)?.nome ?? SEM_NOME
}

const temPilha = (condicao: Pick<CondicaoMontada, 'prazo'>): boolean => condicao.prazo.deNovo === 'pilha'

/** A família que as pilhas desta condição multiplicam (o `pilhasMultiplicam` do prazo; ausente = a vez e o atributo). */
function pilhaMultiplica(condicao: Pick<CondicaoMontada, 'prazo'>, familia: FamiliaQueAsPilhasMultiplicam): boolean {
  return temPilha(condicao) && pilhasMultiplicamDo(condicao.prazo).includes(familia)
}

// ─── As peças ──────────────────────────────────────────────────────────────

const FRASE_DO_QUANDO: Readonly<Record<PecaDaCondicaoDa<'vez'>['quando'], string>> = { entrar: 'Ao entrar', comeco: 'No começo de cada vez dele', fim: 'No fim de cada vez dele' }
const NOME_DO_RECURSO: Readonly<Record<PecaDaCondicaoDa<'vez'>['recurso'], string>> = { vida: 'vida', sp: 'SP', escudo: 'Escudo' }
/** O "da vida máxima", o "do SP máximo": a vida é feminina; o SP e o Escudo, masculinos. */
const DO_RECURSO: Readonly<Record<PecaDaCondicaoDa<'vez'>['recurso'], { de: string; maxima: string; atual: string }>> = {
  vida: { de: 'da vida', maxima: 'máxima', atual: 'atual' },
  sp: { de: 'do SP', maxima: 'máximo', atual: 'atual' },
  escudo: { de: 'do Escudo', maxima: 'máximo', atual: 'atual' },
}

function fraseDaVez(peca: PecaDaCondicaoDa<'vez'>, pilha: string): PedacoDaFrase[] {
  const doRecurso = DO_RECURSO[peca.recurso]
  const quanto =
    peca.conta === 'fixo'
      ? `${peca.v} de ${NOME_DO_RECURSO[peca.recurso]}`
      : peca.conta === 'atributo'
        ? `${NOME_DO_RECURSO[peca.recurso]} igual à ${nomeDoAtributoDaPeca(peca.atr ?? '')} de quem pôs${peca.v === 1 ? '' : ` ×${peca.v}`}`
        : `${peca.v}% ${doRecurso.de} ${peca.conta === 'pctMax' ? doRecurso.maxima : doRecurso.atual}`
  const tinta: TintaDaFrase = peca.faz === 'tira' ? (peca.recurso === 'vida' ? 'dano' : 'gasto') : 'cura'
  const extra: string[] = []
  if (peca.faz === 'tira' && peca.recurso === 'vida' && peca.direto === true) extra.push('direto na vida, passando do Escudo')
  if (peca.faz === 'tira' && peca.rouba === true && peca.recurso !== 'escudo') extra.push('e quem pôs a condição ganha o mesmo')
  return [
    corrido(`${FRASE_DO_QUANDO[peca.quando]}, ${peca.faz === 'tira' ? 'perde' : 'ganha'} `),
    pintado(quanto, tinta),
    corrido(`${pilha}${extra.length > 0 ? `, ${extra.join(', ')}` : ''}.`),
  ]
}

function fraseDoAtributo(peca: PecaDaCondicaoDa<'atributo'>, pilha: string): PedacoDaFrase[] {
  const atributo = nomeDoAtributoDaPeca(peca.atr)
  if (peca.faz === 'fica') return [corrido(`${atributo} fica em `), pintado(String(peca.v), 'gasto'), corrido(' enquanto durar.')]
  if (peca.faz === 'maximo') return [corrido(`${atributo} fica no máximo em `), pintado(String(peca.v), 'gasto'), corrido(' enquanto durar.')]
  const menos = peca.faz === 'tira'
  const porcento = peca.conta === 'pct' ? '%' : ''
  const numero = pintado(`${menos ? '−' : '+'}${peca.v}${porcento} de ${atributo}`, menos ? 'dano' : 'cura')
  const teto = peca.tetoN === undefined ? '' : `, até ${menos ? '−' : '+'}${peca.tetoN}${porcento} no total`
  if (peca.ritmo === 'cada') return [numero, corrido(` a cada turno, somando${teto}${pilha}.`)]
  if (peca.ritmo === 'aPartir') return [corrido(`A partir do turno ${peca.aPartirN ?? A_PARTIR_DO_TURNO_PADRAO}, `), numero, corrido(` a cada turno, somando${teto}${pilha}.`)]
  return [numero, corrido(` enquanto durar${pilha}.`)]
}

/** O "Não desvia" de uma reação só (§1 linha 12); as duas (ou ausente) = a frase de sempre. */
const FRASE_DO_NAO_DESVIA_DE_UMA: Readonly<Record<'esquiva' | 'contra', string>> = { esquiva: 'não pode usar a Esquiva', contra: 'não pode contra-atacar' }

/** A frase de um bloqueio ligado, com as sub-opções dele (§1 linhas 12 e 13). */
function fraseDeUmBloqueio(peca: PecaDaCondicaoDa<'bloqueio'>, bloqueio: BloqueioDaCondicao): string {
  if (bloqueio === 'naoDesvia' && peca.desviaTira?.length === 1) {
    const [reacao] = peca.desviaTira
    if (reacao !== undefined) return FRASE_DO_NAO_DESVIA_DE_UMA[reacao]
  }
  if (bloqueio === 'naoAlvo' && peca.alvoMas !== undefined) {
    const tambem = [...(peca.alvoMas.area === false ? ['nem em área'] : []), ...(peca.alvoMas.ajuda === false ? ['nem de ajuda'] : [])]
    if (tambem.length > 0) return `${FRASE_DO_BLOQUEIO.naoAlvo} (${tambem.join(', ')})`
  }
  return FRASE_DO_BLOQUEIO[bloqueio]
}

/**
 * Os bloqueios ligados, cada um pela frase dele; "Perde a vez" e "Não reage" juntos viram "trava: ..." (§1 linha 14; LC
 * item 13). O cartão (`fraseDoBloqueio`) e o selo (`oracoesDosBloqueios`) dizem igual.
 */
function frasesComTrava(ligados: readonly BloqueioDaCondicao[], deUm: (bloqueio: BloqueioDaCondicao) => string): string[] {
  const trava = ligados.includes('perdeVez') && ligados.includes('naoReage')
  const resto = ligados.filter((bloqueio) => !(trava && (bloqueio === 'perdeVez' || bloqueio === 'naoReage'))).map(deUm)
  return trava ? [`trava: ${FRASE_DO_BLOQUEIO.perdeVez} e ${FRASE_DO_BLOQUEIO.naoReage}`, ...resto] : resto
}

function fraseDoBloqueio(peca: PecaDaCondicaoDa<'bloqueio'>): PedacoDaFrase[] {
  const itens = BLOQUEIOS_DA_CONDICAO.filter((bloqueio) => peca.itens[bloqueio] === true)
  const ligados = frasesComTrava(itens, (bloqueio) => fraseDeUmBloqueio(peca, bloqueio)).map((frase) => [corrido(frase)])
  return ligados.length > 0 ? [...comMaiuscula(juntar(ligados)), corrido('.')] : [corrido('Bloqueio sem nada marcado: não impede nada.')]
}

function fraseDoDanoCura(peca: PecaDaCondicaoDa<'danoCura'>, pilha: string): PedacoDaFrase[] {
  const partes: FraseDaCondicao[] = []
  // Pedido de 30/11/2026: a linha em número diz o número por golpe (por cura), sem o "%".
  const emNumero = (linha: LinhaDoDanoCura): boolean => linhaEmNumero(peca, linha)
  if (peca.recV !== undefined) partes.push([corrido('toma '), pintado(emNumero('recV') ? `${sinal(peca.recV)} de dano${deTipo(peca.recTipo)} por golpe` : `${sinal(peca.recV)}% de dano${deTipo(peca.recTipo)}`, peca.recV > 0 ? 'dano' : 'cura')])
  if (peca.cauV !== undefined) partes.push([corrido('causa '), pintado(emNumero('cauV') ? `${sinal(peca.cauV)} de dano por golpe` : `${sinal(peca.cauV)}% de dano`, peca.cauV < 0 ? 'dano' : 'cura')])
  if (peca.curaV !== undefined) partes.push([corrido('recebe '), pintado(emNumero('curaV') ? `${sinal(peca.curaV)} de vida em cada cura` : peca.curaV === METADE ? 'metade da cura' : `${sinal(peca.curaV)}% de cura`, peca.curaV < 0 ? 'dano' : 'cura')])
  if (peca.cddV !== undefined) {
    if (emNumero('cddV')) partes.push([corrido('recupera '), pintado(`${peca.cddV} de vida`, 'cura'), corrido(' por golpe que acerta')])
    else partes.push([corrido('recupera '), pintado(`${peca.cddV}% do dano que causa`, 'cura'), corrido(', em vida')])
  }
  // L3 (GUA): a guarda não é multiplicada pelas pilhas; vai fora do "(vezes as pilhas)".
  if (peca.guarda === undefined) return partes.length > 0 ? [...comMaiuscula(juntar(partes)), corrido(`${pilha}.`)] : [corrido('Dano e cura sem nada marcado: não muda nada.')]
  const guarda = fraseDaGuarda(peca.guarda)
  if (partes.length === 0) return [...comMaiuscula(guarda), corrido('.')]
  return [...comMaiuscula(juntar(partes)), corrido(`${pilha}; `), ...guarda, corrido('.')]
}

/** "100% do dano que recebe vai para quem pôs, se estiver a até 1 casa" (L3, GUA). */
function fraseDaGuarda(guarda: GuardaDaCondicao): PedacoDaFrase[] {
  const casas = guarda.casas === 1 ? '1 casa' : `${guarda.casas} casas`
  return [pintado(`${guarda.porcento}% do dano que recebe`, 'cura'), corrido(` vai para quem pôs, se estiver a até ${casas}`)]
}

function fraseDoEfeitoDoGatilho(efeito: PecaDoGatilho): FraseDaCondicao {
  switch (efeito.tipo) {
    case 'dano':
      return [corrido('toma '), pintado(`${efeito.valor} de dano`, 'dano')]
    case 'curar':
      return [corrido('recupera '), pintado(`${efeito.fixo} de vida`, 'cura')]
    case 'condicao':
      return [corrido('fica '), pintado(efeito.nome, 'selo'), corrido(efeito.duracao === 'fim' ? ' até o fim da batalha' : ` por ${efeito.duracao} ${plural(efeito.duracao, 'turno', 'turnos')}`)]
    case 'tirar':
      return efeito.nome === null ? [corrido('perde as condições negativas')] : [corrido('perde '), pintado(efeito.nome, 'selo')]
  }
}

function fraseDoGatilho(peca: PecaDaCondicaoDa<'gatilho'>): PedacoDaFrase[] {
  const { turnos, vezes, aoDisparar, pecas, pilhas } = peca.gatilho
  const efeitos = pecas.map(fraseDoEfeitoDoGatilho)
  // L5 (PIL): "Ao chegar a 5 pilhas" no lugar dos turnos.
  const quando = pilhas !== undefined ? `Ao chegar a ${pilhas} pilhas: ` : `Depois de ${turnos} ${plural(turnos, 'turno', 'turnos')}${vezes === 'cada' ? ` (e a cada ${turnos})` : ''}: `
  return [
    corrido(quando),
    ...(efeitos.length > 0 ? juntar(efeitos) : [corrido('nada')]),
    corrido(`${aoDisparar === 'some' ? '; e esta condição some' : ''}.`),
  ]
}

function fraseDaMarca(peca: PecaDaCondicaoDa<'marca'>): PedacoDaFrase[] {
  // Kit magnético (lacuna 6): o x1 com vantagem não mexe no dano ("sai com vantagem"); o "só em" diz que golpe aproveita.
  // Condições personalizáveis (§1 linha 4): o x1 sem vantagem diz que o dano não muda (o aviso do cartão diz se não faz nada).
  const dano = peca.mult > 1 ? [corrido('O próximo golpe nele dá '), pintado(`${peca.mult}× o dano`, 'dano')] : [corrido(peca.vantagem === true ? 'O próximo golpe nele' : 'O próximo golpe nele dá o dano normal')]
  const vantagem = peca.vantagem === true ? `${peca.mult > 1 ? ' e' : ''} sai com vantagem (ele reage com desvantagem)` : ''
  const so = peca.so === undefined ? '' : `, ${fraseDoValeEm(peca.so)}`
  // L10 (CRI): "; nesse golpe, o alvo crita com o d20 de 1 a 3, e o crítico vale x2".
  const critico = textoDoCritico(peca)
  return [
    ...dano,
    corrido(`${vantagem}${so}${peca.quem === 'quemPos' ? ', só para quem pôs' : ''}${critico === '' ? '' : `; nesse golpe, ${critico}`}${peca.sai ? '; a marca sai com esse golpe' : ''}${peca.desvDesv ? '. Desvia com desvantagem' : ''}.`),
  ]
}

const FRASE_DE_QUEM_PEGA: Readonly<Record<PecaDaCondicaoDa<'aura'>['quem'], string>> = { aliados: 'Os aliados dele', inimigos: 'Os inimigos dele', todos: 'Todos' }

function fraseDaAura(peca: PecaDaCondicaoDa<'aura'>, contexto: ContextoDasFrases): PedacoDaFrase[] {
  const pega: PedacoDaFrase[] =
    peca.cond === AURA_DESTA_MESMA ? [corrido(`pegam esta mesma condição${peca.espalha === true ? ' e passam adiante' : ', sem passar adiante'}`)] : [corrido('ficam '), pintado(nomeDaCondicao(peca.cond, contexto), 'selo')]
  return [corrido(`${FRASE_DE_QUEM_PEGA[peca.quem]} a até ${peca.casas} ${plural(peca.casas, 'casa', 'casas')} `), ...pega, corrido(', enquanto estiverem perto.')]
}

function fraseDaContra(peca: PecaDaCondicaoDa<'contra'>, contexto: ContextoDasFrases): PedacoDaFrase[] {
  if (peca.apaga.length === 0) return [corrido('Contra-condição sem condição escolhida: não apaga nada.')]
  const nomes = juntar(peca.apaga.map((id) => [pintado(nomeDaCondicao(id, contexto), 'selo')]))
  return [corrido('Ao entrar, apaga '), ...nomes, corrido(`${peca.impede ? `; enquanto durar, ${peca.apaga.length > 1 ? 'elas não pegam' : 'ela não pega'} nele` : ''}.`)]
}

/** A Intangível (pedido de 27/11/2026): "Toma 0 de dano dos golpes, a não ser que o golpe tenha Haki." (a exceção de `anulaODano.ts`). */
function fraseDoAnula(peca: PecaDaCondicaoDa<'anula'>): PedacoDaFrase[] {
  const exceto = textoDaExcecao(peca.exceto)
  // Kit magnético (E4): o "só em" na mesma frase do filtro de golpe ("só nos golpes à distância com Metálico").
  const so = peca.so === undefined ? '' : ` (${fraseDoValeEm(peca.so)})`
  const resto = corrido(` dos golpes${so}${exceto === '' ? '' : `, ${exceto}`}.`)
  // Pedido de 28/11/2026: "Anula 30% do dano dos golpes." / "Anula 15 do dano dos golpes."; tudo segue "Toma 0 de dano".
  const corte = peca.corte
  if (corte === undefined || anulaTudo(corte)) return [corrido('Toma '), pintado('0 de dano', 'dano'), resto]
  return [corrido('Anula '), pintado('menos' in corte ? `${corte.menos} do dano` : `${corte.porcento}% do dano`, 'dano'), resto]
}

/** Kit magnético (E4): "Ataca com desvantagem só nos golpes com Metálico." (o filtro na frase única, `fraseDoValeEm`). */
function fraseDoAtaque(peca: PecaDaCondicaoDa<'ataque'>): PedacoDaFrase[] {
  // L6 (PRO, o Provocar leve): "contra quem não é quem pôs".
  const contra = peca.naoQuemPos === true ? ' contra quem não é quem pôs' : ''
  const filtro = `${peca.se === undefined ? '' : ` ${fraseDoValeEm(peca.se)}`}${contra}`
  // L10 (CRI): "Ataca normal; o alvo crita com o d20 de 1 a 3, e o crítico vale x2."
  const critico = textoDoCritico(peca)
  if (peca.faz === 'normal') return [corrido(`Ataca normal${filtro}`), corrido(critico === '' ? '.' : `; ${critico}.`)]
  return [corrido('Ataca com '), pintado(peca.faz, 'selo'), corrido(`${filtro} (o alvo reage com ${peca.faz === 'desvantagem' ? 'vantagem' : 'desvantagem'})${critico === '' ? '' : `; ${critico}`}.`)]
}

/** L10 (CRI): "o alvo crita com o d20 de 1 a 3, e o crítico vale x2"; nada ligado = vazio. */
export function textoDoCritico(critico: CriticoDaPecaDaCondicao): string {
  const faixa = critico.critaAte === undefined ? '' : `o alvo crita com o d20 de 1 a ${critico.critaAte}`
  const vezes = critico.critico === undefined ? '' : `o crítico vale x${critico.critico}`
  return faixa !== '' && vezes !== '' ? `${faixa}, e ${vezes}` : faixa + vezes
}

/**
 * L10f (CRI no `SeloDialog`): o crítico que as regras do PRÓPRIO selo trazem (a Marca e cada Ataca com, como o "Ajustar só
 * nesta habilidade" da técnica os deixou), pelo `textoDoCritico`; as frases iguais entram uma vez. Sem crítico = vazio.
 */
export function textoDoCriticoDoSelo(regras: Pick<RegrasDoSelo, 'marcaCritico' | 'atacaCom'> | null): string {
  if (regras === null) return ''
  const textos = [regras.marcaCritico, ...(regras.atacaCom ?? [])].flatMap((critico) => (critico === undefined ? [] : [textoDoCritico(critico)]))
  return [...new Set(textos.filter((texto) => texto !== ''))].join('; ')
}

/** L6 (ACO): "+1 Simples, −1 Bônus" (as linhas ligadas, com o sinal); nenhuma = vazio. */
export function textoDasAcoes(acoes: Readonly<Partial<Record<AcaoDaVezDaCondicao, number>>>): string {
  return ACOES_DA_VEZ_DA_CONDICAO.flatMap((acao) => {
    const n = acoes[acao]
    return n === undefined || n === 0 ? [] : [`${n > 0 ? '+' : '−'}${Math.abs(n)} ${NOMES_DAS_ACOES_DA_VEZ[acao]}`]
  }).join(', ')
}

/** O nome de cada ação da vez na frase e na tela. */
export const NOMES_DAS_ACOES_DA_VEZ: Readonly<Record<AcaoDaVezDaCondicao, string>> = { simples: 'Simples', bonus: 'Bônus', mov: 'Movimento' }

/** L6 (ACO): "Na vez: +1 Simples, −1 Bônus." */
function fraseDasAcoes(peca: PecaDaCondicaoDa<'acoes'>): PedacoDaFrase[] {
  const texto = textoDasAcoes(peca)
  return texto === '' ? [corrido('Ações na vez: nada muda ainda.')] : [corrido('Na vez: '), pintado(texto, 'selo'), corrido(' (enquanto durar).')]
}

/** Kit magnético (E4): "Deslocamento −50% com Metálico (na ficha ou num item equipado)." */
export function textoDoDeslocamento(porcento: number, etiqueta: string | undefined): string {
  return `Deslocamento ${porcento > 0 ? '+' : '−'}${Math.abs(porcento)}%${etiqueta === undefined ? '' : ` com ${etiqueta} (na ficha ou num item equipado)`}`
}

function fraseDoDeslocamento(peca: PecaDaCondicaoDa<'deslocamento'>): PedacoDaFrase[] {
  return [pintado(textoDoDeslocamento(peca.porcento, peca.se?.etiqueta), 'selo'), corrido('.')]
}

/** Agarrão completo (pedidos de 30/11/2026): os pedaços ligados da peça, na ordem da tela. Nada ligado = vazio. */
export function partesDoAgarra(agarra: AgarraDaCondicao): string[] {
  return [
    ...(agarra.segura === undefined ? [] : [`quem pôs fica ${agarra.segura} (uma sai, a outra sai)`]),
    ...(agarra.arrasta === true ? ['quem pôs anda e o arrasta junto'] : []),
    ...(agarra.soltaAoCair === true ? ['solta se quem pôs cair'] : []),
    ...(agarra.soltaComDano === undefined ? [] : [`solta se quem pôs tomar ${agarra.soltaComDano} ou mais de dano num golpe`]),
  ]
}

/** "Agarrão: quem pôs fica Segurando (uma sai, a outra sai); solta se quem pôs cair." */
function fraseDoAgarra(peca: PecaDaCondicaoDa<'agarra'>): PedacoDaFrase[] {
  const { tipo: _tipo, ...agarra } = peca
  const partes = partesDoAgarra(agarra)
  if (partes.length === 0) return [pintado('Agarrão', 'selo'), corrido(': nada ligado ainda (o Segurando, o arrastar ou o soltar).')]
  return [pintado('Agarrão', 'selo'), corrido(`: ${partes.join('; ')}.`)]
}

/** Condições personalizáveis (D7): a Nota, às claras que o app não faz. */
function fraseDaNota(peca: PecaDaCondicaoDa<'nota'>): PedacoDaFrase[] {
  return [corrido('Nota (só lembra; o app não aplica): '), corrido(peca.texto), corrido(/[.!?]$/.test(peca.texto) ? '' : '.')]
}

/** A frase de uma peça no cartão (o "(vezes as pilhas)" nas famílias que as pilhas da condição multiplicam). */
export function frasePeca(peca: PecaDaCondicao, condicao: Pick<CondicaoMontada, 'prazo'>, contexto: ContextoDasFrases = {}): FraseDaCondicao {
  const pilha = (peca.tipo === 'vez' || peca.tipo === 'atributo' || peca.tipo === 'danoCura') && pilhaMultiplica(condicao, peca.tipo) ? ' (vezes as pilhas)' : ''
  switch (peca.tipo) {
    case 'vez':
      return fraseDaVez(peca, pilha)
    case 'atributo':
      return fraseDoAtributo(peca, pilha)
    case 'bloqueio':
      return fraseDoBloqueio(peca)
    case 'danoCura':
      return fraseDoDanoCura(peca, pilha)
    case 'gatilho':
      return fraseDoGatilho(peca)
    case 'marca':
      return fraseDaMarca(peca)
    case 'aura':
      return fraseDaAura(peca, contexto)
    case 'contra':
      return fraseDaContra(peca, contexto)
    case 'anula':
      return fraseDoAnula(peca)
    case 'ataque':
      return fraseDoAtaque(peca)
    case 'deslocamento':
      return fraseDoDeslocamento(peca)
    case 'acoes':
      return fraseDasAcoes(peca)
    case 'agarra':
      return fraseDoAgarra(peca)
    case 'nota':
      return fraseDaNota(peca)
  }
}

// ─── Saídas e prazo ────────────────────────────────────────────────────────

function textoDoTeste(atributo: string | undefined, cd: number | undefined, contra?: string): string {
  if (atributo === undefined || cd === undefined) return 'um teste'
  // Agarrão completo (parte 3): o teste resistido contra o atributo de quem pôs (a CD vale só sem quem pôs).
  if (contra !== undefined) return `um teste de ${nomeDoAtributoDaPeca(atributo)} contra ${nomeDoAtributoDaPeca(contra)} de quem pôs (empate segura)`
  return `um teste de ${nomeDoAtributoDaPeca(atributo)} (CD ${cd})`
}

/** A frase de uma saída. */
export function fraseSaida(saida: SaidaDaCondicao): FraseDaCondicao {
  switch (saida.tipo) {
    case 'teste':
      return [corrido(`Sai se passar em ${textoDoTeste(saida.atr, saida.cd, saida.contra)}, no fim de cada vez dele.`)]
    case 'pagar': {
      const paga = saida.paga === 'acao' ? 'a ação simples' : `${saida.v ?? 0} de ${saida.paga === 'sp' ? 'SP' : 'vida'}`
      if (saida.como === 'pagar') return [corrido('Na vez dele, sai pagando '), pintado(paga, 'gasto'), corrido('.')]
      if (saida.como === 'teste') return [corrido(`Na vez dele, pode tentar sair com ${textoDoTeste(saida.atr, saida.cd, saida.contra)}.`)]
      return [corrido('Na vez dele, sai pagando '), pintado(paga, 'gasto'), corrido(` ${saida.como === 'e' ? 'e' : 'ou'} passando em ${textoDoTeste(saida.atr, saida.cd, saida.contra)}.`)]
    }
    case 'cura':
      return [corrido('Sai ao receber qualquer cura.')]
    case 'dano':
      return [corrido(`Sai ao tomar dano${deTipo(saida.dano)}.`)]
    case 'agir':
      return [corrido('Sai quando ele ataca ou usa técnica.')]
  }
}

function duracaoDoPrazo(prazo: PrazoDaCondicao): string {
  const turnos = turnosDoPrazo(prazo)
  // Kit magnético (lacunas 7 e 8): "Dura 1 turno, contado na vez de quem pôs; um alvo por vez".
  const umAlvo = prazo.umAlvo === true ? '; um alvo por vez (pôr em outro tira do anterior)' : ''
  if (turnos !== null) return `Dura ${turnos} ${plural(turnos, 'turno', 'turnos')}${prazo.contaNaVez === 'quemPos' ? ', contado na vez de quem pôs' : ''}${umAlvo}`
  return `${duracaoSemTurnos(prazo)}${umAlvo}`
}

function duracaoSemTurnos(prazo: PrazoDaCondicao): string {
  // Condições personalizáveis (§1 linha 16): o "tira com ajuda" só muda o "até o próximo golpe".
  if (prazo.modo === 'proximoGolpe') return prazo.tiraComAjuda === true ? 'Dura até o próximo golpe nele, até um de ajuda' : 'Dura até o próximo golpe nele'
  return prazo.modo === 'ateTirar' ? 'Dura até alguém tirar' : 'Dura até o fim da batalha'
}

/** A frase do prazo e do "se ganhar de novo". */
export function frasePrazo(prazo: PrazoDaCondicao): FraseDaCondicao {
  const deNovo =
    prazo.deNovo === 'pilha'
      ? `se ganhar de novo, soma uma pilha (até ${prazo.teto ?? TETO_DE_PILHAS_PADRAO})`
      : prazo.deNovo === 'renova' && (prazo.modo === 'turnos' || prazo.modo === 'proximoGolpe')
        ? 'se ganhar de novo, o prazo recomeça'
        : 'se ganhar de novo, nada muda'
  return [corrido(`${duracaoDoPrazo(prazo)}; ${deNovo}.`)]
}

/** O prazo curto, para a lista e o "fica X (3 turnos)". */
export function prazoCurto(prazo: PrazoDaCondicao): string {
  const turnos = turnosDoPrazo(prazo)
  if (turnos !== null) return `${turnos} ${plural(turnos, 'turno', 'turnos')}${prazo.contaNaVez === 'quemPos' ? ' de quem pôs' : ''}`
  if (prazo.modo === 'proximoGolpe') return 'até o próximo golpe'
  return prazo.modo === 'ateTirar' ? 'até tirarem' : 'a batalha toda'
}

// ─── Quem apaga e quem cita ────────────────────────────────────────────────

/** As outras condições que apagam esta (a Contra-condição se escreve uma vez, em quem apaga). */
export function quemApaga(condicao: Pick<CondicaoMontada, 'id'>, contexto: ContextoDasFrases = {}): CondicaoMontada[] {
  return (contexto.todas ?? LISTA_DA_FABRICA).filter((outra) => outra.id !== condicao.id && outra.pecas.some((peca) => peca.tipo === 'contra' && peca.apaga.includes(condicao.id)))
}

/** Uma condição que cita esta, e como: apaga (Contra-condição), põe ou tira pelo gatilho, ou põe pela aura. */
export interface CitacaoDaCondicao {
  condicao: CondicaoMontada
  como: 'apaga' | 'gatilho' | 'aura'
}

/** As outras que citam esta. O gatilho guarda nomes: acha pela chave do nome; a aura e a contra, pelo id. */
export function quemCita(condicao: Pick<CondicaoMontada, 'id' | 'nome'>, contexto: ContextoDasFrases = {}): CitacaoDaCondicao[] {
  const chave = chaveDaCondicao(condicao.nome)
  const citacoes: CitacaoDaCondicao[] = []
  for (const outra of contexto.todas ?? LISTA_DA_FABRICA) {
    if (outra.id === condicao.id) continue
    for (const peca of outra.pecas) {
      if (peca.tipo === 'contra' && peca.apaga.includes(condicao.id)) citacoes.push({ condicao: outra, como: 'apaga' })
      if (peca.tipo === 'aura' && peca.cond === condicao.id) citacoes.push({ condicao: outra, como: 'aura' })
      if (peca.tipo === 'gatilho' && chave !== '' && peca.gatilho.pecas.some((efeito) => (efeito.tipo === 'condicao' || efeito.tipo === 'tirar') && efeito.nome !== null && chaveDaCondicao(efeito.nome) === chave)) {
        citacoes.push({ condicao: outra, como: 'gatilho' })
      }
    }
  }
  return citacoes
}

// ─── O cartão ──────────────────────────────────────────────────────────────

/**
 * Uma linha do cartão e de onde ela vem (a tela leva o clique até a seção): uma peça (`indice` na
 * lista de peças), a falta de peça, o prazo, uma saída (`indice` nas saídas), outra condição que a
 * apaga, ou a regra do mapa (o Lento de sempre anda metade do passo, D11).
 */
export type LinhaDoCartao =
  | { de: 'peca'; indice: number; familia: FamiliaDaPecaDaCondicao; frase: FraseDaCondicao }
  | { de: 'semPeca'; frase: FraseDaCondicao }
  | { de: 'prazo'; frase: FraseDaCondicao }
  | { de: 'saida'; indice: number; frase: FraseDaCondicao }
  | { de: 'apagadaPor'; id: string; frase: FraseDaCondicao }
  | { de: 'mapa'; frase: FraseDaCondicao }

/** O id do Lento de sempre: no mapa, anda metade do passo (`lib/movementRules.ts`), regra da pastilha e não peça. */
const ID_DO_LENTO = 'lento'

/**
 * §1 linha 18 (LC item 13): o que a tradução deixa de fora numa peça, no fim da linha dela no cartão (antes, só o
 * aviso dizia). Uma Marca, um Gatilho e um Intangível por condição; no Alcance, a primeira peça, de uma vez e em casas.
 * `null` = a peça vale inteira.
 */
function oQueNaoValeNaPeca(peca: PecaDaCondicao, indice: number, pecas: readonly PecaDaCondicao[]): string | null {
  const repetida = (mesma: (outra: PecaDaCondicao) => boolean): boolean => pecas.findIndex(mesma) !== indice
  if ((peca.tipo === 'gatilho' || peca.tipo === 'marca' || peca.tipo === 'anula') && repetida((outra) => outra.tipo === peca.tipo)) return 'Não vale: só a primeira peça desta conta.'
  if (peca.tipo !== 'atributo' || peca.atr !== ATRIBUTO_DO_ALCANCE) return null
  if (repetida((outra) => outra.tipo === 'atributo' && outra.atr === ATRIBUTO_DO_ALCANCE)) return 'Não vale: só a primeira peça no Alcance conta.'
  return (peca.faz === 'tira' || peca.faz === 'soma') && (peca.ritmo !== 'umaVez' || peca.conta !== 'fixo') ? 'No Alcance vale de uma vez e em casas: o ritmo e a % não contam.' : null
}

/** A frase da peça no cartão, com o que não vale nela no fim. */
function fraseDaPecaNoCartao(peca: PecaDaCondicao, indice: number, condicao: CondicaoMontada, contexto: ContextoDasFrases): FraseDaCondicao {
  const frase = frasePeca(peca, condicao, contexto)
  const naoVale = oQueNaoValeNaPeca(peca, indice, condicao.pecas)
  return naoVale === null ? frase : [...frase, corrido(` ${naoVale}`)]
}

/** As linhas do cartão, na ordem: as peças, o prazo, as saídas, quem a apaga e a regra do mapa. */
export function frasesDoCartao(condicao: CondicaoMontada, contexto: ContextoDasFrases = {}): LinhaDoCartao[] {
  const linhas = condicao.pecas.map((peca, indice): LinhaDoCartao => ({ de: 'peca', indice, familia: peca.tipo, frase: fraseDaPecaNoCartao(peca, indice, condicao, contexto) }))
  if (condicao.pecas.length === 0) linhas.push({ de: 'semPeca', frase: [corrido('Sem peça: o mestre narra o que ela faz.')] })
  linhas.push({ de: 'prazo', frase: frasePrazo(condicao.prazo) })
  condicao.saidas.forEach((saida, indice) => linhas.push({ de: 'saida', indice, frase: fraseSaida(saida) }))
  for (const outra of quemApaga(condicao, contexto)) {
    linhas.push({ de: 'apagadaPor', id: outra.id, frase: [corrido('Sai se ganhar '), pintado(outra.nome, 'selo'), corrido(` (está na Contra-condição de ${outra.nome}).`)] })
  }
  if (condicao.id === ID_DO_LENTO) linhas.push({ de: 'mapa', frase: [corrido('No mapa, anda metade do passo (a regra do Lento de sempre).')] })
  return linhas
}

/** A frase curta dos seletores (técnica, item, "Pôr selo"): a 1ª linha do cartão, em texto corrido. */
export function fraseCurta(condicao: CondicaoMontada, contexto: ContextoDasFrases = {}): string {
  const [primeira] = frasesDoCartao(condicao, contexto)
  return primeira === undefined ? '' : textoDaFrase(primeira.frase)
}

/** "O que aparece na batalha": até 4 linhas, a pastilha primeiro. */
export function naBatalha(condicao: CondicaoMontada): string[] {
  const linhas = ['A pastilha aparece no token, na ficha, na batalha e na tela do jogador.']
  const { pecas, saidas } = condicao
  if (pecas.some((peca) => peca.tipo === 'vez' && peca.quando === 'comeco' && peca.faz === 'tira' && peca.recurso === 'vida')) linhas.push('No começo da vez dele, o mestre recebe o lembrete "Aplicar / pular".')
  if (pecas.some((peca) => peca.tipo === 'bloqueio' && peca.itens.perdeVez === true)) linhas.push('Na vez dele, só "Passar a vez" fica liberado.')
  if (saidas.some((saida) => saida.tipo === 'teste')) linhas.push('No fim da vez dele, a batalha pede o teste (d20 + mod.).')
  if (saidas.some((saida) => saida.tipo === 'pagar')) linhas.push('Na vez dele aparece o botão "Tentar sair".')
  if (temPilha(condicao)) linhas.push('A pastilha mostra o número de pilhas.')
  if (pecas.some((peca) => peca.tipo === 'gatilho')) linhas.push('A pastilha mostra quantos turnos faltam para o gatilho.')
  if (pecas.some((peca) => peca.tipo === 'aura')) linhas.push('O mapa desenha o raio da aura em volta do token.')
  return linhas.slice(0, NA_BATALHA_MAX)
}

// ─── Avisos ────────────────────────────────────────────────────────────────

/** Um aviso do cartão; `impedeSalvar` = o editor não salva até resolver (sem nome, nome repetido, acima do teto). */
export interface AvisoDaCondicao {
  texto: string
  impedeSalvar: boolean
}

function prejudica(peca: PecaDaCondicao): boolean {
  switch (peca.tipo) {
    case 'vez':
      return peca.faz === 'tira'
    case 'atributo':
      return peca.faz !== 'soma'
    case 'danoCura':
      return (peca.recV ?? 0) > 0 || (peca.cauV ?? 0) < 0 || (peca.curaV ?? 0) < 0
    case 'bloqueio':
      return BLOQUEIOS_DA_CONDICAO.some((bloqueio) => bloqueio !== 'naoAlvo' && peca.itens[bloqueio] === true)
    case 'marca':
      return true
    case 'acoes':
      return (peca.simples ?? 0) < 0 || (peca.bonus ?? 0) < 0 || (peca.mov ?? 0) < 0
    default:
      return false
  }
}

function ajuda(peca: PecaDaCondicao): boolean {
  switch (peca.tipo) {
    case 'vez':
      return peca.faz === 'da'
    case 'atributo':
      return peca.faz === 'soma'
    case 'danoCura':
      return (peca.recV ?? 0) < 0 || (peca.cauV ?? 0) > 0 || (peca.curaV ?? 0) > 0 || peca.cddV !== undefined || peca.guarda !== undefined
    case 'bloqueio':
      return peca.itens.naoAlvo === true
    case 'anula':
      return true
    case 'acoes':
      return (peca.simples ?? 0) > 0 || (peca.bonus ?? 0) > 0 || (peca.mov ?? 0) > 0
    default:
      return false
  }
}

/** O aviso do nome: vazio ou repetido impedem; o de uma das 25 novas de fábrica só avisa (a criada vale no lugar dela, D5). */
function avisoDoNome(condicao: CondicaoMontada, todas: readonly CondicaoMontada[]): AvisoDaCondicao | null {
  const nome = condicao.nome.trim()
  if (nome === '') return { texto: 'Sem nome: dê um nome antes de salvar.', impedeSalvar: true }
  const chave = chaveDaCondicao(nome)
  const outra = todas.find((candidata) => candidata.id !== condicao.id && chaveDaCondicao(candidata.nome) === chave)
  if (outra === undefined) return null
  if (ehDaFabrica(outra.id) && !ehDeHoje(outra.id) && !ehDaFabrica(condicao.id)) return { texto: `"${nome}" é também o nome de uma de fábrica: pelo nome, vale a sua no lugar dela.`, impedeSalvar: false }
  return { texto: `Já existe uma condição chamada "${nome}": escolha outro nome.`, impedeSalvar: true }
}

const ATRIBUTO_DA_VELOCIDADE = 'velocidade'
const ATRIBUTO_DA_AGILIDADE = 'agilidade'
const ATRIBUTO_DO_ALCANCE = 'alcance'

function avisosDosTetos(condicao: CondicaoMontada): AvisoDaCondicao[] {
  const avisos: AvisoDaCondicao[] = []
  if (condicao.pecas.length > PECAS_DA_CONDICAO_MAX) avisos.push({ texto: `Mais de ${PECAS_DA_CONDICAO_MAX} peças: tire alguma antes de salvar.`, impedeSalvar: true })
  if (condicao.pecas.filter((peca) => peca.tipo === 'atributo').length > ATRIBUTOS_DA_CONDICAO_MAX) avisos.push({ texto: `Mais de ${ATRIBUTOS_DA_CONDICAO_MAX} peças Muda atributo: a batalha guarda ${ATRIBUTOS_DA_CONDICAO_MAX} por condição.`, impedeSalvar: true })
  if (condicao.saidas.length > SAIDAS_DA_CONDICAO_MAX) avisos.push({ texto: `Mais de ${SAIDAS_DA_CONDICAO_MAX} saídas: tire alguma antes de salvar.`, impedeSalvar: true })
  return avisos
}

function avisosDasPecas(condicao: CondicaoMontada, contexto: ContextoDasFrases): AvisoDaCondicao[] {
  const { pecas } = condicao
  const textos: string[] = []
  const bloqueio = pecas.find((peca): peca is PecaDaCondicaoDa<'bloqueio'> => peca.tipo === 'bloqueio')
  if (bloqueio !== undefined && bloqueio.itens.perdeVez === true && (bloqueio.itens.naoMove === true || bloqueio.itens.naoTecnica === true || bloqueio.itens.soSimples === true)) {
    textos.push('"Perde a vez" já impede andar, usar técnica e agir: os outros bloqueios da vez sobram.')
  }
  // Condições personalizáveis (D6): as pilhas mudam só as famílias do `pilhasMultiplicam` (ausente = a vez e o atributo).
  const multiplicada = (peca: PecaDaCondicao): boolean =>
    (peca.tipo === 'vez' && pilhaMultiplica(condicao, 'vez')) ||
    (peca.tipo === 'atributo' && (peca.faz === 'tira' || peca.faz === 'soma') && pilhaMultiplica(condicao, 'atributo')) ||
    (peca.tipo === 'danoCura' && pilhaMultiplica(condicao, 'danoCura'))
  if (temPilha(condicao) && !pecas.some(multiplicada)) {
    textos.push(
      condicao.prazo.pilhasMultiplicam === undefined
        ? 'Soma pilhas, mas só o Efeito na vez e o Muda atributo usam pilhas: aqui elas não mudam nada.'
        : 'Soma pilhas, mas nenhuma peça que as pilhas multiplicam está aqui: elas não mudam nada.',
    )
  }
  if (pecas.some((peca) => peca.tipo === 'marca' && peca.mult <= 1 && peca.vantagem !== true && !peca.desvDesv)) {
    textos.push('Marca sem efeito: não multiplica o dano, não dá vantagem e não faz desviar com desvantagem.')
  }
  if (pecas.some((peca) => peca.tipo === 'aura' && peca.cond === AURA_DESTA_MESMA && peca.espalha === true)) textos.push('Passa adiante sem limite: pode pegar o grupo todo.')
  if (pecas.some((peca) => peca.tipo === 'contra' && peca.apaga.includes(condicao.id))) textos.push('A Contra-condição apaga a própria condição.')
  if (pecas.some((peca) => peca.tipo === 'atributo' && (peca.faz === 'tira' || peca.faz === 'soma') && peca.v === 0)) textos.push('Muda atributo com 0: não muda nada.')
  const atributos = pecas.filter((peca): peca is PecaDaCondicaoDa<'atributo'> => peca.tipo === 'atributo')
  if (atributos.some((peca) => peca.atr === ATRIBUTO_DA_VELOCIDADE) && atributos.some((peca) => peca.atr === ATRIBUTO_DA_AGILIDADE)) {
    textos.push('Na batalha a Velocidade é a Agilidade: mexer nas duas soma as duas na Agilidade.')
  }
  const noAlcance = atributos.filter((peca) => peca.atr === ATRIBUTO_DO_ALCANCE)
  if (noAlcance.length > 1) textos.push('Mais de uma peça no Alcance: só a primeira vale.')
  if (noAlcance.some((peca) => (peca.faz === 'tira' || peca.faz === 'soma') && (peca.ritmo !== 'umaVez' || peca.conta !== 'fixo'))) textos.push('O Alcance muda só de uma vez e em casas: o ritmo e a % não valem nele.')
  if (pecas.filter((peca) => peca.tipo === 'gatilho').length > 1) textos.push('Mais de um "Depois de X turnos ou N pilhas": só o primeiro conta.')
  if (pecas.filter((peca) => peca.tipo === 'marca').length > 1) textos.push('Mais de uma Marca: só a primeira vale.')
  const todas = contexto.todas ?? LISTA_DA_FABRICA
  const existe = (id: string): boolean => todas.some((outra) => outra.id === id)
  if (pecas.some((peca) => (peca.tipo === 'aura' && peca.cond !== AURA_DESTA_MESMA && !existe(peca.cond)) || (peca.tipo === 'contra' && peca.apaga.some((id) => !existe(id))))) {
    textos.push('Uma peça cita uma condição que não existe mais: escolha outra.')
  }
  return textos.map((texto) => ({ texto, impedeSalvar: false }))
}

/** Os avisos do cartão: o nome, os tetos, o tipo que não bate com as peças, as peças que se anulam e a falta de saída. */
export function avisosDe(condicao: CondicaoMontada, contexto: ContextoDasFrases = {}): AvisoDaCondicao[] {
  const todas = contexto.todas ?? LISTA_DA_FABRICA
  const avisos: AvisoDaCondicao[] = []
  const doNome = avisoDoNome(condicao, todas)
  if (doNome !== null) avisos.push(doNome)
  avisos.push(...avisosDosTetos(condicao))
  const algumPrejudica = condicao.pecas.some(prejudica)
  const algumAjuda = condicao.pecas.some(ajuda)
  if (condicao.tipo === 'positiva' && algumPrejudica && !algumAjuda) avisos.push({ texto: 'Marcada como positiva, mas só prejudica: confira o tipo.', impedeSalvar: false })
  if (condicao.tipo === 'negativa' && algumAjuda && !algumPrejudica) avisos.push({ texto: 'Marcada como negativa, mas só ajuda: confira o tipo.', impedeSalvar: false })
  avisos.push(...avisosDasPecas(condicao, contexto))
  const semFim = condicao.prazo.modo === 'ateTirar' || condicao.prazo.modo === 'batalha'
  const saiSozinha = condicao.saidas.length > 0 || quemApaga(condicao, contexto).length > 0 || condicao.pecas.some((peca) => peca.tipo === 'gatilho' && peca.gatilho.aoDisparar === 'some')
  if (semFim && !saiSozinha) avisos.push({ texto: condicao.prazo.modo === 'ateTirar' ? 'Sem saída: só sai quando alguém tirar.' : 'Sem saída: dura a batalha inteira.', impedeSalvar: false })
  return avisos
}

/** Algum aviso impede salvar? */
export function temAvisoQueImpede(avisos: readonly AvisoDaCondicao[]): boolean {
  return avisos.some((aviso) => aviso.impedeSalvar)
}

// ─── O selo resultante (condições personalizáveis, D3: o texto é o que executa) ───

/** O que a frase do selo sabe em volta dele. */
export interface ContextoDoSelo {
  /** A condição de onde o selo saiu: o atributo da peça dá o nome ("Velocidade", e não a Agilidade do motor). Ausente = o nome do motor. */
  origem?: CondicaoMontada | null
  /** O nome do atributo (o id da peça ou do motor) no sistema da ficha; ausente = o nome da peça. */
  nomeDoAtributo?: (id: string) => string
}

/** A frase do selo em orações curtas (sem ponto, em minúscula): o que ele faz, depois como sai e o "se ganhar de novo". */
export interface FraseDoSelo {
  faz: FraseDaCondicao[]
  prazo: FraseDaCondicao[]
  /** O "se ganhar de novo" congelado; `null` = o selo não traz a regra (o comum, o "só o nome"). Quem põe sem passar por ele (a marca, a queda do Diminui, a Fadiga) não o cita. */
  deNovo: FraseDaCondicao | null
}

const ALVO_DO_DANO_NO_SELO = 'dano'
const ALVO_DA_REACAO_NO_SELO = 'reacao'

const NOME_DO_ESCOPO_DO_ALCANCE: Readonly<Record<EscopoDoAlcance, string>> = { tudo: '', armas: ' com armas', habilidades: ' nas técnicas', itens: ' com itens' }

/** A oração: a 1ª letra em minúscula e sem o ponto final (a frase de uma peça vira parte da lista do selo). */
function comoOracao(frase: FraseDaCondicao): FraseDaCondicao {
  const pedacos = [...frase]
  const ultimo = pedacos.at(-1)
  if (ultimo !== undefined && /[.]$/.test(ultimo.texto)) {
    const texto = ultimo.texto.replace(/\.$/, '')
    pedacos[pedacos.length - 1] = ultimo.tinta === undefined ? corrido(texto) : pintado(texto, ultimo.tinta)
  }
  const primeiro = pedacos[0]
  if (primeiro === undefined || primeiro.texto === '') return pedacos.filter((pedaco) => pedaco.texto !== '')
  const texto = `${primeiro.texto.charAt(0).toLocaleLowerCase('pt-BR')}${primeiro.texto.slice(1)}`
  pedacos[0] = primeiro.tinta === undefined ? corrido(texto) : pintado(texto, primeiro.tinta)
  return pedacos.filter((pedaco) => pedaco.texto !== '')
}

/** O nome do atributo do mod no selo: o da peça da condição de origem que caiu nele (a Velocidade é a Agilidade no motor), senão o do motor. */
function nomeDoAlvo(alvo: string, contexto: ContextoDoSelo): string {
  const daPeca = contexto.origem?.pecas.find((peca): peca is PecaDaCondicaoDa<'atributo'> => peca.tipo === 'atributo' && alvoNoMotor(peca.atr) === alvo)
  const id = daPeca?.atr ?? alvo
  if (id === ALVO_DO_DANO_NO_SELO) return 'Dano'
  if (id === ALVO_DA_REACAO_NO_SELO) return 'Reação'
  return contexto.nomeDoAtributo?.(id) ?? nomeDoAtributoDaPeca(id)
}

function oracaoDoMod(mod: ModDoSelo, contexto: ContextoDoSelo): FraseDaCondicao {
  return [pintado(`${sinal(mod.delta)} de ${nomeDoAlvo(mod.alvo, contexto)}`, mod.delta < 0 ? 'dano' : 'cura')]
}

/** "−5 de Força a cada vez dele, somando, até no máximo 15": a queda do selo (D10), na conta do motor (`QuedaDoSelo`). */
function oracaoDaQueda(queda: QuedaDoSelo, contexto: ContextoDoSelo): FraseDaCondicao[] {
  const porcento = queda.emPorcento === true ? '%' : ''
  const teto = queda.teto === undefined ? '' : `, até no máximo ${queda.teto}${porcento} no total`
  const vezes = queda.vezes === undefined || queda.vezes === 1 ? '' : `, até ${queda.vezes} vezes`
  const quando =
    queda.vezes === 1
      ? queda.desde === 0
        ? ' de uma vez'
        : ` uma vez só, na ${queda.desde}ª vez dele`
      : queda.desde === 0
        ? ` no acerto e em cada vez dele, somando${teto}${vezes}`
        : queda.desde === 1
          ? ` a cada vez dele, somando${teto}${vezes}`
          : ` a cada vez dele a partir da ${queda.desde}ª, somando${teto}${vezes}`
  return queda.passo.map((mod) => [corrido(mod.delta < 0 ? 'perde ' : 'ganha '), pintado(`${Math.abs(mod.delta)}${porcento} de ${nomeDoAlvo(mod.alvo, contexto)}`, mod.delta < 0 ? 'dano' : 'cura'), corrido(quando)])
}

function oracaoDoAlcance(alcance: MudancaDoAlcance): FraseDaCondicao {
  const onde = NOME_DO_ESCOPO_DO_ALCANCE[alcance.vale]
  const casas = (n: number): string => `${n} ${plural(n, 'casa', 'casas')}`
  if (alcance.mexe === 'teto') return [corrido(`alcança no máximo ${casas(alcance.n)}${onde}`)]
  return [corrido(`alcança ${casas(Math.abs(alcance.n))} a ${alcance.n < 0 ? 'menos' : 'mais'}${onde}`)]
}

/** Os bloqueios do selo, com as sub-opções congeladas (§1 linhas 12, 13 e 14: "Perde a vez" e "Não reage" juntos travam). */
function oracoesDosBloqueios(regras: RegrasDoSelo): FraseDaCondicao[] {
  const bloqueios = regras.bloqueios ?? []
  const desviaTira = regras.desviaTira
  const ligados = BLOQUEIOS_DA_CONDICAO.filter((bloqueio) => bloqueios.includes(bloqueio))
  const frases = frasesComTrava(ligados, (bloqueio): string => {
    if (bloqueio === 'naoDesvia' && desviaTira?.length === 1) {
      const [reacao] = desviaTira
      if (reacao !== undefined) return FRASE_DO_NAO_DESVIA_DE_UMA[reacao]
    }
    if (bloqueio === 'naoAlvo' && regras.alvoMas !== undefined) {
      const tambem = [...(regras.alvoMas.area === false ? ['nem em área'] : []), ...(regras.alvoMas.ajuda === false ? ['nem de ajuda'] : [])]
      if (tambem.length > 0) return `${FRASE_DO_BLOQUEIO.naoAlvo} (${tambem.join(', ')})`
    }
    return FRASE_DO_BLOQUEIO[bloqueio]
  })
  return frases.map((frase) => [corrido(frase)])
}

function oracaoDaMarca(selo: SeloDoGolpe): FraseDaCondicao[] {
  const vezes = selo.marcaVezes ?? MULT_DA_MARCA_MIN
  const dano: PedacoDaFrase[] = vezes > 1 ? [corrido('o próximo golpe nele dá '), pintado(`${vezes}× o dano`, 'dano')] : [corrido('o próximo golpe nele dá o dano normal')]
  const vantagem = selo.marcaVantagem === true ? ' e sai com vantagem (ele reage com desvantagem)' : ''
  const so = selo.marcaSo === undefined ? '' : `, ${fraseDoValeEm(selo.marcaSo)}`
  const de = selo.marcaDe === undefined ? '' : ', só para quem pôs'
  return [[...dano, corrido(`${vantagem}${so}${de}`)], ...(selo.marcaFica === true ? [] : [[corrido('a marca sai com esse golpe')]])]
}

function oracaoDaAura(aura: AuraDoSelo): FraseDaCondicao {
  return [corrido(`${FRASE_DE_QUEM_PEGA[aura.quem]} a até ${aura.casas} ${plural(aura.casas, 'casa', 'casas')} ficam `), pintado(aura.nome, 'selo'), corrido(`${aura.espalha === true ? ' e passam adiante' : ''}, enquanto estiverem perto`)]
}

function oracaoDaContra(contra: ContraDoSelo): FraseDaCondicao {
  const impede = contra.impede.length === 0 ? [] : [corrido('; enquanto durar, '), ...juntar(contra.impede.map((nome) => [pintado(nome, 'selo')])), corrido(contra.impede.length > 1 ? ' não pegam nele' : ' não pega nele')]
  return [corrido('ao entrar, apaga '), ...juntar(contra.apaga.map((nome) => [pintado(nome, 'selo')])), ...impede]
}

/** O dano, a cura e o recebido em % do selo (a regra de hoje e a congelada), na ordem das peças Dano e cura. */
function oracoesDoDanoECura(selo: SeloDoGolpe, regras: RegrasDoSelo | undefined): FraseDaCondicao[] {
  const oracoes: FraseDaCondicao[] = []
  const recebido = selo.regra?.danoRecebido
  if (recebido !== undefined && recebido !== 0) oracoes.push([corrido('toma '), pintado(`${sinal(recebido)}% de dano`, recebido > 0 ? 'dano' : 'cura')])
  for (const umTipo of regras?.danoPorTipo ?? []) oracoes.push([corrido('toma '), pintado(`${sinal(umTipo.porcento)}% de dano${deTipo(umTipo.tipo)}`, umTipo.porcento > 0 ? 'dano' : 'cura')])
  const causado = regras?.danoCausado
  if (causado !== undefined && causado !== 0) oracoes.push([corrido('causa '), pintado(`${sinal(causado)}% de dano`, causado < 0 ? 'dano' : 'cura')])
  const cura = selo.regra?.curaRecebida
  if (cura !== undefined && cura !== 0) oracoes.push([corrido('recebe '), pintado(cura === METADE ? 'metade da cura' : `${sinal(cura)}% de cura`, cura < 0 ? 'dano' : 'cura')])
  if (regras?.curaDoDano !== undefined) oracoes.push([corrido('recupera '), pintado(`${regras.curaDoDano}% do dano que causa`, 'cura'), corrido(', em vida')])
  return oracoes
}

/** O que o selo faz enquanto está nele, campo a campo do que a batalha executa. */
function oracoesDoQueFaz(selo: SeloDoGolpe, contexto: ContextoDoSelo): FraseDaCondicao[] {
  const { regras } = selo
  const faz: FraseDaCondicao[] = []
  if ((selo.pilhas ?? 1) > 1) faz.push([corrido(`com ${selo.pilhas ?? 1} pilhas`)])
  if (regras?.forca !== undefined) faz.push([corrido(`força ×${regras.forca}`)])
  if (regras !== undefined) faz.push(...oracoesDosBloqueios(regras))
  if (selo.regra?.reageComDesvantagem === true) faz.push([corrido(FRASE_DO_BLOQUEIO.reageDesv)])
  for (const mod of selo.mods ?? []) faz.push(oracaoDoMod(mod, contexto))
  for (const queda of [...(selo.queda === undefined ? [] : [selo.queda]), ...(regras?.quedasAMais ?? [])]) faz.push(...oracaoDaQueda(queda, contexto))
  for (const fica of regras?.ficaEm ?? []) faz.push([corrido(`${nomeDoAlvo(fica.alvo, contexto)} fica em `), pintado(String(fica.v), 'gasto')])
  for (const teto of regras?.noMaximo ?? []) faz.push([corrido(`${nomeDoAlvo(teto.alvo, contexto)} fica no máximo em `), pintado(String(teto.v), 'gasto')])
  if (selo.alcance !== undefined) faz.push(oracaoDoAlcance(selo.alcance))
  if (selo.porVez !== undefined) faz.push([corrido('perde '), pintado(`${selo.porVez} de vida`, 'dano'), corrido(' no começo de cada vez dele, direto (o mestre clica Aplicar)')])
  for (const efeito of regras?.vez ?? []) faz.push(comoOracao(fraseDaVez({ tipo: 'vez', ...efeito }, '')))
  if (selo.regenera !== undefined) faz.push([corrido('ganha '), pintado(`${selo.regenera.quanto} de ${selo.regenera.recurso === 'hp' ? 'vida' : 'SP'}`, 'cura'), corrido(' no fim de cada vez dele')])
  if (selo.drenaSp !== undefined) faz.push([corrido('perde '), pintado(`${selo.drenaSp.quanto} de SP`, 'gasto'), corrido(` no fim de cada vez dele${selo.drenaSp.paraQuemUsa > 0 ? `, e quem pôs ganha ${selo.drenaSp.paraQuemUsa}` : ''}`)])
  faz.push(...oracoesDoDanoECura(selo, regras))
  if (regras?.esquivaComDesvantagem === true) faz.push([corrido('desvia (Esquiva e Contra-ataque) com desvantagem')])
  if (selo.marca === true) faz.push(...oracaoDaMarca(selo))
  for (const ataque of regras?.atacaCom ?? []) faz.push(comoOracao(fraseDoAtaque({ tipo: 'ataque', ...ataque })))
  for (const deslocamento of regras?.deslocamento ?? []) faz.push([pintado(comMinusculaNoTexto(textoDoDeslocamento(deslocamento.porcento, deslocamento.etiqueta)), 'selo')])
  if (regras?.acoes !== undefined && textoDasAcoes(regras.acoes) !== '') faz.push([corrido('na vez: '), pintado(textoDasAcoes(regras.acoes), 'selo')])
  if (regras?.anula !== undefined) faz.push(comoOracao(fraseDoAnula({ tipo: 'anula', ...regras.anula })))
  for (const aura of regras?.auras ?? []) faz.push(comoOracao(oracaoDaAura(aura)))
  if (regras?.contra !== undefined) faz.push(oracaoDaContra(regras.contra))
  if (regras?.agarra !== undefined && partesDoAgarra(regras.agarra).length > 0) faz.push([corrido(`agarrão: ${partesDoAgarra(regras.agarra).join('; ')}`)])
  if (regras?.gatilho !== undefined) faz.push(comoOracao(fraseDoGatilho({ tipo: 'gatilho', gatilho: regras.gatilho })))
  for (const nota of regras?.notas ?? []) faz.push([corrido(`lembra (o app não aplica): ${nota.replace(/\.$/, '')}`)])
  return faz
}

function comMinusculaNoTexto(texto: string): string {
  return `${texto.charAt(0).toLocaleLowerCase('pt-BR')}${texto.slice(1)}`
}

/** Como o selo sai antes do prazo e o "se ganhar de novo" que ele congelou. */
function oracoesDoPrazo(selo: SeloDoGolpe): FraseDaCondicao[] {
  const { regras } = selo
  const prazo: FraseDaCondicao[] = []
  // Condições personalizáveis (§1 linha 16): o "tira com ajuda" faz o selo sair com qualquer golpe (`selosQueSaemNoGolpe`), mesmo posto com turnos.
  if (regras?.tiraComAjuda === true) prazo.push([corrido('sai no próximo golpe que tomar, até um de ajuda')])
  else if (selo.saiNoProximoGolpe === true) prazo.push([corrido('sai no próximo golpe que tomar')])
  for (const saida of regras?.saidas ?? []) prazo.push(comoOracao(fraseSaida(saida)))
  if (regras?.contaNaVezDeQuemPos === true) prazo.push([corrido('os turnos contam na vez de quem pôs')])
  if (regras?.umAlvo === true) prazo.push([corrido('um alvo por vez (pôr em outro tira do anterior)')])
  return prazo
}

/** O "se ganhar de novo" que o selo congelou; o prazo só recomeça no selo com turnos. */
function oracaoDoDeNovo(selo: SeloDoGolpe): FraseDaCondicao | null {
  const { regras } = selo
  if (regras === undefined) return null
  if (regras.deNovo === 'pilha') return [corrido(`se ganhar de novo, soma uma pilha (até ${regras.tetoDePilhas ?? TETO_DE_PILHAS_PADRAO})`)]
  return [corrido(regras.deNovo === 'renova' && selo.turnos !== null ? 'se ganhar de novo, o prazo recomeça' : 'se ganhar de novo, nada muda')]
}

/**
 * D3: a frase do selo RESULTANTE, o que a batalha executa: o selo do pedido com a condição escolhida já traduzida
 * (`pedidoComACondicao`, lib/condicoes/seloResultante.ts) ou o selo da batalha. Cita só o que está no selo: o desligado
 * não aparece, e o que veio calado pelo nome (o -10 de Velocidade do Congelado) aparece. O selo "só o nome" diz só os
 * números próprios dele. Uma função só para a técnica, o tipo do golpe, as peças, a forma e o item.
 */
export function fraseDoSelo(selo: SeloDoGolpe, contexto: ContextoDoSelo = {}): FraseDoSelo {
  return { faz: oracoesDoQueFaz(selo, contexto), prazo: oracoesDoPrazo(selo), deNovo: oracaoDoDeNovo(selo) }
}

/** As orações do selo em texto corrido, na ordem: o que faz, como sai e o "se ganhar de novo". */
export function textoDoSeloResultante(frase: FraseDoSelo): string[] {
  return [...frase.faz, ...frase.prazo, ...(frase.deNovo === null ? [] : [frase.deNovo])].map(textoDaFrase)
}
