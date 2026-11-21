import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <div>
      <h1>404: страница не найдена</h1>
      <p>Запрашиваемая страница не существует.</p>
      <Link to="/">Вернуться на главную</Link>
    </div>
  )
}
