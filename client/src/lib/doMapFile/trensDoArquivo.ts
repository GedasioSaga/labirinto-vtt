/**
 * A leitura tolerante dos TRENS (`types/mapa/trens.ts`) do `map.json`: o trem torto, sem as pontas dele ou de linha que não existe sai, e o
 * resto fica. Mapa sem o campo abre igual.
 */
import type { MapData, Token } from '../../types/map'
import type { ViagemDoVeiculo } from '../../types/mapa/fichas'
import type { AvisoNoTrilho, CargaDoMinerio, EfeitosDoTrem, TipoDeVagao, Trem, Vagao } from '../../types/mapa/trens'
import { MEDIDAS } from '../../regras/ferrovia/composicao'
import { filaQueVale, linhaDaFila } from '../../regras/ferrovia/fila'
import { AVISO_NO_TRILHO, ESPERA_NA_PONTA, FORCA_DE_FABRICA, TETO_DE_TRENS, VELOCIDADE, type EfeitoDoTrem } from '../../regras/ferrovia/trem'
import { tunelDaFicha } from '../../regras/ferrovia/quemVai'
import { lerViagem } from '../../regras/veiculo/viagem'
import { isRecord } from '../fio/validar'

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const entre = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))
const COR = /^#[0-9a-f]{6}$/i
const CARGAS: readonly CargaDoMinerio[] = ['carvao', 'ferro', 'areia', 'vazio']
const cargaLida = (v: unknown): CargaDoMinerio | undefined => CARGAS.find((carga) => carga === v)

const ehTipo = (v: unknown): v is TipoDeVagao => typeof v === 'string' && Object.hasOwn(MEDIDAS, v)
const ehEfeito = (v: string): v is EfeitoDoTrem => Object.hasOwn(FORCA_DE_FABRICA, v)

function lerVagoes(valor: unknown): Vagao[] {
  if (!Array.isArray(valor)) return []
  const vistos = new Set<string>()
  return valor.flatMap((v): Vagao[] => {
    if (!isRecord(v) || typeof v.id !== 'string' || v.id === '' || vistos.has(v.id) || !ehTipo(v.tipo)) return []
    vistos.add(v.id)
    const carga = v.tipo === 'minerio' ? cargaLida(v.carga) : undefined
    return [
      {
        id: v.id,
        tipo: v.tipo,
        ...(typeof v.cor === 'string' && COR.test(v.cor) ? { cor: v.cor } : {}),
        ...(carga === undefined ? {} : { carga }),
        ...(typeof v.sala === 'string' && v.sala !== '' ? { sala: v.sala } : {}),
      },
    ]
  })
}

function lerEfeitos(valor: unknown): EfeitosDoTrem | undefined {
  if (!isRecord(valor)) return undefined
  const efeitos: EfeitosDoTrem = {}
  for (const [qual, forca] of Object.entries(valor)) if (ehEfeito(qual) && numero(forca)) efeitos[qual] = Math.round(entre(forca, 0, 100))
  return Object.keys(efeitos).length === 0 ? undefined : efeitos
}

function lerAviso({ antesS, tremor }: Record<string, unknown>): AvisoNoTrilho {
  const { minima, maxima, fabrica } = AVISO_NO_TRILHO.antesS
  return { antesS: numero(antesS) ? entre(antesS, minima, maxima) : fabrica, tremor: numero(tremor) ? Math.round(entre(tremor, 0, 100)) : AVISO_NO_TRILHO.tremor }
}

/** O MAPA DE DENTRO, só do metrô. No trem, quem diz se ele anda e para que lado é o próprio trem: só as forças são do arquivo. */
function lerDentro({ dentro, saiAndando, viagem }: Record<string, unknown>): Pick<Trem, 'dentro' | 'saiAndando' | 'viagem'> {
  const lida: ViagemDoVeiculo = lerViagem(viagem) ?? {}
  const { modo: _modo, frente: _frente, ...forcas } = lida
  return {
    ...(typeof dentro === 'string' && dentro !== '' ? { dentro } : {}),
    ...(saiAndando === true ? { saiAndando } : {}),
    ...(Object.keys(forcas).length === 0 ? {} : { viagem: forcas }),
  }
}

function lerTrem(valor: unknown, linhas: ReadonlySet<string>): Trem | null {
  if (!isRecord(valor) || typeof valor.id !== 'string' || valor.id === '' || typeof valor.trilho !== 'string' || !linhas.has(valor.trilho)) return null
  const vagoes = filaQueVale(lerVagoes(valor.vagoes))
  if (vagoes === null) return null
  const efeitos = lerEfeitos(valor.efeitos)
  return {
    id: valor.id,
    ...(typeof valor.nome === 'string' && valor.nome.trim() !== '' ? { nome: valor.nome } : {}),
    trilho: valor.trilho,
    pos: numero(valor.pos) ? Math.max(0, valor.pos) : 0,
    sentido: valor.sentido === -1 ? -1 : 1,
    vagoes,
    velocidade: numero(valor.velocidade) ? entre(valor.velocidade, VELOCIDADE.minima, VELOCIDADE.maxima) : VELOCIDADE.fabrica,
    ...(isRecord(valor.sozinho)
      ? { sozinho: { esperaS: numero(valor.sozinho.esperaS) ? entre(valor.sozinho.esperaS, ESPERA_NA_PONTA.minima, ESPERA_NA_PONTA.maxima) : ESPERA_NA_PONTA.fabrica } }
      : {}),
    ...(valor.secret === true ? { secret: true as const } : {}),
    ...(valor.passa === true ? { passa: true as const } : {}),
    ...(valor.passaDireto === true ? { passaDireto: true as const } : {}),
    ...(isRecord(valor.aviso) ? { aviso: lerAviso(valor.aviso) } : {}),
    ...(efeitos === undefined ? {} : { efeitos }),
    ...(linhaDaFila(vagoes) === 'metro' ? lerDentro(valor) : {}),
  }
}

/** A ficha sem a marca do túnel (`Token.noTunel`) quando ela é torta ou de um trem que este mapa não tem. */
export function semMarcaDeOutroTrem(ficha: Token, trens: Pick<MapData, 'trens'>): Token {
  if (ficha.noTunel === undefined || tunelDaFicha(trens, ficha) !== undefined) return ficha
  const { noTunel: _deOutro, ...resto } = ficha
  return resto
}

/** `trilhos`: as linhas já lidas deste mapa. */
export function trensDoArquivo(valor: unknown, trilhos: MapData['trilhos']): Pick<MapData, 'trens'> {
  if (!Array.isArray(valor)) return {}
  const linhas = new Set((trilhos ?? []).map((t) => t.id))
  const vistos = new Set<string>()
  const trens = valor
    .flatMap((cru) => {
      const trem = lerTrem(cru, linhas)
      if (trem === null || vistos.has(trem.id)) return []
      vistos.add(trem.id)
      return [trem]
    })
    .slice(0, TETO_DE_TRENS)
  return trens.length === 0 ? {} : { trens }
}
