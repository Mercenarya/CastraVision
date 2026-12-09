import PropTypes from 'prop-types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/hooks/useLanguage'

const SIZE_MAP = {
  sm: 'size-5',
  md: 'size-10',
  lg: 'size-16',
}

const BARS = Array.from({ length: 12 }, (_, index) => index)

/**
 * Icon loading 12 vạch tròn đồng tâm theo style thiết kế CastraVision (màu info/cyan).
 */
export function RadialSpinner({ size = 'lg', className }) {
  const { tx } = useLanguage()
  return (
    <svg
      viewBox="0 0 48 48"
      role="status"
      aria-label={tx('Đang tải', 'Loading')}
      className={cn('text-info shrink-0', SIZE_MAP[size] || SIZE_MAP.lg, className)}
    >
      {BARS.map((index) => (
        <rect
          key={index}
          x="22"
          y="3"
          width="4"
          height="11"
          rx="2"
          ry="2"
          fill="currentColor"
          className="radial-spinner-bar"
          transform={`rotate(${index * 30} 24 24)`}
          style={{
            animationDelay: `${-((11 - index) / 12).toFixed(3)}s`,
          }}
        />
      ))}
    </svg>
  )
}

RadialSpinner.propTypes = {
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  className: PropTypes.string,
}

export default RadialSpinner

