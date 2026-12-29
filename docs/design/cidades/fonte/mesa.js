/**
 * A MESA: o estado da página do mestre. Guarda a cidade, a ferramenta na mão, o que está escolhido e a pilha do
 * desfazer (um passo por gesto). Não conhece tela nem painel: os dois escutam e chamam.
 */
import { dentroDoContorno, sorte } from './contas.js'
import { quintaisDoEstado } from './cena.js'
import {
  ESCOLHAS_PADRAO, MURALHA_PADRAO, RUA_PADRAO,
  abrirCasa, apagar, criarEstado, encherVazios, estaAberta, lugarDaCasa, mudarEscolhas, mudarMuralha, mudarPaleta, mudarRua,
  porBairro, porMuralha, porRua, sortearDeNovo,
} from './cidade.js'
import { cidadeGrande } from './cidadeGrande.js'
import { cenaPronta } from './cenaPronta.js'

const PASSOS_GUARDADOS = 80
/** Refazer um bairro grande leva quase um décimo de segundo: o ensaio espera a alça dar uma trégua. */
const ESPERA_DO_ENSAIO = 70
/** Folga entre um bairro e outro da cidade grande: é nela que a tela mostra o que nasceu. */
const FOLGA_DA_OBRA = 40

export function criarMesa(estadoInicial) {
  const ouvintes = new Set()
  const passado = []
  const futuro = []
  let semente = 1
  /** A alça que está andando e a cidade de antes dela: o arrasto inteiro é um passo só. */
  let ensaio = null
  let obra = 0

  const mesa = {
    estado: estadoInicial,
    ferramenta: 'mover',
    escolhido: null,
    recado: null,
    /** O que a próxima coisa nova vai ter. */
    novo: { bairro: { escolhas: { ...ESCOLHAS_PADRAO }, paleta: 'barro' }, rua: { ...RUA_PADRAO }, muralha: { ...MURALHA_PADRAO } },
    escutar: (f) => ouvintes.add(f),
    podeDesfazer: () => passado.length > 0,
    podeRefazer: () => futuro.length > 0,

    pegar(ferramenta) {
      fecharEnsaio()
      mesa.ferramenta = ferramenta
      if (ferramenta !== 'mover') mesa.escolhido = null
      mesa.recado = null
      avisar('ferramenta')
    },
    escolher(coisa) {
      fecharEnsaio()
      mesa.escolhido = coisa
      mesa.recado = null
      avisar('escolha')
    },
    dizer(texto, tom = '') {
      mesa.recado = { texto, tom }
      avisar('recado')
    },

    porBairro: (contorno, onde) => gesto((e) => porBairro(e, contorno, { semente: outraSemente(), ...mesa.novo.bairro }), { tipo: 'bairro', onde }),
    porRua: (traco, onde) => gesto((e) => porRua(e, traco, mesa.novo.rua), { tipo: 'rua', onde }),
    porMuralha: (traco, onde) => gesto((e) => porMuralha(e, traco, mesa.novo.muralha), { tipo: 'muralha', onde }),
    apagar(coisa, onde) {
      const texto = { casa: 'Casa apagada. O lote fica vazio até você encher os vazios do bairro.', rua: 'Rua apagada.', muralha: 'Muralha apagada.', bairro: 'Bairro apagado.' }[coisa.tipo]
      gesto((e) => apagar(e, coisa), { onde, texto })
    },
    abrir(n, aberta) {
      fecharEnsaio()
      const casa = mesa.estado.casas.find((c) => lugarDaCasa(c).n === n)
      if (!casa || estaAberta(casa) === aberta) return
      const { x, y } = lugarDaCasa(casa)
      gesto((e) => abrirCasa(e, n, aberta), { onde: { x, y }, dura: 300, texto: aberta ? 'Casa aberta: só você vê os cômodos.' : 'Telhado fechado.' })
    },
    sortear(id) {
      gesto((e) => sortearDeNovo(e, id, outraSemente()), { onde: meioDoBairro(id), texto: 'Sorteio novo: as casas abertas e os lotes vazios ficaram.' })
    },
    encherVazios(id) {
      gesto((e) => encherVazios(e, id), { onde: meioDoBairro(id) })
    },

    /** Um botão ou um clique num controle: vale um passo do desfazer. */
    mudar(tipo, id, muda) {
      const antes = mesa.estado
      gesto((e) => aplicar(e, tipo, id, muda), { texto: null })
      if (muda.patio !== undefined && mesa.estado !== antes) mesa.dizer(contarPatios(id, muda.patio, antes))
    },
    /** O controle deslizante andando: mostra na hora, sem empilhar. */
    experimentar(tipo, id, muda) {
      pararAObra()
      const alca = `${tipo} ${id} ${Object.keys(muda)}`
      if (ensaio && ensaio.alca !== alca) fecharEnsaio()
      ensaio ??= { alca, antes: mesa.estado }
      clearTimeout(ensaio.relogio)
      const este = ensaio
      este.calcular = () => aplicar(este.antes, tipo, id, muda)
      este.feito = null
      este.relogio = setTimeout(() => {
        este.feito = este.calcular()
        mesa.estado = este.feito.estado
        avisar('cidade')
      }, ESPERA_DO_ENSAIO)
    },
    /** O controle parou: agora sim é um passo. */
    firmar(tipo, id, muda) {
      mesa.experimentar(tipo, id, muda)
      fecharEnsaio()
    },
    fecharEnsaio,

    desfazer: () => voltar(passado, futuro, 'Desfeito.'),
    refazer: () => voltar(futuro, passado, 'Refeito.'),

    comecarVazio() {
      trocarTudo(criarEstado(mesa.estado.largura, mesa.estado.altura, outraSemente()), 'Mapa vazio. Puxe uma rua ou contorne um bairro.')
    },
    cidadePronta() {
      const s = outraSemente()
      trocarTudo(cenaPronta(s), 'Outra cidade pronta. Ctrl+Z traz a de antes.')
    },
    /** Umas 3.000 casas num mapa maior, um bairro por vez, com a conta na barra. É um passo só do desfazer. */
    encherTudo() {
      fecharEnsaio()
      pararAObra()
      empilhar(mesa.estado)
      mesa.escolhido = null
      const bairros = cidadeGrande(outraSemente())
      const passo = () => {
        const { value, done } = bairros.next()
        const conta = casas((value ?? mesa.estado).casas.length)
        if (done) obra = 0
        else {
          mesa.estado = value
          obra = setTimeout(passo, FOLGA_DA_OBRA)
        }
        mesa.recado = { texto: done ? `Pronta: ${conta}. Ctrl+Z traz a cidade de antes.` : `Enchendo a cidade: ${conta}...`, tom: '' }
        avisar(done ? 'recado' : 'cidade')
      }
      passo()
    },
    pararAObra,
  }
  return mesa

  function pararAObra() {
    clearTimeout(obra)
    obra = 0
  }

  function avisar(oQue, efeito = null) {
    for (const f of ouvintes) f(oQue, efeito)
  }

  function outraSemente() {
    semente += 1
    return Math.floor(sorte(semente, 4242) * 1e6)
  }

  function aplicar(estado, tipo, id, muda) {
    if (tipo === 'bairro') return muda.paleta ? mudarPaleta(estado, id, muda.paleta) : mudarEscolhas(estado, id, muda)
    return tipo === 'rua' ? mudarRua(estado, id, muda) : mudarMuralha(estado, id, muda)
  }

  /** Bairro apertado não tem onde pôr pátio: sem dizer isso, o botão parecia quebrado. */
  function contarPatios(id, ligou, antes) {
    const estado = ligou ? mesa.estado : antes
    const { contorno } = estado.bairros.find((b) => b.id === id)
    const n = quintaisDoEstado(estado).filter((e) => e.tipo === 'patio' && dentroDoContorno(contorno, e.x, e.y)).length
    if (!n) return ligou ? 'Pátio ligado, mas não sobra espaço neste bairro. Deixe as casas mais espaçadas para ele aparecer.' : 'Pátio desligado. Este bairro não tinha nenhum.'
    if (ligou) return n === 1 ? '1 pátio apareceu.' : `${n} pátios apareceram.`
    return n === 1 ? '1 pátio virou pomar.' : `${n} pátios viraram pomar.`
  }

  function meioDoBairro(id) {
    const b = mesa.estado.bairros.find((v) => v.id === id)
    if (!b) return null
    return { x: b.contorno.reduce((s, p) => s + p[0], 0) / b.contorno.length, y: b.contorno.reduce((s, p) => s + p[1], 0) / b.contorno.length }
  }

  function empilhar(estado) {
    pararAObra()
    passado.push(estado)
    if (passado.length > PASSOS_GUARDADOS) passado.shift()
    futuro.length = 0
  }

  /**
   * O ensaio da alça vira um passo, ou volta tudo se o valor é o de antes. O navegador não manda `change` da alça que
   * foi e voltou: por isso todo gesto fecha o ensaio antes de partir da cidade, senão a alça seguinte o apagaria.
   */
  function fecharEnsaio() {
    if (!ensaio) return
    const { antes, calcular, feito, relogio } = ensaio
    clearTimeout(relogio)
    ensaio = null
    const mostrava = mesa.estado
    const r = feito || calcular()
    mesa.estado = antes
    if (r.estado !== antes) gesto(() => r, { texto: null })
    else if (mostrava !== antes) avisar('cidade')
  }

  /** `faz` recebe a cidade de agora e devolve a de depois: assim nenhum gesto parte de uma cidade velha. */
  function gesto(faz, { tipo = null, onde = null, dura = 540, texto }) {
    fecharEnsaio()
    const r = faz(mesa.estado)
    if (r.estado === mesa.estado) {
      if (r.avisos.length) mesa.dizer(r.avisos.join(' '), 'ruim')
      return
    }
    empilhar(mesa.estado)
    mesa.estado = r.estado
    if (tipo) mesa.escolhido = { tipo, id: r.id }
    else soltarOQueSumiu()
    if (r.avisos.length) mesa.recado = { texto: r.avisos.join(' '), tom: 'ruim' }
    else mesa.recado = texto === null ? null : { texto: texto || contar(r), tom: '' }
    avisar('cidade', onde ? { ...onde, dura } : null)
  }

  function casas(n) {
    return n === 1 ? '1 casa' : `${n.toLocaleString('pt-BR')} casas`
  }
  function contar({ saiu, nasceu }) {
    if (!saiu.length && !nasceu.length) return 'Feito. Nenhuma casa mudou.'
    if (!saiu.length) return `${casas(nasceu.length)} ${nasceu.length === 1 ? 'nasceu' : 'nasceram'}.`
    if (!nasceu.length) return `${casas(saiu.length)} ${saiu.length === 1 ? 'abriu' : 'abriram'} espaço. O resto ficou no lugar.`
    return `${casas(saiu.length)} ${saiu.length === 1 ? 'abriu' : 'abriram'} espaço e ${nasceu.length} ${nasceu.length === 1 ? 'nasceu' : 'nasceram'} na beira. O resto ficou no lugar.`
  }

  function soltarOQueSumiu() {
    const e = mesa.escolhido
    if (!e) return
    const lista = { bairro: mesa.estado.bairros, rua: mesa.estado.ruas, muralha: mesa.estado.muralhas }[e.tipo]
    const existe = e.tipo === 'casa' ? mesa.estado.casas.some((c) => lugarDaCasa(c).n === e.id) : lista.some((v) => v.id === e.id)
    if (!existe) mesa.escolhido = null
  }

  function voltar(de, para, texto) {
    fecharEnsaio()
    if (!de.length) return
    pararAObra()
    para.push(mesa.estado)
    mesa.estado = de.pop()
    soltarOQueSumiu()
    mesa.recado = { texto, tom: '' }
    avisar('cidade')
  }

  function trocarTudo(estado, texto) {
    fecharEnsaio()
    empilhar(mesa.estado)
    mesa.estado = estado
    mesa.escolhido = null
    mesa.recado = { texto, tom: '' }
    avisar('cidade')
  }
}
