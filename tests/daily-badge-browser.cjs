const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let limit=2;
 const rows=[{id:1,computer:'pc1',time_slot:1,fra:'08:00',til:'08:30',navn:'Åse',lnr:'N123'},
 {id:2,computer:'pc2',time_slot:3,fra:'08:30',til:'09:00',navn:'Åse',lnr:'N123'},
 {id:3,computer:'pc1',time_slot:5,fra:'09:00',til:'09:30',navn:'Åse',lnr:'N456'}];
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  const body=path.includes('/tenant/')?{status:'success',tenant:{slug:'fixture',displayName:'Testbibliotek',maxDailySessions:limit,slotMinutes:15,defaultSessionSlots:2,devices:[{id:'pc1',label:'PC 1',type:'pc'},{id:'pc2',label:'PC 2',type:'pc'}],today:{open:'08:00',close:'12:00',isClosedToday:false},openingHours:{}}}:path.includes('/data/')?rows:{accessToken:'access',csrfToken:'csrf',username:'skranke1'};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto(process.env.ADMIN_TEST_URL || 'http://127.0.0.1:3000/admin/');
 const badges=page.getByRole('img',{name:'2 registrerte økter i dag. Dagsgrensen er 2.'});await badges.first().waitFor();assert.equal(await badges.count(),2);
 for (const badge of await badges.all()) {
  const b=await badge.boundingBox();const card=await badge.locator('..').boundingBox();
  assert(b.x+b.width<=card.x+card.width && b.y>=card.y && b.y<card.y+10);
 }

 console.log('PASS badges appear on both matching reservations in top right; different library number stays separate');
 await page.evaluate(()=>window.updateDataEntry({id:2,lnr:'N999'}));await badges.first().waitFor({state:'hidden'});
 console.log('PASS editing a matching pair removes its badges immediately');
 limit=3;await page.reload();await page.locator('.calendar-grid').waitFor();assert.equal(await page.getByRole('img',{name:/registrerte økter i dag/}).count(),0);
 await page.evaluate(()=>window.addDataEntry({id:4,computer:'pc1',time_slot:7,fra:'09:30',til:'10:00',navn:'Åse',lnr:'N123'}));
 await page.getByRole('img',{name:'3 registrerte økter i dag. Dagsgrensen er 3.'}).first().waitFor();
 assert.equal(await page.getByRole('img',{name:'3 registrerte økter i dag. Dagsgrensen er 3.'}).count(),3);
 console.log('PASS tenant limit of three and newly added reservations update badges');
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
