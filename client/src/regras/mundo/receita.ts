/** A RECEITA INTEIRA numa linha: a semente e as escolhas em palavras e, se ele desenhou ou mudou nomes, o resto num código no fim. */
import type { EscolhasDoMundo, EstiloDoMundo, MundoDaCena } from '../../types/mapa/mundo'
import { entre, repartir } from './base'
import { AO_TROCAR, ESCOLHAS, LISTA_DE_ESTILOS, deFabricaNoTamanho, escolhasDe } from './escolhas'
import { SEMENTE_MAXIMA, lerFeitoPeloMestre, type FeitoPeloMestre } from './leitura'

const MARCA = 'mao='
const MINUTOS_DO_DIA = 24 * 60
/** O que vai no código do fim. Pino, brasão e cidade guardada ficam: são desta campanha, e não do mundo. */
const DO_MESTRE = ['gestos', 'soltos', 'nomes', 'reinos', 'pecas', 'segredos', 'notas', 'conhecido', 'grupo', 'ligas', 'faixa', 'ritmo'] as const // `as const`: trava os nomes dos campos, não afrouxa tipo

export type ReceitaLida = { erro: string } | { erro?: undefined; semente: number; escolhas: EscolhasDoMundo; estilo: EstiloDoMundo | null; feito: FeitoPeloMestre }

/** O traço da mão perde os pontos que ninguém vê: metade do tamanho, mesmo desenho. */
export const enxugar = (pts: readonly number[], passo = 7): number[] => (pts.length < 6 ? [...pts] : [...repartir(new Float32Array(pts), passo)]).map((v) => Math.round(v * 2) / 2)

const emTexto = (v: boolean | number | string): string => (v === true ? 'sim' : v === false ? 'nao' : String(v))
/** Uma linha que refaz o mundo em qualquer mesa: só vai o que é diferente de fábrica. O desenho à mão não cabe nela. */
export function receitaEmTexto({ semente, escolhas, estilo }: Pick<MundoDaCena, 'semente' | 'escolhas' | 'estilo'>): string {
  const partes = [escolhas.tamanho, String(semente), `estilo=${estilo}`]
  for (const e of ESCOLHAS) if (e.id !== 'tamanho' && escolhas[e.id] !== (AO_TROCAR[escolhas.tamanho][e.id] ?? e.padrao)) partes.push(`${e.id}=${emTexto(escolhas[e.id])}`)
  return partes.join(' ')
}
function lerReceita(linha: string): ReceitaLida {
  const partes = linha.trim().split(/\s+/).filter(Boolean), primeira = partes[0]
  const tamanho = primeira === 'continente' || primeira === 'mundi' ? primeira : null
  if (tamanho) partes.shift()
  const semente = Number(partes.shift())
  if (!Number.isInteger(semente) || semente < 0 || semente > SEMENTE_MAXIMA) return { erro: 'A semente é um número inteiro, como 20265.' }
  const trocas: Record<string, unknown> = {}
  let estilo: EstiloDoMundo | null = null
  for (const p of partes) {
    const [id, v = ''] = p.split('='), e = ESCOLHAS.find((x) => x.id === id), oEstilo = LISTA_DE_ESTILOS.find((x) => x === v)
    if (id === 'estilo' && oEstilo) { estilo = oEstilo; continue }
    if (!e) return { erro: `Não entendi "${p}". Confira se a receita foi colada inteira.` }
    if (e.tipo === 'liga') trocas[id] = v === 'sim'
    else if (e.tipo === 'lista') { if (!e.opcoes.some(([o]) => o === v)) return { erro: `"${v}" não é uma opção de ${e.nome}.` }; trocas[id] = v }
    else { const n = Number(v); if (v === '' || !Number.isFinite(n)) return { erro: `"${p}" devia ter um número.` }; trocas[id] = entre(n, e.min, e.max) }
  }
  return { semente, escolhas: escolhasDe(trocas, deFabricaNoTamanho(tamanho ?? 'continente')), estilo, feito: {} }
}

const vazio = (v: unknown): boolean => v === null || v === undefined || v === 0 || (Array.isArray(v) ? v.length === 0 : typeof v === 'object' && Object.keys(v).length === 0)
export function guardar(cena: MundoDaCena): string {
  const linha = receitaEmTexto(cena), resto: Record<string, unknown> = {}
  for (const id of DO_MESTRE) if (!vazio(cena[id])) resto[id] = cena[id]
  // A lista vazia também é dele: quer dizer que ele tirou todos os navios e monstros.
  if (cena.soltos) resto.soltos = cena.soltos
  // O tempo de viagem vai em dias, a medida que a receita sempre usou.
  if (cena.minutos) resto.dias = Math.round((cena.minutos / MINUTOS_DO_DIA) * 100) / 100
  if (vazio(resto)) return linha
  let b = ''
  for (const v of new TextEncoder().encode(JSON.stringify(resto))) b += String.fromCharCode(v)
  return `${linha} ${MARCA}${btoa(b).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}`
}
export function abrir(texto: string): ReceitaLida {
  const partes = texto.trim().split(/\s+/), i = partes.findIndex((p) => p.startsWith(MARCA)), codigo = i >= 0 ? partes.splice(i, 1)[0].slice(MARCA.length) : ''
  const lida = lerReceita(partes.join(' '))
  if (lida.erro !== undefined || !codigo) return lida
  try {
    const b = atob(codigo.replaceAll('-', '+').replaceAll('_', '/')), dados: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))))
    const { pinos: _pinos, brasoes: _brasoes, sementesDasCidades: _sementes, ...feito } = lerFeitoPeloMestre(dados)
    const dias = typeof dados === 'object' && dados !== null && 'dias' in dados && typeof dados.dias === 'number' && dados.dias > 0 && dados.dias < 1e6 ? dados.dias : 0
    return { ...lida, feito: { ...feito, ...(dias && { minutos: Math.round(dias * MINUTOS_DO_DIA) }) } }
  } catch { return { erro: 'O fim da receita, onde fica o desenho à mão, veio cortado. Copie a linha inteira de novo.' } }
}
