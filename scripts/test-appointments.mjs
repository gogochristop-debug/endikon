import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {validateAppointment,validSlot,localDateTime,canChangeAppointment,validateContactReceipt} from "../lib/appointments.ts";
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

test("contact receipt payload rejects extra fields, invalid states and channels",()=>{
 const valid={id:base.requestId,status:"confirmed",channel:"email"};
 assert.deepEqual(validateContactReceipt(valid),valid);
 for(const bad of [{status:"requested"},{status:"completed"},{id:"bad"},{channel:"whatsapp"},{details:"case facts"}])assert.equal(validateContactReceipt({...valid,...bad}),null);
});
test("manual contact acknowledgement is first-write, status-bound, channel-bound and cascades on deletion",()=>{
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const file of ["0001_appointments.sql","0002_contact_receipts.sql"])db.exec(readFileSync(new URL("../migrations/appointments/"+file,import.meta.url),"utf8"));
 db.prepare("INSERT INTO appointment_requests(id,request_id,fingerprint,name,email,mode,date,time,consent_at,created_at,updated_at,actor_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run("a","request-a","hash","Sample","sample@example.invalid","office","2027-01-05","10:00",now.toISOString(),now.toISOString(),now.toISOString(),"public-request");
 const receipt=db.prepare("INSERT INTO appointment_contact_receipts(appointment_id,appointment_status,channel,contacted_at,actor_id) SELECT id,status,?,?,? FROM appointment_requests WHERE id=? AND status=? AND ((?='email' AND email IS NOT NULL AND length(trim(email))>0) OR (?='phone' AND phone IS NOT NULL AND length(trim(phone))>0)) ON CONFLICT(appointment_id,appointment_status) DO NOTHING");
 const log=(status,channel,stamp=now.toISOString())=>receipt.run(channel,stamp,"secretary","a",status,channel,channel);
 assert.equal(log("confirmed","email").changes,0);
 db.exec("UPDATE appointment_requests SET status='confirmed' WHERE id='a'");
 assert.equal(log("confirmed","phone").changes,0);
 assert.equal(log("confirmed","email").changes,1);
 assert.equal(log("confirmed","email","2030-01-01").changes,0);
 assert.equal(db.prepare("SELECT contacted_at FROM appointment_contact_receipts").get().contacted_at,now.toISOString());
 assert.throws(()=>db.exec("INSERT INTO appointment_contact_receipts VALUES('a','cancelled','email','now','secretary')"));
 db.exec("UPDATE appointment_requests SET status='cancelled' WHERE id='a'");
 assert.equal(log("confirmed","email").changes,0);
 assert.equal(log("cancelled","email").changes,1);
 assert.equal(db.prepare("SELECT count(*) n FROM appointment_contact_receipts").get().n,2);
 db.exec("DELETE FROM appointment_requests WHERE id='a'");
 assert.equal(db.prepare("SELECT count(*) n FROM appointment_contact_receipts").get().n,0);
 db.close();
});
