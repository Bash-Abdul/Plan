import {usePlanner} from '../../shared/planner/context'
import {useState} from 'react'
import {asDate,dateKey,fmt,shift,short,today,week} from '../../shared/planner/model'
import {Add,Card,DateBar,Empty,Segment} from '../../shared/ui/planner-ui'
import {schedule,colors,ScheduledRow} from './schedule'
export function Calendar(){
 const {data,day,setDay,edit}=usePlanner()
 const [view,setView]=useState<'Month'|'Week'|'Day'>('Month')
 const date=asDate(day),first=dateKey(new Date(date.getFullYear(),date.getMonth(),1)), last=new Date(date.getFullYear(),date.getMonth()+1,0).getDate()
 const start=week(first)[0],length=Math.ceil(((asDate(first).getDay()+6)%7+last)/7)*7
 const days=view==='Month'?Array.from({length},(_,i)=>shift(start,i)):view==='Week'?week(day):[day]
 const navigate=(n:number)=>setDay(view==='Month'?dateKey(new Date(date.getFullYear(),date.getMonth()+n,1)):shift(day,n*(view==='Week'?7:1)))
 return <><div className="pagehead"><h1>Calendar</h1><Segment values={['Month','Week','Day']} value={view} onChange={setView}/><button className="primary pill" onClick={()=>edit({kind:'event'})}>+ Add event</button></div><DateBar label={view==='Month'?fmt(day,{month:'long',year:'numeric'}):view==='Week'?short(days[0])+' – '+short(days[6]):fmt(day,{weekday:'long',day:'numeric',month:'long'})} previous={()=>navigate(-1)} next={()=>navigate(1)} reset={()=>setDay(today)}/><Card className="calendar-card">{view==='Day'?<>{schedule(data.entries,day).map(e=><ScheduledRow key={e.id} entry={e} date={day}/>)}{!schedule(data.entries,day).length&&<Empty>No scheduled activities.</Empty>}</>:<div className="calendar-scroll"><div className="calendar-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(t=><div className="weekday" key={t}>{t}</div>)}{days.map(d=><div key={d} className={'calendar-cell '+(view==='Month'&&d.slice(0,7)!==day.slice(0,7)?'outside':'')}><div className="cell-head"><button aria-label={'View '+short(d)} className={d===day?'active':''} onClick={()=>{setDay(d);setView('Day')}}>{asDate(d).getDate()}</button><button aria-label={'Add event on '+short(d)} onClick={()=>edit({kind:'event',date:d})}>+</button></div>{(() => {
 const entries=schedule(data.entries,d).sort((a,b)=>Number(b.kind==='event')-Number(a.kind==='event')||Number(a.kind==='routine')-Number(b.kind==='routine'))
 const visible=view==='Month'?entries.slice(0,3):entries
 return <>{visible.map(e=><button key={e.id} className={'event-chip '+colors[e.kind]} title={e.title} onClick={()=>edit({kind:e.kind,entry:e})}>{e.title}</button>)}{visible.length<entries.length&&<button className="more-events" aria-label={'View all '+entries.length+' activities on '+short(d)} onClick={()=>{setDay(d);setView('Day')}}>+{entries.length-visible.length} more</button>}</>
 })()}</div>)}</div></div>}</Card></>
}
