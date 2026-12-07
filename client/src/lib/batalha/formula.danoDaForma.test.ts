/**
 * Transformações, item 35 (E2): o Dano da forma ligada entra no fim da sugestão, como o "dano" dos selos: na arma e na
 * técnica, as somas primeiro e a multiplicação depois. Fichas e números inventados.
 */
import { describe, expect, it } from 'vitest'
import { novoCartao, type CartaoDaFicha } from '../personagem'
import { ficha, sistema } from './fichasDaFatiaB.testkit'
import { danoDoAtaque, lerDano, type LeituraDoDano } from './formula'
import { danoDaTecnica } from './leituraDaTecnica'

const LAMINA: CartaoDaFicha = { ...novoCartao('Lâmina de Teste'), id: 'arma_lamina', campos: { categoria: 'Corpo a corpo', dano: '30' } }
const GOLPE: CartaoDaFicha = { ...novoCartao('Golpe de Teste'), id: 'golpe', campos: { acao: 'Ação Simples', dano: 'Força + 50' } }
const FURIA: CartaoDaFicha = { ...novoCartao('Fúria'), id: 'furia', modificadores: [{ atributo: 'dano', delta: 20 }] }
const BRASA: CartaoDaFicha = { ...novoCartao('Brasa'), id: 'brasa', modificadores: [{ atributo: 'dano', delta: 0, vezes: 150 }] }

function ruan(ligados: string[]) {
  return ficha('Ruan de Teste', { forca: 100 }, { hp: 500, sp: 50, escudo: 0 }, { armas: [LAMINA], habilidades: [GOLPE], transformacoes: [FURIA, BRASA] }, ligados)
}

const lido = (leitura: LeituraDoDano) => (leitura.tipo === 'valor' ? [leitura.valor, leitura.conta] : [leitura.tipo])

describe('o Dano da forma ligada no golpe', () => {
  it('soma na arma e na técnica com o nome da forma na conta (na batalha, mesmo sem selo)', () => {
    const personagem = ruan(['furia'])
    const naBatalha = { personagem, sistema, bonusDaBatalha: {} }
    expect([lido(danoDoAtaque({ ...naBatalha, arma: LAMINA, vidaDoAlvo: null })), lido(danoDaTecnica(GOLPE, { ...naBatalha, arma: null }))]).toEqual([
      [150, expect.stringMatching(/= 130 \+20 \(Fúria\) = 150$/u)],
      [170, expect.stringMatching(/= 150 \+20 \(Fúria\) = 170$/u)],
    ])
  })

  it('multiplica depois das somas (as do selo e as da forma)', () => {
    const leitura = danoDaTecnica(GOLPE, { personagem: ruan(['furia', 'brasa']), sistema, arma: null, bonusDaBatalha: { dano: [{ nome: 'Grito', delta: 10 }] } })
    expect(lido(leitura)).toEqual([270, expect.stringMatching(/= 150 \+10 \(Grito\) \+20 \(Fúria\) x1,5 \(Brasa\) = 270$/u)])
  })

  it('fora da batalha (a leitura sem os selos: o valor na ficha, o livro) a forma não muda o número, como o selo', () => {
    expect(lido(lerDano('Força + 50', { personagem: ruan(['furia', 'brasa']), sistema, arma: null, vidaDoAlvo: null }))).toEqual([150, expect.stringMatching(/= 150$/u)])
  })

  // R3 (07/12): a cura e o Reviver passam pelo `lerDano` com os selos (stores/batalha/golpe.ts) e já levavam o "dano" do
  // selo antes do item 35 (visto vermelho: 130 em vez de 100). A forma segue a regra do selo; consertar a cura é a
  // pendência 36 do PLANO das transformações. Quando ela fechar, este teste muda para 100.
  it('R3: a fórmula de cura lida na batalha leva o Dano do selo e o da forma, como hoje (pendência 36)', () => {
    const cura = lerDano('Espírito * 2', { personagem: { ...ruan(['furia']), atributos: { forca: 100, espirito: 50 } }, sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: { dano: [{ nome: 'Grito', delta: 10 }] } })
    expect(lido(cura)[0]).toBe(130)
  })
})
