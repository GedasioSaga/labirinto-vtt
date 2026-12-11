import { ehMovelDeCimaDaMesa, ehMovelDoChao, formaDoTapete, geometriaDaCerca, vistaDoMovel } from '../../lib/mobilia'
import { varianteDaLapide } from '../../lib/mobilia/pecasNovas'
import { LUGARES_DE_MATERIAL } from '../../texturas/meioTermo/materiais'
import { GRADE_DE_REFERENCIA, temTextura } from '../../texturas/meioTermo/moveis'
import { desenhadoLigado } from '../../lib/estiloDoMapa'
import { CASA_DO_FOGO_PX, tamanhoDoFogo } from '../../lib/mobilia/fogo'
import { pedirMovelDesenhado, tomDoLugar, type HaloDoMovel } from '../../texturas/desenhado/moveis'
import type { GeometriaDaCercaEmCasas, MovelCarregado, Pedido } from '../../texturas/desenhado/movel'
import { pedirTrechoDesenhado, planejarTrecho, type PlanoDaPlanta } from '../../texturas/desenhado/trecho'
import { pedirVasoDesenhado, planejarVaso } from '../../texturas/desenhado/vaso'
import { varianteDoGiro } from '../../lib/carimbos'
import { curvaDaCerca, materiaisDoMovel, nivelDeResolucao, PASSO_DAS_CASAS, passosNaChave, type MovelParaImagem } from './chaveDoMovel'

/*
 * A CHAVE DESENHADA (saiu de `rasterDosMoveis.ts` na Fase 3 da arrumação,
 * 11/12/2026): a chave do móvel e da planta no estilo Desenhado. O raster
 * (`rasterDosMoveis.ts`) reexporta o que era público; `ehPlanta` e
 * `textoDaChaveDesenhada` são do raster. Teste: `rasterDosMoveis.chaves.test.ts`.
 */

// ---------- DESENHADO (plano de 29/10/2026, F3; CONTRATO.md 10.8) ----------

/**
 * A chave do móvel no Desenhado: o móvel carregado do pacote e o pedido da conta
 * (`texturas/desenhado/movel.ts`). O texto começa com `D|` e leva o quarto de volta
 * pintado (`q<k>`; a tela gira só o resto): nunca bate com a chave do Atual.
 */
export interface ChaveDesenhada {
  readonly texto: string
  readonly movel: MovelCarregado
  readonly pedido: Pedido
  readonly nivel: number
  readonly halo: HaloDoMovel
  /** A grade do mapa (px de mundo por casa): dela saem as casas do pedido e a resolução da imagem. */
  readonly grade: number
  /**
   * A sombra sai À PARTE, para a camada única das sombras (F3d). Não no tapete (fica no chão,
   * por baixo da camada) nem nos pratos (ficam por cima da mesa): neles ela vai na imagem.
   */
  readonly sombraAParte: boolean
}

/**
 * A chave Desenhada de uma PLANTA (sebe, jardineira e vaso; CONTRATO 9.5 e 9.6, F3d): o
 * plano sai da conta dela (`texturas/desenhado/trecho.ts`, `vaso.ts`). O texto começa com
 * `D|` como a do móvel e nunca bate com a do Atual.
 */
export interface ChaveDaPlanta {
  readonly texto: string
  readonly nivel: number
  readonly grade: number
  readonly casasW: number
  readonly casasH: number
  readonly naoGira: boolean
  readonly planejar: (pxPorCasa: number) => PlanoDaPlanta | null
}

const PLANTAS: ReadonlySet<string> = new Set(['sebe', 'jardineira', 'vaso'])

/** A sebe, a jardineira e o vaso: no Desenhado são trecho e carimbo de destino móvel, não móvel do pacote. */
export function ehPlanta(tipo: string | undefined): boolean {
  return tipo !== undefined && PLANTAS.has(tipo)
}

/**
 * A chave Desenhada da planta, ou `'esperando'` (o pacote dela ainda chega: sai o Atual e o
 * dono repinta no aviso), ou `null` (fica o Atual). O vaso não leva o giro na chave, só a
 * forma (k = `varianteDoGiro`): a imagem não gira. A sebe e a jardineira levam o giro
 * inteiro (a imagem sai já na tela) e a sebe, a curva quantizada da cerca.
 */
export function chaveDaPlanta(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', gradeDoMapa?: number): ChaveDaPlanta | 'esperando' | null {
  const tipo = prop.mobilia
  if (!ehPlanta(tipo) || vista === 'tres-quartos' || !desenhadoLigado() || !temTextura(tipo)) return null
  const grade = gradeDoMapa !== undefined && Number.isFinite(gradeDoMapa) && gradeDoMapa > 0 ? gradeDoMapa : GRADE_DE_REFERENCIA
  const material = materiaisDoMovel(prop, tipo)[0]
  const casasW = Math.max(PASSO_DAS_CASAS, prop.width / grade)
  const casasH = Math.max(PASSO_DAS_CASAS, prop.height / grade)
  const giroDoObjeto = Number.isFinite(prop.rotation) ? (prop.rotation ?? 0) : 0
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  const base = ['D', `g${grade}`, tipo, material ?? '', passosNaChave(casasW), passosNaChave(casasH)]
  const comMaterial = material !== undefined ? { material } : {}
  if (tipo === 'vaso') {
    const vaso = pedirVasoDesenhado(tipo)
    if (vaso === null || vaso === 'esperando') return vaso
    const pedido = { casasW, casasH, giro: giroDoObjeto, ...comMaterial }
    return { texto: [...base, `k${varianteDoGiro(giroDoObjeto)}`].join('|'), nivel, grade, casasW, casasH, naoGira: true, planejar: (px) => planejarVaso(vaso, pedido, px) }
  }
  const trecho = pedirTrechoDesenhado(tipo)
  if (trecho === null || trecho === 'esperando') return trecho
  const giro = ((Math.round(giroDoObjeto) % 360) + 360) % 360
  const cerca = trecho.p.curva ? cercaEmCasas(prop, grade) : undefined
  if (trecho.p.curva && cerca === undefined) return null
  const pedido = { casasW, casasH, giro, ...(cerca !== undefined ? { cerca: cerca.geometria } : {}), ...comMaterial }
  return { texto: [...base, cerca?.chaveDaCurva ?? 'r', `g${giro}`].join('|'), nivel, grade, casasW, casasH, naoGira: false, planejar: (px) => planejarTrecho(trecho, pedido, px) }
}

/** A forma do objeto que escolhe a variante (`quando.forma`): a do painel, o tapete redondo, o tamanho do fogo. */
function formaDoPedido(prop: MovelParaImagem, tipo: string): string | undefined {
  if (tipo === 'tapete') return formaDoTapete(prop)
  if (tipo === 'fogo') return tamanhoDoFogo(prop.width, prop.height, CASA_DO_FOGO_PX) ?? undefined
  return prop.mobiliaForma
}

/** O texto da chave desenhada sem o nível. */
function textoDesenhado(prop: MovelParaImagem, pedido: Pedido, chaveDaCurva: string, giro: string, grade: number): string {
  const partes = ['D', `g${grade}`, prop.mobilia, pedido.vista, pedido.opcoes.join(','), pedido.forma ?? '', pedido.variacao ?? '', chaveDaCurva, passosNaChave(pedido.casasW), passosNaChave(pedido.casasH), giro]
  return partes.join('|')
}

/**
 * A chave Desenhada do móvel, ou `'esperando'` (as imagens do tipo ainda chegam: sai o
 * Atual e o dono repinta no aviso), ou `null` (o tipo não tem desenho, a vista é a 3/4, ou
 * o mapa não é Desenhado: fica o Atual, sem aviso).
 */
export function chaveDesenhada(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', gradeDoMapa?: number): ChaveDesenhada | 'esperando' | null {
  const tipo = prop.mobilia
  if (vista === 'tres-quartos' || !desenhadoLigado() || !temTextura(tipo)) return null
  // As pontas, a cerca, o tapete e o centro fixo medem em casas DO MAPA (a grade 64 não é a 50).
  const grade = gradeDoMapa !== undefined && Number.isFinite(gradeDoMapa) && gradeDoMapa > 0 ? gradeDoMapa : GRADE_DE_REFERENCIA
  const lado = vistaDoMovel(prop)
  const movel = pedirMovelDesenhado(tipo, lado)
  if (movel === null || movel === 'esperando') return movel
  const opcoes = materiaisDoMovel(prop, tipo)
  const lugares = LUGARES_DE_MATERIAL[tipo].map((l) => l.id)
  // O pacote e o app têm de concordar nos lugares (a mesa de prova confere; aqui não confia).
  if (lugares.join(',') !== movel.p.lugares.join(',')) return null
  const giroDoObjeto = Number.isFinite(prop.rotation) ? (prop.rotation ?? 0) : 0
  const quartos = (((Math.round(giroDoObjeto / 90) % 4) + 4) % 4)
  const forma = formaDoPedido(prop, tipo)
  const base = {
    vista: lado,
    opcoes,
    tons: opcoes.map((_o, i) => tomDoLugar(opcoes, i, lugares)),
    casasW: Math.max(PASSO_DAS_CASAS, prop.width / grade),
    casasH: Math.max(PASSO_DAS_CASAS, prop.height / grade),
    giro: quartos * 90,
    ...(forma !== undefined ? { forma } : {}),
    ...(tipo === 'lapide' ? { variacao: varianteDaLapide(prop.id) } : {}),
  }
  // O halo do fogo aceso é só da lareira e da fornalha: o forno de pão não tem pacote Desenhado (não chega aqui).
  const halo = tipo === 'lampiao' ? 'lampiao' : (tipo === 'lareira' || tipo === 'fornalha') && prop.mobiliaForma !== 'apagado' ? tipo : null
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  const sombraAParte = !ehMovelDoChao(tipo) && !ehMovelDeCimaDaMesa(tipo)
  // A cerca por peças (CONTRATO 10.12) é montada já no giro da tela, com os mourões do app.
  const cerca = movel.p.pecas !== undefined && tipo === 'cerca' ? cercaEmCasas(prop, grade) : undefined
  if (cerca !== undefined) {
    const giro = ((Math.round(giroDoObjeto) % 360) + 360) % 360
    const pedido: Pedido = { ...base, giro, cerca: cerca.geometria }
    return { texto: textoDesenhado(prop, pedido, cerca.chaveDaCurva, `g${giro}`, grade), movel, pedido, nivel, halo, grade, sombraAParte }
  }
  const pedido: Pedido = base
  return { texto: textoDesenhado(prop, pedido, 'r', `q${quartos}`, grade), movel, pedido, nivel, halo, grade, sombraAParte }
}

/** Os mourões e o arco da cerca do app em casas (a geometria não depende da escala), com a curva quantizada da chave. */
function cercaEmCasas(prop: MovelParaImagem, grade: number): { geometria: GeometriaDaCercaEmCasas; chaveDaCurva: string } | undefined {
  const { curva, chaveDaCurva } = curvaDaCerca(prop, grade)
  const g = geometriaDaCerca(prop.width, prop.height, curva)
  if (g === null) return undefined
  const k = 1 / grade
  const arco = g.arco === null ? null : { center: { x: g.arco.center.x * k, y: g.arco.center.y * k }, radius: g.arco.radius * k, startAngle: g.arco.startAngle, sweep: g.arco.sweep }
  return { geometria: { mouroes: g.mouroes.map((q) => ({ x: q.x * k, y: q.y * k })), arco }, chaveDaCurva }
}

/** O texto inteiro da chave desenhada (com o nível): o que o cache guarda. */
export function textoDaChaveDesenhada(cd: Pick<ChaveDesenhada, 'texto' | 'nivel'>): string {
  return `${cd.texto}|${cd.nivel}`
}
