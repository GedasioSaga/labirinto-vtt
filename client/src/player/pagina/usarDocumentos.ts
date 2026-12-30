// Sessão do jogador (`main.tsx`), 5º bloco de hooks: DOCUMENTOS (a gaveta, o papel ao alcance, a leitura e as teclas D e E).

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarPinoAbertoEPuzzle } from './usarPinoAbertoEPuzzle'
import type { SessionProps } from './tipos'
import { useMemo, useState, useCallback, useEffect } from 'react'
import { documentosDoJogador, quantosNovos, type RetanguloNaTela, nomeDoItemQueCarrega } from '../documentosDoJogador'
import { botaoDosDocumentos } from '../PlayerDocumentos'
import { alcancaPino } from '../../regras/alcance'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import { voarParaDocumentos } from '../movimentoDosDocumentos'
import { isEditableTarget } from '../../lib/keymap'

type EntradaDeUsarDocumentos = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'personagensDoJogador' | 'state' | 'measureArmed'> & Pick<ReturnType<typeof usarFichasEInventario>, 'servePersonagens' | 'map' | 'ownTokens'> & Pick<ReturnType<typeof usarPinoAbertoEPuzzle>, 'pelosObjetos'> & Pick<SessionProps, 'connection'>

/**
 * Os hooks do `Session` dos documentos, na mesma ordem de antes.
 */
export function usarDocumentos(ctx: EntradaDeUsarDocumentos) {
  const { personagensDoJogador, servePersonagens, map, ownTokens, pelosObjetos, connection, state, measureArmed } = ctx
  // DOCUMENTOS (plano dos puzzles, §2.4): a lista mora nas fichas de personagem DELE e chega com elas
  // (`personagens`): vale em qualquer mapa e sessão, e o F5 mostra o mesmo número de novos.
  const linhasDosDocumentos = useMemo(() => documentosDoJogador(personagensDoJogador), [personagensDoJogador])
  const novosDocumentos = quantosNovos(linhasDosDocumentos)
  const [gavetaDeDocumentos, setGavetaDeDocumentos] = useState<{ instant: boolean } | null>(null)
  const fecharGavetaDeDocumentos = useCallback((devolverFoco: boolean) => {
    setGavetaDeDocumentos(null)
    if (devolverFoco) botaoDosDocumentos()?.focus({ preventScroll: true })
  }, [])
  const alternarGavetaDeDocumentos = useCallback((byKeyboard: boolean) => setGavetaDeDocumentos((aberta) => (aberta !== null ? null : { instant: byKeyboard })), [])
  // Sem ficha servida (mapa solto, viajou para fora da aventura), a gaveta fecha com o botão.
  useEffect(() => {
    if (!servePersonagens) setGavetaDeDocumentos(null)
  }, [servePersonagens])
  // O último pedido de leitura: de onde o papel abre e se veio do teclado. A resposta do host (`state.documento`) abre com ele.
  const [pedidoDeLeitura, setPedidoDeLeitura] = useState<{ de: RetanguloNaTela | null; instant: boolean } | null>(null)
  // O papel do recorte que uma ficha dele alcança agora (o mais perto): a mesma régua do host, no mesmo piso, pelo objeto também.
  const papelAoAlcance = useMemo(() => {
    const papeis = map?.papeisNoChao
    if (map === undefined || papeis === undefined || papeis.length === 0) return null
    const noAr = fichasNoAr(map)
    const minhas = map.tokens.filter((t) => ownTokens.includes(t.id) && !noAr.has(t.id))
    let melhor: { papel: (typeof papeis)[number]; tokenId: string; distancia: number } | null = null
    for (const papel of papeis) {
      for (const ficha of minhas) {
        if ((ficha.piso ?? 0) !== (papel.piso ?? 0) || !alcancaPino(ficha, papel, map.grid, pelosObjetos)) continue
        const distancia = Math.hypot(ficha.x - papel.x, ficha.y - papel.y)
        if (melhor === null || distancia < melhor.distancia) melhor = { papel, tokenId: ficha.id, distancia }
      }
    }
    return melhor
  }, [map, ownTokens, pelosObjetos])
  const lerPapel = useCallback(
    (papelId: string, tokenId: string | undefined, de: RetanguloNaTela | null, instant: boolean) => {
      // Sem ficha encostada o host recusa com "longe" (o aviso diz para encostar); com ela, é essa que lê.
      const enviado = tokenId === undefined ? connection.lerDocumentoNoMapa(papelId) : connection.lerDocumentoNoMapa(papelId, tokenId)
      if (enviado) setPedidoDeLeitura({ de, instant })
    },
    [connection],
  )
  // Toque no papel do mapa: a ficha que lê é a que o alcança (se for ESTE papel); senão o host escolhe ou recusa.
  const tocarPapel = useCallback(
    (papelId: string, naTela: RetanguloNaTela) => lerPapel(papelId, papelAoAlcance?.papel.id === papelId ? papelAoAlcance.tokenId : undefined, naTela, false),
    [lerPapel, papelAoAlcance],
  )
  const lerDaLista = useCallback(
    (docId: string, byKeyboard: boolean) => {
      if (!connection.lerDocumentoDaLista(docId)) return
      setPedidoDeLeitura({ de: null, instant: byKeyboard })
      // A lista fecha: a leitura abre por cima de tudo, e a gaveta não fica acesa atrás dela (volta 1 do conselho do cartaz).
      // O foco volta ao "Documentos" antes: é a ele que o fechar da leitura devolve, não a uma linha que sumiu.
      fecharGavetaDeDocumentos(true)
    },
    [connection, fecharGavetaDeDocumentos],
  )
  const documentoAberto = state.documento
  // Abriu: o "novo" sai já, e o selo do "Documentos" baixa com a leitura aberta (volta 2 do conselho do cartaz).
  // O fechar ainda confere, se a resposta do host não tiver chegado.
  const docIdAberto = documentoAberto?.documento.docId
  const abertoEhNovo = docIdAberto !== undefined && linhasDosDocumentos.some((linha) => linha.docId === docIdAberto && linha.novo === true)
  useEffect(() => {
    if (abertoEhNovo && docIdAberto !== undefined) connection.documentoLido(docIdAberto)
  }, [abertoEhNovo, docIdAberto, connection])
  const fecharLeituraDoDocumento = useCallback(
    (rolo: RetanguloNaTela | null, byKeyboard: boolean) => {
      connection.fecharDocumento()
      setPedidoDeLeitura(null)
      if (documentoAberto === undefined) return
      const docId = documentoAberto.documento.docId
      // Leu: o "novo" sai (o host grava na ficha dele, e a lista volta sem ele).
      if (linhasDosDocumentos.some((linha) => linha.docId === docId && linha.novo === true)) connection.documentoLido(docId)
      // A primeira leitura de um papel no mapa: ele voa até "Documentos" (fechada pelo teclado, sem animação).
      if (!byKeyboard && documentoAberto.guardado === 'agora' && documentoAberto.noMapaId !== undefined && rolo !== null) voarParaDocumentos(rolo, botaoDosDocumentos())
    },
    [connection, documentoAberto, linhasDosDocumentos],
  )
  // O trecho lido diz com que item ("Lido com Lente de Âmbar"): o nome vem da mochila das fichas dele no recorte.
  const nomeDoItemQueLeu = useCallback((itemId: string) => nomeDoItemQueCarrega(map?.tokens, ownTokens, itemId), [map, ownTokens])
  // D abre e fecha a lista, como o "Documentos" da barra; E lê o papel ao alcance, como a pílula. Nunca dentro de campo
  // de texto, com Ctrl/Alt/Cmd (atalho do navegador), por cima de um cartão modal nem com o Medir ligado (lá o E gira o cone).
  useEffect(() => {
    if (!servePersonagens && papelAoAlcance === null) return
    const onKey = (event: KeyboardEvent) => {
      const tecla = event.key.toLowerCase()
      if (tecla !== 'd' && tecla !== 'e') return
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const alvo = event.target
      if (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      if (document.querySelector('[aria-modal="true"]') !== null) return
      if (tecla === 'd') {
        if (!servePersonagens) return
        event.preventDefault()
        alternarGavetaDeDocumentos(true)
        return
      }
      if (papelAoAlcance === null || measureArmed) return
      event.preventDefault()
      lerPapel(papelAoAlcance.papel.id, papelAoAlcance.tokenId, null, true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [servePersonagens, papelAoAlcance, measureArmed, alternarGavetaDeDocumentos, lerPapel])
  return {
    tocarPapel, novosDocumentos, gavetaDeDocumentos, alternarGavetaDeDocumentos, papelAoAlcance, lerPapel, linhasDosDocumentos, lerDaLista,
    fecharGavetaDeDocumentos, documentoAberto, pedidoDeLeitura, nomeDoItemQueLeu, fecharLeituraDoDocumento,
  }
}
