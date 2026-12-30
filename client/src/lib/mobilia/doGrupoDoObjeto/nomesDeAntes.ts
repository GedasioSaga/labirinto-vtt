/**
 * OS NOMES DE ANTES: o título que cada peça tinha até as categorias de 18/12/2026 (etapa 2 da parte 3 da Cidade
 * viva) e que a busca ainda acha. Quem procurava "sala e quarto", "cidade e vila", "oficina" ou "descanso" continua
 * achando as mesmas peças; o título novo acha por conta própria (`busca.ts`).
 *
 * Grupo inteiro que veio de um título só leva o título no grupo. A peça que foi sozinha (ou quase) para um grupo de
 * outro assunto leva o título só nela, para "cidade" não trazer a fazenda inteira por causa do tear.
 * Peça nova no catálogo não entra aqui: ela nunca teve outro nome.
 */
import type { TipoMobilia } from '../tipos'
import type { IdDoGrupoDeObjeto } from './grupos'
import { grupoDoObjeto } from './grupoPorTipo'

const SALA_E_QUARTO = 'Sala e quarto'
const CIDADE_E_VILA = 'Cidade e vila'
const RUA_E_JARDIM = 'Rua e jardim'
const OFICINA = 'Oficina'
const FERRARIA_E_OFICINA = 'Ferraria e oficina'
const FABRICA_E_USINA = 'Fábrica e usina'
const TEMPLO_E_MASMORRA = 'Templo e masmorra'
const NECROTERIO_E_LABORATORIO = 'Necrotério e laboratório'

/** O grupo novo que veio inteiro de um título de antes. */
const DO_GRUPO: Readonly<Partial<Record<IdDoGrupoDeObjeto, readonly string[]>>> = {
  mesasEAssentos: [SALA_E_QUARTO],
  sala: [SALA_E_QUARTO],
  enfeites: [SALA_E_QUARTO],
  quarto: [SALA_E_QUARTO],
  ruaECalcada: [CIDADE_E_VILA],
  esgotoECanal: [CIDADE_E_VILA],
  ruaEJardim: [RUA_E_JARDIM],
  esporteELazer: ['Esporte e lazer', 'Descanso e brincadeira'],
  oficina: [OFICINA],
  fabricaEUsina: [OFICINA],
  canosEEngrenagens: [OFICINA],
  temploEMasmorra: [TEMPLO_E_MASMORRA],
  prisaoECela: [TEMPLO_E_MASMORRA],
  masmorraEArmadilha: [TEMPLO_E_MASMORRA],
  necroterioELaboratorio: [NECROTERIO_E_LABORATORIO],
}

/** A peça que foi sem o resto do grupo de antes. */
const DO_TIPO: Readonly<Partial<Record<TipoMobilia, string>>> = {
  mesaComComputador: SALA_E_QUARTO,
  maquinaDeEscrever: NECROTERIO_E_LABORATORIO,
  cadeiraGiratoria: NECROTERIO_E_LABORATORIO,
  mesaDeLaboratorio: NECROTERIO_E_LABORATORIO,
  luminariaArticulada: NECROTERIO_E_LABORATORIO,
  tanqueDeVidro: NECROTERIO_E_LABORATORIO,
  guindasteDeTorre: OFICINA,
  vigaTrelicada: OFICINA,
  carrinhoDeMina: OFICINA,
  trilhoDeMina: OFICINA,
  escoraDeMina: OFICINA,
  pilhaDeMinerio: OFICINA,
  engrenagem: FERRARIA_E_OFICINA,
  mostradorDeRelogio: FERRARIA_E_OFICINA,
  tubulao: FABRICA_E_USINA,
  tubulaoVertical: FABRICA_E_USINA,
  feixeDeCanos: FABRICA_E_USINA,
  painelDeValvulas: FABRICA_E_USINA,
  respiroBlindado: FABRICA_E_USINA,
  placaDeSeta: RUA_E_JARDIM,
  lampiao: RUA_E_JARDIM,
  bancoDePraca: RUA_E_JARDIM,
  placaDeLoja: RUA_E_JARDIM,
  tearDePedal: CIDADE_E_VILA,
  rocaDeFiar: CIDADE_E_VILA,
  lagarDeUva: CIDADE_E_VILA,
  moDePedra: CIDADE_E_VILA,
  liteira: CIDADE_E_VILA,
  carroAntigo: CIDADE_E_VILA,
  carroModerno: CIDADE_E_VILA,
  ponteLevadica: CIDADE_E_VILA,
  carroca: 'Feira',
  treno: 'Feira',
  circuloMagico: TEMPLO_E_MASMORRA,
  seloDeOrbitas: TEMPLO_E_MASMORRA,
  seloDeCristal: TEMPLO_E_MASMORRA,
  pedestalComCristal: TEMPLO_E_MASMORRA,
  arandelaDeCristal: TEMPLO_E_MASMORRA,
  braseiroDeChamaFria: TEMPLO_E_MASMORRA,
}

const NENHUM: readonly string[] = []

/** Os títulos de antes da peça (o do grupo inteiro e o dela sozinha); a peça que não mudou não tem nenhum. */
export function titulosDeAntes(tipo: TipoMobilia): readonly string[] {
  const doGrupo = DO_GRUPO[grupoDoObjeto(tipo)] ?? NENHUM
  const proprio = DO_TIPO[tipo]
  return proprio === undefined ? doGrupo : [...doGrupo, proprio]
}
