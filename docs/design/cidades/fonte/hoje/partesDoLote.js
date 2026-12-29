/**
 * AS PARTES DE UM LOTE: a caderneta onde cada espécie anota o que tem (corpos, pisos, peças, árvores e cercas) e o que se
 * repete em muitas delas, como a caixa-d'água e o ar-condicionado em cima da laje. Medidas em quadrados, no lugar do lote.
 */

/** Um andar, em quadrados de sombra: o prédio de 20 andares joga 7 quadrados. */
export const ANDAR = 0.34

export const varios = (n, f) => { for (let k = 0; k < n; k += 1) f(k) }

export function caderneta(w, d) {
  const L = {
    w, d, corpos: [], pisos: [], pecas: [], arvores: [], cercas: [],
    /** `f`: 0 retângulo, 1 roda, 2 hexágono. `z0` e `z1`: de onde sobe e até onde, em quadrados de sombra. */
    corpo(x, y, cw, cd, z0, z1, topo, tom, resto) { L.corpos.push({ f: 0, x, y, w: cw, d: cd, giro: 0, z0, z1, topo, tom, ...resto }) },
    telhado(x, y, cw, cd, z, telha, aguas, atraves) { L.corpos.push({ f: 0, x, y, w: cw, d: cd, giro: 0, z0: 0, z1: z, topo: 'telha', telha, pintura: aguas + (atraves ? 3 : 0), habitado: true }) },
    piso(x, y, pw, pd, chao, resto) { L.pisos.push({ x, y, w: pw, d: pd, chao, ...resto }) },
    peca(nome, x, y, giro = 0, tam = 1, z = 0) { L.pecas.push({ nome, x, y, giro, tam, z }) },
    arvore(x, y, r) { L.arvores.push({ x, y, r }) },
    cerca(p, tipo) { L.cercas.push({ p, tipo }) },
  }
  return L
}

/** O que há em cima da laje. `de` afasta os sorteios de duas lajes do mesmo lote; `quanto` limita as coisas numa laje pequena. */
export function coberturaDaLaje(L, x, y, w, d, z, s, de, quanto = 3) {
  const q = (k) => s(100 + de + k)
  const que = Math.floor(q(0) * 6)
  const [mw, md] = [w / 2 - 0.55, d / 2 - 0.55]
  if (mw < 0.7 || md < 0.6) return
  const ar = (ax, ay) => L.corpo(x + ax, y + ay, 1.15, 0.85, z, z + 0.26, 'ar', [176, 176, 172])
  if (que === 1 && w > 8 && d > 8 && quanto > 2) {
    L.corpo(x, y, 6.4, 6.4, z, z + 0.3, 'heliponto', [150, 148, 143], { f: 1 })
    ar(-mw + 0.7, md - 0.6)
    return
  }
  if (que === 2 && w > 4 && d > 4) {
    // Jardim de cobertura: grama, deque e três copas.
    L.corpo(x + w * 0.1, y, w * 0.62, d * 0.62, z, z + 0.12, 'jardim', [118, 142, 88])
    L.arvores.push({ x: x + w * 0.24, y: y - d * 0.16, r: 0.62, z }, { x: x + w * 0.02, y: y + d * 0.16, r: 0.5, z })
    L.corpo(x - mw + 0.8, y - md + 0.7, 1.5, 1.3, z, z + 0.6, 'laje', [170, 164, 152])
    return
  }
  if (que === 3 && w > 4) {
    const n = Math.max(1, Math.min(quanto + 1, Math.floor((d - 1.6) / 1.5)))
    for (let k = 0; k < n; k += 1) L.corpo(x + w * 0.1, y - ((n - 1) / 2) * 1.5 + k * 1.5, Math.min(w * 0.6, 6), 1.05, z, z + 0.2, 'solar', [62, 80, 104])
    ar(-mw + 0.65, -md + 0.5)
    return
  }
  if (que === 4 && w > 5 && d > 4) L.corpo(x - w * 0.08, y + d * 0.06, w * 0.36, d * 0.36, z, z + 0.22, 'vidro', [128, 154, 160], { habitado: true })
  // Casa de máquinas, caixas-d'água e os aparelhos de ar em fila.
  const [cx, cy] = [(q(1) - 0.5) * mw * 0.7, -md * 0.55]
  if (quanto > 1 && w > 4.4 && d > 4) {
    L.corpo(x + cx, y + cy, 2.2, 1.6, z, z + 0.75, 'laje', [172, 166, 154])
    const lado = cx > 0 ? -1 : 1
    varios(q(2) < 0.6 ? 2 : 1, (k) => L.corpo(x + cx + lado * (2 + k * 1.35), y + cy - 0.05, 1.2, 1.2, z, z + 0.62, 'tanque', q(3) < 0.5 ? [116, 138, 160] : [186, 178, 160], { f: 1 }))
  }
  const fila = Math.min(quanto + 1, Math.floor((mw * 2) / 1.6))
  const ay = md * (0.35 + q(4) * 0.45)
  varios(fila, (k) => { if (q(5 + k) < 0.75) ar(-mw + 0.75 + k * 1.55, ay) })
}
