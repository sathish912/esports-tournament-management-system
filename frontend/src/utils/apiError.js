export const getApiErrorMessage = (error, fallback = 'Something went wrong') => {
  if (!error) return fallback;
  const data = error.response?.data;
  if (typeof data?.message === 'string') return data.message;
  if (typeof data?.detail === 'string') return data.detail;
  return fallback;
};
