/**
 * MEXER NO QUE JÁ EXISTE: cada gesto da mão troca a forma na lista do andar por outra igual com o contorno, o lugar ou o tamanho novo. A lava do
 * vulcão acompanha, e a parte em que o mestre mexeu fica marcada: refazer o vulcão não a troca. Se nada mudou, `piso` é o mesmo. Puro.
 */
import type { AlturasDoPiso, FormaDoRelevo, MontanhaDoRelevo, PassagemDoRelevo } from '../../../types/mapa/relevo'
import type { MedidaDaMalha } from '../../caverna/malha'
import { comprimento, curto, type Ponto } from '../../cidade/contas'
import { celulasDaArea, type AreaDoTraco } from '../../formaDoTraco/formaDoTraco'
import { comEstas, encherVoltas, quantasCelulas, type CelulasNaCaixa, type Volta } from '../../formaDoTraco/voltas'
import { apagarForma, type CenaDoRelevo, type FeitoNoRelevo } from '../gestos'
import { celulaEm, malhaDoPiso, type MalhaDoRelevo } from '../malha'
import { emContorno } from '../montanha'
import { campoDeCinza, daMaoNoVulcao, estaTrancada, lagoNaBoca, oQueSegura, partesNoAndar, passoQueCabe, RECADO_DO_CADEADO, vulcaoDaParte } from '../partesDoVulcao'
import { levarAsPlantas } from './plantas'
import { areaCabe, contornoCabe, formaCabe, GRANDE_DEMAIS } from './tetos'
import { andaEmPassos, areaDaForma, caixaDaForma, celulasDaParte, comAndares, comCelulas, deslocada, MENOR_FORMA, passoDeCelula, semCratera, transformada, type ParteDaForma } from './contorno'

export const nadaMudou = ({ piso }: CenaDoRelevo, ...avisos: string[]): FeitoNoRelevo => ({ piso, id: null, avisos })
const SUMIRIA = 'Assim a forma sumiria inteira. Para tirar, use Apagar.'
const SEM_BOCA = 'A cratera não caberia mais no topo.'
const O_RIO_NAO = 'O rio muda pelos pontos e pela largura.'
/** A quanto da ponta da passagem se lê a altura do chão que ela liga. */
const FORA_DA_PONTA = 0.5
const SEM_APOIO = 'Aqui ela perderia o apoio: solte onde o pé e o topo encostem em chão plano.'

export const formaDoId = (piso: Pick<AlturasDoPiso, 'formas'>, id: string): FormaDoRelevo | undefined => piso.formas.find((f) => f.id === id)

/** Troca as formas pelo id. A parte do vulcão que mudou sozinha fica marcada como da mão. */
export function trocar(piso: AlturasDoPiso, novas: ReadonlyMap<string, FormaDoRelevo>): AlturasDoPiso {
  const marcar = new Map<string, string[]>()
  for (const id of novas.keys()) {
    const dono = vulcaoDaParte(piso, id)
    if (dono?.vulcao !== undefined && !novas.has(dono.id) && !daMaoNoVulcao(dono, id)) marcar.set(dono.id, [...(marcar.get(dono.id) ?? []), id])
  }
  const formas = piso.formas.map((f): FormaDoRelevo => {
    const daMao = marcar.get(f.id)
    if (daMao !== undefined && f.tipo === 'montanha' && f.vulcao !== undefined) return { ...f, vulcao: { ...f.vulcao, partesDaMao: [...(f.vulcao.partesDaMao ?? []), ...daMao] } }
    return novas.get(f.id) ?? f
  })
  return { ...piso, formas }
}

/** O contorno do vulcão mudou: o lago enche a boca nova, e os rios ficam onde estão. O lago trancado também fica. */
function comOLago(piso: AlturasDoPiso, m: FormaDoRelevo, medida: MedidaDaMalha): Map<string, FormaDoRelevo> {
  const novas = new Map([[m.id, m]])
  if (m.tipo === 'montanha') for (const f of partesNoAndar(piso, m)) if (f.tipo === 'lago' && f.trancada !== true && !daMaoNoVulcao(m, f.id)) novas.set(f.id, lagoNaBoca(f, m, medida))
  return novas
}

const mesma = (a: FormaDoRelevo, b: FormaDoRelevo): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Põe a forma mudada no andar. `nova` = `null` diz que ela sumiria. */
export function porAMudada({ piso, medida }: CenaDoRelevo, f: FormaDoRelevo, nova: FormaDoRelevo | null, seSumir = SUMIRIA): FeitoNoRelevo {
  if (estaTrancada(piso, f.id)) return nadaMudou({ piso, medida }, RECADO_DO_CADEADO)
  if (nova === null) return nadaMudou({ piso, medida }, seSumir)
  if (!formaCabe(nova)) return nadaMudou({ piso, medida }, GRANDE_DEMAIS)
  return mesma(f, nova) ? nadaMudou({ piso, medida }) : { piso: trocar(piso, comOLago(piso, nova, medida)), id: f.id, avisos: [] }
}

// ---------------------------------------------------------------- o contorno

/** A parte com o contorno que a mão acabou de puxar. */
export function comVoltas(cena: CenaDoRelevo, id: string, parte: ParteDaForma, voltas: readonly Volta[]): FeitoNoRelevo {
  const f = formaDoId(cena.piso, id)
  if (f === undefined) return nadaMudou(cena)
  if (!contornoCabe(voltas)) return nadaMudou(cena, GRANDE_DEMAIS)
  return porAMudada(cena, f, comCelulas(f, parte, encherVoltas(voltas), cena.medida), parte === 'cratera' ? SEM_BOCA : SUMIRIA)
}

/** O rio com a linha nova, ou a passagem com as pontas novas. A que perdesse o apoio fica como estava. */
export function comLinha(cena: CenaDoRelevo, id: string, linha: readonly Ponto[]): FeitoNoRelevo {
  const f = formaDoId(cena.piso, id)
  const pontos = linha.map(([x, y]): Ponto => [curto(x), curto(y)])
  if (f?.tipo === 'rio' && pontos.length > 1) return porAMudada(cena, f, { ...f, linha: pontos })
  if (f?.tipo !== 'passagem' && f?.tipo !== 'ponte') return nadaMudou(cena)
  return comApoio(cena, porAMudada(cena, f, { ...f, a: pontos[0], b: pontos[1] }))
}

/** A passagem levada para outra beira liga as alturas de lá, com o pé no lado mais baixo. */
function comAsAlturasDeLa(f: PassagemDoRelevo, M: MalhaDoRelevo): PassagemDoRelevo {
  const l = comprimento(f.b[0] - f.a[0], f.b[1] - f.a[1]) || 1
  const [ux, uy] = [(f.b[0] - f.a[0]) / l, (f.b[1] - f.a[1]) / l]
  const [de, para] = [celulaEm(M, f.a[0] - ux * FORA_DA_PONTA, f.a[1] - uy * FORA_DA_PONTA), celulaEm(M, f.b[0] + ux * FORA_DA_PONTA, f.b[1] + uy * FORA_DA_PONTA)].map((q) => M.H[q] ?? 0)
  return de <= para ? { ...f, de, para } : { ...f, a: f.b, b: f.a, de: para, para: de }
}

/** O gesto que deixaria sem apoio a própria passagem que ele moveu não vale. */
function comApoio(cena: CenaDoRelevo, feito: FeitoNoRelevo): FeitoNoRelevo {
  const mudou = (f: FormaDoRelevo): boolean => f !== formaDoId(cena.piso, f.id)
  if (feito.piso === cena.piso || !feito.piso.formas.some((f) => (f.tipo === 'passagem' || f.tipo === 'ponte') && mudou(f))) return feito
  const M = malhaDoPiso(feito.piso, cena.medida)
  const piso = { ...feito.piso, formas: feito.piso.formas.map((f) => (f.tipo === 'passagem' && mudou(f) ? comAsAlturasDeLa(f, M) : f)) }
  const { semApoio } = malhaDoPiso(piso, cena.medida)
  return piso.formas.some((f) => semApoio.includes(f.id) && mudou(f)) ? nadaMudou(cena, SEM_APOIO) : { ...feito, piso }
}

/** Um andar a menos, e os de cima descem o tanto que ele subia. O último não sai. */
export function semOAndar(m: MontanhaDoRelevo, n: number): MontanhaDoRelevo {
  const lista = emContorno(m).andaresDaMao ?? []
  const subia = lista[n].altura - (lista[n - 1]?.altura ?? 0)
  return comAndares(m, lista.flatMap((a, k) => (k === n ? [] : [k < n ? a : { ...a, altura: a.altura - subia }])))
}

/** Tirar chão de um andar tira também o que está em cima dele: sem isso o pincel passaria e nada mudaria à vista. */
function semEstas(m: MontanhaDoRelevo, n: number, celulas: CelulasNaCaixa, medida: MedidaDaMalha): FormaDoRelevo | null {
  let atual: MontanhaDoRelevo = emContorno(m)
  for (let k = (atual.andaresDaMao?.length ?? 0) - 1; k >= n; k -= 1) {
    const dele = celulasDaParte(atual, k)
    if (dele === null) continue
    const resta = comEstas(dele, celulas, true)
    if (quantasCelulas(resta) === quantasCelulas(dele)) continue
    if (quantasCelulas(resta) >= MENOR_FORMA) {
      const nova = comCelulas(atual, k, resta, medida)
      if (nova?.tipo !== 'montanha') return null
      atual = nova
    } else if (k === n) return null
    else atual = semOAndar(atual, k)
  }
  return semCratera(m, atual) ? null : atual
}

/** O pincel, ou a área de uma forma, que soma à parte escolhida ou tira dela. Pode abrir um buraco ou partir a forma em pedaços. */
export function somarOuTirar(cena: CenaDoRelevo, id: string, parte: ParteDaForma, area: AreaDoTraco, tira: boolean): FeitoNoRelevo {
  const f = formaDoId(cena.piso, id)
  if (f === undefined) return nadaMudou(cena)
  const antes = celulasDaParte(f, parte)
  if (antes === null) return nadaMudou(cena, f.tipo === 'rio' ? O_RIO_NAO : '')
  if (!areaCabe(area)) return nadaMudou(cena, GRANDE_DEMAIS)
  const celulas = celulasDaArea(area)
  if (tira && f.tipo === 'montanha' && parte !== 'cratera') {
    const nova = semEstas(f, parte ?? 0, celulas, cena.medida)
    return nova !== null && mesma(emContorno(f), nova) ? nadaMudou(cena) : porAMudada(cena, f, nova)
  }
  const depois = comEstas(antes, celulas, tira)
  if (quantasCelulas(depois) === quantasCelulas(antes)) return nadaMudou(cena)
  return porAMudada(cena, f, comCelulas(f, parte, depois, cena.medida), parte === 'cratera' ? SEM_BOCA : SUMIRIA)
}

// ---------------------------------------------------------------- levar, girar, esticar

/** As escolhidas sem as partes de um vulcão que também foi escolhido: elas já vão com ele. */
export function semRepetir(piso: AlturasDoPiso, ids: readonly string[]): FormaDoRelevo[] {
  const escolhidas = new Set(ids)
  return piso.formas.filter((f) => escolhidas.has(f.id) && f.tipo !== 'muralha' && !escolhidas.has(vulcaoDaParte(piso, f.id)?.id ?? ''))
}

/** O passo que as escolhidas dão juntas: de meio em meio quadrado se alguma mora em células, e até a cratera encostar na borda do mapa. */
export function passoDasFormas({ piso, medida }: CenaDoRelevo, ids: readonly string[], dx: number, dy: number): Ponto {
  const formas = semRepetir(piso, ids)
  const inteiro: Ponto = formas.some(andaEmPassos) ? [passoDeCelula(dx), passoDeCelula(dy)] : [curto(dx), curto(dy)]
  return formas.reduce<Ponto>(([x, y], f) => (f.tipo === 'montanha' && f.vulcao !== undefined ? passoQueCabe(f, medida, x, y) : [x, y]), inteiro)
}

/** No vulcão, o lago e a cinza são refeitos no lugar novo: o que a borda do mapa cortou volta inteiro quando ele volta. O que é da mão só anda. */
function vulcaoMovido(piso: AlturasDoPiso, m: MontanhaDoRelevo, nova: MontanhaDoRelevo, dx: number, dy: number, medida: MedidaDaMalha): Map<string, FormaDoRelevo> {
  const novas = new Map<string, FormaDoRelevo>([[m.id, nova]])
  const cinza = campoDeCinza(nova, medida)
  for (const f of partesNoAndar(piso, m)) {
    const daMao = daMaoNoVulcao(m, f.id)
    if (f.tipo === 'lago' && !daMao) novas.set(f.id, lagoNaBoca(f, nova, medida))
    else if (f.tipo === 'tinta' && !daMao && cinza !== null) novas.set(f.id, { ...f, celulas: cinza })
    else novas.set(f.id, deslocada(f, dx, dy, medida) ?? f)
  }
  return novas
}

/** O andar com o que o pincel de plantas fez em cima destas formas no lugar para onde elas foram. */
function comAsPlantasJunto(depois: AlturasDoPiso, formas: readonly FormaDoRelevo[], leva: (p: Ponto) => Ponto, copia: boolean): AlturasDoPiso {
  const { plantasDaMao: antes, ...resto } = depois
  if (antes === undefined) return depois
  const areas = formas.flatMap((f) => areaDaForma(f) ?? [])
  const sobre = (x: number, y: number): boolean => areas.some(({ i0, j0, L, A, dentro }) => {
    const [i, j] = [Math.floor(x * 2) - i0, Math.floor(y * 2) - j0]
    return i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1
  })
  const novas = levarAsPlantas(antes, sobre, leva, copia)
  return novas === antes ? depois : { ...resto, ...(novas === undefined ? {} : { plantasDaMao: novas }) }
}

/** Leva as formas de lugar com tudo o que é delas. A lava e o rio, com a cor e o som que o mestre deu, vão como estão. `copia`: as de antes ficam onde estavam, com as plantas delas. */
export function mover(cena: CenaDoRelevo, ids: readonly string[], dx: number, dy: number, copia = false): FeitoNoRelevo {
  const { piso, medida } = cena
  const formas = semRepetir(piso, ids)
  const [preso] = formas.flatMap((f) => oQueSegura(piso, f.id) ?? [])
  if (preso !== undefined) return nadaMudou(cena, preso)
  const [px, py] = passoDasFormas(cena, ids, dx, dy)
  if (formas.length === 0) return nadaMudou(cena)
  if (px === 0 && py === 0) return { piso, id: formas[0].id, avisos: [] }
  const novas = new Map<string, FormaDoRelevo>()
  for (const f of formas) {
    const nova = deslocada(f, px, py, medida)
    if (nova === null) return nadaMudou(cena, SUMIRIA)
    if (f.tipo === 'montanha' && f.vulcao !== undefined && nova.tipo === 'montanha') for (const [id, v] of vulcaoMovido(piso, f, nova, px, py, medida)) novas.set(id, v)
    else novas.set(f.id, nova)
  }
  // A planta mora em quadrado inteiro: o meio passo da forma não a parte em duas.
  return comApoio(cena, { piso: comAsPlantasJunto(trocar(piso, novas), formas, ([x, y]) => [x + Math.round(px), y + Math.round(py)], copia), id: formas[0].id, avisos: [] })
}

/** Só um andar da montanha, ou só a boca do vulcão, para o lado. */
export function moverAParte(cena: CenaDoRelevo, id: string, parte: ParteDaForma, dx: number, dy: number): FeitoNoRelevo {
  const f = formaDoId(cena.piso, id)
  if (f === undefined || parte === null) return mover(cena, [id], dx, dy)
  const antes = celulasDaParte(f, parte)
  const [px, py] = [passoDeCelula(dx), passoDeCelula(dy)]
  if (antes === null || (px === 0 && py === 0)) return nadaMudou(cena)
  return porAMudada(cena, f, comCelulas(f, parte, { ...antes, i0: antes.i0 + px * 2, j0: antes.j0 + py * 2 }, cena.medida), parte === 'cratera' ? SEM_BOCA : SUMIRIA)
}

/**
 * Os rios e a cinza que a mão girou ou esticou ficam com o vulcão desse jeito: refeitos pela receita, que é redonda, o próximo gesto os tiraria do
 * lugar. O lago não precisa: ele sempre enche a boca.
 */
function comAsPartesNaMao(m: FormaDoRelevo, partes: readonly FormaDoRelevo[]): FormaDoRelevo {
  const daMao = partes.flatMap((f) => (f.tipo === 'lago' ? [] : [f.id]))
  if (m.tipo !== 'montanha' || m.vulcao === undefined || daMao.length === 0) return m
  return { ...m, vulcao: { ...m.vulcao, partesDaMao: [...new Set([...(m.vulcao.partesDaMao ?? []), ...daMao])] } }
}

/** A caixa da forma depois de `leva`, pelos quatro cantos. */
const cantosDepois = (f: FormaDoRelevo, leva: (p: Ponto) => Ponto): Ponto[] => {
  const [x0, y0, x1, y1] = caixaDaForma(f)
  return [leva([x0, y0]), leva([x1, y0]), leva([x1, y1]), leva([x0, y1])]
}

/** Cada ponto da forma passa por `leva`; o vulcão leva os rios e a cinza, e o lago enche a boca de novo. */
export function transformar(cena: CenaDoRelevo, id: string, leva: (p: Ponto) => Ponto): FeitoNoRelevo {
  const { piso, medida } = cena
  const f = formaDoId(piso, id)
  if (f === undefined) return nadaMudou(cena)
  const preso = oQueSegura(piso, id)
  if (preso !== null) return nadaMudou(cena, preso)
  // Antes da conta: esticada demais, ela pediria células que não cabem na memória.
  const esticada = contornoCabe([cantosDepois(f, leva)]) ? transformada(f, leva, medida) : undefined
  if (esticada === null) return nadaMudou(cena, SUMIRIA)
  if (esticada === undefined || !formaCabe(esticada)) return nadaMudou(cena, GRANDE_DEMAIS)
  const partes = f.tipo === 'montanha' ? partesNoAndar(piso, f) : []
  const novas = comOLago(piso, comAsPartesNaMao(esticada, partes), medida)
  for (const parte of partes) if (!novas.has(parte.id)) novas.set(parte.id, transformada(parte, leva, medida) ?? parte)
  return comApoio(cena, { piso: comAsPlantasJunto(trocar(piso, novas), [f], leva, false), id, avisos: [] })
}

export function meioDaForma(f: FormaDoRelevo): Ponto {
  const [x0, y0, x1, y1] = caixaDaForma(f)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}

/** O giro em volta do meio da forma, em radianos. */
export function giroEmVolta([cx, cy]: Ponto, angulo: number): (p: Ponto) => Ponto {
  const [co, si] = [Math.cos(angulo), Math.sin(angulo)]
  return ([x, y]) => [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co]
}

/** Estica a partir de um ponto parado (o canto oposto ao que a mão segura). */
export const esticadaDe = ([px, py]: Ponto, ex: number, ey: number) => ([x, y]: Ponto): Ponto => [px + (x - px) * ex, py + (y - py) * ey]

// ---------------------------------------------------------------- trancar e apagar

/** Destrancar uma parte do vulcão trancado solta o vulcão: o cadeado que a segura é o dele. */
export function trancar({ piso, medida }: CenaDoRelevo, ids: readonly string[], sim: boolean): FeitoNoRelevo {
  const quais = new Set(sim ? ids : ids.flatMap((id) => [id, vulcaoDaParte(piso, id)?.id ?? id]))
  const formas = piso.formas.map((f): FormaDoRelevo => {
    if (!quais.has(f.id) || (f.trancada === true) === sim) return f
    const { trancada: _antes, ...solta } = f
    return sim ? { ...f, trancada: true } : solta
  })
  return formas.every((f, k) => f === piso.formas[k]) ? nadaMudou({ piso, medida }) : { piso: { ...piso, formas }, id: ids[0], avisos: [] }
}

/** As trancadas ficam, e o recado diz. */
export function apagar(cena: CenaDoRelevo, ids: readonly string[]): FeitoNoRelevo {
  const formas = semRepetir(cena.piso, ids)
  const saem = formas.filter((f) => oQueSegura(cena.piso, f.id) === null)
  const avisos = [...new Set(formas.flatMap((f) => oQueSegura(cena.piso, f.id) ?? []))]
  if (saem.length === 0) return nadaMudou(cena, ...avisos)
  return saem.reduce<FeitoNoRelevo>((feito, f) => {
    const { piso, tiraAguas = [] } = apagarForma({ ...cena, piso: feito.piso }, f.id)
    return { piso, id: null, avisos, tiraAguas: [...(feito.tiraAguas ?? []), ...tiraAguas] }
  }, { piso: cena.piso, id: null, avisos })
}
