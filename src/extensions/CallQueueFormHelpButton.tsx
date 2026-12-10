/**
 * A "Help with call queues" button at the top of the add / edit call queue
 * form (`form-section-before`). `form-section-*` zones take a component, not
 * declared actions, so this is a kit `Button`, styled by the host.
 *
 * It also hosts the tray, at a lower priority than the page's own host, so the
 * tray still opens if the page host is missing, and never through Flow's
 * shared side panel (which would replace this form).
 */
import type { ExtensionComponentProps } from '@netsapiens/flow-sdk';

import { ARTICLES } from '../content/articles';
import { COPY } from '../content/copy';
import { openHelp } from '../tray/openHelp';
import { HOST_RANK, TrayHost } from '../tray/TrayHost';

export function CallQueueFormHelpButton({ context }: ExtensionComponentProps) {
  const { Box, Button, Icon } = context.ui ?? {};
  if (!Box || !Button) return null;

  return (
    <Box
      data-testid='kb-help-form-button'
      sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}
    >
      <Button
        variant='text'
        size='small'
        startIcon={
          Icon ? <Icon icon='material-symbols:help-outline' /> : undefined
        }
        onClick={() => openHelp(ARTICLES.callQueuesForm, 'form', context)}
      >
        {COPY.formButton.label}
      </Button>
      <TrayHost context={context} rank={HOST_RANK.form} />
    </Box>
  );
}
