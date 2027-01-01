/**
 * O CONTORNO DE CADA FORMA DO RELEVO: por onde o mestre a puxa, soma, tira, gira e estica. Entra uma forma e sai outra nova, com o mesmo id; quem a
 * põe no andar é `editar.ts`. Medido em quadrados do relevo. Puro.
 */
import type { AndarDaMao, FormaDoRelevo, ManchaDeCelulas, MontanhaDoRelevo } from '../../../types/mapa/relevo'
import type { MedidaDaMalha } from '../../caverna/malha'
import { curto, entre, type Caixa, type Ponto } from '../../cidade/contas'
import { caixaDasVoltas, encherVoltas, mapearVoltas, quantasCelulas, voltasExatas, type CelulasNaCaixa, type Volta } from '../../formaDoTraco/voltas'
import { fioDoRio } from '../agua'
import { celula, colunaDe, gravarMancha, lerMancha, linhaDe } from '../celulas'
import { MENOR_LAGO } from '../gestos'
import { RAIO_DA_MONTANHA } from '../medidas'
import { degrausDaMontanha, degrausDoPenhasco, emContorno } from '../montanha'

/** O que da forma está na mão: um andar da montanha (0 = o pé), a boca do vulcão, ou `null` = a forma inteira. */
export type ParteDaForma = number | 'cratera' | null

/** A parte que está mesmo na mão: a montanha tem sempre um andar escolhido (o pé, se ele não disse outro), e o andar que saiu passa a vez ao de baixo. */
export function parteQueVale(f: FormaDoRelevo, parte: ParteDaForma): ParteDaForma {
  if (f.tipo !== 'montanha') return null
  if (parte === 'cratera') return f.vulcao === undefined || degrausDaMontanha(f).boca === undefined ? 0 : parte
  return Math.min(parte ?? 0, Math.max(0, (emContorno(f).andaresDaMao?.length ?? 1) - 1))
}

/** Menor que isto, em células, a parte sumiria. */
export const MENOR_FORMA = 12

const manchasProntas = new WeakMap<ManchaDeCelulas, CelulasNaCaixa>()
export function daMancha(mancha: ManchaDeCelulas): CelulasNaCaixa {
  const pronta = manchasProntas.get(mancha)
  if (pronta !== undefined) return pronta
  const celulas = lerMancha(mancha) ?? []
  const [i0, j0, L] = [mancha.i, mancha.j, mancha.w]
  const A = (celulas.length === 0 ? j0 : linhaDe(celulas[celulas.length - 1])) - j0 + 1
  const dentro = new Uint8Array(L * A)
  for (const c of celulas) dentro[(linhaDe(c) - j0) * L + colunaDe(c) - i0] = 1
  const feita = { i0, j0, L, A, dentro }
  manchasProntas.set(mancha, feita)
  return feita
}

/** A mancha só guarda o que cai no mapa. `null` = nada caiu. */
export function paraMancha({ i0, j0, L, A, dentro }: CelulasNaCaixa, medida: MedidaDaMalha): ManchaDeCelulas | null {
  const celulas: number[] = []
  for (let j = Math.max(0, -j0); j < Math.min(A, medida.A - j0); j += 1) for (let i = Math.max(0, -i0); i < Math.min(L, medida.L - i0); i += 1) if (dentro[j * L + i] === 1) celulas.push(celula(i0 + i, j0 + j))
  return gravarMancha(celulas)
}

/** A área que a forma ocupa inteira: o que fica dentro da linha de fora dela. `null` = é uma linha (rio, passagem, ponte) ou a muralha. */
export function areaDaForma(f: FormaDoRelevo): CelulasNaCaixa | null {
  if (f.tipo === 'montanha' || f.tipo === 'penhasco') {
    const { i0, j0, L, A, degrau } = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
    return { i0, j0, L, A, dentro: degrau.map((v) => (v === 0 ? 0 : 1)) }
  }
  return f.tipo === 'pincel' || f.tipo === 'tinta' ? daMancha(f.celulas) : f.tipo === 'lago' ? daMancha(f.pintado ?? f.celulas) : null
}

/** As células de uma parte da forma. */
export function celulasDaParte(f: FormaDoRelevo, parte: ParteDaForma): CelulasNaCaixa | null {
  if (f.tipo !== 'montanha') return areaDaForma(f)
  if (parte === 'cratera') {
    const { boca, i0, j0, L, A } = degrausDaMontanha(f)
    return boca === undefined ? null : { i0, j0, L, A, dentro: boca }
  }
  const andar = emContorno(f).andaresDaMao?.[parte ?? 0]
  return andar === undefined ? null : encherVoltas(andar.voltas)
}

const voltasProntas = new WeakMap<FormaDoRelevo, Map<ParteDaForma, readonly Volta[] | null>>()
/** As linhas que o mestre puxa. A forma não muda depois de feita: a conta sai uma vez por parte. */
export function voltasDaForma(f: FormaDoRelevo, parte: ParteDaForma): readonly Volta[] | null {
  const dela = voltasProntas.get(f) ?? new Map<ParteDaForma, readonly Volta[] | null>()
  voltasProntas.set(f, dela)
  const pronta = dela.get(parte)
  if (pronta !== undefined) return pronta
  const guardadas = f.tipo === 'montanha' && parte !== 'cratera' ? emContorno(f).andaresDaMao?.[parte ?? 0]?.voltas : f.tipo === 'penhasco' ? f.area : undefined
  const celulas = guardadas === undefined ? celulasDaParte(f, parte) : null
  const voltas = guardadas ?? (celulas === null ? null : voltasExatas(celulas))
  dela.set(parte, voltas)
  return voltas
}

/** Os pontos das formas que são linha: o rio inteiro, ou as duas pontas da passagem e da ponte. */
export const linhaDaForma = (f: FormaDoRelevo): readonly Ponto[] | null => (f.tipo === 'rio' ? f.linha : f.tipo === 'passagem' || f.tipo === 'ponte' ? [f.a, f.b] : null)

const caixasProntas = new WeakMap<FormaDoRelevo, Caixa>()
/** Onde a forma está, em quadrados. */
export function caixaDaForma(f: FormaDoRelevo): Caixa {
  const pronta = caixasProntas.get(f)
  if (pronta !== undefined) return pronta
  const linha = f.tipo === 'rio' ? pares(fioDoRio(f.linha)) : linhaDaForma(f)
  const meia = 'largura' in f ? f.largura / 2 : 0
  const [x0, y0, x1, y1] = caixaDasVoltas(linha === null ? (f.tipo === 'muralha' ? f.altos : (voltasDaForma(f, null) ?? [])) : [linha]) ?? [0, 0, 0, 0]
  const caixa: Caixa = [x0 - meia, y0 - meia, x1 + meia, y1 + meia]
  caixasProntas.set(f, caixa)
  return caixa
}
const pares = (xy: readonly number[]): Ponto[] => Array.from({ length: xy.length / 2 }, (_, k): Ponto => [xy[k * 2], xy[k * 2 + 1]])

/** Altura, quantos andares e o tamanho seguem a lista: é deles que o cartão e o resto do relevo leem. */
export function comAndares(m: MontanhaDoRelevo, andaresDaMao: AndarDaMao[]): MontanhaDoRelevo {
  return { ...m, andares: andaresDaMao.length, altura: andaresDaMao.at(-1)?.altura ?? m.altura, andaresDaMao }
}

/** A mesma forma com estas células na parte escolhida; `null` = ficaria pequena demais. */
export function comCelulas(f: FormaDoRelevo, parte: ParteDaForma, celulas: CelulasNaCaixa, medida: MedidaDaMalha): FormaDoRelevo | null {
  if (quantasCelulas(celulas) < MENOR_FORMA) return null
  if (f.tipo === 'montanha') {
    if (parte === 'cratera') {
      const nova = f.vulcao === undefined ? null : { ...f, vulcao: { ...f.vulcao, bocaDaMao: voltasExatas(celulas) } }
      return nova === null || degrausDaMontanha(nova).boca === undefined ? null : nova
    }
    const nova = comAndares(f, (emContorno(f).andaresDaMao ?? []).map((a, n) => (n === (parte ?? 0) ? { voltas: voltasExatas(celulas), altura: a.altura, daMao: true } : a)))
    return semCratera(f, nova) ? null : nova
  }
  if (f.tipo === 'penhasco') return { ...f, area: voltasExatas(celulas) }
  if (f.tipo !== 'pincel' && f.tipo !== 'tinta' && f.tipo !== 'lago') return null
  const mancha = paraMancha(celulas, medida)
  if (mancha === null) return null
  if (f.tipo !== 'lago') return { ...f, celulas: mancha }
  const { pintado: _antes, ...lago } = f
  return quantasCelulas(daMancha(mancha)) < MENOR_LAGO ? null : { ...lago, celulas: mancha }
}

/** O vulcão que tinha boca ficaria sem ela? */
export const semCratera = (antes: MontanhaDoRelevo, depois: MontanhaDoRelevo): boolean => degrausDaMontanha(antes).boca !== undefined && degrausDaMontanha(depois).boca === undefined

/** Um passo qualquer é arredondado ao meio quadrado: só assim as células andam sem mudar de desenho. */
export const passoDeCelula = (v: number): number => Math.round(v * 2) / 2
/** Anda só em passos de meio quadrado: as formas guardadas em células. A que sai de uma conta anda quanto a mão quiser. */
export const andaEmPassos = (f: FormaDoRelevo): boolean => f.tipo === 'pincel' || f.tipo === 'tinta' || f.tipo === 'lago' || (f.tipo === 'montanha' && (f.andaresDaMao !== undefined || f.vulcao !== undefined)) || (f.tipo === 'penhasco' && f.area !== undefined)

function manchaMovida(mancha: ManchaDeCelulas, dx: number, dy: number, medida: MedidaDaMalha): ManchaDeCelulas | null {
  const c = daMancha(mancha)
  return paraMancha({ ...c, i0: c.i0 + dx * 2, j0: c.j0 + dy * 2 }, medida)
}

/** A forma inteira noutro lugar. `null` = ficaria toda fora do mapa. */
export function deslocada(f: FormaDoRelevo, dx: number, dy: number, medida: MedidaDaMalha): FormaDoRelevo | null {
  const anda = ([x, y]: Ponto): Ponto => [curto(x + dx), curto(y + dy)]
  if (f.tipo === 'montanha') {
    const { andaresDaMao, vulcao } = f
    return {
      ...f, x: curto(f.x + dx), y: curto(f.y + dy),
      ...(andaresDaMao === undefined ? {} : { andaresDaMao: andaresDaMao.map(({ meio, ...a }): AndarDaMao => ({ ...a, voltas: mapearVoltas(a.voltas, anda), ...(meio === undefined ? {} : { meio: [meio[0] + dx, meio[1] + dy, meio[2]] }) })) }),
      ...(vulcao?.bocaDaMao === undefined ? {} : { vulcao: { ...vulcao, bocaDaMao: mapearVoltas(vulcao.bocaDaMao, anda) } }),
    }
  }
  if (f.tipo === 'penhasco') return { ...f, linha: f.linha.map(anda), ...(f.area === undefined ? {} : { area: mapearVoltas(f.area, anda) }) }
  if (f.tipo === 'rio') return { ...f, linha: f.linha.map(anda) }
  if (f.tipo === 'passagem' || f.tipo === 'ponte') return { ...f, a: anda(f.a), b: anda(f.b) }
  if (f.tipo === 'muralha') return null
  const celulas = manchaMovida(f.tipo === 'lago' ? (f.pintado ?? f.celulas) : f.celulas, dx, dy, medida)
  if (celulas === null) return null
  if (f.tipo !== 'lago') return { ...f, celulas }
  const { pintado: _antes, ...lago } = f
  return { ...lago, celulas }
}

/** Quantas vezes o lado médio fica maior depois de `leva`: girar não muda, e esticar só para um lado conta metade. */
function quantoCresce(leva: (p: Ponto) => Ponto): number {
  const [[ox, oy], [ax, ay], [bx, by]] = [leva([0, 0]), leva([1, 0]), leva([0, 1])]
  return Math.sqrt(Math.abs((ax - ox) * (by - oy) - (ay - oy) * (bx - ox)))
}

/** A forma girada ou esticada: cada ponto dela passa por `leva`. `null` = não sobraria nada. */
export function transformada(f: FormaDoRelevo, leva: (p: Ponto) => Ponto, medida: MedidaDaMalha): FormaDoRelevo | null {
  const certo = (p: Ponto): Ponto => {
    const [x, y] = leva(p)
    return [curto(x), curto(y)]
  }
  const refeitas = (voltas: readonly Volta[]): Ponto[][] | null => {
    const celulas = encherVoltas(mapearVoltas(voltas, leva))
    return quantasCelulas(celulas) < MENOR_FORMA ? null : voltasExatas(celulas)
  }
  if (f.tipo === 'montanha') {
    const andaresDaMao: AndarDaMao[] = []
    for (const { voltas, altura } of emContorno(f).andaresDaMao ?? []) {
      const novas = refeitas(voltas)
      if (novas === null) return null
      andaresDaMao.push({ voltas: novas, altura, daMao: true })
    }
    const boca = f.vulcao?.bocaDaMao === undefined ? undefined : refeitas(f.vulcao.bocaDaMao)
    if (boca === null) return null
    const [x, y] = certo([f.x, f.y])
    // O raio vai junto: é dele que saem a cinza, as pedras da erupção e o tamanho do próximo sorteio.
    const raio = curto(entre(f.raio * quantoCresce(leva), ...RAIO_DA_MONTANHA))
    const nova = { ...comAndares(f, andaresDaMao), x, y, raio, ...(f.vulcao === undefined || boca === undefined ? {} : { vulcao: { ...f.vulcao, bocaDaMao: boca } }) }
    return semCratera(f, nova) ? null : nova
  }
  if (f.tipo === 'penhasco') {
    const area = refeitas(voltasDaForma(f, null) ?? [])
    return area === null ? null : { ...f, linha: f.linha.map(certo), area }
  }
  if (f.tipo === 'rio') return { ...f, linha: f.linha.map(certo) }
  if (f.tipo === 'passagem' || f.tipo === 'ponte') return { ...f, a: certo(f.a), b: certo(f.b) }
  if (f.tipo === 'muralha') return null
  return comCelulas(f, null, encherVoltas(mapearVoltas(voltasDaForma(f, null) ?? [], leva)), medida)
}
