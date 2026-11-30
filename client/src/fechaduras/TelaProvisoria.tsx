import { useState, type FormEvent } from 'react'
import { SENHA_MAX } from '../lib/fechaduras/tipos'
import type { PropsDaTela } from './tipos'

/**
 * A TELA PROVISÓRIA: a do tipo "De mentira" (provas do núcleo) e o lugar de
 * cada tela ainda não feita. Abre ou falha num clique; na Senha, um campo e
 * "Conferir" já falam com o host de verdade.
 */
export function TelaProvisoria({ fechadura, aoTerminar, aoTentarSenha }: PropsDaTela) {
  const [tentativa, setTentativa] = useState('')
  if (fechadura.tipo === 'senha') {
    const conferir = (evento: FormEvent<HTMLFormElement>) => {
      evento.preventDefault()
      if (tentativa.trim() === '') return
      aoTentarSenha(tentativa)
      setTentativa('')
    }
    return (
      <form className="fch-provisoria" onSubmit={conferir}>
        {fechadura.dica !== undefined && <p className="fch-provisoria__dica">Dica: {fechadura.dica}</p>}
        <label className="fch-provisoria__campo">
          <span>Senha</span>
          <input value={tentativa} maxLength={SENHA_MAX} autoComplete="off" spellCheck={false} onChange={(evento) => setTentativa(evento.target.value)} />
        </label>
        <button type="submit" className="fch-botao fch-botao--principal">
          Conferir
        </button>
      </form>
    )
  }
  return (
    <div className="fch-provisoria">
      <p className="fch-provisoria__nota">Este jogo ainda está sendo feito. Por enquanto, escolha como a tentativa acaba.</p>
      <div className="fch-provisoria__acoes">
        <button type="button" className="fch-botao fch-botao--principal" onClick={() => aoTerminar({ tipo: 'venceu' })}>
          Abrir
        </button>
        <button type="button" className="fch-botao" onClick={() => aoTerminar({ tipo: 'falhou' })}>
          Falhar
        </button>
      </div>
    </div>
  )
}

export default TelaProvisoria
