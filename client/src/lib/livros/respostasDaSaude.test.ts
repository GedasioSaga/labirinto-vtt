import { describe, expect, it } from 'vitest'
import { paraOFio, type CartaoDaFicha, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { agruparSaude, type GrupoDaSaude } from './gruposDaSaude'
import { aplicarResposta, desfazerResposta, opcoesDoGrupo, podeGravar, respostaNaCarta, respostaPadrao, type AntesDaCarta, type IdDaOpcao, type RespostaDoLote } from './respostasDaSaude'
import { cartaoDaFicha, corrigirCampo, lerSaude } from './saude'
import { atributoDaCarta, contagemDaCarta, fichaDoKit, fichasDoKit, ideiaDaCarta, NOMES_DAS_IDEIAS, numeroDaCarta, valorDaCarta, type NomeDaIdeia } from './saudeEmLote.testkit'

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
})
