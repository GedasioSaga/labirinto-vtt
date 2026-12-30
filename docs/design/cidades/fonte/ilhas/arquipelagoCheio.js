/**
 * O ARQUIPÉLAGO CHEIO DO JEITO DELE: o mesmo plano da cidade comum, com a forma, os tamanhos e a arrumação que ele escolheu,
 * crescido até a terra comportar as casas pedidas. A ilha principal é uma cidade de anéis; das outras, a grande também é, e
 * a menor é uma vila. `arquipelago.js` só chama isto quando há uma escolha que a cheia de sempre não sabe desenhar.
 */
import { comprimento, mistura, sorte } from '../contas.js'
import { aguaEm, campoDoEstado } from '../agua.js'
import { discoDeBairros, planoDoRaio } from '../cidadeGrande.js'
import { mudarTravessia, porCais, porRuaNaAgua } from '../gestosDaAgua.js'
import { afasta, alcanceDaIlha } from './formas.js'
import { comPonteDeMadeira } from './ligacao.js'
import { FABRICA_DAS_ILHAS, planoDasIlhas } from './planoDasIlhas.js'
import { abrirObra, caisDaVila, ladoDaVila, marcoNaIlha, muroDoAnel, porTerra, rumosDasLigas, vilaNaIlha } from './povoar.js'

const VOLTA = Math.PI * 2
/** Numa cidade cheia o mar entre as ilhas de fábrica é um pouco maior: por ele passam ruas largas. */
const MAR_DE_FABRICA = 12
/** Ilha com menos casas que isto é uma vila em volta de uma rua, não uma cidade com anéis. */
const CASAS_DE_UMA_VILA = 260
/**
 * Medido nas cidades prontas: o chão que cada casa toma, contando rua e praça. Na cidade de anéis a praça e a rua do porto
 * pesam mais quanto menor ela é.
 */
const chaoDaVila = () => 55
const chaoDaCidade = (raio) => 70 + 1500 / raio
/** A margem em que casa nenhuma nasce. */
const MARGEM = 5
/** Cada volta acerta o tamanho pela conta da anterior; na quarta a sobra já é de poucas casas. */
const VOLTAS_DO_TAMANHO = 4

/** A terra da ilha e a volta que a margem dá nela, contando a lagoa ou a baía. */
function medidasDaTerra(ilha) {
  const n = 60
  const aneis = [ilha.contorno(n, 1)]
  if (ilha.oca) aneis.push(Array.from({ length: n }, (_, k) => ilha.dentro((k / n) * VOLTA)))
  const [fora, dentro = 0] = aneis.map((p) => Math.abs(p.reduce((s, [x, y], k) => s + x * p[(k + 1) % p.length][1] - y * p[(k + 1) % p.length][0], 0)) / 2)
  return { area: fora - dentro, beira: aneis.flatMap((p) => p.map(([x, y], k) => comprimento(p[(k + 1) % p.length][0] - x, p[(k + 1) % p.length][1] - y))).reduce((s, v) => s + v, 0) }
}
function casasDaIlha(ilha, chao) {
  const { area, beira } = medidasDaTerra(ilha)
  return Math.max(0, area - beira * MARGEM) / chao(Math.sqrt(area / Math.PI))
}

/** O plano com as ilhas do tamanho que as casas pedem, e quais delas são vilas. */
function planoDasCasas(semente, casas, jeito) {
  const { principal, outras } = { ...FABRICA_DAS_ILHAS, ...jeito }
  let escala = Math.sqrt(casas / 520)
  let vilas = null
  for (let volta = 0; ; volta += 1) {
    const plano = planoDasIlhas(semente, { ...FABRICA_DAS_ILHAS, distancia: MAR_DE_FABRICA, semCasa: 0, ...jeito, principal: principal * escala, outras: outras * escala })
    const comCasas = plano.ilhas.filter((i) => !plano.semCasa.has(i.k))
    // Quem é vila se decide uma vez só: trocando a cada volta, o tamanho nunca assentava.
    vilas ??= new Set(comCasas.slice(1).filter((i) => casasDaIlha(i, chaoDaCidade) < CASAS_DE_UMA_VILA).map((i) => i.k))
    if (volta === VOLTAS_DO_TAMANHO) return { ...plano, vilas }
    const cabem = comCasas.reduce((s, i) => s + casasDaIlha(i, vilas.has(i.k) ? chaoDaVila : chaoDaCidade), 0)
    escala *= Math.sqrt(casas / Math.max(1, cabem))
  }
}

/** `vazio`: quem faz o mapa só de mar. Devolve uma cidade por passo, como `arquipelagoGrande`. */
export function* cheiaDoPlano(vazio, semente, casas, jeito) {
  const q = (k) => sorte(semente, 38, k) - 0.5
  const { beira = 'mistura', muralha = true, farol = true } = jeito
  const { largura, altura, ilhas, ligas, semCasa, vilas } = planoDasCasas(semente, casas, jeito)
  const obra = abrirObra({ ...vazio(largura, altura, semente), jeito })
  const { gesto } = obra
  const temAneis = (i) => !semCasa.has(i.k) && !vilas.has(i.k)
  for (const [k, i] of ilhas.entries()) porTerra(obra, i, k ? 20 : 36, beira !== 'mistura' ? beira : k % 3 === 2 ? 'falesia' : 'praia')

  // Todo cais antes da primeira casa: cada um muda a conta da margem do mapa inteiro.
  const portos = new Map(ilhas.filter(temAneis).map((i) => [i, portoDaIlha(i)]))
  for (const [i, porto] of portos) {
    if (porto === undefined) continue
    const abre = Math.min(0.42, 26 / i.largo(porto))
    gesto(porCais(obra.e, Array.from({ length: 9 }, (_, v) => i.beira(porto + mistura(-abre, abre, v / 8))), { feitio: 'cais' }))
  }
  for (const i of ilhas) if (vilas.has(i.k)) caisDaVila(obra, i, ladoDaVila(obra.e, i, rumosDasLigas(ligas, i)))
  for (const [k, [a, b]] of ligas.entries()) {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const pe = (i, para) => (temAneis(i) && !i.oca ? [i.beira(para, 0.72), i.beira(para, 0.93)] : [i.meio(i.porta(para)), i.beira(i.porta(para), 0.93)])
    const r = gesto(porRuaNaAgua(obra.e, [...pe(a, rumo), ...pe(b, rumo + Math.PI).reverse()], { largura: 3 }))
    if (r.id && !k) gesto(mudarTravessia(obra.e, r.id, 'casas'))
  }
  gesto(comPonteDeMadeira(obra.e))
  yield { estado: obra.e, parte: 0 }

  const campo = campoDoEstado(obra.e)
  const seco = (x, y, folga) => aguaEm(campo, x, y) < -3.4 - folga
  const terra = ilhas.reduce((s, i) => s + medidasDaTerra(i).area, 0)
  let feitas = 0
  let faroleiras = 0
  for (const [k, i] of ilhas.entries()) {
    const chega = rumosDasLigas(ligas, i)
    const parte = (medidasDaTerra(i).area / terra) * 0.99
    if (semCasa.has(i.k)) {
      const tipo = faroleiras % 2 ? 'ruina' : 'farol'
      if (farol || tipo === 'ruina') marcoNaIlha(obra, { ilha: i, chega, tipo })
      faroleiras += 1
    } else if (vilas.has(i.k)) vilaNaIlha(obra, { ilha: i, k, chega, semente: semente + 500, q, mexido: true, cheia: true })
    else {
      for (const passo of discoDeBairros(obra.e, { ...discoDaIlha(i), semente: semente + k * 1000, muro: muralha && !k ? muroDaIlha(i) : null, seco })) {
        obra.e = passo.estado
        yield { estado: obra.e, parte: feitas + passo.parte * parte }
      }
      const porto = portos.get(i)
      const naBorda = (u) => porto + u / i.largo(porto)
      if (porto !== undefined) for (const u of [-15, 1, 16]) gesto(porCais(obra.e, [i.beira(naBorda(u), 1, -1), i.beira(naBorda(u), 1, 23 + q(60 + k * 3 + u) * 8)], { feitio: 'pier' }))
    }
    feitas += parte
    yield { estado: obra.e, parte: feitas }
  }
  yield { estado: obra.e, parte: 1 }

  /** O rumo do cais: o mais longe das pontes, com mar até o fim do mapa; na ilha em anel, o lado cheio. */
  function portoDaIlha(i) {
    if (i.oca) return i.cheio
    const chega = rumosDasLigas(ligas, i)
    const noMapa = (a) => i.beira(a, 1, 26).every((v, eixo) => v > 2 && v < [largura, altura][eixo] - 2)
    const longe = (a) => Math.min(VOLTA, ...chega.map((c) => afasta(a, c)))
    return Array.from({ length: 30 }, (_, v) => (v / 30) * VOLTA).filter(noMapa).sort((a, b) => longe(b) - longe(a))[0]
  }
}

/** A cidade de anéis chega à ponta mais longe da ilha: o que cair na água não nasce. A praça fica onde há terra. */
function discoDaIlha(i) {
  const largaNoMeio = i.oca ? i.terra(i.cheio) : 2 * Math.min(...Array.from({ length: 12 }, (_, k) => comprimento(...i.beira((k / 12) * VOLTA).map((v, eixo) => v - [i.x, i.y][eixo]))))
  return { plano: { ...planoDoRaio(alcanceDaIlha(i) * 0.97), largos: 2 }, centro: [i.x, i.y], praca: i.miolo, daPraca: Math.min(1, (largaNoMeio * 0.26) / 15), muralhas: 0 }
}
function muroDaIlha(i) {
  if (i.oca) return { p: muroDoAnel(i), naAgua: 'torre' }
  const p = i.contorno(Math.max(26, Math.round(alcanceDaIlha(i) / 6)), 1, -5.5)
  return { p: [...p, p[0]], naAgua: 'beira' }
}
