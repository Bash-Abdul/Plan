import {usePlanner} from '../../shared/planner/context'
import {useState} from 'react'
import {Droplet,CalendarDays} from 'lucide-react'
import {asDate,fmt,occurs,percent,shift,short,tally,today} from '../../shared/planner/model'
import dayfoldMascot from '../../assets/dayfold-mascot.png'
import {Add,Bar,Card,Empty,Row,Segment,WeekStrip} from '../../shared/ui/planner-ui'
import {schedule,colors,ScheduledRow} from '../calendar/schedule'
export function Today(){
 const {data,day,go,edit,setData}=usePlanner()
 const [view,setView]=useState<'Schedule'|'Tasks'>('Schedule')
 const active=data.entries.filter(e=>occurs(e,day))
 const groups=[
  {title:'Tasks',kind:'task',color:'amber'},
  {title:'Fitness',kind:'workout',color:'sage'},
  {title:'Self-care',kind:'routine',color:'blush'},
 ] as const
 const logs=data.logs[day]??{}
 const setLog=(key:string,value:string|number)=>setData(prev=>({...prev,logs:{...prev.logs,[day]:{...prev.logs[day],[key]:value}}}))
 const water=Number(logs.water??0)
 const tasks=active.filter(e=>e.kind==='task')
 const habits=active.filter(e=>e.kind==='habit')
 const trackers=active.filter(e=>e.kind==='tracker')
 const reminders=active.filter(e=>e.kind==='reminder')
 const stats=groups.map(g=>({...g,count:tally(active.filter(e=>e.kind===g.kind),day)}))
 const [wellDone,wellTotal]=tally([...habits,...trackers],day)
 const total=stats.reduce(([a,b],s)=>[a+s.count[0],b+s.count[1]],[wellDone+Number(water>=8)+Number(!!logs.mood)+Number(!!logs.energy),wellTotal+3])
 const progress=percent(total)
 const agenda=schedule(data.entries,day)
 const upcoming=Array.from({length:7},(_,i)=>shift(day,i+1)).flatMap(d=>schedule(data.entries,d).filter(e=>['event','workout','bill'].includes(e.kind)).map(e=>({e,d}))).slice(0,4)
 return <div className="today-page">
 <div className="day-masthead">
  <div className="date-stamp" aria-hidden="true"><span>{fmt(day,{month:'short'})}</span><strong>{asDate(day).getDate()}</strong></div>
  <div className="masthead-title">
   <p><time dateTime={day}>{fmt(day,{day:'numeric',month:'long',year:'numeric'})}</time></p>
   <h1>{fmt(day,{weekday:'long'})}</h1>
   <button className="pill primary add-to-day" onClick={()=>edit({kind:'task'})}>+ Add task</button>
  </div>
  <img className="masthead-mascot" src={dayfoldMascot} alt="" width="144" height="144"/>
 </div>
 <WeekStrip/>
 <div className="day-spread">
 <div className="stack day-main">
  <Card className="agenda-card" title="Your day" action={<Segment values={['Schedule','Tasks']} value={view} onChange={setView}/>}>
   {view==='Schedule'?<>
    <div className="agenda-key"><button className="pill" onClick={()=>edit({kind:'event',date:day})}>+ Add event</button></div>
    {agenda.length?agenda.map(e=><ScheduledRow key={e.id} entry={e} date={day}/>):<Empty>Your schedule is open.</Empty>}
   </>:tasks.length?tasks.map(e=><Row key={e.id} entry={e} date={day} meta={e.category}/>):<Empty>Nothing on the task list today.</Empty>}
  </Card>
  <div className="day-extras">
  <Card title="Coming up" action={<button className="pill" onClick={()=>go('Calendar')}><CalendarDays size={13}/> Calendar</button>}>{upcoming.length?upcoming.map(({e,d})=><button className="upcoming" key={e.id+d} onClick={()=>{edit({kind:e.kind,entry:e})}}><i className="dot" style={{background:'var(--'+colors[e.kind]+')'}}/><span>{e.title}</span><small>{short(d)}</small></button>):<Empty>Nothing in the next seven days.</Empty>}</Card>
 <Card title="Reminders" action={<Add label="Add reminder" onClick={()=>edit({kind:'reminder'})}/>}>{reminders.length?reminders.map(e=><Row key={e.id} entry={e} date={day}/>):<Empty>No reminders today.</Empty>}</Card>
 <Card title="Habits" action={<Add label="Add habit" onClick={()=>edit({kind:'habit'})}/>}>{habits.length?habits.map(e=><Row key={e.id} entry={e} date={day}/>):<Empty>No habits today.</Empty>}</Card>
  </div>
 </div>
 <div className="stack day-side">
  <Card title="Daily progress" className="day-progress">
   <p className="progress-header"><strong>{progress}%</strong><span>{total[0]} of {total[1]} activities complete</span></p>
   <Bar value={progress}/>
   <div className="progress-links">{stats.map(({title,count})=><button key={title} onClick={()=>go(title)}><span>{title}</span><b>{count.join('/')}</b></button>)}</div>
  </Card>
  <Card title="Daily check-in" action={<Add label="Add custom tracker" onClick={()=>edit({kind:'tracker'})}/>}>
 {trackers.map(e=><Row key={e.id} entry={e} date={day}/>)}
 <div className="tracking"><div className="track-title">Water <span>{water} of 8 glasses</span></div><div className="water">{Array.from({length:8},(_,i)=><button key={i} aria-pressed={i<water} aria-label={'Log '+(i+1)+(i===0?' glass':' glasses')+' of water'} onClick={()=>setLog('water',water===i+1?i:i+1)}><Droplet size={19} fill={i<water?'currentColor':'none'}/></button>)}</div></div>
 <div className="tracking"><div className="track-title">Mood</div><div className="track-options">{['Low','Meh','Okay','Good','Bright'].map(m=><button key={m} className={logs.mood===m?'active':''} aria-pressed={logs.mood===m} onClick={()=>setLog('mood',m)}>{m}</button>)}</div></div>
 <div className="tracking"><div className="track-title">Energy <span>{logs.energy?logs.energy+' of 5':''}</span></div><div className="track-options">{[1,2,3,4,5].map(n=><button key={n} className={logs.energy===n?'active':''} aria-label={'Energy '+n+' of 5'} aria-pressed={logs.energy===n} onClick={()=>setLog('energy',n)}>{n}</button>)}</div></div>
  </Card>
 </div>
 </div>
 </div>
}
