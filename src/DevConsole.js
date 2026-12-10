// In-game developer console.
//
// A small command shell rendered as a DOM overlay (it never touches the Phaser
// canvas) plus a command registry. Typing ` (backtick) opens it; ESC or
// backtick closes it. While it is open the game's keyboard is disabled so
// keystrokes reach the console input only.
//
// The command registry is DOM-free; only mount()/open()/close() need a browser.

export const CONSOLE_TOGGLE_KEY = 'Backquote';

const MAX_LINES = 500;
const HISTORY_LIMIT = 100;
const HISTORY_KEY = 'od.devConsole.history.v1';

const KINDS = new Set(['info', 'input', 'result', 'warn', 'error']);

// ---------- pure helpers ----------

export function tokenize(line) {
  const tokens = [];
  let cur = '';
  let quote = null;
  let hasToken = false;
  let i = 0;
  const text = String(line ?? '');
  const unescapeChar = (ch) => (
    ch === 'n' ? '\n' : ch === 't' ? '\t' : ch === 'r' ? '\r' : ch
  );
  while (i < text.length) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') {
        const next = text[++i];
        if (next === undefined) cur += '\\';
        else cur += unescapeChar(next);
        i++;
        continue;
      }
      if (ch === quote) { quote = null; i++; continue; }
      cur += ch; i++; continue;
    }
    if (ch === '"' || ch === '\'') { quote = ch; hasToken = true; i++; continue; }
    if (ch === '\\') {
      const next = text[++i];
      if (next === undefined) cur += '\\';
      else cur += unescapeChar(next);
      hasToken = true; i++; continue;
    }
    if (/\s/.test(ch)) {
      if (cur || hasToken) { tokens.push(cur); cur = ''; hasToken = false; }
      i++; continue;
    }
    cur += ch; hasToken = true; i++;
  }
  if (quote) throw new Error('Unterminated quote in command');
  if (cur || hasToken) tokens.push(cur);
  return tokens;
}

export function formatValue(value, indent = 0) {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return `[function ${value.name || 'anonymous'}]`;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    const seen = new WeakSet();
    const json = JSON.stringify(value, (key, v) => {
      if (typeof v === 'bigint') return `${v}n`;
      if (typeof v === 'function') return `[function ${v.name || 'anonymous'}]`;
      if (v instanceof Error) return { name: v.name, message: v.message };
      if (v && typeof v === 'object') {
        if (seen.has(v)) return '[Circular]';
        seen.add(v);
      }
      return v;
    }, indent);
    return json === undefined ? String(value) : json;
  } catch {
    return String(value);
  }
}

// ---------- console ----------

export class DevConsole {
  constructor() {
    this.commands = new Map(); // name -> command
    this.aliases = new Map(); // alias -> name
    this.lines = []; // { kind, text }
    this.history = [];
    this.maxLines = MAX_LINES;
    this.isOpen = false;
    this.mounted = false;
    this.game = null;

    this._root = null;
    this._log = null;
    this._input = null;
    this._previouslyFocused = null;
    this._keyboardWasEnabled = null;
    this._historyIndex = null;
    this._historyDraft = '';
    this._tabMatches = [];
    this._tabIndex = -1;

    this._onWindowKeyDown = (event) => this._handleWindowKeyDown(event);
    this._onInputKeyDown = (event) => this._handleInputKeyDown(event);
    this._onInput = () => { this._resetTab(); };
    this._onLogClick = () => this._input?.focus();

    this._registerBuiltins();
    this._loadHistory();
  }

  // ---------- registration ----------

  register(name, spec = {}) {
    const key = this._normalizeName(name);
    if (!key) throw new Error('Command name must not be empty');
    if (!/^[a-z0-9_.-]+$/.test(key)) throw new Error(`Invalid command name: ${name}`);
    if (typeof spec.run !== 'function') throw new Error(`Command ${key} needs a run() function`);
    if (this.commands.has(key)) throw new Error(`Command already registered: ${key}`);
    const aliases = (spec.aliases ?? []).map((a) => this._normalizeName(a)).filter(Boolean);
    const command = {
      name: key,
      usage: spec.usage ?? key,
      description: spec.description ?? '',
      aliases,
      run: spec.run,
      complete: typeof spec.complete === 'function' ? spec.complete : null,
      rawArgs: spec.rawArgs === true,
      hidden: spec.hidden === true,
    };
    this.commands.set(key, command);
    for (const alias of aliases) this.aliases.set(alias, key);
    return command;
  }

  unregister(name) {
    const key = this._normalizeName(name);
    const command = this.commands.get(key);
    if (!command) return false;
    this.commands.delete(key);
    for (const alias of command.aliases) {
      if (this.aliases.get(alias) === key) this.aliases.delete(alias);
    }
    return true;
  }

  findCommand(name) {
    const key = this._normalizeName(name);
    return this.commands.get(key) ?? this.commands.get(this.aliases.get(key)) ?? null;
  }

  commandList({ includeHidden = false } = {}) {
    return [...this.commands.values()]
      .filter((c) => includeHidden || !c.hidden)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  _normalizeName(name) { return String(name ?? '').trim().toLowerCase(); }

  _registerBuiltins() {
    this.register('help', {
      usage: 'help [command]',
      description: 'List commands, or show usage for one command.',
      aliases: ['?', 'commands'],
      complete: () => this.commandList({ includeHidden: true }).map((c) => c.name),
      run: ([name], ctx) => {
        if (name) {
          const command = this.findCommand(name);
          if (!command) throw new Error(`Unknown command: ${name}`);
          ctx.print(`${command.usage}\n  ${command.description || 'No description.'}`);
          if (command.aliases.length) ctx.print(`  aliases: ${command.aliases.join(', ')}`);
          return;
        }
        const lines = [
          'Developer console commands (open/close with `).',
          'Quoted arguments work; `js` receives the raw rest of the line.',
          '',
        ];
        for (const c of this.commandList()) {
          const pad = c.name.length < 12 ? ' '.repeat(12 - c.name.length) : ' ';
          lines.push(`  ${c.name}${pad}${c.description}`);
        }
        lines.push('', 'Type `help <command>` for usage.');
        ctx.print(lines.join('\n'));
      },
    });
    this.register('clear', {
      usage: 'clear',
      description: 'Clear the console output.',
      run: () => { this.clear(); },
    });
    this.register('echo', {
      usage: 'echo [text...]',
      description: 'Print the arguments back.',
      run: (args, ctx) => { ctx.print(args.join(' ')); },
    });
    this.register('history', {
      usage: 'history [clear]',
      description: 'Show command history, or `history clear`.',
      run: (args, ctx) => {
        if (args[0] === 'clear') {
          this.history = [];
          this._historyIndex = null;
          this._persistHistory();
          ctx.print('History cleared.');
          return;
        }
        if (!this.history.length) { ctx.print('(no history)'); return; }
        ctx.print(this.history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`).join('\n'));
      },
    });
  }

  // ---------- output ----------

  print(text, kind = 'info') {
    const safeKind = KINDS.has(kind) ? kind : 'info';
    const str = typeof text === 'string' ? text : formatValue(text);
    this.lines.push({ kind: safeKind, text: str });
    if (this.lines.length > this.maxLines) this.lines.splice(0, this.lines.length - this.maxLines);
    this._render();
    return str;
  }

  printWarn(text) { return this.print(text, 'warn'); }
  printError(text) { return this.print(text instanceof Error ? text.message : String(text), 'error'); }
  log(text) { return this.print(text); }

  clear() { this.lines = []; this._render(); }

  // ---------- execution ----------

  async exec(line) {
    const raw = String(line ?? '').trim();
    if (!raw) return { ok: true, output: [] };
    this.print(raw, 'input');
    // Record history (skip immediate duplicates).
    if (this.history[this.history.length - 1] !== raw) {
      this.history.push(raw);
      if (this.history.length > HISTORY_LIMIT) this.history.shift();
      this._persistHistory();
    }
    this._historyIndex = null;

    const spaceIndex = raw.search(/\s/);
    const commandName = (spaceIndex === -1 ? raw : raw.slice(0, spaceIndex)).toLowerCase();
    const rest = spaceIndex === -1 ? '' : raw.slice(spaceIndex + 1).trimStart();
    const command = this.findCommand(commandName);
    if (!command) {
      const suggestion = this._suggest(commandName);
      this.printError(`Unknown command: ${commandName}.${suggestion ? ` Did you mean ${suggestion}?` : ''} Try 'help'.`);
      return { ok: false, error: 'unknown-command' };
    }

    let args = [];
    try {
      args = rest ? tokenize(rest) : [];
    } catch (err) {
      this.printError(err.message);
      return { ok: false, error: err.message };
    }

    const ctx = this._context(command, raw, rest, args);
    try {
      const result = await command.run(command.rawArgs ? [rest] : args, ctx);
      if (result !== undefined) this.print(formatValue(result), 'result');
      return { ok: true, result };
    } catch (err) {
      const message = err?.message ?? String(err);
      this.printError(message);
      return { ok: false, error: message };
    }
  }

  _context(command, raw, rest, args) {
    const drive = this._drive();
    return {
      console: this,
      devConsole: this,
      game: this.game,
      scene: drive,
      drive,
      args,
      raw,
      rest,
      command,
      print: (text, kind = 'info') => this.print(text, kind),
      printWarn: (text) => this.printWarn(text),
      printError: (text) => this.printError(text),
      clear: () => this.clear(),
      exec: (line) => this.exec(line),
      register: (name, spec) => this.register(name, spec),
      unregister: (name) => this.unregister(name),
      formatValue,
    };
  }

  _drive() {
    try { return this.game?.scene?.getScene?.('Drive') ?? null; } catch { return null; }
  }

  _suggest(name) {
    let best = null, bestScore = Infinity;
    const names = [...this.commands.keys(), ...this.aliases.keys()];
    for (const candidate of names) {
      const score = _editDistance(name, candidate);
      if (score < bestScore) { bestScore = score; best = candidate; }
    }
    return bestScore <= Math.max(1, Math.floor(name.length / 3)) ? best : null;
  }

  // ---------- history ----------

  _loadHistory() {
    try {
      const raw = globalThis.localStorage?.getItem(HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) this.history = parsed.filter((x) => typeof x === 'string').slice(-HISTORY_LIMIT);
    } catch { /* blocked or corrupt */ }
  }

  _persistHistory() {
    try { globalThis.localStorage?.setItem(HISTORY_KEY, JSON.stringify(this.history.slice(-HISTORY_LIMIT))); }
    catch { /* blocked or full */ }
  }

  // ---------- DOM ----------

  mount(parent = null) {
    if (typeof document === 'undefined') return this;
    if (this._root) return this;
    const host = parent ?? document.body;
    if (!host) return this;
    _injectStyles();

    const root = document.createElement('div');
    root.id = 'od-dev-console';
    root.className = 'od-dev-console od-hidden';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Developer console');

    const title = document.createElement('div');
    title.className = 'dc-title';
    title.textContent = 'OVERDRIVE DEVELOPER CONSOLE · ` close · type help';

    const log = document.createElement('div');
    log.className = 'dc-log';
    log.setAttribute('aria-live', 'polite');

    const inputRow = document.createElement('div');
    inputRow.className = 'dc-input-row';
    const prompt = document.createElement('span');
    prompt.className = 'dc-prompt';
    prompt.textContent = 'od>';
    const input = document.createElement('input');
    input.className = 'dc-input';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.autocapitalize = 'off';
    input.setAttribute('aria-label', 'Console command');
    inputRow.append(prompt, input);

    root.append(title, log, inputRow);
    host.appendChild(root);

    this._root = root;
    this._log = log;
    this._input = input;
    this.mounted = true;

    log.addEventListener('click', this._onLogClick);
    input.addEventListener('keydown', this._onInputKeyDown);
    input.addEventListener('input', this._onInput);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onWindowKeyDown, true);
    }

    if (this.lines.length === 0) this.print('Overdrive developer console. Type help for commands.');
    else this._render();
    return this;
  }

  unmount() {
    if (this.isOpen) this.close();
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onWindowKeyDown, true);
    this._root?.remove();
    this._root = null; this._log = null; this._input = null;
    this.mounted = false;
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    if (typeof document !== 'undefined') this._previouslyFocused = document.activeElement;
    const kb = this._keyboard();
    this._keyboardWasEnabled = kb ? kb.enabled : null;
    if (kb) kb.enabled = false;
    this._releaseGameInput();
    if (this._root) {
      this._root.classList.remove('od-hidden');
      this._root.classList.add('od-open');
    }
    this._resetTab();
    this._render();
    try { this._input?.focus(); } catch { /* focus can fail in odd embeds */ }
  }

  close() {
    if (!this.isOpen) return;
    this._closeQuietly();
    const kb = this._keyboard();
    if (kb) kb.enabled = this._keyboardWasEnabled ?? true;
    this._releaseGameInput();
    // Return focus to whatever had it (usually the canvas).
    try { this._previouslyFocused?.focus?.(); } catch { /* ignore */ }
    this._previouslyFocused = null;
  }

  _closeQuietly() {
    this.isOpen = false;
    if (this._root) {
      this._root.classList.add('od-hidden');
      this._root.classList.remove('od-open');
    }
    this._resetTab();
  }

  toggle() { if (this.isOpen) this.close(); else this.open(); }

  _keyboard() { return this.game?.input?.keyboard ?? null; }

  _resetGameKeys() {
    const scenes = this.game?.scene?.scenes ?? [];
    for (const scene of scenes) {
      try { scene.input?.keyboard?.resetKeys?.(); } catch { /* scene mid-teardown */ }
    }
  }

  _releaseGameInput() {
    const drive = this._drive();
    if (drive?.manualCranking) {
      drive.manualCranking = false;
      try { drive.engine?.endCrank?.(false); } catch { /* audio not ready */ }
      drive.floodNoted = false;
    }
    this._resetGameKeys();
  }

  _render() {
    if (!this._log || typeof document === 'undefined') return;
    const children = this.lines.map((line) => {
      const el = document.createElement('div');
      el.className = `dc-line dc-${line.kind}`;
      el.textContent = line.text;
      return el;
    });
    this._log.replaceChildren(...children);
    this._log.scrollTop = this._log.scrollHeight;
  }

  // ---------- keyboard ----------

  _handleWindowKeyDown(event) {
    if (event.defaultPrevented) return;
    if (this.isOpen && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) this.close();
      return;
    }
    if (!_isToggleKey(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    this.toggle();
  }

  _handleInputKeyDown(event) {
    // Keep keystrokes out of the game regardless of Phaser state.
    event.stopPropagation();
    const key = event.key;
    if (key === 'Enter') {
      event.preventDefault();
      const line = this._input?.value ?? '';
      if (this._input) this._input.value = '';
      this._historyDraft = '';
      this._historyIndex = null;
      this._resetTab();
      this.exec(line).catch((err) => this.printError(err?.message ?? String(err)));
      return;
    }
    if (key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (key === 'ArrowUp') { event.preventDefault(); this._historyPrev(); return; }
    if (key === 'ArrowDown') { event.preventDefault(); this._historyNext(); return; }
    if (key === 'Tab') { event.preventDefault(); this._tabComplete(); return; }
    if (key === 'PageUp') { event.preventDefault(); if (this._log) this._log.scrollTop -= this._log.clientHeight; return; }
    if (key === 'PageDown') { event.preventDefault(); if (this._log) this._log.scrollTop += this._log.clientHeight; return; }
    if (key === 'l' && event.ctrlKey) { event.preventDefault(); this.clear(); return; }
    // Backtick toggling is handled by _handleWindowKeyDown (capture phase),
    // which runs first and stops propagation.
  }

  _historyPrev() {
    if (!this._input || !this.history.length) return;
    if (this._historyIndex === null) {
      this._historyDraft = this._input.value;
      this._historyIndex = this.history.length - 1;
    } else if (this._historyIndex > 0) this._historyIndex--;
    this._input.value = this.history[this._historyIndex];
    _cursorToEnd(this._input);
  }

  _historyNext() {
    if (!this._input || this._historyIndex === null) return;
    if (this._historyIndex < this.history.length - 1) {
      this._historyIndex++;
      this._input.value = this.history[this._historyIndex];
    } else {
      this._historyIndex = null;
      this._input.value = this._historyDraft;
    }
    _cursorToEnd(this._input);
  }

  _resetTab() { this._tabMatches = []; this._tabIndex = -1; }

  _tabComplete() {
    if (!this._input) return;
    const value = this._input.value;
    // Complete the command name while still on the first token.
    if (!value || /\s/.test(value.trimStart())) return;
    const prefix = value.trimStart().toLowerCase();
    if (this._tabMatches.length === 0) {
      const names = [...this.commands.keys(), ...this.aliases.keys()].sort();
      this._tabMatches = names.filter((n) => n.startsWith(prefix));
      this._tabIndex = -1;
      if (!this._tabMatches.length) return;
    }
    this._tabIndex = (this._tabIndex + 1) % this._tabMatches.length;
    this._input.value = this._tabMatches[this._tabIndex];
    _cursorToEnd(this._input);
  }
}

function _isToggleKey(event) {
  return event.code === CONSOLE_TOGGLE_KEY || event.key === '`';
}

function _cursorToEnd(input) {
  try { input.selectionStart = input.selectionEnd = input.value.length; } catch { /* ignore */ }
}

function _editDistance(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function _injectStyles() {
  if (document.getElementById('od-dev-console-styles')) return;
  const style = document.createElement('style');
  style.id = 'od-dev-console-styles';
  style.textContent = `
.od-dev-console {
  position: fixed; top: 0; left: 0; right: 0; height: 45vh; min-height: 180px;
  z-index: 100000; box-sizing: border-box;
  display: flex; flex-direction: column;
  background: rgba(11, 14, 19, 0.96); color: #d8dee9;
  border-bottom: 2px solid #3b4a5a; box-shadow: 0 8px 30px rgba(0,0,0,0.5);
  font: 13px/1.45 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  padding: 0; margin: 0;
}
.od-dev-console.od-hidden { display: none; }
.od-dev-console .dc-title {
  flex: 0 0 auto; padding: 4px 10px; color: #8fd3a6;
  background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08);
  letter-spacing: 0.06em; font-size: 11px; user-select: none;
}
.od-dev-console .dc-log {
  flex: 1 1 auto; overflow-y: auto; padding: 6px 10px; min-height: 0;
}
.od-dev-console .dc-line { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; padding: 1px 0; }
.od-dev-console .dc-input-line { }
.od-dev-console .dc-input-row {
  flex: 0 0 auto; display: flex; align-items: center; gap: 8px;
  border-top: 1px solid rgba(255,255,255,0.12); padding: 6px 10px;
}
.od-dev-console .dc-prompt { color: #8fd3a6; user-select: none; }
.od-dev-console .dc-input {
  flex: 1 1 auto; margin: 0; padding: 2px 0; border: 0; outline: 0;
  background: transparent; color: #ffffff; font: inherit; caret-color: #8fd3a6;
}
.od-dev-console .dc-line.dc-input { color: #a9c0d6; }
.od-dev-console .dc-line.dc-result { color: #9ccfd8; }
.od-dev-console .dc-line.dc-warn { color: #ffd166; }
.od-dev-console .dc-line.dc-error { color: #ff7b72; }
.od-dev-console .dc-line.dc-info { color: #d8dee9; }
`;
  document.head.appendChild(style);
}

// Shared singleton used by main.js, DriveScene and tests.
export const devConsole = new DevConsole();
export default devConsole;
