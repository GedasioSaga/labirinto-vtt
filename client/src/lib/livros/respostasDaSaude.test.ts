import { describe, expect, it } from 'vitest'
import { paraOFio, type CartaoDaFicha, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { agruparSaude, type GrupoDaSaude } from './gruposDaSaude'
import { aplicarResposta, desfazerResposta, opcoesDoGrupo, podeGravar, respostaNaCarta, respostaPadrao, type AntesDaCarta, type IdDaOpcao, type RespostaDoLote } from './respostasDaSaude'
import { cartaoDaFicha, corrigirCampo, lerSaude, type CampoDaSaude } from './saude'
import { atributoDaCarta, contagemDaCarta, FAMILIAS_DE_SENTIDO, fichaDoKit, fichasComTextos, fichasDoKit, ideiaDaCarta, NOMES_DAS_IDEIAS, numeroDaCarta, valorDaCarta, type NomeDaIdeia } from './saudeEmLote.testkit'

/** O que o app recomenda para cada ideia, o que o mestre responde e como a carta `n` tem de ficar (o número e o atributo dela). */
const RESPOSTAS: Record<NomeDaIdeia, { recomenda: IdDaOpcao | null; responde: IdDaOpcao; campo: string; fica: (n: number) => string }> = {
  usos: { recomenda: 'usos', responde: 'usos', campo: 'tempo', fica: (n) => `${contagemDaCarta(n)} vezes por batalha` },
  recarga: { recomenda: 'recarga', responde: 'recarga', campo: 'tempo', fica: (n) => `${contagemDaCarta(n)} turnos` },
  descanso: { recomenda: null, responde: 'semEspera', campo: 'tempo', fica: () => '' },
  acaoSemA: { recomenda: 'regra:acaoSemA', responde: 'regra:acaoSemA', campo: 'acao', fica: (n) => ['Ação Bônus', 'Ação simples', 'Ação Completa'][n % 3] },
  bonus: { recomenda: 'acao:bonus', responde: 'acao:bonus', campo: 'acao', fica: () => 'Ação Bônus' },
  frase: { recomenda: 'regra:custoComFrase', responde: 'regra:custoComFrase', campo: 'custo', fica: () => '' },
  sp: { recomenda: 'custoSp', responde: 'custoSp', campo: 'custo', fica: (n) => `${valorDaCarta(n)} SP` },
  vida: { recomenda: 'custoHp', responde: 'custoHp', campo: 'custo', fica: (n) => `${valorDaCarta(n)} HP` },
  abreviacao: { recomenda: 'regra:abreviacao', responde: 'regra:abreviacao', campo: 'dano', fica: (n) => `${atributoDaCarta(n)} + ${valorDaCarta(n)}` },
  dado: { recomenda: 'regra:dadoNaMedia', responde: 'regra:dadoNaMedia', campo: 'dano', fica: (n) => `${Math.floor((contagemDaCarta(n) * 7) / 2)} + ${valorDaCarta(n)}` },
  escudo: { recomenda: 'regra:ignoraEscudo', responde: 'regra:ignoraEscudo', campo: 'dano', fica: (n) => `${atributoDaCarta(n)} + ${valorDaCarta(n)}` },
  conta: { recomenda: null, responde: 'escrever', campo: 'dano', fica: (n) => `${atributoDaCarta(n)} + ${valorDaCarta(n)}` },
}

/** O que o app recomenda para um texto sozinho; `null` = sem palpite seguro, e nada vem marcado. */
const PALPITES: readonly [CampoDaSaude, string, IdDaOpcao | null][] = [
  // Dois números, uma conta de batalhas ou uma duração: nenhuma das respostas prontas diz isso.
  ['tempo', 'Uma vez a cada duas batalhas', null],
  ['tempo', '2 vezes a cada 3 turnos', null],
  ['tempo', 'Recarrega em 2 a 4 turnos', null],
  ['tempo', '3 turnos ou 2 vezes', null],
  ['tempo', 'Queima o alvo 3 turnos', null],
  ['tempo', '1 vez por aliado', null],
  ['tempo', '1 vez por dia, no máximo', null],
  ['tempo', 'Dura 4 turnos depois de usar', null],
  ['tempo', 'Só depois de 3 turnos', 'recarga'],
  ['tempo', 'Recarrega em 4 turnos', 'recarga'],
  ['tempo', 'Uma vez em cada batalha', 'usos'],
  // Preço que cresce com outra coisa não é preço fixo.
  ['custo', '10 SP por aliado', null],
  ['custo', '5 SP por metro', null],
  ['custo', 'Gasta 10 SP/alvo', null],
  ['custo', 'Gasta até 30 de SP', null],
  ['custo', 'Gasta 10 SP enquanto dura', null],
  ['custo', 'Gasta 10 SP a cada turno', 'custoPorTurno'],
  ['custo', 'Gasta 10 SP por uso', 'custoSp'],
  ['acao', 'Só quando o alvo gasta a reação', null],
]

const daFicha = (fichas: readonly Personagem[], fichaId: string, cartaoId: string): CartaoDaFicha => {
  const ficha = fichas.find((candidata) => candidata.id === fichaId)
  const carta = ficha === undefined ? undefined : cartaoDaFicha(ficha, cartaoId)
  if (carta === undefined) throw new Error(`sem a carta ${cartaoId}`)
  return carta
}

const gruposDe = (fichas: readonly Personagem[]): GrupoDaSaude[] => agruparSaude(lerSaude(fichas, SISTEMA_ONE_PIECE).achados, fichas, SISTEMA_ONE_PIECE, new Set()).grupos

/** Uma ficha com uma carta só, e o grupo que sai dela. */
function umaCarta(campos: Record<string, string>, resto: Partial<CartaoDaFicha> = {}): { fichas: Personagem[]; grupo: GrupoDaSaude } {
  const fichas = [fichaDoKit('f1', 'Bia', [{ id: 'c1', nome: 'Rede de Sal', extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], ...resto, campos }])]
  return { fichas, grupo: gruposDe(fichas)[0] }
}

describe('Corrigir em lote: as respostas', () => {
  it('lê as 300 cartas com o número de cada uma e desfaz igual; na dúvida não grava; e a jogadora só vê o que é dela', () => {
    // 12 respostas, 300 cartas: cada uma com o número e o atributo dela, e desfazer devolve as fichas iguais.
    const deAntes = fichasDoKit()
    let fichas = deAntes
    const feitos: AntesDaCarta[][] = []
    for (const grupo of gruposDe(deAntes)) {
      const ideia = NOMES_DAS_IDEIAS.find((nome) => nome === ideiaDaCarta(grupo.modelo.cartaoId))
      if (ideia === undefined) throw new Error('ideia fora do kit')
      const { recomenda, responde, fica } = RESPOSTAS[ideia]
      expect(opcoesDoGrupo(grupo, SISTEMA_ONE_PIECE).find((opcao) => opcao.recomendada)?.id ?? null, `a recomendada de "${grupo.modelo.texto}"`).toBe(recomenda)
      const resposta = { ...respostaPadrao(grupo, responde), novo: fica(numeroDaCarta(grupo.modelo.cartaoId)) }
      const feito = aplicarResposta(fichas, SISTEMA_ONE_PIECE, grupo.cartas, resposta)
      expect(feito.antes).toHaveLength(grupo.cartas.length)
      feitos.push(feito.antes)
      fichas = feito.personagens
      for (const { personagemId, cartaoId, texto } of grupo.cartas) {
        const { campos } = daFicha(fichas, personagemId, cartaoId)
        expect(campos[RESPOSTAS[ideia].campo], `${cartaoId}: "${texto}"`).toBe(fica(numeroDaCarta(cartaoId)))
        // Nada se perde: a frase que o texto novo não diz foi para a Descrição; a que ele diz inteira, não.
        const naDescricao = ideia === 'descanso' ? `Um golpe inventado.\n\nTempo: ${texto}` : ideia === 'frase' ? `Um golpe inventado.\n\n${texto}` : 'Um golpe inventado.'
        expect(campos.descricao, `a Descrição de ${cartaoId}`).toBe(naDescricao)
        if (ideia === 'escudo') expect(campos.efeito).toBe('Perfurante')
      }
    }
    expect(lerSaude(fichas, SISTEMA_ONE_PIECE).achados.filter((achado) => achado.leitura.estado === 'naoLe')).toEqual([])
    expect(feitos.reverse().reduce<Personagem[]>((atuais, antes) => desfazerResposta(atuais, antes).personagens, fichas)).toEqual(deAntes)

    // Na dúvida não grava: texto mudado no meio, aviso da batalha, número que não casa, edição depois do lote.
    const usos = gruposDe(deAntes).find((grupo) => ideiaDaCarta(grupo.modelo.cartaoId) === 'usos')
    if (usos === undefined) throw new Error('sem o grupo dos usos')
    const resposta = respostaPadrao(usos, 'usos')
    const [primeira, segunda] = usos.cartas

    // O mestre mudou o texto em outra janela depois de a pergunta aparecer: a carta fica como ele deixou.
    const mudada = deAntes.map((ficha) => (ficha.id === primeira.personagemId ? corrigirCampo(ficha, primeira.cartaoId, 'tempo', '5 turnos') : ficha))
    const feito = aplicarResposta(mudada, SISTEMA_ONE_PIECE, usos.cartas, resposta)
    expect(feito.antes).toHaveLength(usos.cartas.length - 1)
    expect(daFicha(feito.personagens, primeira.personagemId, primeira.cartaoId).campos.tempo).toBe('5 turnos')

    // Mexeu numa carta depois do lote: o Desfazer devolve as outras e respeita essa.
    const editada = feito.personagens.map((ficha) => (ficha.id === segunda.personagemId ? corrigirCampo(ficha, segunda.cartaoId, 'tempo', '1 vez por batalha') : ficha))
    const desfeito = desfazerResposta(editada, feito.antes)
    expect(desfeito.voltaram).toBe(usos.cartas.length - 2)
    expect(daFicha(desfeito.personagens, segunda.personagemId, segunda.cartaoId).campos.tempo).toBe('1 vez por batalha')

    // A batalha lê a Descrição: a frase guardada lá criaria um selo, e a tela avisa.
    const comSelo = umaCarta({ tempo: 'Queima quem usa durante 2 turnos', descricao: 'Fogo.' }).grupo
    const lida = respostaNaCarta(respostaPadrao(comSelo, 'semEspera'), comSelo.modelo, SISTEMA_ONE_PIECE)
    expect(lida).toMatchObject({ sobra: true, aviso: 'Com a frase na Descrição, a batalha passaria a sugerir o selo Queimando 2.' })
    expect(opcoesDoGrupo(comSelo, SISTEMA_ONE_PIECE).some((opcao) => opcao.recomendada), '"durante 2 turnos" é duração, não espera').toBe(false)
    const semFrase = respostaNaCarta({ ...respostaPadrao(comSelo, 'semEspera'), guardarFrase: false }, comSelo.modelo, SISTEMA_ONE_PIECE)
    expect('semJeito' in semFrase || semFrase.aviso).toBe(undefined)

    // Palpite só com certeza: na dúvida, nenhuma resposta vem marcada.
    const recomendadaDe = (campo: CampoDaSaude, texto: string) => opcoesDoGrupo(gruposDe(fichasComTextos(campo, [texto]))[0], SISTEMA_ONE_PIECE).find((opcao) => opcao.recomendada)?.id ?? null
    expect(PALPITES.map(([campo, texto]) => [campo, texto, recomendadaDe(campo, texto)])).toEqual(PALPITES)

    // A carta que diz outra coisa que a da pergunta começa desmarcada, com o que ela diz de diferente.
    const dosCustos = gruposDe(fichasComTextos('custo', ['Gasta 10 de SP']))[0]
    const avisoCom = (texto: string, valor: number | null = null) => {
      const resultado = respostaNaCarta({ ...respostaPadrao(dosCustos, 'custoSp'), valor }, { ...dosCustos.modelo, texto }, SISTEMA_ONE_PIECE)
      return 'semJeito' in resultado ? resultado.semJeito : resultado.aviso
    }
    expect(avisoCom('Gasta 12 de SP')).toBe(undefined)
    expect(avisoCom('Gasta 30 de HP')).toBe('Esta fala de HP, não de SP.')
    expect(avisoCom('Gasta 8 de SP por turno')).toBe('Esta também fala de turno.')
    expect(avisoCom('Gasta até 30 de SP')).toBe('Esta não diz o mesmo que a da pergunta.')
    // Marcada assim mesmo, a frase dela não some: vai para a Descrição, mesmo sem palavra de sobra.
    const porTurno = gruposDe(fichasComTextos('custo', ['Gasta 10 de SP por turno']))[0]
    expect(respostaNaCarta(respostaPadrao(porTurno, 'custoPorTurno'), { ...porTurno.modelo, texto: 'Gasta 8 de SP' }, SISTEMA_ONE_PIECE)).toMatchObject({
      sugestao: { campos: { custo: '8 SP por turno', descricao: 'Um golpe inventado.\n\nCusto: Gasta 8 de SP' } },
      aviso: 'Esta não fala de turno.',
    })
    // "O mesmo para todas": o número é do mestre, então a carta sem número entra; a de HP continua com o aviso.
    expect([avisoCom('Gasta uns bons SP', 10), avisoCom('Gasta 30 de HP', 10)]).toEqual([undefined, 'Esta fala de HP, não de SP.'])

    // Ensinar por uma carta: o número que mudou de lugar vai junto; o que não casa fica de fora, com o porquê.
    const { grupo } = umaCarta({ tempo: 'Usa 2 vezes e descansa 3 turnos' })
    const escrita: RespostaDoLote = { ...respostaPadrao(grupo, 'escrever'), novo: '3 turnos' }
    const comoFica = (texto: string, novo = escrita.novo) => {
      const resultado = respostaNaCarta({ ...escrita, novo }, { ...grupo.modelo, texto }, SISTEMA_ONE_PIECE)
      return podeGravar(resultado) ? resultado.sugestao.campos.tempo : 'fica de fora'
    }
    expect([comoFica('Usa 5 vezes e descansa 4 turnos'), comoFica('Descansa 4 turnos'), comoFica('Usa 5 vezes e descansa 4 turnos', '6 turnos'), comoFica('Usa 2 vezes e descansa 3 turnos', '6 turnos')]).toEqual(['4 turnos', 'fica de fora', 'fica de fora', '6 turnos'])

    // O lado da jogadora: ela recebe o texto novo, e a carta oculta corrigida continua sem sair do mestre.
    const daBia = [fichaDoKit('bia', 'Bia', [{ ...primeira.cartao, id: 'aberta' }, { ...primeira.cartao, id: 'segredo', nome: 'Golpe guardado', oculta: true }])]
    const alvos = ['aberta', 'segredo'].map((cartaoId) => ({ personagemId: 'bia', cartaoId, campo: 'tempo' as const, texto: primeira.texto }))
    const corrigida = aplicarResposta(daBia, SISTEMA_ONE_PIECE, alvos, resposta)
    expect(corrigida.antes).toHaveLength(2)
    const noFio = paraOFio(corrigida.personagens[0])
    expect(noFio.abas.habilidades.map((carta) => [carta.id, carta.campos.tempo])).toEqual([['aberta', '2 vezes por batalha']])
    expect(JSON.stringify(noFio)).not.toContain('Golpe guardado')
  })

  it('condição, negação, fração, sentido contrário ou número que depende nunca vêm com resposta marcada; a carta que destoa começa desmarcada, com o motivo', () => {
    const recomendada = (campo: CampoDaSaude, texto: string) => opcoesDoGrupo(gruposDe(fichasComTextos(campo, [texto]))[0], SISTEMA_ONE_PIECE).find((opcao) => opcao.recomendada)?.id ?? null
    const lidos = FAMILIAS_DE_SENTIDO.flatMap(({ campo, certa, iguais, destoam }) => [certa, ...iguais, ...destoam].map((texto) => `${texto}: ${recomendada(campo, texto)}`))
    expect(lidos).toEqual(FAMILIAS_DE_SENTIDO.flatMap(({ certa, palpite, iguais, destoam }) => [...[certa, ...iguais].map((texto) => `${texto}: ${palpite}`), ...destoam.map((texto) => `${texto}: null`)]))

    // Mesmo que duas ideias caíssem na mesma pergunta: a que destoa vem com aviso (a tela a deixa desmarcada), e a frase dela é guardada.
    const naPergunta = (campo: CampoDaSaude, modelo: string, texto: string, opcao: IdDaOpcao, novo = '') => {
      const [grupo] = gruposDe(fichasComTextos(campo, [modelo]))
      const [outro] = gruposDe(fichasComTextos(campo, [texto]))
      const resultado = respostaNaCarta({ ...respostaPadrao(grupo, opcao), novo }, outro.modelo, SISTEMA_ONE_PIECE)
      return 'semJeito' in resultado ? resultado.semJeito : [resultado.aviso, resultado.sobra]
    }
    expect(naPergunta('custo', 'até 30 de SP', 'Devolve 10 de SP para ele', 'custoSp')).toEqual(['Esta fala de devolver, e a da pergunta não.', true])
    expect(naPergunta('custo', 'Perde 15 de vida ao usar', 'Recupera 15 de vida ao usar', 'custoHp')).toEqual(['Esta fala de recuperar, não de perder.', true])
    expect(naPergunta('custo', 'Gasta 10 de SP', 'Gasta 10 de SP se estiver molhado', 'custoSp')).toEqual(['Esta também fala de condição.', true])
    expect(naPergunta('custo', 'Gasta 10 de SP', 'Gasta 10 de SP no mar', 'custoSp')).toEqual(['Esta não diz o mesmo que a da pergunta.', true])
    // "Escrever eu mesmo" ensina por uma carta: a de outra ação não vira Bônus calada.
    expect(naPergunta('acao', 'ção Bônus', 'cao simples', 'escrever', 'Ação Bônus')).toEqual(['Esta fala de Ação Simples, não de Ação Bônus.', true])
  })
})
