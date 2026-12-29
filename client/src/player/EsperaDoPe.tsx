/**
 * A LINHA DE QUEM ESPERA A REAÇÃO (28/12/2026): com a caixa REAÇÃO aberta, o cartão que mora no rodapé (a troca, o "Jogar nesta
 * mesa", o teste secreto) vira só esta linha, acima dela. Quem mostra uma e esconde o outro é o `rodape.css`: o cartão
 * continua montado, com o que ela já digitou.
 */
export function EsperaDoPe({ children }: { children: string }) {
  return <p className="pp-pe__linha">{children}</p>
}
