/** Every string the app shows. Page and component files are layout only. */
export const COPY = {
  headerAction: {
    label: 'Help',
    tooltip: 'Open the help article for this page',
  },
  formButton: {
    label: 'Help with call queues',
  },
  tray: {
    regionLabel: 'Help article',
    resizeHandle:
      'Resize help tray. Drag, or use the left and right arrow keys.',
    back: 'Back',
    openInNewTab: 'Open in a new tab',
    reload: 'Reload article',
    dockLeft: 'Move tray to the left',
    dockRight: 'Move tray to the right',
    close: 'Close',
    fallbackTitle: 'Help article',
  },
  article: {
    loading: 'Loading the latest version of this article…',
    liveSource: 'Live from crexendo.help',
    errorTitle: "Couldn't load this article",
    errorAction: 'Open in a new tab',
    retry: 'Try again',
    formatError:
      'The article loaded, but its layout was not recognised. Open it in a new tab to read it.',
    networkError:
      'The knowledge base could not be reached. Check your connection, or open the article in a new tab.',
  },
} as const;
