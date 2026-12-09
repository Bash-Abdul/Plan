import {usePlanner} from '../../shared/planner/context'
import {CheckCircle2,Sparkles} from 'lucide-react'
import {occurs} from '../../shared/planner/model'
import {Add,Card,Row,WeekStrip} from '../../shared/ui/planner-ui'
export function Rules(){
 const {data,day,edit}=usePlanner()
 return <><div className="pagehead"><h1>Rules</h1></div><WeekStrip/><div className="two"><Card title={<><Sparkles size={17}/> Personal commitments</>} action={<Add label="Add commitment" onClick={()=>edit({kind:'rule'})}/>}>{data.entries.filter(e=>e.kind==='rule').map(e=><Row key={e.id} entry={e} date={day} check={false} meta={e.details}/>)}</Card><Card title={<><CheckCircle2 size={17}/> Habits</>} action={<Add label="Add habit" onClick={()=>edit({kind:'habit'})}/>}>{data.entries.filter(e=>e.kind==='habit').map(e=><Row key={e.id} entry={e} date={day} check={occurs(e,day)} meta={occurs(e,day)?e.repeat:'Not scheduled'}/>)}</Card></div></>
}
