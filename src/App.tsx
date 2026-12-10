/**
 * Crexendo KB Help — the federated entry point loaded by Flow.
 *
 * Headless: it renders nothing itself and registers three things on the Call
 * Queues page:
 *
 *   1. A declared "Help" button in the page header (page-header-actions).
 *   2. An invisible tray host below the page body (page-content-after), which
 *      draws the tray the header button opens.
 *   3. A "Help with call queues" button at the top of the add / edit call
 *      queue form (form-section-before), which opens the tray beside the form.
 *
 * Route patterns, zones and scopes are written as string literals at each call
 * on purpose: the platform analyser reads an app's declared surface from
 * literals in the submitted source and cannot follow a constant.
 *
 * Call Queues lives at /manage/<domain>/call-center/queues when an admin
 * drills into a domain (e.g. /manage/bobstelemarketing/call-center/queues;
 * `:domain` matches any domain), and at /home/domain/call-center/queues for
 * the domain's own Office Manager. Patterns prefix-match, so a queue's own
 * sub-pages are covered too.
 */
import type { FlowContext } from '@netsapiens/flow-sdk';
import { useEffect } from 'react';
import { useRemoteApp } from '@netsapiens/flow-sdk';

import { ARTICLES } from './content/articles';
import { COPY } from './content/copy';
import { CallQueueFormHelpButton } from './extensions/CallQueueFormHelpButton';
import { CallQueuesPageTrayHost } from './extensions/CallQueuesPageTrayHost';
import { appSdk } from './integration/appSdk';
import { openHelp } from './tray/openHelp';

// Injected by webpack DefinePlugin from the Module Federation name.
declare const __MF_NAME__: string;

export default function App(flowContext: FlowContext) {
  const { sdk } = useRemoteApp(flowContext, __MF_NAME__);
  appSdk.current = sdk;

  useEffect(() => {
    // 1. Header button: declared, so Flow draws it in its own style.
    sdk.registerDynamicExtension({
      id: 'call-queues-help-action',
      zone: 'page-header-actions',
      routes: [
        { pattern: '/manage/:domain/call-center/queues' },
        { pattern: '/home/domain/call-center/queues' },
      ],
      priority: 1,
      actions: [
        {
          id: 'call-queues-help',
          label: COPY.headerAction.label,
          tooltip: COPY.headerAction.tooltip,
          icon: 'material-symbols:help-outline',
          intent: 'secondary',
          onClick: () => openHelp(ARTICLES.callQueuesPage, 'page'),
        },
      ],
    });

    // 2. Where the tray is drawn from on that page. Renders nothing visible.
    sdk.registerDynamicExtension({
      id: 'call-queues-tray-host',
      zone: 'page-content-after',
      routes: [
        { pattern: '/manage/:domain/call-center/queues' },
        { pattern: '/home/domain/call-center/queues' },
      ],
      component: CallQueuesPageTrayHost,
    });

    // 3. Button inside the add / edit call queue form.
    sdk.registerDynamicExtension({
      id: 'call-queue-form-help',
      zone: 'form-section-before',
      routes: [
        { pattern: '/manage/:domain/call-center/queues' },
        { pattern: '/home/domain/call-center/queues' },
      ],
      priority: 100,
      component: CallQueueFormHelpButton,
    });
  }, [sdk]);

  return null;
}
