import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import LeaderApprovalQueue from './screens/LeaderApprovalQueue'
import LeaderProposalReview from './components/LeaderProposalReview'
import WorkflowNotifications from './screens/WorkflowNotifications'
import { useWorkflowQuery } from '../hooks/useLeaderWorkflow'

export default function WorkflowInbox({ mine = false, mode = 'proposals', initialId = null, onSelectTask }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const [id, setId] = useState(initialId)
  const [revision, setRevision] = useState(0)
  const [tab, setTab] = useState(mode)
  const context = useWorkflowQuery('context')

  if (context.loading) {
    return (
      <div role="status" className="flex h-64 items-center justify-center">
        <div aria-hidden="true" className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="sr-only">{isVi ? 'Đang tải hàng đợi phê duyệt…' : 'Loading approval queue…'}</span>
      </div>
    )
  }

  if (context.error) {
    return (
      <div className="p-6">
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
          <p className="font-semibold">{context.error}</p>
          <Button
            variant="outline"
            className="mt-3 border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            onClick={context.reload}
          >
            {isVi ? 'Thử lại' : 'Retry'}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-full">
      {id ? (
        <LeaderProposalReview
          key={id}
          id={id}
          context={context.data || { role: 'admin', actor: {} }}
          onBack={() => setId(null)}
          onChanged={() => setRevision(n => n + 1)}
        />
      ) : tab === 'notifications' ? (
        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-white">
              {isVi ? 'Thông báo Đề xuất' : 'Notifications'}
            </h1>
            <Button
              variant="outline"
              className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
              onClick={() => setTab('proposals')}
            >
              {isVi ? '← Quay lại Đề xuất' : '← Back to Proposals'}
            </Button>
          </div>
          <WorkflowNotifications
            revision={revision}
            onChanged={() => setRevision(n => n + 1)}
            onSelect={setId}
            onSelectTask={onSelectTask}
          />
        </div>
      ) : (
        <LeaderApprovalQueue
          mine={mine || context.data?.role === 'member'}
          canExport={context.data?.role !== 'member'}
          revision={revision}
          onSelect={setId}
          tab={tab}
          onSwitchTab={setTab}
        />
      )}
    </div>
  )
}

