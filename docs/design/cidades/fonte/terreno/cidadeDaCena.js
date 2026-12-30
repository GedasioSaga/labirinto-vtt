/**
 * O QUE ESTÁ DE PÉ numa cena, na forma que o campo da cidade pede. Sai só do que a cena tem: na vista da jogadora a duna
 * se afasta do que ela já viu, e o resto continua debaixo da névoa.
 */
import { aguaEm } from '../agua.js'
import { ABISMO, ROCHA, SERRA, lerAndar, liquidoEm } from '../altas/andares.js'
import { cantosDoRetangulo, comprimento } from '../contas.js'
import { bordaDoTerreno } from './escolhasDoTerreno.js'

/** Quanto de margem, em quadrados, a água tira das dunas. */
const MARGEM = 2.5
/** Os oásis, as poças e as crateras têm o chão deles. */
const COM_CHAO = new Set(['oasis', 'poca', 'cratera'])

export function cidadeDaCena(cena) {
  const roda = ({ x, y }, r) => [[[x, y], [x, y]], r]
  return {
    linhas: [
      ...cena.ruas.map((r) => [r.linha, r.largura / 2]), ...(cena.obras || []).map((o) => [o.linha, o.largura / 2]),
      ...cena.muralhas.flatMap((m) => [...m.linhas.map((l) => [l, m.largura / 2]), ...m.torres.map((t) => roda(t, t.raio)), ...m.portoes.map((p) => roda(p, p.vao / 2))]),
    ],
    soltos: cena.enfeites.filter((e) => COM_CHAO.has(e.tipo)).map((e) => roda(e, e.raio)),
    contornos: [...cena.telhados.map((t) => t.cantos), ...cena.pracas, ...[...(cena.corpos || []), ...(cena.pisos || [])].map((c) => cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d))],
    mais: cena.agua ? (x, y) => aguaEm(cena.agua.campo, x, y) > -MARGEM : cena.relevo ? naEncosta(cena.relevo.campo) : null,
  }
}
/** Penhasco, serra, abismo e rio: a duna fica no chão plano de cada andar. */
const naEncosta = (campo) => (x, y) => {
  const { nivel, sobe, acima, desce } = lerAndar(campo, x, y)
  return nivel === ABISMO || nivel >= SERRA || (acima > ROCHA ? false : sobe < 4) || desce < 2 || liquidoEm(campo, x, y) > -MARGEM
}

/** O mesmo, das cidades de hoje: os bairros vêm na malha do chão, um número por quadrado. */
/** O rio que sai do mapa segue reto pela paisagem: a água não pode acabar na areia. */
export function ateOHorizonte(linha, mapa) {
  const longe = bordaDoTerreno(mapa) + 40
  const ponta = (p, antes) => {
    const [x, y] = p
    if (Math.min(x, y, mapa.largura - x, mapa.altura - y) > 1) return []
    const l = comprimento(x - antes[0], y - antes[1]) || 1
    return [[x + ((x - antes[0]) / l) * longe, y + ((y - antes[1]) / l) * longe]]
  }
  const passo = Math.min(6, linha.length - 1)
  return [...ponta(linha[0], linha[passo]), ...linha, ...ponta(linha.at(-1), linha.at(-1 - passo))]
}

export function cidadeDeHojeNaCena(cena) {
  const { L, A, m } = cena.chao
  return {
    encheOMapa: true,
    linhas: [
      ...cena.ruas.map((r) => [r.linha, r.largura / 2]), ...cena.aguas.filter((a) => !a.lago).map((a) => [a.linha, a.largura / 2 + MARGEM]),
      ...cena.muros.map(([a, b, c, d]) => [[[a, b], [c, d]], 1.4]), ...cena.trechos.map(([a, b, c, d, , , , largura]) => [[[a, b], [c, d]], largura / 2]),
    ],
    soltos: cena.enfeites.filter((e) => COM_CHAO.has(e.tipo)).map((e) => [[[e.x, e.y], [e.x, e.y]], e.raio]),
    mais: (x, y) => x < L && y < A && (m[Math.floor(y) * L + Math.floor(x)] & 15) !== 0,
  }
}
