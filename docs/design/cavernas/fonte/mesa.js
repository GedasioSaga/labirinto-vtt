/**
 * A MESA: o estado da página do mestre. Guarda a caverna, a ferramenta na mão, o que está escolhido e a pilha do
 * desfazer (um passo por gesto). Não conhece tela nem painel: os dois escutam e chamam.
 */
import { AGUA, ALTO, criarEstado } from './caverna.js'
import { fazerCaverna } from './cavernaPronta.js'
import { sorte } from './contas.js'
import {
  LARGURAS_DO_TUNEL, LARGURA_DA_FICHA, LIGACOES, LUZES,
  apagar, cavar, comecaNaRocha, comecaNoAbismo, encher, mudarAparencia, mudarCoisa, oQueSaiu, porAbismo, porLigacao, porLiquido, porLuz, porNivel, porSalao, porTunel, preverLigacao, soFresta, sortearVisual,
} from './gestos.js'

const PASSOS_GUARDADOS = 80
/** Trocar a rocha repinta tudo o que está na tela: o ensaio espera a alça dar uma trégua. */
const ESPERA_DO_ENSAIO = 70
/** Tempo de trabalho por fatia ao fazer uma caverna pronta, para a tela nunca segurar. */
const FATIA = 12

const agora = () => performance.now()

export function criarMesa(estadoInicial) {
  const ouvintes = new Set()
  const passado = []
  const futuro = []
  let semente = 1
  /** A alça que está andando e a caverna de antes dela: o arrasto inteiro é um passo só. */
  let ensaio = null
  /** A pincelada em andamento: a caverna de antes dela, se cava rocha e se só enche o abismo. */
  let pincelada = null
  let obra = 0

  const mesa = {
    estado: estadoInicial,
    ferramenta: 'mover',
    escolhido: null,
    recado: null,
    /** O que a próxima coisa nova vai ter. */
    novo: {
      pincel: 3, nivel: ALTO, liquido: AGUA, colunas: 'poucas', tunel: LARGURAS_DO_TUNEL[1],
      ponte: 'madeira', larguraDaPonte: Object.fromEntries(Object.entries(LIGACOES).map(([tipo, l]) => [tipo, l.largura])),
      luz: 'tocha', luzes: Object.fromEntries(Object.entries(LUZES).map(([tipo, { nome, ...l }]) => [tipo, { ...l }])),
    },
    escutar: (f) => ouvintes.add(f),
    podeDesfazer: () => passado.length > 0,
    podeRefazer: () => futuro.length > 0,

    pegar(ferramenta) {
      fecharEnsaio()
      mesa.soltarPincel()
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
      if (mesa.recado && mesa.recado.texto === texto) return
      mesa.recado = { texto, tom }
      avisar('recado')
    },
    calar() {
      if (!mesa.recado) return
      mesa.recado = null
      avisar('recado')
    },
    /** Muda o que a próxima coisa nova vai ter. */
    preparar(muda) {
      Object.assign(mesa.novo, muda)
      avisar('escolha')
    },

    /** Um pedaço da pincelada: a caverna muda na hora, e o desfazer só guarda o traço inteiro. */
    pincelar(pontos, enchendo) {
      fecharEnsaio()
      pararAObra()
      const { pincel, nivel, liquido } = mesa.novo
      pincelada ??= { antes: mesa.estado, cava: comecaNaRocha(mesa.estado, pontos), noAbismo: comecaNoAbismo(mesa.estado, pontos) }
      const { cava, noAbismo } = pincelada
      const e = mesa.estado
      const faz = {
        cavar: () => (enchendo ? encher(e, pontos, pincel) : cavar(e, pontos, pincel)),
        encher: () => encher(e, pontos, pincel),
        nivel: () => porNivel(e, pontos, pincel, nivel, cava),
        abismo: () => porAbismo(e, pontos, pincel, cava),
        agua: () => porLiquido(e, pontos, pincel, liquido, cava, noAbismo),
      }
      const r = faz[mesa.ferramenta]()
      if (r.estado === e) {
        pincelada.motivo = r.avisos[0]
        return
      }
      mesa.estado = r.estado
      soltarOQueSumiu()
      const [x, y] = pontos[pontos.length - 1]
      avisar('caverna', { x, y, vivo: true })
    },
    soltarPincel() {
      if (!pincelada) return
      const { antes, motivo } = pincelada
      pincelada = null
      if (mesa.estado === antes) {
        if (motivo) mesa.dizer(motivo)
        return
      }
      empilhar(antes)
      const avisos = oQueSaiu(antes, mesa.estado)
      if (mesa.ferramenta === 'cavar' && mesa.novo.pincel < LARGURA_DA_FICHA && soFresta(antes, mesa.estado)) avisos.push('Estreito demais para a ficha passar. Use o pincel a partir de 1,5 quadrado.')
      mesa.recado = avisos.length ? { texto: avisos.join(' '), tom: 'ruim' } : null
      avisar('recado')
    },
    /** Esc no meio da pincelada: volta como estava. */
    largarPincel() {
      if (!pincelada) return false
      mesa.estado = pincelada.antes
      pincelada = null
      avisar('caverna')
      return true
    },

    /** O que o gesto faria, sem fazer: a prévia usa a mesma conta. */
    prever(pontos) {
      if (mesa.ferramenta === 'salao') return porSalao(mesa.estado, pontos, { colunas: mesa.novo.colunas })
      return porTunel(mesa.estado, pontos, mesa.novo.tunel)
    },
    preverPonte: (a, b) => preverLigacao(mesa.estado, mesa.novo.ponte, a, b, mesa.novo.larguraDaPonte[mesa.novo.ponte]),
    porSalao: (contorno, onde) => gesto((e) => porSalao(e, contorno, { colunas: mesa.novo.colunas }), { onde, texto: 'Salão aberto.' }),
    porTunel: (traco, onde) => gesto((e) => porTunel(e, traco, mesa.novo.tunel), { onde, texto: 'Túnel aberto.' }),
    porPonte(a, b) {
      const tipo = mesa.novo.ponte
      gesto((e) => porLigacao(e, tipo, a, b, mesa.novo.larguraDaPonte[tipo]), { onde: { x: b[0], y: b[1] }, dura: 320, texto: `${LIGACOES[tipo].nome}: pronta para passar.` })
    },
    porLuz(x, y) {
      const tipo = mesa.novo.luz
      gesto((e) => porLuz(e, tipo, x, y, mesa.novo.luzes[tipo]), { onde: { x, y }, dura: 360, texto: `${LUZES[tipo].nome} no lugar.` })
    },
    apagar(coisa, onde = null) {
      const texto = { ligacao: 'Ligação apagada.', luz: 'Luz apagada.', objeto: 'Objeto apagado.', liquido: 'Poça seca.' }[coisa.tipo]
      gesto((e) => apagar(e, coisa), { onde, texto })
    },
    sortear: () => gesto((e) => sortearVisual(e, 1 + Math.floor(sorte(outraSemente(), 7) * 65535)), { texto: 'Dobras, pedras e plantas novas. O que você cavou não mudou.' }),

    /** Um botão ou um clique num controle: vale um passo do desfazer. */
    mudar: (tipo, id, muda) => gesto((e) => aplicar(e, tipo, id, muda), { texto: null }),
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
        avisar('caverna')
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

    comecarCheio() {
      trocarTudo({ ...criarEstado(mesa.estado.largura, mesa.estado.altura, 1 + Math.floor(sorte(outraSemente(), 7) * 65535)), aparencia: mesa.estado.aparencia }, 'Tudo é rocha. Pegue Cavar e comece por onde quiser.')
    },
    /** Uma caverna pronta, em fatias: a tela continua andando enquanto ela se faz. */
    cavernaPronta(tipo) {
      fecharEnsaio()
      pararAObra()
      const feita = fazerCaverna(tipo, outraSemente())
      mesa.dizer('Cavando...')
      const passo = () => {
        const ate = agora() + FATIA
        for (;;) {
          const { value, done } = feita.next()
          if (done) {
            obra = 0
            trocarTudo(value, 'Outra caverna pronta. Ctrl+Z traz a de antes.')
            return
          }
          if (agora() > ate) break
        }
        obra = setTimeout(passo, 0)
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
    return tipo === 'aparencia' ? mudarAparencia(estado, muda) : mudarCoisa(estado, tipo, id, muda)
  }

  function empilhar(estado) {
    pararAObra()
    passado.push(estado)
    if (passado.length > PASSOS_GUARDADOS) passado.shift()
    futuro.length = 0
  }

  /**
   * O ensaio da alça vira um passo, ou volta tudo se o valor é o de antes. O navegador não manda `change` da alça que
   * foi e voltou: por isso todo gesto fecha o ensaio antes de partir da caverna, senão a alça seguinte o apagaria.
   */
  function fecharEnsaio() {
    if (!ensaio) return
    const { antes, calcular, feito, relogio } = ensaio
    clearTimeout(relogio)
    ensaio = null
    const r = feito || calcular()
    const aVista = mesa.estado
    mesa.estado = antes
    if (r.estado !== antes) gesto(() => r, { texto: null })
    // Foi e voltou ao mesmo valor: não é um passo, mas a tela pode ter ficado no meio do caminho.
    else if (aVista !== antes) avisar('caverna')
  }

  /** `faz` recebe a caverna de agora e devolve a de depois: assim nenhum gesto parte de uma caverna velha. */
  function gesto(faz, { onde = null, dura = 540, texto }) {
    fecharEnsaio()
    const r = faz(mesa.estado)
    if (r.estado === mesa.estado) {
      if (r.avisos.length) mesa.dizer(r.avisos.join(' '), 'ruim')
      return
    }
    empilhar(mesa.estado)
    mesa.estado = r.estado
    soltarOQueSumiu()
    if (r.avisos.length) mesa.recado = { texto: r.avisos.join(' '), tom: 'ruim' }
    else mesa.recado = texto ? { texto, tom: '' } : null
    avisar('caverna', onde ? { ...onde, dura } : null)
  }

  function soltarOQueSumiu() {
    const e = mesa.escolhido
    if (!e) return
    const lista = { ligacao: mesa.estado.ligacoes, luz: mesa.estado.luzes, objeto: mesa.estado.objetos }[e.tipo]
    if (!lista || !lista.some((v) => v.id === e.id)) mesa.escolhido = null
  }

  function voltar(de, para, texto) {
    fecharEnsaio()
    mesa.soltarPincel()
    if (!de.length) return
    pararAObra()
    para.push(mesa.estado)
    mesa.estado = de.pop()
    soltarOQueSumiu()
    mesa.recado = { texto, tom: '' }
    avisar('caverna')
  }

  function trocarTudo(estado, texto) {
    fecharEnsaio()
    empilhar(mesa.estado)
    mesa.estado = estado
    mesa.escolhido = null
    mesa.recado = { texto, tom: '' }
    avisar('caverna')
  }
}
