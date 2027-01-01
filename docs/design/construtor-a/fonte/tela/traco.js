/**
 * O QUE CADA TRAÇO VIRA: a mesma forma (à mão, reta, círculo, pincel…) é rua, bairro, água, árvore, gente ou borracha,
 * conforme a gaveta. Cada função devolve se o gesto valeu.
 */
import { comprimento } from '../../../cidades/fonte/contas.js'
import * as g from '../gestos.js'
import * as t from '../terreno.js'
import { apagarNaMancha, encherPedaco, fazerArea, formaAMao, formaDoPincel, porBairro, puxarRua, puxarRuas, somarForma } from '../bairro.js'
import { pincelDeGente } from '../gente.js'
import { circulo } from '../indice.js'
import { ZONAS, tipoDeRua } from '../catalogo.js'
import { DE_LINHA } from './app.js'

/** Em quantos pontos de puxar a roda se desenha: o bairro é curvo, então bastam poucos. */
const [PONTOS_DA_RODA, PONTOS_DO_BAIRRO] = [16, 8]
const NAO_FECHA = 'As ruas não fecham este quarteirão. Use outra forma.'

export function criarTraco(app) {
  const { c } = app

  function raioDoPincel() {
    const { cat, op } = app
    return cat === 'agua' ? op.agua.raio[op.agua.peca] || 6 : op[cat].raio
  }

  /** O contorno, a linha ou a roda que o traço desenhou. */
  function contornoDe(qual, pontos, lados = PONTOS_DA_RODA) {
    const [a] = pontos
    const b = pontos[pontos.length - 1]
    if (qual === 'retangulo') return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]
    if (qual === 'circulo') return circulo(a[0], a[1], Math.max(1, comprimento(b[0] - a[0], b[1] - a[1])), lados)
    return pontos
  }
  function manchaDe(qual, pontos) {
    if (qual === 'pincel') return { ...g.manchaDoTraco(pontos, raioDoPincel()), linha: pontos, raio: raioDoPincel() }
    if (qual === 'quarteirao') return g.manchaDoQuarteirao(c, ...pontos[0])
    const p = contornoDe(qual, pontos)
    return p.length > 2 ? { ...g.manchaDoContorno(p), contorno: p } : null
  }

  function concluir(qual, pontos) {
    if (app.cat === 'ruas') return fazerRua(qual, pontos)
    if (app.cat === 'agua') return fazerAgua(qual, pontos)
    const m = manchaDe(qual, pontos)
    if (!m) {
      app.dizer(qual === 'quarteirao' ? 'Aqui é rua ou água. Clique dentro de um quarteirão.' : 'Ficou pequeno demais. Faça uma forma maior.', 'ruim')
      return false
    }
    return { zonas: () => fazerBairro(m, qual, pontos), verde: () => fazerVerde(m), gente: () => fazerGente(m), apagar: () => apagarNo(m) }[app.cat]()
  }

  function fazerRua(qual, pontos) {
    const o = app.op.ruas
    const jeito = { tipo: o.tipo, largura: o.largura || tipoDeRua(o.tipo).largura, reta: qual === 'reta' || qual === 'grade', mao: qual === 'mao', travessia: o.travessia, nascem: o.nascem ? app.jeito(o.nascem) : null, lados: o.lados }
    const [a] = pontos
    const b = pontos[pontos.length - 1]
    if (qual === 'grade') return app.agir(puxarRuas(c, g.linhasDaGrade(a, b, o.quarteirao), jeito))
    return app.agir(puxarRua(c, qual === 'circulo' ? g.anelDaRua(a, comprimento(b[0] - a[0], b[1] - a[1])) : pontos, jeito), 'ruas')
  }

  // -------------------------------------------------------------- bairro

  function fazerBairro(m, qual, pontos) {
    const o = app.op.zonas
    if (o.modo === 'aumentar' || o.modo === 'diminuir') return app.agirNoBairro(somarForma(c, o.zona, m, o.modo === 'aumentar'), o.zona)
    if (o.modo === 'refazer') {
      if (!app.agir(g.refazerPedaco(c, m))) return false
      app.dizer('Refeito com outra semente. O que você mexeu à mão ficou.')
      app.pressa = m.caixa
      return true
    }
    if (o.modo === 'tirar') return esvaziar(m)
    if (ZONAS[o.tipo].chao) return fazerChao(m)
    if (o.modo === 'pintar' || qual === 'quarteirao') return pintar(m)
    const contorno = m.linha ? formaDoPincel(m.linha, m.raio) : qual === 'laco' ? formaAMao(m.contorno) : contornoDe(qual, pontos, PONTOS_DO_BAIRRO)
    const r = porBairro(c, contorno, { ...app.jeito(o.tipo), tracado: o.tracado, torto: o.torto, curva: qual === 'circulo' || (qual !== 'retangulo' && o.curva) })
    if (!app.agirNoBairro(r)) return false
    app.selecionar([{ tabela: 'zonas', id: r.valor }])
    app.mudou('fezBairro')
    return true
  }
  /** Praça e plantação ocupam o chão desenhado. */
  function fazerChao(m) {
    if (m.aberto) return naoFecha()
    return app.agir(fazerArea(c, app.op.zonas.tipo, m.quarteirao ? { quarteirao: m.quarteirao } : m.linha ? { linha: m.linha, raio: m.raio } : { contorno: m.contorno }, {}), 'areas')
  }
  function naoFecha() {
    app.dizer(NAO_FECHA, 'ruim')
    return false
  }
  /** Só a beira das ruas que já existem: um pedaço de rua ou um quarteirão vira outra coisa. */
  function pintar(m) {
    const { tipo } = app.op.zonas
    if (m.aberto) return naoFecha()
    const r = encherPedaco(c, m, app.jeito(tipo))
    if (!app.agir(r)) return false
    app.pressa = m.caixa
    if (r.valor && !ZONAS[tipo].vazia) app.selecionar([{ tabela: 'zonas', id: r.valor }])
    if (r.mudou.some((v) => v.tabela === 'casas' && v.antes)) app.mudou('trocouZona')
    return true
  }
  /** A borracha tira o que houver embaixo: lote de bairro, praça ou plantação. */
  function esvaziar(m) {
    const r = g.apagarZona(c, m)
    const s = m.linha ? t.comerArea(c, m.linha, m.raio) : { ok: false }
    return app.agir(r.ok ? r : s.ok ? s : r)
  }

  // -------------------------------------------------------------- água, verde, gente, borracha

  function fazerAgua(qual, pontos) {
    const o = app.op.agua
    const { peca, beira } = o
    const contorno = qual === 'pincel' ? null : contornoDe(qual, pontos)
    if (peca === 'rio') return app.agir(t.porAgua(c, 'rio', pontos, { raio: o.raio.rio, beira, mao: qual === 'mao' }), 'aguas')
    if (['lago', 'mar', 'terra'].includes(peca)) return app.agir(t.porAgua(c, peca, contorno || (pontos.length > 1 ? pontos : [pontos[0], [pontos[0][0] + 0.5, pontos[0][1]]]), { raio: contorno ? 0 : o.raio[peca], beira, mao: qual === 'pincel' || qual === 'laco' }), 'aguas')
    if (peca === 'muro') return app.agir(t.porMuro(c, contorno, { largura: o.largura.muro, cadaTorre: o.torre, fechada: !DE_LINHA.includes(qual) }), 'muros')
    return app.agir(t.porObra(c, peca, pontos, { largura: o.largura[peca] }), 'obras')
  }

  function fazerVerde(m) {
    const o = app.op.verde
    const ok = app.agir(o.tirar ? t.arrancar(c, m, o.todas ? null : new Set([o.grupo])) : t.plantar(c, o.grupo, m, o.quanto))
    if (ok) app.mudou(o.tirar ? 'arrancou' : 'plantou')
    return ok
  }

  function fazerGente(m) {
    const o = app.op.gente
    const r = pincelDeGente(c, m, o.modo === 'mais' ? o.passada : -o.passada)
    if (app.agir(r)) app.dizer(`${o.modo === 'mais' ? 'Mais' : 'Menos'} gente em ${r.valor} ${r.valor === 1 ? 'casa' : 'casas'}.`)
    return r.ok
  }

  function apagarNo(m) {
    const { oQue } = app.op.apagar
    const r = apagarNaMancha(c, m, { casas: oQue !== 'plantas', plantas: oQue !== 'casas' })
    if (app.agir(r) && oQue !== 'casas') app.mudou('arrancou')
    return r.ok
  }

  return { concluir, manchaDe, raioDoPincel }
}
