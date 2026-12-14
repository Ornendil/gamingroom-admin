const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),args:['--no-sandbox']});
try {
const page=await browser.newPage(); await page.clock.install();
let loggedIn=false, expired=false, unavailable=false, rejectSave=true;
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/**',async route=>{
 const name=new URL(route.request().url()).pathname;
 let status=200,body={};
 if(name.includes('/tenant/')) body={status:'success',tenant:{slug:'fixture',displayName:'Test',slotMinutes:15,defaultSessionSlots:2,devices:[{id:'pc1',label:'PC 1',type:'pc'}],today:{open:'08:00',close:'23:00',isClosedToday:false},openingHours:{}}};
 else if(name.includes('/login/')) {loggedIn=true;body={accessToken:'access',csrfToken:'csrf'};}
 else if(name.includes('/refresh/')) {if(!loggedIn||expired){status=401;body={};}else body={accessToken:'access',csrfToken:'csrf'};}
 else if(name.includes('/data/')) {status=unavailable?503:200;body=unavailable?{message:'unavailable'}:[];}
 else if(name.includes('/save/')) {status=rejectSave?500:200;body=rejectSave?{message:'Database busy'}:{status:'success',session:{id:1,computer:'pc1',time_slot:1,navn:'Fixture'}};}
 else if(name.includes('/logout/')) loggedIn=false;
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
});
await page.goto(process.env.ADMIN_TEST_URL || 'http://127.0.0.1:3000/admin/');
await page.getByRole('textbox',{name:'Brukernavn'}).fill('desk1');
await page.getByLabel('Passord',{exact:true}).fill('test');await page.getByRole('button',{name:'Logg inn',exact:true}).click();
await page.locator('.calendar-grid').waitFor();
await page.locator('.calendar-grid .time-slot').first().dblclick();
await page.getByPlaceholder('Bare fornavn. Navnet synes på gamingrommet').fill('Fixture');
await page.getByRole('button',{name:'Lagre',exact:true}).click();
await page.getByText('Lagringen ble ikke bekreftet.',{exact:false}).waitFor();
assert(await page.getByPlaceholder('Bare fornavn. Navnet synes på gamingrommet').isVisible());
console.log('PASS failed save retains modal and shows failure');
await page.getByRole('button',{name:'Angre',exact:true}).click();
unavailable=true;
await page.clock.fastForward(6000);
await page.getByRole('heading',{name:'Forbindelsen må kontrolleres'}).waitFor();
assert.equal(await page.locator('.calendar-grid').count(),0);
console.log('PASS failed polling hides stale calendar');
unavailable=false;await page.getByRole('button',{name:'Prøv igjen'}).click();await page.locator('.calendar-grid').waitFor();
expired=true;await page.clock.fastForward(61000);
await page.getByText('Innloggingen er utløpt. Logg inn igjen.',{exact:true}).waitFor();
assert.equal(await page.locator('.calendar-grid').count(),0);
console.log('PASS background auth check shows login without a mutation or reload');
assert.deepEqual(errors,[]);
} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
