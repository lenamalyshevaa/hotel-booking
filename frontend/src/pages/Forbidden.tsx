import { Link } from 'react-router-dom'

export function Forbidden() {
  return (
    <div>
      <h1>Нет доступа</h1>
      <p>У вашей роли нет прав на эту страницу.</p>
      <Link to="/">Вернуться на главную</Link>
    </div>
  )
}
