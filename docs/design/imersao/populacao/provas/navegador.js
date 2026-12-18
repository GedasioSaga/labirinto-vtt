/* O Chromium que já está instalado na máquina (o Playwright da raiz pede outra versão, que não foi baixada). */
'use strict';
const fs = require('fs'), path = require('path');
function navegador() {
  const raiz = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const achados = fs.existsSync(raiz) ? fs.readdirSync(raiz).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
  for (const d of achados) { const exe = path.join(raiz, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'); if (fs.existsSync(exe)) return { executablePath: exe }; }
  return {};
}
module.exports = { navegador };
