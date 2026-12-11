// Reusable small avatar + name component shown in tables
function getInitials(name) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('')
}

export default function UserAvatar({ name, picture }) {
  return (
    <div className="user-name-cell">
      <span className="table-avatar">
        {picture ? (
          <img src={picture} alt={name} className="table-avatar-img" />
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </span>
      <span>{name}</span>
    </div>
  )
}
