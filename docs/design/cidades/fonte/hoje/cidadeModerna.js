/**
 * A CIDADE MODERNA PRONTA: a malha em grade, cortada por uma ou duas avenidas em diagonal que se encontram na rotatória do
 * centro; o viaduto por cima de uma avenida, o trilho por cima de outra e o rio entre as duas marginais. O mesmo plano,
 * com mais quarteirões, enche a cidade grande.
 */
import { caixaDosPontos, comprimento, cruzamentoDosTrechos, curto, sorte } from '../contas.js'
import { ESCOLHAS_DE_HOJE, areaDoContorno, comOJeito, ladosDoTamanho, lotear, montarTerreno } from './bairroDeHoje.js'
import { formatoDe } from '../formatos/qualFormato.js'
import { planoDeHojeNoFormato } from './formatoDeHoje.js'
import { estadoDeHoje, parteCoberta } from './gestosDeHoje.js'
import { USOS } from './lotes.js'
import { CLASSES, RAMPA } from './vias.js'

const LADOS = [284, 244]
/** Quadrados de mapa por construção na cidade cheia, e o que a borda cortada pede a mais. Medido em 60 sementes. */
const MAPA_POR_CASA = [293, 3300]
/** Uma em tantas partes dos bairros ganha a escola, o mercado e o posto só dela: a cidade já tem os seus. */
const CHANCE_DO_ESPECIAL = 0.25
const RAIO_DA_ROTATORIA = 12
/** O que há um só por cidade, e em que bairro entra. */
const UNICOS = [['praca', 'centro'], ['hospital', 'centro', 'moradia'], ['delegacia', 'centro', 'comercio'], ['mercado', 'comercio'], ['posto', 'comercio'], ['escola', 'casas'], ['fabrica', 'fabrica'], ['tanques', 'fabrica'], ['residencial', 'moradia'], ['obra', 'centro', 'moradia']]
/** Num formato a cidade precisa de mais chão para ele aparecer; cheia, a borda torta e a marginal pedem uma sobra. */
const MAIOR_NO_FORMATO = 2
export const folgaDoFormato = (jeito) => (formatoDe(jeito) === 'peninsula' ? 1.55 : 1.3)
const RIO = CLASSES.rio.largura + 12.6
/** O que cada leva de 32 quarteirões ganha: o uso, onde fica e os tamanhos aceitos (colunas por linhas), do melhor ao que couber. */
const ZONAS = [
  ['parque', 'perto', [1, 2], [1, 1]], ['fabrica', 'longe', [2, 1], [1, 2], [1, 1]], ['moradia', 'perto', [2, 1], [1, 1]], ['comercio', 'perto', [2, 1], [1, 1]],
  ['moradia', 'perto', [1, 2], [1, 1]], ['comercio', 'meio', [1, 1]],
]
const QUARTEIROES_POR_ZONA = 32

export const modernaVazia = (largura, altura, semente) => estadoDeHoje('moderna', largura, altura, semente)

const planoNoFormato = (semente, area, jeito) => planoDeHojeNoFormato({ tema: 'moderna', formato: formatoDe(jeito), semente, area, jeito, unicos: UNICOS })
const noFormato = (jeito) => formatoDe(jeito) !== 'centro'

export function cidadeModerna(semente, jeito = null) {
  let estado = null
  const [largura, altura] = ladosDoTamanho(LADOS, jeito?.tamanho)
  for (const passo of encherOPlano(noFormato(jeito) ? planoNoFormato(semente, largura * altura * MAIOR_NO_FORMATO, jeito) : planoModerno(semente, largura, altura, jeito))) ({ estado } = passo)
  return estado
}

/** A cidade cheia: o mesmo plano num mapa do tamanho pedido, um bairro por passo. */
export function* modernaGrande(semente, casas, jeito = null) {
  const area = casas * MAPA_POR_CASA[0] + Math.sqrt(casas) * MAPA_POR_CASA[1]
  if (noFormato(jeito)) {
    yield* encherOPlano(planoNoFormato(semente, area * folgaDoFormato(jeito), jeito), casas)
    return
  }
  const largura = Math.round(Math.sqrt(area * 1.12))
  yield* encherOPlano(planoModerno(semente, largura, Math.round(area / largura), jeito), casas)
}

/** A parte de um quarteirão que, coberta por uma plataforma, faz dele chão de sombra. */
const NA_SOMBRA = 0.15
/** O que nasce no parque que dá lugar a construção, e quantas cabem num deles, por baixo. */
const USO_DE_CASA = { moderna: 'casas', scifi: 'cupulas' }
const CASAS_POR_PARQUE = 16
/**
 * Lotes de um plano, bairro a bairro, do centro para fora. Os que existem um só por cidade (hospital, escola) entram
 * antes de todos. Batendo o total pedido, os bairros que faltam viram parque: a borda da cidade fica verde, não vazia.
 */
export function* encherOPlano({ estado: plano, unicos }, casas = Infinity) {
  let estado = plano
  const jeitoDaAltura = plano.jeito && { altura: plano.jeito.altura }
  const antes = montarTerreno(estado)
  for (const [id, ...usos] of unicos) {
    const ordem = [...usos.flatMap((u) => estado.bairros.filter((b) => b.uso === u)), ...estado.bairros.filter((b) => !USOS[estado.tema][b.uso].semCasa && !b.nivel)]
    for (const bairro of ordem) {
      const r = lotear(antes, bairro, { proximo: estado.proximo, so: id })
      if (!r.casas.length) continue
      estado = { ...estado, casas: [...estado.casas, ...r.casas], proximo: r.proximo }
      break
    }
  }
  const terrenos = new Map()
  const [cx, cy] = [estado.largura / 2, estado.altura / 2]
  const longe = (b) => {
    const [x0, y0, x1, y1] = caixaDosPontos(b.contorno)
    return comprimento((x0 + x1) / 2 - cx, (y0 + y1) / 2 - cy)
  }
  // Quem já ganhou a escola ou o hospital enche logo: se o número pedido acabasse antes, ele ficaria sozinho no quarteirão.
  const comUnico = new Set(estado.casas.map((c) => c[7]))
  const fila = [...estado.bairros].sort((a, b) => (b.nivel || 0) - (a.nivel || 0) || comUnico.has(b.id) - comUnico.has(a.id) || longe(a) - longe(b))
  for (const [i, bairro] of fila.entries()) {
    const nivel = bairro.nivel || 0
    if (!terrenos.has(nivel)) terrenos.set(nivel, montarTerreno(estado, { nivel }))
    let nasceram = 0
    // O que está à sombra de uma plataforma nunca vira parque: ninguém planta um jardim embaixo de uma laje.
    const naSombra = !nivel && estado.bairros.some((b) => b.nivel && parteCoberta(bairro.contorno, b.contorno) > NA_SOMBRA)
    // O bairro começado termina, mesmo passando um pouco do número pedido: parado no meio, ele deixaria quarteirão vazio.
    if (nivel || naSombra || estado.casas.length < casas) {
      const r = lotear(terrenos.get(nivel), bairro, { proximo: estado.proximo, especiais: nivel > 0 || sorte(bairro.semente, 9) < CHANCE_DO_ESPECIAL })
      estado = { ...estado, casas: [...estado.casas, ...r.casas], proximo: r.proximo }
      nasceram = r.casas.length
    }
    // Quarteirão que ficou sem ninguém, porque a cidade já tem o número pedido ou porque nada cabe nele, vira parque.
    if (!nivel && !nasceram && !naSombra && !estado.casas.some((c) => c[7] === bairro.id)) estado = { ...estado, bairros: estado.bairros.map((b) => (b.id === bairro.id ? { ...b, uso: 'parque' } : b)) }
    yield { estado, parte: Math.min(1, Math.max((i + 1) / fila.length, estado.casas.length / casas)) }
  }
  // Plano com parque demais acaba antes do número pedido: os parques mais de fora viram bairro de casas, até dar.
  const semLugar = new Set()
  while (casas < Infinity && estado.casas.length < casas) {
    const parques = estado.bairros.filter((b) => b.uso === 'parque' && !semLugar.has(b.id)).sort((a, b) => longe(b) - longe(a)).slice(0, Math.ceil((casas - estado.casas.length) / CASAS_POR_PARQUE))
    if (!parques.length) return
    const uso = USO_DE_CASA[estado.tema]
    const novos = new Map(parques.map((b) => [b, { ...b, uso, escolhas: { ...b.escolhas, altura: comOJeito({ altura: USOS[estado.tema][uso].altura }, jeitoDaAltura).altura } }]))
    const comNovos = { ...estado, bairros: estado.bairros.map((b) => novos.get(b) || b) }
    const terreno = montarTerreno(comNovos)
    const casasNovas = []
    let { proximo } = estado
    for (const [parque, bairro] of novos) {
      const r = lotear(terreno, bairro, { proximo, especiais: false })
      proximo = r.proximo
      casasNovas.push(...r.casas)
      // Onde nada cabe continua parque, e não entra na próxima volta.
      if (r.casas.length) continue
      semLugar.add(parque.id)
      novos.set(parque, parque)
    }
    estado = { ...comNovos, bairros: estado.bairros.map((b) => novos.get(b) || b), casas: [...estado.casas, ...casasNovas], proximo }
    yield { estado, parte: Math.min(1, estado.casas.length / casas) }
  }
}

function planoModerno(semente, largura, altura, jeito) {
  const { diagonais = 'sorteado', viaduto = true, trilho = true, rio: temRio = true } = jeito || {}
  const q = (...k) => sorte(semente, 51, ...k)
  const giro = (q(1) - 0.5) * 0.2
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const meio = [largura / 2, altura / 2]
  const no = (u, v) => [meio[0] + u * co - v * si, meio[1] + u * si + v * co]
  const alcance = [largura / 2 + altura * 0.12 + 6, altura / 2 + largura * 0.12 + 6]

  // As linhas da grade, do meio para fora. A avenida pede mais espaço dos dois lados dela.
  const folga = (CLASSES.avenida.largura - CLASSES.rua.largura) / 2
  const riscar = (limite, passo, avenidas) => {
    const alarga = (i) => (avenidas.includes(i) ? folga : 0)
    const linhas = new Map([[0, 0]])
    for (const lado of [1, -1]) {
      for (let i = lado, v = 0; Math.abs(v) < limite; i += lado) {
        v += lado * (passo(i) + alarga(i) + alarga(i - lado))
        linhas.set(i, v)
      }
    }
    return linhas
  }
  const lado = q(2) < 0.5 ? 1 : -1
  const colunas = Math.max(2, Math.round(alcance[0] / 62))
  // O rio corre num vão só dele, entre a coluna `rio` e a seguinte.
  // Sem rio não há vão: `NaN` não é o número de coluna nenhuma.
  const rio = !temRio ? NaN : lado > 0 ? Math.max(1, colunas - 2 + Math.floor(q(3) * 1.4)) : -Math.max(1, colunas - 2 + Math.floor(q(3) * 1.4)) - 1
  const aDoTrilho = -lado * (colunas > 3 ? 2 : 1)
  const aDoViaduto = (q(4) < 0.5 ? 1 : -1) * 2
  const U = riscar(alcance[0], (i) => (i === (lado > 0 ? rio + 1 : rio) ? RIO + 8 : 55 + q(5, i) * 10), [0, aDoTrilho])
  const V = riscar(alcance[1], (j) => 41.4 + q(6, j) * 3.4, [0, aDoViaduto])
  const us = [...U.keys()].sort((a, b) => a - b)
  const vs = [...V.keys()].sort((a, b) => a - b)
  const noMapa = ([x, y], f = 0) => x > -f && y > -f && x < largura + f && y < altura + f

  let proximo = 1
  const ruas = []
  const via = (p, classe) => {
    const dentro = cortarNoMapa(p, largura, altura)
    if (!dentro || comprimento(dentro[1][0] - dentro[0][0], dentro[1][1] - dentro[0][1]) < 6) return null
    const nova = { id: proximo, p: dentro.map((c) => c.map(curto)), largura: CLASSES[classe].largura, classe, chao: 'asfalto', reta: true }
    proximo += 1
    ruas.push(nova)
    return nova
  }

  // As diagonais saem da rotatória; a primeira atravessa a cidade, a segunda às vezes existe, e só para um lado.
  const angulo = giro + (q(7) < 0.5 ? 1 : -1) * (0.5 + q(8) * 0.22)
  const naAgua = (a) => (Math.cos(a - giro) > 0 ? 1 : -1) === lado
  const primeira = [angulo, angulo + Math.PI].filter((a) => !temRio || !naAgua(a) || q(9) < 0.5)
  const segunda = [giro * 2 - angulo + (lado > 0 ? Math.PI : 0)]
  const raios = [...(diagonais === 0 ? [] : primeira), ...(diagonais === 2 || (diagonais === 'sorteado' && q(10) < 0.5) ? segunda : [])]
  // Quem leva cada quarteirão. Uma zona vertical (o parque) fecha a rua que a cortaria.
  const roda = no(0, 0)
  const quadras = zonear()
  const parques = quadras.filter((z) => z.uso === 'parque')
  const fechada = (i, j) => parques.some((z) => z.i === i && z.h > 1 && j > z.j && j < z.j + z.h)
  const foraDaRoda = (a, b) => cortarNaRoda(a, b, roda, RAIO_DA_ROTATORIA)
  const pontes = (j) => j === 0 || j === aDoViaduto || Math.abs(j) % 2 === 1

  for (const i of us) {
    const classe = i === 0 || i === aDoTrilho ? 'avenida' : 'rua'
    for (const [a, b] of foraDaRoda(no(U.get(i), V.get(vs[0])), no(U.get(i), V.get(vs[vs.length - 1])))) via([a, b], classe)
  }
  for (const j of vs) {
    const classe = j === 0 || j === aDoViaduto ? 'avenida' : 'rua'
    let comeco = us[0]
    const fechar = (ate) => {
      if (ate > comeco) for (const [a, b] of foraDaRoda(no(U.get(comeco), V.get(j)), no(U.get(ate), V.get(j)))) via([a, b], classe)
    }
    for (const i of us.slice(0, -1)) {
      if (!(i === rio && !pontes(j)) && !fechada(i, j)) continue
      fechar(i)
      comeco = i + 1
    }
    fechar(us[us.length - 1])
  }
  const longe = largura + altura
  for (const a of raios) via([RAIO_DA_ROTATORIA, longe].map((r) => [roda[0] + Math.cos(a) * r, roda[1] + Math.sin(a) * r]), 'avenida')
  const volta = Array.from({ length: 29 }, (_, k) => [roda[0] + Math.cos((k / 28) * Math.PI * 2) * RAIO_DA_ROTATORIA, roda[1] + Math.sin((k / 28) * Math.PI * 2) * RAIO_DA_ROTATORIA].map(curto))
  volta[28] = volta[0]
  ruas.push({ id: proximo, p: volta, largura: CLASSES.rotatoria.largura, classe: 'rotatoria', chao: 'asfalto', reta: true })
  proximo += 1

  const elevadas = []
  if (viaduto) porViaduto()
  if (trilho) porTrilho()
  // O viaduto pula as ruas que cruzam a avenida dele e desce no meio dela, nas duas pontas.
  function porViaduto() {
    const vi = -lado * (q(11) < 0.5 ? 0 : 1)
    const [i0, i1] = [Math.min(vi, vi - lado), Math.max(vi, vi - lado)]
    const pontas = [U.get(i0) - RAMPA - 7, U.get(i1) + RAMPA + 7]
    const doViaduto = cortarNoMapa([no(pontas[0], V.get(aDoViaduto)), no(pontas[1], V.get(aDoViaduto))], largura, altura, 2)
    // Na cidade menor a avenida dele pode ficar fora do mapa.
    if (!doViaduto) return
    elevadas.push({ id: proximo, p: doViaduto.map((p) => p.map(curto)), largura: CLASSES.viaduto.largura, classe: 'viaduto', reta: true, z: CLASSES.viaduto.z })
    proximo += 1
  }
  function porTrilho() {
    const doTrilho = cortarNoMapa([no(U.get(aDoTrilho), V.get(vs[0])), no(U.get(aDoTrilho), V.get(vs[vs.length - 1]))], largura, altura)
    const total = comprimento(doTrilho[1][0] - doTrilho[0][0], doTrilho[1][1] - doTrilho[0][1])
    const parada = comprimento(...no(U.get(aDoTrilho), (V.get(0) + V.get(1)) / 2).map((v, k) => v - doTrilho[0][k]))
    elevadas.push({ id: proximo, p: doTrilho.map((p) => p.map(curto)), largura: CLASSES.trilho.largura, classe: 'trilho', reta: true, z: CLASSES.trilho.z, estacoes: [curto(Math.min(total - 14, parada))] })
    proximo += 1
  }

  // O rio serpenteia um pouco dentro do vão dele.
  const uDoRio = (U.get(rio) + U.get(rio + 1)) / 2
  const margens = []
  for (let v = -alcance[1] - 20; v <= alcance[1] + 20; v += 18) margens.push(no(uDoRio + Math.sin(v * 0.031 + q(12) * 6) * 1.7, v).map(curto))
  const aguas = temRio ? [{ id: proximo, p: margens, largura: CLASSES.rio.largura, classe: 'rio' }] : []
  proximo += 1

  const bairros = quadras.map(({ uso, i, j, w, h }, k) => {
    const [a, b, c, d] = [U.get(i), V.get(j), U.get(i + w), V.get(j + h)]
    const contorno = cortarContorno([no(a, b), no(c, b), no(c, d), no(a, d)], largura, altura).map((p) => p.map(curto))
    return { id: proximo + k, semente: Math.floor(q(13, k) * 1e6), uso, contorno, vazios: [], escolhas: comOJeito({ ...ESCOLHAS_DE_HOJE, altura: curto(USOS.moderna[uso].altura + (q(14, k) - 0.5) * 0.24), verde: curto(0.35 + q(15, k) * 0.45), idade: curto(0.1 + q(16, k) * 0.6), espaco: uso === 'casas' ? 0.05 : 0 }, jeito) }
  })
  proximo += bairros.length
  return {
    estado: { ...modernaVazia(largura, altura, semente), ...(jeito ? { jeito } : null), proximo, ruas, elevadas, aguas, bairros },
    unicos: UNICOS,
  }

  /** Reparte os quarteirões: primeiro o centro em volta da rotatória, depois as zonas, e o que sobra é casa. */
  function zonear() {
    const livres = new Set()
    const chave = (i, j) => `${i}|${j}`
    const visivel = (i, j) => {
      if (i === rio || !U.has(i + 1) || !V.has(j + 1)) return false
      const p = cortarContorno([no(U.get(i), V.get(j)), no(U.get(i + 1), V.get(j)), no(U.get(i + 1), V.get(j + 1)), no(U.get(i), V.get(j + 1))], largura, altura)
      return p.length > 2 && areaDoContorno(p) > 260
    }
    const inteiro = (i, j) => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].every(([a, b]) => noMapa(no(U.get(a), V.get(b)), 9))
    for (const i of us) for (const j of vs) if (visivel(i, j)) livres.add(chave(i, j))
    const zonas = []
    /** Uma diagonal passa por dentro? O parque, a fábrica e o mercado pedem quarteirão inteiro. */
    const cortado = (i, j, w, h) => {
      const quinas = [[i, j], [i + w, j], [i + w, j + h], [i, j + h]].map(([a, b]) => no(U.get(a), V.get(b)))
      return raios.some((a) => quinas.some((p, k) => cruzamentoDosTrechos(roda, [roda[0] + Math.cos(a) * 2000, roda[1] + Math.sin(a) * 2000], p, quinas[(k + 1) % 4])))
    }
    const pegar = (uso, i, j, w, h) => {
      for (let a = 0; a < w; a += 1) for (let b = 0; b < h; b += 1) livres.delete(chave(i + a, j + b))
      zonas.push({ uso, i, j, w, h })
    }
    const cabe = (i, j, w, h) => {
      for (let a = 0; a < w; a += 1) for (let b = 0; b < h; b += 1) if (!livres.has(chave(i + a, j + b))) return false
      return true
    }
    pegar('centro', -1, -1, 2, 2)
    const vezes = Math.max(1, Math.round(livres.size / QUARTEIROES_POR_ZONA))
    for (let k = 0; k < vezes; k += 1) {
      // Na cidade grande cada leva de zonas se junta em volta de um centro novo.
      const [ci, cj] = k ? [Math.round((q(20, k) - 0.5) * us.length * 0.8), Math.round((q(21, k) - 0.5) * vs.length * 0.8)] : [-0.5, -0.5]
      if (k && k % 3 === 0 && cabe(ci, cj, 2, 2)) pegar('centro', ci, cj, 2, 2)
      for (const [n, [uso, onde, ...tamanhos]] of ZONAS.entries()) {
        let melhor = null
        for (const [t, [w, h]] of tamanhos.entries()) for (const i of us) for (const j of vs) {
          if (!cabe(i, j, w, h) || !inteiro(i, j) || !inteiro(i + w - 1, j + h - 1)) continue
          // O parque não pode fechar uma avenida.
          if (uso === 'parque' && (j + 1 === 0 || j + 1 === aDoViaduto)) continue
          const d = comprimento((i + w / 2 - ci - 0.5) * 1.3, j + h / 2 - cj - 0.5)
          const nota = (onde === 'perto' ? d : onde === 'longe' ? -Math.min(d, 6) - (Math.abs(i - rio) < 3 ? 1 : 0) : Math.abs(d - 2.5)) + q(22, k, n, i * 97 + j) * 1.6 + t * (uso === 'fabrica' ? 9 : 3) + (cortado(i, j, w, h) ? 5 : 0)
          if (!melhor || nota < melhor.nota) melhor = { nota, i, j, w, h }
        }
        if (melhor) pegar(uso, melhor.i, melhor.j, melhor.w, melhor.h)
      }
    }
    for (const i of us) for (const j of vs) {
      if (!livres.has(chave(i, j))) continue
      const [w, h] = [[2, 2], [1, 2], [2, 1], [1, 1]].find(([a, b]) => cabe(i, j, a, b))
      pegar('casas', i, j, w, h)
    }
    return zonas
  }
}

/** O pedaço de uma reta dentro do mapa, ou `null`. */
export function cortarNoMapa([a, b], largura, altura, folga = 0) {
  let [t0, t1] = [0, 1]
  for (const [p, d, limite] of [[a[0], b[0] - a[0], largura], [a[1], b[1] - a[1], altura]]) {
    if (Math.abs(d) < 1e-9) {
      if (p < folga || p > limite - folga) return null
      continue
    }
    const [u, v] = [(folga - p) / d, (limite - folga - p) / d]
    t0 = Math.max(t0, Math.min(u, v))
    t1 = Math.min(t1, Math.max(u, v))
  }
  return t1 > t0 ? [t0, t1].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) : null
}

/** O contorno sem o que cai fora do mapa. */
export function cortarContorno(p, largura, altura) {
  let r = p
  for (const [eixo, limite, sinal] of [[0, 0.3, 1], [1, 0.3, 1], [0, largura - 0.3, -1], [1, altura - 0.3, -1]]) {
    const saida = []
    r.forEach((b, i) => {
      const a = r[(i + r.length - 1) % r.length]
      const [da, db] = [(a[eixo] - limite) * sinal, (b[eixo] - limite) * sinal]
      if (da > 0 !== db > 0) saida.push(a.map((v, k) => v + ((b[k] - v) * da) / (da - db)))
      if (db > 0) saida.push(b)
    })
    r = saida
  }
  return r
}

/** Os pedaços da reta fora da rotatória; cada um acaba no eixo dela. */
function cortarNaRoda(a, b, [x, y], r) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const l = comprimento(dx, dy)
  const s = ((x - a[0]) * dx + (y - a[1]) * dy) / l
  const d = Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / l
  if (d >= r) return [[a, b]]
  const meia = Math.sqrt(r * r - d * d)
  const em = (v) => [a[0] + (dx * v) / l, a[1] + (dy * v) / l]
  return [...(s - meia > 0.01 ? [[a, em(Math.min(l, s - meia))]] : []), ...(s + meia < l - 0.01 ? [[em(Math.max(0, s + meia)), b]] : [])]
}
