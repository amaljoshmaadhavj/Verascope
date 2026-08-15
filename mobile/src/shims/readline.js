module.exports = {
  createInterface: (options) => ({
    question: (query, callback) => {
      if (callback) callback('');
    },
    close: () => {},
  }),
};