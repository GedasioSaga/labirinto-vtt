/**
 * A RECEITA DA CIDADE (P58): uma linha de texto que ergue a mesma cidade em qualquer mapa com espaço, com o tipo, a semente e só o que
 * difere do de fábrica: `arquipelago 123456 quantas=12 forma=atol estilo=branca luz=0.4`. `cheia=5000` é a do botão de encher. O que o
 * mestre mudou à mão no mapa não cabe nela. Porte de `docs/design/cidades/fonte/escolhas/receita.js`. Pura.
 */
import type { BotaoDaCidade, CidadePronta, EscolhasDaCidade } from '../../types/mapa/cidade'
import type { TipoDaCidade } from '../../types/mapa/cidadeDoMar'
import type { FormatoDaCidade } from '../../types/mapa/formatoDaCidade'
import type { QualTerreno } from '../../types/mapa/terrenoDaCidade'
import { isRecord } from '../../lib/fio/validar'
import { TERRENOS, terrenoDeFabrica } from './emVolta/escolhasDoTerreno'
import { fabricaDoFormato, formatosDoTipo, lerCara } from './formatos/escolhas'
import { ESTILO_DE_FABRICA, LUZES_DE_FABRICA, MOINHOS_DE_FABRICA } from './estilo'
import { COR_DA_HORA_DE_FABRICA } from '../luz/corDaHora'
import { TIPOS_DE_CIDADE, comOTipo } from './mar/escolhas'
import { ESCOLHAS_DA_CIDADE, TETO_DA_SEMENTE, escolhasLidas } from './pronta/escolhas'

export type ReceitaDaCidade = Pick<CidadePronta, 'semente' | 'escolhas' | 'botao'>
/** Uma escolha na receita: `nome=valor`, e onde ela mora em `EscolhasDaCidade`. */
interface Campo {
  readonly nome: string
  readonly caminho: readonly [grupo: string, dentro?: string]
  readonly valor: string
}

/** As escolhas do tipo da cidade vão sem o nome do grupo: `forma`, e não `ilhas.forma`. */
const GRUPOS_DO_TIPO: ReadonlySet<string> = new Set(['costa', 'ilhas', 'noMar', 'imperio'])
const NOME_CURTO: Readonly<Record<string, string>> = { luzes: 'luz', corDaHora: 'hora', tamanhoDaPronta: 'tamanho', ruasAcesas: 'ruas' }
const COM_ESTILO = 'estilo=branca'
/** Vem antes das réguas do terreno: é ele que diz quais existem. */
const COM_TERRENO = 'terreno='
const COM_FORMATO = 'formato='
/** A cara de um bairro: `vinho-80-grade`, com `auto` no que o sorteio decide e `-sem` no bairro sem casas. */
const SEM_CASAS = 'sem'
const carasEmTexto = (caras: readonly unknown[]): string => caras.map((v) => {
  const c = lerCara(v)
  return c === null ? 'auto' : [c.cor ?? 'auto', c.aperto ?? 'auto', c.traca ?? 'auto', ...(c.semCasas === true ? [SEM_CASAS] : [])].join('-')
}).join(',')
const carasDoTexto = (texto: string): unknown => (texto === '' ? [] : texto.split(',').map((cara) => {
  const [cor, aperto, traca, sem] = cara.split('-')
  return cara === 'auto' ? null : { cor, aperto: emValor(aperto ?? 'auto'), traca, semCasas: sem === SEM_CASAS }
}))

const emTexto = (v: unknown): string => (v === true ? 'sim' : v === false ? 'nao' : v === null ? 'auto' : Array.isArray(v) ? v.join(',') : String(v))
function emValor(texto: string): unknown {
  if (texto === 'sim' || texto === 'nao') return texto === 'sim'
  if (texto === 'auto') return null
  return texto !== '' && Number.isFinite(Number(texto)) ? Number(texto) : texto
}

const partesDe = (v: unknown): readonly [string, unknown][] => (isRecord(v) ? Object.entries(v) : [])
const camposDe = (escolhas: EscolhasDaCidade): readonly Campo[] => partesDe(escolhas).flatMap(([grupo, v]): Campo[] => {
  // As muralhas da capital são as dela, no grupo do tipo. A que tem formato conta as voltas dele, com outro nome.
  const daCapital = grupo === 'muralhas' && escolhas.tipo === 'imperio'
  if (grupo === 'tipo' || v === undefined || (daCapital && escolhas.formato === undefined)) return []
  if (daCapital) return [{ nome: 'voltas', caminho: [grupo], valor: emTexto(v) }]
  if (!isRecord(v)) return [{ nome: (NOME_CURTO[grupo] ?? grupo).toLowerCase(), caminho: [grupo], valor: emTexto(v) }]
  return partesDe(v).filter(([, dele]) => dele !== undefined).map(([dentro, dele]) => ({ nome: `${GRUPOS_DO_TIPO.has(grupo) ? '' : `${grupo}.`}${dentro}`.toLowerCase(), caminho: [grupo, dentro], valor: grupo === 'formato' && Array.isArray(dele) ? carasEmTexto(dele) : emTexto(dele) }))
})

/** A cidade deste tipo sem nenhuma escolha do mestre, com tudo o que se pode escolher nela. */
const deFabrica = (tipo: TipoDaCidade | 'murada', qual: QualTerreno = 'deserto', formato?: FormatoDaCidade): EscolhasDaCidade => (
  { ...comOTipo(ESCOLHAS_DA_CIDADE, tipo, {}), luzes: LUZES_DE_FABRICA, ruasAcesas: 0, corDaHora: COR_DA_HORA_DE_FABRICA, ...(formato === undefined ? {} : { formato: fabricaDoFormato(formato) }), terreno: terrenoDeFabrica(qual), ...(tipo === 'imperio' ? {} : { estilo: ESTILO_DE_FABRICA, moinhos: MOINHOS_DE_FABRICA }) }
)

export function receitaEmTexto({ semente, botao, escolhas }: ReceitaDaCidade): string {
  const { tipo = 'murada', casas, estilo, terreno, formato } = escolhas
  const jaSeSabe = new Map(camposDe(deFabrica(tipo, terreno?.qual, formato?.qual)).map(({ nome, valor }) => [nome, valor]))
  // Quantas casas o Encher pede vai em `cheia`; o tamanho da pronta só vale na murada, e sem o Encher.
  const calados = new Set(['casas', 'terreno.qual', 'formato.qual', ...(botao === 'encher' || tipo !== 'murada' || formato !== undefined ? ['tamanho'] : [])])
  const mudadas = camposDe({ ...escolhas, luzes: escolhas.luzes ?? 0, corDaHora: escolhas.corDaHora ?? 0 }).filter(({ nome, valor }) => !calados.has(nome) && jaSeSabe.get(nome) !== valor)
  return [tipo, semente, ...(botao === 'encher' ? [`cheia=${casas}`] : []), ...(formato === undefined ? [] : [`${COM_FORMATO}${formato.qual}`]), ...(estilo === undefined ? [] : [COM_ESTILO]), ...(terreno === undefined ? [] : [`${COM_TERRENO}${terreno.qual}`]), ...mudadas.map(({ nome, valor }) => `${nome}=${valor}`)].join(' ')
}

/** Há mais do que um número no texto: é uma receita, e não a semente. */
export const pareceReceita = (texto: string): boolean => /[a-z=]/i.test(texto)

/** A cidade da receita, ou o que está errado nela, com o pedaço que não se entendeu. */
export function lerReceita(texto: string): ReceitaDaCidade | { readonly erro: string } {
  const naoEntendi = (parte: string): { readonly erro: string } => ({ erro: `Não entendi "${parte}". Confira se a receita foi colada inteira.` })
  const [doTipo = '', numero = '', ...partes] = texto.trim().toLowerCase().split(/\s+/)
  const tipo = TIPOS_DE_CIDADE.find((t) => t.id === doTipo)?.id
  if (tipo === undefined) return { erro: `A receita começa pelo tipo da cidade: ${TIPOS_DE_CIDADE.map((t) => t.id).join(', ')}. Confira se ela foi colada inteira.` }
  const semente = Number(numero)
  if (numero === '' || !Number.isInteger(semente) || semente < 0 || semente >= TETO_DA_SEMENTE) return { erro: `Depois do tipo vem a semente, um número inteiro como 123456. Veio "${numero}".` }

  const qual = TERRENOS.find((t) => partes.includes(`${COM_TERRENO}${t.id}`))?.id
  const formato = formatosDoTipo(tipo === 'murada' ? undefined : tipo).find((f) => partes.includes(`${COM_FORMATO}${f.id}`))?.id
  const conhecidos = new Map(camposDe(deFabrica(tipo, qual === 'grama' ? undefined : qual, formato)).filter(({ caminho }) => caminho[0] !== 'terreno' || (qual !== undefined && qual !== 'grama')).map((c) => [c.nome, c]))
  const cru: Record<string, unknown> = { tipo, luzes: LUZES_DE_FABRICA, corDaHora: COR_DA_HORA_DE_FABRICA, ...(qual === undefined || qual === 'grama' ? {} : { terreno: { qual } }), ...(formato === undefined ? {} : { formato: { qual: formato } }) }
  const pedidos: { readonly parte: string; readonly nome: string; readonly valor: unknown }[] = []
  let botao: BotaoDaCidade = 'pronta'
  for (const parte of partes) {
    if (parte === COM_ESTILO) {
      cru.estilo = isRecord(cru.estilo) ? cru.estilo : {}
      continue
    }
    if ((qual !== undefined && parte === `${COM_TERRENO}${qual}`) || (formato !== undefined && parte === `${COM_FORMATO}${formato}`)) continue
    const [pedido, escrito = ''] = parte.split('=')
    if (pedido === 'cheia') botao = 'encher'
    const nome = pedido === 'cheia' ? 'casas' : pedido
    const campo = pedido === 'casas' ? undefined : conhecidos.get(nome)
    if (campo === undefined) return naoEntendi(parte)
    const [grupo, dentro] = campo.caminho
    const deCaras = grupo === 'formato' && dentro === 'caras'
    const valor = deCaras ? carasDoTexto(escrito) : grupo === 'telhados' ? escrito.split(',') : emValor(escrito)
    const dele = cru[grupo]
    cru[grupo] = dentro === undefined ? valor : { ...(isRecord(dele) ? dele : {}), [dentro]: valor }
    pedidos.push({ parte, nome, valor: deCaras ? escrito : valor })
  }
  const escolhas = escolhasLidas(cru)
  // A leitura do arquivo troca o que não entende pelo de fábrica e puxa o número para dentro da régua: se mudou, a receita está errada ali.
  const lidos = new Map(camposDe(escolhas).map(({ nome, valor }) => [nome, valor]))
  const torta = pedidos.find(({ nome, valor }) => lidos.get(nome)?.toLowerCase() !== emTexto(valor))
  return torta === undefined ? { semente, botao, escolhas } : naoEntendi(torta.parte)
}
