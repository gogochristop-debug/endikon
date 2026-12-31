import {appointmentEnv,response} from "@/lib/server/appointments";
import {isUuid} from "@/lib/appointments";
import {validSession,stripeSignature,sessionOutcome} from "@/lib/consultation-payment";
import {checkoutConfigured,retrieveTestSession} from "@/lib/server/consultation-checkout";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:Request) {
  try {
    const env=await appointmentEnv();
    if(!checkoutConfigured(env,new URL(req.url).origin))return response({error:"unavailable"},503);
    const header=req.headers.get("stripe-signature");
    if(!header||header.length>4096)return response({error:"invalid_signature"},400);
    const reader=req.body?.getReader();if(!reader)return response({error:"invalid_body"},400);
    const chunks:Uint8Array[]=[];let size=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return response({error:"too_large"},413);}chunks.push(value);}}finally{reader.releaseLock();}
    const raw=new Uint8Array(size);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length;}
    if(!(await stripeSignature(raw,header,env.STRIPE_TEST_WEBHOOK_SECRET!)))return response({error:"invalid_signature"},400);
    let event;try{event=JSON.parse(new TextDecoder().decode(raw));}catch{return response({error:"invalid_body"},400);}
    if(event?.livemode!==false||!["checkout.session.completed","checkout.session.expired"].includes(event.type))return response({received:true});
    const object=event.data?.object,reference=object?.metadata?.booking_ref;
    if(!isUuid(reference)||!validSession(object,reference))return response({received:true});
    const db=env.PAYMENTS_TEST_DB!;
    const row=await db.prepare("SELECT stripe_session_id,payment_state FROM appointment_requests WHERE id=? AND payment_state<>'none'").bind(reference).first<{stripe_session_id:string|null;payment_state:string}>();
    if(!row||row.stripe_session_id&&row.stripe_session_id!==object.id)return response({received:true});
    if(row.payment_state!=="pending")return response({received:true});
    const session=await retrieveTestSession(env,object.id,reference);
    const outcome=sessionOutcome(session);if(!outcome)return response({received:true});
    // A verified terminal event can attach a session after a lost creation response.
    if(!row.stripe_session_id)await db.prepare("UPDATE appointment_requests SET stripe_session_id=? WHERE id=? AND payment_state='pending' AND stripe_session_id IS NULL").bind(session.id,reference).run();
    await db.prepare("UPDATE appointment_requests SET payment_state=?,status=?,updated_at=?,actor_id='stripe-test-webhook' WHERE id=? AND payment_state='pending' AND stripe_session_id=?")
      .bind(outcome,outcome==="paid"?"confirmed":"cancelled",new Date().toISOString(),reference,session.id).run();
    return response({received:true});
  }catch{return response({error:"unavailable"},503);}
}
