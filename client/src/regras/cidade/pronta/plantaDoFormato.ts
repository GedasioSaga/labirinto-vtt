/**
 * A PLANTA DE UM FORMATO (P66): pega o plano dele e o desenha com a água, as praças, as ruas, a muralha e os bairros, com as medidas do
 * protótipo aprovado (`docs/design/cidades/fonte/formatos/construir.js`). A rua de ronda corre por dentro de cada muro e de cada margem:
 * toda rua que a água corta acaba nela, e por isso nenhuma fica solta. O que ainda ficar separado pela água ganha ponte no fim. Pura.
 */
import type { EscolhasDaCidade, EscolhasDoBairro, MuralhaDoMapa } from '../../../types/mapa/cidade'
import type { ManchaDaCidade } from '../../../types/mapa/formatoDaCidade'
import { comprimento, curto, enxugar, type Ponto } from '../contas'
import { arredores, type CaraDoLote, type LoteDoFormato } from '../formatos/arredores'
import { ATE_O_FIM, capitalNoFormato } from '../formatos/capitalNoFormato'
import { amaciar, areaDaVolta, malhaDe, recortar, voltasDaMalha, type Conta } from '../formatos/contorno'
import { casasDaProntaNoFormato, degrauDoMuro } from '../formatos/escolhas'
import { manchasDaCidade, partesDoLote } from '../formatos/manchas'
import { LARGURA_DA_TRILHA, trilhasDoParque } from '../formatos/parque'
import type { NucleoDoPlano } from '../formatos/plano'
import { planoDoFormato } from '../formatos/planos'
import { RAIO_DO_CASTELO, sempreMurado } from '../formatos/qualFormato'
import { imperioDoFormato, raioParaCasas } from '../formatos/raio'
import type { JeitoDoPlano } from '../formatos/conversa'
import { novoRisco, type JeitoDaRua, type RuaDoRisco } from '../formatos/risco'
import { sorteioDe } from '../formatos/sorteio'
import { AVENIDA, RUA, espalhar } from '../formatos/tracados'
import { criarVias, ligarGrupos, vestirPontes } from '../formatos/vias'
import { ESCOLHAS_PADRAO } from '../gestos'
import type { LugarDoMonumento } from '../imperio/capital'
import { aguaEm, beiraEm, fazerCampo, type FormaDoMar } from '../mar/campo'
import { amostrar } from '../mar/curvas'
import type { MedidasDaMuralha } from '../muralha'
import type { BairroDaPlanta, MuroDaPlanta, PlantaDaCidade, RuaDaPlanta, Terreno } from './plano'

const VOLTA = Math.PI * 2
/** Da água, por tipo de beira (praia, penhasco, cais): até a muralha, até a rua da margem e até a primeira casa. */
const FOLGAS = { muro: [5.6, 3.8, 2.9], rua: [6.8, 4.6, 3.3], casa: [4.4, 1.4, 0.8] } as const // as const: três listas de três
/** Do muro até a rua de ronda (uma fileira de casas dá as costas para ele) e até a casa mais perto. */
const [RONDA, CASA_DO_MURO] = [11.5, 2.4]
const MURO = { largura: 3.2, quina: 38 }
/** O muro que só divide um terraço é mais fino e quase sem torre. */
const DIVISA: MedidasDaMuralha = { largura: 2.56, cadaTorre: 60, quina: 38 }
const [ENXUGA_O_MURO, MENOR_VOLTA_DO_MURO] = [1.5, 900]
/** Quanto a volta de dentro fica para dentro da de fora, quando o mestre pede duas muralhas. */
const SEGUNDA_VOLTA = 0.42
const COM_SEGUNDA_VOLTA: readonly JeitoDoPlano['qual'][] = ['centro', 'rio', 'circulos', 'peninsula']
const [LARGO_GRANDE, LARGO_PEQUENO] = [15, 9]
const VOLTA_DO_LARGO: JeitoDaRua = { largura: 2.5, chao: 'lajotas' }
/** A laje de dentro da praça: a mesma volta a meio caminho do meio, larga o bastante para encostar na de fora. */
const mioloDaPraca = ([x, y]: Ponto, raio: number, volta: readonly Ponto[]): RuaDaPlanta =>
  ({ traco: [...volta, volta[0]].map(([px, py]): Ponto => [curto((x + px) / 2), curto((y + py) / 2)]), largura: curto(raio), chao: 'lajotas', reta: true, largo: 'miolo' })
/** Uma praça pequena a cada tantas casas, quando ninguém disse quantas. */
const CASAS_POR_PRACINHA = 420
const MENOR_LOTE = 240
/** O menor bairro, em casas de lado. */
const MENOR_BAIRRO = 8
/** O lote partido por uma escolha do mestre: a primeira parte fica com a sorte dele, e as outras ganham uma longe da de todos. */
const SORTE_DA_PARTE = 10_000

interface NucleoMurado extends NucleoDoPlano {
  readonly murado: boolean
  /** Quanto falta de um ponto até a rua que corre por dentro do muro, da divisa com o vizinho e da margem. */
  readonly ronda: Conta
}

export function plantaDoFormato(casas: number, escolhas: EscolhasDaCidade, jeito: JeitoDoPlano, semente: number, terreno: Terreno): PlantaDaCidade {
  const E = imperioDoFormato(escolhas, casas, casas === casasDaProntaNoFormato(jeito, escolhas.tipo))
  const sorteios = sorteioDe(semente)
  const { q, h } = sorteios
  const [L, A] = terreno
  const plano = planoDoFormato(raioParaCasas(casas, escolhas, jeito, semente), sorteios, jeito, E !== null, [L, A])
  const capital = E === null ? null : capitalNoFormato(E, plano, jeito, sorteios, semente, L + A)

  // ------------------------------------------------ a água
  const doisDigitos = (v: number): number => Math.round(v * 100) / 100
  const formas = plano.aguas.map(({ faz, p, reta, beira }): FormaDoMar => {
    const pontos = p.map(([x, y]): Ponto => [doisDigitos(x), doisDigitos(y)])
    // O traço reto não se fecha sozinho.
    return { faz: faz ?? 'agua', beira, ...(reta === true ? { reta, p: [...pontos, pontos[0]] } : { p: pontos }) }
  })
  const base = plano.base ?? 'terra'
  const campo = formas.length === 0 ? null : fazerCampo({ base, formas }, L, A)
  const risco = novoRisco(L, A, campo)
  const seco: Conta = campo === null ? () => 999 : (x, y) => -aguaEm(campo, x, y)
  const folga = (qual: keyof typeof FOLGAS, x: number, y: number): number => (campo === null ? 0 : FOLGAS[qual][beiraEm(campo, x, y)])
  const passo = Math.max(2, L / 260)
  const voltasDe = (f: Conta, menor: number): Ponto[][] => voltasDaMalha(malhaDe([0, 0, L, A], passo, f)).filter((v) => Math.abs(areaDaVolta(v)) > menor).map((v) => amaciar(v, 3))

  // ------------------------------------------------ o castelo, o parque e as praças
  const comMuro = sempreMurado(jeito.qual) || escolhas.muralhas > 0
  const nucleos = plano.nucleos.map((n): NucleoMurado => {
    const murado = comMuro && n.semMuro !== true
    const daDivisa: Conta = n.divisa === undefined ? () => Infinity : (x, y) => (n.divisa?.(x, y) ?? 0) - (n.recuo ?? 1.5)
    const doMuro = n.muro ?? n.f
    return { ...n, murado, ronda: murado ? (x, y) => Math.min(doMuro(x, y) - RONDA, daDivisa(x, y), seco(x, y) - folga('muro', x, y) - RONDA) : (x, y) => Math.min(doMuro(x, y) - 1.5, daDivisa(x, y), seco(x, y) - folga('rua', x, y)) }
  })
  const dentro: Conta = (x, y) => nucleos.reduce((m, n) => Math.max(m, n.f(x, y)), -999)
  const monumentos: LugarDoMonumento[] = []
  /** O que já tomou o lugar das ruas: `[x, y, raio]`. */
  const pracas: (readonly [number, number, number])[] = []
  const roda = ([x, y]: Ponto, r: number, k: number, treme = 0.16, n = 7): Ponto[] => Array.from({ length: n }, (_, i): Ponto => [x + Math.cos((i / n) * VOLTA + q(k)) * r * (1 + q(k + i) * treme), y + Math.sin((i / n) * VOLTA + q(k)) * r * (1 + q(k + 9 + i) * treme)])
  /** O chão de dentro dos largos. Fica fora do risco: não é caminho que ligue uma parte da cidade a outra. */
  const miolos: RuaDaPlanta[] = []
  const porLargo = (onde: Ponto, r: number, p: readonly Ponto[], largo: 'praca' | 'parque'): void => {
    const curtos = p.map(([x, y]): Ponto => [curto(x), curto(y)])
    risco.porReta([...curtos, curtos[0]], { ...VOLTA_DO_LARGO, largo })
    miolos.push(...(largo === 'parque' ? trilhasDoParque(curtos).map((traco): RuaDaPlanta => ({ traco, largura: LARGURA_DA_TRILHA, chao: 'terra-batida', reta: true, largo: 'miolo' })) : [mioloDaPraca(onde, r, curtos)]))
    pracas.push([onde[0], onde[1], r])
  }
  const cabePraca = (n: NucleoDoPlano, x: number, y: number, r: number): boolean => n.f(x, y) > r + (n.divisa === undefined ? RONDA + 6 : 8) && seco(x, y) > r + 20 && pracas.every(([px, py, pr]) => comprimento(px - x, py - y) > pr + r + 16)
  const largos = nucleos.flatMap((n) => n.traca.largos)
  const doMeio = nucleos[0].praca
  if (capital !== null) {
    monumentos.push(capital.palacio)
    pracas.push([capital.palacio.x, capital.palacio.y, plano.castelo])
  } else if (plano.castelo > 0 && doMeio !== null) {
    const rumo = plano.rumoDoCastelo ?? Math.floor(h(610) * 8) * (VOLTA / 8)
    const lado = curto(curto(plano.castelo / RAIO_DO_CASTELO) * RAIO_DO_CASTELO * 2)
    // A frente dele é o lado do portão, como a de todo monumento.
    monumentos.push({ tipo: 'castelo', x: curto(doMeio[0]), y: curto(doMeio[1]), giro: curto(rumo - Math.PI / 2), w: lado, d: lado })
    pracas.push([doMeio[0], doMeio[1], plano.castelo])
  }
  if (jeito.parque) porParque()
  nucleos.forEach((n, k) => {
    if (n.praca === null) return
    const r = (n.pracaMenor === true ? LARGO_PEQUENO : LARGO_GRANDE) * (jeito.pracaTam / 100)
    if (cabePraca(n, n.praca[0], n.praca[1], r)) {
      porLargo(n.praca, r, roda(n.praca, r, 600 + k * 20), 'praca')
      return
    }
    const [onde] = espalhar(n.traca.largos, 1, (x, y) => cabePraca(n, x, y, LARGO_PEQUENO))
    if (onde !== undefined) porLargo(onde, LARGO_PEQUENO, roda(onde, LARGO_PEQUENO, 600 + k * 20), 'praca')
  })
  const quantas = jeito.pracas ?? Math.max(2, Math.round(casas / CASAS_POR_PRACINHA))
  espalhar(largos, quantas, (x, y) => nucleos.some((n) => cabePraca(n, x, y, LARGO_PEQUENO)), pracas).forEach((onde, k) => {
    const r = 7.5 + h(640 + k) * 2.5
    porLargo(onde, r, roda(onde, r, 700 + k * 20), 'praca')
  })
  const redondas = capital === null ? pracas : pracas.slice(1)
  const foraDasPracas: Conta = (x, y) => redondas.reduce((m, [px, py, r]) => Math.min(m, comprimento(px - x, py - y) - r * 0.9), capital === null ? 999 : capital.foraDele(x, y))

  // ------------------------------------------------ as ruas
  /** A curva de uma rua pode avançar na quina do palácio: aí ela vai de ponto a ponto, sem arredondar. */
  const porRua = (linha: readonly Ponto[], rua: JeitoDaRua): RuaDoRisco | null => {
    if (rua.reta === true) return risco.porReta(linha, rua)
    const antes = risco.ruas
    const posta = risco.por(linha, rua)
    if (capital === null || posta === null || !amostrar(posta.linha, 1).some(([x, y]) => capital.foraDele(x, y) < Math.max(-1.2, rua.largura / 2 - ATE_O_FIM + 0.1))) return posta
    risco.ruas = antes
    return risco.porReta(linha, rua)
  }
  const novasVias = (): ReturnType<typeof criarVias> => criarVias(risco, porRua, capital === null ? undefined : (x, y) => capital.foraDele(x, y) > -1)
  let vias = novasVias()
  for (const n of nucleos) {
    const largura = n.murado ? 2.5 : 3
    // Com a margem perto do palácio, a ronda abre no lugar em que encostaria nele.
    const noPalacio: Conta = (x, y) => (capital === null ? 99 : capital.foraDele(x, y) - (largura / 2 - ATE_O_FIM + 0.2))
    for (const v of voltasDe(n.ronda, 500)) vias.por([...v, v[0]], { ...RUA, largura }, { inteira: true, corte: amostrar(v, 1).every(([x, y]) => noPalacio(x, y) > 0) ? null : noPalacio })
  }
  const noMapa: Conta = (x, y) => Math.min(x + 3, y + 3, L + 3 - x, A + 3 - y)
  if (capital !== null) {
    vias.por(capital.volta, { ...RUA, chao: 'lajotas', reta: true }, { inteira: true })
    // Com o mar em volta ela acaba na muralha; com o abismo na frente, quem segue é a ponte dele.
    const paraNoMuro = base === 'agua' || plano.rumoDoCastelo !== undefined
    vias.por(capital.avenida.p, capital.avenida.rua, { corte: (x, y) => Math.min(noMapa(x, y), foraDasPracas(x, y), paraNoMuro ? dentro(x, y) - RONDA : 99), nasAguas: true, inteira: true, ponte: 'pedra' })
  } else if (plano.castelo > 0) {
    const [x, y, r] = pracas[0]
    vias.por(Array.from({ length: 33 }, (_, k): Ponto => [x + Math.cos((k / 32) * VOLTA) * (r + 2.6), y + Math.sin((k / 32) * VOLTA) * (r + 2.6)]), { ...RUA, chao: 'lajotas' }, { inteira: true })
  }
  for (const { p, largura = AVENIDA.largura, ponte } of plano.avenidas ?? []) vias.por(p, { ...AVENIDA, largura }, { corte: (x, y) => Math.min(foraDasPracas(x, y), noMapa(x, y)), nasAguas: true, ponte })
  for (const n of nucleos) {
    /** Fora do pedaço dela, a avenida que vira estrada não entra na cidade do vizinho. */
    const outros: Conta = (x, y) => nucleos.reduce((m, o) => (o === n ? m : Math.min(m, -o.f(x, y))), 99)
    for (const { avenida, sai, p, ...rua } of n.traca.ruas) {
      // Na grade, a que passaria inteira do lado de fora não é rua de ninguém.
      if (avenida !== true || (sai === true && !amostrar(p, 6).some(([x, y]) => n.f(x, y) > RONDA + 6))) continue
      const corte: Conta = sai === true ? (x, y) => Math.min(foraDasPracas(x, y), noMapa(x, y), n.f(x, y) > -8 ? 99 : outros(x, y)) : (x, y) => Math.min(foraDasPracas(x, y), n.f(x, y) - (n.murado ? RONDA : 1.5))
      // Na margem da fortaleza quem atravessa são só as pontes dela.
      vias.por(p, rua, n.margem === true ? { corte: (x, y) => Math.min(corte(x, y), seco(x, y) - (n.f(x, y) > -8 ? folga('muro', x, y) + (n.murado ? RONDA : 0) : 1)) } : { corte, nasAguas: true })
    }
  }
  const semClasse = manchasDaCidade(nucleos, { jeito, h, q, R: plano.raio, serve: (x, y) => seco(x, y) > 8, L, A, quadra: plano.quadra })
  const manchas = capital === null ? semClasse : capital.classes(semClasse, seco)
  const proprias = manchas.flatMap((m) => (m.ruas === undefined ? [] : [{ meu: m.regiao, traca: m.ruas }]))
  /** O chão que ficou com o traçado do formato: o que nenhum bairro de traçado próprio tomou. */
  const doFormato: Conta = (x, y) => proprias.reduce((m, v) => Math.min(m, -v.meu(x, y)), 999)
  /** Cada pedaço de cada núcleo com o traçado dele. */
  const pedacos = nucleos.flatMap((n) => [{ n, traca: n.traca, meu: doFormato, proprio: false }, ...proprias.map((m) => ({ n, ...m, proprio: true }))])
  for (const { n, meu, proprio } of pedacos) if (proprio) for (const v of voltasDe((x, y) => Math.min(meu(x, y), n.ronda(x, y)), 700)) vias.por([...v, v[0]], RUA, { corte: foraDasPracas })
  for (const { n, traca, meu, proprio } of pedacos) for (const { avenida, sai: _sai, p, ...rua } of traca.ruas) if (avenida !== true || proprio) vias.por(p, proprio && avenida === true ? RUA : rua, { corte: (x, y) => Math.min(foraDasPracas(x, y), n.ronda(x, y), meu(x, y)) })
  const { lotes: deFora, faltaram } = arredores({ plano, jeito, q, h, dentro, seco, vias, risco })
  ligarOQueSobrou()
  // Antes das casas: a ponte com casas em cima ocupa a cabeceira dela.
  vestirPontes(risco, jeito.ponte, h)
  for (const n of nucleos) if (n.pieres !== undefined) pieresEmRaio(n.pieres)

  // ------------------------------------------------ as muralhas
  const muralhas: MuroDaPlanta[] = []
  const porMuro = (linha: readonly Ponto[], medidas: MedidasDaMuralha, degrau?: number): void => { muralhas.push({ traco: enxugar(linha, ENXUGA_O_MURO).map(([x, y]): Ponto => [curto(x), curto(y)]), medidas, ...(degrau === undefined ? {} : { degrau }) }) }
  if (comMuro) {
    const muros = [...plano.muros]
    if (escolhas.muralhas > 1 && COM_SEGUNDA_VOLTA.includes(jeito.qual) && doMeio !== null) {
      // O muro de dentro, na mesma forma do de fora: uma cidadela em volta do meio.
      const [[x, y], { f }] = [doMeio, plano.muros[0]]
      muros.push({ f: (px, py) => f(x + (px - x) / SEGUNDA_VOLTA, y + (py - y) / SEGUNDA_VOLTA) * SEGUNDA_VOLTA })
    }
    for (const { f, degrau } of muros) for (const v of voltasDe((x, y) => Math.min(f(x, y), seco(x, y) - folga('muro', x, y)), MENOR_VOLTA_DO_MURO)) if (areaDaVolta(v) >= 0) porMuro([...v, v[0]], { ...MURO, cadaTorre: jeito.torres }, degrau === undefined ? undefined : degrauDoMuro(jeito))
    for (const linha of plano.divisas ?? []) if (linha.every(([x, y]) => seco(x, y) > 6)) porMuro(linha, DIVISA)
  }
  if (capital !== null) {
    const deMapa = muralhas.map(({ traco, medidas }, k): MuralhaDoMapa => {
      const fechada = traco.length > 3 && traco[0][0] === traco[traco.length - 1][0] && traco[0][1] === traco[traco.length - 1][1]
      return { id: -k - 1, p: fechada ? traco.slice(0, -1) : traco, fechada, ...medidas, pecas: [], portoes: [] }
    })
    monumentos.push(...capital.monumentos(risco, deMapa, { dentro, seco, naBorda: (x, y) => Math.min(x, y, L - x, A - y) }))
  }

  // ------------------------------------------------ os bairros
  const lotes: LoteDoFormato[][] = []
  for (const { n, traca, meu } of pedacos) {
    const doMuro = n.muro ?? n.f
    const chao: Conta = (x, y) => Math.min(doMuro(x, y) + (n.murado ? -CASA_DO_MURO : 8), n.divisa === undefined ? Infinity : n.divisa(x, y) + 8, seco(x, y) - folga('casa', x, y), meu(x, y))
    for (const cela of traca.celas) for (const p of recortar(cela, chao)) if (areaDaVolta(p) > MENOR_LOTE) lotes.push(partesDoLote(p, manchas, MENOR_LOTE).map((parte): LoteDoFormato => ({ p: parte.p, cara: caraDoLote(parte.mancha, n) })))
  }
  const bairros = [...lotes, ...deFora.map((v): LoteDoFormato[] => [capital === null ? v : { ...v, cara: capital.deFora(v.cara) }])].flatMap((partes, k) => partes.flatMap(({ p, cara: { paleta, classe, semCasas, ...cara } }, parte): BairroDaPlanta[] => {
    const contorno = enxugar(p, 0.5).map(([x, y]): Ponto => [curto(Math.min(L, Math.max(0, x))), curto(Math.min(A, Math.max(0, y)))])
    const [xs, ys] = [contorno.map(([x]) => x), contorno.map(([, y]) => y)]
    if (semCasas === true || contorno.length < 3 || Math.max(...xs) - Math.min(...xs) < MENOR_BAIRRO || Math.max(...ys) - Math.min(...ys) < MENOR_BAIRRO) return []
    const doBairro: EscolhasDoBairro = { ...ESCOLHAS_PADRAO, ...cara, campo: escolhas.campo }
    return [{ contorno, semente: semente + k + parte * SORTE_DA_PARTE, paleta, escolhas: doBairro, ...(classe === undefined ? {} : { classe }) }]
  }))

  const doce = base === 'terra' && !plano.aguas.some((a) => a.tipo === 'abismo')
  return {
    largura: L, altura: A, ruasGrandes: escolhas.ruasGrandes ?? 4, doFormato: true,
    ruas: risco.ruas.map(({ p, largura, chao, reta, feitio, travessia, largo }): RuaDaPlanta => ({ traco: p, largura, chao, ...(reta === undefined ? {} : { reta }), ...(feitio === undefined ? {} : { feitio }), ...(travessia === undefined ? {} : { travessia }), ...(largo === undefined ? {} : { largo }) })).concat(miolos),
    bairros, muralhas, monumentos, manchas: manchas.map((m): ManchaDaCidade => [curto(m.onde[0]), curto(m.onde[1]), m.paleta]),
    ...(formas.length === 0 ? {} : { mar: { base, formas, marcos: [], ...(doce ? { agua: 'rio' } : base === 'terra' ? { agua: 'abismo' } : {}) } }),
    avisos: [
      ...(faltaram > 0 && jeito.aldeias !== null ? [`Das ${jeito.aldeias} vilas em volta, ${jeito.aldeias - faltaram === 1 ? 'só 1 achou' : `${jeito.aldeias - faltaram} acharam`} lugar.`] : []),
      ...(E !== null && monumentos.length < E.monumentos ? [`Dos ${E.monumentos} monumentos, couberam ${monumentos.length}.`] : []),
    ],
    // A pronta nasce do tamanho que o desenho dela pede; quem pediu um número não leva mais que ele.
    ...(casas === casasDaProntaNoFormato(jeito, escolhas.tipo) ? {} : { teto: casas }),
  }

  function caraDoLote(k: number, n: NucleoDoPlano): CaraDoLote {
    const mancha = manchas[k]
    if (capital !== null) return capital.lote(mancha, k)
    const { paleta, aperto, torto, tamanho, pedida, semCasas } = mancha
    return n.velho === true && !pedida ? { paleta, aperto: 1, torto, tamanho: 0.12, semCasas } : { paleta, aperto, torto, tamanho, semCasas }
  }

  /** O parque fica no largo mais perto do meio em que ele cabe; se não couber inteiro, encolhe. */
  function porParque(): void {
    const pedido = (15 + 24 * jeito.parqueTam) * plano.escala
    // Sem castelo, o meio da cidade é dele.
    const noMeio = plano.castelo > 0 || doMeio === null ? [] : [doMeio]
    const doCentro = ([x, y]: Ponto): number => comprimento(x - L / 2, y - A / 2)
    for (const f of [1, 0.8, 0.62, 0.48]) {
      const r = pedido * f
      const [onde] = [...noMeio, ...largos].filter(([x, y]) => nucleos.some((n) => cabePraca(n, x, y, r))).sort((a, b) => doCentro(a) - doCentro(b))
      if (onde === undefined) continue
      porLargo(onde, r, roda(onde, r, 620, 0.22, 12), 'parque')
      return
    }
  }

  function pieresEmRaio({ c: [x, y], r, rumo }: NonNullable<NucleoDoPlano['pieres']>): void {
    for (let k = -3; k <= 3; k += 1) {
      const a = rumo + k * 0.42
      const beira = (d: number): Ponto => [x + Math.cos(a) * d, y + Math.sin(a) * d]
      const secoEm = ([px, py]: Ponto): number => seco(px, py)
      let d = r * 0.6
      while (d < r * 2 && secoEm(beira(d)) > 0) d += 0.5
      if (d < r * 2 && secoEm(beira(d + 16)) < -4) risco.porPier([beira(d - 7), beira(d + 11 + q(190 + k) * 5)])
    }
  }

  /** O que nenhuma avenida ligou ganha ponte ou rua curta. */
  function ligarOQueSobrou(): void {
    // Do meio de uma ponte não sai rua; e nenhuma passa por cima do castelo nem por dentro de uma praça.
    ligarGrupos(vias, (x, y) => seco(x, y) > 4, (x, y) => foraDasPracas(x, y) > -1, RUA)
    // O pedaço de avenida que a curva do rio deixou sozinho num canto do mapa não leva a lugar nenhum.
    const soltas = vias.soltas()
    if (soltas.size === 0) return
    risco.ruas = risco.ruas.filter((r) => !soltas.has(r.id))
    vias = novasVias()
  }
}
