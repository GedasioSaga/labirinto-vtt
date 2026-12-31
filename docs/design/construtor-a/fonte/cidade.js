/**
 * A CIDADE: o que se calcula em cima da mesa. Onde uma casa cabe, os lotes que cada rua faz, o que nasce em cada um e quem
 * cede lugar quando o chão muda. Nada daqui se grava: tudo sai das tabelas, e volta igual depois de um desfazer.
 */
import { caixaDosPontos, cantosDoRetangulo, comprimento, curto, curva, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, medirLinha, pontoMaisPerto, retangulosSeTocam, sorte, varrerLinha } from '../../cidades/fonte/contas.js'
import { CAIS, FALESIA, aguaEm, beiraEm, campoPronto, lembrarCampo, tracoDaForma } from '../../cidades/fonte/agua.js'
import { linhaDaRua, partesDaRua } from '../../cidades/fonte/ruas.js'
import { Recusa } from './mesa.js'
import { Indice, alargar, distanciaAoContorno, juntarCaixas, retanguloNoContorno } from './indice.js'
import { ZONAS } from './catalogo.js'
import { nomeDaCasa, vestirCasa } from './vestir.js'
import { caminhoAteARua } from './caminho.js'
import { campoSeco, remendarCampo } from './campo.js'

/** Do eixo da rua para fora, até onde um lote pode ir: o que muda além disto não mexe nos lotes dela. */
const ALCANCE_DO_LOTE = 34
const FOLGA_DA_RUA = 0.12
const FOLGA_DO_MURO = 0.8
/** Quanto a casa que nasce sozinha fica longe de cada beira; à mão ele chega mais perto. */
const [NA_PRAIA, NA_PEDRA, NO_CAIS] = [-3.4, -1.2, -0.5]
/** Um quarteirão maior que isto (em quadrados) é campo aberto. */
const MAIOR_QUARTEIRAO = 9000
/** Diferença, em parte do comprimento da rua, que ainda é o mesmo lugar nela. */
const MESMO_LUGAR = 0.002
/** O trecho de rua que ele deixou vazio de propósito. */
export const VAGO = -1
const LOTE_SEM_ZONA = { frentes: [[5, 6]], recuo: 0.6, vao: 0.5, fundo: 2 }
/** O que muda numa zona e faz os lotes dela nascerem diferentes. O resto da ficha não mexe no chão. */
const DO_LOTE = ['tipo', 'tamanho', 'aperto', 'quintal', 'torto', 'semente']
/** Casa torta: quanto ela recua a mais e quanto gira, no máximo. */
const [RECUO_TORTO, GIRO_TORTO] = [1, 0.26]

export class Cidade {
  constructor(mesa) {
    this.mesa = mesa
    this.ruas = new Indice(14)
    this.casas = new Indice(14)
    this.muros = new Indice(14)
    this.areas = new Indice(20)
    this.obras = new Indice(14)
    this.plantas = new Indice(10)
    this.caminhos = new Indice(12)
    this.lotesPerto = new Indice(14)
    /** `${rua}|${lado}` -> lista de lotes. */
    this.lotes = new Map()
    this.casasDaRua = new Map()
    /** Os bairros com contorno: número da zona -> `{ zona, contorno, caixa }`. */
    this.bairros = new Map()
    /** Os bairros grandes demais para um quadro só: número da zona -> o gesto em que as ruas que faltam se juntam. */
    this.porAbrir = new Map()
    this.semRua = new Set()
    /** Em que gesto cada faixa de lotes nasceu: a casa que cresce depois se desfaz junto com ele. */
    this.causa = new Map()
    this.faixasSujas = new Set()
    /** Quantos ms cada gesto gasta traçando lotes. A tela põe um limite e termina nos quadros seguintes. */
    this.folego = Infinity
    this.sujos = []
    this.formas = []
    this.ruasDaFachada = null
    this.malha = null
    /** O último campo da água e as janelas que mudaram desde ele. */
    this.ultimoCampo = null
    this.aguaMudou = []
    this.quieto = false
    /** De onde a cidade cresce: o lugar do último gesto. */
    this.foco = [mesa.largura / 2, mesa.altura / 2]
    this.versao = 0
    mesa.ouvintes.push((...m) => this.ouvir(...m))
  }

  pega(tabela, id) {
    return this.mesa.pega(tabela, id)
  }

  // -------------------------------------------------------------- os índices

  ouvir(tabela, id, antes, depois) {
    this.versao += 1
    if (tabela === 'casas') this.ouvirCasa(id, antes, depois)
    else if (tabela === 'ruas') this.ouvirRua(id, antes, depois)
    else if (tabela === 'plantas') {
      this.plantas.tirar(id)
      if (depois) this.plantas.por(id, [depois.x - depois.r, depois.y - depois.r, depois.x + depois.r, depois.y + depois.r], depois)
      for (const p of [antes, depois]) if (p && p.mao) this.sujar([p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r])
    } else if (tabela === 'aguas') {
      this.formas = null
      this.malha = null
      for (const caixa of caixasDaMudanca(antes && tracoDaForma(antes), depois && tracoDaForma(depois), folgaDaAgua(antes, depois))) {
        this.sujar(caixa)
        this.aguaMudou.push(caixa)
      }
    } else if (tabela === 'obras' || tabela === 'muros') {
      const indice = this[tabela]
      indice.tirar(id)
      this.malha = null
      if (tabela === 'obras') {
        this.ruasDaFachada = null
        for (const o of [antes, depois]) if (o && o.feitio === 'cais') this.aguaMudou.push(caixaDosPontos(o.p, o.largura / 2 + 6))
      }
      if (depois) {
        const linha = tabela === 'obras' ? linhaDaRua(depois) : linhaDoMuro(depois)
        for (let i = 1; i < linha.length; i += 1) indice.por(id, caixaDosPontos([linha[i - 1], linha[i]], depois.largura / 2 + 1), { a: linha[i - 1], b: linha[i], r: depois.largura / 2, id })
      }
      for (const o of [antes, depois]) if (o) this.sujar(caixaDosPontos(o.p, o.largura / 2 + 3))
    } else if (tabela === 'areas') {
      this.areas.tirar(id)
      if (depois) this.areas.por(id, caixaDosPontos(depois.p, 0.5), depois)
      for (const a of [antes, depois]) if (a) this.sujar(caixaDosPontos(a.p, 0.5))
    } else if (tabela === 'zonas') this.ouvirZona(id, antes, depois)
  }

  ouvirZona(id, antes, depois) {
    if (depois && depois.p) {
      const contorno = contornoDoBairro(depois)
      this.bairros.set(id, { zona: depois, contorno, caixa: caixaDosPontos(contorno) })
    } else this.bairros.delete(id)
    if (!antes || !depois || DO_LOTE.some((k) => antes[k] !== depois[k]) || !antes.p !== !depois.p) {
      for (const [chave, lista] of this.lotes) if (lista.some((l) => l.zona === id)) this.faixasSujas.add(chave)
    } else if (depois.p && (antes.p !== depois.p || antes.curva !== depois.curva)) for (const caixa of caixasDaMudanca(contornoDoBairro(antes), contornoDoBairro(depois), 2)) this.sujar(caixa)
  }

  bairrosComForma() {
    return this.bairros.values()
  }

  /** De que bairro é este chão: onde dois se cobrem, vale o que ele desenhou por último. */
  donoDoChao(x, y) {
    let dono = null
    for (const { zona, contorno, caixa } of this.bairros.values()) {
      if (x < caixa[0] || x > caixa[2] || y < caixa[1] || y > caixa[3] || (dono && dono.ordem > zona.ordem)) continue
      if (dentroDoContorno(contorno, x, y)) dono = zona
    }
    return dono
  }

  ouvirCasa(id, antes, depois) {
    this.casas.tirar(id)
    this.caminhos.tirar(id)
    if (depois && depois.semRua) this.semRua.add(id)
    else this.semRua.delete(id)
    if (antes && this.casasDaRua.has(antes.rua)) this.casasDaRua.get(antes.rua).delete(id)
    if (depois) {
      const P = terrenoDaCasa(depois)
      this.casas.por(id, caixaDosPontos(P), { id, P, casa: depois })
      if (!this.casasDaRua.has(depois.rua)) this.casasDaRua.set(depois.rua, new Set())
      this.casasDaRua.get(depois.rua).add(id)
      const c = depois.caminho
      if (c) for (let i = 1; i < c.length; i += 1) this.caminhos.por(id, caixaDosPontos([c[i - 1], c[i]], 1), { a: c[i - 1], b: c[i], casa: id })
    }
    if (this.quieto) return
    const mesmoLugar = antes && depois && ['x', 'y', 'giro', 'w', 'd', 'q', 'caminho'].every((k) => antes[k] === depois[k])
    if (!mesmoLugar) for (const c of [antes, depois]) if (c) this.sujar(caixaDosPontos([...terrenoDaCasa(c), ...(c.caminho || [])]))
  }

  ouvirRua(id, antes, depois) {
    const mesmaLinha = antes && depois && antes.p === depois.p && antes.largura === depois.largura && antes.reta === depois.reta
    if (depois) for (const lado of ['e', 'd']) this.faixasSujas.add(`${id}|${lado}`)
    if (mesmaLinha) {
      // Só a zona mudou: a linha guardada continua valendo para o registro novo.
      this.ruasDaFachada = null
      return
    }
    this.ruas.tirar(id)
    this.ruasDaFachada = null
    this.malha = null
    if (depois) {
      const linha = linhaDaRua(depois)
      for (let i = 1; i < linha.length; i += 1) this.ruas.por(id, caixaDosPontos([linha[i - 1], linha[i]], depois.largura / 2 + 1), { a: linha[i - 1], b: linha[i], r: depois.largura / 2, id })
    } else for (const lado of ['e', 'd']) this.tirarLotes(`${id}|${lado}`)
    for (const r of [antes, depois]) if (r) this.sujarLinha(linhaDaRua(r), r.largura / 2 + 2)
  }

  sujar(caixa) {
    this.sujos.push(caixa)
  }

  sujarLinha(linha, folga) {
    for (let i = 0; i < linha.length - 1; i += 8) this.sujar(caixaDosPontos(linha.slice(i, i + 9), folga))
  }

  // -------------------------------------------------------------- a água e o que a rua vira

  /** O estado na forma que as contas de água, ponte e muralha das cidades esperam. */
  fachada() {
    if (!this.formas) this.formas = [...this.mesa.t.aguas.values()].sort((a, b) => a.ordem - b.ordem)
    if (!this.ruasDaFachada) this.ruasDaFachada = [...this.mesa.t.ruas.values(), ...this.mesa.t.obras.values()]
    const pronta = this.guardada
    if (pronta && pronta.ruas === this.ruasDaFachada && pronta.agua.formas === this.formas) return pronta
    this.guardada = { largura: this.mesa.largura, altura: this.mesa.altura, agua: { formas: this.formas, base: 'terra', cor: 'mar', ondas: 0.6 }, ruas: this.ruasDaFachada }
    return this.guardada
  }

  /** Só a janela que mudou se refaz. Cada cais que ela toca entra inteiro: é ele quem muda a beira. */
  campo() {
    const estado = this.fachada()
    if (!estado.agua.formas.length && this.ultimoCampo && !this.aguaMudou.length) return this.ultimoCampo
    let campo = campoPronto(estado)
    if (!campo) {
      const cais = estado.ruas.filter((o) => o.feitio === 'cais')
      let caixa = this.ultimoCampo && this.aguaMudou.length ? juntarCaixas(this.aguaMudou) : [0, 0, estado.largura, estado.altura]
      for (const o of cais) {
        const dele = caixaDosPontos(o.p, o.largura / 2 + 6)
        if (dele[0] < caixa[2] && dele[2] > caixa[0] && dele[1] < caixa[3] && dele[3] > caixa[1]) caixa = juntarCaixas([caixa, dele])
      }
      campo = remendarCampo(this.ultimoCampo || campoSeco(estado), estado.agua, caixa, cais)
      lembrarCampo(estado, campo)
    }
    this.ultimoCampo = campo
    this.aguaMudou = []
    return campo
  }

  partes(rua) {
    this.campo()
    return partesDaRua(this.fachada(), rua)
  }

  molhado(P, naAreia) {
    const campo = this.campo()
    for (let e = 0; e < 4; e += 1) {
      for (const k of [0, 0.5]) {
        const [x, y] = [P[e][0] + (P[(e + 1) % 4][0] - P[e][0]) * k, P[e][1] + (P[(e + 1) % 4][1] - P[e][1]) * k]
        const beira = beiraEm(campo, x, y)
        if (aguaEm(campo, x, y) > (naAreia ? -0.5 : beira === CAIS ? NO_CAIS : beira === FALESIA ? NA_PEDRA : NA_PRAIA)) return true
      }
    }
    return aguaEm(campo, (P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2) > -0.5
  }

  // -------------------------------------------------------------- onde uma casa cabe

  /**
   * O que impede um terreno (4 cantos) de ficar aqui, ou `null`. `casa`: o número de quem pergunta. `porCima`: as casas que
   * nasceram sozinhas cedem. `lotes`: também não pisa em lote já traçado. `respeita`: nem em planta posta à mão.
   */
  oQueSegura(P, { casa = 0, porCima = false, lotes = false, respeita = false, naAreia = false } = {}) {
    const caixa = caixaDosPontos(P)
    // A roda em volta do terreno responde a maioria das perguntas sem a conta dos quatro lados.
    const [mx, my, raio] = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2, comprimento(P[2][0] - P[0][0], P[2][1] - P[0][1]) / 2]
    const encosta = (s, folga) => distanciaAoTrecho(mx, my, s.a[0], s.a[1], s.b[0], s.b[1]) < raio + s.r + folga && distanciaDoRetangulo(P, s.a, s.b) < s.r + folga
    const { largura, altura } = this.mesa
    if (caixa[0] < 1 || caixa[1] < 1 || caixa[2] > largura - 1 || caixa[3] > altura - 1) return 'beira'
    for (const s of this.ruas.perto(caixa)) if (encosta(s, FOLGA_DA_RUA)) return 'rua'
    for (const o of this.casas.perto(caixa)) if (o.id !== casa && !(porCima && !o.casa.mao && !o.casa.trancada) && retangulosSeTocam(P, o.P, -0.02)) return 'casa'
    if (lotes) for (const l of this.lotesPerto.perto(caixa)) if (retangulosSeTocam(P, l.P, -0.02)) return 'lote'
    if (this.molhado(P, naAreia)) return 'agua'
    for (const s of this.muros.perto(caixa)) if (encosta(s, FOLGA_DO_MURO)) return 'muro'
    for (const s of this.obras.perto(caixa)) if (encosta(s, 0.3)) return 'obra'
    for (const a of this.areas.perto(caixa)) if (retanguloNoContorno(P, a.p, 0.1)) return a.tipo
    for (const s of this.caminhos.perto(caixa)) if (s.casa !== casa && distanciaDoRetangulo(P, s.a, s.b) < 0.55) return 'caminho'
    if (respeita) for (const p of this.plantas.perto(caixa)) if (p.mao && distanciaDoRetangulo(P, [p.x, p.y], [p.x, p.y]) < p.r * 0.6) return 'planta'
    return null
  }

  // -------------------------------------------------------------- os lotes

  tirarLotes(chave) {
    this.lotes.delete(chave)
    this.lotesPerto.tirar(chave)
  }

  /** Refaz os lotes das ruas em volta do que mudou. Chamar no fim de cada gesto. */
  atualizarLotes(ate = performance.now() + this.folego) {
    for (const _ of this.lotesAosPoucos()) if (performance.now() > ate) break
  }

  lotesEmDia() {
    return !this.sujos.length && !this.faixasSujas.size
  }

  /** O mesmo, parando entre uma rua e outra: a cidade pronta tem centenas delas. */
  *lotesAosPoucos() {
    if (!this.sujos.length && !this.faixasSujas.size) return
    for (const caixa of this.sujos) for (const s of this.ruas.perto(alargar(caixa, 2))) for (const lado of ['e', 'd']) this.faixasSujas.add(`${s.id}|${lado}`)
    // O lote pode estar longe do eixo da rua: quem encostava no que mudou também se refaz.
    for (const caixa of this.sujos) {
      for (const l of this.lotesPerto.perto(caixa)) this.faixasSujas.add(l.faixa)
      for (const s of this.ruas.perto(alargar(caixa, ALCANCE_DO_LOTE / 2))) if (distanciaDaCaixa(caixa, s) < ALCANCE_DO_LOTE / 2) for (const lado of ['e', 'd']) this.faixasSujas.add(`${s.id}|${lado}`)
    }
    this.sujos = []
    const chaves = [...this.faixasSujas].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : 1))
    this.faixasSujas = new Set(chaves)
    for (const chave of chaves) this.tirarLotes(chave)
    for (const chave of chaves) {
      this.faixasSujas.delete(chave)
      const [id, lado] = chave.split('|')
      const rua = this.pega('ruas', Number(id))
      if (!rua) continue
      const lista = this.tracarLotes(rua, lado, chave)
      this.lotes.set(chave, lista)
      this.causa.set(chave, this.mesa.feitos[this.mesa.feitos.length - 1] || null)
      for (const l of lista) this.lotesPerto.por(chave, caixaDosPontos(l.P), l)
      yield
    }
    this.versao += 1
  }

  tracarLotes(rua, lado, faixa) {
    if (rua.semLotes) return []
    const medida = medirLinha(linhaDaRua(rua))
    const L = medida.total
    const tomados = [...(this.casasDaRua.get(rua.id) || [])].map((id) => this.pega('casas', id)).filter((c) => c && c.lado === lado && !c.solta).map((c) => [c.t * L - c.w / 2, c.t * L + c.w / 2]).sort((a, b) => a[0] - b[0])
    const lista = []
    for (const [t0, t1, qual, vez] of faixasCheias(rua.faixas[lado])) {
      if (qual === VAGO) continue
      const zona = qual ? this.pega('zonas', qual) : null
      const jeito = zona ? { ...ZONAS[zona.tipo], ...medidasDaZona(zona) } : LOTE_SEM_ZONA
      const [s0, s1] = [t0 * L, t1 * L]
      const menor = Math.min(...jeito.frentes.map((f) => f[0]))
      let s = Math.max(s0, 0.3)
      while (s < s1 - menor + 0.6) {
        const tomado = tomados.find(([a, b]) => a < s + menor && b > s)
        if (tomado) {
          s = tomado[1] + jeito.vao
          continue
        }
        const q = (k) => sorte(zona ? zona.semente : 7, rua.id, lado === 'e' ? 1 : 2, vez || 0, Math.round(s * 4), k)
        const ate = Math.min(s1 + 1, ...tomados.filter(([a]) => a >= s).map(([a]) => a - jeito.vao * 0.5))
        const lote = this.tentarLote(medida, rua, lado, s, ate, jeito, zona, q)
        if (!lote) {
          s += 0.8
          continue
        }
        lista.push({ ...lote, faixa, chave: `${faixa}|${Math.round(lote.s * 4)}`, zona: qual || 0, vez: vez || 0, h: q(9) })
        this.lotesPerto.por(faixa, caixaDosPontos(lote.P), { P: lote.P, faixa })
        s = lote.s + lote.w / 2 + jeito.vao * (0.6 + q(3) * 0.8)
      }
    }
    // Os provisórios seguravam o lugar enquanto esta faixa se traçava.
    this.lotesPerto.tirar(faixa)
    return lista
  }

  tentarLote(medida, rua, lado, s, ate, jeito, zona, q) {
    // As medidas da menor à maior: o sorteio escolhe por onde começar, e a que não cabe tenta uma menor.
    const { frentes } = jeito
    const de = Math.min(frentes.length - 1, Math.floor(q(1) * frentes.length))
    const ordem = [frentes[de], ...frentes.filter((_, i) => i !== de).sort((a, b) => a[0] * a[1] - b[0] * b[1]).filter(([w, d]) => w * d < frentes[de][0] * frentes[de][1]).reverse()]
    for (const [w, d] of ordem) {
      if (s + w > ate) continue
      for (const recuo of [jeito.recuo, jeito.recuo + 0.8, jeito.recuo + 1.8]) {
        const torto = zona ? zona.torto || 0 : 0
        const lugar = naBeira(medida, rua, lado, s + w / 2, w, d, recuo + torto * q(6) * RECUO_TORTO)
        lugar.giro += (q(7) - 0.5) * torto * GIRO_TORTO
        if (zona && zona.p && !dentroDoContorno(contornoDoBairro(zona), lugar.x, lugar.y)) break
        let motivo = null
        // Primeiro só a casa: se nem ela cabe, o quintal não muda nada.
        const menor = terrenoDaCasa({ ...lugar, w, d, q: 0.3 })
        motivo = this.oQueSegura(menor, { lotes: true, respeita: true })
        if (!motivo) {
          for (const fundo of [jeito.fundo, jeito.fundo * 0.5, 0.3]) {
            const P = fundo === 0.3 ? menor : terrenoDaCasa({ ...lugar, w, d, q: fundo })
            if (fundo === 0.3 || !this.oQueSegura(P, { lotes: true, respeita: true })) return { ...lugar, w, d, q: fundo, P, rua: rua.id, lado, s: s + w / 2, t: (s + w / 2) / medida.total }
          }
        }
        if (motivo === 'beira' || motivo === 'agua') break
      }
    }
    return null
  }

  todosOsLotes() {
    return [...this.lotes.values()].flat()
  }

  lotesDaCaixa(caixa) {
    return this.lotesPerto.perto(caixa)
  }

  // -------------------------------------------------------------- nascer

  /** Uma casa neste lote, no jeito da zona dele. Devolve o registro. */
  nascer(lote) {
    const zona = this.pega('zonas', lote.zona)
    if (!zona) return null
    const semente = 1 + Math.floor(lote.h * 1e8)
    const casa = { rua: lote.rua, lado: lote.lado, t: lote.t, x: curto(lote.x), y: curto(lote.y), giro: Math.round(lote.giro * 10000) / 10000, w: lote.w, d: lote.d, q: lote.q, zona: zona.id, uso: zona.tipo, semente, mao: false, trancada: false, aberta: false, ...vestirCasa(zona, { w: lote.w, d: lote.d, x: lote.x, y: lote.y, semente }) }
    this.quieto = true
    this.limparPlantas(lote.P, false)
    const posta = this.mesa.poe('casas', casa)
    this.quieto = false
    const lista = this.lotes.get(lote.faixa)
    const k = lista ? lista.findIndex((l) => l.chave === lote.chave) : -1
    if (k >= 0) {
      lista.splice(k, 1)
      this.lotesPerto.tirar(lote.faixa)
      for (const l of lista) this.lotesPerto.por(lote.faixa, caixaDosPontos(l.P), l)
    }
    return posta
  }

  /** Quantos lotes esperam casa. */
  quantasVagas() {
    if (this.contagem && this.contagem.versao === this.versao) return this.contagem.n
    let n = 0
    for (const lotes of this.lotes.values()) for (const l of lotes) if (l.zona > 0) n += 1
    this.contagem = { versao: this.versao, n }
    return n
  }

  /** Os lotes à espera de casa, do mais perto do último gesto ao mais longe, com um pouco de acaso para não sair em fila. */
  vagas(caixa = null) {
    const [fx, fy] = this.foco
    const lista = []
    for (const lotes of this.lotes.values()) {
      for (const l of lotes) {
        if (!(l.zona > 0) || (caixa && (l.x < caixa[0] || l.y < caixa[1] || l.x > caixa[2] || l.y > caixa[3]))) continue
        lista.push([comprimento(l.x - fx, l.y - fy) + l.h * 26, l])
      }
    }
    return lista.sort((a, b) => a[0] - b[0]).map(([, l]) => l)
  }

  aindaVale(lote) {
    const lista = this.lotes.get(lote.faixa)
    return lista ? lista.find((l) => l.chave === lote.chave && l.zona === lote.zona && l.w === lote.w && l.d === lote.d) : null
  }

  /** Tira do chão as plantas embaixo de um terreno. As postas à mão só saem quando é ele quem põe a casa. */
  limparPlantas(P, tambemAsDele) {
    for (const p of this.plantas.perto(caixaDosPontos(P, 1))) if ((tambemAsDele || !p.mao) && distanciaDoRetangulo(P, [p.x, p.y], [p.x, p.y]) < p.r * 0.55) this.mesa.tira('plantas', p.id)
  }

  // -------------------------------------------------------------- quem cede lugar

  /**
   * O chão mudou nestas caixas: as casas que ficaram em cima de algo encolhem o quintal; depois, a que nasceu sozinha sai, a
   * mexida dá um passo para o lado e a trancada recusa o gesto. Quem perdeu a rua procura outra.
   */
  acomodar(caixas) {
    const vistas = new Map()
    for (const caixa of caixas) for (const o of this.casas.perto(alargar(caixa, 1))) vistas.set(o.id, this.pega('casas', o.id))
    const presas = []
    for (const casa of vistas.values()) {
      if (!this.oQueSegura(terrenoDaCasa(casa), { casa: casa.id, naAreia: casa.mao || casa.trancada })) continue
      const q = [casa.q * 0.5, 0].find((v) => v < casa.q && !this.oQueSegura(terrenoDaCasa({ ...casa, q: v }), { casa: casa.id, naAreia: casa.mao || casa.trancada }))
      if (q !== undefined) this.mesa.troca('casas', casa.id, { q })
      else presas.push(casa)
    }
    const trancada = presas.find((c) => c.trancada)
    if (trancada) throw new Recusa(`${nomeDaCasa(trancada)} está trancada e segura este lugar. Destranque a casa ou desvie dela.`, { tabela: 'casas', id: trancada.id })
    for (const casa of presas) if (!casa.mao) this.mesa.tira('casas', casa.id)
    for (const casa of presas) if (casa.mao) this.darUmPasso(casa)
    for (const caixa of caixas) this.limparOChao(caixa)
    for (const { id } of vistas.values()) {
      const casa = this.pega('casas', id)
      if (!casa || presas.some((p) => p.id === id)) continue
      if (casa.mao || casa.trancada) this.acharRua(casa)
      // A que nasceu sozinha acompanha a rua: longe dela, sai, e outra nasce onde a rua foi.
      else {
        const daPorta = this.ruaDaPorta(casa)
        if (daPorta) this.endereco(casa, daPorta)
        else this.mesa.tira('casas', id)
      }
    }
    for (const caixa of caixas) for (const s of this.caminhos.perto(caixa)) if (!vistas.has(s.casa) && this.pega('casas', s.casa)) this.acharRua(this.pega('casas', s.casa))
    this.procurarRua()
  }

  /** As casas à mão que estavam sem rua tentam de novo quando o chão muda. */
  procurarRua() {
    for (const id of this.semRua) {
      const casa = this.pega('casas', id)
      if (casa) this.acharRua(casa)
    }
  }

  /** A casa que ele mexeu nunca some: anda até o lugar livre mais perto, com tudo o que tem. */
  darUmPasso(casa) {
    const tentar = (porCima) => {
      for (let r = 0.8; r < 40; r += 0.8) {
        for (let k = 0; k < 16; k += 1) {
          const a = (k / 16) * Math.PI * 2 + r
          for (const giro of [casa.giro, casa.giro + Math.PI / 2]) {
            const nova = { ...casa, giro, x: curto(casa.x + Math.cos(a) * r), y: curto(casa.y + Math.sin(a) * r), q: 0 }
            if (!this.oQueSegura(terrenoDaCasa(nova), { casa: casa.id, porCima, naAreia: true })) return nova
          }
        }
      }
      return null
    }
    const nova = tentar(false) || tentar(true)
    if (!nova) throw new Recusa(`Não há lugar ao lado para ${nomeDaCasa(casa)}, que você mexeu à mão.`, { tabela: 'casas', id: casa.id })
    this.porCasaAqui(nova)
  }

  /** Põe (ou troca) uma casa de mão neste lugar: as que nasceram sozinhas cedem, as plantas saem e o caminho até a rua se faz. */
  porCasaAqui(casa) {
    const P = terrenoDaCasa(casa)
    for (const o of this.casas.perto(caixaDosPontos(P))) if (o.id !== casa.id && !o.casa.mao && !o.casa.trancada && retangulosSeTocam(P, o.P, -0.02)) this.mesa.tira('casas', o.id)
    this.limparPlantas(P, true)
    const posta = this.mesa.poe('casas', { ...casa, solta: true, caminho: null })
    return this.acharRua(posta)
  }

  limparOChao(caixa) {
    for (const p of this.plantas.perto(caixa)) if (this.pisada(p)) this.mesa.tira('plantas', p.id)
  }

  /** A planta (ou peça solta) ficou na rua, na água, no muro ou numa praça? */
  pisada(p) {
    const caixa = [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]
    const longeDe = (indice, folga) => indice.perto(caixa).every((s) => distanciaAoTrecho(p.x, p.y, s.a[0], s.a[1], s.b[0], s.b[1]) > s.r + folga)
    if (!longeDe(this.ruas, p.grupo === 'solta' ? -0.6 : p.r * 0.5) || !longeDe(this.muros, p.r * 0.5) || !longeDe(this.obras, 0)) return true
    if (p.grupo !== 'pedra' && aguaEm(this.campo(), p.x, p.y) > (p.grupo === 'solta' ? 0.1 : -1)) return true
    if (p.grupo !== 'solta' && this.areas.perto(caixa).some((a) => distanciaAoContorno(a.p, p.x, p.y) < p.r * 0.4)) return true
    return this.casas.perto(caixa).some((o) => distanciaDoRetangulo(cantosDaCasa(o.casa), [p.x, p.y], [p.x, p.y]) < p.r * 0.4)
  }

  // -------------------------------------------------------------- a rua de cada casa

  /** A rua na frente da porta, com o lado e a fração; `null` se a porta não dá para nenhuma. */
  ruaDaPorta(casa, folga = 0) {
    const alcance = 3.4 + (ZONAS[casa.uso].recuo || 0) + folga
    const [px, py] = portaDaCasa(casa)
    let melhor = null
    for (const s of this.ruas.perto([px - 6, py - 6, px + 6, py + 6])) {
      const d = distanciaAoTrecho(px, py, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
      if (!melhor || d < melhor.d) melhor = { d, id: s.id }
    }
    return melhor && melhor.d <= alcance ? this.enderecoNaRua(melhor.id, casa.x, casa.y) : null
  }

  enderecoNaRua(id, x, y) {
    const linha = linhaDaRua(this.pega('ruas', id))
    return { rua: id, ...ladoELugar(linha, x, y) }
  }

  acharRua(casa) {
    const daPorta = this.ruaDaPorta(casa)
    if (daPorta) return this.endereco(casa, { ...daPorta, caminho: null, semRua: undefined })
    if (casa.caminho && this.caminhoServe(casa)) return casa
    const caminho = this.ruas.donos.size ? caminhoAteARua(this, casa) : null
    if (!caminho) return this.endereco(casa, { rua: 0, caminho: null, semRua: true })
    return this.endereco(casa, { ...this.enderecoNaRua(caminho.rua, casa.x, casa.y), caminho: caminho.linha, semRua: undefined })
  }

  endereco(casa, novo) {
    // O lugar na rua medido de novo difere na sexta casa: isso não é mudança, e gravar todas as casas em volta custa caro.
    if (Object.keys(novo).every((k) => casa[k] === novo[k] || (k === 't' && Math.abs(casa.t - novo.t) < MESMO_LUGAR))) return casa
    return this.mesa.troca('casas', casa.id, novo)
  }

  caminhoServe(casa) {
    const c = casa.caminho
    const [px, py] = portaDaCasa(casa)
    const fim = c[c.length - 1]
    if (comprimento(c[0][0] - px, c[0][1] - py) > 0.3 || !this.ruas.perto([fim[0] - 1, fim[1] - 1, fim[0] + 1, fim[1] + 1]).some((s) => distanciaAoTrecho(fim[0], fim[1], s.a[0], s.a[1], s.b[0], s.b[1]) <= s.r + 0.1)) return false
    return c.slice(1).every((b, i) => this.trechoLivre(c[i], b, casa.id))
  }

  /** Dá para abrir um caminho de terra em linha reta entre estes dois pontos? */
  trechoLivre(a, b, casa) {
    const caixa = caixaDosPontos([a, b], 1)
    if (this.casas.perto(caixa).some((o) => distanciaDoRetangulo(o.id === casa ? cantosDaCasa(o.casa) : o.P, a, b) < (o.id === casa ? 0.05 : 0.6))) return false
    if (this.muros.perto(caixa).some((s) => cruzaOTrecho(s, a, b))) return false
    const campo = this.campo()
    const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]))
    for (let k = 0; k <= n; k += 1) if (aguaEm(campo, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) > -0.3) return false
    return true
  }

  // -------------------------------------------------------------- o quarteirão

  /** A malha de meio quadrado do que separa um quarteirão do outro: rua, muro e obra. A água se pergunta na hora. */
  malhaDosQuarteiroes() {
    if (this.malha) return this.malha
    const { largura, altura } = this.mesa
    const M = { x0: 0, y0: 0, L: largura * 2, A: altura * 2, m: new Uint8Array(largura * altura * 4) }
    for (const r of this.mesa.t.ruas.values()) varrerLinha(M, linhaDaRua(r), r.largura / 2 + 0.25, (q) => { M.m[q] = 1 })
    for (const o of this.mesa.t.obras.values()) varrerLinha(M, linhaDaRua(o), o.largura / 2 + 0.25, (q) => { M.m[q] = 1 })
    for (const m of this.mesa.t.muros.values()) varrerLinha(M, linhaDoMuro(m), m.largura / 2 + 0.6, (q) => { M.m[q] = 1 })
    this.malha = M
    return M
  }

  /** O quarteirão deste ponto: `{ aberto, caixa, tem(x, y), M }`; `null` em cima da rua. Aberto: a rua não fecha a volta. */
  quarteirao(x, y) {
    const M = this.malhaDosQuarteiroes()
    const campo = this.campo()
    const [i0, j0] = [Math.floor(x * 2), Math.floor(y * 2)]
    if (i0 < 0 || j0 < 0 || i0 >= M.L || j0 >= M.A || M.m[j0 * M.L + i0] || aguaEm(campo, x, y) > -0.2) return null
    // Rua sem saída na beira do bairro não deixa o quarteirão aberto: a beira dele também fecha.
    const { contorno } = this.bairros.get(this.donoDoChao(x, y)?.id) || {}
    const dentro = new Set([j0 * M.L + i0])
    const fila = [j0 * M.L + i0]
    const caixa = [i0, j0, i0, j0]
    let aberto = false
    while (fila.length && !aberto) {
      const q = fila.pop()
      const [i, j] = [q % M.L, Math.floor(q / M.L)]
      if (i < caixa[0]) caixa[0] = i
      if (j < caixa[1]) caixa[1] = j
      if (i > caixa[2]) caixa[2] = i
      if (j > caixa[3]) caixa[3] = j
      if (i === 0 || j === 0 || i === M.L - 1 || j === M.A - 1 || dentro.size > MAIOR_QUARTEIRAO * 4) { aberto = true; break }
      for (const v of [q - 1, q + 1, q - M.L, q + M.L]) {
        if (dentro.has(v) || M.m[v]) continue
        const [vx, vy] = [((v % M.L) + 0.5) / 2, (Math.floor(v / M.L) + 0.5) / 2]
        if ((contorno && !dentroDoContorno(contorno, vx, vy)) || aguaEm(campo, vx, vy) > -0.2) continue
        dentro.add(v)
        fila.push(v)
      }
    }
    return { aberto, caixa: [caixa[0] / 2, caixa[1] / 2, (caixa[2] + 1) / 2, (caixa[3] + 1) / 2], tem: (px, py) => dentro.has(Math.floor(py * 2) * M.L + Math.floor(px * 2)), dentro, L: M.L }
  }

  // -------------------------------------------------------------- conferir

  /** As faltas da cidade inteira, em texto. Vazio é o certo: é o que o robô de teste cobra. */
  conferir() {
    const faltas = []
    const { casas, areas } = this.mesa.t
    for (const c of casas.values()) {
      const P = cantosDaCasa(c)
      for (const o of this.casas.perto(caixaDosPontos(P))) if (o.id > c.id && retangulosSeTocam(P, cantosDaCasa(o.casa), -0.05)) faltas.push(`casa ${c.id} em cima da casa ${o.id}`)
      for (const s of this.ruas.perto(caixaDosPontos(P))) if (distanciaDoRetangulo(P, s.a, s.b) < s.r - 0.02) { faltas.push(`casa ${c.id} em cima da rua ${s.id}`); break }
      for (const s of this.muros.perto(caixaDosPontos(P))) if (distanciaDoRetangulo(P, s.a, s.b) < s.r - 0.02) { faltas.push(`casa ${c.id} em cima do muro ${s.id}`); break }
      for (const a of areas.values()) if (retanguloNoContorno(P, a.p, 0)) faltas.push(`casa ${c.id} em cima da ${a.tipo} ${a.id}`)
      if (P.some(([x, y]) => aguaEm(this.campo(), x, y) > 0)) faltas.push(`casa ${c.id} dentro da água`)
      if (c.semRua) {
        if (!c.mao && !c.trancada) faltas.push(`casa ${c.id} nasceu sem rua`)
        else if (this.ruas.donos.size && caminhoAteARua(this, c)) faltas.push(`casa ${c.id} sem rua, mas há caminho`)
      } else if (!this.pega('ruas', c.rua)) faltas.push(`casa ${c.id} com endereço numa rua que não existe`)
      else if (!c.caminho && !this.ruaDaPorta(c, 0.2)) faltas.push(`casa ${c.id} longe da rua`)
      else if (c.caminho && !this.caminhoServe(c)) faltas.push(`casa ${c.id} com o caminho tapado`)
      if (!this.pega('zonas', c.zona)) faltas.push(`casa ${c.id} sem zona`)
    }
    for (const r of this.mesa.t.ruas.values()) {
      if (r.da && !this.bairros.has(r.da)) faltas.push(`rua ${r.id} de um bairro que não existe`)
      for (const f of [...r.faixas.e, ...r.faixas.d]) if (f[2] > 0 && !this.pega('zonas', f[2])) faltas.push(`rua ${r.id} pintada com uma zona que não existe`)
    }
    for (const { zona, contorno } of this.bairros.values()) if (zona.p.length < 3 || contorno.some((v) => !Number.isFinite(v[0] + v[1]))) faltas.push(`bairro ${zona.id} com o contorno quebrado`)
    return faltas
  }
}

// ---------------------------------------------------------------- contas soltas

export const cantosDaCasa = (c) => cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d)
/** A casa com o quintal dela atrás. */
export const terrenoDaCasa = ({ x, y, giro, w, d, q }) => cantosDoRetangulo(x + (Math.sin(giro) * q) / 2, y - (Math.cos(giro) * q) / 2, giro, w, d + q)
export const portaDaCasa = ({ x, y, giro, d }) => [x - Math.sin(giro) * (d / 2), y + Math.cos(giro) * (d / 2)]
export const linhaDoMuro = (m) => (m.fechada ? [...m.p, m.p[0]] : m.p)

const suaves = new WeakMap()
/** O contorno de um bairro como ele se vê: os pontos dele, ou a curva que passa por eles. */
export function contornoDoBairro({ p, curva: suave }) {
  if (!suave) return p
  let pronto = suaves.get(p)
  if (!pronto) suaves.set(p, (pronto = curva([...p, p[0]], 1.5).slice(0, -1)))
  return pronto
}
export const folgaDaAgua = (...formas) => Math.max(...formas.map((a) => (a ? a.raio || a.folga || 0 : 0))) + 7

/** As caixas ao longo de uma linha: uma caixa só para uma rua comprida pegaria meia cidade. */
export function caixasDaLinha(linha, folga) {
  const o = []
  for (let i = 0; i < Math.max(1, linha.length - 1); i += 8) o.push(caixaDosPontos(linha.slice(i, i + 9), folga))
  return o
}

/** Só onde a linha nova difere da velha. Com uma delas nula, a outra inteira, e o miolo dela. */
export function caixasDaMudanca(antes, depois, folga) {
  if (!antes || !depois) return [caixaDosPontos(antes || depois, folga)]
  const tem = (linha) => new Set(linha.map(String))
  const [velhos, novos] = [tem(antes), tem(depois)]
  // O vizinho do ponto que mudou também conta: o trecho entre os dois andou.
  const mudados = (linha, outros) => linha.filter((_, i) => [i - 1, i, i + 1].some((k) => linha[k] && !outros.has(String(linha[k]))))
  const pontos = [...mudados(antes, novos), ...mudados(depois, velhos)]
  if (!pontos.length) return antes.length === depois.length ? caixasDaLinha(depois, folga) : [caixaDosPontos(depois, folga)]
  return [caixaDosPontos(pontos, folga + 6)]
}

/** O lugar de uma casa de frente `w` encostada na rua, com o meio dela a `s` do começo. */
export function naBeira(medida, rua, lado, s, w, d, recuo) {
  const [a, b] = [medida.em(Math.max(0, s - w / 2)), medida.em(Math.min(medida.total, s + w / 2))]
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const sinal = lado === 'e' ? 1 : -1
  const [nx, ny] = [(-(b[1] - a[1]) / l) * sinal, ((b[0] - a[0]) / l) * sinal]
  // Na curva o meio da corda fica para dentro do eixo: a frente conta do eixo.
  const [cx, cy] = medida.em(s)
  const fora = Math.max(0, (cx - (a[0] + b[0]) / 2) * nx + (cy - (a[1] + b[1]) / 2) * ny)
  const f = rua.largura / 2 + recuo + d / 2 + fora
  return { x: (a[0] + b[0]) / 2 + nx * f, y: (a[1] + b[1]) / 2 + ny * f, giro: Math.atan2(nx, -ny) }
}

/** De que lado da linha o ponto está e em que fração do comprimento. */
function ladoELugar(linha, x, y) {
  let melhor = { d: Infinity, s: 0, lado: 'e' }
  let ate = 0
  for (let i = 1; i < linha.length; i += 1) {
    const [a, b] = [linha[i - 1], linha[i]]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1e-6
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l)))
    const d = comprimento(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t)
    if (d < melhor.d) melhor = { d, s: ate + t * l, lado: (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0 ? 'e' : 'd' }
    ate += l
  }
  return { lado: melhor.lado, t: melhor.s / (ate || 1) }
}

/** As faixas de um lado da rua, com os buracos preenchidos de "sem zona". */
export function faixasCheias(faixas) {
  const o = []
  let ate = 0
  for (const f of faixas) {
    if (f[0] > ate + 1e-6) o.push([ate, f[0], 0, 0])
    o.push(f)
    ate = f[1]
  }
  if (ate < 1 - 1e-6) o.push([ate, 1, 0, 0])
  return o
}

/** O que ele mexeu na zona muda a medida das casas: tamanho, distância e quintal. */
function medidasDaZona({ tipo, tamanho = 0.5, aperto = 0.5, quintal = 0.5 }) {
  const { frentes, vao, fundo } = ZONAS[tipo]
  const porArea = [...frentes].sort((a, b) => a[0] * a[1] - b[0] * b[1])
  const n = porArea.length
  const de = Math.max(0, Math.round((tamanho - 0.5) * 2 * (n - 1)))
  const ate = Math.min(n, Math.round(n + (tamanho - 0.5) * 2 * (n - 1)))
  return { frentes: tamanho === 0.5 ? frentes : porArea.slice(de, Math.max(de + 1, ate)), vao: vao * (0.15 + (1 - aperto) * 1.7) + (aperto < 0.4 ? (0.4 - aperto) * 7 : 0), fundo: fundo * quintal * 2 }
}

const cruzaOTrecho = (s, a, b) => {
  const lado = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return Math.min(distanciaAoTrecho(a[0], a[1], s.a[0], s.a[1], s.b[0], s.b[1]), distanciaAoTrecho(b[0], b[1], s.a[0], s.a[1], s.b[0], s.b[1])) < s.r + 0.6 || (lado(a, b, s.a) * lado(a, b, s.b) < 0 && lado(s.a, s.b, a) * lado(s.a, s.b, b) < 0)
}

const distanciaDaCaixa = ([x0, y0, x1, y1], { a, b }) => {
  const [mx, my] = [Math.max(x0, Math.min(x1, (a[0] + b[0]) / 2)), Math.max(y0, Math.min(y1, (a[1] + b[1]) / 2))]
  return distanciaAoTrecho(mx, my, a[0], a[1], b[0], b[1])
}

export { juntarCaixas, linhaDaRua, pontoMaisPerto }
