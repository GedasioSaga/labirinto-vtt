/**
 * REFAZER O QUE O MESTRE MEXEU: as três respostas, as mesmas para o lugar pronto, a base da Marinha e a megaestrutura. Guardar vem primeiro e já com o
 * foco: o Enter distraído não apaga nada. Uma embaixo da outra, porque o painel é estreito e cada uma diz o que faz por extenso.
 */
export function PerguntaDoGuardar({ nome, frase, aoGuardar, aoDoZero, aoDesistir }: {
  readonly nome: string
  readonly frase: string
  /** `null` = não dá para saber o que ele mexeu, e a frase diz por quê. */
  readonly aoGuardar: (() => void) | null
  readonly aoDoZero: () => void
  readonly aoDesistir: () => void
}) {
  return (
    <div className="lb-lugares__pergunta" role="alertdialog" aria-label={`Refazer ${nome}`}>
      <p>{frase}</p>
      {aoGuardar !== null && (
        <button type="button" className="lb-btn lb-btn--primary lb-btn--block" autoFocus title="O que você mudou fica como está, o que você apagou não volta, e o resto troca" onClick={aoGuardar}>Guardar o que eu mexi</button>
      )}
      <button type="button" className="lb-btn lb-btn--block" title="Tudo volta a ser como o botão faz. Ctrl+Z desfaz" onClick={aoDoZero}>Montar do zero</button>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" autoFocus={aoGuardar === null} onClick={aoDesistir}>Desistir</button>
    </div>
  )
}
