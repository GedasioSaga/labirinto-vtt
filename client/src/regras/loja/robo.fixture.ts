import type { GestoDela } from './agir'
import { chance, entre, escolher, limitar, sorteio } from './sorteio'
import type { MesaDela, NegocioParaEla, VitrineParaEla } from './vista'

/** O robô que compra como gente: lê só o que a tela mostra, demora para reagir e erra a mão. Semente fixa: a mesma visita sempre. */

/** Reação de gente, em ms, antes de qualquer gesto. */
const ATRASO = 250
export type PerfilDoRobo = 'calmo' | 'insulta' | 'forca'
interface Decisao {
  gesto: GestoDela
  /** Quanto a mão leva para fazer, em ms. */
  mao: number
}

export function criarRobo(perfil: PerfilDoRobo, semente: number): (vitrine: VitrineParaEla, mesa: MesaDela) => { gesto: GestoDela; demora: number } | null {
  const r = sorteio(semente)
  let disse = false
  let blefou = false
  let ofertas = 0
  let insistencia: number | null = null
  let olhou: string | null = null
  /** Reage, lê o bilhete (umas quatro palavras por segundo) e mexe a mão. */
  const demora = (mao: number): number => Math.round(ATRASO + entre(r, 80, 420) + entre(r, 900, 1900) + mao)

  function naPechincha(n: NegocioParaEla, v: VitrineParaEla, bolsa: number): Decisao {
    const compra = n.lado === 'compra'
    const oferta = (x: number): GestoDela => ({ t: 'oferecer', valor: limitar(Math.round(x), 1, compra ? bolsa : 99_999) })
    if (perfil === 'insulta') return { gesto: oferta(n.etiqueta * (compra ? entre(r, 0.25, 0.5) : entre(r, 1.7, 2.4))), mao: 500 }
    if (perfil === 'forca') {
      insistencia ??= n.etiqueta * (compra ? entre(r, 0.72, 0.8) : entre(r, 1.24, 1.3))
      return { gesto: oferta(insistencia), mao: 300 }
    }
    if (n.ultima) return { gesto: { t: 'aceitar' }, mao: 200 }
    if (!disse && v.tem.includes('conversa') && chance(r, 0.8)) {
      disse = true
      // Usa o que achou; sem nada na mão, elogia. De vez em quando erra e inventa.
      const fala = n.defeito !== null && chance(r, 0.8) ? 'defeito' : n.quantas > 1 ? 'lote' : chance(r, 0.08) ? 'defeito' : 'elogio'
      return { gesto: { t: 'dizer', fala }, mao: 250 }
    }
    if (ofertas >= 1 && !blefou && chance(r, 0.15)) {
      blefou = true
      return { gesto: { t: 'dizer', fala: 'blefe' }, mao: 250 }
    }
    const antes = n.oferta ?? n.etiqueta * (compra ? entre(r, 0.76, 0.86) : entre(r, 1.14, 1.24))
    const falta = compra ? n.pedido - antes : antes - n.pedido
    if (n.oferta !== null && Math.abs(falta) <= Math.max(1, n.etiqueta * 0.035)) return { gesto: { t: 'aceitar' }, mao: 200 }
    ofertas++
    const sobe = n.oferta === null ? 0 : falta * entre(r, 0.3, 0.55)
    return { gesto: oferta((compra ? antes + sobe : antes - sobe) * (1 + entre(r, -0.03, 0.03))), mao: entre(r, 350, 1100) }
  }

  function decidir(v: VitrineParaEla, mesa: MesaDela): Decisao | null {
    const n = mesa.negocio
    if (n !== null && n.fim === null) return n.pensando ? null : naPechincha(n, v, mesa.bolsa)
    if (n !== null) return { gesto: { t: 'largar' }, mao: 100 }
    if (mesa.pagando) return null
    if (mesa.leva.length === 0 && mesa.entrega.length === 0) {
      disse = false
      blefou = false
      ofertas = 0
      insistencia = null
      const cabe = v.itens.filter((m) => m.resta > 0 && m.preco !== null && m.preco > 4 && m.preco <= mesa.bolsa && !mesa.barrado.includes(m.id) && !mesa.conversado.includes(m.id) && !mesa.com.some((c) => c.m === m.id))
      if (cabe.length === 0) return null
      const alvo = cabe.find((m) => m.id === olhou) ?? escolher(r, cabe)
      if (olhou === null) {
        olhou = alvo.id
        return { gesto: { t: 'olhar', m: alvo.id }, mao: 900 }
      }
      olhou = null
      return { gesto: { t: 'por', m: alvo.id }, mao: 500 }
    }
    if (mesa.fila !== null && !mesa.fila.minhaVez) return null
    if (v.tem.includes('pechincha') && mesa.acordo === null && mesa.leva.some((l) => !mesa.conversado.includes(l.id))) return { gesto: { t: 'pechinchar' }, mao: 200 }
    return mesa.conta.saldo <= mesa.bolsa ? { gesto: { t: 'pagar', saldo: mesa.conta.saldo }, mao: 300 } : { gesto: { t: 'tirar', m: mesa.leva[0].id }, mao: 300 }
  }

  return (vitrine, mesa) => {
    const decisao = decidir(vitrine, mesa)
    return decisao === null ? null : { gesto: decisao.gesto, demora: demora(decisao.mao) }
  }
}
