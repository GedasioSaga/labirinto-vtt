/**
 * PRÉDIO NO ARQUIVO (Cidade viva, A0; tipos em `types/mapa/predios.ts`): `RoomMeta.predio` e `MapData.predios` lidos
 * pelo leitor tolerante. Ausente continua ausente (o mapa de antes volta idêntico, sem chave nova); torto sai com o
 * aviso do campo, e a sala e o resto do mapa abrem.
 *
 * - O prédio pede `andares` inteiro de 1 ao teto do dado e um `jeito` da lista: sem os dois, ele sai inteiro. Os
 *   opcionais tortos (material, cor, altura do andar, placa) saem sozinhos, com aviso, e o prédio fica.
 * - O prédio de sala sem teto FICA (só vale com `roof`: quem desenha confere); assim desligar o teto não apaga o prédio.
 * - Cada efeito torto sai com aviso (volta ao padrão); o valor fora do limite fica no limite.
 */
import type { MapData, Region } from '../../types/map'
import {
  ALTURAS_DO_ANDAR,
  ANDARES_MINIMOS_DO_PREDIO,
  type EfeitoDoPredio,
  type EfeitosDosPredios,
  JEITOS_DO_PREDIO,
  LIMITES_DOS_EFEITOS_DOS_PREDIOS,
  MATERIAIS_DO_PREDIO,
  type PredioDaSala,
  TETO_DE_ANDARES_DO_PREDIO,
} from '../../types/mapa/predios'
import { avisarCampoIgnorado, leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'

const ROTA_DA_SALA = 'arquivo:mapa.regions'
const ROTA_DO_MAPA = 'arquivo:mapa'
const opcionalDaSala = leitorTolerante(ROTA_DA_SALA)
const opcionalDoMapa = leitorTolerante(ROTA_DO_MAPA)
const COR = /^#[0-9a-fA-F]{6}$/

/** O prédio da sala; `null` = torto. */
function lerPredio(valor: unknown): PredioDaSala | null {
  if (!isRecord(valor)) return null
  const { andares } = valor
  const jeito = JEITOS_DO_PREDIO.find((j) => j === valor.jeito)
  if (typeof andares !== 'number' || !Number.isInteger(andares) || andares < ANDARES_MINIMOS_DO_PREDIO || andares > TETO_DE_ANDARES_DO_PREDIO || jeito === undefined) return null
  const predio: PredioDaSala = { andares, jeito }
  if (valor.material !== undefined) {
    const material = MATERIAIS_DO_PREDIO.find((m) => m === valor.material)
    if (material === undefined) avisarCampoIgnorado(ROTA_DA_SALA, 'predio.material')
    else predio.material = material
  }
  if (valor.corDaParede !== undefined) {
    if (typeof valor.corDaParede === 'string' && COR.test(valor.corDaParede)) predio.corDaParede = valor.corDaParede
    else avisarCampoIgnorado(ROTA_DA_SALA, 'predio.corDaParede')
  }
  if (valor.alturaDoAndar !== undefined) {
    const altura = ALTURAS_DO_ANDAR.find((a) => a === valor.alturaDoAndar)
    if (altura === undefined) avisarCampoIgnorado(ROTA_DA_SALA, 'predio.alturaDoAndar')
    else predio.alturaDoAndar = altura
  }
  if (valor.placa !== undefined) {
    if (valor.placa === true) predio.placa = true
    else avisarCampoIgnorado(ROTA_DA_SALA, 'predio.placa')
  }
  return predio
}

/** A sala do disco com o prédio conferido: sem a chave, a mesma sala; torto, a sala sem a chave. */
export function salaComPredioDoArquivo(region: Region): Region {
  if (region.room === undefined || !('predio' in region.room)) return region
  const { predio: cru, ...semPredio } = region.room
  const predio = opcionalDaSala('predio', cru, lerPredio)
  return { ...region, room: predio === undefined ? semPredio : { ...semPredio, predio } }
}

function lerEfeito(valor: unknown, limites: { min: number; max: number }): EfeitoDoPredio | null {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean' || typeof valor.valor !== 'number' || !Number.isFinite(valor.valor)) return null
  return { ligado: valor.ligado, valor: Math.min(limites.max, Math.max(limites.min, valor.valor)) }
}

function lerAltura(valor: unknown): EfeitosDosPredios['altura'] | null {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return null
  const altura = ALTURAS_DO_ANDAR.find((a) => a === valor.valor)
  return altura === undefined ? null : { ligado: valor.ligado, valor: altura }
}

function lerFiguranteAbre(valor: unknown): EfeitosDosPredios['figuranteAbre'] | null {
  const { min, max } = LIMITES_DOS_EFEITOS_DOS_PREDIOS.figuranteAbre
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return null
  const { minS, maxS } = valor
  if (typeof minS !== 'number' || typeof maxS !== 'number' || !Number.isFinite(minS) || !Number.isFinite(maxS)) return null
  const ate = Math.min(max, Math.max(min, maxS))
  return { ligado: valor.ligado, minS: Math.min(ate, Math.max(min, minS)), maxS: ate }
}

const NUMERICOS = ['sombra', 'janelas', 'corte', 'veu'] as const

/** Os efeitos; `null` = não é objeto. Cada efeito torto sai com aviso e os bons ficam. */
function lerEfeitos(valor: unknown): EfeitosDosPredios | null {
  if (!isRecord(valor)) return null
  const efeitos: EfeitosDosPredios = {}
  const ler = <K extends keyof EfeitosDosPredios>(nome: K, lido: EfeitosDosPredios[K] | null): void => {
    if (valor[nome] === undefined) return
    if (lido === null || lido === undefined) avisarCampoIgnorado(ROTA_DO_MAPA, `predios.${nome}`)
    else efeitos[nome] = lido
  }
  ler('altura', lerAltura(valor.altura))
  for (const nome of NUMERICOS) ler(nome, lerEfeito(valor[nome], LIMITES_DOS_EFEITOS_DOS_PREDIOS[nome]))
  ler('figuranteAbre', lerFiguranteAbre(valor.figuranteAbre))
  return efeitos
}

/** O campo `predios` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou sem nenhum efeito bom. */
export function prediosDoArquivo(valor: unknown): Pick<MapData, 'predios'> {
  const predios = opcionalDoMapa('predios', valor, lerEfeitos)
  return predios === undefined || Object.keys(predios).length === 0 ? {} : { predios }
}
