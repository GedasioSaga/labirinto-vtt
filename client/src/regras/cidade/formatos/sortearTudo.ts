/**
 * SORTEAR TUDO (P66): um formato com as escolhas dele, um terreno e as ruas acesas ou não. O mesmo número dá o mesmo sorteio, e as
 * escolhas saem na ordem do protótipo aprovado, porque a posição de cada uma entra na conta. O Período da sessão é do mestre: não muda. Puro.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { EscolhasDoFormato } from '../../../types/mapa/formatoDaCidade'
import { limitarNaFaixa } from '../../faixa'
import { sorte } from '../contas'
import { TERRENOS, terrenoDeFabrica } from '../emVolta/escolhasDoTerreno'
import { RUAS_ACESAS_DE_FABRICA } from '../estilo'
import { AVENIDAS, ESTILOS_DO_IMPERIO, FABRICA_DO_IMPERIO } from '../imperio/estilos'
import { QUANTAS_RUAS_GRANDES } from '../pronta/escolhas'
import { ENTRADAS, MARGENS, PONTES, comOFormato, ehACidadeDeSempre, fabricaDoFormato, formatosDoTipo, riosDoFormato, valeNoFormato } from './escolhas'
import { semAsDeAntes } from './noCartao'
import { sempreMurado } from './qualFormato'

/** As que não mudam sempre mudam com esta chance. */
const TROCA = 0.55
const GRAMA = 0.4
const DE_DIA = 0.5
/** A régua de 0 a 1 sai longe das pontas. */
const DO_MEIO = [0.15, 0.85] as const // as const: um par, e não uma lista
const HORAS = 3
const TRACADOS_NA_ORDEM = ['sorteado', 'redonda', 'grade', 'torta'] as const // as const: os nomes são os do tipo das escolhas

export function sortearTudo(escolhas: EscolhasDaCidade, numero: number): EscolhasDaCidade {
  const { tipo } = escolhas
  const h = (...k: readonly number[]): number => sorte(numero, 77, ...k)
  let k = -1
  /** A escolha que não vale neste formato também ocupa o lugar dela na conta. */
  const daVez = (): ((i: number) => number) => {
    k += 1
    const esta = k
    return (i) => h(esta, i)
  }
  const pular = (quantas: number): void => { k += quantas }
  const daLista = <T>(vale: boolean, lista: readonly T[], sempre = false): T | undefined => {
    const d = daVez()
    return !vale || (!sempre && d(0) > TROCA) ? undefined : lista[Math.floor(d(1) * lista.length)]
  }
  const entre = (vale: boolean, [de, ate]: readonly [number, number], passo: number, sempre = false): number | undefined => {
    const d = daVez()
    return !vale || (!sempre && d(0) > TROCA) ? undefined : Number((Math.round((de + d(1) * (ate - de)) / passo) * passo).toFixed(2))
  }
  const liga = (vale: boolean, chance: number): boolean | undefined => {
    const d = daVez()
    return vale ? d(1) < chance : undefined
  }

  let f = fabricaDoFormato(daLista(true, formatosDoTipo(tipo).map((o) => o.id), true) ?? 'centro')
  const vale = (qual: keyof EscolhasDoFormato): boolean => valeNoFormato(qual, f, tipo)
  const por = <C extends keyof EscolhasDoFormato>(qual: C, valor: EscolhasDoFormato[C] | undefined): void => {
    if (valor !== undefined) f = { ...f, [qual]: valor }
  }
  por('circulos', entre(vale('circulos'), [2, 5], 1))
  por('degraus', entre(vale('degraus'), [3, 5], 1))
  por('pedacos', entre(vale('pedacos'), [5, 9], 1))
  por('alturaDegrau', entre(vale('alturaDegrau'), DO_MEIO, 0.05))
  por('divisas', liga(vale('divisas'), 0.8))
  por('abismo', liga(vale('abismo'), 0.75))
  // Na capital o castelo nem está na lista: o palácio é o dela.
  if (tipo !== 'imperio') por('castelo', liga(true, 0.45))
  por('rios', entre(vale('rios'), [0, riosDoFormato(f.qual)[1]], 1))
  por('largRio', entre(vale('largRio'), DO_MEIO, 0.05))
  por('serpente', entre(vale('serpente'), DO_MEIO, 0.05))
  const entra = daLista(vale('entra'), ENTRADAS)?.id
  por('entra', entra === 'sorteado' ? null : entra)
  por('afluente', liga(vale('afluente'), 0.3))
  por('anel', liga(true, 0.3))
  por('lago', liga(vale('lago'), 0.35))
  por('margem', daLista(vale('margem'), MARGENS)?.id)
  pular(1)
  por('ponte', daLista(vale('ponte'), PONTES)?.id)
  por('bairros', entre(true, [4, 9], 1, true))
  por('sorteioDasCaras', entre(true, [1, 999], 1, true))
  pular(9)
  por('parque', liga(vale('parque'), 0.5))
  por('parqueTam', entre(vale('parqueTam'), DO_MEIO, 0.05))
  pular(1)
  por('aldeias', entre(true, [1, 6], 1))
  por('favela', entre(vale('favela'), [0, 3], 1))

  const base = semAsDeAntes(escolhas)
  const comMuralha = !sempreMurado(f.qual)
  const daCidade = (): EscolhasDaCidade => {
    if (tipo === 'imperio') {
      const deSempre = ehACidadeDeSempre(f)
      const imperio = {
        estilo: daLista(true, ESTILOS_DO_IMPERIO)?.id, muralhas: daLista(deSempre, [0, 1, 2, 3] as const), // as const: os valores são os do tipo
      }
      const muralhas = daLista(!deSempre && comMuralha, [0, 1, 2] as const) ?? 1 // as const: os valores são os do tipo
      const avenida = daLista(deSempre, AVENIDAS)?.id
      pular(2)
      const { estilo, muralhas: aneis, avenida: deFabrica, tamanho, aqueduto, canal, mata, riqueza, bandeiras } = FABRICA_DO_IMPERIO
      const medida = entre(true, [85, 115], 5) ?? tamanho
      // No formato quem mede a cidade é a régua dele.
      por('tamanho', medida)
      return {
        ...base, muralhas,
        imperio: {
          ...FABRICA_DO_IMPERIO, estilo: imperio.estilo ?? estilo, muralhas: imperio.muralhas ?? aneis, avenida: avenida ?? deFabrica, tamanho: medida,
          aqueduto: liga(deSempre, 0.5) ?? aqueduto, canal: liga(deSempre, 0.5) ?? canal,
          mata: entre(true, DO_MEIO, 0.05) ?? mata, riqueza: entre(true, DO_MEIO, 0.05) ?? riqueza, bandeiras: entre(true, DO_MEIO, 0.05) ?? bandeiras,
        },
      }
    }
    por('tamanho', entre(true, [85, 115], 5))
    const tracado = daLista(f.qual === 'centro', TRACADOS_NA_ORDEM) ?? 'sorteado'
    const muralhas = daLista(comMuralha, [0, 1, 2] as const) ?? 1 // as const: os valores são os do tipo
    pular(1)
    const ruas = entre(f.qual === 'centro', [2, 8], 1)
    por('pracaTam', entre(true, [80, 140], 10))
    por('folga', entre(true, [0, 25], 5))
    return { ...base, muralhas, tracado, ruasGrandes: ruas === undefined ? null : limitarNaFaixa(ruas, QUANTAS_RUAS_GRANDES) }
  }
  const cidade = daCidade()
  const qual = h(901) > GRAMA ? TERRENOS.slice(1)[Math.floor(h(902) * (TERRENOS.length - 1))].id : 'grama'
  const acesas = h(903) > DE_DIA && Math.floor(h(904) * HORAS) === HORAS - 1
  return comOFormato({ ...cidade, ...(qual === 'grama' ? {} : { terreno: terrenoDeFabrica(qual) }), ...(acesas ? { ruasAcesas: RUAS_ACESAS_DE_FABRICA } : {}) }, f)
}
