const {chromium}=require('playwright'), fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const Review=require('../review-model'),Jam=require('../jam-model'),Khatma=require('../khatma-model');
const production=process.env.TEST_PRODUCTION==='1';
(async()=>{
 const server=http.createServer(async(req,res)=>{try{const file=path.join(__dirname,'..',new URL(req.url,'http://localhost').pathname);res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(await fs.readFile(file));}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 browser=await chromium.launch({headless:true,channel:'chrome'});
 const context=await browser.newContext({viewport:{width:1280,height:900}});context.setDefaultTimeout(10000);
 const errors=[];context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 const stores={},revisions={},now=new Date('2026-09-26T12:00:00Z'); let conflict=false,offline=false;
 const configPath=g=>production?(g==='group1'?'/config.json':'/config/groups/group2.json'):`/config/groups/login-test-${g}.json`;
 const storageId=g=>production?g:`login-test-${g}`;
 for(const group of ['group1','group2']){
  const id=storageId(group),day=group==='group1'?6:0;stores[group==='group1'?'/config/studentStatus.json':'/config/groups/group2/studentStatus.json']={};
  stores[configPath(group)]={students:['أحمد','علي'],weeks:[{id:'week1',date:'2026-09-25',start:1,end:10}],settings:{weekBoundaryDay:day},statuses:{'احمد__week1':'makeup','علي__week1':'missed'},readyOrder:{week1:['أحمد']},loginEmails:{fixture:{studentName:'أحمد',role:'student'}}};
  stores[production&&group==='group1'?'/submissions.json':`/submissions/groups/${id}.json`]={s:{student:'أحمد',weekId:'week1',status:'done',applied:true,appliedStatus:'makeup',createdAt:'2026-09-26T08:00:00Z'}};
  const week=Review.week(day,now);stores[`/review/groups/${id}.json`]={[week.id]:{...week,students:['أحمد','علي'],records:[{student:'أحمد',validator:'علي',part:1,complete:true,durationMinutes:5,errorCount:0}]}};
  const schedule={number:48,startDate:'2026-09-26',timeZone:'Europe/Paris'},j=Jam.ensureWeek({},['أحمد','علي'],schedule,now);const w=Object.keys(j)[0];j[w]=Jam.confirm(j[w],'أحمد',0,{role:'professor'},now);stores[`/jam/groups/${id}.json`]=j;
  stores[`/khatma/groups/${id}.json`]={entries:{entry1:{id:'entry1',khatmaId:'k1',student:'أحمد',teacher:Khatma.teachers[0],riwaya:Khatma.readings[0],date:'2026-09-26',weekId:week.id,createdAt:now.toISOString(),attendance:'present',start:'البقرة 1',position:'البقرة 10',notes:'محفوظ',complete:false}},khatmas:{k1:{id:'k1',student:'أحمد',title:'ختمة'}},weeks:{[week.id]:{...week,students:['أحمد','علي']}}};
 }
 stores['/khatma/catalogs/login-test.json']={};stores['/khatma/catalogs/production.json']={};
 await context.addInitScript(production=>{if(location.protocol!=='http:')return;window.SHATIBIYYA_JAM_LOCAL_DEV=false;localStorage.setItem(production?'shatibiyya-production-session':'shatibiyya-login-test-session',JSON.stringify({email:'student@example.test',emailOnly:true,expiresAt:Date.now()+86400000}));},production);
 await context.route('https://**/*',async route=>{
  const request=route.request(),p=new URL(request.url()).pathname,method=request.method();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT,PATCH,OPTIONS','access-control-expose-headers':'ETag','ETag':`"${revisions[p]||0}"`};
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(p.includes('loginEmails'))return route.fulfill({headers,json:{role:'student',studentName:'أحمد',groupId:'group1'}});
  if(!Object.hasOwn(stores,p)&&method==='GET')return route.fulfill({headers,json:{}});
  assert.ok(Object.hasOwn(stores,p),`unexpected request ${method} ${p}`);
  if((conflict||offline)&&method==='PUT'&&p.includes('config'))return route.fulfill({status:offline?503:412,headers,json:{error:'fixture'}});
  if(method==='PUT'){if(request.headers()['if-match']!==headers.ETag)return route.fulfill({status:412,headers,json:{error:'concurrent write'}});stores[p]=request.postDataJSON();revisions[p]=(revisions[p]||0)+1;}
  if(method==='PATCH'){Object.assign(stores[p],request.postDataJSON());revisions[p]=(revisions[p]||0)+1;}
  return route.fulfill({headers,json:stores[p]});
 });
 const prof=await context.newPage();await prof.clock.install({time:now});const base=`http://127.0.0.1:${server.address().port}/`;
 await prof.goto(base+(production?'index.html':'prof-login-dev.html')+'?devMode=data&group=group1');
 await prof.waitForFunction(()=>jamConfigReady && state.weeks.some(w=>w.id==='week1')); 

 for(const group of ['group1','group2']){
  await prof.locator('#groupSelect').selectOption(group);await prof.waitForFunction(()=>jamConfigReady);
  await prof.getByRole('button',{name:'التسميع',exact:true}).click();
  const open=()=>prof.locator('th[data-week-id=week1] button').click();
  await open();await prof.getByRole('button',{name:'إلغاء',exact:true}).click();assert.equal(stores[configPath(group)].weeks[0].date,'2026-09-25');
  await open();await prof.locator('[name=correctedWeekDate]').fill('2026-09-27');
  conflict=true;await prof.getByRole('button',{name:'حفظ التاريخ وإعادة حساب الألوان'}).click();await prof.locator('dialog [role=alert]').filter({hasText:'تغيرت البيانات'}).waitFor();assert.equal(stores[configPath(group)].weeks[0].date,'2026-09-25');
  conflict=false;offline=true;await prof.getByRole('button',{name:'حفظ التاريخ وإعادة حساب الألوان'}).click();await prof.locator('dialog [role=alert]').filter({hasText:'تعذر حفظ التاريخ'}).waitFor();assert.equal(stores[configPath(group)].weeks[0].date,'2026-09-25');
  offline=false;await prof.getByRole('button',{name:'حفظ التاريخ وإعادة حساب الألوان'}).click();await prof.locator('dialog').filter({has:prof.locator('[name=correctedWeekDate]')}).waitFor({state:'detached'});
  const saved=stores[configPath(group)];assert.equal(saved.weeks[0].date,'2026-09-27');assert.equal(saved.weeks[0].id,'week1');assert.equal(saved.statuses['احمد__week1'],group==='group1'?'done':'makeup');assert.equal(saved.statuses['علي__week1'],'missed');
  if(group==='group1')assert.equal(stores[configPath('group2')].weeks[0].date,'2026-09-25');
  await prof.reload();await prof.locator('th[data-week-id=week1] button').waitFor();assert.match(await prof.locator('#trackingTable').innerText(),/27/);
 }
 await prof.setViewportSize({width:390,height:844});await prof.locator('th[data-week-id=week1] button').click();await prof.screenshot({path:'/private/tmp/recitation-date-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS date correction: groups, colors, stable ID, reload, cancellation, conflict, failed write, mobile');
 await context.close();
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
