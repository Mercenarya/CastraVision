import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useSubmittedSearch } from './useSubmittedSearch'

it('keeps draft edits isolated and ignores IME Enter until composition finishes', () => {
  const onSubmit = vi.fn()
  const { result } = renderHook(() => useSubmittedSearch('initial', onSubmit))
  act(() => result.current.setSearchInput('  Nhóm nội dung  '))
  expect(result.current.search).toBe('initial')
  act(() => result.current.onSearchKeyDown({ key: 'Enter', nativeEvent: { isComposing: true } }))
  expect(onSubmit).not.toHaveBeenCalled()
  const preventDefault = vi.fn()
  act(() => result.current.onSearchKeyDown({ key: 'Enter', preventDefault }))
  expect(result.current.search).toBe('Nhóm nội dung')
  expect(preventDefault).toHaveBeenCalled()
  expect(onSubmit).toHaveBeenCalledWith('Nhóm nội dung', false)
})
