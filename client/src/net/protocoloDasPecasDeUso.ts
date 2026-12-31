/**
 * AS PEÇAS QUE SE USAM (29/12/2026): o quadro de investigação, o extintor, o pórtico que só apita com metal e, desde 31/12/2026, o
 * elevador. A página só sabe que a peça se olha ou se usa (`Prop.quadroNaTela`, `Prop.extintorNaTela`, `PlataformaVista.chama`) e pede; o
 * mestre confere tudo de novo (`sessao/`). O quadro vai montado para quem olha (`regras/quadro/vista.ts`), e a novidade diz só que há uma. Página antiga ignora; o mestre antigo não manda
 * as marcas, e a nova não pede.
 */
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'
import { ehRefDeMidia } from '../lib/midia'
import { ehPiso } from '../lib/pisoDaEntidade'
import { MARCA_TEXTO_MAX } from '../lib/marcas'
import { COISAS_NO_QUADRO_MAX, FIOS_NO_QUADRO_MAX, ID_DO_QUADRO_MAX, LADO_DA_CORTICA, TEXTO_DO_BILHETE_MAX } from '../regras/quadro/leitura'
import { RECUSAS_DO_QUADRO, RESPOSTAS_DO_EXTINTOR, type RecusaNoQuadro, type RespostaDoExtintor } from '../regras/quadro/textos'
import type { CoisaNaVista, FioNaVista, VistaDoQuadro } from '../regras/quadro/vista'

const ID_MAX = 200
const NOME_MAX = 200
/** As do mestre e as delas. */
const COISAS_NA_VISTA_MAX = COISAS_NO_QUADRO_MAX * 2

export type PecaDeUsoPlayerMessage =
  | { type: 'quadro.olhar'; propId: string }
  | { type: 'quadro.fechar'; propId: string }
  | { type: 'quadro.prender'; propId: string; texto: string }
  | { type: 'quadro.tirar'; propId: string; itemId: string }
  | { type: 'extintor.usar'; propId: string }
  /** O elevador que na tela dela está em `x`, `y` (ela não recebe o id dele) vai ao andar `piso`: o dela chama, outro a leva. */
  | { type: 'plataforma.ir'; x: number; y: number; piso: number }

export type PecaDeUsoHostMessage =
  /** `podePrender`: o mestre deixa as jogadoras prenderem bilhete neste quadro. */
  | { type: 'quadro.vista'; propId: string; vista: VistaDoQuadro; podePrender?: true }
  | { type: 'quadro.recusado'; propId: string; motivo: RecusaNoQuadro }
  /** Há algo novo para ela num quadro que está na tela dela. Sem quantas nem o quê. */
  | { type: 'quadro.novidade'; propId: string }
  | { type: 'extintor.resposta'; propId: string; como: RespostaDoExtintor }
  /** O pórtico acende e apita: só a quem tem na tela ele e a ficha que passou. */
  | { type: 'detector.apitou'; propId: string }

export function parsePecaDeUsoPlayerMessage({ type, propId, texto, itemId, x, y, piso }: Record<string, unknown>): PecaDeUsoPlayerMessage | null {
  if (type === 'plataforma.ir') return ehNumeroFinito(x) && ehNumeroFinito(y) && ehPiso(piso) ? { type, x, y, piso } : null
  if (!ehTextoAte(propId, 1, ID_MAX)) return null
  if (type === 'quadro.olhar' || type === 'quadro.fechar' || type === 'extintor.usar') return { type, propId }
  if (type === 'quadro.prender') return ehTextoAte(texto, 1, MARCA_TEXTO_MAX) ? { type, propId, texto } : null
  if (type === 'quadro.tirar') return ehTextoAte(itemId, 1, ID_DO_QUADRO_MAX) ? { type, propId, itemId } : null
  return null
}

const naCortica = (valor: unknown): valor is number => ehNumeroFinito(valor) && valor >= 0 && valor <= LADO_DA_CORTICA

function lerCoisa(valor: unknown): CoisaNaVista | null {
  if (!isRecord(valor) || !ehTextoAte(valor.id, 1, ID_DO_QUADRO_MAX) || !naCortica(valor.x) || !naCortica(valor.y)) return null
  const lugar = { id: valor.id, x: valor.x, y: valor.y }
  if (valor.tipo === 'foto') return ehRefDeMidia(valor.imagem) ? { ...lugar, tipo: 'foto', imagem: valor.imagem, ...(ehTextoAte(valor.legenda, 1, NOME_MAX) ? { legenda: valor.legenda } : {}) } : null
  if (valor.tipo === 'bilhete') {
    if (!ehTextoAte(valor.texto, 1, TEXTO_DO_BILHETE_MAX)) return null
    return { ...lugar, tipo: 'bilhete', texto: valor.texto, ...(ehTextoAte(valor.de, 1, NOME_MAX) ? { de: valor.de } : {}), ...(valor.meu === true ? { meu: true } : {}) }
  }
  if (valor.tipo !== 'cartao' || !ehTextoAte(valor.nome, 1, NOME_MAX)) return null
  return { ...lugar, tipo: 'cartao', nome: valor.nome, ...(ehTextoAte(valor.verbeteId, 1, ID_MAX) ? { verbeteId: valor.verbeteId } : {}) }
}

function lerFio(valor: unknown): FioNaVista | null {
  if (!isRecord(valor) || !ehTextoAte(valor.id, 1, ID_DO_QUADRO_MAX) || !ehTextoAte(valor.de, 1, ID_DO_QUADRO_MAX) || !ehTextoAte(valor.para, 1, ID_DO_QUADRO_MAX)) return null
  return { id: valor.id, de: valor.de, para: valor.para, ...(ehTextoAte(valor.palavra, 1, NOME_MAX) ? { palavra: valor.palavra } : {}) }
}

/** Tudo ou nada: uma linha torta derruba a lista. */
function lerLista<T>(valor: unknown, teto: number, ler: (um: unknown) => T | null): T[] | null {
  if (!Array.isArray(valor) || valor.length > teto) return null
  const lidos = valor.flatMap((um: unknown) => ler(um) ?? [])
  return lidos.length === valor.length ? lidos : null
}

export function parsePecaDeUsoHostMessage(data: unknown): PecaDeUsoHostMessage | null {
  if (!isRecord(data) || !ehTextoAte(data.propId, 1, ID_MAX)) return null
  const { type, propId } = data
  if (type === 'quadro.novidade' || type === 'detector.apitou') return { type, propId }
  if (type === 'quadro.recusado') {
    const motivo = RECUSAS_DO_QUADRO.find((um) => um === data.motivo)
    return motivo === undefined ? null : { type, propId, motivo }
  }
  if (type === 'extintor.resposta') {
    const como = RESPOSTAS_DO_EXTINTOR.find((um) => um === data.como)
    return como === undefined ? null : { type, propId, como }
  }
  if (type !== 'quadro.vista' || !isRecord(data.vista)) return null
  const coisas = lerLista(data.vista.coisas, COISAS_NA_VISTA_MAX, lerCoisa)
  const fios = lerLista(data.vista.fios, FIOS_NO_QUADRO_MAX, lerFio)
  if (coisas === null || fios === null) return null
  return { type, propId, vista: { coisas, fios }, ...(data.podePrender === true ? { podePrender: true } : {}) }
}
