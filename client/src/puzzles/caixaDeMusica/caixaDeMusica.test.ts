import { describe, expect, it } from 'vitest'
import { aplicarPino, caixaDeMusicaNaVista, caixaDeMusicaPadrao, comecoDaCaixa, gradeDaCaixa, lerCaixaDeMusica, melodiaBate, pinosDaMelodia, pinosNoProgresso, type CaixaDeMusicaDoPuzzle, type ProgressoDaCaixaDeMusica } from './caixaDeMusica'
import { MELODIAS_DE_FABRICA } from './musica'

/**
 * A CAIXA DE MÚSICA (29/11): a tampa só cede com a melodia da partitura (nem
 * um pino a mais, nem um a menos), e a caixa salva lê igual.
 */
describe('a caixa de música', () => {
  it('só a melodia certa resolve: o começo nunca bate, falta ou sobra de pino não bate, e pôr os certos bate', () => {
    for (const fabrica of MELODIAS_DE_FABRICA) {
      for (const embaralho of [1, 77, 5150, 90210]) {
        const caixa: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(embaralho), fabrica }
        const grade = gradeDaCaixa(caixa)
        const alvo = pinosDaMelodia(grade)
        expect(alvo.length).toBeGreaterThan(0)
        const comeco = comecoDaCaixa(caixa)
        expect(melodiaBate(comeco, grade), `${fabrica}/${embaralho} começa resolvida`).toBe(false)
        // Tira os errados e põe os certos, um pino por vez, como o jogador.
        let progresso: ProgressoDaCaixaDeMusica | undefined
        for (const casa of comeco.filter((c) => !alvo.includes(c))) progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa, ligado: false })
        const faltam = alvo.filter((c) => !pinosNoProgresso(progresso, caixa).includes(c))
        for (const casa of faltam.slice(0, -1)) progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa, ligado: true })
        if (faltam.length > 0) expect(melodiaBate(pinosNoProgresso(progresso, caixa), grade)).toBe(false)
        const ultimo = faltam[faltam.length - 1]
        if (ultimo !== undefined) progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa: ultimo, ligado: true })
        expect(melodiaBate(pinosNoProgresso(progresso, caixa), grade)).toBe(true)
        // Um pino a mais, num furo livre, já desafina.
        const livre = Array.from({ length: grade.passos * grade.notas }, (_, c) => c).find((c) => !alvo.includes(c)) ?? 0
        const demais = aplicarPino(progresso, caixa, { tipo: 'pino', casa: livre, ligado: true })
        expect(melodiaBate(demais.pinos, grade)).toBe(false)
        // Repetir o mesmo pedido não conta movimento (o pedido é absoluto).
        expect(aplicarPino(demais, caixa, { tipo: 'pino', casa: livre, ligado: true }).movimentos).toBe(demais.movimentos)
      }
    }
    // A melodia só de pausas nunca fecha (o editor avisa).
    const muda: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(3), desenho: 'montado', passos: 8, escala: 'maior', melodia: Array.from({ length: 8 }, () => -1) }
    expect(melodiaBate([], gradeDaCaixa(muda))).toBe(false)
  })

  it('a caixa salva lê igual, o campo torto vira o padrão, e a vista não leva a semente', () => {
    const montada: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(4242), desenho: 'montado', passos: 12, escala: 'maior', melodia: [0, 2, 4, 7, -1, 5, 3, 1, 0, -1, 2, 0], partituraNaTampa: false, material: 'ebano' }
    expect(lerCaixaDeMusica(JSON.parse(JSON.stringify(montada)))).toEqual(montada)
    expect(lerCaixaDeMusica({ tipo: 'outro' })).toBeNull()
    const torta = lerCaixaDeMusica({ tipo: 'caixaDeMusica', passos: 9, escala: 'cromatica', melodia: [9, 'Dó', 2.5, 1], material: 'ouro', embaralho: -4 })
    expect(torta).toEqual(expect.objectContaining({ passos: 8, escala: 'pentatonica', material: 'nogueira', embaralho: 1, desenho: 'fabrica', nomesDasNotas: true, partituraNaTampa: true }))
    expect(torta?.melodia).toEqual([-1, -1, -1, 1, -1, -1, -1, -1])

    const vista = caixaDeMusicaNaVista(montada, undefined)
    expect(vista.partitura).toBeNull()
    expect(Object.keys(vista).sort()).toEqual(['escala', 'material', 'movimentos', 'nomesDasNotas', 'partitura', 'passos', 'pinos'])
    expect(vista.pinos).toEqual(comecoDaCaixa(montada))
    // Mudou a grade no meio do jogo: o cilindro volta ao começo.
    const progresso = aplicarPino(undefined, montada, { tipo: 'pino', casa: 0, ligado: true })
    expect(pinosNoProgresso(progresso, { ...montada, escala: 'pentatonica' })).toEqual(comecoDaCaixa({ ...montada, escala: 'pentatonica' }))
  })
})
