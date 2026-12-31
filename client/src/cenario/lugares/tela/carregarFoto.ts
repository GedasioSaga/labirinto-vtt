/** Quanto a cena espera pela imagem antes de seguir sem ela. */
const ESPERA_DA_IMAGEM_MS = 1500

/** A imagem do pino pronta para a placa; a que não abre vale como lugar sem imagem. */
export function carregarFoto(src: string | null): Promise<HTMLImageElement | null> {
  if (src === null) return Promise.resolve(null)
  const foto = new Image()
  foto.src = src
  // Decodificada antes de ir à placa: sem isto o primeiro quadro pagaria a conta.
  return Promise.race([foto.decode().then(() => foto, () => null), new Promise<null>((segue) => setTimeout(() => segue(null), ESPERA_DA_IMAGEM_MS))])
}
