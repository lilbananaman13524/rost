import {chromium} from 'playwright-core';
import {readFileSync as read} from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1200,height:890}});
 const row=(files,h)=>'<section style="display:flex;justify-content:center">'+files.map(f=>'<img height="'+h+'" src="data:image/png;base64,'+read(new URL(f+'.png',import.meta.url)).toString('base64')+'">').join('')+'</section>';
 await page.setContent('<style>body{margin:0;background:#b1bfcb}img{object-fit:contain}</style>'+row(['portrait','face','web-face'],400)+row(['front','side-view','back','three-quarter'],490));
 await page.screenshot({path:'Mika-review.png'});
}finally{await browser.close()}
