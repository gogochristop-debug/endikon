import { appointmentEnv,secretaryConfigured,secretaryAuthorized,sameOrigin,boundedJson,response } from "@/lib/server/appointments";
import { appointmentStates,canChangeAppointment,isUuid,localDateTime, type AppointmentRow } from "@/lib/appointments";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:Request) {
  try {
    const env=await appointmentEnv();
    if(!secretaryConfigured(env))return response({error:"unavailable"},503);
    if(!(await secretaryAuthorized(req,env)))return response({error:"unauthorized"},401);
    const p=new URL(req.url).searchParams;
    const status=p.get("status")||"requested",offset=Number(p.get("offset")??"0");
    if(!appointmentStates.some(s=>s===status)||!Number.isSafeInteger(offset)||offset<0||offset>100000)return response({error:"invalid_filter"},400);
    const db=env.APPOINTMENTS_DB!;
    const rows=await db.prepare("SELECT a.id,a.name,a.email,a.phone,a.mode,a.date,a.time,a.status,a.created_at,a.duration_minutes,c.contacted_at,c.channel AS contact_channel FROM appointment_requests a LEFT JOIN appointment_contact_receipts c ON c.appointment_id=a.id AND c.appointment_status=a.status WHERE a.status=? ORDER BY a.date,a.time,a.id LIMIT 26 OFFSET ?").bind(status,offset).all<AppointmentRow>();
    return response({appointments:rows.results.slice(0,25),hasMore:rows.results.length>25});
  }catch{return response({error:"unavailable"},503);}
}
export async function PATCH(req:Request) {
  try {
    const env=await appointmentEnv();
    if(!secretaryConfigured(env))return response({error:"unavailable"},503);
    if(!(await secretaryAuthorized(req,env)))return response({error:"unauthorized"},401);
    if(!sameOrigin(req))return response({error:"invalid_origin"},403);
    let input:unknown;try{input=await boundedJson(req);}catch{return response({error:"invalid_body"},400);}
    if(!input||typeof input!=="object"||Array.isArray(input))return response({error:"invalid_body"},400);
    const p=input as Record<string,unknown>;
    if(Object.keys(p).some(k=>!["id","from","to"].includes(k))||!isUuid(p.id)||!canChangeAppointment(p.from,p.to))return response({error:"invalid_transition"},400);
    const db=env.APPOINTMENTS_DB!;
    const now=new Date(),current=localDateTime(now);
    // Compare status atomically and allow only future confirmation or past completion.
    const extra=p.to==="confirmed"?" AND (date||'T'||time)>?":p.to==="completed"?" AND (date||'T'||time)<=?":"";
    const args=extra?[current.date+"T"+current.time]:[];
    try {
      const result=await db.prepare("UPDATE appointment_requests SET status=?,updated_at=?,actor_id=? WHERE id=? AND status=?"+extra)
        .bind(p.to,now.toISOString(),env.ACCESS_SECRETARY_EMAIL!.trim().toLowerCase(),p.id,p.from,...args).run();
      return result.meta.changes===1?response({id:p.id,status:p.to}):response({error:"state_conflict"},409);
    } catch {
      // A parallel confirmation of the same slot must not double-book.
      const existing=await db.prepare("SELECT a.id FROM appointment_requests a JOIN appointment_requests b ON a.date=b.date AND (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER)) < (CAST(substr(b.time,1,2) AS INTEGER)*60+CAST(substr(b.time,4,2) AS INTEGER)+b.duration_minutes) AND (CAST(substr(b.time,1,2) AS INTEGER)*60+CAST(substr(b.time,4,2) AS INTEGER)) < (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER)+a.duration_minutes) WHERE a.id<>b.id AND a.status IN ('confirmed','completed') AND b.id=?").bind(p.id).first();
      return existing&&p.to==="confirmed"?response({error:"slot_unavailable"},409):response({error:"unavailable"},503);
    }
  } catch{return response({error:"unavailable"},503);}
}
