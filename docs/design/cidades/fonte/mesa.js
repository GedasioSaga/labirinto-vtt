/**
 * A MESA: o estado da página do mestre. Guarda a cidade, a ferramenta na mão, o que está escolhido e a pilha do
 * desfazer (um passo por gesto). Não conhece tela nem painel: os dois escutam e chamam.
 *
 * Quem faz a conta vem de fora: na página, um Worker que responde depois; nos testes, a conta na hora. Por isso os gestos
 * entram numa fila, um por vez, e cada um parte da cidade que o anterior deixou.
 */
import { sorte } from './contas.js'
import { ESCOLHAS_PADRAO, MURALHA_PADRAO, RUA_PADRAO, estaAberta, lugarDaCasa, paletasDoEstado } from './cidade.js'
import { contaNaHora } from './conta.js'
import { ESCOLHAS_DE_HOJE, nivelDoBairro } from './hoje/bairroDeHoje.js'
import { USOS } from './hoje/lotes.js'
import { CLASSES } from './hoje/vias.js'
import { usaFormato } from './formatos/qualFormato.js'
import { FEITIOS } from './ruas.js'
import { tipoDoEstado, tipoPeloId } from './tipos.js'
import { ESCOLHAS, comValor } from './escolhas/escolhas.js'
import { aparenciaDaAgua } from './escolhas/gestosDaCidade.js'
import { lerReceita, receitaEmTexto } from './escolhas/receita.js'
import { planoDasIlhas } from './ilhas/planoDasIlhas.js'
import { roupaDaClasse } from './imperio/gestosDoImperio.js'
import { MEIO_CANAL } from './imperio/planoDaCapital.js'
import { terrasDoEstado } from './ilhas/terras.js'

const PASSOS_GUARDADOS = 80
/** Refazer um bairro grande leva um décimo de segundo: o ensaio espera a alça dar uma trégua. */
const ESPERA_DO_ENSAIO = 70
/** Folga entre um bairro e outro da cidade grande: é nela que a tela mostra o que nasceu. */
const FOLGA_DA_OBRA = 40
/** Ferramentas que só existem onde há água. A capital sem canal também a pode ter: o primeiro traço a põe no mapa. */
export const DA_AGUA = ['agua', 'cais']
export const podeTerAgua = (estado) => Boolean(estado.agua || estado.monumentos)
/** E as que só existem onde há andares. */
export const DO_ALTO = ['terreno']
/** E as que só existem na capital. Nela o cais não entra: o canal já nasce com o dele. */
export const DO_IMPERIO = ['monumento']
export const FORA_DO_IMPERIO = ['cais']
const APAGADO = { casa: 'Casa apagada. O lote fica vazio até você encher os vazios do bairro.', rua: 'Rua apagada.', muralha: 'Muralha apagada.', bairro: 'Bairro apagado.', farol: 'Farol apagado.', ruina: 'Ruína apagada.', naufragio: 'Naufrágio apagado.', vigia: 'Torre de vigia apagada.', menagem: 'Torre do castelo apagada.', sineira: 'Torre do sino apagada.', mina: 'Mina apagada.', fornalha: 'Fornalha apagada.', claraboia: 'Abertura do teto fechada: a luz do dia não entra mais por ali.', moinho: 'Moinho apagado.', ilha: 'Ilha apagada.', aqueduto: 'Aqueduto apagado.' }

const APAGADO_DE_HOJE = { casa: 'Construção apagada. O lote fica vazio até você encher os vazios do bairro.', muralha: 'Escudo apagado.', bairro: 'Bairro apagado. Rua que serve outro bairro fica.' }
/** O que a próxima coisa nova vai ter, em cada cidade de hoje. */
const novoDeHoje = () => Object.fromEntries(Object.entries(USOS).map(([tema, usos]) => {
  const [uso, { altura }] = Object.entries(usos)[0]
  return [tema, { bairro: { uso, nivel: 0, escolhas: { ...ESCOLHAS_DE_HOJE, altura } }, rua: { via: 'rua' } }]
}))

/** O bairro e a rua que nascem em cada cidade do alto, e o que a ferramenta dos andares faz. */
const novoDoAlto = () => ({
  montanha: { bairro: { escolhas: { ...ESCOLHAS_PADRAO, aperto: 0.86, torto: 0.45 }, paleta: 'serra' }, rua: { ...RUA_PADRAO }, terreno: { faz: 'puxar', tamanho: 14 } },
  caverna: { bairro: { escolhas: { ...ESCOLHAS_PADRAO }, paleta: 'laje' }, rua: { ...RUA_PADRAO }, terreno: { faz: 'alargar', tamanho: 18 } },
})
/**
 * O que nasce na capital. A roupa do bairro é a do estilo que está na mesa; o traço de água tem a largura e a beira de
 * pedra do canal, e é só dela: a pedra não passa para o mar das outras cidades.
 */
const novoDoImperio = () => ({ bairro: { classe: 'artesaos' }, rua: { ...RUA_PADRAO, via: 'rua' }, monumento: { tipo: 'templo' }, agua: { faz: 'agua', jeito: 'pincel', tamanho: MEIO_CANAL * 2, beira: 'cais' } })
/** O que cada cidade escolhe inteira. A moderna e a sci-fi dividem a mesma noite; o escuro da caverna é outro. */
const DO_MAR = ['jeito', 'estilo', 'terreno', 'chao', 'hora', 'luz', 'agua']
const GOSTOS = { deHoje: ['noite', 'luz', 'terreno', 'chao'], montanhosa: ['neve', 'terreno', 'hora', 'luz'], subterranea: ['noite', 'luz', 'fundo'], murada: ['jeito', 'estilo', 'terreno', 'chao', 'hora', 'luz'], costeira: DO_MAR, arquipelago: DO_MAR, imperio: ['jeito', 'terreno', 'chao', 'hora', 'luz', 'agua'] }
const gostoDoTipo = ({ deHoje, id }) => (deHoje ? 'deHoje' : id)

/** O erro de quem escuta a mesa continua aparecendo como erro da página, só que fora da vez do gesto. */
const jogarDepois = (erro) => setTimeout(() => { throw erro })

export function criarMesa(estadoInicial, conta = contaNaHora(), aoQuebrar = jogarDepois) {
  const ouvintes = new Set()
  const passado = []
  const futuro = []
  let semente = 1
  /** A alça que está andando e a cidade de antes dela (`null` até os gestos anteriores acabarem): o arrasto inteiro é um passo só. */
  let ensaio = null
  /** A cidade que está enchendo: `{ casas, parte }`. */
  let obra = null
  /** O que ele deixou escolhido em cada `GOSTOS`: trocar de cidade não apaga. */
  const gostos = {}
  /** A moderna e a sci-fi dividem a noite e a luz, mas cada uma tem as suas escolhas. */
  const jeitosDeHoje = {}
  const fila = []
  let ocupada = false

  const mesa = {
    estado: estadoInicial,
    ferramenta: 'mover',
    /** O clique na muralha escolhida põe e tira arma, em vez de escolher outra coisa. */
    armando: false,
    escolhido: null,
    recado: null,
    /** O que a próxima coisa nova vai ter. */
    novo: { bairro: { escolhas: { ...ESCOLHAS_PADRAO }, paleta: 'barro' }, rua: { ...RUA_PADRAO }, muralha: { ...MURALHA_PADRAO }, agua: { faz: 'agua', jeito: 'pincel', tamanho: 14, beira: 'praia' }, cais: { feitio: 'cais' }, hoje: novoDeHoje(), alto: novoDoAlto(), imperio: novoDoImperio() },
    /** O bairro e a rua que a próxima ferramenta põe, na cidade que está na mesa. */
    novoDaqui: doTema,
    terrenoNovo: () => doTema().terreno,
    aguaNova: () => doTema().agua || mesa.novo.agua,
    /** Por rua, quantas ladeiras ou escadarias ela tem e o tamanho das pontes: quem sabe é a conta. */
    passagens: {},
    /** A via que a ferramenta Rua puxa nas cidades de hoje. */
    viaNova: () => mesa.novo.hoje[mesa.estado.tema].rua.via,
    escutar: (f) => ouvintes.add(f),
    /** Quantas casas o botão de encher põe. */
    casasDaObra: 5000,
    obra: () => obra,
    tipo: () => tipoDoEstado(mesa.estado),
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

    porBairro: (contorno, onde) => gesto('porBairro', [contorno, { semente: outraSemente(), ...doTema().bairro }], { tipo: 'bairro', onde }),
    porRua: (traco, onde) => gesto('porRua', [traco, { ...doTema().rua }], { tipo: tipoDaVia(), onde }),
    porMuralha: (traco, onde) => gesto('porMuralha', [traco, { ...mesa.novo.muralha }], { tipo: 'muralha', onde }),
    porAgua: (traco, onde) => gesto('porAgua', [traco, { ...mesa.aguaNova() }], { onde }),
    porTerreno: (traco, onde) => gesto('porTerreno', [traco, { ...mesa.terrenoNovo() }], { onde }),
    porCais: (traco, onde) => gesto('porCais', [traco, { ...mesa.novo.cais }], { tipo: 'rua', onde }),
    porMonumento: (x, y) => gesto('porMonumento', [doTema().monumento.tipo, x, y], { tipo: 'monumento', onde: { x, y } }),
    porMarco: (tipo, x, y) => gesto('porMarco', [tipo, x, y], { tipo: 'marco', onde: { x, y }, texto: 'Farol no lugar.' }),
    apagar(coisa, onde) {
      if (coisa.tipo === 'agua') {
        mesa.dizer('Para tirar a água, pinte terra por cima com a ferramenta Água.')
        return
      }
      if (mesa.estado.tema) {
        const via = { rua: mesa.estado.ruas, elevada: mesa.estado.elevadas, rio: mesa.estado.aguas }[coisa.tipo]
        gesto('apagar', [coisa], { onde, texto: via ? `${CLASSES[via.find((v) => v.id === coisa.id).classe].nome}: saiu do mapa.` : coisa.tipo === 'bairro' && nivelDoBairro(mesa.estado, coisa.id) ? 'Plataforma apagada, com as passarelas que se apoiavam nela.' : APAGADO_DE_HOJE[coisa.tipo] })
        return
      }
      const lista = { rua: mesa.estado.ruas, marco: mesa.estado.marcos }[coisa.tipo]
      const dela = lista && lista.find((v) => v.id === coisa.id)
      const texto = dela && dela.feitio ? `${FEITIOS[dela.feitio].nome}: apagado.` : APAGADO[coisa.tipo === 'marco' ? dela.tipo : coisa.tipo]
      gesto('apagar', [coisa], { onde, texto })
    },
    abrir(n, aberta) {
      fecharEnsaio()
      const casa = mesa.estado.casas.find((c) => lugarDaCasa(c).n === n)
      if (!casa || estaAberta(casa) === aberta) return
      const { x, y } = lugarDaCasa(casa)
      gesto('abrirCasa', [n, aberta], { onde: { x, y }, dura: 300, texto: !aberta ? 'Telhado fechado.' : mesa.estado.tema ? 'Aberta: só você vê os cômodos.' : 'Casa aberta: só você vê os cômodos.' })
    },
    sortear(id) {
      gesto('sortearDeNovo', [id, outraSemente()], { onde: meioDoBairro(id), texto: mesa.estado.tema ? 'Sorteio novo no bairro.' : 'Sorteio novo: as casas abertas e os lotes vazios ficaram.' })
    },
    encherVazios(id) {
      gesto('encherVazios', [id], { onde: meioDoBairro(id) })
    },

    /** Um botão ou um clique num controle: vale um passo do desfazer. */
    mudar: (tipo, id, muda) => gesto('mudar', [tipo, id, muda], { texto: muda.patio === undefined ? null : ({ patios }) => dizerDosPatios(patios, muda.patio) }),
    /** O controle deslizante andando: mostra na hora, sem empilhar. */
    experimentar(tipo, id, muda) {
      mesa.pararAObra()
      const alca = `${tipo} ${id} ${Object.entries(muda).map(([k, v]) => (v && typeof v === 'object' ? `${k}.${Object.keys(v)}` : k))}`
      if (ensaio && ensaio.alca !== alca) fecharEnsaio()
      ensaio ??= abrirEnsaio(alca)
      Object.assign(ensaio, { args: [tipo, id, muda], feito: null })
      clearTimeout(ensaio.relogio)
      ensaio.relogio = setTimeout(ensaiar, ESPERA_DO_ENSAIO, ensaio)
    },
    /** O controle parou: agora sim é um passo. */
    firmar(tipo, id, muda) {
      mesa.experimentar(tipo, id, muda)
      fecharEnsaio()
    },
    fecharEnsaio,
    /** A planta das ilhas enquanto a alça anda, sem chamar a conta; `null` quando ela para. */
    planta: null,
    mostrarPlanta(muda) {
      mesa.pararAObra()
      const jeito = comValor(ESCOLHAS.arquipelago, mesa.estado, mesa.estado.jeito, muda) || {}
      mesa.planta = { ...planoDasIlhas(mesa.estado.semente, jeito), jeito, ligacao: jeito.ligacao || 'algumas' }
      avisar('planta')
    },
    largarPlanta() {
      if (!mesa.planta) return
      mesa.planta = null
      avisar('planta')
    },
    /** A cidade de uma receita colada ou de uma semente escrita: vale o que está escrito, e na semente sozinha as escolhas de agora. */
    montarReceita(texto) {
      const r = lerReceita(texto, mesa.tipo().id)
      if (r.erro) {
        mesa.dizer(r.erro, 'ruim')
        return false
      }
      if (r.cheia) {
        encher(() => {
          gostoPara(mesa.tipo())
          return [r.tipo, r.semente, r.cheia, r.gosto]
        })
        return true
      }
      montando(r.tipo)
      gesto('pronta', () => [r.tipo, r.semente, r.soSemente ? gostoPara(mesa.tipo()) : r.gosto], { texto: r.soSemente ? `Cidade da semente ${r.semente}. Ctrl+Z traz a de antes.` : 'Cidade da receita. Ctrl+Z traz a de antes.' })
      return true
    },
    receita: () => receitaEmTexto(mesa.estado),
    /** Um conjunto de escolhas de uma vez, numa cidade nova. */
    montarConjunto(tipo, gosto, texto) {
      montando(tipo, gosto.jeito)
      gesto('pronta', () => {
        gostoPara(mesa.tipo())
        return [tipo, outraSemente(), gosto]
      }, { texto })
    },

    desfazer: () => voltar(passado, futuro, 'Desfeito.'),
    refazer: () => voltar(futuro, passado, 'Refeito.'),

    comecarVazio: () => gesto('vazia', () => [outraSemente(), gostoPara(mesa.tipo())], { texto: mesa.estado.relevo ? mesa.estado.relevo.feitio === 'montanha' ? 'Só a encosta. Puxe uma rua ou contorne um bairro num andar.' : 'Só a caverna. Puxe uma rua ou contorne um bairro no salão.' : 'Mapa vazio. Puxe uma rua ou contorne um bairro.' }),
    cidadePronta() {
      const { id } = mesa.tipo()
      montando(id, mesa.estado.jeito)
      gesto('pronta', () => [id, outraSemente(), gostoPara(tipoPeloId(id))], { texto: 'Outra cidade pronta. Ctrl+Z traz a de antes.' })
    },
    trocarTipo(id) {
      if (id === mesa.tipo().id) return
      montando(id)
      gesto('pronta', () => [id, outraSemente(), gostoPara(tipoPeloId(id))], { texto: 'Outro tipo de cidade. Ctrl+Z traz a de antes.' })
    },
    encherTudo: () => encher(() => [mesa.tipo().id, outraSemente(), Math.min(mesa.casasDaObra, mesa.tipo().teto), gostoPara(mesa.tipo())]),
    pararAObra() {
      if (!obra) return
      obra = null
      mesa.recado = { texto: `Parou com ${casas(mesa.estado.casas.length)}. Ctrl+Z traz a cidade de antes.`, tom: '' }
      guardar()
      avisar('cidade')
    },
  }
  return mesa

  /**
   * A cidade cheia num mapa do tamanho dela, alguns bairros por vez. É um passo só do desfazer. `pedido` diz, na vez dela,
   * o tipo, a semente, quantas casas e o gosto.
   */
  function encher(pedido) {
    fecharEnsaio()
    naVez((livre) => {
      const [tipo, daCidade, quantas, gosto] = pedido()
      empilhar(mesa.estado)
      mesa.escolhido = null
      const minha = { casas: quantas, parte: 0 }
      obra = minha
      conta.comecarObra(tipo, daCidade, quantas, gosto)
      livre()
      const passo = () => obra === minha && conta.passoDaObra(mesa.estado, ({ estado, parte, fim, avisos }) => {
        // Parar é só não pedir o próximo bairro: fica o que já nasceu, e um desfazer traz a cidade de antes.
        if (obra !== minha) return
        mesa.estado = estado
        minha.parte = parte
        const ha = casas(estado.casas.length)
        if (fim) {
          obra = null
          soltarOQueSumiu()
        }
        if (avisos) mesa.recado = { texto: avisos.join(' '), tom: 'ruim' }
        else mesa.recado = { texto: fim ? `Pronta: ${ha}. Ctrl+Z traz a cidade de antes.` : `Enchendo a cidade: ${ha}...`, tom: '' }
        avisar('cidade')
        if (fim) guardar()
        else setTimeout(passo, FOLGA_DA_OBRA)
      })
      passo()
    })
  }

  function doTema() {
    if (mesa.estado.relevo) return mesa.novo.alto[mesa.estado.relevo.feitio]
    if (mesa.estado.monumentos) return daCapital()
    return mesa.estado.tema ? mesa.novo.hoje[mesa.estado.tema] : mesa.novo
  }
  /** Trocou o estilo do império: a cor do próximo bairro passa a ser a da mesma classe no estilo novo. */
  function daCapital() {
    const { imperio } = mesa.novo
    if (!paletasDoEstado(mesa.estado).some((p) => p.id === imperio.bairro.paleta)) Object.assign(imperio.bairro, roupaDaClasse(mesa.estado, imperio.bairro.classe))
    return imperio
  }
  /** Em que lista a via nova entra: é por ela que o cartão a acha depois. */
  function tipoDaVia() {
    if (!mesa.estado.tema) return mesa.estado.monumentos && doTema().rua.via === 'aqueduto' ? 'aqueduto' : 'rua'
    const { alta, agua } = CLASSES[mesa.viaNova()]
    return alta ? 'elevada' : agua ? 'rio' : 'rua'
  }

  /** Quem escuta e quebra não leva a mesa junto: os outros ouvem, a fila anda e o Ctrl+Z continua valendo. */
  function avisar(oQue, efeito = null) {
    for (const f of ouvintes) {
      try {
        f(oQue, efeito)
      } catch (erro) {
        aoQuebrar(erro)
      }
    }
  }

  /**
   * A noite, a neve ou o fundo da próxima cidade: os de agora, se ela é do mesmo jeito; senão, os da última vez que ele
   * esteve numa assim. `null` deixa a cidade nascer com os dela.
   */
  function gostoPara(tipo) {
    const daqui = gostoDoTipo(mesa.tipo())
    if (daqui) gostos[daqui] = Object.fromEntries(GOSTOS[daqui].map((qual) => [qual, qual === 'agua' ? aparenciaDaAgua(mesa.estado) : mesa.estado[qual]]))
    if (mesa.tipo().deHoje) jeitosDeHoje[mesa.tipo().id] = mesa.estado.jeito
    return tipo.deHoje ? { ...gostos.deHoje, jeito: jeitosDeHoje[tipo.id] } : gostos[gostoDoTipo(tipo)] || null
  }

  /** A cidade com água leva um ou dois segundos para nascer: sem aviso, o botão parecia não ter feito nada. */
  function montando(id, jeito) {
    const { temAgua, noAlto } = tipoPeloId(id)
    if (temAgua || noAlto || usaFormato(jeito)) mesa.dizer('Montando a cidade...')
  }

  function outraSemente() {
    semente += 1
    return Math.floor(sorte(semente, 4242) * 1e6)
  }

  /** Roda `f` quando os gestos de antes acabarem; ela avisa que terminou chamando `livre`. */
  function naVez(f) {
    fila.push(f)
    if (!ocupada) proximo()
  }
  function proximo() {
    const f = fila.shift()
    if (!f) return
    ocupada = true
    f(() => {
      ocupada = false
      proximo()
    })
  }

  /** O gesto de antes ainda pode estar na conta: a alça parte da cidade que ele deixar. Partindo da de agora, ela o apagava. */
  function abrirEnsaio(alca) {
    const este = { alca, antes: null, relogio: 0, contando: false }
    naVez((livre) => {
      este.antes = mesa.estado
      livre()
    })
    return este
  }

  /** O valor de agora da alça. Enquanto a conta responde a alça já andou: quando ela volta, conta de novo. */
  function ensaiar(este) {
    if (ensaio !== este || este.contando) return
    if (!este.antes) {
      este.relogio = setTimeout(ensaiar, ESPERA_DO_ENSAIO, este)
      return
    }
    este.contando = true
    const { args } = este
    conta.fazer(este.antes, 'mudar', args, (r) => {
      este.contando = false
      if (ensaio !== este) return
      if (este.args === args) este.feito = r
      else ensaiar(este)
      mesa.estado = r.estado
      avisar('cidade')
    })
  }

  /** Bairro apertado não tem onde pôr pátio: sem dizer isso, o botão parecia quebrado. */
  function dizerDosPatios(n, ligou) {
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
    mesa.pararAObra()
    passado.push(estado)
    if (passado.length > PASSOS_GUARDADOS) passado.shift()
    futuro.length = 0
  }

  /** Os estados a que ainda se pode voltar: a conta esquece os outros. */
  function guardar() {
    conta.guardar([...passado, mesa.estado, ...futuro])
  }

  /**
   * O ensaio da alça vira um passo, ou volta tudo se o valor é o de antes. O navegador não manda `change` da alça que
   * foi e voltou: por isso todo gesto fecha o ensaio antes de partir da cidade, senão a alça seguinte o apagaria.
   */
  function fecharEnsaio() {
    if (!ensaio) return
    const este = ensaio
    const { args, feito, relogio } = este
    clearTimeout(relogio)
    ensaio = null
    naVez((livre) => {
      const { antes } = este
      const terminar = (r) => {
        const mostrava = mesa.estado
        mesa.estado = antes
        if (r.estado !== antes) assentar(r, { texto: null })
        else {
          if (mostrava !== antes) avisar('cidade')
          if (r.avisos.length) mesa.dizer(r.avisos.join(' '), 'ruim')
        }
        livre()
      }
      if (feito) terminar(feito)
      else conta.fazer(antes, 'mudar', args, terminar)
    })
  }

  /**
   * Pede um gesto à conta. Ele parte da cidade de quando chega a vez dele, nunca de uma velha: por isso a cidade que está
   * enchendo para antes, senão o bairro que nascesse durante a conta sumiria. `args` pode ser uma função: o que depende da
   * cidade de então se lê só na hora.
   */
  function gesto(nome, args, jeito) {
    fecharEnsaio()
    mesa.pararAObra()
    naVez((livre) => conta.fazer(mesa.estado, nome, typeof args === 'function' ? args() : args, (r) => {
      const tinhaPlanta = mesa.planta !== null
      mesa.planta = null
      if (r.estado !== mesa.estado) assentar(r, jeito)
      else if (r.avisos.length) mesa.dizer(r.avisos.join(' '), 'ruim')
      else if (tinhaPlanta) avisar('planta')
      livre()
    }))
  }

  function assentar(r, { tipo = null, onde = null, dura = 540, texto }) {
    empilhar(mesa.estado)
    mesa.estado = r.estado
    if (tipo) mesa.escolhido = { tipo, id: r.id }
    else soltarOQueSumiu()
    if (r.avisos.length) mesa.recado = { texto: r.avisos.join(' '), tom: 'ruim' }
    else if (r.nota) mesa.recado = { texto: tipo === 'rua' && r.saiu.length ? `${r.nota} ${contar(r)}` : r.nota, tom: '' }
    else mesa.recado = texto === null ? null : { texto: typeof texto === 'function' ? texto(r) : texto || contar(r), tom: '' }
    guardar()
    avisar('cidade', r.onda || (onde ? { ...onde, dura } : null))
  }

  function casas(n) {
    if (mesa.estado.tema) return n === 1 ? '1 construção' : `${n.toLocaleString('pt-BR')} construções`
    return n === 1 ? '1 casa' : `${n.toLocaleString('pt-BR')} casas`
  }
  function contar({ saiu, nasceu }) {
    if (!saiu.length && !nasceu.length) return mesa.estado.tema ? 'Feito. Nenhuma construção mudou.' : 'Feito. Nenhuma casa mudou.'
    if (!saiu.length) return `${casas(nasceu.length)} ${nasceu.length === 1 ? 'nasceu' : 'nasceram'}.`
    if (!nasceu.length) return `${casas(saiu.length)} ${saiu.length === 1 ? 'abriu' : 'abriram'} espaço. O resto ficou no lugar.`
    return `${casas(saiu.length)} ${saiu.length === 1 ? 'abriu' : 'abriram'} espaço e ${nasceu.length} ${nasceu.length === 1 ? 'nasceu' : 'nasceram'} ${mesa.estado.tema ? 'de frente para a rua' : 'na beira'}. O resto ficou no lugar.`
  }

  function soltarOQueSumiu() {
    if (!podeTerAgua(mesa.estado) && DA_AGUA.includes(mesa.ferramenta)) mesa.ferramenta = 'mover'
    if (!mesa.estado.relevo && DO_ALTO.includes(mesa.ferramenta)) mesa.ferramenta = 'mover'
    if ((mesa.estado.monumentos ? FORA_DO_IMPERIO : DO_IMPERIO).includes(mesa.ferramenta)) mesa.ferramenta = 'mover'
    // Na moderna não há muralha: quem faz esse papel é o viaduto, na ferramenta Rua.
    if (mesa.estado.tema === 'moderna' && mesa.ferramenta === 'muralha') mesa.ferramenta = 'mover'
    const e = mesa.escolhido
    if (!e) return
    if (e.tipo === 'grande') {
      if (!mesa.estado.grandes || !mesa.estado.grandes.quais[e.id]) mesa.escolhido = null
      return
    }
    if (e.tipo === 'agua') {
      if (!mesa.estado.agua) mesa.escolhido = null
      return
    }
    if (e.tipo === 'ilha') {
      // A ilha existe enquanto a primeira forma dela existir; o campo novo a página ainda pode não ter.
      const terras = terrasDoEstado(mesa.estado)
      if (terras ? !terras.ilhas.has(e.id) : !mesa.estado.agua || !mesa.estado.agua.formas.some((f) => f.id === e.id)) mesa.escolhido = null
      return
    }
    const lista = { bairro: mesa.estado.bairros, rua: mesa.estado.ruas, muralha: mesa.estado.muralhas, marco: mesa.estado.marcos || [], elevada: mesa.estado.elevadas || [], rio: mesa.estado.tema ? mesa.estado.aguas : [], monumento: mesa.estado.monumentos || [], aqueduto: mesa.estado.aquedutos || [] }[e.tipo]
    const existe = e.tipo === 'casa' ? mesa.estado.casas.some((c) => lugarDaCasa(c).n === e.id) : lista.some((v) => v.id === e.id)
    if (!existe) mesa.escolhido = null
  }

  function voltar(de, para, texto) {
    fecharEnsaio()
    naVez((livre) => {
      if (de.length) {
        mesa.pararAObra()
        para.push(mesa.estado)
        mesa.estado = de.pop()
        soltarOQueSumiu()
        mesa.recado = { texto, tom: '' }
        guardar()
        avisar('cidade')
      }
      livre()
    })
  }
}
