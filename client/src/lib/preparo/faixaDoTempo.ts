import type { CalendarioDaCampanha, MesDoCalendario } from '../../regras/calendario/tipos'
import { compararTitulos } from './enciclopedia'
import { ANO_EXTREMO, mesSemNome, nomeDoMes, type LinhaDaCampanha, type NivelDaData } from './linhaDoTempo'
import { estaNaLixeira } from './lixeira'
import type { Era, Evento, TipoDeVerbete, Verbete } from './tipos'

/**
 * A FAIXA DO TEMPO SEM TELA (27/12/2026): os MESMOS eventos da linha do tempo,
 * de lado. Aqui a data vira lugar (px de mundo, antes do zoom) e o lugar vira
 * data; nada é gravado, e nada novo entra em `tempo.json`.
 *
 * - O ano com evento tem largura cheia; os anos sem evento encolhem num vazio
 *   ("137 anos"), senão uma campanha de séculos seria só espaço.
 * - "Trilha" é cada linha separada por personagem, lugar ou facção.
 *   (`Tempo.faixas` e `Evento.faixa` são campos antigos, sem uso.)
 * - Recebe a linha já filtrada pelos segredos: o ano que só tem segredo
 *   escondido cai no vazio, sem deixar buraco.
 */

/** A largura de um ano com evento, em px de mundo. */
const ANO = 200
/** O começo do ano é "o ano, sem mês"; o começo do mês é "o mês, sem dia". */
const SEM_MES = 0.14
const SEM_DIA = 0.1
const ENTRE_ERAS = ANO * 0.15
const ERA_SEM_EVENTO = ANO * 1.2
/** Anos à vontade antes do primeiro e depois do último evento de cada era: é para lá que se arrasta para uma data nova. */
const ANOS_DE_FOLGA = 10
/** Mês e dia escritos à mão no arquivo não esticam a régua sem fim. */
const TETO_DA_REGUA = 60

export interface DataNaFaixa {
  readonly era: string
  readonly ano: number
  readonly mes?: number
  readonly dia?: number
}

/** O que há num ponto da faixa: uma data, ou uma era que ainda não tem ano nenhum. */
export type LugarNaFaixa = ({ readonly t: 'data' } & DataNaFaixa) | { readonly t: 'era'; readonly era: string }

export type DataDeHoje = Required<Pick<DataNaFaixa, 'ano' | 'mes' | 'dia'>>

interface Trecho {
  readonly era: string
  readonly x0: number
  readonly x1: number
  /** Um ano cheio; os anos vazios de `de` a `ate`; ou a era inteira, sem ano. */
  readonly oQue: { readonly t: 'ano'; readonly ano: number } | { readonly t: 'vazio'; readonly de: number; readonly ate: number } | { readonly t: 'era' }
}

export interface EraNaRegua {
  readonly era: Era
  readonly x0: number
  readonly x1: number
}

export interface Regua {
  readonly trechos: readonly Trecho[]
  readonly eras: readonly EraNaRegua[]
  readonly largura: number
  readonly meses: readonly MesDoCalendario[]
  /** Onde cada mês começa e acaba, em fração do ano. */
  readonly beirasDosMeses: readonly { readonly de: number; readonly ate: number }[]
  /** O hoje do mapa, já na era dele; `null` = sem hoje, ou sem era onde pôr. */
  readonly hoje: Required<DataNaFaixa> | null
}

// ─── Os meses ────────────────────────────────────────────────────────────────

export const MESES_SEM_CALENDARIO: readonly MesDoCalendario[] = Array.from({ length: 12 }, (_, indice) => ({ nome: mesSemNome(indice + 1), dias: 31 }))

/** Os meses do calendário do mapa, ou 12 de 31 dias; com lugar para todo mês e dia que já está num evento. */
export function mesesDaFaixa(calendario: Pick<CalendarioDaCampanha, 'meses'> | null, eventos: readonly Evento[]): MesDoCalendario[] {
  const meses = (calendario?.meses ?? MESES_SEM_CALENDARIO).map(({ nome, dias }) => ({ nome, dias }))
  for (const { quando } of eventos) {
    if (quando.mes === undefined) continue
    while (meses.length < Math.min(quando.mes, TETO_DA_REGUA)) meses.push({ nome: mesSemNome(meses.length + 1), dias: 31 })
    const mes = meses[quando.mes - 1]
    if (mes !== undefined && quando.dia !== undefined) mes.dias = Math.max(mes.dias, Math.min(quando.dia, TETO_DA_REGUA))
  }
  return meses
}

/** "14 de Brasamora de 1524", "mês 3, dia 14 de 1524" sem nome de mês, "1524" sem mês. */
export function dataPorExtenso({ ano, mes, dia }: Omit<DataNaFaixa, 'era'>, meses: readonly MesDoCalendario[]): string {
  if (mes === undefined) return String(ano)
  const nome = nomeDoMes(mes, meses)
  if (dia === undefined) return `${nome || mesSemNome(mes)} de ${ano}`
  return nome === '' ? `${mesSemNome(mes)}, dia ${dia} de ${ano}` : `${dia} de ${nome} de ${ano}`
}

// ─── A régua ─────────────────────────────────────────────────────────────────

/** A última era cujos anos contêm este; senão a última que começou antes dele; senão a última da linha. */
export function eraDoHoje({ eras }: Pick<LinhaDaCampanha, 'eras'>, ano: number): string | null {
  const comecouAntes = eras.filter(({ anos }) => (anos[0]?.ano ?? Number.POSITIVE_INFINITY) <= ano)
  const contem = comecouAntes.filter(({ anos }) => (anos.at(-1)?.ano ?? Number.NEGATIVE_INFINITY) >= ano)
  return (contem.at(-1) ?? comecouAntes.at(-1) ?? eras.at(-1))?.era.id ?? null
}

function larguraDoVazio(anos: number): number {
  return ANO * Math.min(0.3 * anos, 0.6 + 0.2 * Math.log10(anos))
}

export function montarRegua(linha: Pick<LinhaDaCampanha, 'eras'>, meses: readonly MesDoCalendario[], hoje: DataDeHoje | null): Regua {
  const trechos: Trecho[] = []
  const eras: EraNaRegua[] = []
  const eraDeHoje = hoje === null ? null : eraDoHoje(linha, hoje.ano)
  let x = 0
  const por = (era: string, largura: number, oQue: Trecho['oQue']) => {
    trechos.push({ era, x0: x, x1: x + largura, oQue })
    x += largura
  }
  const vazio = (era: string, de: number, ate: number) => {
    if (ate >= de) por(era, larguraDoVazio(ate - de + 1), { t: 'vazio', de, ate })
  }
  for (const { era, anos } of linha.eras) {
    if (eras.length > 0) x += ENTRE_ERAS
    const x0 = x
    const cheios = new Set(anos.map(({ ano }) => ano))
    if (hoje !== null && era.id === eraDeHoje) cheios.add(hoje.ano)
    const emOrdem = [...cheios].sort((a, b) => a - b)
    const [primeiro] = emOrdem
    if (primeiro === undefined) por(era.id, ERA_SEM_EVENTO, { t: 'era' })
    else {
      let anterior = Math.max(-ANO_EXTREMO, primeiro - ANOS_DE_FOLGA) - 1
      for (const ano of emOrdem) {
        vazio(era.id, anterior + 1, ano - 1)
        por(era.id, ANO, { t: 'ano', ano })
        anterior = ano
      }
      vazio(era.id, anterior + 1, Math.min(ANO_EXTREMO, anterior + ANOS_DE_FOLGA))
    }
    eras.push({ era, x0, x1: x })
  }
  const diasDoAno = meses.reduce((soma, mes) => soma + mes.dias, 0)
  let corridos = 0
  const beirasDosMeses = meses.map(({ dias }) => {
    const de = SEM_MES + (1 - SEM_MES) * (corridos / diasDoAno)
    corridos += dias
    return { de, ate: SEM_MES + (1 - SEM_MES) * (corridos / diasDoAno) }
  })
  return { trechos, eras, largura: x, meses, beirasDosMeses, hoje: hoje === null || eraDeHoje === null ? null : { ...hoje, era: eraDeHoje } }
}

/** Onde, dentro de um ano (0 a 1), fica o meio do dia, do "mês sem dia" ou do "ano sem mês". */
function fracaoNoAno({ meses, beirasDosMeses }: Regua, mes: number | undefined, dia: number | undefined): number {
  if (mes === undefined) return SEM_MES / 2
  const indice = Math.min(Math.max(mes, 1), meses.length) - 1
  const beiras = beirasDosMeses[indice]
  const doMes = meses[indice]
  if (beiras === undefined || doMes === undefined) return SEM_MES / 2
  const noMes = dia === undefined ? SEM_DIA / 2 : SEM_DIA + ((1 - SEM_DIA) * (Math.min(Math.max(dia, 1), doMes.dias) - 0.5)) / doMes.dias
  return beiras.de + (beiras.ate - beiras.de) * noMes
}

/** O lugar de uma data, em px de mundo; `null` = a régua não tem este ano. */
export function xDaData(regua: Regua, { era, ano, mes, dia }: DataNaFaixa): number | null {
  for (const trecho of regua.trechos) {
    if (trecho.era !== era) continue
    const { oQue, x0, x1 } = trecho
    if (oQue.t === 'ano' && oQue.ano === ano) return x0 + (x1 - x0) * fracaoNoAno(regua, mes, dia)
    if (oQue.t === 'vazio' && ano >= oQue.de && ano <= oQue.ate) return x0 + ((x1 - x0) * (ano - oQue.de + 0.5)) / (oQue.ate - oQue.de + 1)
  }
  return null
}

function trechoEm({ trechos }: Regua, x: number): Trecho | null {
  let perto: Trecho | null = null
  let menor = Number.POSITIVE_INFINITY
  for (const trecho of trechos) {
    const longe = Math.max(trecho.x0 - x, x - trecho.x1, 0)
    if (longe < menor) {
      menor = longe
      perto = trecho
    }
    if (longe === 0) break
  }
  return perto
}

/** A data de um lugar, até onde o zoom mostra; entre duas eras, a da mais perto. `null` = régua sem era nenhuma. */
export function dataEm(regua: Regua, x: number, nivel: NivelDaData): LugarNaFaixa | null {
  const trecho = trechoEm(regua, x)
  if (trecho === null) return null
  const { era, oQue, x0, x1 } = trecho
  if (oQue.t === 'era') return { t: 'era', era }
  const fracao = Math.min(Math.max((x - x0) / (x1 - x0), 0), 1)
  if (oQue.t === 'vazio') return { t: 'data', era, ano: Math.min(oQue.ate, oQue.de + Math.floor(fracao * (oQue.ate - oQue.de + 1))) }
  const { ano } = oQue
  if (nivel === 'eras' || nivel === 'anos' || fracao < SEM_MES) return { t: 'data', era, ano }
  const achado = regua.beirasDosMeses.findIndex(({ ate }) => fracao < ate)
  const indice = achado === -1 ? regua.meses.length - 1 : achado
  const beiras = regua.beirasDosMeses[indice]
  const mes = regua.meses[indice]
  if (beiras === undefined || mes === undefined) return { t: 'data', era, ano }
  const noMes = (fracao - beiras.de) / (beiras.ate - beiras.de)
  if (nivel === 'meses' || noMes < SEM_DIA) return { t: 'data', era, ano, mes: indice + 1 }
  return { t: 'data', era, ano, mes: indice + 1, dia: Math.min(mes.dias, Math.floor(((noMes - SEM_DIA) / (1 - SEM_DIA)) * mes.dias) + 1) }
}

/** O que o zoom mostra, e até onde o arrasto muda a data. */
export function nivelDaVista(z: number): NivelDaData {
  if (z < 0.3) return 'eras'
  if (z < 3) return 'anos'
  return z < 28 ? 'meses' : 'dias'
}

// ─── Aonde chegar com o zoom ─────────────────────────────────────────────────

/** Até onde a data de um evento tem de estar escrita para ele servir de destino. */
export type DetalheDaData = Exclude<NivelDaData, 'eras'>

/** A peça mais perto de `x` entre as que têm a data até este detalhe; `null` = nenhuma. */
export function maisPertoDe<T extends { readonly x: number; readonly quando: Pick<Evento['quando'], 'mes' | 'dia'> }>(pecas: readonly T[], ate: DetalheDaData, x: number): T | null {
  const servem = pecas.filter(({ quando }) => ate === 'anos' || (quando.mes !== undefined && (ate === 'meses' || quando.dia !== undefined)))
  return servem.reduce<T | null>((perto, peca) => (perto === null || Math.abs(peca.x - x) < Math.abs(perto.x - x) ? peca : perto), null)
}

/** O meio da janela desta largura que mostra `alvo` e o maior número de vizinhos dele; no empate, a que o deixa mais no meio. */
export function meioComVizinhos(xs: readonly number[], alvo: number, largura: number): number {
  let melhor = { quantos: 0, meio: alvo }
  for (const de of xs) {
    if (de > alvo || de < alvo - largura) continue
    const dentro = xs.filter((x) => x >= de && x <= de + largura)
    const meio = (de + Math.max(...dentro)) / 2
    if (dentro.length > melhor.quantos || (dentro.length === melhor.quantos && Math.abs(meio - alvo) < Math.abs(melhor.meio - alvo))) melhor = { quantos: dentro.length, meio }
  }
  return melhor.meio
}

// ─── As trilhas ──────────────────────────────────────────────────────────────

export type SepararPor = 'nada' | Extract<TipoDeVerbete, 'personagem' | 'lugar' | 'faccao'>

export interface Trilha {
  /** O verbete dela; vazio = a trilha única, ou a de quem não tem nenhum. */
  readonly id: string
  readonly nome: string
  readonly eventos: readonly Evento[]
}

const SEM_NENHUM: Record<Exclude<SepararPor, 'nada'>, string> = { personagem: 'Sem personagem', lugar: 'Sem lugar', faccao: 'Sem facção' }

/** Uma trilha para cada verbete daquele tipo (quem tem mais eventos vem antes) e, no fim, a dos eventos sem nenhum. O evento de dois entra nas duas. */
export function trilhasDe(emOrdem: readonly Evento[], separar: SepararPor, verbetes: ReadonlyMap<string, Verbete>): Trilha[] {
  if (separar === 'nada') return [{ id: '', nome: '', eventos: emOrdem }]
  const deQuem = new Map<string, { verbete: Verbete; eventos: Evento[] }>()
  const semNenhum: Evento[] = []
  for (const evento of emOrdem) {
    let tem = false
    for (const id of new Set(evento.verbetes)) {
      const verbete = verbetes.get(id)
      if (verbete === undefined || verbete.tipo !== separar || estaNaLixeira(verbete)) continue
      tem = true
      const trilha = deQuem.get(id)
      if (trilha === undefined) deQuem.set(id, { verbete, eventos: [evento] })
      else trilha.eventos.push(evento)
    }
    if (!tem) semNenhum.push(evento)
  }
  const trilhas = [...deQuem.values()]
    .sort((a, b) => b.eventos.length - a.eventos.length || compararTitulos(a.verbete.titulo, b.verbete.titulo))
    .map(({ verbete, eventos }): Trilha => ({ id: verbete.id, nome: verbete.titulo, eventos }))
  return semNenhum.length === 0 ? trilhas : [...trilhas, { id: '', nome: SEM_NENHUM[separar], eventos: semNenhum }]
}

export interface PecaNaPilha {
  readonly id: string
  readonly x: number
  readonly linha: number
  /** Os eventos que não couberam e ficaram atrás desta peça (o "+N"). */
  readonly atras: readonly string[]
}

/**
 * Põe as peças em linhas sem uma cobrir a outra, da esquerda para a direita.
 * Primeiro tenta a linha em que a peça já estava (`antes`), para o zoom não as
 * embaralhar; sem linha livre, ela se junta à última peça da última linha.
 */
export function empilhar(pecas: readonly { readonly id: string; readonly x: number }[], largura: number, linhas: number, antes: ReadonlyMap<string, number>): PecaNaPilha[] {
  const postas: { id: string; x: number; linha: number; atras: string[] }[] = []
  const ultimas: ((typeof postas)[number] | undefined)[] = Array.from({ length: Math.max(1, linhas) }, () => undefined)
  const livre = (linha: number, x: number) => linha < ultimas.length && x >= (ultimas[linha]?.x ?? Number.NEGATIVE_INFINITY) + largura
  for (const { id, x } of [...pecas].sort((a, b) => a.x - b.x)) {
    const deAntes = antes.get(id)
    const linha = deAntes !== undefined && livre(deAntes, x) ? deAntes : ultimas.findIndex((_, indice) => livre(indice, x))
    if (linha === -1) ultimas.at(-1)?.atras.push(id)
    else {
      const peca = { id, x, linha, atras: [] }
      ultimas[linha] = peca
      postas.push(peca)
    }
  }
  return postas
}

// ─── O que a régua escreve ───────────────────────────────────────────────────

export interface MarcaDaRegua {
  readonly chave: string
  readonly t: 'ano' | 'mes' | 'dia' | 'vazio'
  /** Em px da tela. */
  readonly x: number
  readonly largura: number
  readonly texto: string
}

const LETRA = 7
const PASSOS = [1, 2, 5]
const CABE_UM_ANO = 48
const CABE_UM_DIA = 20
/** Dois riscos mais juntos que isto viram um borrão. */
const RISCO_A_RISCO = 6

function passoQueCabe(larguraDeUm: number): number {
  for (let dezena = 1; dezena <= ANO_EXTREMO; dezena *= 10) {
    for (const passo of PASSOS) if (passo * dezena * larguraDeUm >= CABE_UM_ANO) return passo * dezena
  }
  return ANO_EXTREMO
}

function nomeQueCabe(nome: string, mes: number, largura: number): string {
  if (largura >= nome.length * LETRA + 12) return nome
  if (largura < 26) return ''
  return nome === mesSemNome(mes) ? String(mes) : nome.slice(0, 3)
}

/** O nome acompanha a beirada da tela enquanto o trecho dele passa: de bem perto, o começo do ano fica longe dela. */
function naBeira(x: number, largura: number, texto: string): { x: number; largura: number } {
  const preso = Math.max(x, Math.min(0, x + largura - (texto.length * LETRA + 12)))
  return { x: preso, largura: x + largura - preso }
}

function marcasDoVazio(marcas: MarcaDaRegua[], { era, x0 }: Trecho, de: number, ate: number, x: number, largura: number, tela: number): void {
  const anos = ate - de + 1
  const texto = anos === 1 ? '1 ano' : `${anos} anos`
  // O tanto de anos fica no meio do que se vê do vazio, e não no meio dele, que pode estar longe da tela.
  const [inicio, fim] = [Math.max(x, 0), Math.min(x + largura, tela)]
  if (fim - inicio >= texto.length * LETRA + 8) marcas.push({ chave: `v${era}:${x0}`, t: 'vazio', x: inicio, largura: fim - inicio, texto })
  const deUm = largura / anos
  const passo = passoQueCabe(deUm)
  const primeiro = Math.max(Math.ceil(de / passo), Math.ceil((de - x / deUm - passo) / passo)) * passo
  for (let ano = primeiro; ano <= ate; ano += passo) {
    const lugar = x + (ano - de) * deUm
    if (lugar > tela) return
    // O escrito não encosta no ano cheio que vem logo depois.
    if (lugar + CABE_UM_ANO * 0.8 <= x + largura) marcas.push({ chave: `a${era}:${ano}`, t: 'ano', x: lugar, largura: passo * deUm, texto: String(ano) })
  }
}

function marcasDoAno(marcas: MarcaDaRegua[], regua: Regua, era: string, ano: number, x: number, largura: number, tela: number, nivel: NivelDaData): void {
  regua.beirasDosMeses.forEach(({ de, ate }, indice) => {
    const doMes = { x: x + de * largura, largura: (ate - de) * largura }
    const mes = regua.meses[indice]
    if (mes === undefined || doMes.x > tela || doMes.x + doMes.largura < 0) return
    const texto = nomeQueCabe(mes.nome, indice + 1, doMes.largura)
    marcas.push({ chave: `m${era}:${ano}:${indice}`, t: 'mes', ...naBeira(doMes.x, doMes.largura, texto), texto })
    if (nivel !== 'dias') return
    const deUm = (doMes.largura * (1 - SEM_DIA)) / mes.dias
    const passo = deUm >= CABE_UM_DIA ? 1 : 5
    for (let dia = passo; dia <= mes.dias; dia += passo) {
      const lugar = doMes.x + doMes.largura * SEM_DIA + (dia - 1) * deUm
      if (lugar <= tela && lugar + deUm >= 0) marcas.push({ chave: `d${era}:${ano}:${indice}:${dia}`, t: 'dia', x: lugar, largura: deUm, texto: String(dia) })
    }
  })
}

/** Só o que está à vista: anos, meses, dias e quantos anos há em cada vazio. */
export function marcasDaRegua(regua: Regua, vista: { readonly x: number; readonly z: number }, larguraDaTela: number): MarcaDaRegua[] {
  const marcas: MarcaDaRegua[] = []
  const nivel = nivelDaVista(vista.z)
  let ultimoRisco = Number.NEGATIVE_INFINITY
  let ultimoTexto = Number.NEGATIVE_INFINITY
  for (const trecho of regua.trechos) {
    const x = trecho.x0 * vista.z + vista.x
    const largura = (trecho.x1 - trecho.x0) * vista.z
    if (x + largura < 0) continue
    if (x > larguraDaTela) break
    if (trecho.oQue.t === 'vazio') marcasDoVazio(marcas, trecho, trecho.oQue.de, trecho.oQue.ate, x, largura, larguraDaTela)
    if (trecho.oQue.t !== 'ano' || x - ultimoRisco < RISCO_A_RISCO) continue
    const texto = String(trecho.oQue.ano)
    const cabe = x - ultimoTexto >= texto.length * LETRA + 12
    marcas.push({ chave: `a${trecho.era}:${texto}`, t: 'ano', ...naBeira(x, largura, texto), texto: cabe ? texto : '' })
    ultimoRisco = x
    if (cabe) ultimoTexto = x
    if (nivel === 'meses' || nivel === 'dias') marcasDoAno(marcas, regua, trecho.era, trecho.oQue.ano, x, largura, larguraDaTela, nivel)
  }
  return marcas
}
