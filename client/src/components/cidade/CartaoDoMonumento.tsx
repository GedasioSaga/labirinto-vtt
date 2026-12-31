import { MONUMENTOS } from '../../regras/cidade/imperio/monumentos'
import { limitesDoMonumento, tamanhoDoMonumento, type MudancaDoMonumento } from '../../regras/cidade/imperio/gestosDoImperio'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import type { MonumentoDoMapa, TipoDoMonumento } from '../../types/mapa/imperio'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { Chave, Escolha } from './Escolha'
import { Regua } from './Regua'

const QUARTO_DE_VOLTA = Math.PI / 2
const LETRAS_DO_NOME = 60
/** Um toque na seta leva o monumento tantas casas da grade. */
const PASSO = 1
const SETAS = [
  { nome: 'Levar para a esquerda', traco: 'M15 6l-6 6 6 6', x: -PASSO, y: 0 }, { nome: 'Levar para cima', traco: 'M6 15l6-6 6 6', x: 0, y: -PASSO },
  { nome: 'Levar para baixo', traco: 'M6 9l6 6 6-6', x: 0, y: PASSO }, { nome: 'Levar para a direita', traco: 'M9 6l6 6-6 6', x: PASSO, y: 0 },
]
/** O castelo é da cidade murada: nasce com o formato dela e não entra na lista. */
const TIPOS = (Object.entries(MONUMENTOS) as [TipoDoMonumento, (typeof MONUMENTOS)[TipoDoMonumento]][]).flatMap(([id, { nome }]) => (id === 'castelo' ? [] : [{ id, nome }])) // as: `Object.entries` esquece que a chave é o tipo

/** O modo Monumento: qual o próximo clique põe. */
export function CartaoDoMonumentoNovo() {
  const qual = useFerramentaDoBairro((s) => s.monumentoNovo)
  const setMonumentoNovo = useFerramentaDoBairro((s) => s.setMonumentoNovo)
  const { w, d } = MONUMENTOS[qual]
  return (
    <>
      <Cabeca titulo="Monumento novo">{`Até ${w} x ${d} quadrados`}</Cabeca>
      <Escolha<TipoDoMonumento> rotulo="Qual" opcoes={TIPOS} valor={qual} aoEscolher={setMonumentoNovo} />
      <p className="lb-field__hint lb-field__hint--fixa">Em lugar apertado ele nasce menor. Onde não couber entre as ruas, os muros e a água, nada muda.</p>
    </>
  )
}

/** O monumento escolhido: girar, levar, trocar, tamanho, nome no mapa, olhar por dentro e apagar. */
export function CartaoDoMonumento({ monumento }: { readonly monumento: MonumentoDoMapa }) {
  const { id, tipo, x, y, giro, w, d, nome = '', nomeEscondido } = monumento
  const { verPorDentro, setVerPorDentro } = useFerramentaDoBairro()
  const mudar = (muda: MudancaDoMonumento, juntar?: string): void => fazerNaCidade({ tipo: 'mudarMonumento', id, muda }, juntar === undefined ? undefined : { juntar })
  return (
    <>
      <Cabeca titulo={MONUMENTOS[tipo].nome}>{`${Math.round(w)} x ${Math.round(d)} quadrados`}</Cabeca>
      {tipo !== 'castelo' && <Escolha<TipoDoMonumento> rotulo="Trocar por" opcoes={TIPOS} valor={tipo} aoEscolher={(outro) => mudar({ tipo: outro })} />}
      <div className="lb-field">
        <button type="button" className="lb-btn lb-btn--block" onClick={() => mudar({ giro: giro + QUARTO_DE_VOLTA })}>Girar um quarto de volta</button>
        <div className="lb-imperio-setas" role="group" aria-label="Levar o monumento">
          {SETAS.map((s) => (
            <button key={s.nome} type="button" className="lb-btn" aria-label={s.nome} title={s.nome} onClick={() => mudar({ x: x + s.x, y: y + s.y })}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={s.traco} /></svg>
            </button>
          ))}
        </div>
      </div>
      <Regua id="lb-monumento-tamanho" rotulo="Tamanho" limites={limitesDoMonumento(tipo)} passo={0.05} dizer={(v) => `${Math.round(v * 100)}%`} valor={tamanhoDoMonumento(monumento)} aoMudar={(tamanho, juntar) => mudar({ tamanho }, juntar)} />
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-monumento-nome">Nome no mapa</label>
        <input id="lb-monumento-nome" key={`${id}|${nome}`} className="lb-input" type="text" maxLength={LETRAS_DO_NOME} defaultValue={nome} placeholder={MONUMENTOS[tipo].nome}
          onBlur={(e) => { if (e.target.value.trim() !== nome) mudar({ nome: e.target.value }) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      </div>
      {nome !== '' && <Chave nome="Jogadores veem o nome" ajuda="Só depois de verem o prédio principal." valor={nomeEscondido !== true} aoMudar={(sim) => mudar({ nomeEscondido: !sim })} />}
      <Chave nome="Ver por dentro" ajuda="Tira o telhado só na sua tela." valor={verPorDentro} aoMudar={setVerPorDentro} />
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarMonumento', id })}>Apagar o monumento</ApagarNoFim>
    </>
  )
}
