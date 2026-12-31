import type { AreaDeGente, MapData, Token, VidaDaFicha } from '../../types/map'
import {
  AOS_FLAGRAR,
  ATENCOES_DO_GUARDA,
  type BalancoDaGente,
  CUSTO_MAXIMO_DO_SOM,
  ESTRANHA_QUEM,
  type FalasDoGuarda,
  MODOS_DO_BARULHO,
  MOMENTOS_DA_FALA,
  type VidaDaCena,
  FORCA_MAXIMA_DO_BALANCO,
  FORCA_MINIMA_DO_BALANCO,
  LETRAS_DO_NOME_DA_RUA,
  type LugarDaGente,
  LUGARES_DA_GENTE,
  QUANTIDADE_MAXIMA_DA_AREA,
  type RoupaDoLugar,
} from '../../types/mapa/vida'
import type { ManchaDeGente } from '../../types/mapa/manchaDeGente'
import { TETO_DE_CASAS_DO_GAS } from '../../regras/gas'
import { avisarCampoIgnorado, leitorTolerante } from '../fio/leitorTolerante'
import { FALA_MAX_LETRAS } from '../npcPatrol'
import { lerCensoDaFicha } from '../../regras/populacao/leitor'
import {
  FAZERES_DA_GENTE,
  type GenteNaHora,
  PORCENTAGEM_MAXIMA_DA_HORA,
  type SentaDaGente,
  type SustoDaGente,
  TEMPO_MAXIMO_SENTADO_S,
  TEMPO_MINIMO_SENTADO_S,
  VOLTA_MAXIMA_DO_SUSTO,
  VOLTA_MINIMA_DO_SUSTO,
} from '../../types/mapa/genteDeFundo'
import { idBom, lerDia, lerJeito, lerMarcasDoJeito } from '../../regras/vida/diaNoArquivo'
import { isRecord } from '../fio/validar'
import { lerFurtividade } from '../../regras/vida/furtividade'

/**
 * VIDA NO ARQUIVO (rotina de NPC, R0.1): `Token.vida` e `MapData.gente` lidos pelo
 * leitor tolerante. Ausente continua ausente (o mapa de antes volta idêntico, sem
 * chave nova); torto sai com o aviso do campo, e o resto do mapa abre.
 */

const opcionalDaFicha = leitorTolerante('arquivo:mapa.tokens')
const opcionalDoMapa = leitorTolerante('arquivo:mapa')

/** A vida da ficha; `null` = torta. O jeito e o dia (R2) tortos saem sozinhos, e a vida fica. */
function lerVida(valor: unknown): VidaDaFicha | null {
  if (!isRecord(valor)) return null
  if (valor.sala !== undefined && !idBom(valor.sala)) return null
  const vida: VidaDaFicha = valor.sala === undefined ? {} : { sala: valor.sala }
  const jeito = lerJeito(valor.jeito)
  if (jeito !== undefined) vida.jeito = jeito
  const dia = lerDia(valor.dia)
  if (dia !== undefined) vida.dia = dia
  // R3.2: a Atenção torta sai sozinha (volta ao Normal).
  const atencao = ATENCOES_DO_GUARDA.find((a) => a === valor.atencao)
  if (atencao !== undefined) vida.atencao = atencao
  // R4.1: o "Ao flagrar" torto sai sozinho (volta ao Corre atrás).
  const aoFlagrar = AOS_FLAGRAR.find((a) => a === valor.aoFlagrar)
  if (aoFlagrar !== undefined) vida.aoFlagrar = aoFlagrar
  const falas = lerFalas(valor.falas)
  if (falas !== undefined) vida.falas = falas
  // R2.4: o jeito salvo, a cor e o cone; cada um torto sai sozinho.
  Object.assign(vida, lerMarcasDoJeito(valor))
  return vida
}

/** As falas do guarda. Sem a chave, tortas: ele abre calado. A frase torta sai sozinha (volta à de fábrica); a longa é cortada. */
function lerFalas(valor: unknown): FalasDoGuarda | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  const falas: FalasDoGuarda = { ligada: valor.ligada }
  for (const momento of MOMENTOS_DA_FALA) {
    const frase = valor[momento]
    if (typeof frase === 'string') falas[momento] = frase.slice(0, FALA_MAX_LETRAS)
  }
  return falas
}

/** Uma área de gente; `null` = torta. */
function lerArea(valor: unknown): AreaDeGente | null {
  if (!isRecord(valor) || !idBom(valor.id) || !idBom(valor.sala)) return null
  const { quantidade, ligada } = valor
  if (typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 0 || quantidade > QUANTIDADE_MAXIMA_DA_AREA) return null
  if (ligada !== undefined && typeof ligada !== 'boolean') return null
  const area: AreaDeGente = { id: valor.id, sala: valor.sala, quantidade }
  if (ligada !== undefined) area.ligada = ligada
  // R1.3: a roupa do lugar e o balanço. Torto sai sozinho (volta ao padrão), e a área fica.
  const roupaDoLugar = lerRoupaDoLugar(valor.roupaDoLugar)
  if (roupaDoLugar !== undefined) area.roupaDoLugar = roupaDoLugar
  const balanco = lerBalanco(valor.balanco)
  if (balanco !== undefined) area.balanco = balanco
  // R1.1 e R1.2: o que faz, a hora do dia e o susto. Torto sai sozinho (volta ao padrão), e a área fica.
  const fazer = FAZERES_DA_GENTE.find((f) => f === valor.fazer)
  if (fazer !== undefined) area.fazer = fazer
  const porHora = lerPorHora(valor.porHora)
  if (porHora !== undefined) area.porHora = porHora
  const susto = lerSusto(valor.susto)
  if (susto !== undefined) area.susto = susto
  // Cidade viva, C3: o Senta. Torto sai sozinho (volta ao desligado), e a área fica.
  const senta = lerSenta(valor.senta)
  if (senta !== undefined) area.senta = senta
  // Cidade viva, V4: a zona (o id). Torta sai com aviso (volta a "Só esta área"), e a área fica.
  if (valor.zona !== undefined) {
    if (idBom(valor.zona)) area.zona = valor.zona
    else avisarCampoIgnorado('arquivo:mapa', 'gente.zona')
  }
  // Cidade viva, B5: a rua pintada. Sem as casas a área não tem lugar nenhum: a pintura torta leva a área, com aviso.
  if (valor.mancha !== undefined) {
    const mancha = lerMancha(valor.mancha)
    if (mancha === null) {
      avisarCampoIgnorado('arquivo:mapa', 'gente.mancha')
      return null
    }
    area.mancha = mancha
  }
  // Só num pedaço da Sala. Torto sai sozinho, com aviso, e a gente volta à Sala toda.
  if (valor.pedaco !== undefined && area.mancha === undefined) {
    const pedaco = lerMancha(valor.pedaco)
    if (pedaco === null) avisarCampoIgnorado('arquivo:mapa', 'gente.pedaco')
    else area.pedaco = pedaco
  }
  // O nome da rua. Torto ou vazio sai sozinho (volta a "Rua"), e a área fica.
  const nome = typeof valor.nome === 'string' ? valor.nome.trim().slice(0, LETRAS_DO_NOME_DA_RUA).trim() : ''
  if (nome !== '') area.nome = nome
  return area
}

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

/** As casas pintadas da rua; `null` = tortas. O texto dos bits tem de ter o tamanho exato da caixa. */
function lerMancha(valor: unknown): ManchaDeGente | null {
  if (!isRecord(valor)) return null
  const { casa, coluna, linha, colunas, linhas, bits, piso, cercada } = valor
  if (typeof casa !== 'number' || !Number.isFinite(casa) || casa <= 0) return null
  if (typeof coluna !== 'number' || !Number.isInteger(coluna) || typeof linha !== 'number' || !Number.isInteger(linha)) return null
  if (typeof colunas !== 'number' || !Number.isInteger(colunas) || colunas < 1 || typeof linhas !== 'number' || !Number.isInteger(linhas) || linhas < 1) return null
  if (colunas * linhas > TETO_DE_CASAS_DO_GAS || typeof bits !== 'string' || !BASE64.test(bits)) return null
  if (bits.length !== Math.ceil(Math.ceil((colunas * linhas) / 8) / 3) * 4) return null
  if (piso !== undefined && (typeof piso !== 'number' || !Number.isInteger(piso))) return null
  return { casa, coluna, linha, colunas, linhas, bits, ...(piso === undefined ? {} : { piso }), ...(cercada === true ? { cercada } : {}) }
}

/** Um número finito do disco preso entre `min` e `max`; senão `undefined`. */
function numeroEntre(valor: unknown, min: number, max: number): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : undefined
}

function lerPorHora(valor: unknown): GenteNaHora | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  const dia = numeroEntre(valor.dia, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  const tarde = numeroEntre(valor.tarde, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  const noite = numeroEntre(valor.noite, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  if (dia === undefined || tarde === undefined || noite === undefined) return undefined
  return { ligada: valor.ligada, dia, tarde, noite }
}

function lerSusto(valor: unknown): SustoDaGente | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  const volta = numeroEntre(valor.volta, VOLTA_MINIMA_DO_SUSTO, VOLTA_MAXIMA_DO_SUSTO)
  return volta === undefined ? undefined : { ligado: valor.ligado, volta }
}

/** O Senta: as porcentagens de 0 a 100 e o tempo no teto; o mínimo maior que o máximo vira o máximo. */
function lerSenta(valor: unknown): SentaDaGente | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  const chance = numeroEntre(valor.chance, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  const quantos = numeroEntre(valor.quantos, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  const maxS = numeroEntre(valor.maxS, TEMPO_MINIMO_SENTADO_S, TEMPO_MAXIMO_SENTADO_S)
  const minS = numeroEntre(valor.minS, TEMPO_MINIMO_SENTADO_S, TEMPO_MAXIMO_SENTADO_S)
  if (chance === undefined || quantos === undefined || minS === undefined || maxS === undefined) return undefined
  return { ligado: valor.ligado, chance, quantos, minS: Math.min(minS, maxS), maxS }
}

function lerRoupaDoLugar(valor: unknown): RoupaDoLugar | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  const roupa: RoupaDoLugar = { ligada: valor.ligada }
  if (typeof valor.lugar === 'string' && (LUGARES_DA_GENTE as readonly string[]).includes(valor.lugar)) roupa.lugar = valor.lugar as LugarDaGente
  return roupa
}

function lerBalanco(valor: unknown): BalancoDaGente | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean' || typeof valor.forca !== 'number' || !Number.isFinite(valor.forca)) return undefined
  return { ligado: valor.ligado, forca: Math.min(FORCA_MAXIMA_DO_BALANCO, Math.max(FORCA_MINIMA_DO_BALANCO, valor.forca)) }
}

/** A lista de áreas: só lista; área torta sai e as boas ficam (lista que sobra vazia some). */
function lerAreas(valor: unknown): AreaDeGente[] | null {
  if (!Array.isArray(valor)) return null
  const boas: AreaDeGente[] = []
  for (const bruta of valor) {
    const area = lerArea(bruta)
    if (area !== null && !boas.some((b) => b.id === area.id)) boas.push(area)
  }
  return boas
}

/** A ficha do disco com a vida conferida: ausente continua ausente, torta sai e a ficha volta a ser a de sempre. */
export function fichaComVidaDoArquivo(token: Token): Token {
  if (!('vida' in token)) return token
  const { vida: crua, ...semVida } = token
  const vida = opcionalDaFicha('vida', crua, lerVida)
  return vida === undefined ? semVida : { ...semVida, vida }
}

/** A ficha do disco com o censo conferido (Cidade viva, V4): ausente continua ausente, torto sai com aviso e a ficha fica. */
export function fichaComCensoDoArquivo(token: Token): Token {
  if (!('censo' in token)) return token
  const { censo: cru, ...semCenso } = token
  const censo = opcionalDaFicha('censo', cru, lerCensoDaFicha)
  return censo === undefined ? semCenso : { ...semCenso, censo }
}

/** O campo `gente` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou sem nenhuma área boa. */
export function genteDoArquivo(valor: unknown): Pick<MapData, 'gente'> {
  const gente = opcionalDoMapa('gente', valor, lerAreas)
  return gente === undefined || gente.length === 0 ? {} : { gente }
}

/** Um custo do som lido do disco: número de 0 ao teto; senão `undefined`. */
function custoDoSom(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= CUSTO_MAXIMO_DO_SOM ? valor : undefined
}

/** A vida da cena (R3); `null` = torta. Cada ajuste torto sai sozinho (volta ao padrão), e os bons ficam. */
function lerVidaDaCena(valor: unknown): VidaDaCena | null {
  if (!isRecord(valor)) return null
  const v: VidaDaCena = {}
  const ruido = MODOS_DO_BARULHO.find((m) => m === valor.ruido)
  if (ruido !== undefined) v.ruido = ruido
  if (typeof valor.secretaSegura === 'boolean') v.secretaSegura = valor.secretaSegura
  if (isRecord(valor.som)) {
    const porta = custoDoSom(valor.som.porta)
    const parede = custoDoSom(valor.som.parede)
    if (porta !== undefined && parede !== undefined) v.som = { porta, parede }
  }
  const estranha = ESTRANHA_QUEM.find((e) => e === valor.estranha)
  if (estranha !== undefined) v.estranha = estranha
  if (Array.isArray(valor.proibidas)) {
    const proibidas = [...new Set(valor.proibidas.filter(idBom))]
    if (proibidas.length > 0) v.proibidas = proibidas
  }
  // R5.1: a furtividade da cena; torta sai (volta a desligada).
  const furtividade = lerFurtividade(valor.furtividade)
  if (furtividade !== null) v.furtividade = furtividade
  return v
}

/** O campo `vidaDaCena` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou vazio. */
export function vidaDaCenaDoArquivo(valor: unknown): Pick<MapData, 'vidaDaCena'> {
  const vidaDaCena = opcionalDoMapa('vidaDaCena', valor, lerVidaDaCena)
  return vidaDaCena === undefined || Object.keys(vidaDaCena).length === 0 ? {} : { vidaDaCena }
}
