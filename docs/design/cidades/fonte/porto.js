/**
 * O PORTO: tudo o que o cais, o píer e o quebra-mar ganham sozinhos. Barcos amarrados, guindaste, carga, a feira do
 * peixe, o farol da ponta e as rotas de quem navega. Puro e com semente, como o quintal: cada coisa nasce do lugar dela.
 */
import { comprimento, curto, distanciaAoTrecho, medirLinha, sorte } from './contas.js'
import { aguaEm, campoDoEstado, ladoDaAgua } from './agua.js'
import { partesDaRua } from './ruas.js'

const VOLTA = Math.PI * 2
/** Comprimento e largura de cada barco, em quadrados. */
export const BARCOS = { navio: [12.6, 4], navioDeDois: [10.4, 3.6], pesqueiro: [6, 3], veleiro: [5.4, 2.6], cargueiro: [5.8, 2], velaAberta: [5.8, 2.8], balsa: [5.6, 3.6], bote: [3, 1.5] }
const NO_CAIS = ['navio', 'navioDeDois', 'pesqueiro', 'navio', 'cargueiro', 'veleiro', 'navioDeDois']
const NO_PIER = ['veleiro', 'pesqueiro', 'cargueiro', 'navioDeDois', 'veleiro', 'bote', 'pesqueiro', 'navio']
const NAVEGANDO = ['velaAberta', 'pesqueiro', 'velaAberta', 'veleiro', 'navio', 'velaAberta', 'navioDeDois', 'bote']
const CARGA = ['caixas', 'sacos', 'barril', 'cordas', 'caixas', 'barrilDePeixe', 'troncos0']
/** Barcos no mar, se ele não escolher quantos, e o mar que cada um pede em volta. */
export const NAVEGANDO_DE_FABRICA = 12
const LONGE_DO_OUTRO = 26
/** Quadrados por segundo, segundos parada em cada margem. */
const VELOCIDADE_DA_BALSA = 1.1
const ESPERA_DA_BALSA = 3

const prontos = new WeakMap()
/** `{ enfeites, rotas }` do estado. Só a água, as ruas e os marcos mudam o porto. */
export function portoDoEstado(estado) {
  const campo = campoDoEstado(estado)
  if (!campo) return { enfeites: [], rotas: [] }
  let guardado = prontos.get(estado.ruas)
  const barcos = estado.jeito?.barcos ?? NAVEGANDO_DE_FABRICA
  const navio = estado.jeito?.navio
  if (!guardado || guardado.campo !== campo || guardado.barcos !== barcos || guardado.navio !== navio) prontos.set(estado.ruas, (guardado = { campo, barcos, navio, porto: fazerPorto(estado, campo, barcos) }))
  return guardado.porto
}

/** A peça pintada mais perto do rumo, com o giro que sobra: a luz no barco erra no máximo 45 graus. */
export function viradaPara(nome, giro) {
  const quartos = Math.round((giro / VOLTA) * 4)
  return { peca: `${nome}${(((quartos % 4) + 4) % 4) * 90}`, giro: Math.round((giro - (quartos * VOLTA) / 4) * 1000) / 1000 }
}

function fazerPorto(estado, campo, noMar) {
  const enfeites = []
  const obras = estado.ruas.flatMap((r) => partesDaRua(estado, r).obras.map((o) => ({ ...o, rua: r })))
  const trechos = obras.flatMap((o) => o.linha.slice(1).map((b, i) => ({ a: o.linha[i], b, r: o.largura / 2, obra: o })))
  const barcos = []
  const por = (peca, x, y, giro = 0, tam = 1) => enfeites.push({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro: Math.round(giro * 1000) / 1000, tam: curto(tam) })

  /** O barco inteiro fica na água, longe das outras obras e dos outros barcos? */
  const cabe = (x, y, giro, nome, dele) => {
    const [comp, boca] = BARCOS[nome]
    const pontos = [-0.5, -0.25, 0, 0.25, 0.5].map((t) => [x + Math.cos(giro) * comp * t, y + Math.sin(giro) * comp * t])
    const raio = boca / 2
    return pontos.every((p) => aguaEm(campo, ...p) > (dele ? 0.5 : raio + 0.6)
      && p[0] > 2 && p[1] > 2 && p[0] < estado.largura - 2 && p[1] < estado.altura - 2
      && trechos.every((t) => t.obra === dele || distanciaAoTrecho(...p, ...t.a, ...t.b) > t.r + raio + 0.3)
      && barcos.every((b) => b.pontos.every((v) => comprimento(v[0] - p[0], v[1] - p[1]) > raio + b.raio + 0.35)))
  }
  const amarrar = (x, y, giro, nome, dele) => {
    if (!cabe(x, y, giro, nome, dele)) return false
    const [comp, boca] = BARCOS[nome]
    barcos.push({ raio: boca / 2, pontos: [-0.45, -0.2, 0, 0.2, 0.45].map((t) => [x + Math.cos(giro) * comp * t, y + Math.sin(giro) * comp * t]) })
    const v = viradaPara(nome, giro)
    por(v.peca, x, y, v.giro)
    return true
  }
  /** Ponto da obra a `s` do começo e `fora` quadrados para o lado, com o rumo dela. */
  const naObra = (medida, s, fora) => {
    const [a, b] = [medida.em(Math.max(0, s - 0.6)), medida.em(Math.min(medida.total, s + 0.6))]
    const rumo = Math.atan2(b[1] - a[1], b[0] - a[0])
    const [x, y] = medida.em(s)
    return { x: x - Math.sin(rumo) * fora, y: y + Math.cos(rumo) * fora, rumo }
  }
  /** Uma fila de barcos encostados num lado da obra. */
  const fila = (obra, medida, lado, nomes, q, folga) => {
    let s = 1.2
    for (let k = 0; s < medida.total - 2; k += 1) {
      const primeiro = Math.floor(q(k) * nomes.length)
      let andou = 0
      // Não coube o sorteado, tenta os menores: vão de água vazia no cais parece porto morto.
      for (const nome of [nomes[primeiro], nomes[(primeiro + 3) % nomes.length], 'pesqueiro', 'veleiro', 'bote']) {
        const [comp, boca] = BARCOS[nome]
        if (s + comp > medida.total + 1) continue
        const { x, y, rumo } = naObra(medida, s + comp / 2, lado * (obra.largura / 2 + boca / 2 + 0.3))
        if (!amarrar(x, y, rumo + (q(k + 40) < 0.5 ? 0 : Math.PI), nome, obra)) continue
        andou = comp
        break
      }
      s += andou ? andou + 0.8 + q(k + 80) * folga : 2.5
    }
  }

  const cais = obras.filter((o) => o.tipo === 'cais').sort((a, b) => medirLinha(b.linha).total - medirLinha(a.linha).total)
  if (estado.jeito?.navio) cais.some(encostarONavio)
  cais.forEach((obra, n) => {
    const medida = medirLinha(obra.linha)
    const q = (k) => sorte(obra.rua.chave, 101, k)
    const mar = ladoDaAgua(estado.agua, obra.linha, obra.largura)
    fila(obra, medida, mar, NO_CAIS, q, 3)
    for (let s = 6 + q(200) * 4, k = 0; s < medida.total - 4; s += 17 + q(210 + k) * 8, k += 1) {
      const { x, y, rumo } = naObra(medida, s, mar * 0.9)
      const v = viradaPara('guindaste', rumo + (mar > 0 ? Math.PI / 2 : -Math.PI / 2))
      por(v.peca, x, y, v.giro)
    }
    // A feira do peixe: uma fila de bancas do lado da cidade, só no cais maior.
    const daFeira = n === 0 && medida.total > 24 ? [medida.total * 0.55, medida.total * 0.55 + 14] : [0, 0]
    for (let s = 1.5, k = 0; s < medida.total - 1; s += 1.7 + q(300 + k) * 1.6, k += 1) {
      const feira = s > daFeira[0] && s < daFeira[1]
      const { x, y } = naObra(medida, s, -mar * (feira ? 1.4 : 1.1 + q(340 + k) * 0.7))
      if (feira) {
        por(['banca', 'toldo', 'barraca0', 'banca', 'barraca1'][k % 5], x, y)
        const p = naObra(medida, s + 0.6, -mar * -0.1)
        if (q(380 + k) < 0.7) por(q(420 + k) < 0.5 ? 'caixoteDePeixe' : 'barrilDePeixe', p.x, p.y)
        s += 1
      } else if (q(460 + k) < 0.62) por(CARGA[Math.floor(q(500 + k) * CARGA.length)], x, y, (q(540 + k) - 0.5) * 0.5, 0.95)
    }
  })
  for (const obra of obras) {
    const medida = medirLinha(obra.linha)
    const q = (k) => sorte(obra.rua.chave, 103, Math.round(obra.linha[0][0]), k)
    if (obra.tipo === 'pier' && medida.total > 7) {
      for (const lado of [1, -1]) fila(obra, medida, lado, NO_PIER, (k) => q(k + (lado + 1) * 300), 2)
      // O píer que dobra acaba num farolete: é ele que se vê do mar.
      if (viraNoMeio(obra.linha)) {
        const [px, py] = medida.em(medida.total - 1)
        enfeites.push({ tipo: 'farolete', x: curto(px), y: curto(py) })
        continue
      }
      const { x, y } = naObra(medida, medida.total - 1.4, 0.4)
      por(q(900) < 0.5 ? 'cordas' : 'barrilDePeixe', x, y)
    }
    if (obra.tipo === 'quebramar') {
      const pontas = [medida.em(0.4), medida.em(medida.total - 0.4)]
      const [x, y] = aguaEm(campo, ...pontas[0]) > aguaEm(campo, ...pontas[1]) ? pontas[0] : pontas[1]
      por('farol', x, y, 0, 0.8)
    }
  }
  const balsas = estado.ruas.flatMap((r) => partesDaRua(estado, r).travessias.filter((t) => t.tipo === 'balsa' || t.tipo === 'barco').map((t) => ({ peca: t.tipo === 'balsa' ? 'balsa' : t.comprida > 34 ? 'veleiro' : 'bote', linha: t.linha.map((p) => p.map(curto)), vaivem: true, velocidade: VELOCIDADE_DA_BALSA, fase: sorte(r.chave, 105) * 40 })))
  return { enfeites, rotas: [...balsas, ...navegando()] }

  /** O navio grande escolhe antes dos outros o primeiro vão do cais em que ele cabe. */
  function encostarONavio(obra) {
    const medida = medirLinha(obra.linha)
    const mar = ladoDaAgua(estado.agua, obra.linha, obra.largura)
    const [comp, boca] = BARCOS.navio
    for (let s = comp / 2; s < medida.total - comp / 2 + 0.5; s += 1.5) {
      const { x, y, rumo } = naObra(medida, s, mar * (obra.largura / 2 + boca / 2 + 0.3))
      if (amarrar(x, y, rumo, 'navio', obra)) return true
    }
    return false
  }

  /** Barcos dando voltas onde o mar é fundo, longe do que está parado. */
  function navegando() {
    const rotas = []
    // Pedindo mais barco que o de sempre, cada um dá voltas menores e mais perto do outro.
    const aperto = Math.min(1, NAVEGANDO_DE_FABRICA / Math.max(1, noMar))
    const passo = aperto < 1 ? 9 : 13
    const lugares = []
    for (let j = 0; j * passo < estado.altura; j += 1) for (let i = 0; i * passo < estado.largura; i += 1) lugares.push([(i + 0.5) * passo, (j + 0.5) * passo, sorte(107, i, j, estado.semente)])
    lugares.sort((a, b) => a[2] - b[2])
    for (const [x, y, h] of lugares) {
      if (rotas.length >= noMar) break
      const fundo = Math.min(aguaEm(campo, x, y), x, y, estado.largura - x, estado.altura - y)
      if (fundo < 9 || rotas.some((r) => comprimento(r.x - x, r.y - y) < LONGE_DO_OUTRO * aperto)) continue
      const nome = NAVEGANDO[Math.floor(h * 997) % NAVEGANDO.length]
      const raio = fundo - 4 - BARCOS[nome][1]
      if (raio < BARCOS[nome][0] * 0.8) continue
      const [rx, ry, gira] = [Math.min(24 * aperto, raio), Math.min(24 * aperto, raio) * (0.55 + h * 0.3), h * 40]
      const linha = Array.from({ length: 41 }, (_, k) => {
        const a = (k / 40) * VOLTA
        const [u, v] = [Math.cos(a) * rx * (1 + 0.12 * Math.sin(3 * a)), Math.sin(a) * ry]
        return [curto(x + u * Math.cos(gira) - v * Math.sin(gira)), curto(y + u * Math.sin(gira) + v * Math.cos(gira))]
      })
      if (linha.some((p) => trechos.some((t) => distanciaAoTrecho(...p, ...t.a, ...t.b) < t.r + 3.5) || barcos.some((b) => b.pontos.some((v) => comprimento(v[0] - p[0], v[1] - p[1]) < b.raio + 3)) || balsas.some((b) => distanciaAoTrecho(...p, ...b.linha[0], ...b.linha[b.linha.length - 1]) < 5))) continue
      rotas.push({ x, y, peca: nome, linha: h < 0.5 ? linha : linha.reverse(), vaivem: false, velocidade: 0.45 + ((h * 53) % 1) * 0.7, fase: h * 300 })
    }
    return rotas.map(({ x: _x, y: _y, ...r }) => r)
  }
}

/** O píer dobra em L? */
function viraNoMeio(linha) {
  const [a, b, c, d] = [linha[0], linha[1], linha[linha.length - 2], linha[linha.length - 1]]
  const l = comprimento(b[0] - a[0], b[1] - a[1]) * comprimento(d[0] - c[0], d[1] - c[1])
  return l > 0 && ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) / l < 0.5
}

const medidas = new WeakMap()
/** Onde o barco de uma rota está no segundo `t`: `{ x, y, giro, anda }`, com `anda` de 0 (parado) a 1. */
export function naRota(rota, t) {
  let medida = medidas.get(rota)
  if (!medida) medidas.set(rota, (medida = medirLinha(rota.linha)))
  const { total } = medida
  if (!rota.vaivem) {
    const s = ((t + rota.fase) * rota.velocidade) % total
    const [a, b] = [medida.em((s - 0.9 + total) % total), medida.em((s + 0.9) % total)]
    const [x, y] = medida.em(s)
    return { x, y, giro: Math.atan2(b[1] - a[1], b[0] - a[0]), anda: 1 }
  }
  const viagem = (total / rota.velocidade) * 1.25
  const ciclo = 2 * (viagem + ESPERA_DA_BALSA)
  const f = (t + rota.fase) % ciclo
  const volta = f >= ciclo / 2
  const u = Math.min(1, Math.max(0, (f - (volta ? ciclo / 2 : 0)) / viagem))
  // Sai devagar e encosta devagar.
  const s = u * u * (3 - 2 * u) * total
  const [x, y] = medida.em(volta ? total - s : s)
  const [a, b] = [medida.em(Math.max(0, (volta ? total - s : s) - 1)), medida.em(Math.min(total, (volta ? total - s : s) + 1))]
  return { x, y, giro: Math.atan2(b[1] - a[1], b[0] - a[0]) + (volta ? Math.PI : 0), anda: u > 0 && u < 1 ? Math.min(1, 6 * u * (1 - u)) : 0 }
}

