import {appointmentEnv,secretaryConfigured,secretaryAuthorized,sameOrigin,boundedJson,response} from "@/lib/server/appointments";
import {validateContactReceipt} from "@/lib/appointments";

export const runtime="nodejs";
export const dynamic="force-dynamic";

/** A secretary acknowledges completed manual contact; no message is sent. */
export async function POST(req:Request) {
  try {
    const env=await appointmentEnv();
    if(!secretaryConfigured(env))return response({error:"unavailable"},503);
    if(!(await secretaryAuthorized(req,env)))return response({error:"unauthorized"},401);
    if(!sameOrigin(req))return response({error:"invalid_origin"},403);
    let input:unknown;
    try{input=await boundedJson(req);}catch{return response({error:"invalid_body"},400);}
    const p=validateContactReceipt(input);
    if(!p)return response({error:"invalid_receipt"},400);
    const db=env.APPOINTMENTS_DB!;
    // Same-status atomic insert prevents a stale page acknowledging an appointment
    // whose status was changed in another tab. The first receipt is immutable.
    await db.prepare("INSERT INTO appointment_contact_receipts(appointment_id,appointment_status,channel,contacted_at,actor_id) SELECT id,status,?,?,? FROM appointment_requests WHERE id=? AND status=? AND ((?='email' AND email IS NOT NULL AND length(trim(email))>0) OR (?='phone' AND phone IS NOT NULL AND length(trim(phone))>0)) ON CONFLICT(appointment_id,appointment_status) DO NOTHING")
      .bind(p.channel,new Date().toISOString(),env.ACCESS_SECRETARY_EMAIL!.trim().toLowerCase(),p.id,p.status,p.channel,p.channel).run();
    const row=await db.prepare("SELECT c.contacted_at,c.channel AS contact_channel FROM appointment_contact_receipts c JOIN appointment_requests a ON a.id=c.appointment_id AND a.status=c.appointment_status WHERE a.id=? AND a.status=?")
      .bind(p.id,p.status).first<{contacted_at:string;contact_channel:"email"|"phone"}>();
    if(!row)return response({error:"state_conflict"},409);
    return response({id:p.id,status:p.status,...row});
  }catch{return response({error:"unavailable"},503);}
}
