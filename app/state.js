// One shared state for the whole app. set() redraws the screen.
export const S = {
  route: "loading", bootError: "", me: {}, extraAdmin: false, clients: [], works: [], expenses: [], notices: [], loaded: false, error: "",
  tab: 0, stack: [], quick: false, dialog: null, toast: "", busy: 0,
};
let draw = () => {};
export const onDraw = f => { draw = f; };
export function set(p) { Object.assign(S, p); draw(); }
let tt;
export function toast(m) { clearTimeout(tt); set({ toast: m }); tt = setTimeout(() => set({ toast: "" }), 4500); }

/** Pages stack. Uses browser history, so the iPhone's swipe-back works. */
export const nav = {
  push(p) { history.pushState({ d: S.stack.length + 1 }, ""); set({ stack: [...S.stack, p], quick: false }); scrollTo(0, 0); },
  pop(page) { if (!S.stack.length || (page && S.stack[S.stack.length - 1] !== page)) return; set({ stack: S.stack.slice(0, -1) }); history.back(); },
  tab(i) { const n = S.stack.length; set({ tab: i, stack: [], quick: false }); scrollTo(0, 0); if (n) history.go(-n); },
  reset() { set({ tab: 0, stack: [], quick: false, dialog: null }); },
};
history.replaceState({ d: 0 }, "");
addEventListener("popstate", e => { const d = e.state?.d || 0; if (S.stack.length > d) set({ stack: S.stack.slice(0, d), dialog: null, quick: false }); });
