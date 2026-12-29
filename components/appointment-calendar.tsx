"use client";
import {useEffect,useState} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {addCalendarDays,calendarDays,monthAt,dateInWindow} from "@/lib/appointment-calendar";
import {localDateTime} from "@/lib/appointments";
import type {Lang} from "@/lib/content";

export function AppointmentCalendar({lang,date,onSelect,disabled}:{lang:Lang;date:string;onSelect:(date:string)=>void;disabled:boolean}){
  const el=lang==="el";
  const [today,setToday]=useState(""),[month,setMonth]=useState("");
  useEffect(()=>{
    const refresh=()=>{const next=localDateTime(new Date()).date;setToday(next);setMonth(prev=>prev||monthAt(next,0));};
    refresh();const timer=window.setInterval(refresh,60000);return()=>window.clearInterval(timer);
  },[]);
  if(!today||!month)return <p className="booking-muted">{el?"Φόρτωση ημερολογίου…":"Loading calendar…"}</p>;
  const max=addCalendarDays(today,90),minMonth=monthAt(today,0),maxMonth=monthAt(max,0);
  const currentMonth=month<minMonth?minMonth:month>maxMonth?maxMonth:month;
  const title=new Intl.DateTimeFormat(el?"el-GR":"en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(currentMonth+"T00:00:00Z"));
  const label=(d:string)=>new Intl.DateTimeFormat(el?"el-GR":"en-GB",{dateStyle:"full",timeZone:"UTC"}).format(new Date(d+"T00:00:00Z"));
  const weekdays=el?["Δε","Τρ","Τε","Πε","Πα","Σα","Κυ"]:["Mo","Tu","We","Th","Fr","Sa","Su"];
  return <div className="appointment-calendar">
    <div className="calendar-heading"><button type="button" aria-label={el?"Προηγούμενος μήνας":"Previous month"} disabled={disabled||currentMonth<=minMonth} onClick={()=>setMonth(monthAt(currentMonth,-1))}><ChevronLeft size={20}/></button><strong aria-live="polite">{title}</strong><button type="button" aria-label={el?"Επόμενος μήνας":"Next month"} disabled={disabled||currentMonth>=maxMonth} onClick={()=>setMonth(monthAt(currentMonth,1))}><ChevronRight size={20}/></button></div>
    <div className="calendar-grid" role="group" aria-label={el?"Επιλογή ημερομηνίας":"Choose date"}>{weekdays.map(d=><span className="calendar-weekday" key={d}>{d}</span>)}{calendarDays(currentMonth).map((d,i)=>d?<button type="button" className={date===d?"calendar-day selected":"calendar-day"} key={d} disabled={disabled||!dateInWindow(d,new Date())} aria-label={label(d)} aria-pressed={date===d} aria-current={d===today?"date":undefined} onClick={()=>onSelect(d)}>{Number(d.slice(8))}</button>:<span aria-hidden="true" key={"empty"+i}/>)}</div>
    <p className="booking-muted">{date?(el?"Επιλέχθηκε: ":"Selected: ")+label(date):(el?"Επιλέξτε ημέρα για να δείτε τις ώρες.":"Select a day to see times.")}</p>
  </div>;
}
