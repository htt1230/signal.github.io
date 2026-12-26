import {chromium} from 'playwright-core'
import {start} from './server.mjs'
import fs from 'node:fs'
export async function run(fn){
  const server=await start()
  let browser
  try{
    const executablePath=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>fs.existsSync(p))
    browser=await chromium.launch({executablePath,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    const errors=[]
    page.on('pageerror',err=>{console.error(err.message);errors.push(err.message)})
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,350));errors.push(m.text())}})
    await fn(page,server.url)
    if(errors.length)throw Error(errors.length+' browser errors')
  }finally{await browser?.close();server.close()}
}
