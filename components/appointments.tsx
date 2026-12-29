"use client";
import {useEffect,useRef,useState, type FormEvent} from "react";
import Link from "next/link";
import {CalendarDays, Clock3, MapPin, Video, Phone, CheckCircle2, ShieldCheck} from "lucide-react";
import {appointmentModes,appointmentStates,appointmentTransitions,localDateTime,validSlot,isContactState, type ContactChannel, type AppointmentMode,type AppointmentRow,type AppointmentState} from "@/lib/appointments";
import type {Lang} from "@/lib/content";
import {AppointmentCalendar} from "./appointment-calendar";
import {hourlySlots} from "@/lib/appointment-calendar";

const modeNames={el:{office:"Δια ζώσης",online:"Διαδικτυακά",phone:"Τηλεφωνικά"},en:{office:"In person",online:"Online",phone:"Telephone"}};
const stateNames={el:{requested:"Νέα αιτήματα",confirmed:"Επιβεβαιωμένα",declined:"Απορριφθέντα",cancelled:"Ακυρωμένα",completed:"Ολοκληρωμένα"},en:{requested:"New requests",confirmed:"Confirmed",declined:"Declined",cancelled:"Cancelled",completed:"Completed"}};
const modeIcons={office:MapPin,online:Video,phone:Phone};
const times=Array.from({length:34},(_,i)=>String(6+Math.floor(i/2)).padStart(2,"0")+":"+(i%2?"30":"00"));

export function AppointmentBooking({lang,initialMode="online"}:{lang:Lang;initialMode?:AppointmentMode}) {
  const el=lang==="el";
  const [enabled,setEnabled]=useState(false),[checked,setChecked]=useState(false),[autoConfirm,setAutoConfirm]=useState(false),[duration,setDuration]=useState<number|null>(null),[available,setAvailable]=useState<string[]>([]),[availabilityError,setAvailabilityError]=useState(false),[refresh,setRefresh]=useState(0);
  const [mode,setMode]=useState<AppointmentMode>(initialMode),[date,setDate]=useState(""),[time,setTime]=useState("");
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[submitted,setSubmitted]=useState(false);
  const requestId=useRef<string|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const params=new URLSearchParams({mode});if(date)params.set("date",date);
    fetch("/api/appointments?"+params,{cache:"no-store",signal:controller.signal}).then(async res=>{
      if(!res.ok)throw Error();const data=await res.json();if(controller.signal.aborted)return;
      setEnabled(data.enabled===true);setAutoConfirm(data.autoConfirm===true);setDuration(typeof data.duration==="number"?data.duration:null);setAvailable(Array.isArray(data.slots)?data.slots.filter((v:unknown)=>typeof v==="string"&&hourlySlots.includes(v)):[]);setAvailabilityError(false);
    }).catch(()=>{if(!controller.signal.aborted)setAvailabilityError(true);}).finally(()=>{if(!controller.signal.aborted)setChecked(true);});
    return ()=>controller.abort();
  },[mode,date,refresh]);
  const reset=()=>{requestId.current=null;setNotice("");setSubmitted(false);};
  function chooseDate(next:string){if(next===date)return;reset();setChecked(false);setAvailable([]);setTime("");setDate(next);}
  function chooseMode(next:AppointmentMode){if(next===mode)return;reset();setChecked(false);setAvailable([]);setTime("");setMode(next);}
  const slots=date?(enabled&&mode!=="office"?available:(mode==="office"?times:hourlySlots.filter(t=>t>="09:00"&&t<"19:00")).filter(t=>validSlot(date,t,new Date()))):[];
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy||submitted||!checked||availabilityError||!slots.includes(time))return;
    if(!validSlot(date,time,new Date())){setNotice(el?"Επίλεξε μελλοντική ημερομηνία και ώρα μέσα στις επόμενες 90 ημέρες.":"Choose a future date and time within the next 90 days.");return;}
    if(!enabled){
      setNotice(mode==="office"?(el?"Δοκιμαστικό αίτημα μόνο στην οθόνη. Δεν στάλθηκε ή αποθηκεύτηκε τίποτα.":"Demo request on screen only. Nothing was sent or saved."):(el?"Δοκιμαστική κράτηση · δεν δεσμεύτηκε πραγματικό ραντεβού και δεν στάλθηκε τίποτα.":"Demo booking · no real appointment was reserved or message sent."));return;
    }
    const form=new FormData(event.currentTarget);
    requestId.current??=crypto.randomUUID();
    setBusy(true);setNotice("");
    try{
      const res=await fetch("/api/appointments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId:requestId.current,name:form.get("name"),email:form.get("email"),phone:form.get("phone"),consent:form.has("consent"),mode,date,time})});
      if(res.status===409){setNotice(el?"Η ώρα δεν είναι πλέον διαθέσιμη. Επιλέξτε άλλη ώρα.":"This time is no longer available. Choose another slot.");setTime("");requestId.current=null;setChecked(false);setRefresh(r=>r+1);return;}
      if(!res.ok)throw Error();
      const p=await res.json();setSubmitted(true);
      const message=p.status==="confirmed"?(el?"Το ραντεβού κρατήθηκε. Η γραμματεία θα επικοινωνήσει για τις οδηγίες σύνδεσης. Κωδικός: ":"Your appointment is reserved. The secretary will contact you with connection details. Reference: "):p.status==="requested"?(el?"Το αίτημα καταχωρίστηκε και αναμένει επικοινωνία από τη γραμματεία. Κωδικός: ":"Your request was recorded and awaits contact from the secretary. Reference: "):(el?"Το προηγούμενο αίτημα υπάρχει. Επικοινωνήστε με τη γραμματεία. Κωδικός: ":"The previous request exists. Contact the secretary. Reference: ");
      setNotice(message+p.reference);
    }catch{setNotice(el?"Η καταχώριση δεν επιβεβαιώθηκε. Δοκίμασε ξανά ή επικοινώνησε με το γραφείο.":"Submission was not confirmed. Retry or contact the office.");}
    finally{setBusy(false);}
  }
  return <section className="section page-section booking-section">
    <div><span className="eyebrow">{el?"ΕΠΙΚΟΙΝΩΝΙΑ":"CONTACT"}</span><h1>{el?"Ζητήστε ραντεβού":"Request an appointment"}</h1>
      <p className="lead">{el?"Επιλέξτε τρόπο συνάντησης, ημέρα και ώρα. Η γραμματεία θα επικοινωνήσει για τις οδηγίες του ραντεβού.":"Choose the meeting format, date and time. The secretary will contact you with appointment details."}</p>
      <div className="booking-info"><CalendarDays/><p>{autoConfirm?(el?"Η διαθέσιμη ώρα κρατείται κατά την επιτυχή υποβολή.":"A free slot is reserved when submission succeeds."):(el?"Η επιλογή ώρας είναι αίτημα, όχι αυτόματη κράτηση.":"Your preferred time is a request, not an automatic booking.")}</p></div>
      <div className="booking-info"><ShieldCheck/><p>{el?"Μην αποστέλλετε στοιχεία υπόθεσης ή εμπιστευτικά έγγραφα μέσω της φόρμας.":"Do not submit case details or confidential documents through this form."}</p></div>
      <Link className="text-link" href={`/${lang}/contact`}>{el?"Επικοινωνία με το γραφείο":"Contact the office"}</Link>
    </div>
    <form className="booking-panel" onSubmit={submit} onChange={reset}>
      <div className="booking-banner" role="status">{!checked?(el?"Έλεγχος διαθεσιμότητας συστήματος…":"Checking system availability…"):availabilityError?(el?"Αδυναμία ελέγχου · ανανεώστε τη σελίδα":"Unable to check · refresh the page"):enabled?(autoConfirm?(el?"Απευθείας κράτηση τηλεραντεβού":"Direct remote booking"):(el?"Αίτημα προς τη γραμματεία":"Request to the secretary")):(el?"Δοκιμαστική λειτουργία · Δεν καταχωρίζονται πραγματικά αιτήματα":"Demo mode · No real requests are recorded")}</div>
      <fieldset disabled={busy||!checked}><legend>{el?"Τρόπος συνάντησης":"Meeting format"}</legend><div className="booking-modes">
        {appointmentModes.map(m=>{const Icon=modeIcons[m];return <label key={m} className={mode===m?"selected":""}><input type="radio" name="mode" value={m} checked={mode===m} onChange={()=>chooseMode(m)}/><Icon size={21}/><span>{modeNames[lang][m]}</span></label>;})}
      </div></fieldset>
      <fieldset disabled={busy||submitted}><legend>{el?"Επιλέξτε ημερομηνία και ώρα":"Choose a date and time"}</legend>
        <AppointmentCalendar lang={lang} date={date} onSelect={chooseDate} disabled={busy||submitted}/>
        {date&&<div className="calendar-times"><div className="calendar-time-heading"><strong>{el?"Ώρα Ελλάδας":"Greece time"}</strong>{(duration||mode!=="office")&&<span className="booking-muted">{enabled?duration??60:60} {el?"λεπτά":"min"}</span>}</div>
          {!checked?<p role="status">{el?"Έλεγχος ωρών…":"Checking times…"}</p>:availabilityError?<p role="status">{el?"Δεν φορτώθηκαν οι ώρες.":"Times could not be loaded."}</p>:slots.length===0?<p className="booking-muted">{el?"Δεν υπάρχουν επιλογές για αυτή την ημέρα.":"No time options for this day."}</p>:<div className="calendar-slot-grid" role="group" aria-label={el?"Επιλογή ώρας":"Choose time"}>{slots.map(t=><button type="button" key={t} aria-pressed={time===t} className={time===t?"calendar-slot selected":"calendar-slot"} disabled={busy||submitted} onClick={()=>{reset();setTime(t);}}>{t}</button>)}</div>}
          {!enabled&&checked&&!availabilityError&&<p className="booking-muted">{el?"Ενδεικτικές ώρες, όχι πραγματική διαθεσιμότητα.":"Sample times, not real availability."}</p>}
        </div>}
      </fieldset>
      {enabled&&!availabilityError&&<fieldset disabled={busy||submitted||!checked}><legend>{el?"Στοιχεία επικοινωνίας":"Contact details"}</legend>
        <label>{el?"Ονοματεπώνυμο":"Full name"}<input name="name" autoComplete="name" maxLength={120} required/></label>
        <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required={mode==="online"}/></label>
        <label>{el?"Τηλέφωνο":"Telephone"}<input name="phone" type="tel" autoComplete="tel" maxLength={40} required={mode==="phone"}/></label>
        <p className="booking-muted">{el?"Συμπληρώστε τουλάχιστον email ή τηλέφωνο.":"Enter at least an email or telephone number."}</p>
        <label className="booking-consent"><input type="checkbox" name="consent" required/>{el?"Ζητώ να χρησιμοποιηθούν τα στοιχεία επικοινωνίας μου για τη διαχείριση του αιτήματος ραντεβού.":"I request that my contact details be used to manage this appointment request."}</label>
      </fieldset>}
      <button className="button" type="submit" disabled={!checked||availabilityError||busy||submitted||!slots.includes(time)}>{enabled?(autoConfirm?(el?"Κλείσιμο τηλεραντεβού":"Book remote appointment"):(el?"Υποβολή αιτήματος":"Submit request")):(mode==="office"?(el?"Δοκιμή αιτήματος":"Try sample request"):(el?"Δοκιμή κράτησης":"Try sample booking"))} <CalendarDays size={18}/></button>
      {notice&&<p className="booking-result" role="status">{notice}</p>}
    </form>
  </section>;
}

const samples:AppointmentRow[]=[
  {id:"demo-1",name:"Demo Client A",email:"sample-a@example.invalid",phone:null,mode:"office",date:"2030-01-14",time:"10:00",status:"requested",created_at:"2030-01-01"},
  {id:"demo-2",name:"Demo Client B",email:"sample-b@example.invalid",phone:null,mode:"online",date:"2030-01-14",time:"10:00",status:"requested",created_at:"2030-01-01"},
  {id:"demo-3",name:"Demo Client C",email:null,phone:"0000000000",mode:"phone",date:"2030-01-14",time:"12:00",status:"confirmed",created_at:"2030-01-01"},
];

export function SecretaryWorkspace({lang}:{lang:Lang}) {
  const el=lang==="el";
  const [mode,setMode]=useState<"demo"|"live">("demo");
  const [demoRows,setDemoRows]=useState(samples),[rows,setRows]=useState<AppointmentRow[]>([]);
  const [status,setStatus]=useState<AppointmentState>("requested"),[offset,setOffset]=useState(0),[more,setMore]=useState(false);
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const generation=useRef(0);
  const visible=mode==="demo"?demoRows.filter(r=>r.status===status):rows;
  async function load(nextStatus:AppointmentState,nextOffset:number,epoch:number) {
    setBusy(true);setRows([]);setMore(false);
    try {
      const res=await fetch("/api/secretary/appointments?"+new URLSearchParams({status:nextStatus,offset:String(nextOffset)}),{cache:"no-store",credentials:"same-origin"});
      if(!res.ok)throw Error();const p=await res.json();if(!Array.isArray(p.appointments))throw Error();
      if(epoch===generation.current){setRows(p.appointments);setMore(p.hasMore===true);setNotice("");}
    } catch {if(epoch===generation.current)setNotice(el?"Η ασφαλής σύνδεση δεν είναι διαθέσιμη. Δεν φορτώθηκαν πραγματικά στοιχεία.":"Secure access is unavailable. No real records were loaded.");}
    finally {if(epoch===generation.current)setBusy(false);}
  }
  function changeFilter(s:AppointmentState,o=0) {
    setStatus(s);setOffset(o);setNotice("");const epoch=++generation.current;
    if(mode==="live")void load(s,o,epoch);
  }
  function switchMode(next:"demo"|"live") {
    const epoch=++generation.current;setMode(next);setStatus("requested");setOffset(0);setRows([]);setNotice("");setMore(false);setBusy(false);
    if(next==="live")void load("requested",0,epoch);
  }
  async function change(row:AppointmentRow,to:AppointmentState) {
    if(busy)return;
    if(mode==="demo"){
      if(to==="confirmed"&&demoRows.some(r=>r.id!==row.id&&r.date===row.date&&r.time===row.time&&["confirmed","completed"].includes(r.status))){
        setNotice(el?"Η ώρα έχει ήδη επιβεβαιωθεί για άλλο δοκιμαστικό ραντεβού.":"This slot is already confirmed for another sample appointment.");return;
      }
      setDemoRows(prev=>prev.map(r=>r.id===row.id?{...r,status:to,contacted_at:null,contact_channel:null}:r));
      setNotice(el?"Η δοκιμαστική κατάσταση άλλαξε. Δεν έγινε αποστολή ειδοποίησης.":"Sample status updated. No notification was sent.");return;
    }
    const epoch=generation.current;setBusy(true);
    try {
      const res=await fetch("/api/secretary/appointments",{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,from:row.status,to})});
      if(epoch!==generation.current)return;
      if(res.status===409){setNotice(el?"Η κατάσταση ή η ώρα δεν είναι πλέον διαθέσιμη. Ανανέωσε τη λίστα.":"The status or slot is no longer available. Refresh the list.");return;}
      if(!res.ok)throw Error();
      setRows(prev=>prev.filter(r=>r.id!==row.id));
      setNotice(el?"Η κατάσταση ενημερώθηκε. Επικοινώνησε με τον πελάτη για επιβεβαίωση.":"Status updated. Contact the client to confirm.");
    }catch{if(epoch===generation.current)setNotice(el?"Η ενημέρωση δεν επιβεβαιώθηκε.":"Update not confirmed.");}
    finally{if(epoch===generation.current)setBusy(false);}
  }
  async function recordContact(row:AppointmentRow,channel:ContactChannel) {
    if(busy||!isContactState(row.status)||row.contacted_at||!(channel==="email"?row.email:row.phone))return;
    if(!window.confirm(el?"Επιβεβαιώνεις ότι ενημέρωσες ήδη τον πελάτη; Αυτή η ενέργεια δεν στέλνει μήνυμα.":"Confirm that you have already contacted the client. This action does not send a message."))return;
    if(mode==="demo"){
      setDemoRows(prev=>prev.map(r=>r.id===row.id&&r.status===row.status?{...r,contacted_at:new Date().toISOString(),contact_channel:channel}:r));
      setNotice(el?"Δοκιμαστική καταγραφή ενημέρωσης. Δεν στάλθηκε μήνυμα.":"Sample contact recorded. No message was sent.");return;
    }
    const epoch=generation.current;setBusy(true);setNotice("");
    try{
      const res=await fetch("/api/secretary/appointments/contact",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,status:row.status,channel})});
      if(epoch!==generation.current)return;
      if(res.status===409){setNotice(el?"Η κατάσταση άλλαξε. Ανανέωσε τη λίστα.":"The status changed. Refresh the list.");return;}
      if(!res.ok)throw Error();
      const p=await res.json();
      if(epoch!==generation.current)return;
      setRows(prev=>prev.map(r=>r.id===row.id&&r.status===row.status?{...r,contacted_at:p.contacted_at,contact_channel:p.contact_channel}:r));
      setNotice(el?"Καταγράφηκε η χειροκίνητη ενημέρωση. Δεν στάλθηκε αυτόματο μήνυμα.":"Manual contact recorded. No automatic message sent.");
    }catch{if(epoch===generation.current)setNotice(el?"Η καταγραφή ενημέρωσης δεν επιβεβαιώθηκε.":"Contact recording was not confirmed.");}
    finally{if(epoch===generation.current)setBusy(false);}
  }
  const actionLabels={requested:"",confirmed:el?"Επιβεβαίωση":"Confirm",declined:el?"Απόρριψη":"Decline",cancelled:el?"Ακύρωση":"Cancel",completed:el?"Ολοκλήρωση":"Complete"};
  return <section className="section page-section secretary-section">
    <div className="secretary-head"><div><span className="eyebrow">ENDIKON / {el?"ΓΡΑΜΜΑΤΕΙΑ":"SECRETARY"}</span><h1>{el?"Πίνακας γραμματείας":"Secretary dashboard"}</h1><p className="lead">{el?"Αιτήματα ραντεβού και πρόγραμμα συναντήσεων.":"Appointment requests and meeting schedule."}</p></div><Link className="button secondary" href={`/${lang}/appointments`}>{el?"Σελίδα ραντεβού":"Booking page"}</Link></div>
    <div className="booking-banner"><ShieldCheck size={18}/>{mode==="demo"?(el?"Εικονικά δεδομένα · Οι αλλαγές δεν αποθηκεύονται.":"Fictional records · Changes are not persisted."):(el?"Πραγματικά δεδομένα μόνο με εξουσιοδότηση γραμματείας.":"Real records only with secretary authorisation.")}</div>
    <div className="secretary-controls"><button type="button" className={mode==="demo"?"button":"button secondary"} onClick={()=>switchMode("demo")}>{el?"Δοκιμή":"Demo"}</button><button type="button" className={mode==="live"?"button":"button secondary"} onClick={()=>switchMode("live")}>{el?"Ασφαλής σύνδεση":"Secure access"}</button></div>
    <div className="secretary-tabs" aria-label={el?"Κατάσταση ραντεβού":"Appointment status"}>
      {appointmentStates.map(s=><button type="button" aria-pressed={status===s} className={status===s?"active":""} key={s} onClick={()=>changeFilter(s)}>{stateNames[lang][s]}{mode==="demo"&&<span>{demoRows.filter(r=>r.status===s).length}</span>}</button>)}
    </div>
    <div className="secretary-list">
      <div className="secretary-list-head"><h2>{stateNames[lang][status]}</h2>{mode==="live"&&<button className="button secondary" type="button" disabled={busy} onClick={()=>changeFilter(status,offset)}>{el?"Ανανέωση":"Refresh"}</button>}</div>
      {busy&&<p role="status">{el?"Φόρτωση…":"Loading…"}</p>}
      {!busy&&visible.length===0&&<p className="booking-muted">{el?"Δεν εμφανίζονται ραντεβού σε αυτή την κατάσταση.":"No appointments displayed for this status."}</p>}
      {visible.map(r=>{const Icon=modeIcons[r.mode];return <article className="secretary-row" key={r.id}>
        <div><h3>{r.name}</h3><span className="secretary-mode"><Icon size={16}/>{modeNames[lang][r.mode]}</span><p className="booking-muted">{r.email||""}{r.email&&r.phone?" · ":""}{r.phone||""}</p></div>
        <div className="secretary-date"><CalendarDays size={18}/>{r.date}<Clock3 size={18}/>{r.time}{r.duration_minutes&&<span className="booking-muted">{r.duration_minutes} {el?"λεπτά":"min"}</span>}</div>
        <div className="secretary-actions">{appointmentTransitions[r.status].map(to=><button className={to==="confirmed"?"button":"button secondary"} type="button" key={to} disabled={busy||(mode==="live"&&to==="confirmed"&&(r.date+"T"+r.time<=localDateTime(new Date()).date+"T"+localDateTime(new Date()).time))} onClick={()=>void change(r,to)}>{to==="confirmed"&&<CheckCircle2 size={16}/>} {actionLabels[to]}</button>)}</div>
        {isContactState(r.status)&&<div className="secretary-contact"><strong>{r.contacted_at?(el?"Ενημερώθηκε χειροκίνητα":"Manually contacted"):(el?"Εκκρεμεί ενημέρωση πελάτη":"Client contact pending")}</strong>{r.contacted_at?<p className="booking-muted">{r.contact_channel==="email"?"Email":(el?"Τηλέφωνο":"Phone")} · {new Intl.DateTimeFormat(el?"el-GR":"en-GB",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Athens"}).format(new Date(r.contacted_at))}</p>:<><p className="booking-muted">{el?"Καταχώρισε μόνο αφού επικοινωνήσεις με τον πελάτη.":"Record only after contacting the client."}</p><div className="secretary-actions">{r.email&&<button type="button" className="button secondary" disabled={busy} onClick={()=>void recordContact(r,"email")}>{el?"Ενημέρωσα με email":"Contacted by email"}</button>}{r.phone&&<button type="button" className="button secondary" disabled={busy} onClick={()=>void recordContact(r,"phone")}>{el?"Ενημέρωσα τηλεφωνικά":"Contacted by phone"}</button>}</div></>}</div>}
      </article>;})}
      {mode==="live"&&<div className="secretary-controls"><button className="button secondary" type="button" disabled={busy||offset===0} onClick={()=>changeFilter(status,Math.max(0,offset-25))}>{el?"Προηγούμενα":"Previous"}</button><button className="button secondary" type="button" disabled={busy||!more} onClick={()=>changeFilter(status,offset+25)}>{el?"Επόμενα":"Next"}</button></div>}
      {notice&&<p className="booking-result" role="status">{notice}</p>}
    </div>
    <p className="booking-muted">{el?"Η επιβεβαίωση καταγράφεται εσωτερικά. Email, WhatsApp, Messenger και σύνδεσμοι τηλεδιάσκεψης δεν αποστέλλονται αυτόματα ακόμη.":"Confirmation is recorded internally. Email, WhatsApp, Messenger and video call links are not sent automatically yet."}</p>
  </section>;
}
