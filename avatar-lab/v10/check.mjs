
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:375,height:812}});
 const errors=[];p.on('pageerror',e=>errors.push(e));
 await p.goto(new URL('./Rost-v10.html',import.meta.url).href);
 const click=t=>p.getByText(t,{exact:true}).first().click();
 await click('\u041c\u0443\u0436\u0441\u043a\u043e\u0439');
 await p.locator('.stage canvas[data-ready=male]').waitFor();
 for(const t of ['\u041e\u0447\u043a\u0438','\u0423\u043b\u044b\u0431\u043a\u0430','\u041a\u043b\u0430\u0441\u0441\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0440\u0435\u0434\u0430\u043a\u0442\u043e\u0440','\u0420\u0435\u0434\u0430\u043a\u0442\u043e\u0440 3D']) assert.equal(await p.getByRole('button',{name:t,exact:true}).count(),0);
 await click('\u0422\u0435\u043b\u043e\u0441\u043b\u043e\u0436\u0435\u043d\u0438\u0435');
 assert.equal(await p.locator('.variants button').count(),10);
 await p.locator('.variants button').nth(8).click();
 await click('\u0426\u0432\u0435\u0442 \u0433\u043b\u0430\u0437'); await p.locator('.variants button').nth(4).click();
 await click('\u0416\u0435\u043d\u0441\u043a\u0438\u0439');await p.locator('.stage canvas[data-ready=female]').waitFor();
 await p.reload(); await p.locator('.stage canvas[data-ready=female]').waitFor();
 await click('\u0422\u0435\u043b\u043e\u0441\u043b\u043e\u0436\u0435\u043d\u0438\u0435');
 assert.equal(await p.locator('.variants button').nth(8).getAttribute('aria-pressed'),'true');
 await click('\u0426\u0432\u0435\u0442 \u0433\u043b\u0430\u0437'); assert.equal(await p.locator('.variants button').nth(4).getAttribute('aria-pressed'),'true');
 assert.equal(errors.length,0);
 console.log('Portable v10 OK');
}finally{await browser.close()}

