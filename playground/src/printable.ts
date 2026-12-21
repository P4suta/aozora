export function exportPage(doc: Document, html: string): DocumentFragment {
  const template = doc.createElement('template');
  template.innerHTML = html;
  for (const element of template.content.querySelectorAll('*')) {
    if (element.localName === 'img') {
      element.replaceWith(element.getAttribute('alt') ?? '');
    } else if (
      /^(?:h[1-3]|p|div|ruby|rp|rt|em|strong|b|i|br|sup|sub|hr)$/.test(
        element.localName,
      )
    ) {
      for (const name of element.getAttributeNames())
        element.removeAttribute(name);
    } else {
      element.replaceWith(...element.childNodes);
    }
  }
  return template.content;
}

function latex(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent ?? '').replace(/[\\{}#$%&_^~]/g, (char) => {
      if (char === '\\') return '\\textbackslash{}';
      if (char === '^') return '\\textasciicircum{}';
      if (char === '~') return '\\textasciitilde{}';
      return `\\${char}`;
    });
  }
  const body = Array.from(node.childNodes, latex).join('');
  switch (node.nodeName) {
    case 'RUBY':
      return `\\ruby{${body}}`;
    case 'RP':
      return '';
    case 'RT':
      return `}{${body}`;
    case 'H1':
      return `\\section*{${body}}\n`;
    case 'H2':
      return `\\subsection*{${body}}\n`;
    case 'H3':
      return `\\subsubsection*{${body}}\n`;
    case 'STRONG':
    case 'B':
      return `\\textbf{${body}}`;
    case 'EM':
    case 'I':
      return `\\textit{${body}}`;
    case 'P':
    case 'DIV':
    case 'BR':
      return `${body}\n\n`;
    default:
      return body;
  }
}

export function toLatex(page: DocumentFragment) {
  return `\\documentclass{ltjsarticle}
\\usepackage{luatexja-ruby}
\\begin{document}
${latex(page)}
\\end{document}
`;
}
