import {chromium} from 'playwright-core';
import {readFileSync as read} from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const files=process.argv.slice(2);
 const page=await browser.newPage({viewport:{width:400*files.length,height:410}});
 await page.setContent('<style>body{margin:0;display:flex;background:#b1bfcb}img{width:400px;height:410px;object-fit:contain}</style>'+files.map(f=>'<img src="data:image/png;base64,'+read(f+'.png').toString('base64')+'">').join(''));
 await page.screenshot({path:'sheet.png'});
}finally{await browser.close()}
