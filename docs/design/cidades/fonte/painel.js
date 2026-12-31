/**
 * O PAINEL: a barra de cima, as ferramentas e o cartão do que está escolhido. As peças `gr-` são as do programa.
 * Cada controle chama a mesa e se acerta sozinho quando a cidade muda; o cartão só se refaz quando muda de assunto,
 * para o controle deslizante não perder a alça no meio do gesto.
 */
import { AREIAS, CORES_DA_AGUA, ROCHAS, campoPronto } from './agua.js'
import { NOME_DO_TERRENO, criarCartoesDoAlto, dicaDoAlto } from './altas/painelDoAlto.js'
import { ehEscavada, estaAberta, lugarDaCasa, paletasDoEstado, tamanhoDaCasa } from './cidade.js'
import { criarPainelDoEstilo } from './branca/painelDoEstilo.js'
import { criarBlocos } from './escolhas/painelDasEscolhas.js'
import { FORMATOS_DO_TIPO } from './formatos/escolhasDoFormato.js'
import { criarPainelDoFormato } from './formatos/painelDoFormato.js'
import { criarPainelDasGrandes } from './grandes/painelDasGrandes.js'
import { criarCartaoDaIlha } from './ilhas/painelDasIlhas.js'
import { DICAS_DE_HOJE, criarCartoesDeHoje } from './hoje/painelDeHoje.js'
import { imperioDe } from './imperio/estilos.js'
import { criarPainelDoTerreno } from './terreno/painelDoTerreno.js'
import { roupaDaClasse } from './imperio/gestosDoImperio.js'
import { DICAS_DO_IMPERIO, criarCartoesDoImperio } from './imperio/painelDoImperio.js'
import { DA_AGUA, DO_ALTO, DO_IMPERIO, FORA_DO_IMPERIO, podeTerAgua } from './mesa.js'
import { FEITIOS, TRAVESSIAS, partesDaRua } from './ruas.js'
import { TIPOS } from './tipos.js'

const FERRAMENTAS = [
  ['mover', 'Mover', 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8'],
  ['bairro', 'Bairro', 'M3 20V11l4.5-4L12 11v9M12 20v-7l4.5-4L21 13v7M3 20h18M6.5 20v-4h2v4M15.5 20v-3h2v3'],
  ['rua', 'Rua', 'M8 3 4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3'],
  ['muralha', 'Muralha', 'M4 21V8h3v2h3V8h4v2h3V8h3v13zM4 14h16M9 21v-4a3 3 0 0 1 6 0v4'],
  ['apagar', 'Apagar', 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20'],
  ['agua', 'Água', 'M3 8c1.8 0 1.8 1.6 3.6 1.6S8.4 8 10.2 8s1.8 1.6 3.6 1.6S15.6 8 17.4 8 19.2 9.6 21 9.6M3 13c1.8 0 1.8 1.6 3.6 1.6s1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6 1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6M3 18c1.8 0 1.8 1.6 3.6 1.6s1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6 1.8-1.6 3.6-1.6 1.8 1.6 3.6 1.6'],
  ['cais', 'Cais', 'M12 8.5V21M12 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8 11.5h8M4.5 14c0 4 3.4 7 7.5 7s7.5-3 7.5-7M3 15.8 4.5 14l1.8 1.5M17.7 15.5l1.8-1.5 1.5 1.8'],
  ['terreno', 'Terraço', 'M3 20h18M3 20v-4h6v-5h6V6h6v14M12 8V3.5M9.8 5.6 12 3.4l2.2 2.2'],
  ['monumento', 'Monumento', 'M4 20.5h16M5.5 17.5h13M7 17.5v-7M12 17.5v-7M17 17.5v-7M4.5 10.5h15L12 4.5z'],
]
const DICAS = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto. Clique numa casa, numa rua ou na muralha para mexer nela.',
  bairro: 'Contorne um lugar e solte: as casas nascem de frente para as ruas. Clicar ponto a ponto também vale.',
  rua: 'Puxe uma rua. As casas do caminho desbotam e abrem espaço; o resto fica no lugar.',
  muralha: 'Puxe a muralha. Cada quina ganha torre e cada rua que cruza ganha portão.',
  apagar: 'Clique numa casa, numa rua ou na muralha. O lote da casa apagada fica vazio.',
  agua: 'Pinte mar ou terra por cima do mapa. A praia, as pontes e o cais se acertam sozinhos.',
  cais: 'Puxe o cais ao longo da margem, ou o píer da terra para o mar. Os barcos encostam sozinhos.',
}
/** As dicas que mudam onde há água. */
const DICAS_DO_MAR = {
  bairro: 'Contorne um lugar e solte: as casas nascem de frente para as ruas. Contornando no mar, nasce uma ilha com casas e píer.',
  rua: 'Puxe uma rua. Onde ela cruza a água vira ponte, ou balsa se a travessia é longa.',
  muralha: 'Puxe a muralha. Cada quina ganha torre, cada rua ganha portão e, na água, ela termina numa torre.',
}
const O_QUE_FAZ_O_CAIS = {
  cais: 'Puxe ao longo da margem. Ele ganha guindaste, carga, a feira do peixe e navios encostados.',
  pier: 'Puxe da terra para o mar. Os barcos menores encostam dos dois lados.',
  quebramar: 'Puxe pela água. As ondas batem nele, e a ponta de fora ganha um farol.',
  farol: 'Clique no lugar dele: na ponta de uma pedra, numa ilha pequena.',
}
const NOMES_DOS_MARCOS = { farol: 'Farol', ruina: 'Ruína', naufragio: 'Naufrágio', vigia: 'Torre de vigia', menagem: 'Torre do castelo', castelo: 'Castelo', sineira: 'Torre do sino', mina: 'Mina', fornalha: 'Fornalha', claraboia: 'Abertura do teto', moinho: 'Moinho' }
const LETRAS_DE_UMA_LINHA = 30
const LARGURAS_DA_RUA = [[2, 'Estreita'], [3, 'Média'], [4, 'Larga']]
const CHAOS_DA_RUA = [['paralelepipedo', 'Pedra'], ['cascalho', 'Cascalho'], ['terra-batida', 'Terra'], ['lajotas', 'Laje']]

function el(nome, props = {}, ...filhos) {
  const e = document.createElement(nome)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k in e && k !== 'list') e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...filhos.flat().filter((f) => f !== null))
  return e
}

function icone(d) {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', 'ic')
  svg.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS(NS, 'path')
  p.setAttribute('d', d)
  svg.append(p)
  return svg
}

export function criarPainel({ mesa, verComo }) {
  const $ = (id) => document.getElementById(id)
  /** O que o cartão de agora faz para se acertar com a cidade. */
  let acertos = []
  let assunto = null
  const hoje = criarCartoesDeHoje({ chaoDoBairro: (ids) => terreno.doBairro(ids), mesa, acertar, aoAcertar: (f) => acertos.push(f), el, cabeca, corpo, opcoes, faixa, medida, liga, fim, quantas })
  const alto = criarCartoesDoAlto({ mesa, acertar, aoAcertar: (f) => acertos.push(f), el, cabeca, corpo, opcoes, faixa, medida, liga })

  const imperio = criarCartoesDoImperio({ mesa, acertar, aoAcertar: (f) => acertos.push(f), el, icone, cabeca, corpo, opcoes, fim })

  const formato = criarPainelDoFormato({ chaoDoBairro: (ids) => terreno.doBairro(ids), mesa, acertar, aoAcertar: (f) => acertos.push(f), el, grupo, opcoes, faixa })
  const blocos = criarBlocos({ mesa, aoAcertar: (f) => acertos.push(f), el, icone, grupo, opcoes, faixa, medida, liga, formato })
  const terreno = criarPainelDoTerreno({ mesa, aoAcertar: (f) => acertos.push(f), el, opcoes, ...blocos })
  const grandes = criarPainelDasGrandes({ mesa, aoAcertar: (f) => acertos.push(f), el, cabeca, corpo, opcoes, medida, liga, fim, ...blocos })
  const estilo = criarPainelDoEstilo({ mesa, aoAcertar: (f) => acertos.push(f), el, opcoes, faixa, ...blocos })
  const aIlha = criarCartaoDaIlha({ mesa, aoAcertar: (f) => acertos.push(f), el, icone, cabeca, corpo, opcoes, medida, fim, quantas })

  /** O cartão de cada ferramenta que põe coisa nova; com as outras fica o da cidade. */
  const novos = { bairro: bairroNovo, rua: ruaNova, muralha: muralhaNova, agua: aguaNova, cais: caisNovo, terreno: alto.terrenoNovo, monumento: imperio.monumentoNovo }

  const botoes = FERRAMENTAS.map(([id, nome, d], i) => el('button', { type: 'button', className: 'ferr', title: `${nome} (tecla ${i + 1})`, onclick: () => mesa.pegar(id) }, icone(d), nome))
  $('ferramentas').append(...botoes)
  $('desfazer').addEventListener('click', mesa.desfazer)
  $('refazer').addEventListener('click', mesa.refazer)
  $('jogadora').addEventListener('click', () => verComo($('jogadora').getAttribute('aria-checked') !== 'true'))
  mesa.escutar(acertar)
  acertar()

  return { acertar, ferramentaNumero, aoRiscar }

  function ferramentaNumero(n) {
    const b = botoes[n - 1]
    if (b && !b.hidden) mesa.pegar(FERRAMENTAS[n - 1][0])
  }

  function acertar() {
    const molhada = Boolean(mesa.estado.agua)
    const { relevo, monumentos } = mesa.estado
    botoes.forEach((b, i) => {
      const [id] = FERRAMENTAS[i]
      b.setAttribute('aria-pressed', String(id === mesa.ferramenta))
      b.hidden = (DA_AGUA.includes(id) && !podeTerAgua(mesa.estado)) || (DO_ALTO.includes(id) && !relevo) || (monumentos ? FORA_DO_IMPERIO : DO_IMPERIO).includes(id) || (id === 'muralha' && mesa.estado.tema === 'moderna')
      if (id === 'muralha') b.lastChild.textContent = mesa.estado.tema ? 'Escudo' : 'Muralha'
      if (id === 'terreno' && relevo) b.lastChild.textContent = NOME_DO_TERRENO[relevo.feitio]
      if (id === 'muralha' || id === 'terreno') b.title = `${b.lastChild.textContent} (tecla ${i + 1})`
    })
    $('desfazer').disabled = !mesa.podeDesfazer()
    $('refazer').disabled = !mesa.podeRefazer()
    const agora = `${mesa.tipo().id} ${mesa.escolhido ? `${mesa.escolhido.tipo} ${mesa.escolhido.id}` : `nada ${mesa.ferramenta}`}${feitioDaCapital()}`
    if (agora !== assunto) {
      assunto = agora
      acertos = []
      $('cartao').replaceChildren(...cartao())
    }
    for (const f of acertos) f()
    falar(mesa.recado ? mesa.recado.texto : (monumentos && DICAS_DO_IMPERIO[mesa.ferramenta]) || (molhada && DICAS_DO_MAR[mesa.ferramenta]) || (mesa.estado.tema && DICAS_DE_HOJE[mesa.ferramenta]) || (relevo && dicaDoAlto(mesa)) || DICAS[mesa.ferramenta], mesa.recado ? mesa.recado.tom : '')
  }

  /**
   * Na capital o estilo troca as cores do cartão do bairro, e a primeira água põe a ponte no da rua: mudou um dos dois, o
   * cartão é outro. O da cidade fica de fora: refeito, tiraria da mão dele o controle que acabou de mudar o estilo.
   */
  function feitioDaCapital() {
    if (!mesa.estado.monumentos || (!mesa.escolhido && !novos[mesa.ferramenta])) return ''
    return ` ${imperioDe(mesa.estado).estilo} ${mesa.estado.agua ? 'com água' : 'seca'}`
  }

  function falar(texto, tom = '') {
    if ($('recado').textContent !== texto) $('recado').textContent = texto
    $('recado').dataset.tom = tom
  }

  /** Enquanto ele clica ponto a ponto, a barra de cima diz como terminar. */
  function aoRiscar(traco) {
    if (traco) falar('Clique para pôr mais uma quina. Duplo clique ou Enter termina, Backspace tira a última, Esc desiste.')
    else acertar()
  }

  // -------------------------------------------------------------- os cartões

  function cartao() {
    const e = mesa.escolhido
    if (mesa.estado.tema) {
      if (!e) return ({ bairro: hoje.bairroNovo, rua: hoje.viaNova, muralha: hoje.escudoNovo }[mesa.ferramenta] || aCidade)()
      return { bairro: hoje.oBairro, casa: hoje.aConstrucao, muralha: hoje.oEscudo }[e.tipo]?.(e.id) || hoje.aVia(e.tipo, e.id)
    }
    if (!e) return (novos[mesa.ferramenta] || aCidade)()
    return { bairro: oBairro, rua: aRua, muralha: aMuralha, casa: aCasa, agua: aAgua, marco: oMarco, ilha: aIlha, monumento: imperio.oMonumento, aqueduto: imperio.oAqueduto, grande: grandes.oCartao }[e.tipo](e.id)
  }

  function cabeca(titulo, frase) {
    const p = el('p')
    acertos.push(() => { p.textContent = frase() })
    return el('header', { className: 'pagina__topo' }, el('h2', {}, titulo), p)
  }
  function corpo(...filhos) {
    return el('div', { className: 'pagina__corpo rola' }, ...filhos)
  }
  function quantas(n, uma, muitas) {
    return `${n.toLocaleString('pt-BR')} ${n === 1 ? uma : muitas}`
  }

  function aCidade() {
    const [uma, muitas] = mesa.estado.tema ? ['construção', 'construções'] : ['casa', 'casas']
    // O formato vem primeiro no cartão, e o terreno depois dele: é a cidade que ele desenha antes do campo.
    const temFormatos = Boolean(FORMATOS_DO_TIPO[mesa.tipo().id])
    const daCidade = blocos.daCidade()
    if (temFormatos) daCidade.splice(1, 0, ...formato.comObras(), ...terreno.emVolta())
    return [
      cabeca('A cidade', () => (mesa.estado.casas.length ? `${quantas(mesa.estado.casas.length, uma, muitas)} em ${quantas(mesa.estado.bairros.length, 'bairro', 'bairros')}` : `Nenhuma ${uma} ainda`)),
      corpo(
        opcoes('Tipo de cidade', TIPOS.map((t) => [t.id, t.nome]), () => mesa.tipo().id, mesa.trocarTipo),
        ...(temFormatos ? [] : [...formato.comObras(), ...terreno.emVolta()]),
        ...(mesa.estado.tema ? hoje.noite() : mesa.estado.relevo ? alto.daCidade() : []),
        ...daCidade,
        ...grandes.naCidade(),
        ...grandes.nasMuralhas(),
        ...estilo.asCasas(),
        ...estilo.aHora(),
        el('p', { className: 'gr-nota' }, `Clique em qualquer coisa do mapa para ver o cartão dela. Dois cliques numa ${uma} abrem e fecham ${mesa.estado.tema ? 'um andar dela' : 'o telhado'}.`),
        ...formato.asProntas(),
        ...estilo.aPronta(),
        ...terreno.asProntas(),
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.cidadePronta }, 'Outra cidade pronta'),
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.comecarVazio }, 'Começar vazio'),
        blocos.semente(),
        ...encherACidade(muitas),
      ),
    ]
  }

  /** Quantas casas e o botão que enche; enchendo, a barra do que já foi e o Parar. */
  function encherACidade(coisas) {
    const mil = (v) => v.toLocaleString('pt-BR')
    const muda = ({ casasDaObra }) => {
      mesa.casasDaObra = casasDaObra
      acertar()
    }
    const { teto } = mesa.tipo()
    const pedidas = () => Math.min(mesa.casasDaObra, teto)
    const quantasCasas = medida(`Quantas ${coisas}`, 1000, teto, 1000, mil, pedidas, (v) => ({ casasDaObra: v }), muda, muda)
    const encher = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.encherTudo })
    const cheio = el('i')
    const barra = el('div', { className: 'obra__barra', role: 'progressbar', 'aria-label': 'Enchendo a cidade', 'aria-valuemin': '0', 'aria-valuemax': '100' }, cheio)
    const conta = el('p', { className: 'gr-campo__rot' }, 'Enchendo', el('output'))
    const parar = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.pararAObra }, 'Parar')
    const antes = el('div', { className: 'gr-campo' }, quantasCasas, encher)
    const durante = el('div', { className: 'gr-campo' }, conta, barra, parar)
    acertos.push(() => {
      const obra = mesa.obra()
      const tinhaFoco = document.activeElement === encher || document.activeElement === parar
      antes.hidden = obra !== null
      durante.hidden = obra === null
      encher.textContent = `Encher com ${mil(pedidas())} ${coisas}`
      if (obra) {
        const parte = Math.round(obra.parte * 100)
        barra.setAttribute('aria-valuenow', String(parte))
        cheio.style.transform = `scaleX(${obra.parte})`
        conta.lastChild.textContent = `${mil(mesa.estado.casas.length)} de ${mil(obra.casas)}`
      }
      // O botão que tinha o foco some: o que tomou o lugar dele o recebe.
      if (tinhaFoco) (obra ? parar : encher).focus()
    })
    return [antes, durante, el('p', { className: 'gr-nota' }, 'O mapa cresce para caber e os bairros nascem aos poucos. Um Ctrl+Z traz a cidade de antes.')]
  }

  function bairroNovo() {
    const ler = () => mesa.novoDaqui().bairro
    const muda = (m) => {
      if (m.classe) Object.assign(ler(), roupaDaClasse(mesa.estado, m.classe))
      else if (m.paleta) ler().paleta = m.paleta
      else Object.assign(ler().escolhas, m)
      acertar()
    }
    return [cabeca('Bairro novo', () => 'Vale para o próximo que você contornar'), corpo(...escolhasDoBairro(ler, { anda: muda, para: muda }))]
  }

  function oBairro(id) {
    const ler = () => mesa.estado.bairros.find((b) => b.id === id)
    const casas = () => mesa.estado.casas.filter((c) => lugarDaCasa(c).bairro === id).length
    const vazios = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.encherVazios(id) })
    acertos.push(() => {
      const n = ler().vazios.length
      vazios.disabled = !n
      vazios.textContent = n ? `Encher os vazios (${n})` : 'Nenhum lote vazio'
    })
    return [
      cabeca('Bairro', () => quantas(casas(), 'casa', 'casas')),
      corpo(
        el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.sortear(id) }, 'Sorteio novo'),
        ...escolhasDoBairro(ler, { anda: (m) => mesa.experimentar('bairro', id, m), para: (m) => mesa.firmar('bairro', id, m), clica: (m) => mesa.mudar('bairro', id, m) }),
        ...terreno.doBairro(() => [id]),
        vazios,
        fim('Apagar o bairro', { tipo: 'bairro', id }),
      ),
    ]
  }

  function escolhasDoBairro(ler, { anda, para, clica = para }) {
    return [
      ...(mesa.estado.monumentos ? [imperio.classe(ler, clica)] : []),
      paletas(() => ler().paleta, (paleta) => clica({ paleta })),
      faixa('Distância', 'Espaçado', 'Apertado', () => ler().escolhas.aperto, (v) => ({ aperto: v }), anda, para),
      faixa('Traçado', 'Reto', 'Torto', () => ler().escolhas.torto, (v) => ({ torto: v }), anda, para),
      faixa('Tamanho das casas', 'Pequenas', 'Grandes', () => ler().escolhas.tamanho, (v) => ({ tamanho: v }), anda, para),
      liga('Becos', 'Caminhos de terra pelo meio do quarteirão', () => ler().escolhas.becos, (v) => clica({ becos: v })),
      liga('Pátio', 'Largo calçado onde sobra espaço; sem ele, vira pomar', () => ler().escolhas.patio, (v) => clica({ patio: v })),
    ]
  }

  function ruaNova() {
    const muda = (m) => {
      Object.assign(mesa.novoDaqui().rua, m)
      acertar()
    }
    return [cabeca('Rua nova', () => 'Vale para a próxima que você puxar'), corpo(...escolhasDaRua(() => mesa.novoDaqui().rua, muda, true))]
  }
  function aRua(id) {
    const ler = () => mesa.estado.ruas.find((r) => r.id === id)
    if (ler().feitio) return oCais(id, ler().feitio)
    return [cabeca(ler().beco ? 'Beco' : ler().avenida ? 'Avenida' : 'Rua', () => `${ler().largura.toLocaleString('pt-BR')} quadrados de largura`), corpo(...escolhasDaRua(ler, (m) => mesa.mudar('rua', id, m)), ...naTravessia(id, ler), fim(ler().beco ? 'Apagar o beco' : 'Apagar a rua', { tipo: 'rua', id }))]
  }
  /** Só a rua que cruza a água tem o que escolher; qual cruza, quem sabe é a conta, um instante depois do gesto. */
  function naTravessia(id, ler) {
    if (mesa.estado.relevo) return alto.naPassagem(id, ler)
    if (!mesa.estado.agua) return []
    const campo = opcoes('Na água', TRAVESSIAS, () => ler().travessia || 'auto', (travessia) => mesa.mudar('rua', id, { travessia }))
    const nota = el('p', { className: 'gr-nota' })
    acertos.push(() => {
      const cruza = campoPronto(mesa.estado) ? partesDaRua(mesa.estado, ler()).travessias : []
      campo.hidden = nota.hidden = !cruza.length
      const maior = Math.round(Math.max(0, ...cruza.map((t) => t.comprida)))
      nota.textContent = `${maior} quadrados de água. Na automática: ponte de madeira nas curtas, de pedra nas médias e balsa nas longas.`
    })
    return [campo, nota]
  }
  function oCais(id, feitio) {
    return [
      cabeca(FEITIOS[feitio].nome, () => 'Os barcos encostam sozinhos'),
      corpo(el('p', { className: 'gr-nota' }, feitio === 'cais' ? 'Se você mudar a margem, ele vai junto.' : feitio === 'pier' ? 'Puxe outro ao lado para caber mais barco.' : 'Dentro dele a água fica calma e os barcos se abrigam.'), fim(`Apagar: ${FEITIOS[feitio].nome.toLowerCase()}`, { tipo: 'rua', id })),
    ]
  }
  function oMarco(id) {
    const { tipo } = mesa.estado.marcos.find((m) => m.id === id)
    const nome = NOMES_DOS_MARCOS[tipo]
    return [cabeca(nome, () => 'Fica onde você pôs'), corpo(fim(`Apagar: ${nome.toLowerCase()}`, { tipo: 'marco', id }))]
  }

  function aguaNova() {
    const ler = mesa.aguaNova
    // Na capital é canal e lago, não mar.
    const [oMar, frase] = mesa.estado.monumentos ? ['Água', 'A água leva só as casas que ela alcança. Um Ctrl+Z traz todas de volta.'] : ['Mar', 'O mar leva só as casas que ele alcança. Um Ctrl+Z traz todas de volta.']
    const muda = (m) => {
      Object.assign(ler(), m)
      acertar()
    }
    const tamanho = medida('Tamanho do pincel', 4, 40, 2, (v) => `${v} quadrados`, () => ler().tamanho, (v) => ({ tamanho: v }), muda, muda)
    acertos.push(() => { tamanho.hidden = ler().jeito !== 'pincel' })
    return [cabeca('Água', () => 'Vale para o próximo traço'), corpo(
      opcoes('O traço faz', [['agua', oMar], ['terra', 'Terra']], () => ler().faz, (faz) => muda({ faz })),
      opcoes('Jeito', [['pincel', 'Pincel'], ['contorno', 'Contorno']], () => ler().jeito, (jeito) => muda({ jeito })),
      tamanho,
      opcoes('Beira', [['praia', 'Praia'], ['falesia', 'Falésia'], ...(mesa.estado.monumentos ? [['cais', 'De pedra']] : [])], () => ler().beira, (beira) => muda({ beira })),
      el('p', { className: 'gr-nota' }, frase),
    )]
  }
  function aAgua() {
    const ler = () => mesa.estado.agua
    const clica = (m) => mesa.mudar('agua', 0, m)
    return [cabeca('A água', () => (ler().ondas ? 'Com ondas' : 'Parada')), corpo(
      opcoes('Cor', CORES_DA_AGUA.map((v) => [v.id, v.nome]), () => ler().cor, (cor) => clica({ cor })),
      opcoes('Areia', AREIAS, () => ler().areia || AREIAS[0][0], (areia) => clica({ areia })),
      opcoes('Rocha da beira', ROCHAS, () => ler().rocha || ROCHAS[0][0], (rocha) => clica({ rocha })),
      faixa('Ondas', 'Parada', 'Agitada', () => ler().ondas, (v) => ({ ondas: v }), (m) => mesa.experimentar('agua', 0, m), (m) => mesa.firmar('agua', 0, m)),
      el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.pegar('agua') }, `Pintar ${mesa.estado.monumentos ? 'água' : 'mar'} ou terra`),
    )]
  }
  function caisNovo() {
    const nota = el('p', { className: 'gr-nota' })
    acertos.push(() => { nota.textContent = O_QUE_FAZ_O_CAIS[mesa.novo.cais.feitio] })
    return [cabeca('No porto', () => 'Vale para o próximo que você puser'), corpo(
      opcoes('O que pôr', [['cais', 'Cais'], ['pier', 'Píer'], ['quebramar', 'Quebra-mar'], ['farol', 'Farol']], () => mesa.novo.cais.feitio, (feitio) => {
        mesa.novo.cais.feitio = feitio
        acertar()
      }),
      nota,
    )]
  }
  function escolhasDaRua(ler, muda, nova = false) {
    const largura = opcoes('Largura', LARGURAS_DA_RUA, () => ler().largura, (v) => muda({ largura: v }))
    const chao = opcoes('Chão', CHAOS_DA_RUA, () => ler().chao, (v) => muda({ chao: v }))
    if (!mesa.estado.monumentos || ler().beco) return [largura, chao]
    // A avenida e o aqueduto têm largura e chão próprios.
    acertos.push(() => { largura.hidden = chao.hidden = nova ? ler().via !== 'rua' : Boolean(ler().avenida) })
    return [...imperio.via(ler, muda, nova), largura, chao]
  }

  function muralhaNova() {
    const muda = (m) => {
      Object.assign(mesa.novo.muralha, m)
      acertar()
    }
    return [cabeca('Muralha nova', () => 'Vale para a próxima que você puxar'), corpo(...escolhasDaMuralha(() => mesa.novo.muralha, muda, muda))]
  }
  function aMuralha(id) {
    const ler = () => mesa.estado.muralhas.find((m) => m.id === id)
    return [
      cabeca('Muralha', () => (ler().fechada ? 'Dá a volta inteira' : 'Aberta nas pontas')),
      corpo(...escolhasDaMuralha(ler, (m) => mesa.experimentar('muralha', id, m), (m) => mesa.firmar('muralha', id, m)), ...grandes.naMuralha(id), fim('Apagar a muralha', { tipo: 'muralha', id })),
    ]
  }
  function escolhasDaMuralha(ler, anda, para) {
    return [
      medida('Largura', 1.5, 4, 0.5, (v) => `${v.toLocaleString('pt-BR')} quadrados`, () => ler().largura, (v) => ({ largura: v }), anda, para),
      medida('Torre a cada', 10, 40, 1, (v) => `${v} quadrados`, () => ler().cadaTorre, (v) => ({ cadaTorre: v }), anda, para),
      medida('Torre na quina a partir de', 10, 80, 5, (v) => `${v} graus`, () => ler().quina, (v) => ({ quina: v }), anda, para),
      ...(mesa.estado.agua ? [opcoes('Quando chega na água', [['torre', 'Acaba em torre'], ['beira', 'Segue a beira']], () => ler().naAgua || 'torre', (naAgua) => para({ naAgua }))] : []),
    ]
  }

  function aCasa(n) {
    const ler = () => mesa.estado.casas.find((c) => lugarDaCasa(c).n === n)
    const abre = el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.abrir(n, !estaAberta(ler())) })
    acertos.push(() => { abre.textContent = estaAberta(ler()) ? 'Fechar o telhado' : 'Abrir esta casa' })
    return [
      cabeca(ehEscavada(ler()) ? 'Casa na rocha' : 'Casa', () => tamanhoDaCasa(ler()).join(' x ') + ' quadrados'),
      corpo(
        abre,
        el('p', { className: 'gr-nota' }, 'Só você vê os cômodos. Para a jogadora ela continua fechada, igual às outras.'),
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.escolher({ tipo: 'bairro', id: lugarDaCasa(ler()).bairro }) }, 'Mexer no bairro dela'),
        fim('Apagar a casa', { tipo: 'casa', id: n }),
      ),
    ]
  }

  function fim(texto, coisa) {
    return el('div', { className: 'ficha__fim' }, el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.apagar(coisa) }, texto))
  }

  // -------------------------------------------------------------- os controles

  /** Grupo de uma escolha só: Tab entra, as setas trocam. */
  function grupo(rotulo, itens, ler, muda, montar, classe) {
    const botoesDele = itens.map(([valor, nome]) => el('button', { type: 'button', role: 'radio', onclick: () => valor !== ler() && muda(valor) }, montar(valor, nome)))
    const caixa = el('div', { className: classe, role: 'radiogroup', 'aria-label': rotulo }, botoesDele)
    caixa.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!passo) return
      e.preventDefault()
      e.stopPropagation()
      const i = (botoesDele.indexOf(document.activeElement) + passo + itens.length) % itens.length
      muda(itens[i][0])
      botoesDele[i].focus()
    })
    acertos.push(() => {
      const escolhido = itens.findIndex(([v]) => v === ler())
      botoesDele.forEach((b, i) => {
        b.setAttribute('aria-checked', String(i === escolhido))
        b.tabIndex = i === Math.max(0, escolhido) ? 0 : -1
      })
    })
    return caixa
  }

  function opcoes(rotulo, itens, ler, muda) {
    const caixa = grupo(rotulo, itens, ler, muda, (_, nome) => nome, 'gr-seg')
    for (const b of caixa.children) b.className = 'gr-seg__op'
    // Nomes compridos demais para uma linha só vão em duas.
    // Com muitos nomes, cada um leva a largura dele: em colunas iguais o mais comprido seria cortado.
    if (itens.length > 6) caixa.classList.add('gr-seg--soltos')
    else if (itens.reduce((n, [, nome]) => n + nome.length, 0) > LETRAS_DE_UMA_LINHA) caixa.classList.add('gr-seg--duas')
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo), caixa)
  }

  function paletas(ler, muda) {
    const daqui = paletasDoEstado(mesa.estado)
    const nome = el('output')
    acertos.push(() => { nome.textContent = daqui.find((p) => p.id === ler()).nome })
    const amostra = (id) => el('span', { className: 'paleta__cores' }, daqui.find((p) => p.id === id).tons.slice(0, 4).map(([, cor]) => {
      const i = el('i')
      i.style.background = cor
      return i
    }))
    const caixa = grupo('Cor dos telhados', daqui.map((p) => [p.id, p.nome]), ler, muda, (id) => amostra(id), 'paletas')
    ;[...caixa.children].forEach((b, i) => Object.assign(b, { className: 'paleta', title: daqui[i].nome, ariaLabel: daqui[i].nome }))
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, 'Cor dos telhados', nome), caixa)
  }

  /** Controle deslizante: `anda` durante o gesto, `para` ao soltar. Quem volta ao valor de antes solta sem `change`. */
  function deslizante(rotulo, props, ler, montar, anda, para, dizer) {
    const campo = el('input', { type: 'range', className: 'gr-faixa', 'aria-label': rotulo, ...props })
    // A cidade que chega no meio do gesto é a de um valor que já passou: ela não puxa a alça de volta.
    let naMao = false
    campo.addEventListener('pointerdown', () => { naMao = true })
    for (const soltou of ['pointerup', 'pointercancel', 'blur']) campo.addEventListener(soltou, () => { naMao = false })
    campo.addEventListener('input', () => {
      campo.setAttribute('aria-valuetext', dizer(Number(campo.value)))
      anda(montar(Number(campo.value)))
    })
    campo.addEventListener('change', () => para(montar(Number(campo.value))))
    for (const soltou of ['pointerup', 'pointercancel', 'blur']) campo.addEventListener(soltou, mesa.fecharEnsaio)
    acertos.push(() => {
      if (naMao) return
      if (Number(campo.value) !== ler()) campo.value = String(ler())
      campo.setAttribute('aria-valuetext', dizer(ler()))
    })
    return campo
  }

  function faixa(rotulo, menos, mais, ler, montar, anda, para) {
    const dizer = (v) => `${Math.round(v * 100)}% ${mais.toLowerCase()}`
    return el('div', { className: 'gr-campo' }, deslizante(rotulo, { min: '0', max: '1', step: '0.05' }, ler, montar, anda, para, dizer), el('p', { className: 'gr-campo__rot', 'aria-hidden': 'true' }, el('span', {}, menos), el('span', {}, mais)))
  }

  function medida(rotulo, min, max, step, dizer, ler, montar, anda, para) {
    const valor = el('output')
    const alca = deslizante(rotulo, { min: String(min), max: String(max), step: String(step) }, ler, montar, anda, para, dizer)
    alca.addEventListener('input', () => { valor.textContent = dizer(Number(alca.value)) })
    acertos.push(() => { valor.textContent = dizer(Number(alca.value)) })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo, valor), alca)
  }

  function liga(rotulo, ajuda, ler, muda) {
    const b = el('button', { type: 'button', className: 'gr-liga', role: 'switch', onclick: () => muda(!ler()) }, el('span', { className: 'gr-liga__rot' }, rotulo), el('span', { className: 'gr-liga__trilho', 'aria-hidden': 'true' }), el('span', { className: 'gr-liga__ajuda' }, ajuda))
    acertos.push(() => b.setAttribute('aria-checked', String(ler())))
    return b
  }
}
