const test=require('node:test'),assert=require('node:assert/strict'),M=require('../recitation-maintenance');
const config={students:['A','B','C','D'],weeks:[{id:'stable',date:'2026-09-05',start:1,end:10},{id:'other',date:'2026-09-19',start:11,end:20}],settings:{weekBoundaryDay:6},statuses:{a__stable:'makeup',b__stable:'missed',c__stable:'makeup',d__stable:'makeup',a__other:'done'},readyOrder:{stable:['A']},groups:{group2:{untouched:true}}};
const submissions=[{student:'A',weekId:'stable',status:'done',applied:true,createdAt:'2026-09-15T10:00:00Z'},{student:'B',weekId:'stable',status:'done',applied:true,createdAt:'2026-09-15T10:00:00Z'},{student:'C',weekId:'stable',status:'makeup',applied:true,createdAt:'2026-09-15T10:00:00Z'},{student:'D',weekId:'stable',status:'done',applied:true,createdAt:'2026-09-20T10:00:00Z'}];
test('Correcting a date recalculates late confirmations without changing identifiers, other weeks, groups or explicit marks',()=>{
 const before=structuredClone(config),records=structuredClone(submissions),next=M.editDate(config,'stable','2026-09-12',submissions);
 assert.equal(next.weeks.find(w=>w.id==='stable').date,'2026-09-12');assert.equal(next.statuses.a__stable,'done');assert.equal(next.statuses.d__stable,'makeup');assert.equal(next.statuses.b__stable,'missed');assert.equal(next.statuses.c__stable,'makeup');assert.equal(next.statuses.a__other,'done');assert.deepEqual(next.groups,config.groups);assert.deepEqual(next.readyOrder,config.readyOrder);assert.deepEqual(config,before);assert.deepEqual(submissions,records);
 assert.equal(M.editDate(next,'stable','2026-09-05',submissions).statuses.a__stable,'makeup');
});
test('Validation rejects bad dates and missing weeks; latest submission and group deadline determine eligibility',()=>{
 for(const date of ['','bad','2026-02-30'])assert.throws(()=>M.editDate(config,'stable',date,submissions));
 assert.throws(()=>M.editDate(config,'missing','2026-09-12',submissions));
 const newer=[...submissions,{...submissions[0],createdAt:'2026-09-20T10:00:00Z'}];assert.equal(M.editDate(config,'stable','2026-09-12',newer).statuses.a__stable,'makeup');
 const sunday={...config,settings:{weekBoundaryDay:0}};assert.equal(M.editDate(sunday,'stable','2026-09-13',submissions).statuses.a__stable,'done');
 assert.deepEqual(M.editDate(config,'stable','2026-09-05',submissions),config);
});
