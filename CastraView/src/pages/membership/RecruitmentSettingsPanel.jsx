import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useLanguage } from '@/hooks/useLanguage'

export default function RecruitmentSettingsPanel({ settings, service, onSaved }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const [accepting, setAccepting] = useState(settings?.acceptingJoinRequests ?? false)
  const [description, setDescription] = useState(settings?.publicDescription || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await service.saveRecruitmentSettings({ acceptingJoinRequests: accepting, publicDescription: description })
      await onSaved(
        isVi
          ? 'Thiết lập tuyển dụng đã được lưu thành công.'
          : 'Recruitment settings saved successfully.'
      )
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="grid gap-3 rounded-xl border border-[#2b3245] bg-[#171b26] p-5 text-[#dfe2f1]" onSubmit={save}>
      <h3 className="font-semibold text-white">
        {isVi ? 'Tuyển dụng & Khám phá Không gian làm việc' : 'Workspace Recruitment & Discovery'}
      </h3>
      <label className="flex items-center gap-3 text-xs font-medium text-white cursor-pointer">
        <input
          type="checkbox"
          checked={accepting}
          onChange={e => setAccepting(e.target.checked)}
          disabled={busy}
          className="rounded border-[#2b3245] bg-[#121622] text-indigo-600 focus:ring-0"
        />
        {isVi
          ? 'Cho phép thành viên tiềm năng khám phá không gian làm việc này và gửi yêu cầu gia nhập'
          : 'Allow prospective members to discover this workspace and submit join requests'}
      </label>
      <p className="text-[11px] text-[#9aa2be]">
        {isVi
          ? 'Chỉ có tên công ty và phần mô tả công khai bên dưới được hiển thị cho ứng viên tiềm năng. Danh sách thành viên và dữ liệu chiến dịch được bảo mật tuyệt đối.'
          : 'Only company name and the public description below are visible to prospective applicants. Member rosters and campaign datasets remain strictly confidential.'}
      </p>
      <label className="grid gap-1.5 text-xs text-[#9aa2be]">
        {isVi ? 'Mô tả Không gian làm việc Công khai' : 'Public Workspace Description'}
        <Textarea
          maxLength={300}
          value={description}
          onChange={e => setDescription(e.target.value)}
          disabled={busy}
          placeholder={
            isVi
              ? 'Mô tả ngắn gọn hiển thị cho các thành viên tiềm năng…'
              : 'Brief description visible to prospective team members...'
          }
          className="border-[#2b3245] bg-[#121622] text-white placeholder-[#68708c] focus:border-indigo-500"
        />
      </label>
      {error && <p role="alert" className="text-xs text-rose-400 font-medium">{error}</p>}
      <Button
        type="submit"
        disabled={busy}
        className="justify-self-start bg-emerald-600 text-white hover:bg-emerald-500 shadow-sm text-xs"
      >
        {busy ? (isVi ? 'Đang lưu…' : 'Saving…') : (isVi ? 'Lưu Thiết lập' : 'Save Settings')}
      </Button>
    </form>
  )
}
