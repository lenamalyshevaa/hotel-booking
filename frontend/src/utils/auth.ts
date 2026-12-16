// Где хранится токен. localStorage прост и переживает закрытие вкладки,
// но доступен любому JS на странице. Поэтому важна защита от XSS:
// React экранирует данные в JSX, dangerouslySetInnerHTML в проекте не используется
const TOKEN_KEY = 'access_token'

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  removeToken: () => localStorage.removeItem(TOKEN_KEY),
}
