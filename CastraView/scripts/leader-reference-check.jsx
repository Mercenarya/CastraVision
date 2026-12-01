// Development-only visual fixture. No Auth setup, production route or database writes.
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/App.css'
import { LanguageProvider } from '../src/contexts/LanguageContext'
import LeaderLayout from '../src/leader/LeaderLayout'
import LeaderOverviewReference from '../src/leader/components/LeaderOverviewReference'
import LeaderBudgetReference from '../src/leader/components/LeaderBudgetReference'

window.fetch = () => Promise.reject(new Error('VISUAL_FIXTURE_NETWORK_DISABLED'))
localStorage.setItem('castravision_language','en')
const channelNames = ['facebook','google','tiktok']
const dates = Array.from({length:7},(_,i)=>`2026-11-${21+i}`)
const daily = dates.flatMap((date,i)=>channelNames.map((channel,c)=>({date,channel,cpa:[[3.1,3.3,3.0],[3.2,3.15,4.6],[2.9,3.0,4.8],[3.2,2.8,4.9],[3.0,2.9,4.7],[3.1,3.0,4.8],[3.1,2.88,4.8]][i][c],roas:3+c})))
const campaigns = [{id:'fixture-campaign',name:'VISUAL FIXTURE — Campaign A',team_name:'Reference Team',currency:'USD',channels:['Meta','Google Ads','TikTok'],budget:125000,allocations:{Meta:45000,'Google Ads':40000,TikTok:40000},status:'draft',created_at:'2026-11-27'}]
const data = {currency:'USD',rowCount:21,spend:42500,revenue:176375,roas:4.15,cpa:3.15,campaignCount:6,pendingCount:4,daily,channels:channelNames.map((channel,i)=>({channel,spend:[21400,12600,8500][i],revenue:[80000,65000,31375][i],roas:[3.8,4.9,3.7][i],cpa:[3.1,2.88,4.8][i]}))}
const tasks = {loading:false,error:'',reload:()=>{},data:{summary:{total:48,completed:42,active:5,overdue:1},tasks:{items:Array.from({length:4},(_,i)=>({id:String(i),assignee_id:String(i),assignee_name:['Fixture One','Fixture Two','Fixture Three','Fixture Four'][i],team_name:'Reference Team'}))}}}
const text = (_,en)=>en
function renderReviews() { return <section className="overflow-hidden rounded-[14px] border border-border bg-card"><div className="border-b border-border px-5 py-[18px]"><h2 className="text-base font-bold">Pending Content Reviews</h2><p className="mt-1 text-xs text-muted-foreground">Visual fixture rows; not real proposals.</p></div><table className="w-full text-left text-[11px]"><thead className="bg-muted/40 text-[9px] uppercase text-muted-foreground"><tr>{['Content Title','Submitted By','Channel','Submission Date','Actions'].map(h=><th className="px-3 py-3" key={h}>{h}</th>)}</tr></thead><tbody>{[1,2,3,4].map(n=><tr className="border-t border-border" key={n}><td className="px-3 py-4 font-semibold">Fixture deliverable {n}<p className="mt-1 text-[10px] font-normal text-muted-foreground">Visual layout check</p></td><td className="px-3">Fixture Author</td><td className="px-3 text-info">Meta Video</td><td className="px-3">27/11/2026</td><td className="px-3"><span className="rounded border border-primary/30 px-2 py-1 text-primary">Review</span></td></tr>)}</tbody></table></section> }
export function App() {
  const [page,setPage]=useState(new URLSearchParams(location.search).get('page') || 'overview')
  const [period,choosePeriod]=useState('7')
  const overview=page==='overview'
  const shared={data,campaigns:{data:{items:campaigns,total:1}},tasks,context:{workspace:{name:'Visual Fixture Workspace'},teams:[{name:'Reference Team'}]},text,locale:'en-US',from:dates[0],to:dates[6],period,choosePeriod,filters:<p className="text-xs">Isolated visual fixture — filters are tested separately.</p>,refresh:()=>{},loading:false,exporter:{busy:false},exportRows:()=>{},setPage}
  return <><div style={{height:68}} className="flex items-center justify-between border-b border-border bg-background px-5 text-[11px]"><strong className="text-info">VISUAL CHECK · FIXTURE DATA · NETWORK DISABLED</strong><div className="flex gap-3"><button onClick={()=>setPage('overview')}>Overview</button><button onClick={()=>setPage('performance')}>Performance & Insights</button></div></div><LeaderLayout user={{full_name:'Visual Fixture'}} profile={{business_name:'Visual Fixture Workspace'}} page={page} setPage={setPage} notificationCount={0} approvalCount={4}><div className={`min-w-0 bg-surface text-foreground [--background:var(--surface)] ${overview?'[--muted:var(--leader-overview-border)] [--card:var(--leader-overview-card)] [--border:var(--leader-overview-border)] [--muted-foreground:var(--leader-overview-muted)] [--primary:var(--primary-container)] [--primary-foreground:var(--on-primary-container)]':'[--muted:var(--surface-container-high)] [--card:var(--surface-container)] [--border:var(--outline-variant)] [--foreground:var(--on-surface)] [--muted-foreground:var(--on-surface-variant)] [--primary:var(--primary-container)] [--primary-foreground:var(--on-primary-container)] [--info:var(--secondary-fixed-dim)]'}`}>{overview?<LeaderOverviewReference {...shared} reviews={renderReviews()} />:<LeaderBudgetReference {...shared} selected={campaigns[0]} />}</div></LeaderLayout></>
}
createRoot(document.getElementById('root')).render(<LanguageProvider><App /></LanguageProvider>)
