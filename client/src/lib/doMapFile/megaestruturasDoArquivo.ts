/** A leitura tolerante das MEGAESTRUTURAS (`types/mapa/megaestruturas.ts`) do `map.json`: a torta sai sozinha, e as peças dela ficam no mapa como peças comuns. */
import {
  BASES_DA_CIDADE, BRILHOS_DO_POCO, DONOS_DO_CANHAO_DA_MEGA, ENTRADAS_DA_MEGA, ESTADOS_DA_MEGA, HORAS_DA_MEGA, MATERIAIS_DA_MEGA, PECAS_DA_MEGA, TAMANHOS_DA_MEGA, TIPOS_DE_MEGA,
  type MegaNoMapa, type OQueSeMexe, type PecaDaMega,
} from '../../types/mapa/megaestruturas'
import type { MapData } from '../../types/map'
import { LIMITES_DA_MEGA, LIMITES_DAS_COMPORTAS, LIMITES_DO_QUE_SE_MEXE, MEXE_DE_FABRICA, nomeDaMega, TETO_DA_GENTE_DA_MEGA } from '../../regras/megaestruturas/escolhas'
import { isRecord } from '../fio/validar'
import { isValidMapSide } from '../mapFactory'
import { lerAGuardada } from './formato89'

const TETO_DE_MEGAS = 40
const TETO_DE_PECAS = 8000
/** O nome vai na placa dela, que não mostra mais que isto. */
export const TETO_DO_NOME_DA_MEGA = 24

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const texto = (v: unknown, teto = 200): v is string => typeof v === 'string' && v !== '' && v.length <= teto
const cor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v)
const daLista = <T,>(lista: readonly T[], v: unknown): T | undefined => lista.find((item) => item === v)
const entre = (v: number, [minimo, maximo]: readonly [number, number]): number => Math.min(maximo, Math.max(minimo, v))
/** A contagem dentro do que o tipo tem; `null` = ele não tem, e guarda 0. */
const contagem = (v: number, faixa: readonly [number, number] | null): number => (faixa === null ? 0 : entre(Math.floor(v), faixa))

function lerPeca(v: unknown): PecaDaMega[] {
  if (!isRecord(v) || !texto(v.id)) return []
  const tipo = daLista(PECAS_DA_MEGA, v.tipo)
  return tipo === undefined ? [] : [{ tipo, id: v.id, ...(numero(v.piso) && Number.isInteger(v.piso) ? { piso: v.piso } : {}), ...lerAGuardada(v) }]
}

function lerOQueSeMexe(v: unknown): OQueSeMexe {
  if (!isRecord(v)) return MEXE_DE_FABRICA
  return {
    ligado: v.ligado !== false,
    forca: numero(v.forca) ? entre(v.forca, LIMITES_DO_QUE_SE_MEXE.forca) : 1,
    velocidade: numero(v.velocidade) ? entre(v.velocidade, LIMITES_DO_QUE_SE_MEXE.velocidade) : 1,
  }
}

/** O tamanho do mapa antes e depois dela. Torto, ela fica e o mapa não volta sozinho. */
function lerCrescimento(v: unknown): Pick<MegaNoMapa, 'cresceu'> {
  const lados = (par: unknown): readonly [number, number] | null => {
    if (!Array.isArray(par)) return null
    const [largura, altura]: readonly unknown[] = par
    return numero(largura) && numero(altura) && isValidMapSide(largura) && isValidMapSide(altura) ? [largura, altura] : null
  }
  if (!isRecord(v)) return {}
  const [de, para] = [lados(v.de), lados(v.para)]
  return de === null || para === null || de[0] > para[0] || de[1] > para[1] ? {} : { cresceu: { de, para } }
}

function lerMega(v: unknown): MegaNoMapa[] {
  if (!isRecord(v)) return []
  const tipo = daLista(TIPOS_DE_MEGA, v.tipo)
  if (tipo === undefined) return []
  const [tamanho, material, estado, hora] = [daLista(TAMANHOS_DA_MEGA, v.tamanho), daLista(MATERIAIS_DA_MEGA, v.material), daLista(ESTADOS_DA_MEGA, v.estado), daLista(HORAS_DA_MEGA, v.hora)]
  const [canhoesDeQuem, entrada, brilho, base] = [daLista(DONOS_DO_CANHAO_DA_MEGA, v.canhoesDeQuem), daLista(ENTRADAS_DA_MEGA, v.entrada), daLista(BRILHOS_DO_POCO, v.brilho), daLista(BASES_DA_CIDADE, v.base)]
  if (tamanho === undefined || material === undefined || estado === undefined || hora === undefined || canhoesDeQuem === undefined || entrada === undefined) return []
  const { id, nome, x, y, largura, altura, semente, andares, canhoes, chamines, comportas, gente, marca, placa, piso, pecas } = v
  if (!texto(id) || typeof nome !== 'string' || !cor(v.cor) || !texto(marca) || !Array.isArray(pecas)) return []
  if (!numero(x) || !numero(y) || !numero(largura) || !numero(altura) || !numero(semente) || !numero(andares) || !numero(canhoes) || !numero(chamines) || !numero(gente) || largura <= 0 || altura <= 0) return []
  const limites = LIMITES_DA_MEGA[tipo]
  // O nome que o mestre apagou volta ao da semente: sem isso ela sairia da lista, com as peças dela no mapa.
  return [{
    id, nome: nome.trim() === '' ? nomeDaMega({ tipo, semente }) : nome.slice(0, TETO_DO_NOME_DA_MEGA), tipo, tamanho, andares: entre(Math.floor(andares), limites.andares), material, cor: v.cor, estado,
    mexe: lerOQueSeMexe(v.mexe), canhoes: contagem(canhoes, limites.canhoes), canhoesDeQuem, chamines: contagem(chamines, limites.chamines), hora, gente: entre(Math.floor(gente), [0, TETO_DA_GENTE_DA_MEGA]),
    entrada, semente: Math.floor(semente), ...(brilho === undefined ? {} : { brilho }), ...(tipo === 'barragem' && numero(comportas) ? { comportas: entre(Math.floor(comportas), LIMITES_DAS_COMPORTAS) } : {}),
    ...(tipo === 'casteloGigante' && v.respira === true ? { respira: true } : {}), ...(tipo === 'casteloGigante' && v.acordado === true ? { acordado: true } : {}), ...(tipo === 'cidadeQueAnda' && base !== undefined ? { base } : {}), x, y, largura, altura, marca, ...(texto(placa) ? { placa } : {}),
    pecas: pecas.slice(0, TETO_DE_PECAS).flatMap(lerPeca), ...(numero(piso) && Number.isInteger(piso) && piso !== 0 ? { piso } : {}), ...lerCrescimento(v.cresceu),
  }]
}

export function megasDoArquivo(valor: unknown): Pick<MapData, 'megaestruturas'> {
  const megaestruturas = Array.isArray(valor) ? valor.slice(0, TETO_DE_MEGAS).flatMap(lerMega) : []
  return megaestruturas.length === 0 ? {} : { megaestruturas }
}
