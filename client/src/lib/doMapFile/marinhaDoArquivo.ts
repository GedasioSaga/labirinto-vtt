/** A leitura tolerante das BASES DA MARINHA (`types/mapa/marinha.ts`) do `map.json`: a base torta sai sozinha, e as peças dela ficam no mapa como peças comuns. */
import {
  DONOS_DO_CANHAO, EMBLEMAS_DA_BASE, ENTORNOS_DA_BASE, ENTRADAS_DA_BASE, ESTADOS_DA_BASE, HORAS_DA_BASE, JEITOS_DA_BASE, LUGARES_DO_CANHAO, PECAS_DA_BASE, PREDIOS_DA_BASE, TAMANHOS_DA_BASE, TIPOS_DE_BASE,
  type BaseNoMapa, type JeitoDaBase, type PecaDaBase,
} from '../../types/mapa/marinha'
import type { MapData } from '../../types/map'
import { nomeDaBase } from '../../regras/marinha/escolhas'
import { isRecord } from '../fio/validar'
import { isValidMapSide } from '../mapFactory'
import { LETRAS_DO_PORTICO } from '../mobilia/letreiros'
import { normalizarImagemDaPintura } from '../mobilia/pintura'
import { lerAGuardada } from './formato89'

const TETO_DE_BASES = 60
/** A ilha inteira põe perto de duas mil. */
const TETO_DE_PECAS = 8000
export const TETO_DA_GUARNICAO = 60
/** O nome vai na placa do pórtico: o que não cabe nela não entra na lista. */
export const TETO_DO_NOME_DA_BASE = LETRAS_DO_PORTICO
/** A peça que recebe a imagem do mestre no pátio: é por ela que o recorte da imagem é conferido. */
export const PECA_DA_IMAGEM = 'circuloDePouso'

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const texto = (v: unknown, teto = 200): v is string => typeof v === 'string' && v !== '' && v.length <= teto
const cor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v)
const daLista = <T,>(lista: readonly T[], v: unknown): T | undefined => lista.find((item) => item === v)

/** Quantidades inteiras de 0 a 24 pelas chaves conhecidas; o resto sai. */
function contagem<K extends string>(chaves: readonly K[], v: unknown): Partial<Record<K, number>> | undefined {
  if (!isRecord(v)) return undefined
  const lidas: Partial<Record<K, number>> = {}
  for (const chave of chaves) {
    const quantos = v[chave]
    if (numero(quantos)) lidas[chave] = Math.min(24, Math.max(0, Math.floor(quantos)))
  }
  return Object.keys(lidas).length === 0 ? undefined : lidas
}

function lerPeca(v: unknown): PecaDaBase[] {
  if (!isRecord(v) || !texto(v.id)) return []
  const tipo = daLista(PECAS_DA_BASE, v.tipo)
  return tipo === undefined ? [] : [{ tipo, id: v.id, ...(numero(v.piso) && Number.isInteger(v.piso) ? { piso: v.piso } : {}), ...lerAGuardada(v) }]
}

/** O tamanho do mapa antes e depois da base, ou da cena pronta. Torto, ela fica e o mapa não volta sozinho. */
export function lerCrescimento(v: unknown): Pick<BaseNoMapa, 'cresceu'> {
  const lados = (par: unknown): readonly [number, number] | null => {
    if (!Array.isArray(par)) return null
    const [largura, altura]: readonly unknown[] = par
    return numero(largura) && numero(altura) && isValidMapSide(largura) && isValidMapSide(altura) ? [largura, altura] : null
  }
  if (!isRecord(v)) return {}
  const [de, para] = [lados(v.de), lados(v.para)]
  return de === null || para === null || de[0] > para[0] || de[1] > para[1] ? {} : { cresceu: { de, para } }
}

function lerBase(v: unknown): BaseNoMapa[] {
  if (!isRecord(v)) return []
  const tipo = daLista(TIPOS_DE_BASE, v.tipo)
  if (tipo === undefined) return []
  const jeitos: readonly JeitoDaBase[] = JEITOS_DA_BASE[tipo]
  const [jeito, tamanho, emblema] = [daLista(jeitos, v.jeito), daLista(TAMANHOS_DA_BASE, v.tamanho), daLista(EMBLEMAS_DA_BASE, v.emblema)]
  const [canhoesDeQuem, entorno, hora] = [daLista(DONOS_DO_CANHAO, v.canhoesDeQuem), daLista(ENTORNOS_DA_BASE, v.entorno), daLista(HORAS_DA_BASE, v.hora)]
  const [estado, entrada] = [daLista(ESTADOS_DA_BASE, v.estado), daLista(ENTRADAS_DA_BASE, v.entrada)]
  if (jeito === undefined || tamanho === undefined || emblema === undefined || canhoesDeQuem === undefined || entorno === undefined || hora === undefined || estado === undefined || entrada === undefined) return []
  const { id, nome, x, y, largura, altura, semente, faixa, telhado, guarnicao, marca, placa, piso, pecas } = v
  if (!texto(id) || typeof nome !== 'string' || !cor(faixa) || !cor(telhado) || !texto(marca) || !Array.isArray(pecas)) return []
  if (!numero(x) || !numero(y) || !numero(largura) || !numero(altura) || !numero(semente) || !numero(guarnicao) || largura <= 0 || altura <= 0) return []
  const [predios, canhoes, imagem] = [contagem(PREDIOS_DA_BASE, v.predios), contagem(LUGARES_DO_CANHAO, v.canhoes), normalizarImagemDaPintura(PECA_DA_IMAGEM, v.imagem)]
  // O nome que o mestre apagou volta ao da semente: sem isso a base sairia da lista, com as peças dela no mapa.
  return [{
    id, nome: nome.trim() === '' ? nomeDaBase({ tipo, semente }) : nome.slice(0, TETO_DO_NOME_DA_BASE), tipo, jeito, tamanho, faixa, telhado, emblema, ...(imagem === undefined ? {} : { imagem }),
    ...(predios === undefined ? {} : { predios }), ...(canhoes === undefined ? {} : { canhoes }), canhoesDeQuem, entorno, hora,
    guarnicao: Math.min(TETO_DA_GUARNICAO, Math.max(0, Math.floor(guarnicao))), estado, entrada, semente: Math.floor(semente), x, y, largura, altura, marca,
    ...(texto(placa) ? { placa } : {}), pecas: pecas.slice(0, TETO_DE_PECAS).flatMap(lerPeca),
    ...(numero(piso) && Number.isInteger(piso) && piso !== 0 ? { piso } : {}), ...lerCrescimento(v.cresceu),
  }]
}

export function basesDoArquivo(valor: unknown): Pick<MapData, 'basesDaMarinha'> {
  const basesDaMarinha = Array.isArray(valor) ? valor.slice(0, TETO_DE_BASES).flatMap(lerBase) : []
  return basesDaMarinha.length === 0 ? {} : { basesDaMarinha }
}
