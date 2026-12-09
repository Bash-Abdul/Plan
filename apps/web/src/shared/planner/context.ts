import {createContext,useContext} from 'react'
import type {Dispatch,SetStateAction} from 'react'
import type {Data,Entry,Kind} from './model'
export const tabs=['Today','Tasks','Calendar','Groceries','Self-care','Fitness','Notebook','Money','Rules'] as const
export type Tab=typeof tabs[number]
export type Edit={kind:Kind;entry?:Entry;date?:string;parent?:string;title?:string;category?:string}
export const Context=createContext<{
 data:Data;setData:Dispatch<SetStateAction<Data>>;day:string;setDay:(d:string)=>void;go:(t:Tab)=>void;
 edit:(e:Edit)=>void;save:(e:Entry)=>void;toggle:(e:Entry,d:string,index?:number)=>void;remove:(id:string)=>void
} | null>(null)
export const usePlanner=()=>{
 const planner=useContext(Context)
 if(!planner)throw new Error('usePlanner requires the planner provider')
 return planner
}
