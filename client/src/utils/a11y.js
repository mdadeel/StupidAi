// Enter/Space acts like a click on role="button" elements.
// The target check stops a keypress on a nested button (e.g. Delete) from also triggering the row.
export const activateOnKey = (handler) => (e) => {
  if (e.target !== e.currentTarget) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    handler();
  }
};
