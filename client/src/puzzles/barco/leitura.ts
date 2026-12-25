/** O que chega de fora no puzzle do barco: o progresso do disco, a vista e a jogada do fio, campo a campo (o `leitor.ts` e o `protocoloDoPuzzle.ts` estão perto do teto de linhas). */
import { AVARIAS_DO_BARCO, DESENHOS_DO_BARCO, FEITOS_NO_BARCO, MATERIAIS_DO_BARCO, MATERIAIS_POR_OBRA_MAX, MODOS_DO_BARCO, NOME_DA_PECA_MAX, OBRAS_DO_BARCO, QUANTIDADE_DO_MATERIAL_MAX } from '../tipos'
import type { AcaoNoBarco, AvariaDoBarco, BarcoNaVista, BarcoNoProgresso, MaterialNaVista, MaterialPosto, ObraDoBarco, ObraNaVista, ObraNoProgresso, PecaPosta, QuemMexe } from '../tipos'
import { ehRefDeMidia } from '../../lib/midia'
import { GESTO_DA_OBRA } from './barco'

const NOME_MAX = 60
const COR = /^#[0-9a-f]{6}$/

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function ehInteiro(valor: unknown, min: number, max: number): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max
}

const obraLida = (valor: unknown): ObraDoBarco | undefined => OBRAS_DO_BARCO.find((nome) => nome === valor)
const avariasLidas = (valor: unknown): AvariaDoBarco[] => (Array.isArray(valor) ? AVARIAS_DO_BARCO.filter((nome) => valor.includes(nome)) : [])

/** O progresso guardado; `null` = torto (o barco recomeça). O posto que não se lê sai sozinho: o resto do grupo não perde o que pôs. */
export function lerBarcoNoProgresso(valor: unknown, lerPosta: (bruto: unknown) => PecaPosta | null, lerQuem: (bruto: unknown) => QuemMexe): BarcoNoProgresso | null {
  if (!isRecord(valor) || !Array.isArray(valor.obras)) return null
  const obras: ObraNoProgresso[] = []
  for (const bruta of valor.obras) {
    if (!isRecord(bruta)) continue
    const id = obraLida(bruta.id)
    if (id === undefined || obras.some((obra) => obra.id === id)) continue
    const postos = (Array.isArray(bruta.postos) ? bruta.postos : []).flatMap((posto): MaterialPosto[] => {
      const peca = lerPosta(posto)
      return peca === null || !isRecord(posto) || !ehInteiro(posto.quantos, 1, QUANTIDADE_DO_MATERIAL_MAX) ? [] : [{ ...peca, quantos: posto.quantos }]
    })
    const total = GESTO_DA_OBRA[id].passos
    const passos = ehInteiro(bruta.passos, 0, total) ? bruta.passos : 0
    obras.push({ id, postos, passos, pronta: passos === total ? lerQuem(bruta.pronta) : null })
  }
  const ultima = isRecord(valor.ultima) ? valor.ultima : null
  const fez = FEITOS_NO_BARCO.find((nome) => nome === ultima?.fez)
  const obra = obraLida(ultima?.obra)
  return { obras, olhadas: avariasLidas(valor.olhadas), ultima: ultima === null || fez === undefined || obra === undefined ? null : { fez, obra, por: lerQuem(ultima.por) } }
}

function materialLido(valor: unknown): MaterialNaVista | null {
  if (!isRecord(valor) || !ehInteiro(valor.posto, 0, QUANTIDADE_DO_MATERIAL_MAX)) return null
  if (valor.nome === null) return { nome: null, arte: null, quantidade: null, posto: 0 }
  if (typeof valor.nome !== 'string' || !ehInteiro(valor.quantidade, 1, QUANTIDADE_DO_MATERIAL_MAX)) return null
  return { nome: valor.nome.slice(0, NOME_DA_PECA_MAX), arte: MATERIAIS_DO_BARCO.find((nome) => nome === valor.arte) ?? null, quantidade: valor.quantidade, posto: valor.posto, ...(ehRefDeMidia(valor.imagem) ? { imagem: valor.imagem } : {}) }
}

function obraNaVistaLida(valor: unknown): ObraNaVista | null {
  if (!isRecord(valor) || !Array.isArray(valor.materiais) || valor.materiais.length > MATERIAIS_POR_OBRA_MAX) return null
  const id = obraLida(valor.id)
  const materiais = valor.materiais.map(materialLido)
  if (id === undefined || !ehInteiro(valor.passos, 0, GESTO_DA_OBRA[id].passos) || !materiais.every((material): material is MaterialNaVista => material !== null)) return null
  return { id, materiais, passos: valor.passos, ...(typeof valor.por === 'string' ? { por: valor.por.slice(0, NOME_MAX) } : {}), ...(valor.soNoDesenho === true ? { soNoDesenho: true as const } : {}) }
}

/** O barco como a página o recebe. Torto = `null`, e a vista vem sem ele (o leitor de quem chama avisa). */
export function lerBarcoNaVista(valor: unknown): BarcoNaVista | null {
  if (!isRecord(valor) || !Array.isArray(valor.obras) || valor.obras.length > OBRAS_DO_BARCO.length) return null
  const modo = MODOS_DO_BARCO.find((nome) => nome === valor.modo)
  const barco = DESENHOS_DO_BARCO.find((nome) => nome === valor.barco)
  const obras = valor.obras.map(obraNaVistaLida)
  if (modo === undefined || barco === undefined || !obras.every((obra): obra is ObraNaVista => obra !== null)) return null
  const { corpo, faixa } = valor
  if (typeof corpo !== 'string' || typeof faixa !== 'string' || !COR.test(corpo) || !COR.test(faixa) || !ehInteiro(valor.quantas, 0, OBRAS_DO_BARCO.length)) return null
  const vista: BarcoNaVista = { modo, barco, corpo, faixa, obras, quantas: valor.quantas, ultima: null }
  if (valor.porOlhar !== undefined) vista.porOlhar = avariasLidas(valor.porOlhar)
  if (valor.aindaFalta === true) vista.aindaFalta = true
  if (isRecord(valor.ultima)) {
    const { fez: bruto, obra: qual, por } = valor.ultima
    const fez = FEITOS_NO_BARCO.find((nome) => nome === bruto)
    const obra = obraLida(qual)
    if (fez !== undefined && obra !== undefined && typeof por === 'string') vista.ultima = { fez, obra, por: por.slice(0, NOME_MAX) }
  }
  return vista
}

/** A jogada do fio; `undefined` = não é deste puzzle; `null` = é, e veio torta. `lerId` é a régua de id solto de quem chama. */
export function lerAcaoDoBarco(valor: Record<string, unknown>, lerId: (bruto: unknown) => string | null): AcaoNoBarco | null | undefined {
  const { tipo } = valor
  if (tipo !== 'material' && tipo !== 'materiais' && tipo !== 'pegarDeVolta' && tipo !== 'trabalhar' && tipo !== 'examinar') return undefined
  const obra = obraLida(valor.obra)
  if (obra === undefined) return null
  if (tipo === 'material') {
    const vagaId = lerId(valor.vagaId)
    return vagaId === null ? null : { tipo, obra, vagaId }
  }
  if (tipo === 'trabalhar') return ehInteiro(valor.ate, 1, GESTO_DA_OBRA[obra].passos) ? { tipo, obra, ate: valor.ate } : null
  return { tipo, obra }
}
