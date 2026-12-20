const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? 'http://localhost:5000/api'
    : 'https://birthday-website-cdtw.onrender.com/api')
).replace(/\/+$/, '');

async function request(path, options = {}) {
  const headers = {
    ...(options.body instanceof FormData
      ? {}
      : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || `Request failed (${response.status})`
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  health: () => request('/health'),

  // Books
  getBooks: (status) =>
    request(`/books${status ? `?status=${encodeURIComponent(status)}` : ''}`),

  getBookById: (id) => request(`/books/${id}`),

  createBook: (payload) =>
    request('/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBook: (id, payload) =>
    request(`/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  populateStorytelling: (id, forceReset = true, pageNumber = null) =>
    request(`/books/${id}/storytelling/populate`, {
      method: 'POST',
      body: JSON.stringify({ forceReset, pageNumber }),
    }),

  deleteBook: (id) =>
    request(`/books/${id}`, { method: 'DELETE' }),

  // Pages
  getPagesByBook: (bookId) =>
    request(`/pages/${bookId}`),

  createPage: (payload) =>
    request('/pages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePage: (id, payload) =>
    request(`/pages/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePageMessage: (id, payload) =>
    request(`/pages/${id}/message`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  reorderPages: (payload) =>
    request('/pages/reorder', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deletePage: (id) =>
    request(`/pages/${id}`, { method: 'DELETE' }),

  // Images
  getImagesByBook: (bookId) =>
    request(`/images/${bookId}`),

  getProcessingReport: (bookId) =>
    request(`/images/${bookId}/report`),

  organizeImagesPreview: (bookId) =>
    request(`/images/${bookId}/organize`, { method: 'POST' }),

  generateBookPages: (bookId) =>
    request(`/images/${bookId}/generate-pages`, { method: 'POST' }),

  resolveDuplicate: (bookId, payload) =>
    request(`/images/${bookId}/resolve-duplicate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateImageAssignment: (id, payload) =>
    request(`/images/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteImage: (id) =>
    request(`/images/${id}`, { method: 'DELETE' }),

  uploadZip: (formData) =>
    request('/images/upload-zip', {
      method: 'POST',
      body: formData,
    }),

  processWorkspaceZip: (payload) =>
    request('/images/upload-zip', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};