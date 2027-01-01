/**
 * REFAZER GUARDANDO, na base da Marinha e na megaestrutura. As duas guardam no mapa só as escolhas e a lista das peças: para saber o que o mestre mexeu,
 * a planta de antes é feita de novo e levantada num mapa vazio (`nasceu`). Daí em diante a conta é a dos lugares prontos. O relevo se acerta aqui: a
 * forma dele só vale no andar. Puro.
 */
import { isRecord } from '../../../lib/fio/validar'
import type { MapData } from '../../../types/map'
import type { FormaDoRelevo } from '../../../types/mapa/relevo'
import { caixaDaForma } from '../../relevo/aMao/contorno'
import { mover } from '../../relevo/aMao/editar'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo } from '../../relevo/noMapa'
import { acharInteiro, type RefDoInteiro } from '../inteiro'
import { comAsCoisas, semAsCoisas, suasCoisas } from './coisas'
import { guardarAsPecas, type PecaDoRegistro, type Registro } from './guardar'
import { NAO_DA_PARA_GUARDAR } from './lugar'
import { comoNasceu } from './peca'
import { recadoDoQueFicou } from './recado'

/** A obra de antes, num mapa vazio. */
export interface ObraQueNasceu {
  readonly map: MapData
  readonly registro: Registro
}
export interface ObraPosta<R> {
  readonly map: MapData
  readonly registro: R
  readonly avisos: readonly string[]
}
interface PedidoDaObra<R> {
  readonly map: MapData
  readonly ref: RefDoInteiro
  readonly nasceu: ObraQueNasceu
  /** Refaz a obra num mapa sem o que o mestre pôs nela. */
  readonly refazer: (limpo: MapData) => ObraPosta<R> | null
  readonly mesmaPlanta: boolean
}

const morrosDe = ({ pecas }: Registro): readonly PecaDoRegistro[] => pecas.filter((p) => p.tipo === 'relevo')
const formaDe = (map: MapData, { id, piso = 0 }: PecaDoRegistro): FormaDoRelevo | undefined => alturasDoAndar(map, piso)?.formas.find((f) => f.id === id)

const O_RELEVO_SAIU = 'O relevo que você mexeu não serve no arranjo novo e saiu. Ctrl+Z traz de volta.'

const meioDaForma = (map: MapData, p: PecaDoRegistro): { readonly x: number; readonly y: number } | null => {
  const [forma, alturas] = [formaDe(map, p), alturasDoAndar(map, p.piso ?? 0)]
  if (forma === undefined || alturas === undefined) return null
  const [x0, y0, x1, y1] = caixaDaForma(forma)
  return { x: ((x0 + x1) / 2) * alturas.grade, y: ((y0 + y1) / 2) * alturas.grade }
}

/** O morro dele entra no lugar do que a planta pôs, e anda tanto quanto o morro daquela planta andou. */
function comEsteMorro(map: MapData, { id, piso = 0 }: PecaDoRegistro, dele: FormaDoRelevo | undefined, anda: { readonly x: number; readonly y: number }): MapData {
  const { piso: alturas, medida } = cenaDoRelevo(map, piso)
  const formas = alturas.formas.flatMap((f): FormaDoRelevo[] => (f.id !== id ? [f] : dele === undefined ? [] : [{ ...dele, id, trancada: undefined }]))
  const trocado = { ...alturas, formas }
  const feito = dele === undefined ? { piso: trocado, id: null, avisos: [] } : mover({ piso: trocado, medida }, [id], anda.x / alturas.grade, anda.y / alturas.grade)
  const comTranca = feito.piso.formas.map((f): FormaDoRelevo => (f.id === id && dele?.trancada === true ? { ...f, trancada: true } : f))
  return comOGestoNoRelevo(map, piso, { ...feito, piso: { ...feito.piso, formas: comTranca } }).map
}

/** O morro que o mestre mexeu fica no papel do mesmo morro da planta nova, e o que ele tirou não volta. Noutro arranjo a forma dele não serve, e a tela diz. */
function comOsMorrosDele(antes: MapData, era: Registro, nasceu: ObraQueNasceu, depois: MapData, novo: Registro, mesmaPlanta: boolean): { readonly map: MapData; readonly ficaram: number; readonly avisos: readonly string[] } {
  const [eram, nasceram, novos] = [morrosDe(era), morrosDe(nasceu.registro), morrosDe(novo)]
  const mexidos = eram.flatMap((p, i) => {
    const [agora, feito] = [formaDe(antes, p), nasceram[i] === undefined ? undefined : formaDe(nasceu.map, nasceram[i])]
    return feito === undefined || (agora !== undefined && comoNasceu('relevo', agora, feito)) ? [] : [{ agora, nova: novos[i], eraEm: meioDaForma(nasceu.map, nasceram[i]) }]
  })
  if (mexidos.length === 0) return { map: depois, ficaram: 0, avisos: [] }
  if (!mesmaPlanta) return { map: depois, ficaram: 0, avisos: [O_RELEVO_SAIU] }
  const servem = mexidos.filter((m) => m.nova !== undefined || m.agora === undefined)
  const map = servem.reduce((atual, { agora, nova, eraEm }) => {
    const ficouEm = nova === undefined ? null : meioDaForma(atual, nova)
    return nova === undefined || ficouEm === null || eraEm === null ? atual : comEsteMorro(atual, nova, agora, { x: ficouEm.x - eraEm.x, y: ficouEm.y - eraEm.y })
  }, depois)
  return { map, ficaram: servem.length, avisos: servem.length === mexidos.length ? [] : [O_RELEVO_SAIU] }
}

/** `null` = não cabe em mapa nenhum. */
export function obraGuardando<R extends Registro>({ map, ref, nasceu, refazer, mesmaPlanta }: PedidoDaObra<R>): ObraPosta<Omit<R, 'pecas' | 'placa'> & Pick<Registro, 'pecas' | 'placa'>> | typeof NAO_DA_PARA_GUARDAR | null {
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return null
  const era: Registro = inteiro.registro
  if (nasceu.registro.largura !== era.largura || nasceu.registro.altura !== era.altura) return NAO_DA_PARA_GUARDAR
  const coisas = suasCoisas(map, inteiro)
  const posta = refazer(semAsCoisas(map, coisas))
  if (posta === null) return null
  const novo: Registro = posta.registro
  const feito = guardarAsPecas({ antes: map, era, nasceu: { map: nasceu.map, pecas: nasceu.registro.pecas }, depois: posta.map, novo, mesmaPlanta })
  if (feito === null) return NAO_DA_PARA_GUARDAR
  const comMorros = comOsMorrosDele(map, era, nasceu, feito.map, novo, mesmaPlanta)
  const comTudo = comAsCoisas(map, comMorros.map, coisas, feito.passoPara)
  const conta = feito.conta()
  const { pecas: _pecas, placa: _placa, ...registro } = posta.registro
  return {
    map: comTudo, registro: { ...registro, pecas: feito.pecas, ...(feito.placa === undefined ? {} : { placa: feito.placa }) },
    avisos: [...posta.avisos, ...recadoDoQueFicou({ ...conta, ficaram: conta.ficaram + comMorros.ficaram }), ...comMorros.avisos],
  }
}

/** O mesmo arranjo: das escolhas, só mudaram as que não mexem na planta. */
export const mesmoArranjo = <T extends object>(a: T, b: T, campos: readonly (keyof T)[]): boolean =>
  campos.every((campo) => (isRecord(a[campo]) || isRecord(b[campo]) ? JSON.stringify(a[campo]) === JSON.stringify(b[campo]) : a[campo] === b[campo]))
