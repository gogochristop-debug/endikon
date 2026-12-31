import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { verifyAccessIdentity } from "../security/cloudflare-access";
type Statement = { bind(...values: unknown[]): Statement; first<T>(): Promise<T|null>; all<T>(): Promise<{results:T[]}>; run(): Promise<{meta:{changes:number}}> };
export type AppointmentEnv = {
  APPOINTMENTS_DB?: {prepare(sql:string):Statement};
  APPOINTMENTS_RATE_LIMIT?: {limit(input:{key:string}):Promise<{success:boolean}>};
  APPOINTMENTS_ENABLED?: string;
  REMOTE_APPOINTMENT_SCHEDULE?: string;
  REMOTE_AUTO_BOOKING_ENABLED?: string;
  SECRETARY_ENABLED?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_SECRETARY_AUD?: string;
  ACCESS_SECRETARY_EMAIL?: string;
};
export async function appointmentEnv(): Promise<AppointmentEnv> {
  const {env}=await getCloudflareContext();return env as unknown as AppointmentEnv;
}
export function secretaryConfigured(env: AppointmentEnv): boolean {
  return env.SECRETARY_ENABLED==="true" && Boolean(env.APPOINTMENTS_DB && env.ACCESS_TEAM_DOMAIN && env.ACCESS_SECRETARY_AUD && env.ACCESS_SECRETARY_EMAIL);
}
export function intakeConfigured(env: AppointmentEnv): boolean {
  return env.APPOINTMENTS_ENABLED==="true" && secretaryConfigured(env) && Boolean(env.APPOINTMENTS_RATE_LIMIT);
}
export async function secretaryAuthorized(req:Request,env:AppointmentEnv) {
  if (!secretaryConfigured(env)) return false;
  return verifyAccessIdentity(req.headers.get("cf-access-jwt-assertion"),{
    teamDomain:env.ACCESS_TEAM_DOMAIN!,audience:env.ACCESS_SECRETARY_AUD!,allowedEmail:env.ACCESS_SECRETARY_EMAIL!,
  });
}
export function response(data:unknown,status=200) {
  return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
export function sameOrigin(req:Request) {
  return req.headers.get("origin")===new URL(req.url).origin && req.headers.get("content-type")?.toLowerCase().startsWith("application/json");
}
export async function boundedJson(req:Request):Promise<unknown> {
  const reader=req.body?.getReader();if(!reader)throw new Error("empty");
  let size=0,raw="";const decoder=new TextDecoder();
  try {
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw new Error("large");}raw+=decoder.decode(value,{stream:true});}
    return JSON.parse(raw+decoder.decode());
  } finally {reader.releaseLock();}
}
export async function fingerprint(input:unknown) {
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(input)));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
