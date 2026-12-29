/**
 * AS VIAS de hoje e do futuro: a rua com calçada, a avenida com canteiro, a rotatória e o que passa por cima (viaduto,
 * trilho e passarela). `largura` é de prédio a prédio, com a calçada dentro: assim toda conta de distância vale sem saber
 * de calçada. Daqui saem os cruzamentos e, deles, faixa de pedestre, linha de parada, semáforo e a volta dos carros.
 */
import { Blocos, caixaDosPontos, comprimento, curva, distanciaAoTrecho, medirLinha, sorte } from '../contas.js'

/** `pista`: meia pista, do eixo ao meio-fio. `t` positivo é a mão direita de quem anda no sentido do traço. */
export const CLASSES = {
  rua: { nome: 'Rua', largura: 8, pista: 2.75, eixo: -0.8, mao: 0.18, contramao: -1.78, vaga: 1.95 },
  avenida: { nome: 'Avenida', largura: 14, pista: 5.4, canteiro: 0.75, mao: 4.2, contramao: -4.2 },
  rotatoria: { nome: 'Rotatória', largura: 10, pista: 3.7, eixo: 0, mao: 1.9, contramao: -1.9 },
  viaduto: { nome: 'Viaduto', largura: 7.4, pista: 3.2, eixo: 0, alta: true, z: 1.7, mao: 1.6, contramao: -1.6 },
  trilho: { nome: 'Trilho', largura: 3.6, pista: 1.4, alta: true, z: 2.7 },
  passarela: { nome: 'Passarela', largura: 3, pista: 1.2, alta: true, z: 2 },
  rio: { nome: 'Rio', largura: 15, agua: true },
}
/** Altura do chão de cada plataforma, em quadrados de sombra. */
export const ALTURA_DO_NIVEL = [0, 2.2, 4]
/** Os níveis em que uma via tira o lugar dos lotes: o chão, as plataformas em que a passarela encosta e as que o trilho cruza por cima. */
export const niveisDaVia = ({ z = 0, niveis }) => [...new Set([0, ...(niveis || ALTURA_DO_NIVEL.flatMap((alto, n) => (n && alto < z ? [n] : [])))])]
/** Comprimento da rampa que leva o viaduto ao chão. */
export const RAMPA = 13

const linhas = new WeakMap()
export function linhaDaVia(via) {
  let l = linhas.get(via)
  if (!l) linhas.set(via, (l = via.reta || via.p.length < 3 ? via.p : curva(via.p)))
  return l
}
export const chaoDaClasse = (tema) => (tema === 'scifi' ? 'canal' : 'asfalto')

/** O ponto e a direção a `s` do começo da linha. */
export function andarNaLinha(linha) {
  const m = medirLinha(linha)
  return {
    total: m.total,
    em(s, t = 0) {
      const [ax, ay] = m.em(Math.max(0, s - 0.2))
      const [bx, by] = m.em(Math.min(m.total, s + 0.2))
      const l = comprimento(bx - ax, by - ay) || 1
      const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
      const [x, y] = m.em(Math.min(m.total, Math.max(0, s)))
      return { x: x - uy * t, y: y + ux * t, ux, uy, giro: Math.atan2(uy, ux) }
    },
  }
}

/** A altura do viaduto a `s` do começo: sobe do chão numa ponta e desce até ele na outra. */
export function alturaDaVia(via, s, total) {
  if (via.ate !== undefined) return via.z + (via.ate - via.z) * Math.min(1, Math.max(0, s / total))
  if (via.classe !== 'viaduto') return via.z
  const r = Math.min(RAMPA, total / 3)
  const t = Math.min(1, s / r, (total - s) / r)
  return 0.02 + (via.z - 0.02) * t * t * (3 - 2 * t)
}

const cruzes = new WeakMap()
/**
 * Os cruzamentos de cada rua: `{ s, meia, sem, outra }`, onde `meia` é quanto a outra ocupa desta, medido ao longo dela, e
 * `sem` o seno do ângulo. Ponta que encosta no eixo de outra também é cruzamento (o T).
 */
export function cruzamentos(ruas) {
  const guardado = cruzes.get(ruas)
  if (guardado) return guardado
  const segs = new Blocos(24)
  const de = ruas.map((rua) => {
    const linha = linhaDaVia(rua)
    let s = 0
    for (let i = 1; i < linha.length; i += 1) {
      const [a, b] = [linha[i - 1], linha[i]]
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      if (l > 1e-6) segs.por(caixaDosPontos([a, b], 0.5), { rua, a, b, s, l })
      s += l
    }
    return { rua, linha, total: s, nos: [] }
  })
  const daRua = new Map(de.map((d) => [d.rua, d]))
  for (const d of de) {
    let s = 0
    for (let i = 1; i < d.linha.length; i += 1) {
      const [a, b] = [d.linha[i - 1], d.linha[i]]
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      if (l <= 1e-6) continue
      const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      for (const o of segs.perto(caixaDosPontos([a, b], 0.5))) {
        if (o.rua.id <= d.rua.id) continue
        const [vx, vy] = [(o.b[0] - o.a[0]) / o.l, (o.b[1] - o.a[1]) / o.l]
        const den = ux * vy - uy * vx
        if (Math.abs(den) < 0.12) continue
        const [dx, dy] = [o.a[0] - a[0], o.a[1] - a[1]]
        const t = (dx * vy - dy * vx) / den
        const u = (dx * uy - dy * ux) / den
        // A ponta grudada no eixo erra por um centésimo: 0,4 de folga pega o T sem inventar cruzamento.
        if (t < -0.4 || t > l + 0.4 || u < -0.4 || u > o.l + 0.4) continue
        const [x, y] = [a[0] + ux * t, a[1] + uy * t]
        por(d, { x, y, s: s + t, sem: Math.abs(den), outra: o.rua })
        por(daRua.get(o.rua), { x, y, s: o.s + u, sem: Math.abs(den), outra: d.rua })
      }
      s += l
    }
  }
  function por(d, no) {
    // A quina de uma linha dobrada cruza duas vezes no mesmo lugar.
    if (d.nos.some((n) => n.outra === no.outra && Math.abs(n.s - no.s) < 2)) return
    d.nos.push({ ...no, s: Math.min(d.total, Math.max(0, no.s)), meia: no.outra.largura / 2 / Math.max(0.35, no.sem) })
  }
  for (const d of de) d.nos.sort((a, b) => a.s - b.s)
  cruzes.set(ruas, de)
  return de
}

/** Os trechos de uma rua longe dos cruzamentos: `[de, até]`, com `folga` além da beira da outra rua. */
export function trechosLivres(d, folga) {
  const livres = []
  let s = 0
  for (const n of d.nos) {
    if (n.s - n.meia - folga > s) livres.push([s, n.s - n.meia - folga])
    s = Math.max(s, n.s + n.meia + folga)
  }
  if (d.total > s) livres.push([s, d.total])
  return livres.filter(([a, b]) => b - a > 0.6)
}

/**
 * O que se vê na rua além do asfalto: `faixas` (riscos ao longo), `zebras`, `paradas`, `postes` e o resto em `soltos`
 * ([nome, x, y, giro, tamanho]). `naAgua(x, y)` diz se ali é ponte: ponte não tem árvore nem carro parado.
 */
export function pintadoNaRua(estado, naAgua) {
  const moderna = estado.tema === 'moderna'
  const faixas = []
  const zebras = []
  const postes = []
  const soltos = []
  const arvores = []
  for (const d of cruzamentos(estado.ruas)) {
    const c = CLASSES[d.rua.classe]
    const anda = andarNaLinha(d.linha)
    const q = (k, de = 0) => sorte(estado.semente, d.rua.id, k, de)
    const roda = d.rua.classe === 'rotatoria'
    for (const [a, b] of trechosLivres(d, roda ? 0 : 1.9)) {
      // Os riscos vão por pedaço reto: numa linha curva cada segmento é um deles.
      const passos = Math.max(1, Math.round((b - a) / (d.linha.length > 2 ? 3 : b - a)))
      for (let k = 0; k < passos; k += 1) {
        const [p, r] = [anda.em(a + ((b - a) * k) / passos), anda.em(a + ((b - a) * (k + 1)) / passos)]
        faixas.push([p.x, p.y, r.x, r.y, d.rua.classe, a + ((b - a) * k) / passos])
      }
    }
    if (!roda) {
      for (const [i, n] of d.nos.entries()) {
        if (n.sem < 0.5 || n.outra.classe === 'rotatoria') continue
        const deAvenida = n.outra.classe === 'avenida' || d.rua.classe === 'avenida'
        const outraPista = CLASSES[n.outra.classe].pista / n.sem
        for (const lado of [-1, 1]) {
          const s = n.s + lado * (outraPista + 1.35)
          if (s < 1.5 || s > d.total - 1.5) continue
          if (d.nos.some((o, j) => j !== i && Math.abs(o.s - s) < o.meia + 1)) continue
          if (deAvenida || q(i, lado) < 0.55) {
            const p = anda.em(s)
            zebras.push([p.x, p.y, p.giro, c.pista, lado])
          }
          if (deAvenida && moderna) {
            // Do lado direito de quem chega, na ponta da calçada.
            const p = anda.em(s + lado * 1.2, -lado * (c.pista + 0.55))
            soltos.push(['semaforo', p.x, p.y, p.giro + (lado > 0 ? Math.PI : 0), 0.9])
          }
        }
      }
    }
    const livre = (s, folga) => s > 1 && s < d.total - 1 && !d.nos.some((n) => Math.abs(n.s - s) < n.meia + folga)
    const beira = c.pista + 0.55
    for (let s = 5, k = 0; s < d.total; s += 11.5, k += 1) {
      if (!livre(s, 0.6)) continue
      const lado = k % 2 ? 1 : -1
      const p = anda.em(s, lado * beira)
      postes.push([p.x, p.y, p.giro + (lado > 0 ? -Math.PI / 2 : Math.PI / 2), d.rua.classe === 'avenida' ? 5.4 : 4.6])
      if (d.rua.classe === 'avenida') {
        const o = anda.em(s, -lado * beira)
        postes.push([o.x, o.y, o.giro + (lado > 0 ? Math.PI / 2 : -Math.PI / 2), 5.4])
      }
    }
    if (roda) continue
    for (let s = 2.4, k = 0; s < d.total; s += 3.5, k += 1) {
      if (!livre(s, 2.6)) continue
      const p = anda.em(s)
      if (naAgua(p.x, p.y)) continue
      if (moderna && c.vaga && q(k, 7) < 0.42) {
        const v = anda.em(s, c.vaga + (q(k, 8) - 0.5) * 0.12)
        soltos.push([['sedaCinza', 'hatchVinho', 'sedaAzul', 'sedaBranco', 'hatchMusgo', 'furgao', 'sedaCinza', 'moto'][Math.floor(q(k, 9) * 8)], v.x, v.y, v.giro + (q(k, 10) - 0.5) * 0.05, 0.94])
      }
      if (k % 2 === 0) {
        for (const lado of [-1, 1]) {
          if (q(k, 20 + lado) > (moderna ? 0.5 : 0.3)) continue
          const a = anda.em(s + 0.9, lado * (c.pista + 0.72))
          arvores.push([a.x, a.y, 0.62 + q(k, 30 + lado) * 0.3])
        }
        if (c.canteiro && q(k, 40) < 0.75) {
          const a = anda.em(s, 0)
          arvores.push([a.x, a.y, 0.66 + q(k, 41) * 0.35])
        }
      } else if (moderna && q(k, 50) < 0.09) {
        const lado = q(k, 51) < 0.5 ? -1 : 1
        const a = anda.em(s, lado * (c.pista + 0.62))
        soltos.push([q(k, 52) < 0.4 ? 'hidrante' : q(k, 52) < 0.7 ? 'lixeira' : 'banco', a.x, a.y, a.giro + (lado > 0 ? Math.PI : 0), 0.85])
      }
    }
    if (moderna && d.rua.classe === 'avenida') {
      const s = d.total * (0.3 + q(1, 60) * 0.4)
      if (livre(s, 5)) {
        // Só o abrigo: um ônibus parado aqui seria atravessado pelos carros da faixa de fora.
        const p = anda.em(s, c.pista + 0.75)
        soltos.push(['pontoDeOnibus', p.x, p.y, p.giro + Math.PI, 0.9])
      }
    }
  }
  return { faixas, zebras, postes, soltos, arvores }
}

/** Distância (sem sinal) de um ponto à linha de uma via. */
export function longeDaVia(via, x, y) {
  const l = linhaDaVia(via)
  let menor = Infinity
  for (let i = 1; i < l.length; i += 1) menor = Math.min(menor, distanciaAoTrecho(x, y, l[i - 1][0], l[i - 1][1], l[i][0], l[i][1]))
  return menor
}
