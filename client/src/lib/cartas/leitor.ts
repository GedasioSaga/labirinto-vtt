/**
 * A LEITURA DOS BARALHOS E DAS MESAS DE CARTAS do `adventure.json` (22/12/2026, item 43): entrada torta sai sozinha e nunca
 * derruba a aventura. A mesma carta em dois lugares fica só no primeiro. Quem confere se o baralho ainda tem a carta é a
 * loja das cartas: a mesa é lida sem os baralhos, que moram noutra chave. Pura.
 */
import { textoAparado } from '../../documentos/leituraBasica'
import { limitarNaFaixa, type Faixa } from '../../regras/faixa'
import { lerCorDoAmbiente } from '../corDoAmbiente'
import { ehTextoAte, isRecord } from '../fio/validar'
import { ehRefDeMidia } from '../midia'
import {
  REGRAS_DE_FABRICA,
  type Baralho,
  type CartaDoBaralho,
  type CartaEmJogo,
  type CartaNaMesa,
  type FiguraDaCarta,
  type MaoDeCartas,
  type MesaDeCartas,
  type NaipeDeCarta,
  type RegrasDasCartas,
} from './tipos'

export const TETO_DE_BARALHOS = 24
/** Cartas diferentes num baralho, e o total com as cópias (que é também o teto de cartas numa mesa). */
export const TETO_DE_CARTAS_DIFERENTES = 200
export const TETO_DE_CARTAS_NO_TOTAL = 400
export const TETO_DE_MESAS_DE_CARTAS = 4
export const TETO_DE_MAOS = 16
export const NOME_DO_BARALHO_MAX = 60
export const TEXTO_DA_CARTA_MAX = 240
const VALOR_DA_CARTA_MAX = 3
const ID_MAX = 80

export const COPIAS_DA_CARTA: Faixa = { minimo: 1, maximo: 20, padrao: 1 }
export const MAXIMO_NA_MAO: Faixa = { minimo: 0, maximo: 60, padrao: 0 }
export const VERSO_PADRAO = '#7a2e2e'

const NAIPES: readonly NaipeDeCarta[] = ['copas', 'ouros', 'espadas', 'paus']

const ehId = (valor: unknown): valor is string => ehTextoAte(valor, 1, ID_MAX)
const lista = (valor: unknown): readonly unknown[] => (Array.isArray(valor) ? valor : [])

/** Também a figura que chega à página (`net/campanha/protocoloDaCampanha.ts`). */
export function lerFigura(valor: unknown): FiguraDaCarta | null {
  if (!isRecord(valor)) return null
  switch (valor.tipo) {
    case 'naipe': {
      const naipe = NAIPES.find((n) => n === valor.naipe)
      const numero = textoAparado(valor.valor, VALOR_DA_CARTA_MAX)
      return naipe === undefined || numero === '' ? null : { tipo: 'naipe', naipe, valor: numero }
    }
    case 'curinga':
      return { tipo: 'curinga' }
    case 'imagem':
      return ehRefDeMidia(valor.imagem) ? { tipo: 'imagem', imagem: valor.imagem } : null
    case 'texto': {
      const texto = textoAparado(valor.texto, TEXTO_DA_CARTA_MAX)
      return texto === '' ? null : { tipo: 'texto', texto }
    }
    default:
      return null
  }
}

function lerCarta(valor: unknown): CartaDoBaralho | null {
  if (!isRecord(valor) || !ehId(valor.id)) return null
  const figura = lerFigura(valor.figura)
  if (figura === null) return null
  const copias = typeof valor.copias === 'number' ? limitarNaFaixa(valor.copias, COPIAS_DA_CARTA) : 1
  return { id: valor.id, nome: textoAparado(valor.nome, NOME_DO_BARALHO_MAX), figura, ...(copias === 1 ? {} : { copias }) }
}

function lerCartasDoBaralho(valor: unknown): CartaDoBaralho[] {
  const vistas = new Set<string>()
  const cartas: CartaDoBaralho[] = []
  let total = 0
  for (const bruta of lista(valor)) {
    if (cartas.length >= TETO_DE_CARTAS_DIFERENTES) break
    const carta = lerCarta(bruta)
    if (carta === null || vistas.has(carta.id)) continue
    const quantas = carta.copias ?? 1
    if (total + quantas > TETO_DE_CARTAS_NO_TOTAL) continue
    total += quantas
    vistas.add(carta.id)
    cartas.push(carta)
  }
  return cartas
}

/** `Adventure.baralhos`; nenhum bom = `undefined`. O baralho sem carta fica: é o que o mestre ainda está montando. */
export function lerBaralhos(valor: unknown): Baralho[] | undefined {
  const vistos = new Set<string>()
  const baralhos: Baralho[] = []
  for (const bruto of lista(valor)) {
    if (baralhos.length >= TETO_DE_BARALHOS) break
    if (!isRecord(bruto) || !ehId(bruto.id) || vistos.has(bruto.id)) continue
    const nome = textoAparado(bruto.nome, NOME_DO_BARALHO_MAX)
    if (nome === '') continue
    vistos.add(bruto.id)
    const verso = ehRefDeMidia(bruto.verso) ? bruto.verso : (lerCorDoAmbiente(bruto.verso) ?? VERSO_PADRAO)
    baralhos.push({ id: bruto.id, nome, verso, cartas: lerCartasDoBaralho(bruto.cartas) })
  }
  return baralhos.length === 0 ? undefined : baralhos
}

/** Lê as cartas em jogo de UMA mesa: a de `n` repetido, ou acima do teto da mesa, não entra de novo. */
function leitorDeCartasEmJogo() {
  const vistas = new Set<string>()
  const umaCarta = (valor: unknown): CartaEmJogo | null => {
    if (!isRecord(valor) || !ehId(valor.n) || !ehId(valor.carta)) return null
    if (vistas.has(valor.n) || vistas.size >= TETO_DE_CARTAS_NO_TOTAL) return null
    vistas.add(valor.n)
    return { n: valor.n, carta: valor.carta }
  }
  return {
    cartas: (valor: unknown): CartaEmJogo[] => lista(valor).map(umaCarta).filter((carta): carta is CartaEmJogo => carta !== null),
    naMesa: (valor: unknown): CartaNaMesa[] =>
      lista(valor).flatMap((bruta) => {
        const carta = umaCarta(bruta)
        // Sem `aberta: true` ela conta como fechada: o torto nunca mostra a carta de ninguém.
        return carta === null || !isRecord(bruta) ? [] : [{ ...carta, aberta: bruta.aberta === true, de: ehId(bruta.de) ? bruta.de : null }]
      }),
  }
}

function lerRegras(valor: unknown): RegrasDasCartas {
  const bruto = isRecord(valor) ? valor : {}
  const sim = (chave: Exclude<keyof RegrasDasCartas, 'maximoNaMao'>): boolean => {
    const lido = bruto[chave]
    return typeof lido === 'boolean' ? lido : REGRAS_DE_FABRICA[chave]
  }
  return {
    jogadorCompra: sim('jogadorCompra'),
    jogadorJoga: sim('jogadorJoga'),
    jogadorDescarta: sim('jogadorDescarta'),
    jogadorPassa: sim('jogadorPassa'),
    mostraQuantas: sim('mostraQuantas'),
    reembaralhaSozinho: sim('reembaralhaSozinho'),
    maximoNaMao: typeof bruto.maximoNaMao === 'number' ? limitarNaFaixa(bruto.maximoNaMao, MAXIMO_NA_MAO) : MAXIMO_NA_MAO.padrao,
  }
}

function lerMaos(valor: unknown, cartas: (valor: unknown) => CartaEmJogo[]): MaoDeCartas[] {
  const donos = new Set<string>()
  const maos: MaoDeCartas[] = []
  for (const bruta of lista(valor)) {
    if (maos.length >= TETO_DE_MAOS) break
    if (!isRecord(bruta) || !ehId(bruta.dono) || donos.has(bruta.dono)) continue
    donos.add(bruta.dono)
    maos.push({ dono: bruta.dono, nome: textoAparado(bruta.nome, NOME_DO_BARALHO_MAX), cartas: cartas(bruta.cartas) })
  }
  return maos
}

/** `Adventure.mesa.cartas`; nenhuma boa = `null` (a chave não é gravada). */
export function lerMesasDeCartas(valor: unknown): MesaDeCartas[] | null {
  const vistas = new Set<string>()
  const mesas: MesaDeCartas[] = []
  for (const bruta of lista(valor)) {
    if (mesas.length >= TETO_DE_MESAS_DE_CARTAS) break
    if (!isRecord(bruta) || !ehId(bruta.id) || vistas.has(bruta.id) || !ehId(bruta.baralhoId)) continue
    vistas.add(bruta.id)
    const { cartas, naMesa } = leitorDeCartasEmJogo()
    mesas.push({
      id: bruta.id,
      baralhoId: bruta.baralhoId,
      nome: textoAparado(bruta.nome, NOME_DO_BARALHO_MAX),
      aberta: bruta.aberta === true,
      monte: cartas(bruta.monte),
      maos: lerMaos(bruta.maos, cartas),
      maoDoMestre: cartas(bruta.maoDoMestre),
      mesa: naMesa(bruta.mesa),
      descarte: cartas(bruta.descarte),
      regras: lerRegras(bruta.regras),
    })
  }
  return mesas.length === 0 ? null : mesas
}
