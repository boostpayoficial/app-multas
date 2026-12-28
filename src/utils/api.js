// Cliente HTTP estritamente baseado em cookie HttpOnly (credentials: 'include')
// Nenhum token ou dado de usuário é salvo em localStorage ou sessionStorage.
export async function apiRequest(url, options = {}) {
  const config = {
    method: options.method || 'GET',
    credentials: 'include',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  };

  const response = await fetch(url, config);
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Erro na requisição (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}
