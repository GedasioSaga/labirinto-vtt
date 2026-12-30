/**
 * O que vive no alto e no fundo: os pinheiros da encosta, o pasto cercado com ovelhas e feno, as pedras no pé do penhasco;
 * na caverna, estalagmites, cristais, cogumelos e o trilho da mina. Cada coisa nasce do lugar dela, com semente.
 */
import { FORA, LIVRE, comprimento, curto, mistura, naMalha, pontoMaisPerto, sorte, varrerLinha } from '../contas.js'
import { TAMANHO_DO_MARCO } from '../cidade.js'
import { linhaDaRua, partesDaRua } from '../ruas.js'
import { ABISMO, ROCHA, SERRA, andaresDoEstado, larguraDaFace, lerAndar, liquidoEm, quedaEntre } from './andares.js'

const PINHEIROS = 4
/** Diâmetro pintado de cada peça, em quadrados. */
const DIAMETRO_DO_PINHEIRO = 3.2

/** Na malha dos quintais, o que não é chão de andar (face, beira, serra, abismo, rio) não recebe nada. */
export function marcarOAlto(estado, M, proibido) {
  const campo = andaresDoEstado(estado)
  for (let q = 0; q < M.m.length; q += 1) {
    if (M.m[q] !== LIVRE && M.m[q] !== FORA) continue
    const [x, y] = [((q % M.L) + 0.5) / 2, (Math.floor(q / M.L) + 0.5) / 2]
    const { nivel, sobe, acima, desce } = lerAndar(campo, x, y)
    const face = acima > ROCHA ? 0 : larguraDaFace(quedaEntre(campo, acima, nivel))
    if (nivel === ABISMO || nivel >= SERRA || sobe < face + 0.35 || desce < 0.9 || liquidoEm(campo, x, y) > -0.7) M.m[q] = proibido
  }
  const reservar = (q) => { if (M.m[q] === LIVRE || M.m[q] === FORA) M.m[q] = proibido }
  for (const r of estado.ruas) {
    const { lances, pontes } = partesDaRua(estado, r)
    for (const l of [...lances, ...pontes]) varrerLinha(M, l.linha, l.largura / 2 + 1, reservar)
  }
}

export function vidaDoAlto(estado, f) {
  if (estado.relevo.feitio === 'caverna') vidaDaCaverna(estado, f)
  else vidaDaEncosta(estado, f)
}

function vidaDaEncosta(estado, { M, enfeites, por, cabeCirculo, cabeRetangulo, reservar, reservarCirculo }) {
  const campo = andaresDoEstado(estado)
  const s = estado.semente
  if (!estado.terreno) pastos()
  const passo = 2.3
  for (let j = 0; j * passo < estado.altura; j += 1) {
    for (let i = 0; i * passo < estado.largura; i += 1) {
      const h = sorte(191, i, j, s)
      const x = (i + 0.5 + (sorte(192, i, j) - 0.5) * 0.95) * passo
      const y = (j + 0.5 + (sorte(193, i, j) - 0.5) * 0.95) * passo
      const onde = naMalha(M, x, y)
      if (onde !== LIVRE && onde !== FORA) continue
      const { sobe, desce, acima, abaixo } = lerAndar(campo, x, y)
      const face = acima > ROCHA ? 0 : larguraDaFace(quedaEntre(campo, acima, lerAndar(campo, x, y).nivel))
      // No pé do penhasco, as pedras que caíram dele.
      if (acima <= ROCHA && sobe < face + 2 && h < 0.3) {
        por(`pedra${Math.floor(sorte(194, i, j) * 3)}`, x, y, (sorte(195, i, j) - 0.5) * 1.4, mistura(0.45, 1.05, sorte(196, i, j) ** 1.6))
        continue
      }
      // No deserto o campo é do terreno: aqui só o que a cidade planta.
      if (estado.terreno && onde === FORA) continue
      // O bosque vem em manchas; junto da beira do andar há sempre alguns de guarda.
      const mancha = sorte(197, Math.floor(x / 17 + sorte(198, Math.floor(y / 11)) * 0.7), Math.floor(y / 17), s)
      const naBeira = abaixo <= ROCHA && desce < 3.4
      const vontade = onde === LIVRE ? 0.3 : naBeira ? 0.42 : mancha > 0.5 ? 0.72 : 0.09
      if (h > vontade) continue
      const t = h / vontade
      const raio = mistura(1.1, 2.35, t ** 1.5)
      const cabe = [raio, 1.4, 1.05, 0.8].find((r) => r <= raio && cabeCirculo(x, y, r * 0.72))
      if (!cabe) continue
      por(`pinheiro${Math.floor(sorte(199, i, j) * PINHEIROS)}`, x, y, 0, curto((cabe * 2) / DIAMETRO_DO_PINHEIRO))
      reservarCirculo(x, y, cabe * 0.42)
    }
  }

  /** O pasto: um cercado de pedra solta no campo, com ovelhas e montes de feno. */
  function pastos() {
    const passoDoPasto = 26
    for (let j = 0; j * passoDoPasto < estado.altura; j += 1) {
      for (let i = 0; i * passoDoPasto < estado.largura; i += 1) {
        const q = (k) => sorte(201, i, j, k, s)
        if (q(0) < 0.34) continue
        const x = (i + 0.5 + (q(1) - 0.5) * 0.4) * passoDoPasto
        const y = (j + 0.5 + (q(2) - 0.5) * 0.4) * passoDoPasto
        if (naMalha(M, x, y) !== FORA) continue
        let [perto, giro] = [48, q(3) * 3]
        for (const r of estado.ruas) {
          if (r.beco) continue
          const p = pontoMaisPerto(linhaDaRua(r), x, y)
          if (p.d < perto) [perto, giro] = [p.d, Math.atan2(p.y - y, p.x - x)]
        }
        if (perto === 48) continue
        for (const t of [1, 0.78, 0.58]) {
          const [w, d] = [mistura(13, 19, q(4)) * t, mistura(10, 14, q(5)) * t]
          if (!cabeRetangulo(x, y, giro, w + 1, d + 1)) continue
          const [co, si] = [Math.cos(giro), Math.sin(giro)]
          const em = (u, v) => [curto(x + u * co - v * si), curto(y + u * si + v * co)]
          const torto = (k) => (q(20 + k) - 0.5) * 1.8
          const P = [em(-w / 2 + torto(0), -d / 2 + torto(1)), em(w / 2 + torto(2), -d / 2 + torto(3)), em(w / 2 + torto(4), d / 2 + torto(5)), em(-w / 2 + torto(6), d / 2 + torto(7))]
          P.forEach((a, k) => {
            const b = P[(k + 1) % 4]
            // A porteira fica do lado da rua.
            const [corta, volta] = k === 1 ? [0.4, 0.62] : [1, 1]
            const no = (v) => [curto(mistura(a[0], b[0], v)), curto(mistura(a[1], b[1], v))]
            for (const [u0, u1] of [[0, corta], [volta, 1]]) if (u1 - u0 > 0.02) enfeites.push({ tipo: 'mureta', x: no((u0 + u1) / 2)[0], y: no((u0 + u1) / 2)[1], a: no(u0), b: no(u1), sebe: false })
          })
          const quantas = 3 + Math.floor(q(6) * 5)
          for (let k = 0; k < quantas; k += 1) por(`ovelha${Math.floor(q(30 + k) * 4) * 90}`, ...em((q(40 + k) - 0.5) * (w - 3), (q(50 + k) - 0.5) * (d - 3)), (q(60 + k) - 0.5) * 0.9, mistura(0.85, 1.1, q(70 + k)))
          if (q(7) < 0.7) por('feno', ...em(-w / 2 + 2, -d / 2 + 2.2), 0, mistura(0.8, 1.1, q(8)))
          reservar(P)
          break
        }
      }
    }
  }
}

function vidaDaCaverna(estado, { M, por, cabeCirculo, reservarCirculo }) {
  const campo = andaresDoEstado(estado)
  const s = estado.semente
  const marcos = estado.marcos || []
  const passo = 2.1
  const naParede = []
  let cristais = 0
  for (let j = 0; j * passo < estado.altura; j += 1) {
    for (let i = 0; i * passo < estado.largura; i += 1) {
      const h = sorte(211, i, j, s)
      const x = (i + 0.5 + (sorte(212, i, j) - 0.5) * 0.95) * passo
      const y = (j + 0.5 + (sorte(213, i, j) - 0.5) * 0.95) * passo
      const onde = naMalha(M, x, y)
      if (onde !== LIVRE && onde !== FORA) continue
      if (marcos.some((m) => comprimento(m.x - x, m.y - y) < TAMANHO_DO_MARCO[m.tipo] + 1.5)) continue
      const { nivel, sobe, acima, desce, abaixo } = lerAndar(campo, x, y)
      const daParede = acima <= ROCHA ? sobe - larguraDaFace(quedaEntre(campo, acima, nivel)) : 99
      const daAgua = liquidoEm(campo, x, y)
      // Cada canto tem o seu dono: cristal numa curva, cogumelo noutra, nunca tudo misturado.
      const reino = sorte(214, Math.floor(x / 11 + sorte(215, Math.floor(y / 7)) * 0.8), Math.floor(y / 11), s)
      const longeDaCidade = onde === FORA ? 1 : 0.5
      let peca = null
      let tam = mistura(0.6, 1.1, sorte(216, i, j))
      if (daParede < 2.6) {
        if (h < 0.34 * longeDaCidade) peca = reino < 0.36 ? `cristal${Math.floor(sorte(217, i, j) * 3)}` : reino < 0.62 ? `cogumelo${Math.floor(sorte(217, i, j) * 3)}` : `estalagmite${Math.floor(sorte(217, i, j) * 3)}`
        else if (h < 0.6 * longeDaCidade) peca = `pedraDaGruta${Math.floor(sorte(217, i, j) * 3)}`
        else naParede.push([x, y, h])
      } else if (daAgua > -3.4 && h < 0.3) {
        peca = reino < 0.55 && estado.fundo !== 'lava' ? `cogumelo${Math.floor(sorte(217, i, j) * 3)}` : `pedraDaGruta${Math.floor(sorte(217, i, j) * 3)}`
        tam *= 0.8
      } else if (abaixo === ABISMO && desce < 3 && h < 0.2) peca = `estalagmite${Math.floor(sorte(217, i, j) * 3)}`
      else if (h < (onde === FORA ? 0.075 : 0.02)) peca = reino < 0.3 ? `cogumelo${Math.floor(sorte(217, i, j) * 3)}` : `estalagmite${Math.floor(sorte(217, i, j) * 3)}`
      if (!peca) continue
      const raio = (/cristal|estalagmite/.test(peca) ? 1.05 : 0.9) * tam
      if (!cabeCirculo(x, y, raio)) continue
      if (peca.startsWith('cristal')) cristais += 1
      por(peca, x, y, (sorte(218, i, j) - 0.5) * 0.8, tam)
      reservarCirculo(x, y, raio * 0.8)
    }
  }
  // Caverna que não ganhou cristal no sorteio ganha um veio: seis juntos num canto da parede.
  if (cristais || !naParede.length) return
  const [cx, cy] = naParede[Math.floor(sorte(219, s) * naParede.length)]
  let faltam = 6
  for (const [x, y, h] of naParede.sort((a, b) => comprimento(a[0] - cx, a[1] - cy) - comprimento(b[0] - cx, b[1] - cy))) {
    const tam = mistura(0.55, 1.05, h)
    if (!faltam) break
    if (!cabeCirculo(x, y, tam)) continue
    por(`cristal${Math.floor(sorte(217, s) * 3)}`, x, y, (h - 0.5) * 0.8, tam)
    reservarCirculo(x, y, tam * 0.8)
    faltam -= 1
  }
}
