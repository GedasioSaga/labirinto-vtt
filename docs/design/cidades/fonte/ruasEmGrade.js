/**
 * A CIDADE CHEIA EM GRADE OU TORTA: em vez de anéis em volta da praça, duas famílias de ruas que se cruzam. A conta é
 * feita na grade reta; na torta as duas famílias correm inclinadas uma para a outra, e a cidade perde o ar de tabuleiro.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, enxugar, mistura } from './contas.js'

/** De uma rua grande até a outra; no meio passa uma menor. */
const QUARTEIRAO = 84
/** Pedaço de bairro menor que isto, na quina da cidade, seria uma casa só. */
const MENOR_BAIRRO = 260
/** Quanto cada família de ruas sai do rumo, em radianos, e quanto a rua ondula, em quadrados. */
const FEITIOS = { grade: { rumos: [0, 0], onda: 1.2 }, torto: { rumos: [-0.12, 0.3], onda: 5 } }

/** Fica com a parte do contorno de um lado do limite. */
const recortar = (p, eixo, limite, sinal) => p.flatMap((a, i) => {
  const b = p[(i + 1) % p.length]
  const [da, db] = [sinal * (limite - a[eixo]), sinal * (limite - b[eixo])]
  const corte = da * db < 0 ? [[0, 1].map((k) => mistura(a[k], b[k], da / (da - db)))] : []
  return da >= 0 ? [a, ...corte] : corte
})
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => {
  const [u, v] = p[(i + 1) % p.length]
  return s + x * v - u * y
}, 0)) / 2

/**
 * `contorno`: a beira da cidade, em quadrados do centro. `saidas`: quantas ruas seguem até o fim do mapa. Devolve
 * `{ ruas: [{ linha, jeito }], bairros }`, também a partir do centro; o bairro da praça vem primeiro.
 */
export function ruasEmGrade({ contorno, tracado, giro, saidas, alcance, daPraca, q }) {
  const { rumos, onda } = FEITIOS[tracado]
  const [a1, a2] = [giro + rumos[0], giro + Math.PI / 2 + rumos[1]]
  const [e1, e2] = [[Math.cos(a1), Math.sin(a1)], [Math.cos(a2), Math.sin(a2)]]
  const det = e1[0] * e2[1] - e1[1] * e2[0]
  const noMapa = ([s, t]) => [e1[0] * s + e2[0] * t, e1[1] * s + e2[1] * t]
  const naGrade = ([x, y]) => [(x * e2[1] - y * e2[0]) / det, (y * e1[0] - x * e1[1]) / det]
  const beira = contorno.map(naGrade)
  const caixa = caixaDosPontos(beira)
  /** Ímpar em cada família: a praça fica no meio de um quarteirão, e as ruas do meio saem dela. */
  const medidas = [0, 1].map((k) => {
    const meia = Math.max(-caixa[k], caixa[k + 2])
    const quantos = Math.max(3, Math.round(meia / QUARTEIRAO - 0.5) * 2 + 1)
    return { quantos, lado: (meia * 2) / quantos }
  })
  const ruas = []
  /** Uma rua na grade: `eixo` é a família, `fixo` onde ela passa, de `de` até a beira nos sentidos pedidos. */
  const porRua = (eixo, fixo, sentidos, de, chave, jeito, saem) => {
    const ponto = (corre) => {
      const treme = Math.abs(corre) < 1 ? 0 : Math.sin(corre / 41 + q(300 + chave) * 9) * onda
      return eixo ? [fixo + treme, corre] : [corre, fixo + treme]
    }
    const ate = (sentido) => {
      const pontos = []
      for (let corre = de; corre < alcance * 1.5; corre += 7) {
        const p = ponto(corre * sentido)
        const dentro = dentroDoContorno(beira, p[0] * 1.05, p[1] * 1.05)
        if (!dentro && !saem.includes(sentido)) break
        if (!dentro && comprimento(...noMapa(p)) > alcance) break
        pontos.push(p)
      }
      return pontos
    }
    const pedacos = sentidos.length > 1 ? [[...ate(-1).reverse(), ...ate(1).slice(1)]] : [ate(sentidos[0])]
    for (const p of pedacos) if (p.length > 2) ruas.push({ linha: enxugar(p.map(noMapa), 0.3), jeito })
  }
  // As do meio saem da praça; as seguintes a sair são as que passam mais perto dela.
  const doMeio = [[0, 1], [0, -1], [1, 1], [1, -1]]
  doMeio.forEach(([eixo, sentido], k) => porRua(eixo, 0, [sentido], daPraca, k, { largura: k < saidas ? 4 : 3 }, k < saidas ? [sentido] : []))
  let faltam = saidas - doMeio.length
  medidas.forEach(({ quantos, lado }, eixo) => {
    const outro = 1 - eixo
    const { quantos: n, lado: passo } = medidas[outro]
    for (let k = 1; k < n; k += 1) {
      const doCentro = Math.abs(k - n / 2) < 1
      const sai = doCentro && faltam > 0 ? [k > n / 2 ? 1 : -1] : []
      faltam -= sai.length
      porRua(eixo, (k - n / 2) * passo, [-1, 1], 0, 10 + eixo * 50 + k, { largura: sai.length ? 4 : 3.5 }, sai)
    }
    for (let k = 0; k < n; k += 1) if (k !== (n - 1) / 2) porRua(eixo, (k + 0.5 - n / 2) * passo, [-1, 1], 0, 110 + eixo * 50 + k, { largura: 2.5, chao: 'cascalho' }, [])
  })
  const [{ quantos: n1, lado: l1 }, { quantos: n2, lado: l2 }] = medidas
  const bairros = []
  for (let i = 0; i < n1; i += 1) {
    for (let j = 0; j < n2; j += 1) {
      const [s, t] = [(i - n1 / 2) * l1, (j - n2 / 2) * l2]
      const p = [[0, s, -1], [0, s + l1, 1], [1, t, -1], [1, t + l2, 1]].reduce((v, corte) => recortar(v, ...corte), beira)
      if (p.length > 2 && area(p) > MENOR_BAIRRO) bairros.push({ longe: comprimento(s + l1 / 2, t + l2 / 2), p: p.map(noMapa) })
    }
  }
  return { ruas, bairros: bairros.sort((a, b) => a.longe - b.longe).map((b) => b.p) }
}
