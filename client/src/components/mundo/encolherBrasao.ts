const LADO_DO_BRASAO = 160

/** A imagem fica pequena e quadrada: brasão não precisa de mais, e o arquivo e o desfazer continuam leves. */
export async function encolherBrasao(arquivo: File): Promise<string> {
  const b = await createImageBitmap(arquivo), c = document.createElement('canvas'), g = c.getContext('2d')
  if (!g) throw new Error('A tela não deu um papel para desenhar.')
  c.width = LADO_DO_BRASAO
  c.height = LADO_DO_BRASAO
  const e = Math.max(LADO_DO_BRASAO / b.width, LADO_DO_BRASAO / b.height)
  g.drawImage(b, (LADO_DO_BRASAO - b.width * e) / 2, (LADO_DO_BRASAO - b.height * e) / 2, b.width * e, b.height * e)
  b.close()
  return c.toDataURL('image/webp', 0.85)
}
