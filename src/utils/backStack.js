// Stack of close handlers for the Android back button. Every dialog, overlay or
// menu registers its close function while it is open; the back button closes
// the one opened last. Plain JS without React, so it is testable in Node.

export const createBackStack = () => {
  const entries = [];

  return {
    // Registers a close handler and returns the function that removes exactly
    // this registration again (the same handler may be registered twice).
    push(handler) {
      const entry = { handler };
      entries.push(entry);
      return () => {
        const index = entries.lastIndexOf(entry);
        if (index !== -1) entries.splice(index, 1);
      };
    },

    // Calls the handler registered last. The entry stays until its owner
    // unregisters (normally when it closes); a handler that refuses to close,
    // e.g. while a form is submitting, keeps consuming the back press.
    // Returns false when nothing is registered.
    handleBack() {
      const top = entries[entries.length - 1];
      if (!top) return false;
      top.handler();
      return true;
    },

    get size() {
      return entries.length;
    },
  };
};

// The app-wide stack used by useBackHandler and the listener in App.jsx.
export const backStack = createBackStack();
