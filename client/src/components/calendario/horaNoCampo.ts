/** O campo de hora do navegador (`<input type="time">`) fala "18:30"; a agenda conta em minutos. */
export function minutoNoCampo(minuto: number): string {
  return `${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`
}

/** `null` = hora pela metade, com o mestre ainda digitando. */
export function minutoDoCampo(texto: string): number | null {
  const partes = /^([01][0-9]|2[0-3]):([0-5][0-9])/.exec(texto)
  return partes === null ? null : Number(partes[1]) * 60 + Number(partes[2])
}
