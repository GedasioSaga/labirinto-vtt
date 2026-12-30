/**
 * A VIDA DA VILA BRANCA: no lugar da horta e do puxado de madeira, os anexos brancos que enchem os vãos, a flor caindo do
 * muro, o arco e a escadaria nos becos, os toldos e as árvores do sul. Como no quintal, cada coisa nasce do lugar dela.
 */
import { Blocos, CASA, LIVRE, RUA, caixaDosPontos, cantosDoRetangulo, comprimento, curto, medirLinha, mistura, naMalha, sorte } from '../contas.js'
import { linhaDaRua, lugarDaCasa, tamanhoDaCasa } from '../cidade.js'

/** Acima disto a cidade tem um anexo por casa em vez de quatro: é o que segura 10.000 casas lisas. */
const CASAS_DEMAIS = 4000
const FLORES = ['moitaFlor0', 'moitaFlor1', 'moitaFlor2']

/** `ctx`: as ajudas do quintal (malha, cabe, reservar, por). */
export function vidaBranca(estado, estilo, ctx) {
  const { M, enfeites, por, cabeRetangulo, livre, reservar } = ctx
  const cheia = estado.casas.length > CASAS_DEMAIS
  becos()
  for (const casa of estado.casas) emVolta(casa)
  if (!cheia) encherVaos()

  /** O arco vai de parede a parede; a escadaria enche o beco num trecho curto. */
  function becos() {
    for (const r of estado.ruas) {
      if (r.feitio || r.praca !== undefined || r.largura > 3.2) continue
      const medida = medirLinha(linhaDaRua(r))
      for (let s = 3; s < medida.total - 3; s += 5.5) {
        const [x, y] = medida.em(s)
        const h = sorte(151, Math.round(x * 4), Math.round(y * 4))
        if (h > 0.5) continue
        const [a, b] = [medida.em(s - 0.6), medida.em(s + 0.6)]
        const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
        const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
        const parede = (lado) => { for (let t = r.largura / 2; t < r.largura / 2 + 1.5; t += 0.25) if (naMalha(M, x + nx * t * lado, y + ny * t * lado) === CASA) return t + 0.3; return 0 }
        const [de, ate] = [parede(1), parede(-1)]
        if (h < 0.2 && de && ate) enfeites.push({ tipo: 'arco', x: curto(x), y: curto(y), a: [curto(x + nx * de), curto(y + ny * de)], b: [curto(x - nx * ate), curto(y - ny * ate)], larga: curto(1.1 + h * 3) })
        else if (h > 0.26 && r.largura < 2.8) {
          const meia = 1.1 + (h - 0.26) * 5
          const [p, q] = [medida.em(Math.max(0, s - meia)), medida.em(Math.min(medida.total, s + meia))]
          enfeites.push({ tipo: 'escada', x: curto(x), y: curto(y), a: p.map(curto), b: q.map(curto), larga: curto(r.largura * 0.94) })
        }
      }
    }
  }

  /** O que ainda sobrou dentro do bairro vira casinha branca, no rumo da casa mais perto; um vão em cada cinco fica de quintal. */
  function encherVaos() {
    const perto = new Blocos(12)
    for (const c of estado.casas) {
      const v = lugarDaCasa(c)
      perto.por([v.x - 9, v.y - 9, v.x + 9, v.y + 9], v)
    }
    const passo = 2.3
    for (const b of estado.bairros) {
      const [x0, y0, x1, y1] = caixaDosPontos(b.contorno)
      for (let y = Math.ceil(y0 / passo) * passo; y < y1; y += passo) {
        for (let x = Math.ceil(x0 / passo) * passo; x < x1; x += passo) {
          if (naMalha(M, x, y) !== LIVRE) continue
          const q = (k) => sorte(154, Math.round(x * 4), Math.round(y * 4), k)
          if (q(0) < 0.2) continue
          let dela = null
          let longe = 9
          for (const v of perto.perto([x, y, x, y])) if (comprimento(v.x - x, v.y - y) < longe) [longe, dela] = [comprimento(v.x - x, v.y - y), v]
          if (!dela) continue
          for (const t of [1, 0.75, 0.52]) {
            const [w, d] = [mistura(3.4, 5.4, q(1)) * t, mistura(3, 4.6, q(2)) * t]
            if (!cabeRetangulo(x, y, dela.giro, w + 0.1, d + 0.1)) continue
            const P = cantosDoRetangulo(x, y, dela.giro, w, d)
            enfeites.push({ tipo: 'puxado', x: curto(x), y: curto(y), cantos: P.map((p) => p.map(curto)), jeito: Math.floor(q(3) * 1000) })
            reservar(P)
            break
          }
        }
      }
    }
  }

  function emVolta(casa) {
    const { x, y, giro, modelo } = lugarDaCasa(casa)
    const [w, d] = tamanhoDaCasa(casa)
    const q = (k) => sorte(152, Math.round(x * 8), Math.round(y * 8), k)
    const ate = (u, v) => [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
    // Dois atrás e um de cada lado, cada um do tamanho que o vão deixar.
    const lugares = [[-0.28, -1], [0.3, -1], [-1, 0.05], [1, -0.1], [-0.1, -1.9], [0.34, -1.9]]
    let postos = 0
    let fundo = 0
    for (const [k, [a, b]] of lugares.entries()) {
      if (postos >= (cheia ? 1 : 5)) break
      const atras = b <= -1
      // A segunda fila só nasce encostada na primeira.
      if (q(k) > 0.92 || (b < -1 && !fundo)) continue
      for (const t of [1, 0.72, 0.5]) {
        const pw = atras ? mistura(1.7, w * 0.56, q(10 + k)) * (0.6 + t * 0.4) : mistura(1.5, 3.2, q(20 + k)) * t
        const pd = atras ? mistura(1.6, 3.6, q(20 + k)) * t : mistura(2, d * 0.7, q(10 + k)) * (0.6 + t * 0.4)
        const [px, py] = ate(atras ? a * w : a * (w / 2 + pw / 2 + 0.05), atras ? -(d / 2 + pd / 2 + 0.05 + (b < -1 ? fundo : 0)) : b * d)
        if (!cabeRetangulo(px, py, giro, pw - 0.1, pd - 0.35)) continue
        const P = cantosDoRetangulo(px, py, giro, pw, pd)
        enfeites.push({ tipo: 'puxado', x: curto(px), y: curto(py), cantos: P.map((p) => p.map(curto)), jeito: Math.floor(q(30 + k) * 1000) })
        reservar(P)
        if (b === -1) fundo = Math.max(fundo, pd)
        postos += 1
        break
      }
    }
    // A trepadeira pega na quina ou na beira da parede e cai para a rua.
    for (let k = 0; k < (modelo >= 12 ? 0 : cheia ? 1 : 3); k += 1) {
      if (q(40 + k) > estilo.flores * 0.95) continue
      const lado = Math.floor(q(50 + k) * 4)
      const f = (q(60 + k) - 0.5) * 0.8
      const [px, py] = lado < 2 ? ate(f * w, (lado ? 1 : -1) * (d / 2)) : ate((lado === 2 ? 1 : -1) * (w / 2), f * d)
      const fora = lado < 2 ? ate(f * w, (lado ? 1 : -1) * (d / 2 + 0.7)) : ate((lado === 2 ? 1 : -1) * (w / 2 + 0.7), f * d)
      if (!livre(...fora) && naMalha(M, ...fora) !== RUA) continue
      por(FLORES[Math.floor(q(70 + k) * 3)], px, py, 0, mistura(0.6, 1.05, q(80 + k)))
    }
  }
}

/** A árvore deste ponto: oliveira, pinheiro de copa larga ou palmeira; o que sobra é a copa de sempre. */
export function arvoreDoSul(estilo, x, y, raio) {
  const h = sorte(153, Math.round(x * 4), Math.round(y * 4))
  const parte = 0.35 + estilo.palmeiras * 0.65
  if (h > parte) return null
  const t = h / parte
  if (raio > 1.5 && t < 0.4) return { peca: `copaManso${Math.floor(t * 5) % 2}`, tam: Math.min(1.1, (raio * 2) / 4.6) }
  if (t < 0.7) return { peca: `copaOliva${Math.floor(t * 10) % 2}`, tam: Math.min(1.15, (raio * 2) / 2.9) }
  return { peca: `palmeira${Math.floor(t * 20) % 2}`, tam: mistura(0.75, 1.1, raio / 2.5) }
}
