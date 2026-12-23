'use strict';
// Renders the app icons from icon.svg:  node scripts/export-icons.cjs
// The letter is 한. Ridge and eaves of a hanok roof are the strokes of ㅎ, the sun is ㅇ.
// Phones cut the corners themselves. Android may cut a circle, so its own file keeps the
// letter further inside.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),svg=fs.readFileSync(path.join(root,'icon.svg'),'utf8'),scale='scale(0.93)';
if(!svg.includes(scale))throw Error('icon.svg has no '+scale);
const files=[['icon-180.png',180,svg],['icon-192.png',192,svg],['icon-512.png',512,svg],['icon-maskable.png',512,svg.replace(scale,'scale(0.78)')]];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}),page=await browser.newPage();
  for(const [name,size,source] of files){
    await page.setViewportSize({width:size,height:size});
    await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${source}`);
    await page.screenshot({path:path.join(root,name)});
  }
  await browser.close();
})();
