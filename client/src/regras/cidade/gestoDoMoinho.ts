/**
 * UM MOINHO NA MÃO: pôr onde ele clicou, mover, girar, mudar o tamanho, parar as pás, copiar e apagar. A casa que nasceu sozinha no chão dele
 * sai e volta quando ele sai dali; rua, muro, água e casa que o mestre mexeu seguram o moinho, e a recusa diz qual deles foi. O Construtor e A
 * cidade chamam os mesmos gestos daqui. Pura.
 */
import { caixaDosPontos, comprimento, curto, distanciaAoTrecho, entre, type Ponto } from './contas'
import { LUGARES_PARA_MOINHO, TAMANHO_DO_MOINHO, VENTO_DE_FABRICA } from './estilo'
import { abrirEEncher } from './gestosDaRua'
import { comLugares, PARTE_EM_TERRA, pesDoMoinho, SECO } from './gestosDosMoinhos'
import { aguaEm } from './mar/campo'
import { campoDaCena } from './mar/campoDaCena'
import { MARCA_DA_PONTE, MARCAS, medidaDoModelo, MODELO, X, Y } from './modelos'
import { abrirMoinho, fecharMoinho, rumoCurto, type Moinho } from './moinho'
import { semMudar, type ResultadoDoGesto } from './resultado'
import { linhaDaMuralha, RAIO_DO_MOINHO, type CenaDaCidade } from './terreno'

export interface JeitoDoMoinho {
  readonly tam: number
  readonly rumo: number
  readonly parado: boolean
}
export type GestoDoMoinho =
  /** Sem `tam`, o de costume da cidade, ou o maior que couber ali. */
  | { readonly tipo: 'porMoinho'; readonly em: Ponto; readonly como?: Partial<JeitoDoMoinho> }
  | { readonly tipo: 'mudarMoinho'; readonly id: number; readonly muda: Partial<JeitoDoMoinho> & { readonly em?: Ponto } }
  /** A cópia nasce ao lado, no lugar mais perto em que couber. */
  | { readonly tipo: 'copiarMoinho'; readonly id: number }
  | { readonly tipo: 'tirarMoinho'; readonly id: number }

const SUMIU = 'Este moinho não está mais no mapa.'
const CHEIO = `Este mapa já tem ${LUGARES_PARA_MOINHO} moinhos, o máximo.`
const SEM_LADO = 'Não há lugar ao lado para outro moinho igual.'
const [DA_BEIRA, DA_RUA, DO_MURO, DA_SALA] = [1, 0.2, 0.4, 0.5]
/** O canto da casa raramente aponta para o moinho: a roda dela é um pouco menor que a diagonal. */
const DA_CASA = 0.8
const PASSO = 0.05
/** Entre o moinho e a cópia cabem as pás dos dois, em casas do tamanho 1; não cabendo, mais longe. */
const ENTRE_OS_DOIS = 29
const MAIS_LONGE = [1, 1.3, 1.7, 2.2, 3]
const LADOS = 8

const emPorcento = (tam: number): string => `${Math.round(tam * 100)}%`

/** Quanto chão livre há em volta de um ponto, e o que o segura. */
type Medidor = (em: Ponto) => { readonly raio: number; readonly motivo: string }
function medidor(cena: CenaDaCidade): Medidor {
  const campo = campoDaCena(cena)
  return ([x, y]) => {
    let livre = { raio: Infinity, motivo: '' }
    const aperta = (raio: number, motivo: string): void => {
      if (raio < livre.raio) livre = { raio, motivo }
    }
    const naLinha = (p: readonly Ponto[], folga: number, motivo: string): void => {
      for (let k = 0; k < Math.max(1, p.length - 1); k += 1) aperta(distanciaAoTrecho(x, y, ...p[k], ...(p[k + 1] ?? p[k])) - folga, motivo)
    }
    if (cena.terreno !== undefined) aperta(Math.min(x, y, cena.terreno.largura - x, cena.terreno.altura - y) - DA_BEIRA, 'o mapa acaba logo ali')
    if (campo !== null) aperta((-aguaEm(campo, x, y) - SECO) / PARTE_EM_TERRA, 'há água perto demais')
    for (const r of cena.ruas) if (r.obra?.feitio !== 'quebramar' && r.linha.length > 0) naLinha(r.linha, r.largura / 2 + DA_RUA, 'há uma rua perto demais')
    for (const m of cena.muralhas ?? []) naLinha(linhaDaMuralha(m), m.largura / 2 + DO_MURO, 'a muralha passa perto demais')
    for (const { p, r, passageiro } of cena.barrado.linhas) if (passageiro !== true && p.length > 0) naLinha(p, r, 'há uma parede ou um objeto perto demais')
    for (const { p } of cena.barrado.areas) if (p.length > 0) naLinha([...p, p[0]], DA_SALA, 'há uma sala perto demais')
    for (const c of cena.casas) {
      if ((c[MARCAS] & ~MARCA_DA_PONTE) !== 0) aperta(comprimento(c[X] - x, c[Y] - y) - (comprimento(...medidaDoModelo(c[MODELO])) / 2) * DA_CASA, 'há uma casa que você mexeu perto demais')
    }
    // As pás passam por cima: entre duas torres basta caber a varanda de cada uma.
    for (const [, mx, my, tam] of cena.moinhos?.lugares ?? []) aperta(comprimento(mx - x, my - y) - RAIO_DO_MOINHO * tam, 'há outro moinho perto demais')
    return livre
  }
}

interface Aperto {
  readonly motivo: string
  /** O maior tamanho que cabe ali; 0 = nenhum. */
  readonly cabe: number
  readonly frase: string
}
/** `null` = cabe. */
function aperto(medir: Medidor, em: Ponto, tam: number): Aperto | null {
  const { raio, motivo } = medir(em)
  if (raio >= RAIO_DO_MOINHO * tam - 1e-6) return null
  const maior = curto(Math.floor(raio / RAIO_DO_MOINHO / PASSO + 1e-6) * PASSO)
  const cabe = maior < TAMANHO_DO_MOINHO.minimo ? 0 : maior
  return { motivo, cabe, frase: `O moinho não cabe aqui: ${motivo}.${cabe === 0 ? '' : ` Com ${emPorcento(cabe)} do tamanho, cabe.`}` }
}

const jeitoGeral = ({ moinhos }: CenaDaCidade): { readonly tamanho: number; readonly vento: number } => moinhos ?? { tamanho: TAMANHO_DO_MOINHO.padrao, vento: VENTO_DE_FABRICA }
const noTamanho = (tam: number): number => curto(entre(tam, TAMANHO_DO_MOINHO.minimo, TAMANHO_DO_MOINHO.maximo))

function por(cena: CenaDaCidade, em: Ponto, como: Partial<JeitoDoMoinho>): ResultadoDoGesto {
  const ha = cena.moinhos?.lugares ?? []
  if (ha.length >= LUGARES_PARA_MOINHO) return semMudar(cena, CHEIO)
  const pedido = noTamanho(como.tam ?? jeitoGeral(cena).tamanho)
  const preso = aperto(medidor(cena), em, pedido)
  // Quem só clicou aceita o que couber; a cópia e o colado têm o tamanho do original.
  if (preso !== null && (como.tam !== undefined || preso.cabe === 0)) return semMudar(cena, preso.frase)
  const tam = preso?.cabe ?? pedido
  const novo = fecharMoinho({ id: cena.proximo, x: curto(em[0]), y: curto(em[1]), tam, rumo: rumoCurto(como.rumo ?? 0), parado: como.parado === true, mexido: true })
  const r = abrirEEncher(comLugares({ ...cena, proximo: cena.proximo + 1 }, [...ha, novo], jeitoGeral(cena)), [], [pesDoMoinho(novo)], 'O moinho')
  return { ...semMudar(cena), ...r, avisos: [...r.avisos, ...(preso === null ? [] : [`O moinho ficou com ${emPorcento(tam)} do tamanho: ${preso.motivo}.`])] }
}

function aoLado(cena: CenaDaCidade, { x, y, tam, rumo, parado }: Moinho): ResultadoDoGesto {
  const medir = medidor(cena)
  for (const vezes of MAIS_LONGE) {
    for (let k = 0; k < LADOS; k += 1) {
      const a = (k * Math.PI * 2) / LADOS
      const em: Ponto = [x + Math.cos(a) * ENTRE_OS_DOIS * tam * vezes, y + Math.sin(a) * ENTRE_OS_DOIS * tam * vezes]
      if (aperto(medir, em, tam) === null) return por(cena, em, { tam, rumo, parado })
    }
  }
  return semMudar(cena, SEM_LADO)
}

export function fazerGestoDoMoinho(cena: CenaDaCidade, g: GestoDoMoinho): ResultadoDoGesto {
  if (g.tipo === 'porMoinho') return por(cena, g.em, g.como ?? {})
  const ha = cena.moinhos?.lugares ?? []
  const antes = ha.find(([id]) => id === g.id)
  if (antes === undefined) return semMudar(cena, SUMIU)
  const outros = comLugares(cena, ha.filter((m) => m !== antes), jeitoGeral(cena))
  if (g.tipo === 'tirarMoinho') return { ...semMudar(cena), ...abrirEEncher(outros, [pesDoMoinho(antes)], [], 'O moinho') }
  const m = abrirMoinho(antes)
  if (g.tipo === 'copiarMoinho') return aoLado(cena, m)
  const [x, y] = (g.muda.em ?? [m.x, m.y]).map(curto)
  const tam = g.muda.tam === undefined ? m.tam : noTamanho(g.muda.tam)
  const novo = fecharMoinho({ id: m.id, x, y, tam, rumo: rumoCurto(g.muda.rumo ?? m.rumo), parado: g.muda.parado ?? m.parado, mexido: true })
  const comEle = comLugares(cena, ha.map((v) => (v === antes ? novo : v)), jeitoGeral(cena))
  const andou = x !== m.x || y !== m.y
  // Girar e parar não tocam em chão nenhum: só o desenho dele se refaz.
  if (!andou && tam === m.tam) return { ...semMudar(comEle), mexida: caixaDosPontos([[x, y]]) }
  const preso = andou || tam > m.tam ? aperto(medidor(outros), [x, y], tam) : null
  if (preso !== null) return semMudar(cena, preso.frase)
  return { ...semMudar(cena), ...abrirEEncher(comEle, [pesDoMoinho(antes)], [pesDoMoinho(novo)], 'O moinho') }
}
