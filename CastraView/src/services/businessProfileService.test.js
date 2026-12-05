import { expect, it, vi } from 'vitest'
import { saveBusinessProfile } from './businessProfileService'
import { requireSupabase } from '@/lib/supabase'

vi.mock('@/lib/supabase',()=>({requireSupabase:vi.fn()}))
it('saves name and business text through one atomic authenticated RPC and retains policy metadata',async()=>{
  const rpc=vi.fn().mockResolvedValue({error:{message:'CONTENT_POLICY_BLOCKED',details:JSON.stringify({fieldErrors:{target_customer:['PLATFORM_ABUSE_001']},ruleIds:['PLATFORM_ABUSE_001'],severity:'block',policyVersion:'1.0.0'})}})
  requireSupabase.mockReturnValue({rpc})
  const draft={business_name:'Safe new name',industry:'Retail',business_size:'Small',target_customers:'đồ ngu',monthly_budget:100,currency:'VND',preferred_channels:['Meta']}
  await expect(saveBusinessProfile('11111111-1111-4111-8111-111111111111',draft,true)).rejects.toMatchObject({code:'CONTENT_POLICY_BLOCKED',details:{fieldErrors:{target_customer:['PLATFORM_ABUSE_001']}}})
  expect(rpc).toHaveBeenCalledOnce()
  expect(rpc.mock.calls[0][0]).toBe('save_business_profile')
})
