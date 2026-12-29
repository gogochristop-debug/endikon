export const appointmentModes = ["office", "online", "phone"] as const;
export type AppointmentMode = typeof appointmentModes[number];
export const appointmentStates = ["requested", "confirmed", "declined", "cancelled", "completed"] as const;
export type AppointmentState = typeof appointmentStates[number];
export const appointmentTransitions: Record<AppointmentState, readonly AppointmentState[]> = {
  requested: ["confirmed", "declined", "cancelled"],
  confirmed: ["cancelled", "completed"],
  declined: [], cancelled: [], completed: [],
};
export const appointmentTimeZone = "Europe/Athens";
export type AppointmentInput = { requestId: string; name: string; email: string; phone: string; mode: AppointmentMode; date: string; time: string; consent: true };
export type AppointmentRow = { id: string; name: string; email: string | null; phone: string | null; mode: AppointmentMode; date: string; time: string; status: AppointmentState; created_at: string; duration_minutes?: number; contacted_at?: string | null; contact_channel?: ContactChannel | null };
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function localDateTime(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: appointmentTimeZone, year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23" }).formatToParts(now);
  const p = Object.fromEntries(parts.map(({type,value}) => [type,value]));
  return {date: p.year+"-"+p.month+"-"+p.day, time:p.hour+":"+p.minute};
}
export function validDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const stamp = new Date(date+"T00:00:00Z");
  return Number.isFinite(stamp.getTime()) && stamp.toISOString().slice(0,10) === date;
}
export function validSlot(date: string,time: string,now: Date): boolean {
  if (!validDate(date) || !/^(?:[01]\d|2[0-3]):(?:00|30)$/.test(time)) return false;
  // Do not accept the DST transition's ambiguous overnight interval; business hours
  // are intentionally not configured yet. A preference is not availability.
  if (time < "06:00" || time > "22:30") return false;
  const current=localDateTime(now);
  const max=new Date(current.date+"T00:00:00Z");max.setUTCDate(max.getUTCDate()+90);
  return date <= max.toISOString().slice(0,10) && (date+"T"+time > current.date+"T"+current.time);
}
export function validateAppointment(input: unknown, now = new Date()): AppointmentInput | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const p=input as Record<string,unknown>;
  if(Object.keys(p).some(k=>!["requestId","name","email","phone","mode","date","time","consent"].includes(k))) return null;
  const name=typeof p.name==="string"?p.name.trim():"";
  const email=typeof p.email==="string"?p.email.trim().toLowerCase():"";
  const phone=typeof p.phone==="string"?p.phone.trim():"";
  if(!isUuid(p.requestId)||!name||name.length>120||email.length>254||phone.length>40||
    (!email&&!phone)||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||
    (phone&&(!/^[+0-9() .-]{5,40}$/.test(phone)||phone.replace(/\D/g,"").length<5))||
    !appointmentModes.includes(p.mode as AppointmentMode)||typeof p.date!=="string"||typeof p.time!=="string"||
    !validSlot(p.date,p.time,now)||p.consent!==true) return null;
  if(p.mode==="online"&&!email || p.mode==="phone"&&!phone) return null;
  return {requestId:p.requestId,name,email,phone,mode:p.mode as AppointmentMode,date:p.date,time:p.time,consent:true};
}
export function canChangeAppointment(from: unknown,to: unknown): boolean {
  return appointmentStates.includes(from as AppointmentState) &&
    appointmentTransitions[from as AppointmentState].includes(to as AppointmentState);
}

export const contactStates = ["confirmed","declined","cancelled"] as const;
export type ContactState = typeof contactStates[number];
export type ContactChannel = "email" | "phone";
export function isContactState(value: unknown): value is ContactState {
  return contactStates.some(status=>status===value);
}
export function validateContactReceipt(input: unknown): {id:string;status:ContactState;channel:ContactChannel}|null {
  if(!input||typeof input!=="object"||Array.isArray(input))return null;
  const p=input as Record<string,unknown>;
  if(Object.keys(p).some(key=>!["id","status","channel"].includes(key))||!isUuid(p.id)||!isContactState(p.status)||(p.channel!=="email"&&p.channel!=="phone"))return null;
  return {id:p.id,status:p.status,channel:p.channel};
}
