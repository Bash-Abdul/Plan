import {usePlanner} from '../../shared/planner/context'
import {useState} from 'react'
import {asDate,dateKey,fmt,occurs,pounds,shift,short,today,week,checked} from '../../shared/planner/model'
import {Add,Card,DateBar,Empty,Row,Segment} from '../../shared/ui/planner-ui'
export function Money(){
 const {data,day,setDay,setData,edit}=usePlanner()
 const [view,setView]=useState<'Month'|'Week'>('Month')
 const month=asDate(day),days=view==='Week'?week(day):Array.from({length:new Date(month.getFullYear(),month.getMonth()+1,0).getDate()},(_,i)=>day.slice(0,8)+String(i+1).padStart(2,'0'))
 const entries=data.entries.flatMap(e=>['income','expense','bill'].includes(e.kind)?days.filter(d=>occurs(e,d)).map(d=>({e,d})):[])
 const sum=(kind:string)=>entries.filter(({e,d})=>e.kind===kind&&(kind!=='bill'||checked(e,d))).reduce((n,{e})=>n+(e.amount??0),0)
 const spent=sum('expense')+sum('bill'), earned=sum('income'), budget=view==='Month'?data.budget:data.budget*7/new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
 const breakdown=Object.entries(entries.filter(({e,d})=>e.kind==='expense'||e.kind==='bill'&&checked(e,d)).reduce<Record<string,number>>((all,{e})=>({...all,[e.category||'Other']:(all[e.category||'Other']??0)+(e.amount??0)}),{}))
 const colors=['sage','blue','blush','amber']
 function navigate(n:number){setDay(view==='Week'?shift(day,n*7):dateKey(new Date(month.getFullYear(),month.getMonth()+n,1)))}
 return <><div className="pagehead"><h1>Money</h1><Segment values={['Month','Week']} value={view} onChange={setView}/></div><DateBar label={view==='Month'?fmt(day,{month:'long',year:'numeric'}):short(days[0])+' – '+short(days[6])} previous={()=>navigate(-1)} next={()=>navigate(1)} reset={()=>setDay(today)}/><Card className="fitness-hero"><div><small>Remaining budget</small><div className="hero-score">{pounds(budget-spent)}</div><p className="meta">Income {pounds(earned)} · Spent {pounds(spent)}</p></div><div><label>Monthly budget (£) <input className="number-small wide" type="number" min="0" value={data.budget} onChange={ev=>{const v=ev.target.valueAsNumber;if(v>=0)setData(p=>({...p,budget:v}))}}/></label><div className="money-bar" aria-label="Spending breakdown">{breakdown.map(([c,n],i)=><span key={c} style={{flex:n,background:'var(--'+colors[i%4]+')'}}/>)}</div><div className="money-legend">{breakdown.map(([c,n],i)=><span key={c}><i className="dot" style={{background:'var(--'+colors[i%4]+')'}}/>{c} {pounds(n)}</span>)}</div></div></Card><div className="three section-gap">{(['expense','bill','income'] as const).map((kind,i)=><Card key={kind} title={['Spending','Bills & subscriptions','Income'][i]} action={<Add label={['Add expense','Add bill','Add income'][i]} onClick={()=>edit({kind})}/>}>{entries.filter(({e})=>e.kind===kind).map(({e,d})=><Row key={e.id+d} entry={e} date={d} check={kind==='bill'} meta={pounds(e.amount??0)+' · '+short(d)}/>)}{!entries.some(({e})=>e.kind===kind)&&<Empty>No entries in this period.</Empty>}</Card>)}</div></>
}
