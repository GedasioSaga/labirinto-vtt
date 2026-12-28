import type { TipoMobilia } from '../../types/map'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import { medidaNaParede, type Ret } from './baseDaSala'
import type { GradeDaSala, Lado } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'
import {
  arrumarPelosFundos,
  assentosDaMesa,
  type Comodo,
  completar,
  daVariante,
  embaralhar,
  emLinha,
  emVolta,
  type GrupoPosto,
  ilhasDeMesas,
  medieval,
  medirOChao,
  meiosNasCasas,
  mesaDeQuemManda,
  mesaNaParede,
  mesaPrincipal,
  type NaParede,
  naParede,
  pecaDe,
  type Pedida,
  type PedidaDeCompletar,
  rodaDeMesa,
  salaDeBalcao,
  tiposDa,
  umDe,
  VAZIO_BOM,
} from './pecasDoEscritorio'

/*
 * A ARRUMAÇÃO DO POSTO DA GUARDA (no moderno, Delegacia) (22/12/2026, item 17): as disposições de
 * `docs/design/referencias-casas/delegacia.md` §2, com as regras PG-1 a PG-13 (§4):
 *   - `corpoDaGuarda` (B, a base): a mesa de quem manda de frente para a porta, com a cadeira entre ela e o fundo (PG-7),
 *     as chaves ao alcance dela, as armas em linha numa parede só (PG-3), o fogo numa lateral (PG-4), a mesa dos guardas
 *     com 2 a 4 assentos fora do eixo (PG-1, PG-2), a armadura no canto (PG-5) e o banco de quem espera perto da porta;
 *   - `guarita` (A, G1): a mesa do jogo de dados no meio e as armas, o braseiro e o guincho nas paredes;
 *   - `gabinete` (G3, o xerife): a mesa de quem manda com quem veio falar do outro lado;
 *   - `alojamento` (C, G2): as camas em fileira com a cabeceira na parede e 1 casa entre elas, a mesa com os bancos no
 *     vazio e o fogo longe delas;
 *   - `recepcao` (D, G4): o balcão com quem espera de um lado e quem trabalha do outro;
 *   - `investigadores` (E, G5): as mesas aos pares, frente a frente, com os arquivos nas paredes;
 *   - `interrogatorio` (G6): a mesa de ferro longe das paredes e pouca coisa em volta dela.
 */

/** Acima disto o posto é um quartel inteiro: vai peça a peça, com a repetição da sala grande. */
const CASAS_MAXIMAS = 140

type Disposicao = 'corpoDaGuarda' | 'guarita' | 'gabinete' | 'alojamento' | 'recepcao' | 'investigadores' | 'interrogatorio'

const DA_VARIANTE: Readonly<Record<string, Disposicao>> = {
  base: 'corpoDaGuarda', guaritaDoPortao: 'guarita', alojamento: 'alojamento', xerife: 'gabinete', recepcao: 'recepcao', investigadores: 'investigadores', interrogatorio: 'interrogatorio',
}

/** O chão coberto, em centésimos (`delegacia.md` §6; a régua pede 15): o dormitório enche mais, o interrogatório fica nu. */
const OCUPACAO = { piso: 17, alvo: 23, teto: 34 }
const OCUPACAO_DO_ALOJAMENTO = { piso: 21, alvo: 25, teto: 34 }
const OCUPACAO_DO_INTERROGATORIO = { piso: 16, alvo: 17, teto: 19 }

/** Da parede do fundo às costas da cadeira de quem manda. */
const RECUOS: readonly number[] = [0.12, 0.7, 0.45]
/** Até isto a sala é a guarita: uma mesa só. */
const CASAS_DA_GUARITA = 25
/** A partir disto cabe a 2ª mesa dos guardas. */
const CASAS_DA_SEGUNDA_MESA = 60
/** PG-4: o fogo a partir desta sala. */
const CASAS_DO_FOGO = 28

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarDelegacia(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const casas = grade.dentro.reduce((n, d) => n + d, 0)
  const d = DA_VARIANTE[variante.id]
  if (d === undefined || casas > CASAS_MAXIMAS) return null
  const ocupacao = d === 'alojamento' ? OCUPACAO_DO_ALOJAMENTO : d === 'interrogatorio' ? OCUPACAO_DO_INTERROGATORIO : OCUPACAO
  return arrumarPelosFundos({ grade, variante, o, reservada, sorte, ocupacao, soOposto: d === 'recepcao', montar: MONTAR[d] })
}

const MONTAR: Readonly<Record<Disposicao, (a: Comodo) => boolean>> = {
  corpoDaGuarda: (a) => corpoDaGuarda(a),
  guarita: (a) => guarita(a),
  gabinete: (a) => gabinete(a),
  alojamento: (a) => alojamento(a),
  recepcao: (a) => recepcao(a),
  investigadores: (a) => investigadores(a),
  interrogatorio: (a) => interrogatorio(a),
}

const LATERAIS: readonly Lado[] = ['oeste', 'leste']
const dasArmas = (a: Comodo): TipoMobilia => (medieval(a) ? 'suporteDeArmas' : 'armarioDeFerro')
const banquinho = (a: Comodo): TipoMobilia => (medieval(a) ? 'banqueta' : 'cadeira')

/** Perto da parede da porta principal (o banco de quem espera, os avisos). */
const pertoDaPorta = (a: Comodo): NaParede => ({ noVazio: 0.6, nota: (lado) => (lado === a.daPorta ? 1.2 : 0) })

/** PG-7: a mesa de quem manda, de frente para a sala; `visitas` do outro lado dela. */
function quemManda(a: Comodo, visitas: number): GrupoPosto | null {
  const p = mesaPrincipal(a)
  if (p === null) return null
  const { x1, x2 } = a.limite
  const alvo = x1 + (x2 - x1) * (a.largura >= 7 ? (umDe(a, [0.25, 0.5, 0.75]) ?? 0.5) : 0.5)
  const meios = meiosNasCasas(a, medidaNaParede(a, p.mesa.tipo, 'norte').comprido, a.s.u1, a.s.u2).sort((x, y) => Math.abs(x - alvo) - Math.abs(y - alvo))
  return mesaDeQuemManda(a, { ...p, visitas: Array.from({ length: visitas }, () => ({ peca: 'assentos', tipo: banquinho(a) })), recuos: RECUOS, aos: [...meios.slice(a.vez), ...meios.slice(0, a.vez)] })
}

/** As armas em linha numa parede só (PG-3), as chaves ao alcance de quem manda e o fogo no meio de uma lateral (PG-4). */
function daGuarda(a: Comodo, g: GrupoPosto): void {
  naParede(a, pecaDe(a, 'quadroDeChaves'), { noVazio: 0, junto: { de: [g.caixa], ate: 1.6 } })
  if (medieval(a) && a.casas >= CASAS_DO_FOGO) naParede(a, pecaDe(a, a.padrao === 'pobre' ? 'braseiro' : 'lareira'), { lados: LATERAIS, frente: 1, lado: 0.3 })
  emLinha(a, pecaDe(a, dasArmas(a)), a.casas >= CASAS_DA_SEGUNDA_MESA ? 3 : a.casas > 16 ? 2 : 1)
}

/** PG-1 e PG-2: a mesa dos guardas, com 2 a 4 assentos colados, no meio do vazio; onde a grande não cabe, a pequena com 2. */
function mesaDosGuardas(a: Comodo, id: string): boolean {
  const mesa = tiposDa(a, id)[0] ?? (a.padrao === 'pobre' ? 'mesaDeCaixote' : 'mesa')
  const assento = { peca: 'assentos', tipo: medieval(a) ? assentosDaMesa(a, id, 'banqueta') : banquinho(a) }
  const quantos = a.opcoes.quantidade === 'pouca' ? 2 : a.casas >= CASAS_DO_FOGO ? 4 : 3
  const jeitos: readonly { readonly tipo: TipoMobilia; readonly quantos: number }[] = [{ tipo: mesa, quantos }, { tipo: mesa, quantos: 2 }, ...(mesa === 'mesaDeCaixote' ? [] : [{ tipo: 'mesaDeCaixote' as const, quantos: 2 }])]
  return jeitos.some((j) => rodaDeMesa(a, { mesa: { peca: id, tipo: j.tipo }, folga: 0.45, assentos: (emPe) => emVolta(assento, j.quantos, emPe, j.tipo === 'mesa') }) !== null)
}

function corpoDaGuarda(a: Comodo): boolean {
  const g = quemManda(a, a.casas <= CASAS_DA_GUARITA ? 1 : 2)
  if (g === null) return false
  daGuarda(a, g)
  if (a.casas > CASAS_DA_GUARITA) {
    const mesas = a.casas >= CASAS_DA_SEGUNDA_MESA && a.opcoes.quantidade !== 'pouca' ? 2 : 1
    for (let k = 0; k < mesas; k += 1) if (!mesaDosGuardas(a, 'mesaDosGuardas')) break
    // A delegacia grande tem mais de uma mesa de trabalho: a de quem atende, na parede.
    if (!medieval(a) && a.casas >= CASAS_DA_SEGUNDA_MESA) mesaNaParede(a, pecaDe(a, 'mesaComComputador'), { peca: 'assentos', tipo: 'cadeiraGiratoria' })
  }
  return fechar(a, new Set(['mesaDosGuardas', 'chaves', 'armas', 'braseiro']), g)
}

/** Completa a sala; o que ainda ficar vazio ganha mais uma mesa. */
function fechar(a: Comodo, postas: ReadonlySet<string>, g?: GrupoPosto): true {
  completar(a, [...daVariante(a, postas, g?.mesa).map((x) => (x.peca === 'espera' || x.peca === 'avisos' ? { ...x, ...pertoDaPorta(a) } : x)), ...deCompletar(a)])
  const m = medirOChao(a)
  if (m.vazio > VAZIO_BOM || m.ocupado * 100 < a.minimo) mesaDosGuardas(a, 'mesaDosGuardas')
  return true
}

/** O que completa as paredes, na ordem de `delegacia.md` §3, pela época e pela riqueza. */
function deCompletar(a: Comodo): PedidaDeCompletar[] {
  const lista: readonly TipoMobilia[] = medieval(a)
    ? a.padrao === 'pobre'
      ? ['bancoCorrido', 'barril', 'bau', 'caixa', 'suporteDeArmas', 'aljavasEFlechas']
      : ['bancoCorrido', 'bauDeFerro', 'manequimComArmadura', 'aljavasEFlechas', 'suporteDeArmas', 'barril', 'estanteDeLivros']
    : a.padrao === 'pobre'
      ? ['armarioDeFerro', 'bancoCorrido', 'caixa', 'lixeiraDePedal', 'armarioDeVestiario', 'cadeiraDePlastico', 'estanteDeLivros']
      : ['armarioDeFerro', 'bancoCorrido', 'vaso', 'estanteDeLivros', 'lixeiraDePedal', 'cadeiraDePlastico', 'armarioDeVestiario', 'sofa']
  return embaralhar(a, lista).map((tipo) => ({ ...pecaDe(a, tipo), ...(DE_CANTO.has(tipo) ? { canto: true } : {}) }))
}
const DE_CANTO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['barril', 'caixa', 'vaso', 'lixeiraDePedal', 'manequimComArmadura', 'aljavasEFlechas'])

/** A: a guarita: a mesa do jogo no meio, com quem não está de guarda, e o resto nas paredes. */
function guarita(a: Comodo): boolean {
  if (!mesaDosGuardas(a, a.variante.principal)) return false
  const g = a.grupos[0]
  naParede(a, pecaDe(a, 'quadroDeChaves'), pertoDaPorta(a))
  emLinha(a, pecaDe(a, 'suporteDeArmas'), a.casas > CASAS_DA_GUARITA ? 2 : 1)
  if (a.casas >= CASAS_DA_SEGUNDA_MESA) mesaNaParede(a, pecaDe(a, 'mesaDoCarcereiro'), { peca: 'assentos', tipo: 'cadeira' })
  return fechar(a, new Set(['chaves', 'armas']), { cols: [], mesa: g, caixa: g })
}

/** G3: o gabinete do xerife. */
function gabinete(a: Comodo): boolean {
  const g = quemManda(a, a.opcoes.quantidade === 'pouca' ? 1 : 2)
  if (g === null) return false
  daGuarda(a, g)
  if (a.casas >= CASAS_DA_SEGUNDA_MESA) mesaDosGuardas(a, 'mesaDosGuardas')
  return fechar(a, new Set(['chaves', 'armas']), g)
}

/** C: o alojamento: as camas em fileira pela parede do fundo e, na sala larga, pelas laterais; a mesa com os bancos no vazio. */
function alojamento(a: Comodo): boolean {
  const id = a.variante.principal
  const tipo = tiposDa(a, id)[0]
  if (tipo === undefined) return false
  const querem = Math.min(8, Math.max(2, Math.round(a.casas / (a.opcoes.quantidade === 'pouca' ? 15 : a.opcoes.quantidade === 'cheia' ? 9 : 11))))
  const daPonta = a.s.sorte() < 0.5 ? 1 : -1
  const camas: Ret[] = []
  for (const lados of [['norte'], LATERAIS] as const)
    while (camas.length < querem) {
      const p = naParede(a, { peca: id, tipo }, { lados, noVazio: 0, frente: 0.8, longe: { de: camas, ate: ENTRE_CAMAS }, nota: (_, ao) => ao * daPonta * 3 })
      if (p === null) break
      camas.push(p.ret)
    }
  if (camas.length < 2) return false
  if (medieval(a)) naParede(a, pecaDe(a, 'lareira'), { lados: [...LATERAIS, 'sul'], frente: 1, longe: { de: camas, ate: 1 } })
  const mesa = tiposDa(a, 'mesa')[0] ?? 'mesa'
  const bancos = mesa === 'mesaDePatio' ? 0 : 2
  const noMeio = rodaDeMesa(a, {
    mesa: { peca: 'mesa', tipo: mesa },
    assentos: (emPe) => (emPe ? (['oeste', 'leste'] as const) : (['norte', 'sul'] as const)).slice(0, bancos).map((lado) => ({ peca: 'assentos', tipo: 'bancoCorrido', lado })),
  })
  if (noMeio === null && !mesaDosGuardas(a, 'mesa') && mesaNaParede(a, { peca: 'mesa', tipo: 'mesaDeCaixote' }, { peca: 'assentos', tipo: banquinho(a) }) === null) return false
  completar(a, [...Array.from({ length: 2 }, () => ({ ...pecaDe(a, 'bau'), precisa: true, junto: { de: camas, ate: 0.6 } })), ...daVariante(a, new Set(['lareira', 'mesa', 'baus'])), ...deCompletar(a)])
  return true
}
/** A passagem entre uma cama e a outra. */
const ENTRE_CAMAS = 0.85

/** D: a recepção: o balcão entre quem espera e quem trabalha. */
const recepcao = (a: Comodo): boolean =>
  salaDeBalcao(a, {
    balcao: { peca: a.variante.principal, tipo: tiposDa(a, a.variante.principal)[0] ?? 'balcao' },
    mesa: { peca: 'mesas', tipo: 'mesaComComputador' },
    cadeira: { peca: 'assentos', tipo: 'cadeiraGiratoria' },
    quantasMesas: Math.max(1, Math.round(a.casas / (a.opcoes.quantidade === 'pouca' ? 24 : 16))),
    espera: { peca: 'espera', tipo: tiposDa(a, 'espera')[0] ?? 'cadeiraDePlastico' },
    arquivo: { peca: 'arquivo', tipo: tiposDa(a, 'arquivo')[0] ?? 'armarioDeFerro' },
    resto: [...daVariante(a, new Set(['espera', 'mesas'])), ...deCompletar(a)],
  })

/** E: os investigadores: as mesas aos pares, frente a frente, em ilhas. */
function investigadores(a: Comodo): boolean {
  const p = mesaPrincipal(a)
  if (p === null) return false
  const colunas = a.largura >= 8 ? 2 : 1
  const L = a.limite
  const ilhas = Math.max(1, Math.round(a.casas / (a.opcoes.quantidade === 'pouca' ? 20 : a.opcoes.quantidade === 'cheia' ? 9 : 13) / colunas / 2))
  if (ilhasDeMesas(a, p.mesa, p.cadeira, colunas, ilhas, { x1: L.x1 + 0.9, x2: L.x2 - 0.9, y1: L.y1 + 0.9, y2: L.y2 - 0.9 }) === 0) return false
  if (a.casas >= CASAS_DA_SEGUNDA_MESA) mesaNaParede(a, p.mesa, p.cadeira)
  emLinha(a, { peca: 'arquivos', tipo: tiposDa(a, 'arquivos')[0] ?? 'armarioDeFerro' }, a.casas >= CASAS_DA_SEGUNDA_MESA ? 3 : 2)
  return fechar(a, new Set(['arquivos']), { cols: [], mesa: a.grupos[0], caixa: a.grupos[0] })
}

/** G6: o interrogatório: a mesa longe das paredes, o preso de um lado e quem pergunta do outro; na sala larga, quem anota. */
function interrogatorio(a: Comodo): boolean {
  const p = mesaPrincipal(a)
  if (p === null) return false
  const quemPergunta: Pedida = { peca: 'assentos', tipo: medieval(a) ? 'cadeira' : p.cadeira.tipo }
  const g = rodaDeMesa(a, {
    mesa: p.mesa,
    assentos: (emPe) => {
      const [preso, outro]: readonly [Lado, Lado] = emPe ? ['oeste', 'leste'] : ['norte', 'sul']
      const deFora = a.casas <= 16 ? [0] : [-0.5, 0.5]
      return [{ ...p.cadeira, lado: preso }, ...deFora.map((ao) => ({ ...quemPergunta, lado: outro, ao, solto: true }))]
    },
  })
  if (g === null) return false
  if (a.casas > CASAS_DA_GUARITA) mesaNaParede(a, pecaDe(a, medieval(a) ? 'mesaDoCarcereiro' : 'mesaComComputador'), { peca: 'assentos', tipo: medieval(a) ? 'cadeira' : 'cadeiraGiratoria' })
  const lista: readonly TipoMobilia[] = medieval(a) ? ['bancoDePedra', 'bauDeFerro', 'suporteDeArmas', 'barril', 'bancoDePedra', 'bau'] : ['armarioDeFerro', 'bancoCorrido', 'estanteDeLivros', 'lixeiraDePedal', 'armarioDeVestiario', 'cadeiraDePlastico']
  completar(a, [...daVariante(a, new Set(), g.mesa), ...lista.map((tipo) => pecaDe(a, tipo))])
  return true
}
