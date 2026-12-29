export function sanitizeHtml(html) {
  if (typeof html !== 'string') {
    return '';
  }

  return (
    html
      // Remove dangerous container elements and their contents
      .replace(
        /<(script|style|iframe|object|embed|form|svg|math)[^>]*>[\s\S]*?<\/\1>/gi,
        ''
      )
      // Remove self-closing / unclosed dangerous tags
      .replace(
        /<\/?(script|style|iframe|object|embed|form|svg|math|base|meta|link)[^>]*>/gi,
        ''
      )
      // Remove inline event handlers (on*)
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      // Neutralize javascript:, vbscript:, and data: URLs in href/src/action
      .replace(
        /(\s+(?:href|src|action|xlink:href)\s*=\s*)(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*'|(?:javascript|vbscript|data):[^\s>]+)/gi,
        '$1"#"',
      )
  );
}
