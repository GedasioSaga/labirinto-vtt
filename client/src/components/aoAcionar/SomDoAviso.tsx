/**
 * O SOM DO AVISO (automação dos acionáveis): a escolha do som da biblioteca de sons do mestre para o efeito Avisar, com
 * "Ouvir" (só neste computador). O efeito guarda o id do som da biblioteca; quem toca na mesa é o app, pelos Sons ao
 * vivo, uma vez, a quem o aviso vai (`doApp/automacaoNoApp.ts`). Os sons, também os do YouTube, vêm na mesma ordem e nas mesmas
 * categorias da página Sons. Vazio é "Sem som", nunca erro; o som que saiu da
 * biblioteca aparece com o porquê, e o aviso vai sem ele.
 */
import { useEffect, useId, useState } from 'react'
import { SOM_PADRAO } from '../../lib/brilhoESomDoObjeto'
import { carregarBytesDoMestre } from '../../lib/sons/aoVivo/carregadorDoMestre'
import { pararAmostra, tocarAmostra } from '../../lib/sons/sonsDosObjetos/amostra'
import { useBibliotecaDeSonsStore } from '../../stores/bibliotecaDeSonsStore'
import { comSomDaBiblioteca, gruposDaBiblioteca, nomeNaLista } from '../livro/BrilhoESomDoObjetoFicha'
import { irParaAMesa } from '../livro/irPara'
import { FalhaDoSomDoYoutube } from '../livro/SomDoYoutubeNoLugar'
import * as R from './rotulosDoAoAcionar'

const SEM_SOM = ''

interface SomDoAvisoProps {
  /** O id do som da biblioteca; ausente = sem som. */
  som: string | undefined
  /** `undefined` = tirar o som. */
  mudar: (som: string | undefined) => void
}

export function SomDoAviso({ som, mudar }: SomDoAvisoProps) {
  const biblioteca = useBibliotecaDeSonsStore((state) => state.biblioteca)
  const ids = useId()
  const [ouvindo, setOuvindo] = useState(false)
  const [mudo, setMudo] = useState(false)
  // A biblioteca é a da página Sons; quem abre só o editor também a quer (a leitura é uma só e nunca rejeita).
  useEffect(() => {
    void useBibliotecaDeSonsStore.getState().carregar()
  }, [])
  useEffect(() => pararAmostra, [])
  const grupos = gruposDaBiblioteca(biblioteca)
  const escolhido = som === undefined ? undefined : grupos.flatMap((g) => g.sons).find((e) => e.id === som)
  const sumiu = som !== undefined && escolhido === undefined
  const vazia = grupos.length === 0
  const amostra = escolhido === undefined ? undefined : { ...comSomDaBiblioteca(SOM_PADRAO, escolhido), volume: escolhido.volume }
  const dica = sumiu ? R.SOM_QUE_SAIU : vazia ? R.SEM_SONS_NA_BIBLIOTECA : escolhido?.fonte.tipo === 'youtube' ? R.SOM_DO_YOUTUBE_DICA : R.SOM_DO_AVISO_DICA

  const escolher = (valor: string) => {
    pararAmostra()
    mudar(valor === SEM_SOM ? undefined : valor)
  }
  const ouvir = () => {
    if (ouvindo || amostra === undefined) {
      pararAmostra()
      return
    }
    const tocando = tocarAmostra(amostra, carregarBytesDoMestre, () => setOuvindo(false)) === 'tocando'
    setOuvindo(tocando)
    setMudo(!tocando)
  }

  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={`${ids}-som`}>
        {R.SOM_DO_AVISO}
      </label>
      <div className="lb-ao-acionar__linha lb-ao-acionar__som">
        <select id={`${ids}-som`} className="gr-entrada" aria-describedby={`${ids}-som-dica`} value={som ?? SEM_SOM} onChange={(e) => escolher(e.target.value)}>
          <option value={SEM_SOM}>{R.SEM_SOM}</option>
          {sumiu && <option value={som}>{R.SOM_SUMIU}</option>}
          {grupos.map((grupo) => (
            <optgroup key={grupo.nome} label={grupo.nome}>
              {grupo.sons.map((e) => (
                <option key={e.id} value={e.id}>
                  {nomeNaLista(e)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {escolhido !== undefined && (
          <button type="button" className="gr-bt" aria-pressed={ouvindo} onClick={ouvir}>
            {ouvindo ? R.PARAR_O_SOM : R.OUVIR_O_SOM}
          </button>
        )}
      </div>
      <p className="lb-field__hint" id={`${ids}-som-dica`}>
        {mudo ? R.COMPUTADOR_NO_MUDO : dica}
        {vazia && !sumiu && !mudo && (
          <>
            {' '}
            <button type="button" className="gr-link" onClick={irParaAMesa('sons')}>
              {R.IR_PARA_SONS}
            </button>
          </>
        )}
      </p>
      {amostra !== undefined && <FalhaDoSomDoYoutube fonte={amostra.fonte} />}
    </div>
  )
}
