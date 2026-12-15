import { describe, expect, it } from 'vitest'
import { lerDocumento } from './leitor'
import { VERSAO_DO_DOCUMENTO } from './tipos'

/** A foto ao lado (pedido do dono de 07/12/2026; protótipo docs/design/documentos-foto/prototipo.html). */
const IMAGEM = `midia:${'a'.repeat(64)}.webp`

describe('lerDocumento: a foto ao lado', () => {
  it('lê a foto válida: imagem de mídia, cor, lado e a legenda cortada em 48 letras', () => {
    const legenda = `  ${'Casa do lago, agosto. '.repeat(4)}  `
    const lido = lerDocumento({ id: 'doc_foto', versao: 2, extras: { foto: { imagem: IMAGEM, cor: 'cores', lado: 'esquerda', legenda } } })
    expect(lido?.extras.foto).toEqual({ imagem: IMAGEM, cor: 'cores', lado: 'esquerda', legenda: legenda.trim().slice(0, 48) })
  })

  it('foto torta: imagem fora da mídia vira sem foto; cor e lado desconhecidos voltam ao padrão', () => {
    const semMidia = lerDocumento({ id: 'doc_torta', extras: { foto: { imagem: 'data:image/png;base64,AAAA', cor: 'cores', lado: 'esquerda', legenda: 'x' } } })
    expect(semMidia?.extras.foto).toBeNull()
    const torta = lerDocumento({ id: 'doc_torta', extras: { foto: { imagem: IMAGEM, cor: 'sepia', lado: 'cima', legenda: 42 } } })
    expect(torta?.extras.foto).toEqual({ imagem: IMAGEM, cor: 'pb', lado: 'direita', legenda: '' })
  })

  it('documento da versão 1, sem foto: lê sem foto e sobe para a versão de agora', () => {
    const lido = lerDocumento({ id: 'doc_v1', versao: 1, titulo: 'Bilhete', extras: { letra: 'maquina', tinta: 'sepia' } })
    expect(lido?.extras.foto).toBeNull()
    expect(lido?.versao).toBe(VERSAO_DO_DOCUMENTO)
  })
})
