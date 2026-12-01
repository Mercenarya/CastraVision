import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import UserAvatar from './UserAvatar'

it('renders a persisted HTTPS photo and falls back when it cannot load', () => {
  const view = render(<UserAvatar src="https://example.test/first.png" name="Trần Nam" />)
  const image = screen.getByRole('img', { name: 'Trần Nam' })
  expect(image).toHaveAttribute('src', 'https://example.test/first.png')
  fireEvent.error(image)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByText('TN')).toBeInTheDocument()
  view.rerender(<UserAvatar src="https://example.test/new.png" name="Trần Nam" />)
  expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.test/new.png')
})

it.each(['http://example.test/photo.png', 'javascript:alert(1)', 'https://user:password@example.test/photo.png', 'not a URL'])('does not render an unsafe URL: %s', src => {
  render(<UserAvatar src={src} name="Leader Demo" />)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByText('LD')).toBeInTheDocument()
})
