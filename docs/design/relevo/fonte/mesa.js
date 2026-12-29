/**
 * A MESA: o estado da página do mestre. Guarda o relevo, a ferramenta na mão, o que está escolhido, o jeito de ver e a
 * pilha do desfazer (um passo por gesto). Não conhece tela nem painel: os dois escutam e chamam.
 */
import { CENAS, mapaGrande, mapaVazio } from './cenas.js'
import {
  MONTANHA_PADRAO, PENHASCO_PADRAO,
  apagar, guardarFicha, levar, malhaDe, mudarForma, mudarMapa, outraSemente, passarPincel, pintar, porLago, porMontanha, porPassagem, porPenhasco, porRio, sortearDeNovo,
} from './relevo.js'

const PASSOS_GUARDADOS = 80
/** O ensaio espera a alça dar uma trégua: refazer o mapa grande leva quase um décimo de segundo. */
const ESPERA_DO_ENSAIO = 60
const APAGADO = {
  montanha: 'Montanha apagada.', penhasco: 'Penhasco apagado.', passagem: 'Passagem apagada.', ponte: 'Ponte apagada.', rio: 'Rio apagado.', lago: 'Lago apagado.', pincel: 'Pincelada apagada.', peca: 'Objeto apagado.',
}

export function criarMesa(idDaCena) {
  const ouvintes = new Set()
  const passado = []
  const futuro = []
  const abertura = CENAS.find((c) => c.id === idDaCena)
  let sorteios = 0
  /** A alça (ou o pincel) que está andando e o relevo de antes dela: o arrasto inteiro é um passo só. */
  let ensaio = null

  const mesa = {
    estado: abertura.fazer(),
    ferramenta: 'mover',
    escolhido: null,
    recado: null,
    /** Como se vê: nada disto entra no desfazer. */
    olhar: { vista: abertura.vista, paralaxe: true, numeros: false },
    /** O que a próxima coisa nova vai ter. */
    novo: {
      montanha: { ...MONTANHA_PADRAO, raio: 13 },
      altura: { desce: false, degrau: 2, tamanho: 6 },
      penhasco: { ...PENHASCO_PADRAO },
      passagem: { tipo: 'escada', largura: 2 },
      agua: { tipo: 'rio', largura: 3, tamanho: 5 },
      material: { material: 'pedra', tamanho: 5 },
    },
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
    olharDe(muda) {
      Object.assign(mesa.olhar, muda)
      avisar('olhar')
    },
    mudarNovo(tipo, muda) {
      Object.assign(mesa.novo[tipo], muda)
      avisar('escolha')
    },

    porMontanha: (x, y, raio, semente, onde) => gesto((e) => porMontanha(e, { ...mesa.novo.montanha, x, y, raio, semente }), { tipo: 'montanha', onde, texto: 'Montanha pronta. Puxe os controles ao lado para mudar.' }),
    porPenhasco: (traco, onde, lado) => gesto((e) => porPenhasco(e, traco, lado ? { ...mesa.novo.penhasco, lado } : mesa.novo.penhasco), { tipo: 'penhasco', onde, texto: 'Penhasco pronto. A tecla F vira o lado alto.' }),
    porPassagem: (a, b, onde) => gesto((e) => porPassagem(e, a, b, mesa.novo.passagem), { tipo: mesa.novo.passagem.tipo === 'pedra' || mesa.novo.passagem.tipo === 'corda' ? 'ponte' : 'passagem', onde, texto: 'Pronto: por aqui a ficha muda de andar.' }),
    porAgua: (traco, onde) => gesto((e) => (mesa.novo.agua.tipo === 'rio' ? porRio(e, traco, mesa.novo.agua) : porLago(e, traco, mesa.novo.agua)), { tipo: mesa.novo.agua.tipo, onde, texto: 'Lago pronto.' }),
    /** O pincel andando: mostra na hora, sem empilhar. */
    pincelar(traco, inverte) {
      const { desce, ...resto } = mesa.novo.altura
      ensaiar('pincel', (e) => passarPincel(e, traco, { ...resto, desce: desce !== inverte }), 120)
    },
    tingir: (traco) => ensaiar('tinta', (e) => pintar(e, traco, mesa.novo.material), 120),
    apagar: (coisa, onde) => gesto((e) => apagar(e, coisa), { onde, texto: APAGADO[coisa.tipo] }),
    levar: (coisa, x, y) => gesto((e) => levar(e, coisa, x, y), { texto: null }),
    /** A ficha que andou pela tela da jogadora: o passeio inteiro é um passo só. */
    guardarFicha: (ficha) => gesto((e) => guardarFicha(e, ficha), { texto: 'A ficha ficou onde a jogadora parou.' }),
    virar(id) {
      const f = achar(id)
      gesto((e) => mudarForma(e, id, { lado: -f.lado }), { onde: meio(f), texto: 'Virado: agora o outro lado é o alto.' })
    },
    sortear(id) {
      gesto((e) => sortearDeNovo(e, id, mesa.semente()), { onde: meio(achar(id)), texto: 'Sorteio novo: só esta montanha mudou.' })
    },
    semente() {
      sorteios += 1
      return outraSemente(mesa.estado, sorteios)
    },

    /** Um botão ou um clique num controle: vale um passo do desfazer. `id` nulo é o mapa. */
    mudar: (id, muda) => gesto((e) => aplicar(e, id, muda), { texto: null }),
    /** O controle deslizante andando: mostra na hora, sem empilhar. */
    experimentar: (id, muda) => ensaiar(`${id} ${Object.keys(muda)}`, (e) => aplicar(e, id, muda), ESPERA_DO_ENSAIO),
    /** O controle parou: agora sim é um passo. */
    firmar(id, muda) {
      mesa.experimentar(id, muda)
      fecharEnsaio()
    },
    fecharEnsaio,
    desistir,

    desfazer: () => voltar(passado, futuro, 'Desfeito.'),
    refazer: () => voltar(futuro, passado, 'Refeito.'),

    abrirCena(id) {
      const c = CENAS.find((v) => v.id === id)
      mesa.olhar.vista = c.vista
      trocarTudo(c.fazer(), `${c.nome}. Ctrl+Z traz o mapa de antes.`)
    },
    comecarVazio: () => trocarTudo(mapaVazio(mesa.semente()), 'Mapa vazio, só com as três fichas. Pegue Montanha, aperte no meio e puxe.'),
    abrirMapaGrande: () => trocarTudo(mapaGrande(), 'Mapa grande, 160 por 120. Ctrl+Z traz o mapa de antes.'),
  }
  return mesa

  function avisar(oQue, efeito = null) {
    for (const f of ouvintes) f(oQue, efeito)
  }
  function achar(id) {
    return mesa.estado.formas.find((f) => f.id === id)
  }
  function meio(f) {
    return f.linha ? { x: f.linha[Math.floor(f.linha.length / 2)][0], y: f.linha[Math.floor(f.linha.length / 2)][1] } : { x: f.x, y: f.y }
  }
  function aplicar(estado, id, muda) {
    return id === null ? mudarMapa(estado, muda) : mudarForma(estado, id, muda)
  }

  function empilhar(estado) {
    passado.push(estado)
    if (passado.length > PASSOS_GUARDADOS) passado.shift()
    futuro.length = 0
  }

  function ensaiar(alca, faz, espera) {
    if (ensaio && ensaio.alca !== alca) fecharEnsaio()
    ensaio ??= { alca, antes: mesa.estado, relogio: 0 }
    const este = ensaio
    este.calcular = () => faz(este.antes)
    este.feito = null
    // Não recomeça a espera a cada passo do mouse: o pincel repinta de tempos em tempos, não só quando para.
    este.relogio ||= setTimeout(() => {
      este.relogio = 0
      este.feito = este.calcular()
      mesa.estado = este.feito.estado
      avisar('relevo')
    }, espera)
  }

  /**
   * O ensaio vira um passo, ou volta tudo se o valor é o de antes. O navegador não manda `change` da alça que foi e
   * voltou: por isso todo gesto fecha o ensaio antes de partir do relevo, senão a alça seguinte o apagaria.
   */
  function fecharEnsaio() {
    if (!ensaio) return
    const { antes, calcular, feito, relogio } = ensaio
    clearTimeout(relogio)
    ensaio = null
    const mostrava = mesa.estado
    const r = feito || calcular()
    mesa.estado = antes
    if (r.estado !== antes || r.avisos.length) gesto(() => r, { texto: null })
    if (r.estado === antes && mostrava !== antes) avisar('relevo')
  }

  /** Esc no meio do gesto: tudo volta como estava e nada entra no desfazer. */
  function desistir() {
    if (!ensaio) return false
    clearTimeout(ensaio.relogio)
    mesa.estado = ensaio.antes
    ensaio = null
    avisar('relevo')
    return true
  }

  /** `faz` recebe o relevo de agora e devolve o de depois: assim nenhum gesto parte de um relevo velho. */
  function gesto(faz, { tipo = null, onde = null, dura = 420, texto }) {
    fecharEnsaio()
    const r = faz(mesa.estado)
    if (r.estado === mesa.estado) {
      if (r.avisos.length) mesa.dizer(r.avisos.join(' '), 'ruim')
      return false
    }
    empilhar(mesa.estado)
    mesa.estado = r.estado
    if (tipo) mesa.escolhido = { tipo, id: r.id }
    soltarOQueSumiu()
    if (r.avisos.length) mesa.recado = { texto: r.avisos.join(' '), tom: r.saiu.length || r.pelaMetade ? 'ruim' : '' }
    else mesa.recado = texto === null ? null : { texto, tom: '' }
    avisar('relevo', onde ? { ...onde, dura } : null)
    return true
  }

  function soltarOQueSumiu() {
    const e = mesa.escolhido
    if (!e) return
    const lista = e.tipo === 'ficha' ? mesa.estado.fichas : e.tipo === 'peca' ? mesa.estado.pecas : mesa.estado.formas
    if (!lista.some((v) => v.id === e.id)) mesa.escolhido = null
  }

  function voltar(de, para, texto) {
    fecharEnsaio()
    if (!de.length) return
    para.push(mesa.estado)
    mesa.estado = de.pop()
    soltarOQueSumiu()
    mesa.recado = { texto, tom: '' }
    avisar('relevo')
  }

  function trocarTudo(estado, texto) {
    fecharEnsaio()
    empilhar(mesa.estado)
    malhaDe(estado)
    mesa.estado = estado
    mesa.escolhido = null
    mesa.recado = { texto, tom: '' }
    avisar('olhar')
    avisar('mapa')
  }
}
