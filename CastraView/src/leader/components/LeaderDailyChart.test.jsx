import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import LeaderDailyChart from './LeaderDailyChart'

const data = { currency: 'VND', channels: [{ channel: 'facebook' }], daily: [{ date: '2026-11-27', channel: 'facebook', spend: 100000, revenue: 350000, conversions: 3, cpa: 100000 / 3, roas: 3.5 }] }
const props = { data, from: '2026-11-21', to: '2026-11-27', period: '7', onPeriod: vi.fn() }
const view = p => <LanguageProvider><LeaderDailyChart {...props} {...p} /></LanguageProvider>
beforeEach(() => localStorage.setItem('castravision_language', 'en'))

it('keeps full axis labels inside the SVG and shows the unabridged daily value above a hovered or focused bar', () => {
  const { container } = render(view())
  const svg = screen.getByRole('img')
  const ticks = [...svg.querySelectorAll('[data-axis-tick]')]
  expect(ticks).toHaveLength(5)
  expect(Number(ticks[0].getAttribute('x'))).toBeGreaterThanOrEqual(85)
  const bar = screen.getByRole('graphics-symbol')
  fireEvent.mouseEnter(bar)
  expect(screen.getByRole('tooltip')).toHaveTextContent('33,333.333333333336')
  expect(screen.getByRole('tooltip')).toHaveTextContent('VND')
  expect(screen.getByRole('tooltip')).toHaveTextContent('2026-11-27')
  fireEvent.mouseLeave(bar)
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  fireEvent.focus(bar)
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
  expect(container.textContent).not.toMatch(/NaN|Infinity/)
})

it('replays the rising animation when the period changes and honours reduced motion', () => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }))
  const original = Element.prototype.animate
  Element.prototype.animate = animate
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
  try {
    const { rerender } = render(view())
    expect(animate).toHaveBeenCalled()
    animate.mockClear()
    rerender(view({ period: '14', from: '2026-11-14' }))
    expect(animate).toHaveBeenCalled()
    animate.mockClear()
    window.matchMedia.mockReturnValue({ matches: true })
    rerender(view({ period: '30', from: '2026-10-29' }))
    expect(animate).not.toHaveBeenCalled()
  } finally {
    Element.prototype.animate = original
    vi.unstubAllGlobals()
  }
})
