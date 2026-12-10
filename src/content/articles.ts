/**
 * Which knowledge base article belongs to which place in Flow.
 *
 * Only the URL is stored. The article itself is fetched live every time the
 * help button is pressed, so edits in Helpjuice show up immediately with no
 * release of this app.
 *
 * `section` is optional: the id prefix of a heading or accordion in the
 * article (Helpjuice ids look like `create-a-call-queue-2`; the trailing number
 * can change when the article is edited, so match on the prefix only). When
 * set, the tray scrolls to that section after the article loads.
 *
 * To add a page later: add an entry here, then register a header action and/or
 * form button for its routes in App.tsx.
 */
export interface HelpArticle {
  /** Public article URL on the knowledge base. */
  url: string;
  /** Section id prefix to scroll to after loading. */
  section?: string;
}

/** The only origin the app fetches from. Anything else is refused. */
export const KB_ORIGIN = 'https://www.crexendo.help';

const CALL_QUEUES_URL = `${KB_ORIGIN}/call-routing-and-business-hours/how-to-create-and-edit-call-queues`;

export const ARTICLES = {
  /** Call Queues list page: the whole article from the top. */
  callQueuesPage: { url: CALL_QUEUES_URL },
  /** Add / edit call queue form: jump to the step-by-step section. */
  callQueuesForm: { url: CALL_QUEUES_URL, section: 'create-a-call-queue' },
} satisfies Record<string, HelpArticle>;
