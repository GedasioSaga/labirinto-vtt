/**
 * OS CARTÕES das cidades de hoje: bairro, via, escudo, construção e a noite. As peças (faixa, opções, liga) são as do
 * painel; aqui só se diz o que cada cartão pergunta.
 */
import { lugarDaCasa } from '../cidade.js'
import { abreEste } from './gestosDeHoje.js'
import { USOS, especieDaCasa } from './lotes.js'
import { CLASSES } from './vias.js'

const VIAS = { moderna: ['rua', 'avenida', 'viaduto', 'trilho', 'rio'], scifi: ['rua', 'avenida', 'viaduto', 'trilho', 'passarela', 'rio'] }
const NIVEIS = [[0, 'Chão'], [1, 'Suspenso 1'], [2, 'Suspenso 2']]
const O_QUE_FAZ = {
  rua: 'Com calçada, vaga dos dois lados e faixa de pedestre nas esquinas.',
  avenida: 'Duas faixas de cada mão e canteiro no meio.',
  viaduto: 'Sobe, passa por cima das outras ruas e desce. Precisa de 32 quadrados para as rampas.',
  trilho: 'Linha de trem no alto. Quem está embaixo só sai do lugar dos trilhos.',
  passarela: 'Liga duas plataformas. A ponta que cai fora delas desce até o chão.',
  rio: 'A água leva o que está no caminho. Toda rua que cruza vira ponte.',
}
export const DICAS_DE_HOJE = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto. Clique numa construção, numa via ou num bairro para mexer nele.',
  bairro: 'Contorne um lugar e solte: o que está dentro sai e o bairro novo nasce de frente para as ruas. Clicar ponto a ponto também vale.',
  rua: 'Puxe uma via. O que está no caminho desbota, sai e nasce de novo de frente para ela.',
  muralha: 'Contorne a cidade com o escudo. Cada rua que cruza ganha portão.',
  apagar: 'Clique numa construção ou numa via. O lote da construção apagada fica vazio.',
}

export function criarCartoesDeHoje({ chaoDoBairro, mesa, acertar, aoAcertar, el, cabeca, corpo, opcoes, faixa, medida, liga, fim, quantas }) {
  const novo = () => mesa.novo.hoje[mesa.estado.tema]
  const usos = () => USOS[mesa.estado.tema]

  return { noite, bairroNovo, oBairro, viaNova, aVia, escudoNovo, oEscudo, aConstrucao }

  function noite() {
    const forca = faixa('Força da luz', 'Fraca', 'Forte', () => mesa.estado.luz, (luz) => ({ luz }), (m) => mesa.experimentar('cidade', 0, m), (m) => mesa.firmar('cidade', 0, m))
    forca.prepend(el('p', { className: 'gr-campo__rot' }, 'Força da luz'))
    aoAcertar(() => { forca.hidden = !mesa.estado.noite })
    return [liga('Noite', 'Acende janelas, postes e letreiros', () => Boolean(mesa.estado.noite), (v) => mesa.mudar('cidade', 0, { noite: v })), forca]
  }

  function bairroNovo() {
    const ler = () => novo().bairro
    const muda = (m) => {
      if (m.uso) Object.assign(ler(), { uso: m.uso, escolhas: { ...ler().escolhas, altura: usos()[m.uso].altura } })
      else if (m.nivel !== undefined) ler().nivel = m.nivel
      else Object.assign(ler().escolhas, m)
      acertar()
    }
    const niveis = mesa.estado.tema === 'scifi' ? [opcoes('Nível', NIVEIS, () => ler().nivel, (nivel) => muda({ nivel })), el('p', { className: 'gr-nota' }, 'Suspenso, o bairro nasce numa plataforma por cima das ruas. Ligue uma à outra com a passarela.')] : []
    return [cabeca('Bairro novo', () => 'Vale para o próximo que você contornar'), corpo(...escolhas(ler, { anda: muda, para: muda }), ...niveis)]
  }

  function oBairro(id) {
    const ler = () => mesa.estado.bairros.find((b) => b.id === id)
    const quantos = () => mesa.estado.casas.filter((c) => lugarDaCasa(c).bairro === id).length
    const vazios = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.encherVazios(id) })
    const sorteio = el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.sortear(id) }, 'Sorteio novo')
    aoAcertar(() => {
      const n = ler().vazios.length
      const semCasa = Boolean(usos()[ler().uso].semCasa)
      sorteio.hidden = vazios.hidden = semCasa
      vazios.disabled = !n
      vazios.textContent = n ? `Encher os vazios (${n})` : 'Nenhum lote vazio'
    })
    return [
      cabeca(ler().nivel ? 'Plataforma' : 'Bairro', () => (usos()[ler().uso].semCasa ? 'Lago, pista e árvores' : quantas(quantos(), 'construção', 'construções'))),
      corpo(
        sorteio,
        ...escolhas(ler, { anda: (m) => mesa.experimentar('bairro', id, m), para: (m) => mesa.firmar('bairro', id, m), clica: (m) => mesa.mudar('bairro', id, m) }),
        ...(ler().nivel ? [] : chaoDoBairro(() => [id])),
        ler().nivel ? el('p', { className: 'gr-nota' }, 'A jogadora anda na rua, embaixo: o que está em cima da plataforma ela ainda não vê.') : null,
        vazios,
        fim(ler().nivel ? 'Apagar a plataforma' : 'Apagar o bairro', { tipo: 'bairro', id }),
      ),
    ]
  }

  function escolhas(ler, { anda, para, clica = para }) {
    const daConstrucao = [
      faixa('Altura', 'Baixas', 'Altas', () => ler().escolhas.altura, (altura) => ({ altura }), anda, para),
      faixa('Espaçamento', 'Juntas', 'Espaçadas', () => ler().escolhas.espaco, (espaco) => ({ espaco }), anda, para),
    ]
    const idade = faixa('Idade', 'Novo', 'Gasto', () => ler().escolhas.idade, (v) => ({ idade: v }), anda, para)
    // Parque não tem construção: sobra só o verde.
    aoAcertar(() => { for (const c of [...daConstrucao, idade]) c.hidden = Boolean(usos()[ler().uso].semCasa) })
    return [
      opcoes('Uso', Object.entries(usos()).map(([id, u]) => [id, u.nome]), () => ler().uso, (uso) => clica({ uso })),
      ...daConstrucao,
      faixa('Verde', 'Pouco verde', 'Muito verde', () => ler().escolhas.verde, (verde) => ({ verde }), anda, para),
      idade,
    ]
  }

  function viaNova() {
    const nota = el('p', { className: 'gr-nota' })
    aoAcertar(() => { nota.textContent = O_QUE_FAZ[novo().rua.via] })
    return [cabeca('Via nova', () => 'Vale para a próxima que você puxar'), corpo(queVia(() => novo().rua.via, (via) => {
      novo().rua.via = via
      acertar()
    }), nota)]
  }
  function aVia(tipo, id) {
    const ler = () => mesa.estado[{ rua: 'ruas', elevada: 'elevadas', rio: 'aguas' }[tipo]].find((v) => v.id === id)
    const { classe } = ler()
    const apagar = fim(`Apagar: ${CLASSES[classe].nome.toLowerCase()}`, { tipo, id })
    const largura = () => `${ler().largura.toLocaleString('pt-BR')} quadrados de largura`
    // Rotatória e passarela nascem de um desenho próprio: trocar por outra via não faz sentido.
    if (classe === 'rotatoria' || classe === 'passarela') return [cabeca(CLASSES[classe].nome, largura), corpo(apagar)]
    return [cabeca(CLASSES[classe].nome, largura), corpo(queVia(() => ler().classe, (via) => mesa.mudar(tipo, id, { via }), true), apagar)]
  }
  function queVia(ler, muda, semPassarela = false) {
    const quais = VIAS[mesa.estado.tema].filter((v) => !semPassarela || v !== 'passarela')
    return opcoes('Que via', quais.map((v) => [v, CLASSES[v].nome]), ler, muda)
  }

  function escudoNovo() {
    return [cabeca('Escudo novo', () => 'Contorne o que ele protege'), corpo(el('p', { className: 'gr-nota' }, 'O escudo é um muro de luz: segura quem anda, mas deixa ver o outro lado. Onde uma rua cruza nasce um portão.'))]
  }
  function oEscudo(id) {
    return [cabeca('Escudo', () => 'Dá a volta inteira'), corpo(el('p', { className: 'gr-nota' }, 'Os portões acompanham as ruas: puxe outra rua por ele e nasce outro portão.'), fim('Apagar o escudo', { tipo: 'muralha', id }))]
  }

  function aConstrucao(n) {
    const ler = () => mesa.estado.casas.find((c) => c[0] === n)
    const { nome } = especieDaCasa(ler())
    const [, , , , , , andares] = ler()
    const aberta = () => (ler()[8] & 1) === 1
    const abre = el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.abrir(n, !aberta()) })
    aoAcertar(() => { abre.textContent = aberta() ? 'Fechar' : andares > 1 ? 'Abrir um andar' : 'Abrir' })
    const andar = medida('Andar', 0, Math.max(1, andares - 1), 1, (v) => (v ? `${v}º` : 'Térreo'), () => ler()[8] >> 1, (v) => ({ andar: v }), (m) => mesa.experimentar('casa', n, m), (m) => mesa.firmar('casa', n, m))
    aoAcertar(() => { andar.hidden = !aberta() || andares < 2 })
    const dentro = abreEste(ler()) ? [abre, andar, el('p', { className: 'gr-nota' }, 'Só você vê os cômodos. Para a jogadora ela continua fechada, igual às outras.')] : [el('p', { className: 'gr-nota' }, 'Lugar aberto: não há cômodos para mostrar.')]
    return [
      cabeca(nome, () => (andares > 1 ? `${andares} andares` : andares ? 'Só o térreo' : 'A céu aberto')),
      corpo(
        ...dentro,
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.escolher({ tipo: 'bairro', id: lugarDaCasa(ler()).bairro }) }, 'Mexer no bairro dela'),
        fim(`Apagar: ${nome.toLowerCase()}`, { tipo: 'casa', id: n }),
      ),
    ]
  }
}
