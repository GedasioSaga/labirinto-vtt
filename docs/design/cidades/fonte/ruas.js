/**
 * AS RUAS e o que elas viram na água. A rua guarda só os pontos do mestre; ponte, balsa e píer são calculados de onde a
 * linha cruza a água, por isso mudar a costa refaz a ponte sozinha. Cais, píer e quebra-mar também são ruas, com `feitio`.
 */
import { amostrar, cantosDoRetangulo, comprimento, curto, curva, distanciaAoTrecho, enxugar, medirLinha, retangulosSeTocam, sorte } from './contas.js'
import { aguaEm, campoDoEstado, noNivel, pedacoDaLinha, pelaMargem, trechosNaAgua } from './agua.js'
import { partesNoAlto } from './altas/passagens.js'

/** Até aqui, ponte de madeira (se a rua não é larga); até ali, de pedra; mais que isso, balsa. */
const PONTE_DE_MADEIRA = 14
const PONTE_DE_PEDRA = 60
const LARGA_PARA_MADEIRA = 3
/** Quanto a ponte entra na terra de cada lado. */
const ENCONTRO = 1.2
const RAMPA_DA_BALSA = 3.5
/** O píer de cada margem de onde sai o barco, e o mar que sobra para ele andar. */
const PIER_DO_BARCO = 7
const FOLGA_DO_BARCO = 1.9
/** O parapeito da ponte-castelo é uma muralha baixa: cada lado dela pede este tanto a mais. */
const AMEIA_DA_PONTE = 0.9
/** Fundo das casas em cima da ponte. */
const CASA_DA_PONTE = 5
export const TRAVESSIAS = [['auto', 'Automática'], ['madeira', 'Madeira'], ['pedra', 'Pedra'], ['casas', 'Com casas'], ['castelo', 'Ponte-castelo'], ['balsa', 'Balsa'], ['barco', 'Barco'], ['nada', 'Nada']]
export const FEITIOS = {
  cais: { nome: 'Cais de pedra', largura: 5, chao: 'lajotas' },
  pier: { nome: 'Píer de madeira', largura: 2.5, chao: 'terra-batida' },
  quebramar: { nome: 'Quebra-mar', largura: 4, chao: 'cascalho' },
}

const linhas = new WeakMap()

/** A linha curva da rua, amostrada. A rua guarda só os pontos que o mestre deu. */
export function linhaDaRua(rua) {
  let linha = linhas.get(rua)
  if (!linha) linhas.set(rua, (linha = rua.reta ? rua.p : curva(rua.p)))
  return linha
}

const partes = new WeakMap()

/**
 * A rua em pedaços: `chao` são as linhas em terra firme, `obras` o que se constrói na água (`{ tipo, linha, largura }`) e `travessias` o que liga uma margem à outra.
 */
export function partesDaRua(estado, rua) {
  if (estado.relevo) return partesNoAlto(estado, rua, linhaDaRua(rua))
  const campo = campoDoEstado(estado)
  if (!campo) return { chao: [linhaDaRua(rua)], obras: [], travessias: [] }
  const guardada = partes.get(rua)
  if (guardada && guardada.campo === campo) return guardada.partes
  const prontas = repartir(campo, rua)
  partes.set(rua, { campo, partes: prontas })
  return prontas
}

function repartir(campo, rua) {
  const linha = linhaDaRua(rua)
  const { largura, feitio } = rua
  if (feitio === 'cais' || feitio === 'quebramar') return { chao: [], obras: [{ tipo: feitio, linha, largura }], travessias: [] }
  const trechos = trechosNaAgua(campo, linha)
  if (!trechos.length) return { chao: [linha], obras: [], travessias: [] }
  const chao = []
  const obras = []
  const travessias = []
  const { total } = trechos[0]
  const por = (tipo, s0, s1, largo = largura) => {
    const pedaco = enxugar(amostrar(pedacoDaLinha(linha, s0, s1), 1), 0.04)
    // Ponte com casas é larga: na curva a ponta dela abriria em leque.
    const [a, b] = [pedaco[0], pedaco[pedaco.length - 1]]
    const reta = tipo === 'casas' && pedaco.every((p) => distanciaAoTrecho(...p, ...a, ...b) < 3)
    obras.push({ tipo, linha: reta ? [a, b] : pedaco, largura: largo })
  }
  let ate = 0
  for (const t of trechos) {
    const [s0, s1] = [Math.max(0, t.s0 - ENCONTRO), Math.min(total, t.s1 + ENCONTRO)]
    if (s0 > ate + 0.3) chao.push(pedacoDaLinha(linha, ate, Math.min(total, s0 + 0.6)))
    ate = Math.max(0, s1 - 0.6)
    // Linha que começa ou acaba na água não leva a lugar nenhum: é um píer.
    if (t.abre || t.fecha) {
      por('pier', feitio === 'pier' && !t.abre ? Math.max(0, t.s0 - 4) : s0, s1)
      continue
    }
    const comprida = t.s1 - t.s0
    const escolhida = rua.travessia && rua.travessia !== 'auto' ? rua.travessia : comprida <= PONTE_DE_MADEIRA && largura <= LARGA_PARA_MADEIRA ? 'madeira' : comprida <= PONTE_DE_PEDRA ? 'pedra' : 'balsa'
    if (escolhida === 'balsa' || escolhida === 'barco') {
      const doBarco = escolhida === 'barco'
      const rampa = doBarco ? Math.min(PIER_DO_BARCO, comprida * 0.3) : Math.min(RAMPA_DA_BALSA, comprida / 3)
      const folga = doBarco ? Math.min(FOLGA_DO_BARCO, comprida * 0.14) : 0
      por('pier', s0, t.s0 + rampa)
      por('pier', t.s1 - rampa, s1)
      travessias.push({ tipo: escolhida, comprida, linha: pedacoDaLinha(linha, t.s0 + rampa + folga, t.s1 - rampa - folga) })
    } else if (escolhida === 'nada') travessias.push({ tipo: 'nada', comprida, linha: pedacoDaLinha(linha, t.s0, t.s1) })
    else {
      por(escolhida, s0, s1, escolhida === 'casas' ? largura + 2 * (CASA_DA_PONTE + 0.7) : escolhida === 'castelo' ? largura + 2 * AMEIA_DA_PONTE : largura)
      travessias.push({ tipo: escolhida, comprida, linha: pedacoDaLinha(linha, t.s0, t.s1) })
    }
  }
  if (total - ate > 0.9) chao.push(pedacoDaLinha(linha, ate, total))
  return { chao, obras, travessias }
}

/** A frase que conta o que a rua virou na água, ou `null`. */
export function dizerDaTravessia(estado, rua) {
  const { travessias, obras } = partesDaRua(estado, rua)
  if (rua.feitio) return null
  const balsa = travessias.find((t) => t.tipo === 'balsa')
  if (balsa && (!rua.travessia || rua.travessia === 'auto')) return `Largo demais para uma ponte (${Math.round(balsa.comprida)} quadrados): virou balsa. No cartão da rua você troca.`
  if (travessias.length) return travessias.length === 1 ? 'A rua cruzou a água e ganhou uma ponte.' : `A rua cruzou a água e ganhou ${travessias.length} travessias.`
  return obras.length ? 'A rua acaba na água: a ponta virou um píer.' : null
}

const casasFeitas = new WeakMap()

/** As casas em cima das pontes: fazem parte delas, não contam na cidade nem se abrem. Mesma forma da casa leve. */
export function casasDasPontes(estado) {
  const campo = campoDoEstado(estado)
  if (!campo) return []
  const pontes = estado.ruas.flatMap((rua) => {
    const { obras } = partesDaRua(estado, rua)
    return obras.filter((o) => o.tipo === 'casas').map((obra) => {
      let casas = casasFeitas.get(obra)
      if (!casas) casasFeitas.set(obra, (casas = casasDaPonte(campo, rua, obra)))
      return casas
    })
  })
  if (pontes.length < 2) return pontes.flat()
  // Duas pontes que se cruzam: a casa da segunda que cairia em cima de uma da primeira não existe.
  const postas = []
  for (const casa of pontes.flat()) {
    const P = cantosDaCasaDaPonte(casa)
    if (!postas.some((o) => retangulosSeTocam(P, o.P))) postas.push({ casa, P })
  }
  return postas.map((o) => o.casa)
}
const cantosDaCasaDaPonte = ([, x, y, giro, modelo]) => cantosDoRetangulo(x, y, giro, modelo ? 5 : 4, CASA_DA_PONTE)

function casasDaPonte(campo, rua, obra) {
  const medida = medirLinha(obra.linha)
  const casas = []
  const afasta = rua.largura / 2 + 0.25 + CASA_DA_PONTE / 2
  for (const lado of [1, -1]) {
    let s = ENCONTRO + 0.6
    let daVizinha = null
    let antes = null
    const lugarEm = (onde, w) => {
      const [a, b] = [medida.em(onde), medida.em(onde + w)]
      const giro = Math.atan2(b[1] - a[1], b[0] - a[0])
      const [x, y] = [curto((a[0] + b[0]) / 2 - Math.sin(giro) * lado * afasta), curto((a[1] + b[1]) / 2 + Math.cos(giro) * lado * afasta)]
      return [x, y, giro, cantosDoRetangulo(x, y, giro, w, CASA_DA_PONTE)]
    }
    for (let k = 0; s + 5 < medida.total - ENCONTRO; k += 1) {
      const q = (v) => sorte(rua.chave, 97, lado, k, v)
      // De tantas em tantas casas, um vão: dali quem atravessa vê a água.
      if (k % 4 === 3) {
        s += 4.5
        continue
      }
      const modelo = q(0) < 0.55 ? 0 : 2
      const w = modelo ? 5 : 4
      // Do lado de dentro da curva os fundos se apertam: a casa anda até não encostar na de antes.
      let [x, y, rumo, P] = lugarEm(s, w)
      while (antes && retangulosSeTocam(P, antes) && s + w < medida.total) {
        s += 0.3;
        [x, y, rumo, P] = lugarEm(s, w)
      }
      antes = P
      s += w + 0.15
      // Casa que ficaria com o pé na terra disputaria o lugar com as do bairro.
      const naAgua = [[-w / 2, -2.5], [w / 2, -2.5], [w / 2, 2.5], [-w / 2, 2.5]].every(([u, v]) => aguaEm(campo, x + u * Math.cos(rumo) - v * Math.sin(rumo), y + u * Math.sin(rumo) + v * Math.cos(rumo)) > 0.4)
      const sorteada = Math.floor(q(2) * 6)
      const cor = sorteada === daVizinha ? (sorteada + 1) % 6 : sorteada
      daVizinha = cor
      if (naAgua) casas.push([0, x, y, Math.round((rumo + (lado > 0 ? Math.PI : 0)) * 1000) / 1000, modelo, 1 + (q(1) < 0.4 ? 6 : 0), cor, 0, 0])
    }
  }
  return casas
}

/** O traço do mestre colado na margem: a linha do cais, ou `null` se ele ficou longe da água. */
export function linhaDoCais(campo, traco, largura) {
  const nivel = 0.6 - largura / 2
  const [a, b] = [traco[0], traco[traco.length - 1]]
  if ([a, b].some(([x, y]) => Math.abs(aguaEm(campo, x, y)) > 14)) return null
  const linha = pelaMargem(campo, a, b, nivel, amostrar(traco, 1))
  if (!linha || medirLinha(linha).total < 5 || !temMargemDeVerdade(campo, linha, largura)) return null
  // Cais é obra de pedreiro: trechos retos, com quina onde a costa vira.
  return enxugar(linha, 0.9).map((p) => p.map(curto))
}

/** Mar na frente e terra atrás, no traço quase todo: num canal estreito, ou numa língua de areia, navio nenhum encosta. */
function temMargemDeVerdade(campo, linha, largura) {
  const medida = medirLinha(linha)
  const f = largura / 2 + 2.2
  let [bons, todos] = [0, 0]
  for (let s = 1; s < medida.total - 0.5; s += 1) {
    const [a, b] = [medida.em(s - 0.5), medida.em(s + 0.5)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, ny] = [(-(b[1] - a[1]) / l) * f, ((b[0] - a[0]) / l) * f]
    const [de, ate] = [1, -1].map((lado) => aguaEm(campo, a[0] + nx * lado, a[1] + ny * lado))
    todos += 1
    if (Math.max(de, ate) > 0.4 && Math.min(de, ate) < -0.4) bons += 1
  }
  return bons >= todos * 0.92
}

/** O píer começa na terra e vai para o mar: arruma o sentido e leva o pé até a margem. */
export function linhaDoPier(campo, traco) {
  const p = traco.map((v) => [...v])
  const d = (v) => aguaEm(campo, ...v)
  if (d(p[0]) > d(p[p.length - 1])) p.reverse()
  if (d(p[p.length - 1]) < 1) return null
  if (d(p[0]) > 0) {
    if (d(p[0]) > 10) return null
    const pe = noNivel(campo, ...p[0], -1.5)
    if (!pe) return null
    p.unshift(pe)
  }
  return p.map((v) => v.map(curto))
}
