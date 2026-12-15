import { describe, expect, it } from 'vitest'
import { documentoNovo, serializarBiblioteca } from './biblioteca'
import type { Documento } from './tipos'

/**
 * A GUARDA DO ÍNDICE (`serializarBiblioteca`, foto ao lado de 07/12/2026): com
 * alguma foto o índice sai na versão 2, e a 0.6.28 (que conhece só a 1) o abre
 * só para ler, sem gravar por cima e apagar as fotos. Sem foto ele fica na 1, e
 * o app de antes continua editando, porque não há nada que ele perca.
 */
const IMAGEM = `midia:${'a'.repeat(64)}.webp`
const AGORA = 1_700_000_000_000

function versaoGravada(documentos: readonly Documento[]): unknown {
  const indice: unknown = JSON.parse(serializarBiblioteca(documentos))
  return typeof indice === 'object' && indice !== null ? Reflect.get(indice, 'versao') : undefined
}

describe('serializarBiblioteca: a guarda do índice', () => {
  it('com alguma foto o índice sai na versão 2; sem nenhuma, na 1', () => {
    const semFoto = documentoNovo(AGORA, 'doc_sem_foto')
    const base = documentoNovo(AGORA, 'doc_com_foto')
    const comFoto: Documento = { ...base, extras: { ...base.extras, foto: { imagem: IMAGEM, cor: 'pb', lado: 'direita', legenda: '' } } }
    expect(versaoGravada([semFoto, comFoto])).toBe(2)
    expect(versaoGravada([semFoto])).toBe(1)
    expect(versaoGravada([])).toBe(1)
  })

  it('com algum cartaz de procurado o índice sai na versão 3: o app de antes leria o cartaz como alfinete e o perderia ao gravar', () => {
    const semCartaz = documentoNovo(AGORA, 'doc_sem_cartaz')
    const cartaz: Documento = { ...documentoNovo(AGORA, 'doc_cartaz'), papel: 'cartaz' }
    expect(versaoGravada([semCartaz, cartaz])).toBe(3)
    expect(versaoGravada([semCartaz])).toBe(1)
  })
})
