export function parseApiError(error) {
  if (!error?.response) {
    return {
      status: 0,
      message: 'Unable to reach the server. Check your connection and try again.',
      fieldErrors: [],
      isNetworkError: true,
    };
  }

  const { status, data } = error.response;
  const fieldErrors = Array.isArray(data?.errors) ? data.errors : [];

  let message = data?.message || 'Something went wrong. Please try again.';
  if (status === 401 && !data?.message) {
    message = 'Your session has expired. Please sign in again.';
  } else if (status === 403 && !data?.message) {
    message = 'You do not have permission to perform this action.';
  } else if (status === 404 && !data?.message) {
    message = 'The requested resource could not be found.';
  } else if (status === 409 && !data?.message) {
    message = 'This conflicts with existing data.';
  }

  return {
    status,
    message,
    fieldErrors,
    isNetworkError: false,
  };
}

export function applyFieldErrors(fieldErrors, setError, fieldMap = {}) {
  fieldErrors.forEach(({ field, message }) => {
    const mappedField = fieldMap[field] || field;
    if (mappedField && mappedField !== 'root' && mappedField !== 'slots') {
      setError(mappedField, { type: 'server', message });
    }
  });
}
