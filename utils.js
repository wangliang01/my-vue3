let handleError = null;
export default {
  foo(fn) {
    callWithErrorHandling(fn);
  },
  registerErrorHandler(fn) {
    // Implementation for registering a global error handler
    handleError = fn;
  }
};

function callWithErrorHandling(fn) {
  try {
    fn && fn();
  } catch (error) {
    if (handleError) {
      handleError(error);
    } else {
      throw error;
    }
  }
}
