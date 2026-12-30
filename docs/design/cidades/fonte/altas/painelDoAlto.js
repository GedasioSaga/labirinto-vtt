/**
 * OS CARTÕES DO ALTO: a neve, a escuridão, o que há no fundo, a ferramenta que mexe nos andares e o que a rua faz quando
 * troca de um para outro. As peças (faixa, opções, liga) são as do painel; aqui só se diz o que cada cartão pergunta.
 */
import { O_QUE_O_CAVAR_FAZ, O_QUE_O_TERRACO_FAZ } from './gestosDoAlto.js'
import { PASSAGENS, PONTE_DE_CORDA, PONTE_DE_PEDRA, TRAVESSIAS_DO_ALTO } from './passagens.js'

export const NOME_DO_TERRENO = { montanha: 'Terraço', caverna: 'Cavar' }
/** Estes dois não têm pincel: um é contorno, o outro puxa a beira com a largura dela. */
export const TEM_PINCEL = { puxar: true, subir: true, descer: true, novo: false, alargar: true, tunel: true, tapar: true }

const O_QUE_FAZ = {
  puxar: 'Comece na beira de um andar e puxe. Para o lado de baixo o andar avança; para o de cima, ele recua.',
  subir: 'Pinte onde o chão sobe um andar. O penhasco, as ladeiras e as pontes se acertam em volta.',
  descer: 'Pinte onde o chão desce um andar. Abaixo do primeiro fica o abismo.',
  novo: 'Contorne o lugar. Nasce um andar um degrau acima do que está em volta.',
  alargar: 'Pinte a rocha encostada no salão. A caverna abre e o bairro vizinho cresce para dentro.',
  tunel: 'Puxe do chão da caverna para dentro da rocha. O túnel já nasce com uma rua no meio.',
  tapar: 'Pinte onde a rocha volta. O que estava ali sai.',
}
const DICAS = {
  montanha: {
    bairro: 'Contorne um lugar num andar e solte: as casas nascem de frente para as ruas e longe da beira.',
    rua: 'Puxe uma rua. De um andar a outro ela vira ladeira ou escadaria; por cima do abismo, vira ponte.',
    muralha: 'Puxe a muralha. Cada quina ganha torre e cada rua que cruza ganha portão.',
    terreno: 'Comece na beira de um andar e puxe: só muda o que está em volta.',
  },
  caverna: {
    bairro: 'Contorne um lugar no salão e solte. Contornando a parede, nascem também as casas escavadas na rocha.',
    rua: 'Puxe uma rua. Por cima do abismo, do lago ou da lava ela vira ponte; na rocha, ela para.',
    muralha: 'Puxe a muralha. Cada rua que cruza ganha portão.',
    terreno: 'Pinte a rocha encostada no salão: a caverna abre e o bairro cresce para dentro.',
  },
}

export function dicaDoAlto(mesa) {
  if (mesa.ferramenta === 'terreno') return O_QUE_FAZ[mesa.terrenoNovo().faz]
  return DICAS[mesa.estado.relevo.feitio][mesa.ferramenta]
}

export function criarCartoesDoAlto({ mesa, acertar, aoAcertar, el, cabeca, corpo, opcoes, faixa, medida, liga }) {
  return { daCidade, terrenoNovo, naPassagem }

  /** O que a cidade inteira escolhe. */
  function daCidade() {
    const alca = (rotulo, menos, mais, qual) => {
      const f = faixa(rotulo, menos, mais, () => mesa.estado[qual], (v) => ({ [qual]: v }), (m) => mesa.experimentar('cidade', 0, m), (m) => mesa.firmar('cidade', 0, m))
      f.prepend(el('p', { className: 'gr-campo__rot' }, rotulo))
      return f
    }
    if (mesa.estado.relevo.feitio === 'montanha') {
      const neve = alca('Neve', 'Sem neve', 'Muita neve', 'neve')
      // No deserto não neva: o controle sai da frente e o que ele escolheu espera a grama voltar.
      aoAcertar(() => { neve.hidden = Boolean(mesa.estado.terreno) })
      return [neve]
    }
    const forca = alca('Força da luz', 'Fraca', 'Forte', 'luz')
    aoAcertar(() => { forca.hidden = !mesa.estado.noite })
    return [
      opcoes('No fundo', [['agua', 'Lago escuro'], ['lava', 'Rio de lava']], () => mesa.estado.fundo, (fundo) => mesa.mudar('cidade', 0, { fundo })),
      liga('Escuridão', 'Só a luz da cidade. Desligue para mexer com tudo claro', () => Boolean(mesa.estado.noite), (noite) => mesa.mudar('cidade', 0, { noite })),
      forca,
    ]
  }

  function terrenoNovo() {
    const { feitio } = mesa.estado.relevo
    const ler = mesa.terrenoNovo
    const muda = (m) => {
      Object.assign(ler(), m)
      acertar()
    }
    const nota = el('p', { className: 'gr-nota' })
    const pincel = medida('Tamanho do pincel', 4, 30, 1, (v) => `${v} quadrados`, () => ler().tamanho, (tamanho) => ({ tamanho }), muda, muda)
    aoAcertar(() => {
      nota.textContent = O_QUE_FAZ[ler().faz]
      pincel.hidden = !TEM_PINCEL[ler().faz]
    })
    return [cabeca(NOME_DO_TERRENO[feitio], () => 'Vale para o próximo traço'), corpo(
      opcoes('O traço faz', feitio === 'montanha' ? O_QUE_O_TERRACO_FAZ : O_QUE_O_CAVAR_FAZ, () => ler().faz, (faz) => muda({ faz })),
      nota,
      pincel,
      el('p', { className: 'gr-nota' }, 'Saem só as casas que a mudança alcança, e as novas nascem em volta. Casa aberta fica, com aviso.'),
    )]
  }

  /** Só a rua que troca de andar ou passa por cima do vão tem o que escolher; quem sabe é a conta, um instante depois. */
  function naPassagem(id, ler) {
    const sobe = opcoes('Onde troca de andar', PASSAGENS, () => ler().passagem || 'auto', (passagem) => mesa.mudar('rua', id, { passagem }))
    const cruza = opcoes('Por cima do vão', TRAVESSIAS_DO_ALTO, () => ler().travessia || 'auto', (travessia) => mesa.mudar('rua', id, { travessia }))
    const nota = el('p', { className: 'gr-nota' })
    aoAcertar(() => {
      const { lances = 0, pontes = [] } = mesa.passagens[id] || {}
      sobe.hidden = !lances
      cruza.hidden = nota.hidden = !pontes.length
      nota.textContent = `Ponte de ${Math.max(0, ...pontes)} quadrados. A de pedra vai até ${PONTE_DE_PEDRA} e a de corda até ${PONTE_DE_CORDA}.`
    })
    return [sobe, cruza, nota]
  }
}
