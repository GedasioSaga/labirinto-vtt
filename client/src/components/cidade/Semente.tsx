import { useState } from 'react'
import { casasEmTexto } from '../../regras/cidade/emTexto'
import { comAAparencia } from '../../regras/cidade/noMapa'
import { TETO_DA_SEMENTE } from '../../regras/cidade/pronta/escolhas'
import { lerReceita, pareceReceita, receitaEmTexto, type ReceitaDaCidade } from '../../regras/cidade/receita'
import { erguerACidade } from '../../stores/cidade/fazerACidade'
import { casasDoBotao, useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { CidadeDoMapa, CidadePronta } from '../../types/mapa/cidade'

/** O que repete a cidade do mapa: o número só não basta, porque as escolhas e o botão mudam a planta. */
function comoRepetir({ semente, botao, escolhas, casas }: CidadePronta): string {
  const couberam = casas < casasDoBotao(escolhas, botao) ? ` (couberam ${casas.toLocaleString('pt-BR')})` : ''
  return `A de agora é ${semente}, do botão ${botao === 'encher' ? `Encher com ${casasEmTexto(escolhas.casas)}` : 'Outra cidade pronta'}${couberam}. O mesmo número repete a mesma cidade, com as mesmas escolhas e no mesmo botão.`
}

function copiarAReceita(cidade: CidadeDoMapa, pronta: CidadePronta): void {
  const avisar = useToastStore.getState().push
  navigator.clipboard.writeText(receitaEmTexto({ ...pronta, escolhas: comAAparencia(pronta.escolhas, cidade) })).then(
    () => avisar('info', 'Receita copiada. Cole no campo Semente de outro mapa.'),
    () => avisar('error', 'Não deu para copiar a receita: o sistema recusou a área de transferência.'),
  )
}

/** A semente da próxima cidade, em todo tipo: escrita por ele, sorteada outra vez, ou vinda numa receita com as escolhas todas. */
export function Semente() {
  const { semente, sorteada, escolhas, usarSemente, usarAsDe, sortearOutra } = useObraDaCidade()
  const cidade = useMapStore((s) => s.map.cidade)
  const daqui = cidade?.pronta
  /** O texto que ainda não se entende fica no campo para ele consertar. */
  const [torta, setTorta] = useState<{ readonly texto: string; readonly erro: string } | null>(null)
  const [receita, setReceita] = useState<ReceitaDaCidade | null>(null)
  const jaNoCartao = daqui !== undefined && semente === daqui.semente && JSON.stringify(escolhas) === JSON.stringify({ ...escolhas, ...daqui.escolhas })
  // Mudou o número ou uma escolha: o cartão já não é o da receita, e quem ergue são os botões dele.
  const daReceita = receita !== null && receita.semente === semente && receita.escolhas === escolhas ? receita : null

  function escrever(texto: string): void {
    setTorta(null)
    setReceita(null)
    if (!pareceReceita(texto)) {
      const numeros = texto.replace(/[^0-9]/g, '').slice(0, String(TETO_DA_SEMENTE - 1).length)
      usarSemente(numeros === '' ? null : Number(numeros))
      return
    }
    const lida = lerReceita(texto)
    if ('erro' in lida) {
      setTorta({ texto, erro: lida.erro })
      return
    }
    usarAsDe(lida)
    setReceita(lida)
  }

  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor="lb-cidade-semente">Semente</label>
      <input
        id="lb-cidade-semente"
        className="lb-input"
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder={`${sorteada} (sorteada)`}
        aria-describedby="lb-cidade-semente-dica"
        aria-invalid={torta !== null}
        value={torta?.texto ?? semente ?? ''}
        onChange={(evento) => escrever(evento.target.value)}
      />
      {torta !== null && <p className="lb-field__hint lb-field__hint--fixa" role="alert">{torta.erro}</p>}
      {daReceita !== null && (
        <>
          <p className="lb-field__hint lb-field__hint--fixa">As escolhas da receita já estão no cartão. A cidade do mapa não mudou.</p>
          <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={() => erguerACidade(daReceita.botao)}>Erguer a da receita</button>
        </>
      )}
      <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-semente-dica">
        {daqui === undefined ? 'O mesmo número repete a mesma cidade, com as mesmas escolhas. Uma receita copiada também vale aqui.' : comoRepetir(daqui)}
      </p>
      <button type="button" className="lb-btn lb-btn--block" onClick={sortearOutra}>Sortear outra</button>
      {daqui !== undefined && !jaNoCartao && <button type="button" className="lb-btn lb-btn--block" onClick={() => usarAsDe(daqui)}>Usar esta, com as escolhas dela</button>}
      {cidade !== undefined && daqui !== undefined && (
        <>
          <button type="button" className="lb-btn lb-btn--block" onClick={() => copiarAReceita(cidade, daqui)}>Copiar a receita da cidade</button>
          <p className="lb-field__hint lb-field__hint--fixa">Uma linha com o tipo, a semente e as escolhas. O que você mudou à mão no mapa não vai nela.</p>
        </>
      )}
    </div>
  )
}
