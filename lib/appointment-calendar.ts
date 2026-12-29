import {localDateTime,validDate,validSlot} from "./appointments.ts";
export const hourlySlots=Array.from({length:17},(_,i)=>String(i+6).padStart(2,"0")+":00");
export type RemoteSchedule={duration:30|60;days:Record<string,{start:number;end:number}[]>;closedDates:string[]};
export function addCalendarDays(date:string,days:number):string {
  const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
export function monthAt(date:string,offset:number):string {
  const d=new Date(date.slice(0,7)+"-01T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,10);
}
export function calendarDays(month:string):(string|null)[] {
  const first=new Date(month+"T00:00:00Z"),leading=(first.getUTCDay()+6)%7;
  const last=new Date(first.getTime());last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
  return [...Array<null>(leading).fill(null),...Array.from({length:last.getUTCDate()},(_,i)=>addCalendarDays(month,i))];
}
export function dateInWindow(date:string,now:Date):boolean {
  const today=localDateTime(now).date;return validDate(date)&&date>=today&&date<=addCalendarDays(today,90);
}
export function parseRemoteSchedule(raw:string|undefined):RemoteSchedule|null {
  if(!raw||raw.length>10000)return null;
  try{
    const v=JSON.parse(raw);
    if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).some(k=>!["duration","days","closedDates"].includes(k))||![30,60].includes(v.duration)||!v.days||typeof v.days!=="object"||Array.isArray(v.days)||!Array.isArray(v.closedDates)||v.closedDates.length>366||!v.closedDates.every((d:unknown)=>typeof d==="string"&&validDate(d)))return null;
    const days:RemoteSchedule["days"]={};
    for(const [key,value] of Object.entries(v.days)){
      if(!/^[1-7]$/.test(key)||!Array.isArray(value)||value.length>4)return null;
      const ranges:{start:number;end:number}[]=[];
      for(const range of value){
        if(!range||typeof range!=="object"||Object.keys(range).some(k=>!["start","end"].includes(k))||!Number.isInteger(range.start)||!Number.isInteger(range.end)||range.start<6||range.end>23||range.start>=range.end||ranges.some(r=>range.start<r.end&&range.end>r.start))return null;
        ranges.push({start:range.start,end:range.end});
      }
      days[key]=ranges;
    }
    if(!Object.values(days).some(r=>r.length))return null;
    return {duration:v.duration,days,closedDates:v.closedDates};
  }catch{return null;}
}
export type OccupiedSlot={time:string;duration_minutes:number};
export function slotMinutes(time:string):number {return Number(time.slice(0,2))*60+Number(time.slice(3,5));}
export function remoteSlots(date:string,schedule:RemoteSchedule,now:Date,occupied:OccupiedSlot[]=[]):string[] {
  if(!dateInWindow(date,now)||schedule.closedDates.includes(date))return [];
  const weekday=(new Date(date+"T00:00:00Z").getUTCDay()||7).toString();
  const windows=schedule.days[weekday]??[];
  return hourlySlots.filter(time=>{
    const start=slotMinutes(time),end=start+schedule.duration;
    return validSlot(date,time,now)&&windows.some(w=>start>=w.start*60&&end<=w.end*60)&&!occupied.some(o=>start<slotMinutes(o.time)+o.duration_minutes&&end>slotMinutes(o.time));
  });
}
