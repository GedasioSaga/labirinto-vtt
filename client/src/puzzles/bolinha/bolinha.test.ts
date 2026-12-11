import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { lerAcaoNoPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import { DIRECOES_DA_BOLINHA, LABIRINTOS_DE_FABRICA } from '../tipos'
import type { BolinhaDoPuzzle, ContextoDoMotor, DirecaoDaBolinha, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { BIT_DA_DIRECAO, bolinhaPadrao, labirintoDaBolinha, lerBolinha, paradaDaRolagem, rolar, semArmadilha, solucaoDaBolinha, vizinha } from './bolinha'
import type { Labirinto } from './bolinha'
import { filaDasInclinacoes, posicaoNaTrajetoria, trajetoriaDaRolagem } from './fisica'

/**
 * O LABIRINTO DA BOLINHA (28/11): a bolinha nunca atravessa parede (nem na
 * regra do host, nem no desenho com quadro atrasado); chegar à saída destrava e
 * cair num buraco volta; e o fio leva uma inclinação por rolagem e a caixa
 * pequena, sem a semente nem o mínimo.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
const BENTO: QuemMexe = { personagemId: 'p-bento', tokenId: 't-bento', nome: 'Bento' }
const T0 = 1_700_000_000_000

function contexto(quem: QuemMexe, agora: number): ContextoDoMotor {
  let n = 0
  return { quem, agora, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function caixa(mudar: Partial<BolinhaDoPuzzle> = {}): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...bolinhaPadrao(4242), ...mudar }, desfecho: { ...base.desfecho, abrePorta: true } }
}

function inclinar(puzzle: Puzzle, progresso: ProgressoDoPuzzle, direcao: DirecaoDaBolinha, quem: QuemMexe = LARA, agora: number = T0) {
  return agirNoPuzzle(puzzle, progresso, [], { tipo: 'inclinar', direcao }, contexto(quem, agora))
}

function labirintoDe(puzzle: Puzzle): Labirinto {
  return labirintoDaBolinha(puzzle.futuro as BolinhaDoPuzzle)
}

/** Uma casa aonde a bolinha chega (que não é o começo) com uma inclinação que cai num buraco, e o caminho até ela. */
function quedaLongeDoComeco(labirinto: Labirinto): { caminho: DirecaoDaBolinha[]; casa: number; cai: DirecaoDaBolinha } | null {
  const veio = new Map<number, { de: number; direcao: DirecaoDaBolinha } | null>([[labirinto.inicio, null]])
  const fila = [labirinto.inicio]
  for (let i = 0; i < fila.length; i++) {
    const casa = fila[i] ?? labirinto.inicio
    for (const direcao of DIRECOES_DA_BOLINHA) {
      const rolagem = rolar(labirinto, casa, direcao)
      if (rolagem.fim === 'caiu' && casa !== labirinto.inicio) {
        const caminho: DirecaoDaBolinha[] = []
        for (let volta = veio.get(casa); volta !== null && volta !== undefined; volta = veio.get(volta.de)) caminho.unshift(volta.direcao)
        return { caminho, casa, cai: direcao }
      }
      if (rolagem.fim !== 'parou') continue
      const parou = paradaDaRolagem(rolagem, labirinto, 'comeco')
      if (veio.has(parou)) continue
      veio.set(parou, { de: casa, direcao })
      fila.push(parou)
    }
  }
  return null
}

describe('labirinto da bolinha', () => {
  it('a bolinha não atravessa parede: nem na regra do host, nem no desenho com quadro atrasado', () => {
    const desenhos: Partial<BolinhaDoPuzzle>[] = [
      ...LABIRINTOS_DE_FABRICA.map((fabrica) => ({ desenho: 'fabrica' as const, fabrica, buracos: true })),
      ...[5, 7, 9].map((lado) => ({ desenho: 'gerado' as const, lado, semente: 90_000 + lado, buracos: true })),
    ]
    for (const mudar of desenhos) {
      const puzzle = caixa(mudar)
      const labirinto = labirintoDe(puzzle)
      const total = labirinto.lado * labirinto.lado
      for (let casa = 0; casa < total; casa++) {
        for (const direcao of DIRECOES_DA_BOLINHA) {
          const aberta = ((labirinto.paredes[casa] ?? 15) & BIT_DA_DIRECAO[direcao]) === 0
          const outra = vizinha(casa, direcao, labirinto.lado)
          // A parede é a mesma dos dois lados, e a borda é fechada.
          if (aberta) expect(outra >= 0 && outra < total && Math.abs((outra % labirinto.lado) - (casa % labirinto.lado)) <= 1, `${JSON.stringify(mudar)}: borda aberta em ${casa}`).toBe(true)
          const rolagem = rolar(labirinto, casa, direcao)
          for (let i = 1; i < rolagem.caminho.length; i++) {
            const de = rolagem.caminho[i - 1] ?? -1
            expect((labirinto.paredes[de] ?? 15) & BIT_DA_DIRECAO[direcao], `${JSON.stringify(mudar)}: atravessou a parede de ${de} ${direcao}`).toBe(0)
            expect(rolagem.caminho[i]).toBe(vizinha(de, direcao, labirinto.lado))
          }
          if (rolagem.fim === 'parou') expect((labirinto.paredes[rolagem.caminho.at(-1) ?? -1] ?? 15) & BIT_DA_DIRECAO[direcao]).not.toBe(0)
        }
      }
      // O host rola igual: do começo, cada lado leva a bolinha aonde a regra manda, e o lado encostado não muda nada.
      for (const direcao of DIRECOES_DA_BOLINHA) {
        const comeco = progressoInicial(puzzle)
        const feito = inclinar(puzzle, comeco, direcao)
        const rolagem = rolar(labirinto, labirinto.inicio, direcao)
        if (rolagem.caminho.length === 1) {
          expect(feito.efeitos).toEqual([{ tipo: 'recusado', motivo: 'bolinha_parada' }])
          expect(feito.progresso.rev).toBe(comeco.rev)
        } else {
          expect(feito.progresso.bolinha?.casa).toBe(paradaDaRolagem(rolagem, labirinto, 'comeco'))
        }
      }
    }
    // O desenho: a qualquer ritmo de quadro (até um quadro de 250 ms), a bolinha fica entre o começo e o fim do caminho e assenta no fim.
    for (let comprimento = 1; comprimento <= 9; comprimento++) {
      for (const quica of [true, false]) {
        const trajetoria = trajetoriaDaRolagem(comprimento, quica)
        for (const quadroMs of [4.2, 16.7, 33.3, 250]) {
          for (let t = 0; t <= trajetoria.duracaoS + 0.5; t += quadroMs / 1000) {
            const s = posicaoNaTrajetoria(trajetoria, t)
            expect(s).toBeGreaterThanOrEqual(0)
            expect(s, `passou da parede: ${comprimento} casas, quadro de ${quadroMs} ms, t=${t}`).toBeLessThanOrEqual(comprimento)
          }
        }
        expect(posicaoNaTrajetoria(trajetoria, trajetoria.duracaoS + 1)).toBe(comprimento)
        expect(trajetoria.duracaoS).toBeLessThan(2)
      }
    }
  })

  it('chegar à saída destrava, e cair num buraco volta (ao começo, ou para onde estava)', () => {
    // Todo labirinto de fábrica, com e sem buracos: a saída se alcança de toda casa, e o caminho mais curto, jogado no motor, destrava na última inclinação.
    for (const fabrica of LABIRINTOS_DE_FABRICA) {
      for (const buracos of [false, true]) {
        const puzzle = caixa({ desenho: 'fabrica', fabrica, buracos })
        const labirinto = labirintoDe(puzzle)
        expect(semArmadilha(labirinto, 'comeco'), `${fabrica} prende a bolinha`).toBe(true)
        const solucao = solucaoDaBolinha(labirinto, 'comeco')
        expect(solucao, `${fabrica} sem solução`).not.toBeNull()
        let progresso = progressoInicial(puzzle)
        for (const [i, direcao] of (solucao?.direcoes ?? []).entries()) {
          const feito = inclinar(puzzle, progresso, direcao)
          progresso = feito.progresso
          const ultima = i === (solucao?.direcoes.length ?? 0) - 1
          expect(progresso.resolvido !== null, `${fabrica}: resolveu na inclinação ${i + 1}`).toBe(ultima)
          if (ultima) expect(feito.efeitos.some((efeito) => efeito.tipo === 'resolveu')).toBe(true)
        }
        expect(progresso.bolinha?.inclinacoes).toBe(solucao?.direcoes.length)
      }
    }

    // Cair: com "volta ao começo", a bolinha volta ao começo; com "volta para onde estava", fica onde estava. Nenhum dos dois destrava.
    for (const aoCair of ['comeco', 'antes'] as const) {
      const puzzle = caixa({ desenho: 'fabrica', fabrica: 'cripta', buracos: true, aoCair })
      const labirinto = labirintoDe(puzzle)
      const queda = quedaLongeDoComeco(labirinto)
      expect(queda).not.toBeNull()
      if (queda === null) return
      let progresso = progressoInicial(puzzle)
      for (const direcao of queda.caminho) progresso = inclinar(puzzle, progresso, direcao).progresso
      expect(progresso.bolinha?.casa).toBe(queda.casa)
      const caiu = inclinar(puzzle, progresso, queda.cai, BENTO).progresso
      expect(caiu.bolinha?.casa).toBe(aoCair === 'comeco' ? labirinto.inicio : queda.casa)
      expect(caiu.bolinha?.quedas).toBe(1)
      expect(caiu.resolvido).toBeNull()
      expect(caiu.bolinha?.ultima).toMatchObject({ de: queda.casa, direcao: queda.cai, por: { nome: 'Bento' } })
    }
    // Sem buracos, a mesma inclinação não cai.
    const semBuracos = caixa({ desenho: 'fabrica', fabrica: 'cripta', buracos: false })
    const furado = labirintoDe(caixa({ desenho: 'fabrica', fabrica: 'cripta', buracos: true }))
    const queda = quedaLongeDoComeco(furado)
    let progresso = progressoInicial(semBuracos)
    for (const direcao of queda?.caminho ?? []) progresso = inclinar(semBuracos, progresso, direcao).progresso
    expect(inclinar(semBuracos, progresso, queda?.cai ?? 'cima').progresso.bolinha?.quedas).toBe(0)

    // O tempo da tentativa: acabou, a bolinha volta ao começo antes de rolar de novo.
    const comTempo = caixa({ desenho: 'fabrica', fabrica: 'claustro', tempo: 30 })
    const lab = labirintoDe(comTempo)
    const anda = DIRECOES_DA_BOLINHA.find((direcao) => rolar(lab, lab.inicio, direcao).caminho.length > 1) ?? 'cima'
    const primeira = inclinar(comTempo, progressoInicial(comTempo), anda, LARA, T0).progresso
    expect(primeira.bolinha?.desde).toBe(T0)
    const longe = primeira.bolinha?.casa ?? lab.inicio
    const volta = DIRECOES_DA_BOLINHA.find((direcao) => rolar(lab, longe, direcao).caminho.length > 1) ?? 'cima'
    const tarde = inclinar(comTempo, primeira, volta, LARA, T0 + 31_000).progresso
    expect(tarde.bolinha?.esgotados).toBe(1)
    expect(tarde.bolinha?.ultima?.de).toBe(lab.inicio)
  })

  it('sincroniza sem inundar o fio: uma inclinação por rolagem, e a caixa pequena, sem a semente nem o mínimo', () => {
    // A fila: vinte pedidos enquanto a bolinha rola mandam um agora e um depois (o mais recente).
    const fila = filaDasInclinacoes<DirecaoDaBolinha>()
    const enviadas: DirecaoDaBolinha[] = []
    const mandar = (direcao: DirecaoDaBolinha | null) => {
      if (direcao !== null) enviadas.push(direcao)
    }
    mandar(fila.pedir('direita'))
    for (let i = 0; i < 20; i++) mandar(fila.pedir(i % 2 === 0 ? 'baixo' : 'cima'))
    expect(enviadas).toEqual(['direita'])
    mandar(fila.parou())
    expect(enviadas).toEqual(['direita', 'cima'])
    mandar(fila.parou())
    expect(enviadas).toHaveLength(2)
    expect(fila.rolando()).toBe(false)

    // A vista: passa pelo leitor do fio com a bolinha, as contas e quem inclinou; nunca a semente, o mínimo nem a rota; pequena.
    const puzzle = caixa({ desenho: 'gerado', lado: 9, semente: 777, buracos: true, tempo: 60 })
    const labirinto = labirintoDe(puzzle)
    const anda = DIRECOES_DA_BOLINHA.find((direcao) => rolar(labirinto, labirinto.inicio, direcao).fim === 'parou' && rolar(labirinto, labirinto.inicio, direcao).caminho.length > 1) ?? 'cima'
    const progresso = inclinar(puzzle, progressoInicial(puzzle), anda, BENTO, T0).progresso
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [], agora: T0 + 1000 })
    expect(vista.bolinha).toBeDefined()
    expect(Object.keys(vista.bolinha ?? {}).filter((chave) => ['semente', 'minimo', 'rota', 'desenho', 'fabrica'].includes(chave))).toEqual([])
    const fio = JSON.stringify(vista)
    expect(fio.length).toBeLessThan(1400)
    const lida = lerVistaDoPuzzle(JSON.parse(fio))
    expect(lida?.bolinha).toEqual(vista.bolinha)
    expect(lida?.bolinha?.ultima?.por).toBe('Bento')
    expect(lida?.bolinha?.restaMs).toBe(59_000)
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle({ ...JSON.parse(fio), bolinha: { ...vista.bolinha, casa: 81 } })
    expect(semATorta?.bolinha).toBeUndefined()
    expect(semATorta?.rev).toBe(vista.rev)
    // O pedido leva só o lado: nunca uma casa.
    expect(lerAcaoNoPuzzle({ tipo: 'inclinar', direcao: 'esquerda', casa: 3 })).toEqual({ tipo: 'inclinar', direcao: 'esquerda' })
    expect(lerAcaoNoPuzzle({ tipo: 'inclinar', direcao: 'norte' })).toBeNull()
  })
})

describe('o castigo a cada queda (29/11)', () => {
  it('cair num buraco castiga quem inclinou só com a opção ligada, e a caixa salva antes relê igual', () => {
    for (const castigoNaQueda of [false, true]) {
      const base = caixa({ desenho: 'fabrica', fabrica: 'cripta', buracos: true, aoCair: 'antes', ...(castigoNaQueda ? { castigoNaQueda } : {}) })
      const puzzle: Puzzle = { ...base, castigo: { tipo: 'armadilha', pv: 3, texto: '' } }
      const queda = quedaLongeDoComeco(labirintoDe(puzzle))
      expect(queda).not.toBeNull()
      if (queda === null) return
      let progresso = progressoInicial(puzzle)
      for (const direcao of queda.caminho) progresso = inclinar(puzzle, progresso, direcao).progresso
      const caiu = agirNoPuzzle(puzzle, progresso, [], { tipo: 'inclinar', direcao: queda.cai }, contexto(BENTO, T0 + 5_000))
      expect(caiu.progresso.bolinha?.quedas).toBe(1)
      const castigou = caiu.efeitos.filter((efeito) => efeito.tipo === 'castigar')
      expect(castigou).toEqual(castigoNaQueda ? [{ tipo: 'castigar', para: BENTO, castigo: { tipo: 'armadilha', pv: 3, texto: '' } }] : [])
      expect(caiu.efeitos.some((efeito) => efeito.tipo === 'errou')).toBe(castigoNaQueda)
      if (!castigoNaQueda) expect(lerBolinha(JSON.parse(JSON.stringify(puzzle.futuro)))).toEqual(puzzle.futuro)
    }
  })
})
