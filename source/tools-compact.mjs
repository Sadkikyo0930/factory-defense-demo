// Optional release pass. Encode only game textures, keep originals and the legacy mode intact.
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||chromium.executablePath()})
try{
 const page=await browser.newPage()
 const jobs=['art/workshop.png','v10/monsters-atlas.png','v10/bubble-operator.png']
 for(const dir of ['v05/equipment','v05/roles/sprites','v06/sheets']){
  for(const file of await readdir('public/'+dir))if(file.endsWith('.png')&&!file.includes('_walk'))jobs.push(dir+'/'+file)
 }
 for(const file of jobs){
  const encoded=await page.evaluate(async ({data,file})=>{
   const img=new Image();img.src='data:image/png;base64,'+data;await img.decode()
   const c=document.createElement('canvas'),limit=file.includes('atlas')?640:file.includes('roles/')?128:file.includes('equipment/')?200:file.includes('bubble-')?240:Infinity
   const ratio=Math.min(limit/Math.max(img.width,img.height),1)
   c.width=Math.round(img.width*ratio);c.height=Math.round(img.height*ratio)
   const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,c.width,c.height)
   return c.toDataURL('image/webp',.91).split(',')[1]
  },{file,data:(await readFile('public/'+file)).toString('base64')})
  const dest='public/compact/'+file.replace('.png','.webp')
  await mkdir(dest.slice(0,dest.lastIndexOf('/')),{recursive:true})
  await writeFile(dest,Buffer.from(encoded,'base64'))
 }
}finally{await browser.close()}
