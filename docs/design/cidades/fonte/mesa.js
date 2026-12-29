/**
 * A MESA: o estado da página do mestre. Guarda a cidade, a ferramenta na mão, o que está escolhido e a pilha do
 * desfazer (um passo por gesto). Não conhece tela nem painel: os dois escutam e chamam.
 */
import { sorte } from './contas.js'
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
  /** A cidade de antes do controle deslizante começar a andar: o gesto inteiro é um passo só. */
  let antesDeExperimentar = null
  let ensaio = 0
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
      mesa.ferramenta = ferramenta
      if (ferramenta !== 'mover') mesa.escolhido = null
      mesa.recado = null
      avisar('ferramenta')
    },
    escolher(coisa) {
      mesa.escolhido = coisa
      mesa.recado = null
      avisar('escolha')
    },
    dizer(texto, tom = '') {
      mesa.recado = { texto, tom }
      avisar('recado')
    },

    porBairro: (contorno, onde) => gesto(porBairro(mesa.estado, contorno, { semente: outraSemente(), ...mesa.novo.bairro }), { tipo: 'bairro', onde }),
    porRua: (traco, onde) => gesto(porRua(mesa.estado, traco, mesa.novo.rua), { tipo: 'rua', onde }),
    porMuralha: (traco, onde) => gesto(porMuralha(mesa.estado, traco, mesa.novo.muralha), { tipo: 'muralha', onde }),
    apagar(coisa, onde) {
      const r = apagar(mesa.estado, coisa)
      const texto = { casa: 'Casa apagada. O lote fica vazio até você encher os vazios do bairro.', rua: 'Rua apagada.', muralha: 'Muralha apagada.', bairro: 'Bairro apagado.' }[coisa.tipo]
      gesto(r, { onde, texto })
    },
    abrir(n, aberta) {
      const casa = mesa.estado.casas.find((c) => lugarDaCasa(c).n === n)
      if (!casa || estaAberta(casa) === aberta) return
      const { x, y } = lugarDaCasa(casa)
      gesto(abrirCasa(mesa.estado, n, aberta), { onde: { x, y }, dura: 300, texto: aberta ? 'Casa aberta: só você vê os cômodos.' : 'Telhado fechado.' })
    },
    sortear(id) {
      gesto(sortearDeNovo(mesa.estado, id, outraSemente()), { onde: meioDoBairro(id), texto: 'Sorteio novo: as casas abertas e os lotes vazios ficaram.' })
    },
    encherVazios(id) {
      gesto(encherVazios(mesa.estado, id), { onde: meioDoBairro(id) })
    },

    /** Um botão ou um clique num controle: vale um passo do desfazer. */
    mudar(tipo, id, muda) {
      gesto(aplicar(mesa.estado, tipo, id, muda), { texto: null })
    },
    /** O controle deslizante andando: mostra na hora, sem empilhar. */
    experimentar(tipo, id, muda) {
      pararAObra()
      antesDeExperimentar ??= mesa.estado
      clearTimeout(ensaio)
      ensaio = setTimeout(() => {
        mesa.estado = aplicar(antesDeExperimentar, tipo, id, muda).estado
        avisar('cidade')
      }, ESPERA_DO_ENSAIO)
    },
    /** O controle parou: agora sim é um passo. */
    firmar(tipo, id, muda) {
      clearTimeout(ensaio)
      const antes = antesDeExperimentar ?? mesa.estado
      antesDeExperimentar = null
      mesa.estado = antes
      const r = aplicar(antes, tipo, id, muda)
      // A alça voltou para onde estava: não é um passo, mas a tela ainda mostra o ensaio.
      if (r.estado === antes) avisar('cidade')
      else gesto(r, { texto: null })
    },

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

  function gesto(r, { tipo = null, onde = null, dura = 620, texto }) {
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
    if (!de.length) return
    pararAObra()
    para.push(mesa.estado)
    mesa.estado = de.pop()
    soltarOQueSumiu()
    mesa.recado = { texto, tom: '' }
    avisar('cidade')
  }

  function trocarTudo(estado, texto) {
    empilhar(mesa.estado)
    mesa.estado = estado
    mesa.escolhido = null
    mesa.recado = { texto, tom: '' }
    avisar('cidade')
  }
}
