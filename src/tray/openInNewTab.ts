/** Opens a KB article in a new browser tab, with no link back to the portal. */
export function openInNewTab(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}
