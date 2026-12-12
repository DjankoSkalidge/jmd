// 20×20 line icons for the tool panel. Text-like tools use letters instead.
const svg = (body: string) =>
  `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  undo: svg('<path d="M7 5 3 9l4 4"/><path d="M3 9h9a5 5 0 0 1 0 10h-2"/>'),
  redo: svg('<path d="m13 5 4 4-4 4"/><path d="M17 9H8a5 5 0 0 0 0 10h2"/>'),
  link: svg('<path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1"/><path d="M11.5 8.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/>'),
  quote: svg('<path d="M4 4v12"/><path d="M8 7h8M8 10h8M8 13h5"/>'),
  codeBlock: svg('<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="m8 8-2 2 2 2M12 8l2 2-2 2"/>'),
  bullet: svg('<circle cx="4.5" cy="5.5" r="1" fill="currentColor"/><circle cx="4.5" cy="10" r="1" fill="currentColor"/><circle cx="4.5" cy="14.5" r="1" fill="currentColor"/><path d="M8 5.5h9M8 10h9M8 14.5h9"/>'),
  ordered: svg('<path d="M3.5 4h1.2v3.5M3.5 7.5h2.4M3.2 12.2a1.1 1.1 0 1 1 1.9.8L3.2 15h2.6"/><path d="M8.5 5.5h8.5M8.5 10h8.5M8.5 14.5h8.5"/>'),
  task: svg('<rect x="2.5" y="3" width="5" height="5" rx="1"/><path d="m3.7 5.5 1.1 1.1 1.8-2"/><rect x="2.5" y="12" width="5" height="5" rx="1"/><path d="M10 5.5h7.5M10 14.5h7.5"/>'),
  indent: svg('<path d="M3 4h14M9 8h8M9 12h8M3 16h14"/><path d="m3 7.5 3 2.5-3 2.5"/>'),
  outdent: svg('<path d="M3 4h14M9 8h8M9 12h8M3 16h14"/><path d="M6 7.5 3 10l3 2.5"/>'),
  image: svg('<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><circle cx="7" cy="8" r="1.5"/><path d="m17.5 13-4-4-8 7.5"/>'),
  table: svg('<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M2.5 8h15M2.5 12.3h15M8 3.5v13M13 3.5v13"/>'),
  hr: svg('<path d="M2.5 10h15"/><path d="M6 5.5h8M6 14.5h8" opacity=".35"/>'),
  mathBlock: svg('<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M13 6.5H7l3.2 3.5L7 13.5h6"/>'),
  mathInline: svg('<path d="M12.5 4.5H6l4 5.5-4 5.5h6.5"/><path d="M15 12.5l2.5 3M17.5 12.5 15 15.5" stroke-width="1.3"/>'),
  rowAdd: svg('<rect x="2.5" y="3" width="15" height="8" rx="1.5"/><path d="M2.5 7h15M10 13.5v4M8 15.5h4"/>'),
  colAdd: svg('<rect x="3" y="2.5" width="8" height="15" rx="1.5"/><path d="M7 2.5v15M13.5 10h4M15.5 8v4"/>'),
  rowDel: svg('<rect x="2.5" y="3" width="15" height="8" rx="1.5"/><path d="M2.5 7h15M8 15.5h4"/>'),
  colDel: svg('<rect x="3" y="2.5" width="8" height="15" rx="1.5"/><path d="M7 2.5v15M13.5 10h4"/>'),
  tableDel: svg('<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="m7 7 6 6M13 7l-6 6"/>'),
};
