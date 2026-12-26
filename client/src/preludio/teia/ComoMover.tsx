/** A dica no pé da parede: uma frase, e outra enquanto há rostos marcados ou juntos em volta de alguém. Quem está no teclado lê a do teclado. */
export function ComoMover({ marcados, juntos }: { marcados: number; juntos: boolean }) {
  return (
    <p className="tp-como" role="status">
      {marcados > 0 ? (
        `${marcados === 1 ? '1 marcado' : `${marcados} marcados`}: arraste um e vão todos. Esc desmarca.`
      ) : juntos ? (
        'Juntos só para olhar. Quem você arrastar fica onde soltar.'
      ) : (
        <>
          <span className="tp-como__mao">Arraste para mover. Shift leva os ligados junto; Shift no vazio escolhe vários.</span>
          <span className="tp-como__teclado">As setas movem. Shift leva os ligados junto; Ctrl anda para outro rosto.</span>
        </>
      )}
    </p>
  )
}
