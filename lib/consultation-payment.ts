import {localDateTime,isUuid} from "./appointments.ts";
export const consultationAmount=4000;
export const consultationCurrency="eur";
export const checkoutLeadMinutes=60;
export function checkoutLeadAllowed(date:string,time:string,now:Date) {
  const cutoff=localDateTime(new Date(now.getTime()+checkoutLeadMinutes*60000));
  return date+"T"+time>cutoff.date+"T"+cutoff.time;
}
export function checkoutTestOrigin(origin:string,configured:string|undefined) {
  try {
    const u=new URL(origin);
    return origin===configured&&u.protocol==="https:"&&u.origin===origin&&u.hostname!=="endikon.com"&&!u.hostname.endsWith(".endikon.com");
  } catch{return false;}
}
export type CheckoutSession={id:string;livemode:boolean;mode:string;status:string;payment_status:string;amount_total:number;currency:string;client_reference_id:string;metadata?:Record<string,string>;url?:string|null};
export function validSession(s:unknown,reference:string,sessionId?:string):s is CheckoutSession {
  if(!s||typeof s!=="object")return false;
  const p=s as CheckoutSession;
  return typeof p.id==="string"&&/^cs_test_[a-zA-Z0-9]+$/.test(p.id)&&(!sessionId||p.id===sessionId)&&p.livemode===false&&p.mode==="payment"&&p.currency===consultationCurrency&&p.amount_total===consultationAmount&&isUuid(reference)&&p.client_reference_id===reference&&p.metadata?.booking_ref===reference;
}
export function checkoutUrl(s:CheckoutSession):string|null {
  try{const u=new URL(s.url||"");return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export function sessionOutcome(s:CheckoutSession):"paid"|"expired"|null {
  if(s.status==="complete"&&s.payment_status==="paid")return "paid";
  if(s.status==="expired"&&s.payment_status==="unpaid")return "expired";
  return null;
}
export async function stripeSignature(raw:Uint8Array,header:string,secret:string,nowSeconds=Math.floor(Date.now()/1000)):Promise<boolean> {
  const fields=header.split(",").map(p=>p.trim().split("="));
  const timestamps=fields.filter(([k])=>k==="t");
  if(timestamps.length!==1||!/^\d+$/.test(timestamps[0][1]||""))return false;
  const t=Number(timestamps[0][1]);if(!Number.isSafeInteger(t)||Math.abs(nowSeconds-t)>300)return false;
  const prefix=new TextEncoder().encode(t+".");const data=new Uint8Array(prefix.length+raw.length);data.set(prefix);data.set(raw,prefix.length);
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  for(const [k,v] of fields){if(k!=="v1"||!v||!/^([a-f0-9]{64})$/i.test(v))continue;
    const bytes=Uint8Array.from(v.match(/../g)!,b=>parseInt(b,16));if(await crypto.subtle.verify("HMAC",key,bytes,data))return true;
  }
  return false;
}
