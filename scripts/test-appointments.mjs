import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {validateAppointment,validSlot,localDateTime,canChangeAppointment} from "../lib/appointments.ts";
const now=new Date("2026-12-28T08:30:00Z");
const base={requestId:"12345678-1234-4234-8234-123456789012",name:"Sample",email:"sample@example.invalid",phone:"",mode:"office",date:"2026-12-29",time:"10:00",consent:true};
test("Greece local time, actual date and future half-hour preference",()=>{
 assert.deepEqual(localDateTime(now),{date:"2026-12-28",time:"10:30"});
 assert.equal(validSlot("2026-12-28","10:30",now),false);
 assert.equal(validSlot("2026-12-28","11:00",now),true);
 assert.equal(validSlot("2027-02-29","10:00",now),false);
 assert.equal(validSlot("2026-12-29","10:15",now),false);
 assert.equal(validSlot("2027-04-01","10:00",now),false);
});
test("private minimal public intake, consent, mode-specific contact",()=>{
 assert.ok(validateAppointment(base,now));
 for(const bad of [{consent:false},{email:"foo"},{phone:"",email:""},{mode:"phone"},{mode:"online",email:"",phone:"123456789"},{details:"legal facts"},{requestId:"bad"},{date:"2026-12-27"},{name:""}])assert.equal(validateAppointment({...base,...bad},now),null);
 assert.ok(validateAppointment({...base,mode:"phone",phone:"+30 1234567890",email:""},now));
});
test("state machine allows manual review and rejects bypass",()=>{
 assert.ok(canChangeAppointment("requested","confirmed"));
 assert.ok(canChangeAppointment("confirmed","completed"));
 assert.equal(canChangeAppointment("requested","completed"),false);
 assert.equal(canChangeAppointment("cancelled","confirmed"),false);
 assert.equal(canChangeAppointment("__proto__","confirmed"),false);
});
test("SQLite migration: request retry, duplicate slot, audit and state guard",()=>{
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 db.exec(readFileSync(new URL("../migrations/appointments/0001_appointments.sql",import.meta.url),"utf8"));
 const insert=db.prepare("INSERT INTO appointment_requests(id,request_id,fingerprint,name,email,mode,date,time,consent_at,created_at,updated_at,actor_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING");
 const insertOne=(id,rid)=>insert.run(id,rid,"hash","Sample","sample@example.invalid","office","2027-01-05","10:00",now.toISOString(),now.toISOString(),now.toISOString(),"public-request");
 insertOne("a","request-a");insertOne("b","request-b");assert.equal(insertOne("c","request-a").changes,0);
 const confirm=db.prepare("UPDATE appointment_requests SET status='confirmed',actor_id='secretary' WHERE id=? AND status='requested'");
 assert.equal(confirm.run("a").changes,1);assert.throws(()=>confirm.run("b"));
 assert.equal(db.prepare("SELECT status FROM appointment_requests WHERE id='b'").get().status,"requested");
 assert.equal(confirm.run("a").changes,0);
 db.exec("UPDATE appointment_requests SET status='cancelled',actor_id='secretary' WHERE id='a'");
 assert.equal(confirm.run("b").changes,1);
 assert.throws(()=>db.exec("UPDATE appointment_requests SET status='confirmed' WHERE id='a'"));
 assert.equal(db.prepare("SELECT count(*) n FROM appointment_audit").get().n,5);
 db.close();
});
