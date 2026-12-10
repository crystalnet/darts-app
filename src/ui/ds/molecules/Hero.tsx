/** Centred display title with one lead line (Login). */
export function Hero({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="ds-hero">
      <h1 className="ds-hero__title">{title}</h1>
      <p className="ds-hero__lead">{lead}</p>
    </div>
  )
}
