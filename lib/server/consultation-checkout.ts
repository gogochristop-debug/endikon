import "server-only";
import {type AppointmentEnv} from "./appointments";
import {checkoutTestOrigin,consultationAmount,consultationCurrency,validSession,type CheckoutSession} from "../consultation-payment";
import {parseRemoteSchedule} from "../appointment-calendar";
export function checkoutConfigured(env:AppointmentEnv,origin:string) {
  const schedule=parseRemoteSchedule(env.REMOTE_APPOINTMENT_SCHEDULE);
  return env.STRIPE_TEST_CHECKOUT_ENABLED==="true"&&checkoutTestOrigin(origin,env.CHECKOUT_TEST_ORIGIN)&&Boolean(env.PAYMENTS_TEST_DB&&env.APPOINTMENTS_RATE_LIMIT&&env.STRIPE_TEST_SECRET_KEY?.startsWith("sk_test_")&&env.STRIPE_TEST_WEBHOOK_SECRET?.startsWith("whsec_"))&&schedule?.duration===60;
}
async function stripeFetch(env:AppointmentEnv,path:string,init:RequestInit={}) {
  const response=await fetch("https://api.stripe.com/v1/checkout/sessions"+path,{...init,headers:{Authorization:"Bearer "+env.STRIPE_TEST_SECRET_KEY,"Stripe-Version":"2026-12-16.endive",...init.headers},cache:"no-store"});
  if(!response.ok)throw Error("stripe unavailable");
  return response.json() as Promise<unknown>;
}
export async function createTestSession(env:AppointmentEnv,id:string,lang:"el"|"en",createdAt:string):Promise<CheckoutSession> {
  const root=env.CHECKOUT_TEST_ORIGIN+"/"+lang+"/appointments";
  const body=new URLSearchParams({
    mode:"payment",expires_at:String(Math.floor(Date.parse(createdAt)/1000)+35*60),"payment_method_types[0]":"card","line_items[0][price_data][currency]":consultationCurrency,
    "line_items[0][price_data][unit_amount]":String(consultationAmount),"line_items[0][price_data][product_data][name]":"ENDIKON – Online legal consultation (TEST, 60 min)",
    "line_items[0][quantity]":"1",client_reference_id:id,"metadata[booking_ref]":id,
    success_url:root+"?payment=return&reference="+id,cancel_url:root+"?payment=cancel&reference="+id
  });
  // Stable expiry and idempotency key on retry. Release only on provider-confirmed expiry.
  const s=await stripeFetch(env,"",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"endikon-test-"+id},body});
  if(!validSession(s,id))throw Error("invalid session");return s;
}
export async function retrieveTestSession(env:AppointmentEnv,id:string,reference:string):Promise<CheckoutSession> {
  if(!/^cs_test_[a-zA-Z0-9]+$/.test(id))throw Error("invalid ID");
  const s=await stripeFetch(env,"/"+encodeURIComponent(id));
  if(!validSession(s,reference,id))throw Error("invalid session");return s;
}
