/** Lives in a Shadow DOM. "important" on the host beats even "* { ... !important }" of the page. */
export const styles = `
:host { all: initial !important; display: contents !important; }
@media print { :host { display: none !important; } }
* { box-sizing: border-box; margin: 0; padding: 0; }
[hidden] { display: none !important; }
.root { font: 15px/1.5 var(--font); color: var(--text); text-align: start; -webkit-text-size-adjust: 100%; }
button, textarea, input { font: inherit; color: inherit; background: none; border: 0; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.launcher, .panel { position: fixed; z-index: 2147483000; bottom: 20px; }
.right .launcher, .right .panel { right: 20px; }
.left .launcher, .left .panel { left: 20px; }
.launcher {
  width: 56px; height: 56px; border-radius: 50%; overflow: hidden; display: grid; place-items: center;
  background: var(--accent); color: var(--accentText); box-shadow: 0 2px 12px rgb(0 0 0 / .28);
}
.launcher:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; box-shadow: 0 0 0 3px #fff; }
.launcher svg { width: 28px; height: 28px; }
.launcher img { width: 100%; height: 100%; object-fit: cover; }
.launcher .inside { width: 32px; height: 32px; object-fit: contain; }
.launcher.wide {
  display: flex; gap: 10px; width: auto; max-width: calc(100% - 40px); padding: 0 20px;
  border-radius: 28px; font-size: 16px; font-weight: 600;
}
.wide > :not(span) { flex: none; }
.wide img:not(.inside) { width: 36px; height: 36px; border-radius: 50%; }
.wide span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.panel {
  display: flex; flex-direction: column; overflow: hidden; width: var(--width); height: var(--height);
  max-width: calc(100% - 40px); max-height: calc(100% - 40px);
  background: var(--background); border-radius: var(--radius);
  box-shadow: 0 0 0 1px rgb(0 0 0 / .1), 0 8px 40px rgb(0 0 0 / .24);
}
header { display: flex; align-items: center; gap: 10px; padding: 12px 8px 12px 16px; background: var(--accent); color: var(--accentText); }
header img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; }
header div { flex: 1; min-width: 0; overflow-wrap: anywhere; }
h2 { font-size: 16px; line-height: 1.3; font-weight: 600; }
header p { font-size: 13px; line-height: 1.4; }
header button { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 8px; }
header button:focus-visible { outline-color: var(--accentText); outline-offset: -3px; }
header button:disabled { opacity: .5; cursor: default; }
header svg { width: 20px; height: 20px; }
header .corner { width: 24px; height: 24px; align-self: flex-start; margin: -4px -2px 0 -8px; cursor: nwse-resize; touch-action: none; user-select: none; -webkit-user-select: none; }
header .corner svg { width: 14px; height: 14px; }
.left .corner { order: 1; margin: -4px 0 0 -8px; cursor: nesw-resize; }
.left .corner svg { transform: scaleX(-1); }
.log { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 16px; display: flex; flex-direction: column; gap: 10px; position: relative; }
.log:focus-visible { outline-offset: -3px; }
.bot, .visitor { max-width: 86%; padding: 10px 14px; border-radius: min(var(--radius), 18px); overflow-wrap: anywhere; }
.bot { align-self: flex-start; background: var(--botBubble); }
.visitor { align-self: flex-end; background: var(--visitorBubble); white-space: pre-wrap; }
.bot > :not(.sr) + * { margin-top: 8px; }
.bot ul, .bot ol { padding-inline-start: 20px; }
.bot code { font: .92em ui-monospace, monospace; }
a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
a:hover { text-decoration-thickness: 2px; }
.choices { display: flex; flex-wrap: wrap; gap: 8px; }
.choices button {
  text-align: start; padding: 7px 12px; min-height: 36px; border: 1px solid color-mix(in srgb, var(--text) 60%, transparent);
  border-radius: min(var(--radius), 18px); overflow-wrap: anywhere;
}
.choices button:hover { background: var(--botBubble); }
.choices .main { background: var(--accent); color: var(--accentText); border-color: transparent; font-weight: 600; }
.choices .main:hover { background: var(--accent); text-decoration: underline; }
.choices input {
  min-height: 36px; max-width: 100%; padding: 6px 10px; font-size: 16px; border: 1px solid color-mix(in srgb, var(--text) 60%, transparent);
  border-radius: min(var(--radius), 12px);
}
.rating { display: flex; align-items: center; gap: 4px; font-size: 13px; }
.rating button { min-width: 36px; min-height: 28px; padding: 2px 6px; text-decoration: underline; text-underline-offset: 2px; }
.error { font-weight: 600; }
dt { font-size: 13px; }
dd { font-weight: 600; white-space: pre-wrap; }
dd + dt { margin-top: 6px; }
.privacy { font-size: 13px; }
.trap { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; clip-path: inset(50%); }
.failed { align-self: flex-end; font-size: 14px; text-align: end; }
.failed button { text-decoration: underline; padding: 4px; min-height: 28px; font-weight: 600; }
.typing { display: flex; gap: 5px; padding: 16px 14px; }
.typing i { width: 7px; height: 7px; border-radius: 50%; background: var(--text); opacity: .55; }
form { display: flex; align-items: flex-end; gap: 8px; padding: 12px; border-top: 1px solid color-mix(in srgb, var(--text) 18%, transparent); }
textarea {
  flex: 1; min-width: 0; resize: none; height: 42px; min-height: 42px; max-height: 120px; padding: 9px 12px; font-size: 16px; line-height: 22px;
  border: 1px solid color-mix(in srgb, var(--text) 60%, transparent); border-radius: min(var(--radius), 12px);
}
li + li { margin-top: 4px; }
textarea:focus-visible { outline-offset: 0; }
textarea::placeholder { color: inherit; opacity: .72; }
form button { height: 42px; padding: 0 16px; font-weight: 600; background: var(--accent); color: var(--accentText); border-radius: min(var(--radius), 12px); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 480px) {
  .panel { inset: 0 !important; width: 100%; height: 100%; max-width: none; max-height: none; border-radius: 0; }
  header .corner { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .panel { animation: open .16s ease-out; }
  .typing i { animation: dot 1.2s infinite; }
  .typing i:nth-child(2) { animation-delay: .15s; }
  .typing i:nth-child(3) { animation-delay: .3s; }
}
@keyframes open { from { opacity: 0; transform: translateY(12px); } }
@keyframes dot { 30% { transform: translateY(-4px); opacity: 1; } 60% { transform: none; } }
@media (forced-colors: active) { .launcher, .panel, .bot, .visitor, .main, form button { border: 1px solid; } }
`
