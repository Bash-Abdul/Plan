import {useState} from 'react'
import {make} from '../../shared/planner/model'
import type {Entry,Kind} from '../../shared/planner/model'
import {Modal,Segment} from '../../shared/ui/planner-ui'
import {usePlanner} from '../../shared/planner/context'
import type {Edit} from '../../shared/planner/context'
const labels:Record<Kind,string>={task:'task',event:'event',workout:'workout',routine:'routine',habit:'habit',reminder:'reminder',tracker:'tracker',list:'shopping list',item:'item',meal:'meal',savedMeal:'saved meal',product:'product',income:'income',expense:'expense',bill:'bill or subscription',rule:'commitment',notebook:'notebook',note:'page',health:'health entry'}
export function Editor({config,close}:{config:Edit;close:()=>void}){
 const {data,day,save,remove,setData}=usePlanner(), {kind,entry}=config
 const [days,setDays]=useState(entry?.days??[1,2,3,4,5,6,0])
 const [priority,setPriority]=useState(entry?.priority??'Medium')
 const [confirm,setConfirm]=useState(false)
 const scheduled=['task','event','workout','routine','habit','reminder','tracker','meal','income','expense','bill','health'].includes(kind)
 const timed=['task','event','workout','routine','reminder'].includes(kind)
 const repeat=['event','habit','tracker','bill','reminder'].includes(kind)
 const money=['income','expense','bill'].includes(kind)
 const catKey=money?'money':kind==='product'?'routine':kind
 const categories=data.categories[catKey]??(['meal','savedMeal'].includes(kind)?['Breakfast','Lunch','Dinner','Snack']:kind==='health'?['Weight (kg)','Calories (kcal)','Protein (g)']:[])
 const hasCategory=categories.length>0
 return <Modal title={(entry?'Edit ':'Add ')+labels[kind]} onClose={close}><form className="form" onSubmit={ev=>{
 ev.preventDefault()
 const fd=new FormData(ev.currentTarget), val=(key:string)=>String(fd.get(key)??'').trim()
 if(!val('title')||kind==='routine'&&!val('steps'))return
 const date=val('date')||entry?.date||config.date||day
 const category=val('category')
 const checks=entry?.checks&&kind==='routine'?Object.fromEntries(Object.entries(entry.checks).flatMap(([key,value])=>{
  const [completionDate,index]=key.split(':')
  const step=entry.steps?.[Number(index)]
  const next=val('steps').split('\n').map(line=>line.trim()).filter(Boolean).indexOf(step??'')
  return next<0?[]:[[completionDate+':'+next,value]]
 })):entry?.checks&&entry.date!==date&&(!entry.repeat||entry.repeat==='Never')?Object.fromEntries(Object.entries(entry.checks).map(([k,v])=>[k.replace(entry.date,date),v])):entry?.checks
 const next:Entry={...entry??make(kind,val('title'),date),title:val('title'),date,category,time:val('time'),repeat:val('repeat'),priority,details:kind==='note'?entry?.details:val('details'),amount:val('amount')?Number(val('amount')):undefined,parent:entry?.parent??config.parent,checks,days:kind==='routine'?days:undefined,steps:kind==='routine'?val('steps').split('\n').map(s=>s.trim()).filter(Boolean):undefined}
 if(category&&!categories.includes(category))setData(prev=>({...prev,categories:{...prev.categories,[catKey]:[...new Set([...(prev.categories[catKey]??categories),category])]}}))
 save(next);close()
 }}>
 <label>{kind==='health'?'Entry name':'Name'}<input name="title" autoFocus required defaultValue={entry?.title??config.title} placeholder={'Enter '+labels[kind]+' name'} maxLength={120}/></label>
 {(scheduled||timed)&&<div className="fields">{scheduled&&<label>{kind==='routine'?'Starts on':'Date'}<input name="date" type="date" required defaultValue={entry?.date??config.date??day}/></label>}{timed&&<label>Time <small>optional</small><input name="time" type="time" defaultValue={entry?.time}/></label>}</div>}
 {hasCategory&&<label>{kind==='workout'?'Activity type':'Category'}<input name="category" list="category-options" defaultValue={entry?.category??config.category} placeholder="Choose or type a category"/><datalist id="category-options">{categories.map(c=><option key={c} value={c}/>)}</datalist></label>}
 {kind==='task'&&<div><label className="field-label">Priority</label><Segment values={['High','Medium','Low','None']} value={priority} onChange={setPriority}/></div>}
 {repeat&&<label>Repeat<select name="repeat" defaultValue={entry?.repeat??(['habit','tracker'].includes(kind)?'Daily':kind==='bill'?'Monthly':'Never')}>{['Never','Daily','Weekly','Monthly'].map(r=><option key={r}>{r}</option>)}</select></label>}
 {(money||['workout','product','health'].includes(kind))&&<label>{money?'Amount (£)':kind==='workout'?'Duration (minutes)':kind==='product'?'Units in stock':'Value'}<input name="amount" type="number" min="0" step={money||kind==='health'?'0.01':'1'} required defaultValue={entry?.amount??(kind==='product'?1:undefined)}/></label>}
 {kind==='routine'&&<><fieldset><legend>Repeat on</legend><div className="day-picks">{[1,2,3,4,5,6,0].map((d,i)=><button key={d} type="button" aria-pressed={days.includes(d)} className={'pill '+(days.includes(d)?'active':'')} onClick={()=>setDays(days.includes(d)?days.filter(x=>x!==d):[...days,d])}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</button>)}</div><small>Clear all days for a one-off routine.</small></fieldset><label>Steps <small>one per line</small><textarea name="steps" required rows={4} defaultValue={entry?.steps?.join('\n')}/></label></>}
 {kind==='item'?<label>Quantity<input name="details" defaultValue={entry?.details} placeholder="e.g. 2 cartons"/></label>:['workout','event','rule','product','reminder','health'].includes(kind)&&<label>Notes<textarea name="details" rows={3} defaultValue={entry?.details}/></label>}
 <div className="form-actions">{entry&&<button type="button" className="danger pill" onClick={()=>{if(confirm){remove(entry.id);close()}else setConfirm(true)}}>{confirm?'Confirm deletion':'Delete'}</button>}<button className="primary pill" type="submit">{entry?'Save changes':'Add '+labels[kind]}</button></div>
 </form></Modal>
}
