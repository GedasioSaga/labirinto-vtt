// Diz qual desenhista de WebGL o navegador pegou e quanto ele demora.
import os from 'node:os'
import { chromium } from '@playwright/test'
const args = (process.env.TELA_ARGS ?? '').split(' ').filter((a) => a !== '')
const canal = process.env.TELA_CANAL ?? ''
console.log('máquina:', os.cpus().length, 'núcleos', os.cpus()[0].model, Math.round(os.totalmem() / 2 ** 30) + ' GB')
const navegador = await chromium.launch({ args, ...(canal === '' ? {} : { channel: canal }) })
const pagina = await navegador.newPage()
console.log('WebGL:', await pagina.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return 'NÃO TEM'
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
}))
await navegador.close()
