/**
 * Dados 3D, E0 (docs/design/dados-3d/PLANO.md): o site com cache velho e o DO novo. O fio do site não confere os efeitos,
 * então a tela pode receber um efeito de tipo que não conhece. Antes ele caía no fim do `tocar` (o número do dano com
 * `valor` ausente: a bolha "NaN") e o anúncio da região viva saía `undefined`. Agora a tela não toca nem anuncia o tipo
 * que não conhece; o que conhece segue igual.
 */
import { describe, expect, it } from 'vitest'
import type { EfeitoDaBatalha } from '../../lib/batalha/combate'
import { anuncioDoEfeito, efeitoTocavel } from './dadosDoMenu'

const nomeDe = (tokenId: string) => (tokenId === 'tok_juggernaut' ? 'Juggernaut' : tokenId)

describe('E0 dos dados 3D: o efeito de tipo que a tela não conhece', () => {
  it('não entra na fila nem anuncia nada; o dano conhecido segue tocável e anunciado', () => {
    const futuro = { seq: 5, tipo: 'futuro' }
    const dano: EfeitoDaBatalha = { seq: 6, tipo: 'dano', tokenId: 'tok_juggernaut', valor: 12, saida: 'direto' }
    expect(anuncioDoEfeito(futuro, nomeDe)).toBe('')
    expect([efeitoTocavel(futuro), efeitoTocavel(dano), anuncioDoEfeito(dano, nomeDe)]).toEqual([false, true, 'Juggernaut: 12 de dano'])
  })
})
