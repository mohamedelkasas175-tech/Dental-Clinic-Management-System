// The local transport mirrors the four server methods used by the interface.
(() => {
  const script = {
    url: { getLocation: callback => callback({
      parameter: Object.fromEntries(new URLSearchParams(location.search))
    }) },
    get run() {
      let success = () => {}, failure = () => {};
      const runner = {
        withSuccessHandler(fn) { success = fn; return runner; },
        withFailureHandler(fn) { failure = fn; return runner; }
      };
      for (const method of ['clinicLogin', 'clinicCall', 'clinicLogout', 'clinicVault']) {
        runner[method] = async (...args) => {
          let data;
          try {
            const response = await fetch('/rpc', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({method,args})
            });
            data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Local request failed');
          } catch (error) {
            failure(error);
            return;
          }
          success(data);
        };
      }
      return runner;
    }
  };
  window.google = { script };
})();

