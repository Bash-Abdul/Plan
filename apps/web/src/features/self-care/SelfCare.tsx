import {usePlanner} from '../../shared/planner/context'
import {useState} from 'react'
import {fmt,occurs,short,tally} from '../../shared/planner/model'
import {Add,Card,Empty,Row,Segment,WeekStrip} from '../../shared/ui/planner-ui'
export function SelfCare(){
 const {data,day,edit}=usePlanner()
 const [view,setView]=useState<'Routines'|'Products'>('Routines'),[all,setAll]=useState(false)
 const routines=data.entries.filter(e=>e.kind==='routine'&&(all||occurs(e,day)))
 return <><div className="pagehead"><h1>Self-care</h1><Segment values={['Routines','Products']} value={view} onChange={setView}/><button className="primary pill" onClick={()=>edit({kind:view==='Routines'?'routine':'product'})}>+ Add {view==='Routines'?'routine':'product'}</button></div>{view==='Routines'?<><WeekStrip/><div className="section-toolbar"><h2>{fmt(day,{weekday:'long',day:'numeric',month:'short'})}</h2><button className="pill" aria-pressed={all} onClick={()=>setAll(!all)}>{all?'Scheduled routines':'All routines'}</button></div><div className="three">{routines.map(e=><Card key={e.id} title={e.title} action={<button className="pill" aria-label={'Edit '+e.title} onClick={()=>edit({kind:'routine',entry:e})}>Edit</button>}><div className="routine-meta"><span>{e.category}</span><span>{occurs(e,day)?tally([e],day).join('/')+' steps':'Not scheduled'}</span></div>{e.steps?.map((s,i)=><Row key={i} entry={e} date={day} index={i} label={s} check={occurs(e,day)} editable={false}/>)}</Card>)}</div>{!routines.length&&<Card><Empty>No routines for this day.</Empty></Card>}</>:<Card title="Product inventory">{data.entries.filter(e=>e.kind==='product').map(e=><Row key={e.id} entry={e} date={day} check={false} meta={e.amount+' in stock'}/>)}</Card>}</>
}
