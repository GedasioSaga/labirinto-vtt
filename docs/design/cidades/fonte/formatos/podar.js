/** A PODA: a casa que a quina de duas ruas espremeu (encosta numa delas, ou ficou com a porta longe) sai no fim da obra. */
import { X, Y, cantosDaCasa, linhaDaRua, meioDaFrente, tracosDaMuralha } from '../cidade.js'
import { Blocos, caixaDosPontos, distanciaAoTrecho, distanciaDoRetangulo } from '../contas.js'

/** Mais longe que isto a porta já não dá para a rua. */
const PASSEIO = 1
/** Da casa até onde a rua dela pode estar. */
const ALCANCE = 9

export function podar(estado) {
  const trechos = new Blocos(16)
  const guardar = (linha, r, muro) => { for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], r), { a: linha[i - 1], b: linha[i], r, muro }) }
  for (const rua of estado.ruas) guardar(linhaDaRua(rua), rua.largura / 2, false)
  for (const m of estado.muralhas) for (const linha of tracosDaMuralha(estado, m)) guardar(linha, m.largura / 2, true)
  const casas = estado.casas.filter((casa) => {
    const perto = trechos.perto([casa[X] - ALCANCE, casa[Y] - ALCANCE, casa[X] + ALCANCE, casa[Y] + ALCANCE])
    const cantos = cantosDaCasa(casa)
    const [x, y] = meioDaFrente(estado, casa)
    return perto.some((t) => !t.muro && distanciaAoTrecho(x, y, ...t.a, ...t.b) - t.r <= PASSEIO) && !perto.some((t) => distanciaDoRetangulo(cantos, t.a, t.b) < t.r)
  })
  return casas.length === estado.casas.length ? estado : { ...estado, casas }
}
