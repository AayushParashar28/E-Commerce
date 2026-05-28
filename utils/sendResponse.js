const sendResponse = (res, statusCode, data, message = null) => {
  const response = { status: statusCode < 400 ? 'success' : 'fail' };
  if (message) response.message = message;
  if (data) response.data = data;
  res.status(statusCode).json(response);
};

module.exports = sendResponse;