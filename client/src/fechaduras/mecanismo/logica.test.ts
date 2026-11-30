import { describe, expect, it } from 'vitest'
import { fechaduraPadrao } from '../../lib/fechaduras/fechadura'
import { jogarPartidas, PARTIDAS_DA_PROVA, REACAO_MINIMA_MS, resumirPartidas } from '../../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import { acharSolucao, acionar, colocar, estadoInicial, gerarMecanismo, METAS_SEM_RELOGIO, porAPeca, quadroVisivel, tirar, type EstadoDoMecanismo, type Mecanismo } from './logica'
import { ROBO } from './robo'

/** Semente fixa da prova (a mesma do registro.test.ts): a mesma partida a cada rodada. */
const SEMENTE_DA_PROVA = 3011
const SEMENTES_DO_QUADRO = 300

function fechadura(dificuldade: DificuldadeDaFechadura, extra: Partial<Fechadura> = {}): Fechadura {
  return { ...fechaduraPadrao('mecanismo'), dificuldade, ...extra }
}

/** Põe a montagem `eixo -> tamanho` com as peças da bandeja, como o jogador faria. */
function montar(m: Mecanismo, montagem: Readonly<Record<string, number>>): EstadoDoMecanismo {
  let e = estadoInicial()
  const usadas = new Set<string>()
  for (const [eixo, tamanho] of Object.entries(montagem)) {
    const peca = m.pecas.find((p) => p.tamanho === tamanho && !usadas.has(p.id))
    if (peca === undefined) throw new Error(`a bandeja não tem engrenagem ${tamanho} para ${eixo}`)
    usadas.add(peca.id)
    const r = colocar(m, e, peca.id, eixo)
    if (!r.ok) throw new Error(`a peça ${peca.id} não entrou em ${eixo}: ${r.motivo}`)
    e = r.estado
  }
  return e
}

describe('mecanismo: o quadro', () => {
  it('a mesma semente dá o mesmo quadro, e a dificuldade aumenta eixos e peças', () => {
    expect(gerarMecanismo(fechadura('normal'), 77)).toEqual(gerarMecanismo(fechadura('normal'), 77))
    const media = (d: DificuldadeDaFechadura, campo: 'eixos' | 'pecas') => {
      let soma = 0
      for (let s = 0; s < 100; s++) soma += gerarMecanismo(fechadura(d), s)[campo].length
      return soma / 100
    }
    expect(media('facil', 'eixos')).toBeLessThan(media('normal', 'eixos'))
    expect(media('normal', 'eixos')).toBeLessThan(media('dificil', 'eixos'))
    expect(media('facil', 'pecas')).toBeLessThan(media('normal', 'pecas'))
    expect(media('normal', 'pecas')).toBeLessThan(media('dificil', 'pecas'))
  })

  it('a solução gerada sempre abre, em todas as sementes e dificuldades', () => {
    for (const d of DIFICULDADES_DA_FECHADURA) {
      for (let s = 0; s < SEMENTES_DO_QUADRO; s++) {
        const m = gerarMecanismo(fechadura(d), s)
        const { resultado } = acionar(m, montar(m, m.solucao))
        expect(resultado.tipo, `${d}, semente ${s}`).toBe('abriu')
      }
    }
  })

  it('sem montar nada, a força não chega à trava; e tirar devolve a peça', () => {
    const m = gerarMecanismo(fechadura('normal'), 5)
    expect(acionar(m, estadoInicial()).resultado.tipo).toBe('solto')
    const [eixo, tamanho] = Object.entries(m.solucao)[0]
    const e = montar(m, { [eixo]: tamanho })
    expect(Object.keys(e.postas)).toEqual([eixo])
    expect(tirar(e, eixo).postas).toEqual({})
  })

  it('engrenagem que bate na vizinha não entra e conta um erro', () => {
    for (let s = 0; s < 50; s++) {
      const m = gerarMecanismo(fechadura('dificil'), s)
      // A grande ao lado da manivela: só engrena se a manivela for pequena; senão bate.
      const grande = m.pecas.find((p) => p.tamanho === 3)
      if (grande === undefined || m.manivela.tamanho === 1) continue
      const vizinho = `${m.manivela.eixo.col + 1}-${m.manivela.eixo.lin}`
      const r = colocar(m, estadoInicial(), grande.id, vizinho)
      expect(r.ok).toBe(false)
      if (r.ok) return
      expect(r.motivo).toBe('bate')
      expect(r.estado.erros).toBe(1)
      expect(r.estado.postas).toEqual({})
      return
    }
    throw new Error('nenhuma semente deu o caso da grande ao lado da manivela')
  })

  it('sem a peça que falta o mecanismo monta mas não gira; com ela, abre', () => {
    for (const d of DIFICULDADES_DA_FECHADURA) {
      for (let s = 0; s < 100; s++) {
        const m = gerarMecanismo(fechadura(d, { peca: 'Engrenagem de bronze' }), s)
        expect(m.encaixe?.nome).toBe('Engrenagem de bronze')
        // A peça que falta não está na bandeja e o encaixe não aceita outra.
        expect(Object.keys(m.solucao)).not.toContain(m.encaixe?.eixo.id)
        const montado = montar(m, m.solucao)
        const outra = m.pecas.find((p) => !Object.values(montado.postas).includes(p.id))
        if (outra !== undefined && m.encaixe !== null) expect(colocar(m, montado, outra.id, m.encaixe.eixo.id).ok).toBe(false)
        expect(acionar(m, montado).resultado.tipo, `${d}, semente ${s}`).toBe('falta_peca')
        const comAPeca = porAPeca(m, montado)
        expect(comAPeca.ok).toBe(true)
        if (comAPeca.ok) expect(acionar(m, comAPeca.estado).resultado.tipo).toBe('abriu')
      }
    }
  })

  it('o solucionador acha uma montagem só com o que se vê na tela (a jornada usa)', () => {
    for (const d of DIFICULDADES_DA_FECHADURA) {
      for (let s = 0; s < 100; s++) {
        const m = gerarMecanismo(fechadura(d), s)
        const montagem = acharSolucao(quadroVisivel(m))
        expect(montagem, `${d}, semente ${s}`).not.toBeNull()
        if (montagem !== null) expect(acionar(m, montar(m, montagem)).resultado.tipo).toBe('abriu')
      }
    }
  })
})

describe('mecanismo: o robô que joga como gente (sem relógio: abertura, passos e erros)', () => {
  const resumos = new Map<DificuldadeDaFechadura, ReturnType<typeof resumirPartidas>>()
  for (const d of DIFICULDADES_DA_FECHADURA) {
    it(`${d}: bate as metas escritas antes do código`, () => {
      const robo = ROBO
      if (robo === null) throw new Error('o robô do Mecanismo ainda é null')
      const meta = METAS_SEM_RELOGIO[d]
      const partidas = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE_DA_PROVA, (gente) => robo(fechadura(d), gente))
      // Nunca reação zero: cada passo custa pelo menos o piso de gente.
      for (const p of partidas) expect(p.segundos).toBeGreaterThanOrEqual((p.passos * REACAO_MINIMA_MS) / 1000)
      const resumo = resumirPartidas(partidas, meta.segundosMax)
      resumos.set(d, resumo)
      const texto = `${d}: abriu ${Math.round(resumo.taxa * 100)}% em até ${meta.segundosMax} s, ${resumo.passosMedios.toFixed(1)} passos, ${resumo.errosMedios.toFixed(2)} erros, ${resumo.segundosMedios.toFixed(1)} s`
      expect(resumo.taxa, texto).toBeGreaterThanOrEqual(meta.aberturaMin)
      expect(resumo.passosMedios, texto).toBeGreaterThanOrEqual(meta.passos[0])
      expect(resumo.passosMedios, texto).toBeLessThanOrEqual(meta.passos[1])
      expect(resumo.errosMedios, texto).toBeGreaterThanOrEqual(meta.erros[0])
      expect(resumo.errosMedios, texto).toBeLessThanOrEqual(meta.erros[1])
    })
  }

  it('quanto mais difícil, mais passos e mais erros', () => {
    const [f, n, d] = DIFICULDADES_DA_FECHADURA.map((x) => resumos.get(x))
    if (f === undefined || n === undefined || d === undefined) throw new Error('as metas por dificuldade não rodaram')
    expect(f.passosMedios).toBeLessThan(n.passosMedios)
    expect(n.passosMedios).toBeLessThan(d.passosMedios)
    expect(f.errosMedios).toBeLessThan(d.errosMedios)
  })
})
