// Custo do gás no renderizador de software (pessimista) e o movimento reduzido vindo do sistema.
const path = require('path');
const { chromium } = require(path.join('C:/dev/labirinto/node_modules/playwright'));
const url = 'file:///C:/dev/labirinto/docs/design/mecanicas/gas-fumaca/index.html';
(async () => {
  const executablePath = 'C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
  const browser = await chromium.launch({ headless: true, executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await page.waitForTimeout(600);
  const out = { gl: await page.evaluate(() => window.__lab.infoGL()) };
  out.reduzidoMarcado = await page.locator('#reduzido').isChecked();
  out.status = await page.locator('#estado').innerText();
  for (const [nome, prep] of [['cena', 'cenaDeTeste'], ['cheia', 'encherTudo']]) {
    await page.evaluate((p) => window.__lab[p](), prep);
    out[nome] = {
      nada: await page.evaluate(() => window.__lab.medirGas('nada', 60)),
      hoje: await page.evaluate(() => window.__lab.medirGas('hoje', 60)),
      proposta_densa: await page.evaluate(() => { window.__lab.aplicarEfeito('densa'); return window.__lab.medirGas('proposta', 60); }),
    };
  }
  console.log(JSON.stringify(out, null, 1));
  const fs = require('fs');
  const arq = 'C:/dev/labirinto/docs/design/mecanicas/gas-fumaca/medidas.json';
  const medidas = JSON.parse(fs.readFileSync(arq, 'utf8'));
  medidas.software = { aviso: 'SwiftShader (CPU, sem placa): pessimista, serve de piso para máquina sem aceleração', quadros: 60, ...out };
  fs.writeFileSync(arq, JSON.stringify(medidas, null, 2));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
