/**
 * A T3 DO ESGOTO ABANDONADO (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 6): o Rio de Baixo e a
 * Obra Velha com a Linha Sul (`rioDeBaixo.ts`), a Linha Norte de 3 elos na Montante (o registro da descarga baixa o
 * tanque alto; o registro do fundo baixa o tanque baixo; a válvula da linha solta a tranca N), o final (a alavanca da
 * Grande Comporta, que só engata com a roda) e a escada da tribuna (`porta-m-12`, Mercado | Fornalha). As trancas M e N
 * da T1b passam às Linhas Sul (tranca S) e Norte: a Descarga de emergência fica só com a água dela. Sem história, sem
 * nome de personagem. Casas.
 */
import type { MapData } from '../../src/types/map'
import { luz, mudarPorta, objeto, pino, sala, vao } from './geometria'
import { NOME_DO_SIMBOLO } from '../../src/puzzles/combinacao'
import { automacaoDaValvula, efeitoEstado, efeitoNivel, efeitoPorta } from './pecasDaT1b'
import { efeitoLuz, valvula } from './pecasDaT2'
import { automacaoComItem, efeitoComporta, ponteDePedra, tanqueReto } from './pecasDaT3'
import { ESTADO_DESCARGA } from './montante'
import { montarRioDeBaixo, SIMBOLOS_DO_PORTICO } from './rioDeBaixo'

const COR_N = '#4c5660'
const LUZ_FRIA = '#9ec8ff'
const AMARELO = '#ffd27a'
export const TANQUE_ALTO = 'tanque-alto'
export const TANQUE_BAIXO = 'tanque-baixo'
export const ROTULO_DA_RODA = 'Roda da Grande Comporta'

/** A Linha Norte: o tanque alto e o tanque baixo a leste do tanque de descarga, cada um de parede a parede. */
function linhaNorte(mapa: MapData): MapData {
  let m = sala(mapa, 'n-tanque-alto', 'N: Tanque alto', 116, 1, 126, 8, COR_N)
  m = sala(m, 'n-tanque-baixo', 'N: Tanque baixo', 117, 8, 126, 14, COR_N)
  m = vao(m, 116, 3.5) // tanque de descarga | tanque alto (o lado oeste)
  m = vao(m, 124.5, 8) // tanque alto | tanque baixo (os dois lados leste)
  m = tanqueReto(m, TANQUE_ALTO, 'Tanque alto', 119, 1, 123, 8)
  m = tanqueReto(m, TANQUE_BAIXO, 'Tanque baixo', 120, 8, 123, 14)
  m = ponteDePedra(m, 'ponte-do-tanque-alto', 121, 4.5, 5, false)
  m = ponteDePedra(m, 'ponte-do-tanque-baixo', 121.5, 11, 4.5, false)
  // A água do tanque alto cai do cano da parede norte; a do baixo some no ralo da parede sul.
  m = objeto(m, 'cano-do-tanque-alto', 'cano', 121, 1.4, 1.5, 1)
  m = objeto(m, 'ralo-do-tanque-baixo', 'bueiro', 121.5, 13.6, 1.5, 1)
  // Elo 1: o registro da descarga (o nicho da T1b) baixa também o tanque alto e acende a luz da ponte.
  const elo1 = automacaoDaValvula([efeitoNivel('tanque-de-descarga', 'baixa'), efeitoEstado(ESTADO_DESCARGA, 'Solta'), efeitoNivel(TANQUE_ALTO, 'baixa'), efeitoLuz('luz-linha-norte-1', 'acender')])
  if (!m.pins.some((p) => p.id === 'registro-da-descarga')) throw new Error('sem o registro da descarga')
  m = { ...m, pins: m.pins.map((p) => (p.id === 'registro-da-descarga' ? { ...p, description: 'Roda azul. Setas: TANQUE, TANQUE ALTO.', automacao: elo1 } : p)) }
  m = luz(m, 'luz-linha-norte-1', 121, 4.5, 1.5, LUZ_FRIA, { apagada: true })
  m = pino(m, 'perigo-tanque-alto', 117.5, 6.5, 'interrogacao', 'Perigo: tanque alto', 'Na Alta, a água cobre a ponte.')
  // Elo 2: do outro lado do tanque alto, o registro do fundo baixa o tanque baixo.
  m = valvula(m, 'registro-do-fundo', 124.5, 4.5, 'Registro do fundo', 'Roda azul. Seta: TANQUE BAIXO.', [efeitoNivel(TANQUE_BAIXO, 'baixa'), efeitoLuz('luz-linha-norte-2', 'acender')])
  m = luz(m, 'luz-linha-norte-2', 121.5, 11, 1.5, LUZ_FRIA, { apagada: true })
  m = pino(m, 'placa-do-tanque-baixo', 124.5, 12.5, 'interrogacao', 'Placa', 'TANQUE BAIXO. Seta: TRANCA N.')
  // Elo 3: do outro lado do tanque baixo, a válvula da linha solta a tranca N e acende a luz dela.
  return valvula(m, 'valvula-da-linha-norte', 118.5, 11, 'Válvula da linha Norte', 'Volante grande. Seta: TRANCA N.', [efeitoPorta('tranca-n', 'abrir'), efeitoLuz('luz-tranca-n', 'acender')])
}

/** O final: a alavanca da Grande Comporta (a jogadora puxa; só engata com a roda na mochila) fecha a comporta. */
function alavancaDaGrandeComporta(mapa: MapData): MapData {
  if (!mapa.props.some((p) => p.id === 'grande-comporta-1')) throw new Error('sem a Grande Comporta')
  const automacao = automacaoComItem(ROTULO_DA_RODA, 'Falta a roda.', [efeitoComporta('grande-comporta-1', 'fechar'), efeitoLuz('luz-da-grande-comporta', 'acender')])
  let m = pino(mapa, 'alavanca-da-grande-comporta', 72.5, 33.5, 'alavanca', 'Alavanca da comporta', 'Engate da roda. Fecha a Grande Comporta.', { automacao })
  m = luz(m, 'luz-da-grande-comporta', 75.3, 33.6, 1.5, AMARELO, { apagada: true })
  return { ...m, pins: m.pins.map((p) => (p.id === 'roda-da-grande-comporta' && p.item ? { ...p, item: { ...p.item, descricao: 'Engata na alavanca da Grande Comporta.' } } : p)) }
}

/** `porta-m-12`: a escada da tribuna desce do Mercado à sala da fornalha. */
function escadaDaTribuna(mapa: MapData): MapData {
  let m = sala(mapa, 'o-escada-da-tribuna', 'O: Escada da tribuna', 21, 21, 23, 24, '#7a5a44')
  m = mudarPorta(m, 'porta-m-12', { locked: false })
  m = vao(m, 22, 21)
  m = vao(m, 22, 24)
  return pino(m, 'placa-da-tribuna', 22, 22.5, 'interrogacao', 'Placa', 'MERCADO. Seta: norte.')
}

/** As 3 placas do pórtico, uma por setor (Fornalha, Eclusas, Montante), na ordem das rodas. */
export const PLACAS_DO_PORTICO: ReadonlyArray<readonly [string, number, number]> = [
  ['placa-portico-1', 5.5, 31.5],
  ['placa-portico-2', 115.5, 58.5],
  // T3d: saiu do canto da porta dos fusíveis (os rótulos ficavam um em cima do outro).
  ['placa-portico-3', 97.5, 14.2],
]
function placasDoPortico(mapa: MapData): MapData {
  return PLACAS_DO_PORTICO.reduce((m, [id, x, y], i) => pino(m, id, x, y, 'interrogacao', 'Placa do pórtico', `Roda ${i + 1}: ${NOME_DO_SIMBOLO[SIMBOLOS_DO_PORTICO[i]]}.`), mapa)
}

/** Nenhum nome de personagem nem de criatura no mapa (aceite m): os nomes de sala que sobraram da fatia e da T1. */
const NOMES_NEUTROS: Record<string, string> = {
  'M: Escritório do Boro': 'M: Escritório',
  'M: Cofre do Boro': 'M: Cofre',
  'B: Boca da galeria do rato-rei': 'B: Boca da galeria leste',
  'B: Galeria do rato-rei': 'B: Galeria leste',
  'B: Ninho do rato-rei': 'B: Ninho',
}
function nomesNeutros(mapa: MapData): MapData {
  const achados = new Set<string>()
  const regions = mapa.regions.map((r) => {
    const novo = r.room ? NOMES_NEUTROS[r.room.name] : undefined
    if (!r.room || novo === undefined) return r
    achados.add(r.room.name)
    return { ...r, room: { ...r.room, name: novo } }
  })
  const faltam = Object.keys(NOMES_NEUTROS).filter((n) => !achados.has(n))
  if (faltam.length > 0) throw new Error(`nomes de sala não achados: ${faltam.join(', ')}`)
  return { ...mapa, regions }
}

export function montarT3(mapa: MapData): MapData {
  let m = montarRioDeBaixo(mapa)
  m = linhaNorte(m)
  m = alavancaDaGrandeComporta(m)
  m = escadaDaTribuna(m)
  m = placasDoPortico(m)
  return nomesNeutros(m)
}
