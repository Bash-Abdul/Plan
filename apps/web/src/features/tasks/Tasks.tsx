import {usePlanner} from '../../shared/planner/context'
import {useState} from 'react'
import {checked,fmt,shift,short,week} from '../../shared/planner/model'
import {Add,Card,Empty,Row,Segment,WeekStrip} from '../../shared/ui/planner-ui'
import {timeText} from '../calendar/schedule'
export function Tasks(){
 const {data,day,edit,save,setData}=usePlanner()
 const [view,setView]=useState<'Day'|'Week'>('Day'),[filter,setFilter]=useState('')
 const tasks=data.entries.filter(e=>e.kind==='task'), old=tasks.filter(e=>e.date<day&&!checked(e,e.date)), next=tasks.filter(e=>e.date>day&&e.date<=shift(day,7))
 const days=view==='Day'?[day]:week(day)
 return <><div className="pagehead"><h1>Tasks</h1><Segment values={['Day','Week']} value={view} onChange={setView}/><button className="primary pill" onClick={()=>edit({kind:'task'})}>+ Add task</button></div><WeekStrip/><div className="split"><Card title={view==='Day'?'Daily agenda':'Weekly agenda'} action={<select aria-label="Filter tasks by category" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All categories</option>{data.categories.task.map(c=><option key={c}>{c}</option>)}</select>}>{days.map(d=>{
 const list=tasks.filter(e=>e.date===d&&(!filter||e.category===filter)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
 return <section key={d} className="day-group">{view==='Week'&&<h3>{fmt(d,{weekday:'long',day:'numeric',month:'short'})}</h3>}{list.length?list.map(e=><Row key={e.id} entry={e} date={d} meta={<>{e.time&&timeText(e.time)+' · '}{e.category} {e.priority&&e.priority!=='None'&&<em className={'priority '+e.priority.toLowerCase()}>{e.priority}</em>}</>}/>):<Empty>No tasks planned.</Empty>}</section>
 })}</Card><div className="stack"><Card title="Carried over" action={old.length>0&&<button className="pill" onClick={()=>setData(p=>({...p,entries:p.entries.map(e=>old.some(o=>o.id===e.id)?{...e,date:day}:e)}))}>Move all</button>}>{old.length?old.map(e=><div className="row" key={e.id}><span className="row-title">{e.title}<small>{short(e.date)}</small></span><button className="pill" onClick={()=>save({...e,date:day})}>Move here</button></div>):<Empty>No unfinished tasks to carry over.</Empty>}</Card><Card title="Next 7 days">{next.length?next.map(e=><Row key={e.id} entry={e} date={e.date} check={false} meta={short(e.date)}/>):<Empty>No upcoming tasks.</Empty>}</Card></div></div></>
}
