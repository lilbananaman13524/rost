import {chromium} from 'playwright-core';
import {readFileSync as read} from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1200,height:522}});
 const row=files=>files.map(f=>'<img width="600" src="data:image/png;base64,'+read(new URL(f+'.png',import.meta.url)).toString('base64')+'">').join('');
 await page.setContent('<style>body{margin:0;display:flex;align-items:start}</style>'+row(['../v2/face','face']));
 await page.screenshot({path:'comparison.png'});
 await page.setContent('<style>body{margin:0;display:flex;align-items:start}</style>'+row(['portrait','web-face']));
 await page.screenshot({path:'review.png'});
}finally{await browser.close()}
