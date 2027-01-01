/** A leitura tolerante dos LUGARES PRONTOS (`types/mapa/lugares.ts`) do `map.json`: o lugar torto sai sozinho, e as peças dele ficam no mapa como peças comuns. */
import { CORES_DO_LUGAR, ehCena, ENTRADAS_DO_LUGAR, ESTADOS_DO_LUGAR, GENTES_DO_LUGAR, HORAS_DO_LUGAR, NEVES_DO_LUGAR, PECAS_DO_LUGAR, POSTOS_DA_CENA, TAMANHOS_DO_LUGAR, TETO_DE_CHAMINES, TODOS_OS_TIPOS, type BecoCortado, type LugarNoMapa, type PecaDoLugar } from '../../types/mapa/lugares'
import type { MapData } from '../../types/map'
import { isRecord } from '../fio/validar'
import { ALCANCE_DO_CALOR } from '../mobilia/efeitosDaPeca'
import { LETRAS_DO_NOME } from '../../regras/lugares/nomes'
import { lerCasa } from './cidadeDoArquivo'
import { lerAGuardada } from './formato89'
import { lerCrescimento } from './marinhaDoArquivo'

const TETO_DE_LUGARES = 200
const TETO_DE_PECAS = 4000
/** O que um lugar abriu na cidade: casas, becos, e pontos de cada beco. */
const TETO_DO_QUE_ABRIU = 200
const TETO_DE_PONTOS = 2000

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const texto = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.length <= 200
const daLista = <T,>(lista: readonly T[], v: unknown): T | undefined => lista.find((item) => item === v)

function lerPeca(v: unknown): PecaDoLugar[] {
  if (!isRecord(v) || !texto(v.id)) return []
  const tipo = daLista(PECAS_DO_LUGAR, v.tipo)
  return tipo === undefined ? [] : [{ tipo, id: v.id, ...lerAGuardada(v) }]
}

function lerBeco(v: unknown): BecoCortado[] {
  if (!isRecord(v) || !texto(v.id) || !numero(v.bairro) || !numero(v.chave) || !numero(v.largura) || v.largura <= 0 || !Array.isArray(v.p) || !Array.isArray(v.partes)) return []
  const p = v.p.slice(0, TETO_DE_PONTOS)
  return p.length < 4 || p.length % 2 !== 0 || !p.every(numero) ? [] : [{ id: v.id, bairro: v.bairro, chave: v.chave, largura: v.largura, p, partes: v.partes.slice(0, TETO_DO_QUE_ABRIU).filter(texto) }]
}

/** As casas e os becos que voltam quando o lugar sai; tortos, só eles se perdem. */
function lerOQueAbriu(v: unknown): Pick<LugarNoMapa, 'abriu'> {
  if (!isRecord(v) || !Array.isArray(v.casas) || !Array.isArray(v.becos)) return {}
  const casas = v.casas.slice(0, TETO_DO_QUE_ABRIU).map(lerCasa).filter((c) => c !== null)
  return { abriu: { casas, becos: v.becos.slice(0, TETO_DO_QUE_ABRIU).flatMap(lerBeco) } }
}

/** O que só a cena pronta guarda: o nome, os lugares de dentro, o que ela pôs na cena e o quanto o mapa cresceu por ela. */
function lerACena({ nome, dentro, pos, cresceu }: Record<string, unknown>): Pick<LugarNoMapa, 'nome' | 'dentro' | 'pos' | 'cresceu'> {
  const [filhos, postos] = [Array.isArray(dentro) ? dentro.slice(0, TETO_DE_LUGARES).filter(texto) : [], POSTOS_DA_CENA.filter((posto) => Array.isArray(pos) && pos.includes(posto))]
  return { ...(typeof nome === 'string' ? { nome: nome.slice(0, LETRAS_DO_NOME) } : {}), ...(filhos.length === 0 ? {} : { dentro: filhos }), ...(postos.length === 0 ? {} : { pos: postos }), ...lerCrescimento(cresceu) }
}

function lerLugar(v: unknown): LugarNoMapa[] {
  if (!isRecord(v)) return []
  const { id, semente, x, y, largura, altura, placa, piso, pecas, daCidade, noMar } = v
  const [tipo, tamanho, cor] = [daLista(TODOS_OS_TIPOS, v.tipo), daLista(TAMANHOS_DO_LUGAR, v.tamanho), daLista(CORES_DO_LUGAR, v.cor)]
  const [estado, hora, neve] = [daLista(ESTADOS_DO_LUGAR, v.estado), daLista(HORAS_DO_LUGAR, v.hora), daLista(NEVES_DO_LUGAR, v.neve)]
  const [entrada, gente] = [daLista(ENTRADAS_DO_LUGAR, v.entrada), daLista(GENTES_DO_LUGAR, v.gente)]
  if (tipo === undefined || tamanho === undefined || cor === undefined || entrada === undefined || gente === undefined) return []
  if (!texto(id) || !numero(semente) || !numero(x) || !numero(y) || !numero(largura) || !numero(altura) || largura <= 0 || altura <= 0 || !Array.isArray(pecas)) return []
  return [{
    id, tipo, tamanho, cor, entrada, gente, semente: Math.floor(semente), x, y, largura, altura,
    ...(numero(v.chamines) && v.chamines >= 0 && v.chamines <= TETO_DE_CHAMINES ? { chamines: Math.floor(v.chamines) } : {}),
    ...(estado === undefined ? {} : { estado }), ...(hora === undefined ? {} : { hora }), ...(neve === undefined ? {} : { neve }),
    ...(numero(v.calor) && v.calor >= ALCANCE_DO_CALOR.minimo && v.calor <= ALCANCE_DO_CALOR.maximo ? { calor: v.calor } : {}),
    ...(texto(placa) ? { placa } : {}),
    pecas: pecas.slice(0, TETO_DE_PECAS).flatMap(lerPeca),
    ...(numero(piso) && Number.isInteger(piso) && piso !== 0 ? { piso } : {}),
    ...(daCidade === true ? { daCidade: true as const } : {}),
    ...(noMar === true ? { noMar: true as const } : {}),
    ...lerOQueAbriu(v.abriu),
    ...(ehCena(tipo) ? lerACena(v) : {}),
  }]
}

export function lugaresDoArquivo(valor: unknown): Pick<MapData, 'lugares'> {
  const lugares = Array.isArray(valor) ? valor.slice(0, TETO_DE_LUGARES).flatMap(lerLugar) : []
  return lugares.length === 0 ? {} : { lugares }
}
