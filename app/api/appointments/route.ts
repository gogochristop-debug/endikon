import {appointmentEnv,sameOrigin,boundedJson,fingerprint,response} from "@/lib/server/appointments";
import {isUuid,validDate} from "@/lib/appointments";
import {dateInWindow,parseRemoteSchedule,remoteSlots,type OccupiedSlot} from "@/lib/appointment-calendar";
import {checkoutLeadAllowed,checkoutUrl,consultationAmount} from "@/lib/consultation-payment";
import {checkoutConfigured,createTestSession,retrieveTestSession} from "@/lib/server/consultation-checkout";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:Request) {
  try {
    const url=new URL(req.url),date=url.searchParams.get("date"),reference=url.searchParams.get("reference");
    let env;try{env=await appointmentEnv();}catch{return response({enabled:false,duration:60,amount:consultationAmount});}
    const enabled=checkoutConfigured(env,url.origin);
    const result={enabled,duration:60,amount:consultationAmount,testOnly:true};
    if(!enabled)return response(result);
    if(!date&&!reference)return response(result);
    const ip=req.headers.get("cf-connecting-ip");if(!ip)return response({error:"unavailable"},503);
    if(!(await env.APPOINTMENTS_RATE_LIMIT!.limit({key:ip})).success)return response({error:"rate_limited"},429);
    const db=env.PAYMENTS_TEST_DB!;
    if(reference){
      if(!isUuid(reference))return response({error:"invalid_reference"},400);
      const row=await db.prepare("SELECT payment_state FROM appointment_requests WHERE id=? AND payment_state<>'none'").bind(reference).first<{payment_state:string}>();
      return row?response({paymentState:row.payment_state}):response({error:"not_found"},404);
    }
    if(!date||!validDate(date)||!dateInWindow(date,new Date()))return response({error:"invalid_date"},400);
    const occupied=await db.prepare("SELECT time,duration_minutes FROM appointment_requests WHERE date=? AND (payment_state='pending' OR status IN ('confirmed','completed'))").bind(date).all<OccupiedSlot>();
    const now=new Date();
    const slots=remoteSlots(date,parseRemoteSchedule(env.REMOTE_APPOINTMENT_SCHEDULE)!,now,occupied.results).filter(time=>checkoutLeadAllowed(date,time,now));
    return response({...result,slots});
  }catch{return response({error:"unavailable"},503);}
}
type Hold={id:string;fingerprint:string;payment_state:string;stripe_session_id:string|null;created_at:string};
export async function POST(req:Request) {
  try {
    const env=await appointmentEnv(),origin=new URL(req.url).origin;
    // The old free booking route is intentionally unreachable. Only staging test checkout is supported.
    if(!checkoutConfigured(env,origin))return response({error:"unavailable"},503);
    if(!sameOrigin(req))return response({error:"invalid_origin"},403);
    const ip=req.headers.get("cf-connecting-ip");if(!ip)return response({error:"unavailable"},503);
    if(!(await env.APPOINTMENTS_RATE_LIMIT!.limit({key:ip})).success)return response({error:"rate_limited"},429);
    let input:unknown;try{input=await boundedJson(req);}catch{return response({error:"invalid_body"},400);}
    if(!input||typeof input!=="object"||Array.isArray(input))return response({error:"invalid_body"},400);
    const p=input as Record<string,unknown>;
    // No names, emails, case information, amounts or contact details accepted in sandbox.
    if(Object.keys(p).some(k=>!["requestId","date","time","lang"].includes(k))||!isUuid(p.requestId)||typeof p.date!=="string"||typeof p.time!=="string"||(p.lang!=="el"&&p.lang!=="en"))return response({error:"invalid_booking"},400);
    const now=new Date(),hash=await fingerprint({date:p.date,time:p.time,lang:p.lang}),db=env.PAYMENTS_TEST_DB!;
    const lookup=()=>db.prepare("SELECT id,fingerprint,payment_state,stripe_session_id,created_at FROM appointment_requests WHERE request_id=?").bind(p.requestId).first<Hold>();
    let hold=await lookup();
    if(!hold) {
      if(!remoteSlots(p.date,parseRemoteSchedule(env.REMOTE_APPOINTMENT_SCHEDULE)!,now).includes(p.time)||!checkoutLeadAllowed(p.date,p.time,now))return response({error:"slot_unavailable"},409);
      const id=crypto.randomUUID(),stamp=now.toISOString();
      try{
        await db.prepare("INSERT INTO appointment_requests(id,request_id,fingerprint,name,email,mode,date,time,status,duration_minutes,consent_at,created_at,updated_at,actor_id,payment_state,payment_amount_cents) VALUES(?,?,?,'Test Client','test@example.invalid','online',?,?,'requested',60,?,?,?,'test-checkout','pending',?) ON CONFLICT(request_id) DO NOTHING")
          .bind(id,p.requestId,hash,p.date,p.time,stamp,stamp,stamp,consultationAmount).run();
      }catch{
        hold=await lookup();
        if(!hold){
          const clash=await db.prepare("SELECT time,duration_minutes FROM appointment_requests WHERE date=? AND (payment_state='pending' OR status IN ('confirmed','completed'))").bind(p.date).all<OccupiedSlot>();
          if(!remoteSlots(p.date,parseRemoteSchedule(env.REMOTE_APPOINTMENT_SCHEDULE)!,now,clash.results).includes(p.time))return response({error:"slot_unavailable"},409);
          return response({error:"unavailable"},503);
        }
      }
      hold??=await lookup();
    }
    if(!hold||hold.fingerprint!==hash)return response({error:"request_conflict"},409);
    if(hold.payment_state==="paid")return response({reference:hold.id,paymentState:"paid"});
    if(hold.payment_state!=="pending")return response({error:"slot_unavailable"},409);
    // Keep an ambiguous hold for reconciliation; never create a second session for it.
    if(!hold.stripe_session_id&&Date.now()-Date.parse(hold.created_at)>4*60000)return response({error:"hold_reconciliation_required"},503);
    const session=hold.stripe_session_id?await retrieveTestSession(env,hold.stripe_session_id,hold.id):await createTestSession(env,hold.id,p.lang,hold.created_at);
    if(!hold.stripe_session_id)await db.prepare("UPDATE appointment_requests SET stripe_session_id=? WHERE id=? AND payment_state='pending' AND stripe_session_id IS NULL").bind(session.id,hold.id).run();
    const saved=await lookup();
    if(saved?.stripe_session_id!==session.id)return response({error:"unavailable"},503);
    if(saved.payment_state==="paid")return response({reference:hold.id,paymentState:"paid"});
    const checkout=checkoutUrl(session);
    if(session.status!=="open"||!checkout)return response({reference:hold.id,paymentState:"pending"},202);
    return response({reference:hold.id,paymentState:"pending",checkoutUrl:checkout},201);
  }catch{return response({error:"unavailable"},503);}
}
