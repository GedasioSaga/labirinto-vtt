import { BANCAS_DA_FEIRA, LIMITES_DOS_ENFEITES } from '../../types/populacao'
import type { MapData, Prop } from '../../types/map'
import type { BancasNaSala } from '../../types/mapa/bancasDaFeira'
import { type ArrumacaoGuardada, type FestaNoLugar, type LugarDaPeca, PAPEIS_DA_FESTA, RODAS_DA_FESTA } from '../../types/mapa/festaNoMapa'
import { idBom } from '../../regras/vida/diaNoArquivo'
import { lerSomDoObjeto } from '../brilhoESomDoObjeto'
import { leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'

/**
 * A FEIRA E A FESTA NO ARQUIVO (27/12/2026; a festa e a arrumação guardada, 30/12/2026): `MapData.bancasDaFeira`, `festaNoMapa` e
 * `arrumacoesGuardadas` pelo leitor tolerante. Ausente continua ausente; a linha torta sai sozinha (as peças dela viram objetos comuns do
 * mapa) e a lista vazia não deixa chave. Os objetos guardados passam pela mesma leitura dos do mapa.
 */
const opcional = leitorTolerante('arquivo:mapa')
/** A rua pintada tem mais de uma fileira. */
const BANCAS_NUM_LUGAR = BANCAS_DA_FEIRA.max * BANCAS_DA_FEIRA.fileirasNaRua
/** O palco, os tambores, a roda e os varais. */
const PECAS_DA_FESTA = 3 + LIMITES_DOS_ENFEITES.varais * 2
const COR = /^#[0-9a-f]{6}$/i
const VEZ_MAXIMA = 1_000_000

const inteiroAte = (valor: unknown, max: number): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= max

function lerBancas(valor: unknown): BancasNaSala | null {
  if (!isRecord(valor) || !idBom(valor.sala) || !Array.isArray(valor.ids)) return null
  const { pedidas, casas } = valor
  if (!inteiroAte(pedidas, BANCAS_DA_FEIRA.max) || pedidas < 1) return null
  const lida: BancasNaSala = { sala: valor.sala, pedidas, ids: valor.ids.filter(idBom).slice(0, BANCAS_NUM_LUGAR) }
  // Torto sai sozinho: as bancas ficam como estão até a pintura da rua mudar.
  if (typeof casas === 'number' && Number.isInteger(casas) && casas >= 0) lida.casas = casas
  return lida
}

const finito = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor)

function lerLugarDaPeca(valor: unknown): LugarDaPeca[] {
  if (!isRecord(valor)) return []
  const papel = PAPEIS_DA_FESTA.find((p) => p === valor.papel)
  const { x, y, giro, largura } = valor
  return papel === undefined || papel === 'tambores' || !finito(x) || !finito(y) || !finito(giro) || !finito(largura) || largura <= 0 ? [] : [{ papel, x, y, giro, largura }]
}

function lerFesta(valor: unknown): FestaNoLugar | null {
  if (!isRecord(valor) || !idBom(valor.sala) || !Array.isArray(valor.pecas) || !isRecord(valor.pedidas)) return null
  const { palco, roda: qual, bandeirinhas, lanternas, musicos } = valor.pedidas
  const roda = RODAS_DA_FESTA.find((r) => r === qual)
  const max = LIMITES_DOS_ENFEITES.varais
  if (typeof palco !== 'boolean' || roda === undefined || !inteiroAte(bandeirinhas, max) || !inteiroAte(lanternas, max) || !inteiroAte(musicos, LIMITES_DOS_ENFEITES.musicos)) return null
  const pecas = valor.pecas.flatMap((peca: unknown): FestaNoLugar['pecas'] => {
    const papel = isRecord(peca) ? PAPEIS_DA_FESTA.find((p) => p === peca.papel) : undefined
    return isRecord(peca) && papel !== undefined && idBom(peca.id) ? [{ papel, id: peca.id }] : []
  })
  const lida: FestaNoLugar = { sala: valor.sala, pecas: pecas.slice(0, PECAS_DA_FESTA), pedidas: { palco, roda, bandeirinhas, lanternas, musicos } }
  if (typeof valor.cor === 'string' && COR.test(valor.cor)) lida.cor = valor.cor
  const musica = lerSomDoObjeto(valor.musica)
  if (musica !== undefined) lida.musica = musica
  if (inteiroAte(valor.vez, VEZ_MAXIMA) && valor.vez > 0) lida.vez = valor.vez
  if (valor.limpa === true) lida.limpa = true
  const sairam = Array.isArray(valor.sairam) ? valor.sairam.flatMap(lerLugarDaPeca).slice(0, PECAS_DA_FESTA) : []
  if (sairam.length > 0) lida.sairam = sairam
  return lida
}

type LerObjetos = (props: Prop[]) => Prop[]

function lerGuardada(valor: unknown, lerObjetos: LerObjetos): ArrumacaoGuardada | null {
  if (!isRecord(valor) || !Array.isArray(valor.props)) return null
  const feira = valor.evento === 'feira' ? lerBancas(valor.feira) : null
  const festa = valor.evento === 'festa' ? lerFesta(valor.festa) : null
  const ids = new Set(feira?.ids ?? festa?.pecas.map((p) => p.id))
  // Só o objeto que é de uma peça do registro volta ao mapa, uma vez cada.
  const crus = valor.props.filter((p: unknown): p is Prop => isRecord(p) && typeof p.id === 'string' && ids.delete(p.id))
  if (feira !== null) return { evento: 'feira', sala: feira.sala, feira, props: lerObjetos(crus) }
  return festa === null ? null : { evento: 'festa', sala: festa.sala, festa, props: lerObjetos(crus) }
}

/** As linhas boas de `valor`, uma por `chave`; nenhuma = `undefined`. */
function lista<T>(campo: string, valor: unknown, ler: (cru: unknown) => T | null, chave: (item: T) => string): T[] | undefined {
  const lidas = opcional(campo, valor, (crus) => {
    if (!Array.isArray(crus)) return null
    const boas = new Map<string, T>()
    for (const cru of crus) {
      const lida = ler(cru)
      if (lida !== null && !boas.has(chave(lida))) boas.set(chave(lida), lida)
    }
    return [...boas.values()]
  })
  return lidas === undefined || lidas.length === 0 ? undefined : lidas
}

type CamposDosEventos = Pick<MapData, 'bancasDaFeira' | 'festaNoMapa' | 'arrumacoesGuardadas'>

/** Os três campos do mapa lido do disco, para espalhar no mapa: sem a chave quando ausente, torto ou vazio. */
export function eventosNoMapaDoArquivo(cru: { readonly [campo in keyof CamposDosEventos]?: unknown }, lerObjetos: LerObjetos): CamposDosEventos {
  const bancasDaFeira = lista('bancasDaFeira', cru.bancasDaFeira, lerBancas, (b) => b.sala)
  const festaNoMapa = lista('festaNoMapa', cru.festaNoMapa, lerFesta, (f) => f.sala)
  const arrumacoesGuardadas = lista('arrumacoesGuardadas', cru.arrumacoesGuardadas, (g) => lerGuardada(g, lerObjetos), (g) => `${g.evento}|${g.sala}`)
  return { ...(bancasDaFeira === undefined ? {} : { bancasDaFeira }), ...(festaNoMapa === undefined ? {} : { festaNoMapa }), ...(arrumacoesGuardadas === undefined ? {} : { arrumacoesGuardadas }) }
}
