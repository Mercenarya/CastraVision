import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import RoleManagementScreen from './RoleManagementScreen'

it('uses authoritative counts, preserves real zero and does not fall back to demo counts', () => {
  const view = render(<RoleManagementScreen roleCounts={{ admins: 1, leaders: 2, employees: 0 }} />)
  expect(screen.getByText('1 Members')).toBeInTheDocument()
  expect(screen.getByText('2 Members')).toBeInTheDocument()
  expect(screen.getByText('0 Members')).toBeInTheDocument()
  expect(screen.queryByText('7 Members')).not.toBeInTheDocument()
  view.rerender(<RoleManagementScreen countsPending />)
  expect(screen.getAllByText('— Members')).toHaveLength(3)
})
