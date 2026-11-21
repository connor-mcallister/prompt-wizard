import { PROMPT_BUILDER_OPTIONS, FORMAT_OPTIONS, sanitizePromptBuilder, describePromptDetails } from '../core/prompt-builder.js';

/** One optional menu and one visible editor; browsing never includes a detail. */
export function renderPromptBuilder({ document: doc = globalThis.document, state = {}, goalField, contextField, onChange } = {}) {
  const make = (tag, text, className) => {
    const element = doc.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const current = sanitizePromptBuilder(state), selected = new Set(current.selected);
  const fields = new Map(), entries = new Map();
  const root = make('article', null, 'prompt-builder-panel');
  root.dataset.refinementId = 'prompt-builder';
  root.dataset.kind = 'options';
  root.append(make('p', 'Choose a category and enter a detail. Add detail includes it; closing this panel keeps unfinished text for later.', 'helper'));
  const menu = make('nav', null, 'prompt-builder-menu');
  menu.setAttribute('aria-label', 'Prompt detail categories');
  const editors = make('div', null, 'prompt-builder-editors');
  const readState = () => sanitizePromptBuilder({ selected: [...selected], values: Object.fromEntries([...fields].map(([id, field]) => [id, field.value])) });
  const detailFor = id => describePromptDetails({ ...readState(), selected: [id] });
  const refresh = () => {
    for (const [id, entry] of entries) {
      const available = detailFor(id), included = selected.has(id) && available.count > 0;
      entry.add.disabled = !available.count;
      entry.add.hidden = selected.has(id);
      entry.remove.hidden = !selected.has(id);
      entry.chip.textContent = included ? 'Added' : selected.has(id) ? 'Needs detail' : '';
      entry.button.classList.toggle('is-included', included);
      entry.inclusion.textContent = included ? 'Added to the next preview. Edits here update that detail.'
        : selected.has(id) ? available.incomplete[0]?.message ?? 'Needs a detail before it can be added.' : 'Not added yet.';
      entry.destination.textContent = `Appears under “${available.included[0]?.destination ?? (id === 'goal' ? 'Desired outcome' : id === 'context' ? 'Context' : 'Selected instructions')}” in your prompt.`;
    }
    if (entries.has('format')) {
      const format = fields.get('format').value;
      entries.get('format').formatDetails.hidden = !format;
      entries.get('format').formatHelp.hidden = Boolean(format);
      entries.get('format').formatDetailLabel.textContent = format === 'custom' ? 'Describe your format' : 'Any extra format details? (optional)';
    }
  };
  const notify = () => { refresh(); onChange?.(readState()); };
  const attachEditor = (region, id, labelText, placeholder, supplied) => {
    const label = make('label', labelText), editor = supplied ?? make('textarea');
    if (!editor.id) editor.id = id === 'formatDetail' ? 'builder-format-detail' : `builder-${id}`;
    label.htmlFor = editor.id;
    editor.value = current.values[id] ?? '';
    editor.placeholder = placeholder ?? '';
    editor.autocomplete = 'off';
    if (editor.tagName === 'TEXTAREA') editor.rows = 3;
    fields.set(id, editor);
    // The supplied goal/context editors survive parent rerenders; replace their
    // handlers instead of retaining callbacks into an older menu instance.
    editor.oninput = notify;
    region.append(label, editor);
    return { label, editor };
  };

  for (const option of PROMPT_BUILDER_OPTIONS) {
    const button = make('button', null, 'builder-category');
    button.type = 'button'; button.id = `builder-choice-${option.id}`;
    const chip = make('span', null, 'builder-category-state'); chip.id = `builder-status-${option.id}`;
    button.append(make('span', option.label), chip);
    const region = make('section', null, 'builder-option-details');
    region.id = `builder-fields-${option.id}`; region.hidden = true;
    button.setAttribute('aria-controls', region.id); button.setAttribute('aria-expanded', 'false');
    region.append(make('h3', option.label));
    const entry = { button, chip, region };
    if (option.id === 'format') {
      const label = make('label', option.question), select = make('select');
      select.id = 'builder-format'; label.htmlFor = select.id;
      const empty = make('option', 'Choose an answer format'); empty.value = ''; select.append(empty);
      for (const format of FORMAT_OPTIONS) {
        const item = make('option', format.label); item.value = format.id; select.append(item);
      }
      select.value = current.values.format ?? ''; select.addEventListener('change', notify); fields.set('format', select);
      region.append(label, select);
      entry.formatHelp = make('p', 'Choose a format first. For your own layout, choose My own format.', 'helper small');
      entry.formatDetails = make('div', null, 'builder-format-details'); entry.formatDetails.id = 'builder-format-details';
      const detail = attachEditor(entry.formatDetails, 'formatDetail', 'Any extra format details? (optional)', option.placeholder);
      entry.formatDetailLabel = detail.label;
      region.append(entry.formatHelp, entry.formatDetails);
    } else attachEditor(region, option.id, option.question, option.placeholder,
      option.id === 'goal' ? goalField : option.id === 'context' ? contextField : undefined);
    entry.destination = make('p', null, 'helper small builder-destination');
    entry.inclusion = make('p', null, 'helper small builder-inclusion');
    entry.inclusion.id = `builder-inclusion-${option.id}`; entry.inclusion.setAttribute('role', 'status');
    const actions = make('div', null, 'builder-detail-actions');
    entry.add = make('button', 'Add detail', 'primary'); entry.add.type = 'button'; entry.add.id = `builder-add-${option.id}`;
    entry.remove = make('button', 'Remove from prompt', 'quiet'); entry.remove.type = 'button'; entry.remove.id = `builder-remove-${option.id}`;
    entry.add.addEventListener('click', () => {
      if (selected.has(option.id) || !detailFor(option.id).count) return;
      selected.add(option.id); notify();
      // Add is now hidden; keep focus on this detail instead of a vanished button.
      fields.get(option.id)?.focus();
    });
    entry.remove.addEventListener('click', () => {
      selected.delete(option.id); notify();
      (entry.add.disabled ? fields.get(option.id) : entry.add)?.focus();
    });
    actions.append(entry.add, entry.remove);
    region.append(entry.destination, entry.inclusion, actions);
    entries.set(option.id, entry);
    button.addEventListener('click', () => {
      for (const [id, item] of entries) {
        const open = id === option.id;
        item.region.hidden = !open;
        item.button.setAttribute('aria-expanded', String(open));
        item.button.classList.toggle('is-active', open);
      }
      // Let native focus reveal the editor inside a narrow, scrolling dialog.
      fields.get(option.id)?.focus();
    });
    menu.append(button); editors.append(region);
  }
  root.append(menu, editors);
  refresh();
  return root;
}
