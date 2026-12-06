import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import WorkflowComposer from '@/leader/screens/WorkflowComposer'
import { workflow } from '@/services/leaderWorkflow'
import { policyRulesFor } from '@/utils/contentPolicy'

vi.mock('@/services/leaderWorkflow', () => ({ workflow: vi.fn() }))

it('maps database column names to the corresponding visible form field', () => {
  const error = {code:'CONTENT_POLICY_BLOCKED',details:{fieldErrors:{legal_entity:['PLATFORM_ABUSE_001'],description:['BRAND_BANNED_0']}}}
  expect(policyRulesFor(error,'legalEntity')).toEqual(['PLATFORM_ABUSE_001'])
  expect(policyRulesFor(error,'body')).toEqual(['BRAND_BANNED_0'])
  expect(policyRulesFor(error,'title')).toEqual([])
})

it.each(['vi','en'])('retains a blocked draft, shows field policy errors and accepts a corrected retry (%s)', async language => {
  localStorage.setItem('castravision_language',language)
  let blocked = true
  workflow.mockImplementation(async command => {
    if (command === 'campaigns') return {items:[{id:'local-campaign',name:'Local demo',currency:'VND'}],total:1}
    if (command === 'proposals') return {items:[],total:0}
    if (blocked) throw Object.assign(new Error('Content rejected'),{code:'CONTENT_POLICY_BLOCKED',details:{fieldErrors:{'payload.body':['PLATFORM_ABUSE_003']},ruleIds:['PLATFORM_ABUSE_003'],severity:'block',policyVersion:'1.0.0'}})
    return {id:'saved-local'}
  })
  const onCreated=vi.fn()
  const {container}=render(<LanguageProvider><WorkflowComposer kind="content" onCreated={onCreated}/></LanguageProvider>)
  await screen.findByRole('option',{name:'Local demo (VND)'})
  const form=container.querySelectorAll('form')[container.querySelectorAll('form').length-1]
  fireEvent.change(form.querySelector('select'),{target:{value:'local-campaign'}})
  const inputs=form.querySelectorAll('input,textarea')
  ;['Local proposal','Comfortable daily shoes','Eco shoes','fuck you','Learn more'].forEach((value,index)=>fireEvent.change(inputs[index],{target:{value}}))
  fireEvent.submit(form)
  expect(await screen.findByText('PLATFORM_ABUSE_003',{exact:false})).toBeInTheDocument()
  expect(inputs[3]).toHaveValue('fuck you')
  expect(inputs[3]).toHaveAttribute('aria-invalid','true')
  expect(onCreated).not.toHaveBeenCalled()
  blocked=false
  fireEvent.change(inputs[3],{target:{value:'Comfortable shoes for work.'}})
  fireEvent.submit(form)
  await vi.waitFor(()=>expect(onCreated).toHaveBeenCalledWith('saved-local'))
})
