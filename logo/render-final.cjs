// Локальный изолированный Chrome: рендер PNG, скриншоты каждого файла и проверка.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('/Applications/Codex.app/Contents/Resources/cua_node/lib/node_modules/playwright');
const root = __dirname;
const out = path.join(root, 'final');
const checks = path.join(out, 'checks');
fs.mkdirSync(checks, {recursive:true});

async function raster(page, source, size, destination) {
  await page.setViewportSize({width:size,height:size});
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}body{width:${size}px;height:${size}px}svg{display:block;width:100%;height:100%}</style></head><body>${source}</body></html>`);
  await page.locator('svg').screenshot({path:destination,omitBackground:true});
}

async function main() {
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking','--no-default-browser-check']});
  try {
    const context = await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'});
    const page = await context.newPage();
    const favicon = fs.readFileSync(path.join(out,'favicon.svg'),'utf8');
    for(const size of [32,180,512]) await raster(page,favicon,size,path.join(out,`favicon-${size}.png`));
    await raster(page,fs.readFileSync(path.join(root,'avatar-render-source.svg'),'utf8'),1080,path.join(out,'avatar.png'));
    const template = fs.readFileSync(path.join(root,'final-preview.template.html'),'utf8');
    const mono = fs.readFileSync(path.join(out,'mark-mono.svg'),'utf8').trim();
    fs.writeFileSync(path.join(out,'preview.html'),template.replaceAll('__MONO_SVG__',mono));
    const report = {browser:'local headless Chrome',deviceScaleFactor:1,views:{},fileScreenshots:[]};
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    for(const width of [1440,375]) {
      await page.setViewportSize({width,height:1000});
      await page.goto(pathToFileURL(path.join(out,'preview.html')).href);
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
      await page.screenshot({path:path.join(checks,`preview-${width}.png`),fullPage:true});
      await page.locator('.headers-proof').screenshot({path:path.join(checks,`headers-${width}.png`)});
      for(const theme of ['cream','burgundy']) await page.locator(`[data-header="${theme}"]`).screenshot({path:path.join(checks,`header-${width}-${theme}.png`)});
      report.views[width]=await page.evaluate(()=>({
        viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},scrollWidth:document.documentElement.scrollWidth,
        headerRects:[...document.querySelectorAll('[data-header]')].map(e=>({theme:e.dataset.header,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,scrollWidth:e.scrollWidth})),
        failedImages:[...document.images].filter(e=>!e.complete||!e.naturalWidth).map(e=>e.getAttribute('src')),
        sampleSizes:[...document.querySelectorAll('.scales img')].map(e=>({expected:Number(e.getAttribute('width')),width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),
        monoColors:[...document.querySelectorAll('.mono-art path')].map(e=>getComputedStyle(e).fill),
        fonts:{literata:document.fonts.check('italic 400 40px Literata','Елена Долмат'),golos:document.fonts.check('400 14px Golos','бюро психологических разборов')}
      }));
      const info=report.views[width];
      if(info.viewport.width!==width||info.scrollWidth!==width||info.failedImages.length||info.headerRects.some(h=>h.height!==71||h.width!==width||h.scrollWidth!==width)||info.sampleSizes.some(s=>s.expected!==s.width||s.expected!==s.height)) throw new Error('Проверка размеров или загрузки не пройдена: '+JSON.stringify(info));
      if(width===1440) {
        const cards=page.locator('[data-export]');
        for(let i=0;i<await cards.count();i++){
          const card=cards.nth(i);
          const file=await card.getAttribute('data-export');
          const theme=await card.getAttribute('data-theme');
          const destination=`check-${file.replaceAll('.','-')}-${theme}.png`;
          await card.screenshot({path:path.join(checks,destination)});
          report.fileScreenshots.push({file,theme,screenshot:'checks/'+destination});
        }
      }
      console.log(`Проверка ${width} px: шапки по 71 px, все изображения загружены, переполнений нет.`);
    }
    report.errors=errors;
    if(errors.length)throw new Error(errors.join('\n'));
    fs.writeFileSync(path.join(out,'browser-check.json'),JSON.stringify(report,null,2)+'\n');
    console.log(`Сохранены 4 PNG, ${report.fileScreenshots.length} проверок файлов и шапки при 1440/375 px.`);
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
