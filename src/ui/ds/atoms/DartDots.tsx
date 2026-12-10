export function DartDots({ thrown }: { thrown: 0 | 1 | 2 | 3 }) {
  return (
    <span className="dart-dots" role="img" aria-label={`${thrown} of 3 darts thrown`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`dart-dots__dot${i < thrown ? ' is-thrown' : ''}`} />
      ))}
    </span>
  )
}
