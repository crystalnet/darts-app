import { Badge, IconButton } from '../atoms'

type Props = {
  order?: number
  name: string
  isMe?: boolean
  selected?: boolean
  onEdit?: () => void
  onClick?: () => void
}

export function PlayerRow({ order, name, isMe, selected, onEdit, onClick }: Props) {
  const body = (
    <>
      {order !== undefined && <span className="player-row__order">{order}</span>}
      <span className="player-row__name">{name}</span>
      {isMe && <Badge tone="primary">Me</Badge>}
    </>
  )
  return (
    <div className={`player-row${selected ? ' is-selected' : ''}`}>
      {onClick ? (
        <button type="button" className="player-row__main" aria-pressed={selected} onClick={onClick}>
          {body}
        </button>
      ) : (
        <div className="player-row__main">{body}</div>
      )}
      {onEdit && <IconButton icon="edit" label={`Edit ${name}`} onClick={onEdit} />}
    </div>
  )
}
