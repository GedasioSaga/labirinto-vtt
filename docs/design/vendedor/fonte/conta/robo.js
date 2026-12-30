// Os robôs que jogam como gente: leem só o recorte (o que a tela mostra), demoram para reagir e erram a mão. Servem aos testes, à medida de
// quadros e ao botão que dá vida à loja na tela do mestre.
import { sorteio, entre, escolher, chance, limitar } from './sorteio.js'

/** Reação de gente, em ms, antes de qualquer gesto. */
export const ATRASO = 250

export function criarRobo({ quem, perfil = 'calmo', semente = 1 }) {
  const r = sorteio(semente)
  const passo = { disse: false, ofertas: 0 }
  const tremida = (v) => v * (1 + entre(r, -0.03, 0.03))
  /** Quanto tempo a pessoa leva: reage, lê a frase dele (umas quatro palavras por segundo) e mexe a mão. */
  const demora = (mao) => Math.round(ATRASO + entre(r, 80, 420) + entre(r, 900, 1900) + mao)

  function daPechincha(v) {
    const n = v.negocio
    const inteiroSeguro = (x) => limitar(Math.round(x), 1, n.lado === 'compra' ? v.eu.bolsa : 99999)
    const compra = n.lado === 'compra'
    if (perfil === 'insulta') return { t: 'oferecer', valor: inteiroSeguro(n.etiqueta * (compra ? entre(r, 0.25, 0.5) : entre(r, 1.7, 2.4))), mao: 500 }
    if (perfil === 'forca') {
      passo.oferta ??= n.etiqueta * (compra ? entre(r, 0.72, 0.8) : entre(r, 1.24, 1.3))
      return { t: 'oferecer', valor: inteiroSeguro(passo.oferta), mao: 300 }
    }
    if (n.ultima) return { t: 'aceitarPedido', mao: 200 }
    if (!passo.disse && v.tem.conversa && chance(r, 0.8)) {
      passo.disse = true
      // Usa o que achou; sem nada na mão, elogia. De vez em quando erra e inventa.
      const fala = n.defeito && chance(r, 0.8) ? 'defeito' : n.quantas > 1 ? 'lote' : chance(r, 0.08) ? 'defeito' : 'elogio'
      return { t: 'dizer', fala, mao: 250 }
    }
    if (passo.ofertas >= 1 && !passo.blefou && chance(r, 0.15)) { passo.blefou = true; return { t: 'dizer', fala: 'blefe', mao: 250 } }
    const antes = n.oferta ?? n.etiqueta * (compra ? entre(r, 0.76, 0.86) : entre(r, 1.14, 1.24))
    const falta = compra ? n.pedido - antes : antes - n.pedido
    if (n.oferta !== null && Math.abs(falta) <= Math.max(1, n.etiqueta * 0.035)) return { t: 'aceitarPedido', mao: 200 }
    passo.ofertas++
    const sobe = n.oferta === null ? 0 : falta * entre(r, 0.3, 0.55)
    return { t: 'oferecer', valor: inteiroSeguro(tremida(compra ? antes + sobe : antes - sobe)), mao: entre(r, 350, 1100) }
  }

  /** O próximo gesto, ou `null` = nada a fazer agora. */
  function proximo(v) {
    const acao = decidir(v)
    if (acao === null) return null
    const { mao = 300, ...resto } = acao
    return { acao: { ...resto, quem }, demora: demora(mao) }
  }

  function decidir(v) {
    const n = v.negocio
    if (n && n.fim === null) return n.pensando ? null : daPechincha(v)
    if (n) return { t: 'largarPechincha', mao: 100 }
    if (v.leilao && v.leilao.fim === null) {
      if (!v.leilao.posso || v.leilao.meu || v.leilao.minimo > Math.min(v.eu.bolsa, passo.teto ??= v.eu.bolsa * entre(r, 0.4, 0.9)) || !chance(r, 0.6)) return null
      return { t: 'lance', valor: v.leilao.minimo, mao: 400 }
    }
    if (v.bandeja.leva.length === 0 && v.bandeja.entrega.length === 0) {
      passo.disse = false; passo.ofertas = 0; passo.oferta = undefined; passo.blefou = false
      const cabe = v.prateleira.filter((m) => !m.acabou && !m.barrado && !m.conversado && m.minha === 0 && m.preco > 4 && m.preco <= v.eu.bolsa)
      if (cabe.length === 0) return null
      const alvo = escolher(r, cabe)
      if (!passo.olhou) { passo.olhou = true; return { t: 'olhar', m: alvo.id, perto: true, mao: 900 } }
      passo.olhou = false
      const visto = v.prateleira.find((m) => m.vista && m.minha === 0 && cabe.includes(m)) ?? alvo
      return { t: 'porNaBandeja', m: visto.id, mao: 500 }
    }
    if (v.fila && !v.fila.minhaVez) return null
    if (v.tem.pechincha && v.acordo === null && v.bandeja.leva.some((l) => !v.prateleira.find((m) => m.id === l.m).conversado)) return { t: 'abrirPechincha', mao: 200 }
    return v.conta.saldo <= v.eu.bolsa ? { t: 'fechar', mao: 300 } : { t: 'tirarDaBandeja', m: v.bandeja.leva[0].m, mao: 300 }
  }

  return { quem, proximo }
}
