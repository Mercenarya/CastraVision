import { useEffect, useRef } from 'react'

export default function LeaderAnimatedBars({ children }) {
  const ref = useRef(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const animations = [...ref.current.querySelectorAll('rect')].map((bar,index) => bar.animate?.(
      [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
      { duration: 650, delay: Math.min(index*10,120), easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
    ))
    return () => animations.forEach(animation=>animation?.cancel())
  },[])
  return <g ref={ref}>{children}</g>
}
