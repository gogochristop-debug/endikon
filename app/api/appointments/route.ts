import { appointmentEnv,intakeConfigured,sameOrigin,boundedJson,fingerprint,response } from "@/lib/server/appointments";
import { validateAppointment,validDate } from "@/lib/appointments";
import { dateInWindow,parseRemoteSchedule,remoteSlots,slotMinutes,type OccupiedSlot } from "@/lib/appointment-calendar";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:Request) {
  try{
    const params=new URL(req.url).searchParams;
    let env;try{env=await appointmentEnv();}catch{return response({enabled:false,autoConfirm:false,duration:null});}
    const mode=params.get("mode")||"online",date=params.get("date");
    if(!["online","phone","office"].includes(mode))return response({error:"invalid_mode"},400);
    const schedule=parseRemoteSchedule(env.REMOTE_APPOINTMENT_SCHEDULE);
    const enabled=intakeConfigured(env)&&(mode==="office"||!!schedule);
    const autoConfirm=enabled&&mode!=="office"&&env.REMOTE_AUTO_BOOKING_ENABLED==="true";
    const result={enabled,autoConfirm,duration:mode==="office"?30:schedule?.duration??null};
    if(!date||!enabled||mode==="office")return response(result);
    if(!validDate(date)||!dateInWindow(date,new Date()))return response({error:"invalid_date"},400);
    const ip=req.headers.get("cf-connecting-ip");if(!ip)return response({error:"unavailable"},503);
    if(!(await env.APPOINTMENTS_RATE_LIMIT!.limit({key:ip})).success)return response({error:"rate_limited"},429);
    const occupied=await env.APPOINTMENTS_DB!.prepare("SELECT time,duration_minutes FROM appointment_requests WHERE date=? AND status IN ('confirmed','completed')").bind(date).all<OccupiedSlot>();
    return response({...result,slots:remoteSlots(date,schedule!,new Date(),occupied.results)});
  }catch{return response({error:"unavailable"},503);}
}
export async function POST(req:Request) {
  try {
    const env=await appointmentEnv();
    if(!intakeConfigured(env))return response({error:"unavailable"},503);
    if(!sameOrigin(req))return response({error:"invalid_origin"},403);
    const ip=req.headers.get("cf-connecting-ip");if(!ip)return response({error:"unavailable"},503);
    if(!(await env.APPOINTMENTS_RATE_LIMIT!.limit({key:ip})).success)return response({error:"rate_limited"},429);
    let input:unknown;try{input=await boundedJson(req);}catch{return response({error:"invalid_body"},400);}
    const booking=validateAppointment(input);if(!booking)return response({error:"invalid_booking"},400);
    const id=crypto.randomUUID(),now=new Date(),hash=await fingerprint(booking),stamp=now.toISOString();
    const db=env.APPOINTMENTS_DB!;
    const prior=await db.prepare("SELECT id,fingerprint,status FROM appointment_requests WHERE request_id=?").bind(booking.requestId).first<{id:string;fingerprint:string;status:string}>();
    if(prior)return prior.fingerprint===hash?response({reference:prior.id,status:prior.status}):response({error:"request_conflict"},409);
    const remote=booking.mode!=="office",schedule=parseRemoteSchedule(env.REMOTE_APPOINTMENT_SCHEDULE);
    if(remote&&!schedule)return response({error:"unavailable"},503);
    const duration=remote?schedule!.duration:30;
    const status=remote&&env.REMOTE_AUTO_BOOKING_ENABLED==="true"?"confirmed":"requested";
    if(remote&&!remoteSlots(booking.date,schedule!,now).includes(booking.time))return response({error:"slot_unavailable"},409);
    // Check booked overlaps even for manual requests; the database trigger protects
    // automatic confirmation and parallel secretary confirmations atomically.
    const occupied=await db.prepare("SELECT time,duration_minutes FROM appointment_requests WHERE date=? AND status IN ('confirmed','completed')").bind(booking.date).all<OccupiedSlot>();
    const start=slotMinutes(booking.time);
    if(remote&&occupied.results.some(o=>start<slotMinutes(o.time)+o.duration_minutes&&start+duration>slotMinutes(o.time))){
      const retry=await db.prepare("SELECT id,fingerprint,status FROM appointment_requests WHERE request_id=?").bind(booking.requestId).first<{id:string;fingerprint:string;status:string}>();
      if(retry)return retry.fingerprint===hash?response({reference:retry.id,status:retry.status}):response({error:"request_conflict"},409);
      return response({error:"slot_unavailable"},409);
    }
    try{
      await db.prepare("INSERT INTO appointment_requests(id,request_id,fingerprint,name,email,phone,mode,date,time,status,duration_minutes,consent_at,created_at,updated_at,actor_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING")
        .bind(id,booking.requestId,hash,booking.name,booking.email||null,booking.phone||null,booking.mode,booking.date,booking.time,status,duration,stamp,stamp,stamp,status==="confirmed"?"public-booking":"public-request").run();
    }catch{
      const retry=await db.prepare("SELECT id,fingerprint,status FROM appointment_requests WHERE request_id=?").bind(booking.requestId).first<{id:string;fingerprint:string;status:string}>();
      if(retry)return retry.fingerprint===hash?response({reference:retry.id,status:retry.status}):response({error:"request_conflict"},409);
      const conflict=await db.prepare("SELECT time,duration_minutes FROM appointment_requests WHERE date=? AND status IN ('confirmed','completed')").bind(booking.date).all<OccupiedSlot>();
      if(conflict.results.some(o=>start<slotMinutes(o.time)+o.duration_minutes&&start+duration>slotMinutes(o.time)))return response({error:"slot_unavailable"},409);
      return response({error:"unavailable"},503);
    }
    const row=await db.prepare("SELECT id,fingerprint,status FROM appointment_requests WHERE request_id=?").bind(booking.requestId).first<{id:string;fingerprint:string;status:string}>();
    if(!row||row.fingerprint!==hash)return response({error:"request_conflict"},409);
    return response({reference:row.id,status:row.status},row.id===id?201:200);
  }catch{return response({error:"unavailable"},503);}
}
