/** A dica no pé da parede: uma frase, e outra enquanto há rostos marcados ou juntos em volta de alguém. */
export function ComoMover({ marcados, juntos }: { marcados: number; juntos: boolean }) {
  return (
    <p className="tp-como" role="status">
      {marcados > 0
        ? `${marcados === 1 ? '1 marcado' : `${marcados} marcados`}: arraste um e vão todos. Esc desmarca.`
        : juntos
          ? 'Juntos só para olhar. Quem você arrastar fica onde soltar.'
          : 'Arraste para mover. Shift leva os ligados junto; no vazio, escolhe vários.'}
    </p>
  )
}
