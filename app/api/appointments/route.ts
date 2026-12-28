import { appointmentEnv,intakeConfigured,sameOrigin,boundedJson,fingerprint,response } from "@/lib/server/appointments";
import { validateAppointment } from "@/lib/appointments";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET() {
  try{return response({enabled:intakeConfigured(await appointmentEnv())});}
  catch{return response({enabled:false});}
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
    const id=crypto.randomUUID(),now=new Date().toISOString(),hash=await fingerprint(booking);
    const db=env.APPOINTMENTS_DB!;
    await db.prepare("INSERT INTO appointment_requests(id,request_id,fingerprint,name,email,phone,mode,date,time,consent_at,created_at,updated_at,actor_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING")
      .bind(id,booking.requestId,hash,booking.name,booking.email||null,booking.phone||null,booking.mode,booking.date,booking.time,now,now,now,"public-request").run();
    const row=await db.prepare("SELECT id,fingerprint FROM appointment_requests WHERE request_id=?").bind(booking.requestId).first<{id:string;fingerprint:string}>();
    if(!row||row.fingerprint!==hash)return response({error:"request_conflict"},409);
    return response({reference:row.id,status:"requested"},row.id===id?201:200);
  } catch{return response({error:"unavailable"},503);}
}
