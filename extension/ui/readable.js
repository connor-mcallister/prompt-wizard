/** Render prepared explanations as text, never executable or serialized markup. */
const NOT_RECORDED = 'Not recorded';

function text(value, fallback = NOT_RECORDED) {
  if (typeof value === 'string') return value.trim() ? value : fallback;
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : fallback;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return fallback;
}

const entries = value => Array.isArray(value) ? value : [];

function element(documentRef, tag, value = undefined, className = undefined) {
  const node = documentRef.createElement(tag);
  if (value !== undefined) node.textContent = text(value);
  if (className) node.className = className;
  return node;
}

function sourceUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function buildSection(section, documentRef, headingLevel) {
  const data = section && typeof section === 'object' && !Array.isArray(section) ? section : {};
  const container = element(documentRef, 'section', undefined, 'readable-section');
  if (data.title !== undefined && data.title !== null && data.title !== '') {
    container.append(element(documentRef, `h${headingLevel}`, data.title));
  }
  for (const paragraph of entries(data.paragraphs)) container.append(element(documentRef, 'p', text(paragraph)));

  if (entries(data.facts).length) {
    const facts = element(documentRef, 'dl', undefined, 'readable-facts');
    for (const fact of data.facts) {
      facts.append(element(documentRef, 'dt', text(fact?.label, 'Detail')), element(documentRef, 'dd', text(fact?.value)));
    }
    container.append(facts);
  }

  if (entries(data.items).length) {
    const list = element(documentRef, 'ul');
    for (const item of data.items) list.append(element(documentRef, 'li', text(item)));
    container.append(list);
  }

  const columns = entries(data.table?.columns);
  if (columns.length) {
    const wrapper = element(documentRef, 'div', undefined, 'readable-table');
    const table = element(documentRef, 'table');
    const header = element(documentRef, 'thead');
    const headerRow = element(documentRef, 'tr');
    for (const column of columns) {
      const cell = element(documentRef, 'th', text(column));
      cell.setAttribute('scope', 'col');
      headerRow.append(cell);
    }
    header.append(headerRow); table.append(header);
    const body = element(documentRef, 'tbody');
    for (const row of entries(data.table.rows)) {
      const rowNode = element(documentRef, 'tr');
      columns.forEach((_, index) => rowNode.append(element(documentRef, 'td', text(Array.isArray(row) ? row[index] : undefined))));
      body.append(rowNode);
    }
    table.append(body); wrapper.append(table); container.append(wrapper);
    if (!entries(data.table.rows).length) container.append(element(documentRef, 'p', 'No entries for this review.', 'helper'));
  }

  const url = sourceUrl(data.url);
  if (url) {
    const link = element(documentRef, 'a', 'Open source reference');
    link.setAttribute('href', url);
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
    container.append(link);
  }

  if (data.locator && typeof data.locator === 'object') {
    const file = text(data.locator.file, '');
    const sheet = text(data.locator.sheet, '');
    const cells = text(data.locator.range ?? data.locator.cells, '');
    const parts = [file ? `File: ${file}` : '', sheet ? `Sheet: ${sheet}` : '', cells ? `Cells: ${cells}` : ''].filter(Boolean);
    if (parts.length) container.append(element(documentRef, 'p', parts.join(' · '), 'readable-location'));
  }

  for (const child of entries(data.sections)) container.append(buildSection(child, documentRef, Math.min(6, headingLevel + 1)));
  return container;
}

function requireDocument(documentRef) {
  if (!documentRef || typeof documentRef.createElement !== 'function') throw new Error('A document is required to render explanations.');
}

/** Section: {title,paragraphs,facts,items,sections,table:{columns,rows},url,locator}. */
export function renderSection(section, documentRef = globalThis.document) {
  requireDocument(documentRef);
  return buildSection(section, documentRef, 4);
}

/** Render a collection without imposing additional headings or disclosures. */
export function renderSections(sections, documentRef = globalThis.document) {
  requireDocument(documentRef);
  const container = element(documentRef, 'div', undefined, 'readable-sections');
  for (const section of entries(sections)) container.append(buildSection(section, documentRef, 4));
  return container;
}
